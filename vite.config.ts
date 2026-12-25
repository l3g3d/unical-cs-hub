import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/.netlify/functions': {
        target: 'http://127.0.0.1:8889',
        changeOrigin: true,
      },
    },
  }
});
