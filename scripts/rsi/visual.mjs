import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withProbeSession } from './probe.mjs';
import { ProbeError, probeTargets, validComponent } from './rotation.mjs';
import {
  ROOT,
  MAX_STATE_BYTES,
  RsiError,
  atomicJson,
  atomicText,
  fingerprintValid,
  hash,
  now,
  readJson,
  requireCondition,
  stateDirectory,
} from './storage.mjs';

const scenes = [
  {
    name: 'desktop',
    width: 1440,
    height: 1000,
    locale: 'zh',
    theme: 'light',
    motion: 'reduce',
    timezoneId: 'UTC',
  },
  {
    name: 'mobile',
    width: 375,
    height: 812,
    locale: 'en',
    theme: 'dark',
    motion: 'reduce',
    timezoneId: 'UTC',
  },
];
const fixedTime = '2026-12-29T09:00:00Z';
const usage =
  'Choose --component <name> or --examples. Optional --baseline <captureId>, --preview-port <port> and --state-dir <dir>.';

export function visualArgs(args) {
  const seen = new Set();
  let dir = stateDirectory(),
    port = 5173,
    selection,
    baseline;
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    requireCondition(!seen.has(key), 'USAGE', usage);
    seen.add(key);
    if (key === '--examples' && !selection) {
      selection = '*';
      continue;
    }
    const value = args[++i];
    requireCondition(value && !value.startsWith('--'), 'USAGE', usage);
    if (key === '--component' && !selection && validComponent(value)) selection = value;
    else if (key === '--baseline' && fingerprintValid(value)) baseline = value;
    else if (key === '--state-dir') dir = stateDirectory(value);
    else if (key === '--preview-port' && /^[1-9]\d{3,4}$/.test(value) && +value >= 1024 && +value <= 65535)
      port = +value;
    else throw new RsiError('USAGE', usage);
  }
  requireCondition(selection, 'USAGE', usage);
  return { folder: path.join(dir, 'visual'), port, selection, baseline };
}

export async function readBaseline({ folder, baseline, selection }) {
  if (!baseline) return null;
  requireCondition(fingerprintValid(baseline), 'USAGE', usage);
  const saved = await readJson(path.join(folder, baseline + '.json'), true, MAX_STATE_BYTES);
  requireCondition(
    saved &&
      hash(JSON.stringify(saved)) === baseline &&
      saved.schemaVersion === '1.0' &&
      saved.command === 'visual' &&
      fingerprintValid(saved.build?.sha256) &&
      fingerprintValid(saved.build.sourceSha256) &&
      Array.isArray(saved.examples) &&
      saved.examples.length > 0 &&
      saved.examples.length <= 1000 &&
      saved.examples.every(
        (e) =>
          validComponent(e.id) &&
          Array.isArray(e.views) &&
          e.views.length === scenes.length &&
          e.views.every(
            (v) =>
              v?.id === e.id &&
              typeof v.png === 'string' &&
              Array.isArray(v.controls) &&
              v.controls.length <= 4096,
          ),
      ) &&
      new Set(saved.examples.map((e) => e.id)).size === saved.examples.length,
    'INVALID_CAPTURE',
    'The local reference capture is missing or damaged.',
  );
  requireCondition(
    saved.selection === selection,
    'SELECTION_MISMATCH',
    'Use the same selection as the reference capture.',
  );
  return saved;
}

// Take screenshots of the examples only, without page chrome, draft data or
// animations. The screenshots retain their intrinsic dimensions in the report.
async function screenshot(page, origin, item, scene) {
  await page.goto(origin + '/#/components/' + item.route, { waitUntil: 'domcontentloaded' });
  const card = page.locator('.detail .preview');
  await card.locator('[data-example="' + item.id + '"]').waitFor({ state: 'visible' });
  await card.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  const stats = await card.evaluate(async (node) => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const rect = node.getBoundingClientRect(),
      n = (value) => Math.round(value * 10) / 10;
    const demo = node.querySelector('[data-example]');
    const controls = [
      ...demo.querySelectorAll(
        'a[href],button,input:not([type="hidden"]),textarea,select,[role=slider],[role=checkbox],[role=switch],[role=tab],[role=radio]',
      ),
    ]
      .filter((el) => el.getClientRects().length && el.getBoundingClientRect().width > 0)
      .map((el) => {
        const b = el.getBoundingClientRect();
        return {
          k: el.getAttribute('role') || el.tagName,
          w: n(b.width),
          h: n(b.height),
          x: n(b.left - rect.left),
          y: n(b.top - rect.top),
        };
      });
    return {
      lang: document.documentElement.lang,
      theme: document.documentElement.dataset.mpTheme,
      id: demo.dataset.example,
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      w: n(rect.width),
      h: n(rect.height),
      over: Math.max(0, document.documentElement.scrollWidth - innerWidth),
      controls,
    };
  });
  requireCondition(
    stats.id === item.id &&
      stats.lang.startsWith(scene.locale) &&
      stats.theme === scene.theme &&
      stats.reduced &&
      stats.w > 0 &&
      stats.w <= 2048 &&
      stats.h > 0 &&
      stats.h <= 4096,
    'VIEW_MISMATCH',
    'Check the example, viewport and language before comparing.',
  );
  const png = await card.screenshot({ animations: 'disabled', caret: 'hide', timeout: 15000 });
  return { ...stats, png: png.toString('base64') };
}

// Compare pixels at their original scale after centering both captures.
// Changes in interactive structure remain a separate signal from paint.
async function comparePixels(images) {
  const pair = await Promise.all(
    images.map(async (data) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + data;
      await image.decode();
      return image;
    }),
  );
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(...pair.map((i) => i.width));
  canvas.height = Math.max(...pair.map((i) => i.height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const [a, b] = pair.map((image) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      image,
      Math.floor((canvas.width - image.width) / 2),
      Math.floor((canvas.height - image.height) / 2),
    );
    return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  });
  let pixelDelta = 0;
  for (let i = 0; i < a.length; i += 4)
    if (
      Math.max(
        Math.abs(a[i] - b[i]),
        Math.abs(a[i + 1] - b[i + 1]),
        Math.abs(a[i + 2] - b[i + 2]),
        Math.abs(a[i + 3] - b[i + 3]),
      ) > 12
    )
      pixelDelta++;
  return { pixelDelta, percent: Math.round((pixelDelta * 10000) / canvas.width / canvas.height) / 100 };
}

export function dimensions(a, b) {
  const equalControls =
    a.controls.length === b.controls.length && a.controls.every((v, i) => v.k === b.controls[i].k);
  const maxMove = equalControls
    ? Math.max(
        0,
        ...a.controls.map((v, i) =>
          Math.max(
            ...['x', 'y', 'w', 'h'].map((k) => Math.round(Math.abs(v[k] - b.controls[i][k]) * 10) / 10),
          ),
        ),
      )
    : null;
  return { equalControls, maxMove, height: Math.round((b.h - a.h) * 10) / 10 };
}

function imageRef(images, view) {
  const data = Buffer.from(view.png, 'base64');
  requireCondition(
    data.length >= 24 &&
      data.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
      data.readUInt32BE(16) <= 2050 &&
      data.readUInt32BE(20) <= 4098,
    'INVALID_CAPTURE',
    'Expected a bounded PNG.',
  );
  const id = hash(data);
  images[id] = 'data:image/png;base64,' + data.toString('base64');
  return { id, count: view.controls.length, over: view.over };
}

export function templateText(template, brand, data) {
  return template
    .replace('__BRAND__', () => 'data:image/svg+xml;base64,' + brand.toString('base64'))
    .replace('__DATA__', () => JSON.stringify(data).replaceAll('<', '\\u003c'));
}

function plan(catalog, families, selection) {
  const targets = probeTargets(catalog, families);
  const labels = {
    Motion: '动效',
    Navigation: '导航',
    Foundations: '基础组件',
    Inputs: '输入',
    Selection: '选择',
    Feedback: '反馈',
    Overlays: '浮层',
    'Morphic Data': '数据展示',
  };
  const records = new Map(catalog.map((item) => [item.name, item]));
  const entries = targets
    .filter((t) => selection === '*' || t.component === selection || t.example === selection)
    .map((t) => {
      const record = records.get(t.example);
      const family = records.get(record.family ?? record.name);
      return {
        id: t.example,
        family: t.family,
        groupName: labels[family.group],
        label: record.example?.zh ?? '',
        description: record.zh ?? '',
        route: t.family + (t.key ? '/' + t.key : ''),
        views: [],
      };
    });
  requireCondition(
    entries.length && (selection === '*' || entries.length === 1),
    'UNKNOWN_COMPONENT',
    'Select a single catalog example or all examples.',
  );
  return entries.sort((a, b) => a.family.localeCompare(b.family, 'en') || a.id.localeCompare(b.id, 'en'));
}

async function collect(root, selection, previous, progress, session) {
  const { build, browserVersion, families, origin, openView } = session;
  const environment = { platform: process.platform, engine: 'chromium', browserVersion, fixedTime, scenes };
  if (previous)
    requireCondition(
      JSON.stringify(previous.environment) === JSON.stringify(environment),
      'ENVIRONMENT_MISMATCH',
      'Capture both versions with the same browser, platform and scenes.',
    );
  const catalog = await readJson(path.join(root, 'site/catalog.json'));
  const examples = plan(catalog, families, selection);
  const saved = {
    schemaVersion: '1.0',
    command: 'visual',
    selection,
    environment,
    build,
    examples,
    generatedAt: now(),
  };
  const baseline = new Map(previous?.examples.map((e) => [e.id, e]));
  const ids = new Set(examples.map((e) => e.id));
  const removed = [...baseline.keys()].filter((id) => !ids.has(id));
  const report = {
    head: build.sha256,
    ref: previous?.build.sha256,
    old: baseline.size,
    baseLabel: previous?.version,
    removed,
    scenarios: scenes,
    examples: [],
    images: {},
  };
  const findings = [];
  for (const item of examples) {
    const reference = baseline.get(item.id);
    const row = { ...item, views: [] };
    for (const [i, scene] of scenes.entries()) {
      const { context, page, observed } = await openView(scene);
      try {
        await page.clock.setFixedTime(new Date(fixedTime));
        const next = await screenshot(page, origin, item, scene);
        if (!saved.version) {
          const text = (await page.locator('.mast .version, .mast .preview-label').allTextContents())
            .join(' ')
            .trim();
          if (/^v\d+\.\d+\.\d+(?: Next)?$/.test(text)) saved.version = report.currentLabel = text;
        }
        item.views.push(next);
        const view = { next: imageRef(report.images, next) };
        const base = reference?.views[i];
        if (base) {
          view.baseline = imageRef(report.images, base);
          const pixels =
            base.png === next.png
              ? { pixelDelta: 0, percent: 0 }
              : await page.evaluate(comparePixels, [base.png, next.png]);
          view.delta = { ...pixels, ...dimensions(base, next) };
        }
        if (
          next.over > 0 ||
          (view.delta &&
            (view.delta.pixelDelta || !view.delta.equalControls || view.delta.maxMove || view.delta.height))
        ) {
          findings.push({ example: item.id, scene: scene.name, overflow: next.over, ...view.delta });
        }
        requireCondition(
          !observed.pageErrors && !observed.blockedRequests,
          'RENDER_FAILED',
          'A script failed or the example attempted an external request.',
        );
        row.views.push(view);
      } catch (e) {
        throw new RsiError(
          e instanceof RsiError ? e.code : 'RENDER_FAILED',
          'Check ' + item.id + ' in the ' + scene.name + ' viewport.',
        );
      } finally {
        await context.close();
      }
    }
    report.examples.push(row);
    progress?.(report.examples.length, examples.length, item.id);
  }
  const added = previous ? examples.filter((e) => !baseline.has(e.id)).map((e) => e.id) : [];
  return { saved, report, findings, added, removed };
}

// An explicit local capture ID pins the comparison. Never run a historical
// revision or download a reference from an issue, URL or branch name.
export async function visual(args, { root = ROOT, progress } = {}) {
  try {
    const options = visualArgs(args);
    const { folder, selection, port, baseline } = options;
    const previous = await readBaseline(options);
    const { saved, report, findings, added, removed } = await withProbeSession(
      (session) => collect(root, selection, previous, progress, session),
      root,
    );
    const captureId = hash(JSON.stringify(saved));
    const template = await readFile(new URL('visual.html', import.meta.url), 'utf8');
    const brand = await readFile(path.join(root, 'assets/morphic.svg'));
    const html = templateText(template, brand, {
      ...report,
      port,
      generatedAt: saved.generatedAt,
      environment: saved.environment,
    });
    const review = hash(html) + '.html';
    await mkdir(folder, { recursive: true });
    await atomicJson(path.join(folder, captureId + '.json'), saved);
    await atomicText(path.join(folder, review), html);
    return {
      status: 'ok',
      command: 'visual',
      scope: 'review-only',
      captureId,
      baseline,
      build: saved.build,
      examples: saved.examples.length,
      scenes: scenes.length,
      added,
      removed,
      findings,
      report: path.relative(ROOT, path.join(folder, review)).replaceAll('\\', '/'),
    };
  } catch (error) {
    const safe =
      error instanceof RsiError || error instanceof ProbeError
        ? error
        : new RsiError('VISUAL_FAILED', 'Check the build, Chromium and local capture files.');
    return { status: 'error', command: 'visual', error: { code: safe.code, message: safe.message } };
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await visual(process.argv.slice(2), {
    progress: (done, count, id) => {
      if (process.stderr.isTTY) process.stderr.write(done + '/' + count + ' ' + id + '\n');
    },
  });
  process.stdout.write(JSON.stringify(result) + '\n');
  if (result.status !== 'ok') process.exitCode = 1;
}
