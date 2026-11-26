import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/server.ts', 'src/cli.ts'],
  platform: 'node',
  format: 'esm',
  // The shared package ships TS source, so it is compiled into the bundle.
  deps: { alwaysBundle: ['@universo/shared'] },
});
