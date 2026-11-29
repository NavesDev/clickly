/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Two pages share this project and its design system (architecture D11):
//   default mode → index.html → dist/        the app, served by Clickly.exe
//   --mode setup → setup.html → dist-setup/  the installer, served by ClicklySetup.exe
// The cores serve these folders through a WebView2 virtual host, so asset paths stay relative.
export default defineConfig(({ mode }) => {
  const setup = mode === 'setup';
  return {
    base: './',
    plugins: [react()],
    build: {
      outDir: setup ? 'dist-setup' : 'dist',
      emptyOutDir: true,
      assetsInlineLimit: 0,
      rollupOptions: { input: setup ? 'setup.html' : 'index.html' },
    },
    server: { port: setup ? 5175 : 5173, strictPort: true },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
      css: { modules: { classNameStrategy: 'non-scoped' } },
    },
  };
});
