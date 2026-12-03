import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://alessandrodifa.com',
  trailingSlash: 'never',

  build: {
    format: 'file'
  },

  vite: {
    build: {
      // Mantiene i prefissi -webkit- (background-clip: text, mask) per i browser meno recenti
      cssTarget: ['chrome87', 'safari14', 'firefox78', 'edge88']
    },
    server: {
      allowedHosts: true
    }
  },

  integrations: [react()]
});