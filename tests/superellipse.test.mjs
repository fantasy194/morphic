import test from 'node:test';
import assert from 'node:assert/strict';
import { superellipsePath, createSuperellipseCorner } from '../dist/lib/geometry/superellipse.js';
const close = (a, b, tolerance = 1e-5) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);

function flattened(path, subdivisions = 24) {
  const tokens = path.match(/[MHVCLZ]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/gi) ?? [];
  const points = [];
  let current = { x: 0, y: 0 };
  let first = current;
  let i = 0;
  const number = () => Number(tokens[i++]);
  while (i < tokens.length) {
    const command = tokens[i++];
    if (command === 'M' || command === 'L') current = { x: number(), y: number() };
    else if (command === 'H') current = { ...current, x: number() };
    else if (command === 'V') current = { ...current, y: number() };
    else if (command === 'C') {
      const from = current;
      const a = { x: number(), y: number() };
      const b = { x: number(), y: number() };
      const end = { x: number(), y: number() };
      for (let k = 1; k <= subdivisions; k++) {
        const t = k / subdivisions;
        const s = 1 - t;
        points.push({
          x: s ** 3 * from.x + 3 * s ** 2 * t * a.x + 3 * s * t ** 2 * b.x + t ** 3 * end.x,
          y: s ** 3 * from.y + 3 * s ** 2 * t * a.y + 3 * s * t ** 2 * b.y + t ** 3 * end.y,
        });
      }
      current = end;
      continue;
    } else if (command === 'Z') current = first;
    else throw new Error(`Unexpected path command ${command}`);
    if (!points.length) first = current;
    points.push(current);
  }
  return points;
}

function distanceToPath(point, path) {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = Math.max(
      0,
      Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
    );
    best = Math.min(best, Math.hypot(point.x - a.x - t * dx, point.y - a.y - t * dy));
  }
  return best;
}

test('the exponent changes the actual Lamé corner and retains exact bounds', () => {
  const diagonals = [];
  for (const n of [2, 3, 4, 5]) {
    const path = superellipsePath(100, 40, n, 20);
    const points = flattened(path);
    const t = 0.5 ** (1 / n);
    const expected = { x: 80 + 20 * t, y: 20 - 20 * t };
    assert.ok(distanceToPath(expected, points) < 0.01);
    close(Math.min(...points.map((p) => p.x)), 0);
    close(Math.max(...points.map((p) => p.x)), 100);
    close(Math.min(...points.map((p) => p.y)), 0);
    close(Math.max(...points.map((p) => p.y)), 40);
    diagonals.push(expected.x);
  }
  assert.ok(diagonals[3] - diagonals[0] > 3);
});

test('a joined action rounds one end continuously and preserves the outer field profile', () => {
  const path = (progress) => superellipsePath(100, 40, 4, 20, 20, 0, { progress });
  const start = superellipsePath(100, 40, 4, 20);
  assert.equal(path(-1), start);
  assert.equal(path(NaN), start);
  const end = superellipsePath(100, 40, 4, 20, 20, 0, 'both');
  assert.equal(path(1), end);
  assert.equal(path(2), end);
  assert.equal((end.match(/ A /g) ?? []).length, 2);
  const left = 20 * 0.5 ** (1 / 4);
  for (const progress of [0, 0.25, 0.5, 0.75, 0.999]) {
    const points = flattened(path(progress));
    const right = 20 * 0.5 ** (1 / (4 - 2 * progress));
    for (const sign of [-1, 1]) {
      assert.ok(distanceToPath({ x: 20 - left, y: 20 + left * sign }, points) < 0.01);
      assert.ok(distanceToPath({ x: 80 + right, y: 20 + right * sign }, points) < 0.01);
    }
  }
});

test('the full Bézier corner closely follows the Lamé equation', () => {
  for (const n of [2, 2.5, 3, 4, 5]) {
    const geometry = createSuperellipseCorner(50, 30, n);
    for (let i = 0; i <= 400; i++) {
      const point = geometry.point(i / 400);
      const x = Math.max(0, point.x / 50);
      const y = Math.max(0, -point.y / 30);
      assert.ok(Math.abs(x ** n + y ** n - 1) < 0.003, `n=${n}, t=${i / 400}`);
    }
  }
});

test('inset corners follow the true outer normal at multiple angles', () => {
  const width = 92;
  const height = 36;
  const rx = 27.5;
  const ry = 22;
  const inset = 4;
  for (const n of [2, 3, 4, 5]) {
    const path = flattened(superellipsePath(width, height, n, rx, ry, inset));
    const diagonal = 0.5 ** (1 / n);
    for (const u of [0, diagonal * 0.18, diagonal * 0.44, diagonal * 0.72, diagonal]) {
      const v = (1 - u ** n) ** (1 / n);
      const gx = u ** (n - 1) / rx;
      const gy = v ** (n - 1) / ry;
      const length = Math.hypot(gx, gy);
      const expected = {
        x: width + inset - rx + rx * u - (inset * gx) / length,
        y: ry - inset - ry * v + (inset * gy) / length,
      };
      assert.ok(distanceToPath(expected, path) < 0.025, `n=${n} u=${u}`);
    }
  }
});

test('corner points and truncated Béziers share exact endpoints and tangents', () => {
  for (const n of [2, 3, 5]) {
    const geometry = createSuperellipseCorner(30, 24, n);
    assert.ok(geometry);
    for (const t of [0.01, 0.12, 0.125, 0.4, 0.5, 0.7, 0.99, 1]) {
      const p = geometry.point(t);
      const [a, b, c, d] = geometry.segments(t).at(-1);
      void a;
      void b;
      close(p.x, d.x);
      close(p.y, d.y);
      const length = Math.hypot(d.x - c.x, d.y - c.y);
      close(p.tx, (d.x - c.x) / length, 1e-7);
      close(p.ty, (d.y - c.y) / length, 1e-7);
      close(Math.hypot(p.nx, p.ny), 1);
      close(p.nx * p.tx + p.ny * p.ty, 0);
    }
  }
});

test('large insets remain inside their true convex offset without loops', () => {
  for (const [width, height, n, rx, ry, inset] of [
    [100, 40, 5, 30, 24, 20],
    [12.5, 7.25, 4.4, 13, 11, 8],
    [30, 30, 2, 20, 20, 12],
    [100, 80, 4.429727714, 52.743235715, 38.034864231, 15.612316866],
    [80, 140, 3.081909288, 51.359693725, 97.803840409, 30.23584031],
  ]) {
    const outer = flattened(superellipsePath(width + 2 * inset, height + 2 * inset, n, rx, ry));
    const inner = flattened(superellipsePath(width, height, n, rx, ry, inset));
    assert.ok(inner.length >= 4);
    for (const p of inner) {
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
      assert.ok(p.x >= -0.001 && p.x <= width + 0.001);
      assert.ok(p.y >= -0.001 && p.y <= height + 0.001);
      assert.ok(distanceToPath({ x: p.x + inset, y: p.y + inset }, outer) >= inset - 0.06);
    }
    let sign = 0;
    for (let i = 1; i + 1 < inner.length; i++) {
      const a = inner[i - 1],
        b = inner[i],
        c = inner[i + 1];
      const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
      if (Math.abs(cross) < 1e-5) continue;
      if (!sign) sign = Math.sign(cross);
      assert.equal(Math.sign(cross), sign);
    }
  }
});

test('fractional profiles have finite paths and exact endpoints throughout the slider range', () => {
  // This includes 3.5, where mirroring a floating coordinate used to round below zero.
  for (let i = 2000; i <= 5000; i++) {
    const n = i / 1000;
    const path = superellipsePath(161.5, 43, n, 24, 22, 3);
    assert.doesNotMatch(path, /NaN|Infinity|undefined/, `n=${n}`);
    const end = createSuperellipseCorner(27, 22, n).point(1);
    close(end.x, 27);
    close(end.y, 0);
    close(end.tx, 0);
    close(end.ty, 1);
  }
});

test('invalid and fractional values do not emit invalid path commands', () => {
  assert.equal(superellipsePath(0, 5, 3, 2), '');
  assert.equal(superellipsePath(5, Infinity, 3, 2), '');
  assert.match(superellipsePath(23.75, 8.5, NaN, 0), /Z$/);
  for (const n of [-2, 2, 3, 3.5, 5, 100, NaN]) {
    const path = superellipsePath(17.5, 10.25, n, 100, 100, 1.25);
    assert.ok(path && !/NaN|Infinity|undefined/.test(path));
    for (const point of flattened(path)) {
      assert.ok(point.x >= -0.001 && point.x <= 17.501);
      assert.ok(point.y >= -0.001 && point.y <= 10.251);
    }
  }
});
