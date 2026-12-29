import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Relative asset URLs: dist/ works from any folder (Live Server, GitHub Pages
  // project sites, a sub-path) as well as from a domain root (Vercel).
  base: './',
  plugins: [react(), tailwindcss()],
});
