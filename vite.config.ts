import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Never load `.env` into the client build: the server's `.env` contains
  // NODE_ENV=development, which would otherwise make `vite build` ship the
  // development React bundle. The app has no VITE_* variables.
  envDir: false,
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    allowedHosts: [
      '.nellaidhoo.gov.mv', // Leading dot allows the domain and all subdomains
    ],
    proxy: {
      // Keep the browser's Host header so the API's same-origin guard
      // (Origin host === Host) still passes through the dev proxy.
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: false,
      },
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
