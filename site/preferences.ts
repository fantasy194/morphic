export function preference(key: string) {
  try {
    return localStorage.getItem('morphic-' + key);
  } catch {
    return null;
  }
}

export function save(key: string, value: string) {
  try {
    localStorage.setItem('morphic-' + key, value);
  } catch {
    /* Storage can be disabled. */
  }
}
