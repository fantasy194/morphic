import catalog from './catalog.json';

export const title = (name: string) =>
  name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^AI(?=[A-Z])/, 'AI ');

export { catalog };
export type Entry = (typeof catalog)[number];

export const groups = [
  ['Foundations', '基础组件'],
  ['Inputs', '输入'],
  ['Selection', '选择'],
  ['Navigation', '导航'],
  ['Overlays', '浮层'],
  ['Feedback', '反馈'],
  ['Motion', '动效'],
  ['Morphic Data', 'Morphic 数据'],
] as const;

// Only roots are destinations in the index. Each example keeps a shareable URL,
// source file and declaration, even when two examples use the same component.
export const components = groups.flatMap(([group, groupZh]) =>
  catalog
    .filter((item) => item.group === group)
    .map((root) => ({
      name: root.name,
      id: root.component ?? root.name,
      label: root.title ?? title(root.component ?? root.name),
      group,
      groupZh,
      examples: [root, ...catalog.filter((item) => item.family === root.name)],
    })),
);

export function componentFor(entry: Entry) {
  return components.find((item) => item.name === (entry.family ?? entry.name))!;
}

// Old deep links still resolve to their individual examples. Links generated
// here use the public component name and the capability being demonstrated.
export function resolveExample(slug?: string, key?: string): Entry | undefined {
  if (slug === 'SectionHeader')
    return resolveExample('Surface', key === 'workspace' ? 'workspace' : 'heading');
  if (slug === 'ToastViewport' || slug === 'Toast')
    return resolveExample('SourceToast', key === 'store' ? 'store' : 'viewport');
  const family = components.find(({ id }) => id === slug);
  if (!family) return catalog.find(({ name }) => name === slug);
  return family.examples.find(({ exampleKey }) => exampleKey === key) ?? family.examples[0];
}

export function route(name: string) {
  const entry = resolveExample(name);
  const path = entry ? componentFor(entry).id : name;
  return '#/components/' + path + (entry?.exampleKey ? '/' + entry.exampleKey : '');
}

export function componentTitle(name: string) {
  const entry = resolveExample(name);
  return entry ? componentFor(entry).label : title(name);
}

const normalize = (value: string) => value.toLowerCase().replace(/[\s_-]+/g, '');

export function searchComponents(query: string) {
  const key = normalize(query);
  const matches = (...fields: (string | undefined)[]) =>
    fields.some((field) => field && normalize(field).includes(key));
  const named = components.flatMap((component) => {
    const example = component.examples.find((item) =>
      matches(
        item.name,
        item.title,
        item.component,
        item.exampleKey,
        item.example?.en,
        item.example?.zh,
        component.id + (item.exampleKey ?? ''),
        component.id + (item.example?.en ?? ''),
      ),
    );
    return example ? [{ component, example }] : [];
  });
  if (named.length) return named;
  return components.flatMap((component) => {
    const example = component.examples.find((item) =>
      matches(component.group, component.groupZh, item.description, item.zh),
    );
    return example ? [{ component, example }] : [];
  });
}
