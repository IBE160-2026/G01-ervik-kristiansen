/** Navnet på appen. Står også i fanetitlene. */
const APPNAVN = 'Marin';

/**
 * Faste tekster i grensesnittet (AD-2). Tekster som avhenger av data eller regelutfall,
 * lager kjernen, og frontend viser dem uendret fra API-et.
 */
export const tekster = {
  /** Navnet på appen, brukt i `<title>`, som logo i toppfeltet og som skjult `h1` på forsiden. */
  appnavn: APPNAVN,
  /**
   * Fanetittelen på sidene utenom forsiden, for eksempel «Kårvik – Marin». Forsiden har bare
   * appnavnet (beslutning 2026-11-30).
   */
  fanetittel: (side: string) => `${side} – ${APPNAVN}`,
  /** Feilmeldingen ved søk og på detaljsiden, og knappen der og på feilsiden. */
  feil: {
    ikkeSvar: 'Marin fikk ikke svar fra serveren. Prøv igjen om litt.',
    provIgjen: 'Prøv igjen',
  },
  /** 404-siden for stier som ikke finnes (`app/not-found.tsx`, `out/404.html` i bygget). */
  ikkeFunnet: {
    fanetittel: 'Fant ikke siden',
    overskrift: 'Fant ikke siden.',
    tilForsiden: 'Gå til forsiden',
  },
  /** Feilsiden når appen krasjer i nettleseren (`app/global-error.tsx`). */
  feilside: {
    overskrift: 'Noe gikk galt.',
    tilForsiden: 'Gå til forsiden',
  },
  /**
   * Toppfeltet (`components/Toppfelt.tsx`). «Last opp egne tall» står på alle sider, også
   * forsiden. De to andre lenkene står ikke på forsiden.
   */
  toppfelt: {
    byttAnlegg: 'Bytt anlegg',
    sokBytt: 'Søk / bytt',
    lastOpp: 'Last opp egne tall',
  },
  /**
   * Opplastingssiden `/opplasting/` (`components/Opplastingsskjema.tsx`), ordrett fra EXPERIENCE.md
   * og skissen `key-opplasting.html`. Hjelpeteksten nevner bare formatene som er bygd: CSV med komma
   * (Story 3.5) og Excel, ikke norsk CSV med semikolon (Story 3.6). Feilene i fila og områdeteksten
   * kommer fra API-et.
   */
  opplasting: {
    overskrift: 'Last opp egne tall',
    fil: 'Fil',
    hjelpetekst: 'CSV med kolonnene år, uke og voksne_hunnlus, eller Excel-uttrekk fra BarentsWatch.',
    velgFil: 'Velg fil',
    leser: 'Leser fila …',
    feiloverskrift: (antall: number) => `Fila har ${antall} feil. Marin har ikke laget noen prognose.`,
    flereFeil: (antall: number) =>
      `… og ${antall} feil til. Rett feilene over og se etter samme feil i resten av fila.`,
    /** Som `FOR_STOR` i `backend/src/marin/kilder/opplasting.py`. Frontend sender ikke en slik fil. */
    forStor: 'Fila er større enn 4 MB. Last ned bare ditt eget anlegg fra BarentsWatch og prøv igjen.',
    velgAnlegg: 'Velg anlegg',
    manglerAnlegg: 'Velg ett av anleggene i fila.',
    /** Overskriften over sør og nord (avgjort 2026-12-08). */
    velgOmrade: 'Velg område',
    sor: 'Sør',
    nord: 'Nord',
    omradehjelp: 'Nord: Nordland, Troms og Finnmark. Sør: alle andre fylker.',
    manglerOmrade: 'Velg område: sør eller nord.',
    visPrognose: 'Vis prognose',
    lagringsnotis:
      'Fila lagres ikke. Tallene forsvinner når du går bort fra prognosen for dem, lukker fanen eller laster opp en ny fil.',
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
  },
  /** Navnet og stedslinja i treflisten og på detaljsiden (`formatNavn` og `formatSted` i `lib/format.ts`). */
  anlegg: {
    utenNavn: 'Uten navn',
    lokalitetsnr: 'Lokalitetsnr.',
  },
  /**
   * Detaljsiden `/anlegg/` (`components/Detaljer.tsx`). Tittelen står til anlegget er hentet, og
   * «Sist viste anlegg» står over den når appen har åpnet det huskede anlegget (`husket=1`).
   */
  detaljside: {
    tittelLaster: 'Anlegg',
    sistViste: 'Sist viste anlegg',
  },
  /** Analyseukevelgeren (`components/Analyseukevelger.tsx`). Ukene kommer fra API-et. */
  analyseukevelger: {
    etikett: 'Analyseuke',
  },
  /**
   * Statusboksen (`components/Statusboks.tsx`). Statusteksten og forklaringen kommer fra API-et. For
   * opplastede data står «Dine opplastede tall: {filnavn}» under stedslinja, med `opplastede` i vekt
   * 700 og filnavnet etter (FR25a).
   */
  statusboks: {
    navn: 'Status',
    laster: 'Regner ut prognose …',
    regnetFra: (uke: string) => `Prognose regnet fra ${uke}`,
    opplastede: 'Dine opplastede tall:',
  },
  /**
   * Grafen (`components/TrendGraf.tsx`), ordrett fra skissen `key-detaljside.html` og DESIGN.md.
   * Kryssingsetiketten og oppsummeringen kommer fra API-et.
   */
  graf: {
    overskrift: 'Lusetall og trend',
    prognose: 'Prognose →',
    ikkeTelt: 'ikke telt',
    grense: (grense: string) => `Grense ${grense}`,
    uke: (ar: string) => `Uke (${ar})`,
    tegnforklaring: {
      malt: 'Målt lusetall',
      trend: 'Trend (stiplet = prognose)',
      grense: 'Grense per uke',
      ukjentGrense: 'Grensen er ukjent',
    },
  },
  /** Ukestabellen (`components/Ukestabell.tsx`). Ved «ingen ny telling» er overskriften en annen. */
  ukestabell: {
    overskrift: 'De siste 5 ukene',
    overskriftIngenNyTelling: 'De 5 ukene før analyseuka',
    uke: 'Uke',
    lusetall: 'Voksne hunnlus',
    merknad: 'Merknad',
    sisteTelling: 'Siste telling',
    ikkeTelt: { symbol: '–', merkelapp: 'Ikke telt' },
  },
  /** Bunnteksten på alle sider (`app/layout.tsx`), som BarentsWatch-vilkårene krever. */
  kildehenvisning: {
    forLenken: 'Data levert av ',
    lenke: 'BarentsWatch',
    adresse: 'https://www.barentswatch.no/fiskehelse/',
  },
} as const;
