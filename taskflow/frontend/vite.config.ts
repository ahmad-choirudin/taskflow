import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: {
    host: true,
    allowedHosts: ['.app.github.dev'],
    // API diakses lewat port yang sama, jadi tidak perlu CORS di Codespaces.
    proxy: { '/api': 'http://localhost:3000' },
  },
});
