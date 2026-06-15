import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  optimizeDeps: {
    // Fuerza a Vite a pre-bundlear libheif-js correctamente (es CJS)
    include: ['libheif-js'],
  },
  assetsInclude: ['**/*.wasm'],
});
