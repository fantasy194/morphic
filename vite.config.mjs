import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const local = (path) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  root: local('./site/'),
  base: './',
  plugins: [tailwindcss()],
  resolve: {
    alias: [
      { find: /^@fantasy194\/morphic\/styles\.css$/, replacement: local('./src/styles.css') },
      { find: /^@fantasy194\/morphic\/core$/, replacement: local('./src/core/index.ts') },
      { find: /^@fantasy194\/morphic$/, replacement: local('./src/index.ts') },
    ],
  },
  server: { fs: { allow: [local('./')] } },
  build: {
    outDir: local('./site-dist/'),
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 1 },
            // Share common controls without pulling every example into the directory.
            { name: 'shared', minShareCount: 12 },
          ],
        },
      },
      onLog(level, log, handler) {
        // The site is entirely client-side. The library ships directives intact via tsc.
        if (log.code === 'MODULE_LEVEL_DIRECTIVE' && log.message.includes('use client')) return;
        handler(level, log);
      },
    },
  },
});
