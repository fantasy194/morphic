import { createContext, useContext } from 'react';
import metadata from '../package.json';

export const version = metadata.version;
export const repo = 'https://github.com/fantasy194/morphic';
export const install = `npm install ${metadata.name}@${version}`;
export const installGit = `npm install git+${repo}.git#v${version}`;
export const language = createContext(false);
export function useLocale() {
  return useContext(language) ? ('zh' as const) : ('en' as const);
}
export function useText() {
  const zh = useContext(language);
  return (english: string, chinese: string) => (zh ? chinese : english);
}

export { route, title } from './component-index';
