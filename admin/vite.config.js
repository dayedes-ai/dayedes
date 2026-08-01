import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

// Module manifests live in `src/modules/<name>/index.js` and contain JSX,
// so the react plugin is configured to transform `.js` as well as `.jsx`.
export default defineConfig({
  plugins: [react({ include: /\.(js|jsx)$/ })],
  // Vite's esbuild pass must also treat `src/**/*.js` as JSX (module manifests).
  esbuild: { include: /src\/.*\.[jt]sx?$/, exclude: [], loader: 'jsx' },
  optimizeDeps: { esbuildOptions: { loader: { '.js': 'jsx' } } },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5174,
    strictPort: false,
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
      '/static': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
  preview: { port: 5174 },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
})
