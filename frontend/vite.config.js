import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { speechAssetsPlugin } from 'speech-to-speech/vite';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    speechAssetsPlugin({ copyForProduction: true }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  optimizeDeps: {
    include: ['onnxruntime-web', '@realtimex/piper-tts-web'],
    esbuildOptions: {
      target: 'esnext',
    },
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'esnext',
  },
  assetsInclude: ['**/*.wasm', '**/*.onnx'],
});
