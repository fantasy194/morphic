const ID = /^[A-Za-z][A-Za-z0-9]{0,63}$/;
export const DAY = 86_400_000;

// Validate trusted repository route metadata against the directory actually
// served. A removed example must not silently fall back to its family root.
export function probeTargets(catalog, families) {
  const check = (ok) => {
    if (!ok)
      throw new ProbeError(
        'CATALOG_MISMATCH',
        'Check the component catalog and rebuild the site before sweeping.',
      );
  };
  check(
    Array.isArray(catalog) &&
      catalog.length > 0 &&
      catalog.length <= 1000 &&
      new Set(catalog.map((item) => item?.name)).size === catalog.length &&
      catalog.every((item) => validComponent(item?.name)),
  );
  const roots = new Map(
    catalog.filter((item) => !item.family).map((item) => [item.name, item.component ?? item.name]),
  );
  const paths = new Set(roots.values());
  check(
    roots.size > 0 &&
      paths.size === roots.size &&
      families.length === roots.size &&
      new Set(families).size === roots.size &&
      families.every((name) => validComponent(name) && paths.has(name)),
  );
  const ids = new Set();
  const routes = new Set();
  const entries = catalog.map((item) => {
    const family = roots.get(item.family ?? item.name);
    const key = item.exampleKey;
    const component = item.family ? item.name : family;
    check(validComponent(family) && (item.family ? validComponent(key) : key === undefined));
    const route = family + (key ? '/' + key : '');
    check(!ids.has(component) && !routes.has(route));
    ids.add(component);
    routes.add(route);
    return { component, family, key, example: item.name };
  });
  return entries.sort((a, b) => (a.component < b.component ? -1 : 1));
}

export class ProbeError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export function validComponent(value) {
  return typeof value === 'string' && ID.test(value);
}

export function utcDay(value) {
  let date;
  if (value instanceof Date) {
    date = new Date(value.getTime());
  } else if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    date = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value)
      throw new ProbeError('INVALID_DATE', 'Expected a valid UTC date.');
  } else {
    throw new ProbeError('INVALID_DATE', 'Expected a Date or YYYY-MM-DD UTC date.');
  }
  if (!Number.isFinite(date.getTime())) throw new ProbeError('INVALID_DATE', 'Expected a valid UTC date.');
  return Math.floor(date.getTime() / DAY);
}

/** Pick one family per UTC day from a sorted, unique list of built directory IDs. */
export function selectFamily(families, date = new Date()) {
  if (
    !Array.isArray(families) ||
    families.length === 0 ||
    families.length > 500 ||
    !families.every(validComponent) ||
    new Set(families).size !== families.length
  ) {
    throw new ProbeError('INVALID_FAMILIES', 'Expected unique directory family IDs.');
  }
  const ordered = [...families].sort();
  const day = utcDay(date);
  return ordered[((day % ordered.length) + ordered.length) % ordered.length];
}
