import { defineConfig } from 'vite';

// Relative asset paths: the built site works from any folder
// (e.g. https://<user>.github.io/<repo>/, even after a repo rename) or a domain root.
export default defineConfig({
  base: './',
});
