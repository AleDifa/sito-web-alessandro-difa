/* =====================================================================
   VERIFICA IA: "quando un cliente chiede consiglio all'intelligenza
   artificiale, trova te o i tuoi concorrenti?"
   ---------------------------------------------------------------------
   Gira su Cloudflare Workers (gratis), non sul sito: il sito è statico
   (GitHub Pages) e non può tenere nascosta la chiave di Claude.

   Endpoint
     GET  /citta     città del visitatore (da Cloudflare) per precompilare il campo
     POST /verifica  { servizio, citta, attivita } -> chi consiglia l'IA

   Come funziona /verifica
     1. Controlla i limiti (prove per persona al giorno e totali al giorno).
     2. Claude (con la ricerca sul web, posizione = città scelta) risponde
        come farebbe a una persona qualunque: nessun account, nessuna
        cronologia, quindi niente risultati personalizzati.
     3. Una seconda chiamata, veloce, estrae dalla risposta i nomi consigliati
        e controlla se c'è l'attività del visitatore.

   Configurazione: wrangler.toml (limiti, siti autorizzati) e il segreto
   ANTHROPIC_API_KEY (npx wrangler secret put ANTHROPIC_API_KEY).
   ===================================================================== */

import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';

interface Env {
  ANTHROPIC_API_KEY: string;
  LIMITS: KVNamespace;
  ALLOWED_ORIGINS: string;   // siti che possono chiamare il worker, separati da virgola
  MAX_PER_IP_PER_DAY: string;
  MAX_PER_DAY: string;
}

// Modello scelto con Alessandro: veloce ed economico
const MODEL = 'claude-haiku-5-5';

/* ================= RISPOSTE HTTP ================= */

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') ?? '';
  const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
  return allowed.includes(origin)
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : { Vary: 'Origin' };
}

function json(body: unknown, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors },
  });
}

/* ================= CITTÀ DEL VISITATORE ================= */

// Cloudflare dà i nomi delle città grandi in inglese
const CITTA_IT: Record<string, string> = {
  Rome: 'Roma', Milan: 'Milano', Naples: 'Napoli', Turin: 'Torino', Florence: 'Firenze',
  Venice: 'Venezia', Genoa: 'Genova', Padua: 'Padova', Mantua: 'Mantova', Syracuse: 'Siracusa',
  Leghorn: 'Livorno', 'Reggio Calabria': 'Reggio Calabria',
};

function cittaVisitatore(request: Request): string | null {
  const cf = request.cf as { city?: string; country?: string } | undefined;
  if (!cf?.city || cf.country !== 'IT') return null;
  return CITTA_IT[cf.city] ?? cf.city;
}

/* ================= LIMITI ================= */

const oggi = () => new Date().toISOString().slice(0, 10);

// L'IP non viene salvato: solo un'impronta (hash) valida per un giorno
async function impronta(ip: string, giorno: string): Promise<string> {
  const data = new TextEncoder().encode(`verifica-ia|${giorno}|${ip}`);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function controllaLimiti(request: Request, env: Env) {
  const giorno = oggi();
  const ip = request.headers.get('CF-Connecting-IP') ?? 'sconosciuto';
  const chiaveIp = `ip:${giorno}:${await impronta(ip, giorno)}`;
  const chiaveTot = `tot:${giorno}`;

  const [usateIp, usateTot] = await Promise.all([
    env.LIMITS.get(chiaveIp).then((v) => Number(v ?? 0)),
    env.LIMITS.get(chiaveTot).then((v) => Number(v ?? 0)),
  ]);
  const maxIp = Number(env.MAX_PER_IP_PER_DAY);
  const maxTot = Number(env.MAX_PER_DAY);

  if (usateIp >= maxIp) return { ok: false as const, errore: 'limite_persona' };
  if (usateTot >= maxTot) return { ok: false as const, errore: 'limite_giornaliero' };

  // Conta la prova subito, anche se poi qualcosa va storto: niente prove gratis a raffica
  const ttl = { expirationTtl: 60 * 60 * 48 };
  await Promise.all([
    env.LIMITS.put(chiaveIp, String(usateIp + 1), ttl),
    env.LIMITS.put(chiaveTot, String(usateTot + 1), ttl),
  ]);
  return { ok: true as const, rimaste: maxIp - usateIp - 1 };
}

/* ================= INPUT ================= */

const pulisci = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';

// "ancona" -> "Ancona", "porto san giorgio" -> "Porto San Giorgio"
const maiuscole = (c: string) => c.replace(/(^|[\s'-])(\p{L})/gu, (_m, sep: string, l: string) => sep + l.toUpperCase());

// "a Recanati" ma "ad Ancona"
const aCitta = (citta: string) => (/^[aA]/.test(citta) ? `ad ${citta}` : `a ${citta}`);

const normalizza = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(s\.?r\.?l\.?s?|s\.?n\.?c\.?|s\.?a\.?s\.?|di|da|del|della|il|lo|la|le|i|gli)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').trim();

/* ================= CLAUDE ================= */

// 1. La domanda che farebbe un cliente qualunque, con ricerca sul web dalla sua città
async function chiediAllIA(client: Anthropic, servizio: string, citta: string): Promise<string> {
  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: `Chi mi consigli per ${servizio} ${aCitta(citta)}?` },
  ];
  const tools: Anthropic.Messages.ToolUnion[] = [
    {
      type: 'web_search_20260318',
      name: 'web_search',
      max_uses: 6, // ogni ricerca costa 1 centesimo; con meno l'IA a volte si ferma a metà
      user_location: { type: 'approximate', city: citta, country: 'IT', timezone: 'Europe/Rome' },
    },
  ];

  // pause_turn: la ricerca sul web può mettere in pausa il turno; si riprende al massimo 2 volte
  for (let giro = 0; giro < 3; giro++) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 4000,
      // Solo il formato: quali attività consigliare lo decide l'IA, come farebbe con chiunque
      system:
        'Rispondi in italiano, solo con un elenco numerato delle attività che consigli: una per riga, ' +
        'con il nome in grassetto e una breve descrizione. Nessuna introduzione e nessuna conclusione.',
      output_config: { effort: 'medium' },
      tools,
      messages,
    });

    // Solo numeri ed errori, per controllare costi e ricerche con "npx wrangler tail"
    // (nessun testo del visitatore)
    const erroriRicerca = response.content
      .filter((b): b is Anthropic.WebSearchToolResultBlock => b.type === 'web_search_tool_result')
      .map((b) => (Array.isArray(b.content) ? 'ok' : b.content.error_code));
    console.log('costo', JSON.stringify({
      stop: response.stop_reason,
      input: response.usage.input_tokens,
      output: response.usage.output_tokens,
      ricerche: response.usage.server_tool_use?.web_search_requests ?? 0,
      esiti: erroriRicerca,
      blocchi: response.content.map((b) => b.type).filter((t) => t !== 'text'),
    }));
    if (response.stop_reason === 'refusal') throw new Error('refusal');
    if (response.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: response.content });
      continue;
    }
    return response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');
  }
  throw new Error('troppi giri');
}

// 2. Dalla risposta, i nomi consigliati e se c'è l'attività del visitatore
const SCHEMA = {
  type: 'object',
  properties: {
    consigliati: {
      type: 'array',
      items: {
        type: 'object',
        properties: { nome: { type: 'string' }, motivo: { type: 'string' } },
        required: ['nome', 'motivo'],
        additionalProperties: false,
      },
    },
    presente: { type: 'boolean' },
    nome_trovato: { type: ['string', 'null'] },
  },
  required: ['consigliati', 'presente', 'nome_trovato'],
  additionalProperties: false,
} as const;

async function estraiConsigliati(client: Anthropic, risposta: string, attivita: string) {
  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: 2000,
    output_config: { effort: 'low', format: jsonSchemaOutputFormat(SCHEMA) },
    messages: [
      {
        role: 'user',
        content:
          `Ecco la risposta di un assistente a chi chiedeva un consiglio:\n<risposta>\n${risposta}\n</risposta>\n\n` +
          `Attività da cercare: ${attivita ? `"${attivita}"` : '(nessuna)'}\n\n` +
          '1. Elenca le attività consigliate nella risposta, nell\'ordine in cui compaiono (massimo 6). ' +
          'Solo attività con un nome proprio (saloni, negozi, studi, locali): escludi consigli generici, ' +
          'siti, app e piattaforme come Google Maps, Treatwell o Pagine Gialle. Ognuna ' +
          'con un motivo brevissimo (massimo 12 parole) preso dalla risposta: se la risposta ' +
          'riporta valutazione e numero di recensioni, mettili nel motivo (es. "4,9 su 473 recensioni Google").\n' +
          '2. presente = true solo se l\'attività da cercare è tra quelle consigliate. Considera uguali i nomi ' +
          'con piccole differenze (maiuscole, accenti, "srl", abbreviazioni). nome_trovato = il nome come ' +
          'compare nella risposta, altrimenti null. Se non c\'è un\'attività da cercare: presente = false, nome_trovato = null.',
      },
    ],
  });

  if (response.stop_reason !== 'end_turn' || !response.parsed_output) throw new Error(`estrazione: ${response.stop_reason}`);
  const out = response.parsed_output;

  const consigliati = out.consigliati
    .slice(0, 6)
    .map((c) => ({ nome: pulisci(c.nome, 80), motivo: pulisci(c.motivo, 120) }))
    .filter((c) => c.nome);

  // Controllo in più fatto dal codice: il nome cercato è contenuto in uno dei consigliati (o viceversa)
  let presente = Boolean(attivita) && out.presente;
  let nomeTrovato = presente ? pulisci(out.nome_trovato ?? '', 80) || null : null;
  const cercato = normalizza(attivita);
  if (cercato && !presente) {
    const trovato = consigliati.find((c) => {
      const n = normalizza(c.nome);
      return n && (n.includes(cercato) || cercato.includes(n));
    });
    if (trovato) { presente = true; nomeTrovato = trovato.nome; }
  }
  return { consigliati, presente, nomeTrovato };
}

/* ================= WORKER ================= */

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(request, env);
    const { pathname } = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    // Solo il tuo sito può usare il worker
    if (!cors['Access-Control-Allow-Origin']) return json({ ok: false, errore: 'origine' }, 403, cors);

    if (request.method === 'GET' && pathname === '/citta') {
      return json({ ok: true, citta: cittaVisitatore(request) }, 200, cors);
    }

    if (request.method !== 'POST' || pathname !== '/verifica') {
      return json({ ok: false, errore: 'non_trovato' }, 404, cors);
    }

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, errore: 'input' }, 400, cors);
    }
    const servizio = pulisci(body.servizio, 60);
    const citta = maiuscole(pulisci(body.citta, 40) || cittaVisitatore(request) || 'Ancona');
    const attivita = pulisci(body.attivita, 60);
    if (servizio.length < 2) return json({ ok: false, errore: 'input' }, 400, cors);

    const limiti = await controllaLimiti(request, env);
    if (!limiti.ok) return json({ ok: false, errore: limiti.errore }, 429, cors);

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    try {
      // La risposta dell'IA si mostra così com'è; l'estrazione serve solo per il verdetto
      // ("sei tra i consigliati?"). Se l'IA ha dato consigli generici invece di nomi, riprova una volta.
      let risposta = await chiediAllIA(client, servizio, citta);
      let esito = await estraiConsigliati(client, risposta, attivita);
      if (esito.consigliati.length === 0) {
        risposta = await chiediAllIA(client, servizio, citta);
        esito = await estraiConsigliati(client, risposta, attivita);
      }
      const { consigliati, presente, nomeTrovato } = esito;
      return json(
        {
          ok: true, servizio, citta, attivita,
          risposta: risposta.trim().slice(0, 6000),
          consigliati: consigliati.length, presente, nome_trovato: nomeTrovato, rimaste: limiti.rimaste,
        },
        200,
        cors,
      );
    } catch (error) {
      if (error instanceof Anthropic.RateLimitError) {
        console.error('Claude: troppe richieste', error.message);
        return json({ ok: false, errore: 'occupato' }, 503, cors);
      }
      if (error instanceof Anthropic.APIError) {
        console.error(`Claude: errore ${error.status}`, error.message);
      } else {
        console.error('Verifica IA:', error);
      }
      return json({ ok: false, errore: 'servizio' }, 502, cors);
    }
  },
} satisfies ExportedHandler<Env>;
