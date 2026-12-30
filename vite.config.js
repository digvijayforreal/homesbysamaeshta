import { defineConfig } from 'vite';

// GitHub Pages serves the site from /<repo>/, so the deploy workflow sets
// BASE_PATH. Local dev and other hosts use the root.
export default defineConfig({
  base: process.env.BASE_PATH || '/',
});
