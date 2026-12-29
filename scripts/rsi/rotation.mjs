const ID = /^[A-Za-z][A-Za-z0-9]{0,63}$/;
export const DAY = 86_400_000;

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
