import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { testDataWriter } from './viteTestData.ts';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), testDataWriter()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
