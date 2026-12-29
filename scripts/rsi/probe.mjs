import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { DAY, ProbeError, selectFamily, utcDay, validComponent } from './rotation.mjs';

export { selectFamily } from './rotation.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BUILD = path.join(ROOT, 'site-dist');
const MAX_FILES = 5000;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_BUILD_BYTES = 150 * 1024 * 1024;
const TIMEOUT = 15_000;
const CASES = [
  { locale: 'en', width: 1280, theme: 'light', motion: 'no-preference' },
  { locale: 'en', width: 1280, theme: 'dark', motion: 'reduce' },
  { locale: 'en', width: 320, theme: 'light', motion: 'reduce' },
  { locale: 'en', width: 320, theme: 'dark', motion: 'no-preference' },
  { locale: 'zh', width: 1280, theme: 'light', motion: 'reduce' },
  { locale: 'zh', width: 1280, theme: 'dark', motion: 'no-preference' },
  { locale: 'zh', width: 320, theme: 'light', motion: 'no-preference' },
  { locale: 'zh', width: 320, theme: 'dark', motion: 'reduce' },
];

/** Only an exact catalog identifier may be supplied on the command line. */
export function parseProbeArgs(args) {
  if (!Array.isArray(args) || args.some((arg) => typeof arg !== 'string'))
    throw new ProbeError('INVALID_ARGUMENT', 'Expected zero arguments or --component <identifier>.');
  if (args.length === 0) return {};
  if (args.length !== 2 || args[0] !== '--component' || !validComponent(args[1]))
    throw new ProbeError('INVALID_ARGUMENT', 'Expected zero arguments or --component <identifier>.');
  return { component: args[1] };
}

function validateOptions(options) {
  if (
    !options ||
    typeof options !== 'object' ||
    Array.isArray(options) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(options)) ||
    Object.keys(options).some((key) => key !== 'component' && key !== 'date')
  )
    throw new ProbeError('INVALID_ARGUMENT', 'Only component and date are supported.');
  if (options.component !== undefined && !validComponent(options.component))
    throw new ProbeError('INVALID_ARGUMENT', 'Component must be a catalog identifier.');
  if (options.date !== undefined) utcDay(options.date);
}

// An immutable, in-memory snapshot ensures the digest describes the bytes served,
// even if another process rebuilds site-dist while a probe is running.
async function snapshotBuild() {
  const files = new Map();
  let totalBytes = 0;
  async function visit(directory, prefix = '') {
    const entries = await fs.readdir(directory, { withFileTypes: true });
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) await visit(absolute, relative);
      else if (entry.isFile()) {
        const stat = await fs.stat(absolute);
        if (stat.size > MAX_FILE_BYTES || files.size >= MAX_FILES || totalBytes + stat.size > MAX_BUILD_BYTES)
          throw new ProbeError('BUILD_TOO_LARGE', 'The built site exceeds the probe limits.');
        const content = await fs.readFile(absolute);
        totalBytes += content.length;
        if (content.length > MAX_FILE_BYTES || totalBytes > MAX_BUILD_BYTES)
          throw new ProbeError('BUILD_TOO_LARGE', 'The built site exceeds the probe limits.');
        files.set(`/${relative}`, content);
      }
      // Symbolic links are not served and are never followed.
    }
  }
  try {
    await visit(BUILD);
  } catch (error) {
    if (error instanceof ProbeError) throw error;
    throw new ProbeError('BUILD_UNAVAILABLE', 'The local site build could not be read.');
  }
  if (!files.has('/index.html'))
    throw new ProbeError('BUILD_UNAVAILABLE', 'The local site build is missing.');
  const hash = createHash('sha256');
  for (const [name, content] of [...files].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    hash.update(`${Buffer.byteLength(name)}:${name}:${content.length}:`);
    hash.update(content);
  }
  return { files, sha256: hash.digest('hex'), fileCount: files.size };
}

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
};

async function serveSnapshot(files) {
  let port;
  const server = createServer((request, response) => {
    if (request.headers.host !== `127.0.0.1:${port}` || !['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(403).end();
      return;
    }
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    } catch {
      response.writeHead(400).end();
      return;
    }
    const key = pathname === '/' ? '/index.html' : pathname;
    const content = files.get(key);
    if (!content) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'Content-Type': MIME[path.extname(key).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': content.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : content);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  port = server.address().port;
  return { server, origin: `http://127.0.0.1:${port}` };
}

async function closeServer(server) {
  if (!server) return;
  await new Promise((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections?.();
  });
}

async function deadline(promise, milliseconds = TIMEOUT) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Probe timeout')), milliseconds);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function contextFor(browser, origin, scenario) {
  const context = await browser.newContext({
    viewport: { width: scenario.width, height: 900 },
    locale: scenario.locale === 'zh' ? 'zh-CN' : 'en-US',
    colorScheme: scenario.theme,
    reducedMotion: scenario.motion,
    serviceWorkers: 'block',
  });
  const observed = { pageErrors: 0, blockedRequests: 0 };
  try {
    await context.route('**/*', async (route) => {
      const request = route.request();
      let allowed = false;
      try {
        allowed = new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method());
      } catch {
        /* Invalid URLs are blocked. */
      }
      if (!allowed) observed.blockedRequests++;
      try {
        await (allowed ? route.continue() : route.abort('blockedbyclient'));
      } catch {
        /* The page can close while a request is being canceled. */
      }
    });
    await context.routeWebSocket('**/*', async (socket) => {
      observed.blockedRequests++;
      await socket.close({ code: 1008, reason: 'Blocked by local probe' });
    });
    await context.addInitScript(
      ({ locale, theme }) => {
        try {
          localStorage.setItem('morphic-lang', locale);
          localStorage.setItem('morphic-theme', theme);
          localStorage.setItem('morphic-reduce', 'false');
        } catch {
          /* The app supports unavailable storage. */
        }
        // WebRTC and WebTransport do not pass through HTTP route interception.
        for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'WebTransport']) {
          try {
            Object.defineProperty(globalThis, name, {
              value: undefined,
              configurable: false,
              writable: false,
            });
          } catch {
            /* Some browser builds do not expose the API. */
          }
        }
      },
      { locale: scenario.locale, theme: scenario.theme },
    );
    const page = await context.newPage();
    page.on('pageerror', () => observed.pageErrors++);
    page.setDefaultTimeout(TIMEOUT);
    return { context, page, observed };
  } catch (error) {
    await context.close().catch(() => {});
    throw error;
  }
}

async function directory(browser, origin) {
  const { context, page, observed } = await contextFor(browser, origin, CASES[0]);
  try {
    await page.goto(`${origin}/#/components`, { waitUntil: 'domcontentloaded', timeout: TIMEOUT });
    await page.locator('.directory-index').waitFor({ state: 'visible', timeout: TIMEOUT });
    const entries = await page.locator('.directory-index a[href^="#/components/"]').evaluateAll((links) =>
      links.map((link) => ({
        href: link.getAttribute('href'),
        label: link.querySelector('.index-entry [lang="en"]')?.textContent?.trim(),
      })),
    );
    const families = entries.map(
      ({ href }) => /^#\/components\/([A-Za-z][A-Za-z0-9]{0,63})$/.exec(href ?? '')?.[1],
    );
    if (
      families.some((name) => !name) ||
      entries.some(({ label }) => !label || label.length > 100) ||
      families.length === 0 ||
      new Set(families).size !== families.length
    )
      throw new ProbeError('CATALOG_INVALID', 'The built directory has invalid family links.');
    const labels = new Map(families.map((name, index) => [name, entries[index].label]));
    return { families, labels, observed };
  } catch (error) {
    if (error instanceof ProbeError) throw error;
    throw new ProbeError('CATALOG_UNAVAILABLE', 'The built directory could not be inspected.');
  } finally {
    await context.close().catch(() => {});
  }
}

async function validateAlias(browser, origin, component) {
  const { context, page } = await contextFor(browser, origin, CASES[0]);
  try {
    await page.goto(`${origin}/#/components/${component}`, {
      waitUntil: 'domcontentloaded',
      timeout: TIMEOUT,
    });
    await page.waitForFunction(
      () =>
        document.querySelector('.detail .preview [data-example]') ||
        document.querySelector('.directory-index'),
      null,
      { timeout: TIMEOUT },
    );
    const candidate = page.locator('.detail .preview [data-example]');
    const found = (await candidate.count()) ? await candidate.first().getAttribute('data-example') : null;
    if (found !== component)
      throw new ProbeError(
        'UNKNOWN_COMPONENT',
        'The built directory does not contain that component or example.',
      );
    const heading = (await page.locator('.detail > header h1').textContent())?.trim();
    if (!heading || heading.length > 100)
      throw new ProbeError('CATALOG_UNAVAILABLE', 'The built component could not be inspected.');
    return heading;
  } catch (error) {
    if (error instanceof ProbeError) throw error;
    throw new ProbeError('CATALOG_UNAVAILABLE', 'The built component could not be inspected.');
  } finally {
    await context.close().catch(() => {});
  }
}

function record(checks, code, pass, scenario, evidence = {}) {
  checks.push({ code, status: pass ? 'pass' : 'fail', scenario, evidence });
}

async function inspectScenario(browser, origin, component, alias, expectedHeading, scenario) {
  const checks = [];
  const { context, page, observed } = await contextFor(browser, origin, scenario);
  try {
    await page.goto(`${origin}/#/components/${component}`, {
      waitUntil: 'domcontentloaded',
      timeout: TIMEOUT,
    });
    const demo = page.locator('.detail .preview [data-example]');
    await demo.waitFor({ state: 'visible', timeout: TIMEOUT });
    await deadline(
      page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }),
    );
    await page
      .waitForFunction((expected) => document.title.includes(expected), expectedHeading, { timeout: TIMEOUT })
      .catch(() => {});
    const actual = await page.evaluate((expected) => {
      const heading = document.querySelector('.detail > header h1');
      const example = document.querySelector('.detail .preview [data-example]');
      return {
        heading: Boolean(heading?.textContent?.trim() === expected && heading.getClientRects().length),
        title: Boolean(document.title.trim() && document.title.includes(expected)),
        example: example?.getAttribute('data-example') ?? '',
        exampleContent: Boolean(example?.children.length),
        language: document.documentElement.lang,
        theme: document.documentElement.dataset.mpTheme,
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
      };
    }, expectedHeading);
    const exampleId = validComponent(actual.example) ? actual.example : null;
    record(checks, 'TITLE_PRESENT', actual.heading && actual.title, scenario, {
      heading: actual.heading,
      title: actual.title,
    });
    record(
      checks,
      'EXAMPLE_PRESENT',
      Boolean(exampleId && actual.exampleContent && (!alias || exampleId === component)),
      scenario,
      { example: exampleId, content: actual.exampleContent },
    );
    record(
      checks,
      'ENVIRONMENT',
      actual.language === (scenario.locale === 'zh' ? 'zh-CN' : 'en') &&
        actual.theme === scenario.theme &&
        actual.reduced === (scenario.motion === 'reduce'),
      scenario,
      {
        languageMatches: actual.language === (scenario.locale === 'zh' ? 'zh-CN' : 'en'),
        themeMatches: actual.theme === scenario.theme,
        motionMatches: actual.reduced === (scenario.motion === 'reduce'),
      },
    );
    record(checks, 'PAGE_OVERFLOW', actual.documentWidth <= actual.viewportWidth + 1, scenario, {
      viewportWidth: actual.viewportWidth,
      documentWidth: actual.documentWidth,
    });
    try {
      const results = await deadline(new AxeBuilder({ page }).analyze());
      const violations = results.violations
        .filter((item) => item.impact === 'serious' || item.impact === 'critical')
        .map((item) => ({
          id: /^[a-z0-9-]{1,80}$/.test(item.id) ? item.id : 'unknown',
          impact: item.impact,
          nodes: item.nodes.length,
        }));
      record(checks, 'AXE_SERIOUS', violations.length === 0, scenario, { violations });
    } catch {
      record(checks, 'AXE_UNAVAILABLE', false, scenario);
    }
  } catch {
    record(checks, 'PAGE_UNAVAILABLE', false, scenario);
  } finally {
    record(checks, 'JAVASCRIPT_ERRORS', observed.pageErrors === 0, scenario, { count: observed.pageErrors });
    record(checks, 'NETWORK_BLOCKED', observed.blockedRequests === 0, scenario, {
      count: observed.blockedRequests,
    });
    await context.close().catch(() => {});
  }
  return checks;
}

/** Probe one family/example of the existing site-dist snapshot. No project data is persisted. */
export async function probe(options = {}) {
  const result = {
    schemaVersion: '1.0',
    operationId: randomUUID(),
    command: 'probe',
    status: 'error',
    generatedAt: new Date().toISOString(),
    scope: 'built-site-only',
    component: null,
    build: null,
    selection: null,
    checks: [],
  };
  let server;
  let browser;
  try {
    validateOptions(options);
    const build = await snapshotBuild();
    result.build = { sha256: build.sha256, fileCount: build.fileCount };
    const served = await serveSnapshot(build.files);
    server = served.server;
    try {
      browser = await chromium.launch({
        headless: true,
        timeout: TIMEOUT,
        args: ['--disable-background-networking'],
      });
    } catch {
      throw new ProbeError('BROWSER_UNAVAILABLE', 'Chromium could not be started.');
    }
    const catalog = await directory(browser, served.origin);
    const selectionDate = options.date ?? new Date();
    const component = options.component ?? selectFamily(catalog.families, selectionDate);
    const alias = !catalog.families.includes(component);
    const expectedHeading = alias
      ? await validateAlias(browser, served.origin, component)
      : catalog.labels.get(component);
    result.component = component;
    result.selection = {
      method: options.component ? 'explicit' : 'utc-daily',
      familyCount: catalog.families.length,
      utcDate: new Date(utcDay(selectionDate) * DAY).toISOString().slice(0, 10),
      alias,
    };
    record(result.checks, 'DIRECTORY_JAVASCRIPT_ERRORS', catalog.observed.pageErrors === 0, null, {
      count: catalog.observed.pageErrors,
    });
    record(result.checks, 'DIRECTORY_NETWORK_BLOCKED', catalog.observed.blockedRequests === 0, null, {
      count: catalog.observed.blockedRequests,
    });
    for (const scenario of CASES)
      result.checks.push(
        ...(await inspectScenario(browser, served.origin, component, alias, expectedHeading, scenario)),
      );
    result.status = result.checks.every((check) => check.status === 'pass') ? 'ok' : 'issues';
  } catch (error) {
    const safe =
      error instanceof ProbeError ? error : new ProbeError('PROBE_FAILED', 'The local probe failed.');
    result.error = { code: safe.code, message: safe.message };
  } finally {
    let cleanupFailed = false;
    if (browser) {
      try {
        await browser.close();
      } catch {
        cleanupFailed = true;
      }
    }
    try {
      await closeServer(server);
    } catch {
      cleanupFailed = true;
    }
    if (cleanupFailed) {
      result.status = 'error';
      result.error = {
        code: 'CLEANUP_FAILED',
        message: 'The local browser or server did not close cleanly.',
      };
    }
  }
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let result;
  try {
    result = await probe(parseProbeArgs(process.argv.slice(2)));
  } catch (error) {
    const safe =
      error instanceof ProbeError ? error : new ProbeError('PROBE_FAILED', 'The local probe failed.');
    result = {
      schemaVersion: '1.0',
      operationId: randomUUID(),
      command: 'probe',
      status: 'error',
      generatedAt: new Date().toISOString(),
      scope: 'built-site-only',
      component: null,
      build: null,
      selection: null,
      checks: [],
      error: { code: safe.code, message: safe.message },
    };
  }
  process.stdout.write(`${JSON.stringify(result)}\n`);
  if (result.status !== 'ok') process.exitCode = 1;
}
