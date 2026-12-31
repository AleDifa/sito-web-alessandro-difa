/* Recensioni Google Maps mostrate nella sezione "google-reviews" (home e /servizi).

   Copia qui le recensioni VERE della scheda Google Business, così come sono su Google
   (niente modifiche al testo). Finché `reviews` è vuoto la sezione non viene mostrata.

   - rating: media delle stelle mostrata da Google (es. 4.9)
   - total:  numero totale di recensioni su Google
   - url:    pagina con tutte le recensioni della scheda Google ("Leggi tutte le recensioni →")
   - website: facoltativo, dominio di chi ha scritto la recensione, mostrato sotto il nome
   - avatar: facoltativo, percorso di un'immagine in /public (es. /img/recensioni-google/mario.webp).
             Se manca viene mostrata l'iniziale del nome su un cerchio colorato. */

export interface GoogleReview {
  author: string;
  date?: string;    // formato AAAA-MM-GG; se manca la data non viene mostrata
  rating: number;   // 1-5
  text: string;
  avatar?: string;
  website?: string; // dominio di chi scrive, senza https:// (es. auroraperlemarche.eu)
}

export const googleReviews: {
  rating: number;
  total: number;
  url: string;
  reviews: GoogleReview[];
} = {
  rating: 5,
  total: 6,
  url: 'https://search.google.com/local/reviews?placeid=ChIJq4HS1XsSCEIRzKYebTKEn6k',
  reviews: [
    {
      author: 'Matteo Bugatti',
      date: '2026-12-27',
      rating: 5,
      text: 'Competente, tecnico ed estremamente puntale sulle tempistiche preposte. Un professionista.',
    },
    {
      author: 'Ambra Tarallo',
      date: '2026-12-21',
      rating: 5,
      avatar: '/img/recensioni-google/ambra-tarallo.webp',
      text: 'Professionista serio, rapido e super disponibile! Ha gestito la migrazione completa del nostro sito e-commerce con grande precisione e attenzione, risolvendo ogni dettaglio tecnico senza alcun disservizio. Consigliatissimo a chi cerca competenza e affidabilità.',
    },
    {
      author: 'Conero Surf Club',
      date: '2026-12-17',
      rating: 5,
      avatar: '/img/recensioni-google/conero-surf-club.webp',
      website: 'conerosurfclub.it',
      text: `Abbiamo collaborato con Alessandro per la creazione del nostro sito web professionale, partendo da una base che avevamo già preparato.
Alessandro ha compreso immediatamente le nostre esigenze, valorizzando al meglio il materiale iniziale e creando un sito ben progettato, moderno ed estremamente intuitivo.
Nel corso del tempo, ci ha supportato con grande professionalità e disponibilità.
È sempre stato attento alle nuove funzionalità di cui avevamo bisogno, occupandosi di modifiche grafiche e dell'aggiornamento di eventi, fotografie e temi, ogni volta che si è reso necessario.
Se dovessimo descrivere Alessandro in tre semplici parole: affidabile, rapido e disponibile.
Grazie.`,
    },
    {
      author: 'Anastasia',
      date: '2026-12-19',
      rating: 5,
      avatar: '/img/recensioni-google/anastasia.webp',
      text: `Working with Alessandro on our SEO was one of the best decisions we made for my company. In 6/8 months, our organic traffic grew. Then built a clear content strategy around what our customers actually search for, which brought us more qualified leads and new clients every month. Communication was always clear, and the monthly reports explained results in plain language, with no jargon. He is professional, reliable and always available to answer questions. Highly recommended for any business that wants real, measurable growth from search`,
    },
    {
      author: 'AURORA per le Marche',
      date: '2026-12-15',
      rating: 5,
      avatar: '/img/recensioni-google/aurora-per-le-marche.webp',
      website: 'auroraperlemarche.eu',
      text: `Abbiamo collaborato con Alessandro, conosciuto una sera nel centro di Ancona, in Piazza Cavour, tramite un amico, per creare la parte digitale della nostra attività e dell'associazione.

Abbiamo realizzato un sito web che illustra con chiarezza i valori e i servizi che offriamo, lavorando insieme per differenziarci dal resto del mercato dal punto di vista del marketing. Abbiamo evitato le quote associative scontate creando un modulo online.
Ha curato il posizionamento strategico: partendo da un'analisi di mercato e da un'analisi SWOT dei nostri punti di forza e di debolezza, abbiamo definito i valori chiave su cui basare la comunicazione e creato un piano editoriale per i primi sei mesi. Per un periodo ha gestito anche le campagne social su Facebook e Instagram, dando all'associazione un'immagine solida e professionale, e ha messo in atto strategie di visibilità per far citare i candidati dall'intelligenza artificiale in vista delle elezioni.
Un progetto solido e ben strutturato per quanto riguarda lo sviluppo del sito web e il marketing digitale.`,
    },
    {
      author: 'Riccardo Damiani',
      date: '2026-12-17',
      rating: 5,
      text: 'Veramente bravo!',
    },
    // {
    //   author: 'Nome Cognome',
    //   date: '2026-11-20',
    //   rating: 5,
    //   text: 'Testo della recensione, copiato da Google.',
    // },
  ],
};
