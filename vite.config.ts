import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Netlify sets URL at build time; index.html uses VITE_SITE_URL for Open Graph tags
process.env.VITE_SITE_URL ??= process.env.URL ?? 'http://localhost:4173';

export default defineConfig({
  base: '/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
