import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Netlify đặt biến URL khi build. index.html dùng %VITE_SITE_URL% cho thẻ Open Graph.
process.env.VITE_SITE_URL ??= process.env.URL ?? 'http://localhost:4173';

export default defineConfig({
  base: '/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
