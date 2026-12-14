/* =====================================================================
   SCHEMA / JSON-LD condiviso
   ---------------------------------------------------------------------
   Funzioni che costruiscono i nodi schema.org usati da pagine servizio e
   articoli. Le pagine li passano al Layout (prop `schema`), che li unisce
   allo schema globale in un unico @graph.
   Regola: ogni nodo descrive solo contenuti VISIBILI nella pagina.
   ===================================================================== */

export const SITE = 'https://alessandrodifa.com';

/** Identificativi delle entità globali definite in Layout.astro */
export const IDS = {
  website: `${SITE}/#website`,
  business: `${SITE}/#business`,
  person: `${SITE}/#alessandro`,
};

export type Faq = { q: string; a: string };
export type Term = { id: string; name: string; description: string };
export type Crumb = { name: string; path: string };

/** Rimuove i tag HTML: nello schema va solo testo */
export const toPlainText = (html: string) =>
  html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

/** Percorso "pulito" per gli URL canonici.
 *  Con build.format 'file' Astro.url.pathname vale "/chi-sono.html" (e "/index.html" in home):
 *  "/index.html" → "/", "/chi-sono.html" → "/chi-sono", "/blog/" → "/blog" */
export const cleanPath = (path: string) =>
  path.replace(/(?:\/index)?\.html$/, '').replace(/(.)\/$/, '$1') || '/';

export const pageUrl = (path: string) => new URL(cleanPath(path), SITE).href;

/** Link WhatsApp con messaggio già scritto (prima era copiato in 5 pagine) */
export const whatsappLink = (msg: string) =>
  `https://wa.me/393924588449?text=${encodeURIComponent(msg)}`;

/** JSON-LD sicuro dentro <script>: "<" diventa \u003c, quindi un testo con
 *  "</script>" non può chiudere il tag (prevenzione XSS) */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');

/** FAQPage: domande e risposte mostrate nella sezione FAQ della pagina */
export function faqSchema(faq: Faq[], path: string) {
  return {
    '@type': 'FAQPage',
    '@id': `${pageUrl(path)}#faq`,
    mainEntity: faq.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: toPlainText(f.a) },
    })),
  };
}

/** BreadcrumbList: il percorso Home → … → pagina */
export function breadcrumbSchema(crumbs: Crumb[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Home', path: '/' }, ...crumbs].map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: pageUrl(c.path),
    })),
  };
}

/** Service: la pagina servizio. `article` collega l'articolo di approfondimento. */
export function serviceSchema(opts: {
  path: string;
  name: string;
  description: string;
  serviceType: string;
  article?: string; // path dell'articolo collegato
}) {
  const url = pageUrl(opts.path);
  return {
    '@type': 'Service',
    '@id': `${url}#servizio`,
    name: opts.name,
    description: opts.description,
    serviceType: opts.serviceType,
    url,
    provider: { '@id': IDS.business },
    areaServed: { '@type': 'State', name: 'Marche' },
    ...(opts.article && { subjectOf: { '@id': `${pageUrl(opts.article)}#articolo` } }),
  };
}

/** DefinedTerm: termini definiti nel testo con <dfn> */
export function termsSchema(terms: Term[], path: string, setName: string) {
  const url = pageUrl(path);
  const setId = `${url}#glossario`;
  return [
    {
      '@type': 'DefinedTermSet',
      '@id': setId,
      name: setName,
      hasDefinedTerm: terms.map((t) => ({ '@id': `${url}#${t.id}` })),
    },
    ...terms.map((t) => ({
      '@type': 'DefinedTerm',
      '@id': `${url}#${t.id}`,
      name: t.name,
      description: t.description,
      url: `${url}#${t.id}`,
      inDefinedTermSet: { '@id': setId },
    })),
  ];
}
