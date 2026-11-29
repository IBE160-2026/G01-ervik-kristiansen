/**
 * Faste tekster i grensesnittet (AD-2). Tekster som avhenger av data eller regelutfall,
 * lager kjernen, og frontend viser dem uendret fra API-et.
 */
export const tekster = {
  /** Navnet på appen, brukt i `<title>`, som logo i toppfeltet og som skjult `h1` på forsiden. */
  appnavn: 'Marin',
  /** 404-siden for stier som ikke finnes (`app/not-found.tsx`, `out/404.html` i bygget). */
  ikkeFunnet: {
    overskrift: 'Fant ikke siden.',
    tilForsiden: 'Gå til forsiden',
  },
  /** Feilsiden når appen krasjer i nettleseren (`app/global-error.tsx`). */
  feilside: {
    overskrift: 'Noe gikk galt.',
    provIgjen: 'Prøv igjen',
    tilForsiden: 'Gå til forsiden',
  },
  /** Toppfeltet på alle sider utenom forsiden (`components/Toppfelt.tsx`). */
  toppfelt: {
    byttAnlegg: 'Bytt anlegg',
    sokBytt: 'Søk / bytt',
  },
  /** Forsiden `/` (`app/page.tsx`), ordrett fra skissen `key-forside.html`. */
  forside: {
    intro: 'Marin viser om lusetallene på anlegget ditt er på vei mot lusegrensen, og omtrent når grensen kan nås.',
    statusfargene: 'Statusfargene',
    finnAnlegget: 'Finn anlegget ditt',
  },
  /**
   * Fargeforklaringen på forsiden (`components/Fargeforklaring.tsx`). Symbolet står foran
   * merkelappen, og linja forklarer statusen.
   */
  fargeforklaring: {
    red: { symbol: '✕', merkelapp: 'Rød', linje: 'Brudd nå, eller grensen nås om 1–3 uker.' },
    yellow: { symbol: '!', merkelapp: 'Gul', linje: 'Grensen kan nås om 4–6 uker.' },
    green: { symbol: '✓', merkelapp: 'Grønn', linje: 'Ingen kryssing ventet innen 6 uker.' },
    grey: { symbol: '–', merkelapp: 'Grå', linje: 'Ingen prognose: for lite data, ingen ny telling eller ukjent område.' },
  },
  /** Søkeskjemaet på forsiden og i toppfeltet (`components/Sokeskjema.tsx`). */
  sok: {
    etikett: 'Søk anlegg',
    plassholderDesktop: 'Søk anlegg – navn eller lokalitetsnr.',
    plassholderMobil: 'Søk navn eller nr.',
    knapp: 'Søk',
    ingenTreff: (sok: string) =>
      `Fant ingen anlegg som passer «${sok}». Søk på lokalitetsnavn eller lokalitetsnummer.`,
    feil: 'Marin fikk ikke svar fra serveren. Prøv igjen om litt.',
  },
  /** Radene i treflisten (`components/Treffliste.tsx`, `formatTreffMeta` i `lib/format.ts`). */
  treff: {
    utenNavn: 'Uten navn',
    lokalitetsnr: 'Lokalitetsnr.',
  },
  /** Bunnteksten på alle sider (`app/layout.tsx`), som BarentsWatch-vilkårene krever. */
  kildehenvisning: {
    forLenken: 'Data levert av ',
    lenke: 'BarentsWatch',
    adresse: 'https://www.barentswatch.no/fiskehelse/',
  },
} as const;
