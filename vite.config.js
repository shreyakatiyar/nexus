import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: true } },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const pkg = /node_modules[\/](@[^\/]+[\/][^\/]+|[^\/]+)[\/]/.exec(id)?.[1]; // package name, e.g. "@tanstack/react-table"
          if (!pkg) return;
          // Vendor groups that every page needs. The charts library is deliberately NOT grouped: left to the
          // bundler it lands in a chunk shared only by the Dashboard and Analytics pages.
          if (['react', 'react-dom', 'scheduler', 'react-is', 'use-sync-external-store'].includes(pkg)) return 'react';
          // Table and virtualizer are only needed on the Users page, so they ship as their own chunk.
          if (['@tanstack/react-table', '@tanstack/table-core', '@tanstack/react-virtual', '@tanstack/virtual-core'].includes(pkg)) return 'table';
          if (pkg.startsWith('@tanstack/')) return 'query';
          if (pkg === 'react-router' || pkg === 'react-router-dom') return 'router';
        },
      },
    },
  },
  test: { environment: 'jsdom', globals: true, setupFiles: ['./src/test-setup.js'] },
});
