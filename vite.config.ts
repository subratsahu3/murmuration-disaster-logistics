import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/murmuration-disaster-logistics/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
