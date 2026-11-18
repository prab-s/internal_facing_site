import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [sveltekit({
    adapter: adapter({ pages: 'build', assets: 'build', fallback: 'index.html' }),
    preprocess: vitePreprocess()
  })],
  build: {
    chunkSizeWarningLimit: 1400
  },
  server: {
    host: '0.0.0.0',
    port: 8001,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8002',
        changeOrigin: true,
        xfwd: true
      }
    },
    allowedHosts: ['localhost', 'xps.local', '*bitrep.nz']
  }
});
