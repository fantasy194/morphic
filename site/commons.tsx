import { createContext, useContext, type ComponentType } from 'react';
import catalog from './catalog.json';
import metadata from '../package.json';

export { catalog };
export const version = metadata.version;
export const repo = 'https://github.com/fantasy194/morphic';
export const install = `npm install git+${repo}.git#v${version}`;
export const language = createContext(false);
export function useLocale() {
  return useContext(language) ? ('zh' as const) : ('en' as const);
}
export function useText() {
  const zh = useContext(language);
  return (english: string, chinese: string) => (zh ? chinese : english);
}

export const route = (name: string) => '#/components/' + name;
export const title = (name: string) =>
  name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^AI(?=[A-Z])/, 'AI ');

export function Demo({
  name,
  component: Example,
}: {
  name: string;
  component: ComponentType<{ locale?: string }>;
}) {
  const zh = useContext(language);
  return (
    <div className="demo" data-example={name}>
      <Example key={zh ? 'zh' : 'en'} locale={zh ? 'zh' : 'en'} />
    </div>
  );
}
