import { defineConfig, fontProviders } from 'astro/config';

export default defineConfig({
  site: 'https://alessandrodifa.com',
  trailingSlash: 'never',

  build: {
    format: 'file'
  },

  // Font scaricati durante la build e serviti da alessandrodifa.com:
  // nessuna richiesta a Google (privacy) e nessun CSS bloccante esterno
  fonts: [
    {
      provider: fontProviders.google(),
      name: 'DM Sans',
      cssVariable: '--font-dm-sans',
      weights: ['300 800'],
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      fallbacks: ['sans-serif'],
    },
    {
      provider: fontProviders.google(),
      name: 'Baskervville',
      cssVariable: '--font-baskervville',
      weights: ['400 700'],
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      fallbacks: ['serif'],
    },
  ],

  vite: {
    build: {
      // Mantiene i prefissi -webkit- (background-clip: text, mask) per i browser meno recenti
      cssTarget: ['chrome87', 'safari14', 'firefox78', 'edge88']
    }
  }
});
