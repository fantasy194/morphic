import assert from 'node:assert/strict';

// React escapes attribute values, so this finds opening tags without relying on
// attribute order or on the other class tokens emitted by a component.
const tagPattern = /<([A-Za-z][\w:-]*)(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>/g;

export function attribute(tag, name) {
  return tag[0].match(new RegExp(`(?:\\s)${name}="([^"]*)"`))?.[1];
}

export function elementsWithClass(markup, className) {
  return [...markup.matchAll(tagPattern)].filter((tag) =>
    (attribute(tag, 'class') ?? '').split(/\s+/).includes(className),
  );
}

export function elementWithClass(markup, className, tagName = 'span') {
  const matches = elementsWithClass(markup, className);
  assert.equal(matches.length, 1, `expected one ${className} element`);
  assert.equal(matches[0][1], tagName, `${className} uses a ${tagName} element`);
  return matches[0];
}

// Match a same-named closing tag while accounting for nested instances of it.
// This preserves checks on actual descendants when the renderer adds attributes.
export function contentsOf(markup, opening) {
  const tagName = opening[1];
  const tags = new RegExp(`<(/?)${tagName}(?=[\\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>`, 'g');
  tags.lastIndex = opening.index + opening[0].length;
  let depth = 1;
  for (let match = tags.exec(markup); match; match = tags.exec(markup)) {
    if (match[1]) depth -= 1;
    else if (!match[0].endsWith('/>')) depth += 1;
    if (depth === 0) return markup.slice(opening.index + opening[0].length, match.index);
  }
  assert.fail(`missing closing ${tagName} tag`);
}
