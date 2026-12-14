/// <reference path="../.astro/types.d.ts" />

// Google Analytics (caricato da CookieBanner solo dopo il consenso)
interface Window {
  dataLayer: unknown[];
  gtag?: (...args: unknown[]) => void;
}
