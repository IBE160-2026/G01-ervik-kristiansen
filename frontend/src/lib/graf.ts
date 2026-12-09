/**
 * Plasseringen av alt i grafen (`TrendGraf`), som rene funksjoner, så den kan testes uten React.
 * Verdiene kommer fra `Detaljsvar.graf` og regnes bare om til prosent av plottet: x fra venstre og
 * y fra toppen. Trend, grense og uker regnes aldri ut her (AD-2).
 */
import type { Graf, Grafpunkt, Uke } from '@/api/typer';

/** Et sted i plottet, i prosent fra venstre og fra toppen. */
export type Sted = { x: number; y: number };

/** Skalaen på y-aksen: `topp` øverst, og verdiene ved rutenettlinjene, øverst først. */
export type Skala = { topp: number; verdier: number[] };

/** Den laveste toppen på y-aksen, så grensen på 0,5 alltid har plass til etiketten over seg. */
const MINSTE_TOPP = 0.6;
/** Steget på y-aksen til og med 1,0 (DESIGN.md: 0,0; 0,2; 0,4 …). */
const VANLIG_STEG = 0.2;
/** Stegene når verdiene går over 1,0, til og med 25. Det minste som gir høyst 5 steg, velges. */
const STORE_STEG = [0.5, 1, 2, 5];
/**
 * Over 25 fortsetter stegene med 10, 20, 50, 100 … (1-2-5), så aksen aldri har mer enn 5 steg
 * (avgjort 2026-12-08). En tastefeil som 450 i en opplastet fil gir da 0–500 med steg på 100, og
 * ikke 90 rutenettlinjer.
 */
const EN_TO_FEM = [1, 2, 5];
const FLEST_STEG = 5;

/** Skalaen som har plass til alle verdiene i grafen. */
export function skala(punkter: readonly Grafpunkt[]): Skala {
  const verdier = punkter.flatMap(({ malt, trend, grense }) => [malt, trend, grense]).filter((verdi) => verdi !== null);
  const hoyest = Math.max(MINSTE_TOPP, ...verdier);
  const steg = hoyest <= VANLIG_STEG * FLEST_STEG ? VANLIG_STEG : stortSteg(hoyest);
  const antall = Math.ceil(hoyest / steg);
  // Stegene har høyst én desimal, så avrundingen fjerner bare feilen fra flyttallene.
  const verdi = (nr: number) => Math.round(nr * steg * 10) / 10;
  return { topp: verdi(antall), verdier: Array.from({ length: antall + 1 }, (_, nr) => verdi(antall - nr)) };
}

/** Det minste steget i `STORE_STEG` og så i 1-2-5-rekken fra 10 som gir høyst 5 steg opp til `hoyest`. */
function stortSteg(hoyest: number): number {
  const funnet = STORE_STEG.find((steg) => hoyest <= steg * FLEST_STEG);
  if (funnet !== undefined) {
    return funnet;
  }
  // Tierpotensen blir uendelig etter 10^308, så løkka stopper også for verdier som ikke er tall.
  for (let tier = 10; Number.isFinite(tier); tier *= 10) {
    const steg = EN_TO_FEM.map((faktor) => faktor * tier).find((kandidat) => hoyest <= kandidat * FLEST_STEG);
    if (steg !== undefined) {
      return steg;
    }
  }
  return hoyest / FLEST_STEG;
}

/** Bredden på grenseetiketten i uker, og høyden i andeler av y-aksen, på en smal skjerm. */
const ETIKETTUKER = 3;
const ETIKETTHOYDE = 0.14;
/** Luft på den andre siden av linja, for punktene og markøren. */
const ETIKETTMARG = 0.02;
/** Andelen av y-aksen, nederst, der «ikke telt» og kryssingsetiketten på én linje står. */
const BUNNFELT = 0.18;
/** Det samme når kryssingsetiketten er på to linjer. Markøren skal aldri være bak den. */
const KRYSSINGSFELT = 0.25;

/** En del av grenselinja der grensen er den samme, fra og med `fra` til og med `til` på x-aksen. */
type Grensedel = { verdi: number; fra: number; til: number };

/** Om etiketten begynner der delen begynner, i stedet for å slutte der den slutter, og står under linja. */
type Etikettplass = { start: boolean; under: boolean };

/** Bredden på «ikke telt» i uker på en smal skjerm, og plassen etiketten får. */
const IKKE_TELT_UKER = 2.2;
const IKKE_TELT_FELT = 3;
/** Høyden «ikke telt» dekker på en smal skjerm, i andeler av y-aksen, nederst og hevet. */
const IKKE_TELT_NEDERST: readonly [number, number] = [0.04, 0.18];
const IKKE_TELT_HEVET: readonly [number, number] = [0.2, 0.34];

/**
 * Etiketten «ikke telt» for en gruppe av uker. Feltet begynner ved `fra`, i prosent, og er
 * `IKKE_TELT_FELT` uker bredt. Teksten står midt i feltet, over punktene. Den står til venstre når
 * den ellers ville gått ut av plottet, og til høyre, inntil analyseuka, når kryssingsetiketten står
 * på den andre siden. `hevet` gjelder bare på mobil.
 */
export type IkkeTelt = { fra: number; plass: 'venstre' | 'midt' | 'hoyre'; hevet: boolean };

/** Alt `TrendGraf` tegner. Det som ikke finnes, er tomt eller `null`. */
export type Grafplan = {
  skala: Skala;
  /** Midten av kolonnen til hver uke. `paaMobil` er annenhver uke, alltid med analyseuka. */
  uker: { uke: Uke; x: number; analyseuke: boolean; paaMobil: boolean }[];
  analysex: number;
  malte: Sted[];
  /** Linjene mellom tellinger i uker etter hverandre. */
  maltelinjer: [Sted, Sted][];
  ikkeTelte: number[];
  /** Etiketten for hver sammenhengende gruppe av uker som ikke er telt. Avstanden er minst to uker. */
  ikkeTeltGrupper: IkkeTelt[];
  /** Bredden på kolonnen til en uke. */
  ukebredde: number;
  /** Trenden til og med analyseuka, og fra og med den. */
  trend: { historie: Sted[]; prognose: Sted[] } | null;
  /** Grenselinja som trapp, med steg midt mellom ukene. Tom når grensen er ukjent. */
  grense: Sted[];
  /** Én etikett per grenseverdi. Den begynner ved `x` (`start`) eller slutter der. */
  grenseetiketter: (Sted & Etikettplass & { verdi: number })[];
  /**
   * `andel` er 0 i den første uka etter analyseuka og 1 i den siste. Etiketten står nederst, men
   * over markøren (`over`) når markøren er så lavt at den ville blitt dekket.
   */
  kryssing: (Sted & { tekst: string; andel: number; over: boolean }) | null;
  /** Året på x-aksen, eller begge årene ved årsskiftet. */
  ar: string;
};

export function lagGrafplan(graf: Graf, analyseuke: Uke): Grafplan {
  const { punkter } = graf;
  const akse = skala(punkter);
  const analyse = punkter.findIndex(({ uke }) => erLik(uke, analyseuke));
  const x = (nr: number) => ((nr + 0.5) / punkter.length) * 100;
  const y = (verdi: number) => (1 - verdi / akse.topp) * 100;

  const ikkeTelt = punkter.map(({ malt }, nr) => malt === null && nr <= analyse);
  const trend = punkter.flatMap((punkt, nr) => (punkt.trend === null ? [] : [{ nr, x: x(nr), y: y(punkt.trend) }]));
  const deler = grensedeler(punkter);

  return {
    skala: akse,
    uker: punkter.map(({ uke }, nr) => ({
      uke,
      x: x(nr),
      analyseuke: nr === analyse,
      paaMobil: (nr - analyse) % 2 === 0,
    })),
    analysex: x(analyse),
    malte: punkter.flatMap(({ malt }, nr) => (malt === null ? [] : [{ x: x(nr), y: y(malt) }])),
    maltelinjer: punkter.flatMap(({ malt }, nr) => {
      const neste = punkter[nr + 1]?.malt ?? null;
      return malt === null || neste === null
        ? []
        : [[{ x: x(nr), y: y(malt) }, { x: x(nr + 1), y: y(neste) }] satisfies [Sted, Sted]];
    }),
    ikkeTelte: ikkeTelt.flatMap((ja, nr) => (ja ? [x(nr)] : [])),
    ikkeTeltGrupper: ikkeTeltEtiketter(graf, grupper(ikkeTelt), analyse, akse.topp),
    ukebredde: 100 / punkter.length,
    trend:
      trend.length === 0
        ? null
        : {
            historie: trend.filter(({ nr }) => nr <= analyse).map(({ x, y }) => ({ x, y })),
            prognose: trend.filter(({ nr }) => nr >= analyse).map(({ x, y }) => ({ x, y })),
          },
    grense: deler.flatMap(({ verdi, fra, til }) => [
      { x: fra, y: y(verdi) },
      { x: til, y: y(verdi) },
    ]),
    grenseetiketter: etiketter(deler).map((del) => {
      const plass = etikettplass(del, graf, analyse, akse.topp);
      return { verdi: del.verdi, x: plass.start ? del.fra : del.til, y: y(del.verdi), ...plass };
    }),
    kryssing: kryssing(graf, analyse, x, y),
    ar: [...new Set(punkter.map(({ uke }) => uke.ar))].join('–'),
  };
}

function erLik(en: Uke, annen: Uke): boolean {
  return en.ar === annen.ar && en.uke === annen.uke;
}

/** Første og siste nummer i hver sammenhengende gruppe som er sann. */
function grupper(sann: readonly boolean[]): [number, number][] {
  const funnet: [number, number][] = [];
  sann.forEach((ja, nr) => {
    const siste = funnet.at(-1);
    if (ja && siste !== undefined && siste[1] === nr - 1) {
      siste[1] = nr;
    } else if (ja) {
      funnet.push([nr, nr]);
    }
  });
  return funnet;
}

/**
 * Etikettene for gruppene. Annenhver er hevet, så to etter hverandre ikke dekker hverandre, og den
 * første er hevet når det gir færre målte punkter bak etikettene.
 */
function ikkeTeltEtiketter(
  { punkter, kryssing }: Graf,
  funnet: readonly [number, number][],
  analyse: number,
  topp: number,
): IkkeTelt[] {
  const uke = 100 / punkter.length;
  // Feltet og teksten i uker fra venstre kant.
  const etiketter = funnet.map(([fra, til]) => {
    const midt = (fra + til + 1) / 2;
    const kant = analyse + 0.5;
    if (til === analyse && kryssing !== null) {
      return { felt: kant - IKKE_TELT_FELT, tekst: kant - IKKE_TELT_UKER, plass: 'hoyre' as const };
    }
    return midt < IKKE_TELT_UKER / 2
      ? { felt: 0, tekst: 0, plass: 'venstre' as const }
      : { felt: midt - IKKE_TELT_FELT / 2, tekst: midt - IKKE_TELT_UKER / 2, plass: 'midt' as const };
  });
  const erHevet = (nr: number, forste: boolean) => (nr % 2 === 0) === forste;
  const iVeien = (forste: boolean) =>
    etiketter.reduce((antall, { tekst }, etikettnr) => {
      const [lav, hoy] = erHevet(etikettnr, forste) ? IKKE_TELT_HEVET : IKKE_TELT_NEDERST;
      const dekket = punkter.filter(
        ({ malt }, nr) =>
          malt !== null &&
          nr + 0.5 > tekst &&
          nr + 0.5 < tekst + IKKE_TELT_UKER &&
          malt > lav * topp &&
          malt < hoy * topp,
      );
      return antall + dekket.length;
    }, 0);
  const forste = iVeien(true) < iVeien(false);
  return etiketter.map(({ felt, plass }, nr) => ({ fra: felt * uke, plass, hevet: erHevet(nr, forste) }));
}

/** Delene av grenselinja. Hver uke har sin egen kolonne, så stegene er midt mellom ukene. */
function grensedeler(punkter: readonly Grafpunkt[]): Grensedel[] {
  const deler: Grensedel[] = [];
  const kant = (nr: number) => (nr / punkter.length) * 100;
  punkter.forEach(({ grense }, nr) => {
    const siste = deler.at(-1);
    if (grense !== null && siste?.verdi === grense) {
      siste.til = kant(nr + 1);
    } else if (grense !== null) {
      deler.push({ verdi: grense, fra: kant(nr), til: kant(nr + 1) });
    }
  });
  return deler;
}

/** Delen som får etiketten for hver grenseverdi: den siste med verdien. */
function etiketter(deler: readonly Grensedel[]): Grensedel[] {
  return deler.filter(({ verdi }, nr) => deler.findLastIndex((del) => del.verdi === verdi) === nr);
}

/**
 * Plassen til grenseetiketten: sist på delen og over linja (skissen), eller den plassen der minst er
 * i veien. Den begynner aldri midt på eller senere, slutter aldri før midten og står aldri under
 * linja når det er for lite plass over x-aksen.
 */
function etikettplass(del: Grensedel, graf: Graf, analyse: number, topp: number): Etikettplass {
  const plasser = [
    { start: false, under: false },
    { start: true, under: false },
    { start: false, under: true },
    { start: true, under: true },
  ].filter(
    ({ start, under }) =>
      (start ? del.fra < 50 : del.til >= 50) && !(under && del.verdi < 2 * ETIKETTHOYDE * topp),
  );
  const iVeien = plasser.map((plass) => antallIVeien(plass, del, graf, analyse, topp));
  return plasser[iVeien.indexOf(Math.min(...iVeien))] ?? { start: false, under: false };
}

/** Hvor mye som er i veien for etiketten på en plass: punkter, linjer og det som står nederst. */
function antallIVeien(
  { start, under }: Etikettplass,
  { verdi, fra, til }: Grensedel,
  { punkter, kryssing }: Graf,
  analyse: number,
  topp: number,
): number {
  const nr = (kant: number) => Math.round((kant / 100) * punkter.length);
  const forste = start ? nr(fra) : Math.max(0, nr(til) - ETIKETTUKER);
  const lav = verdi - (under ? ETIKETTHOYDE : ETIKETTMARG) * topp;
  const hoy = verdi + (under ? ETIKETTMARG : ETIKETTHOYDE) * topp;
  const inne = (tall: number | null) => tall !== null && tall > lav && tall < hoy;
  return punkter.slice(forste, forste + ETIKETTUKER).reduce((antall, { malt, trend, grense }, plass) => {
    // Etiketten er bredere enn delen, og trinnet går den veien etiketten står.
    const trinn = grense !== null && (under ? grense < verdi : grense > verdi);
    const nederst = forste + plass > analyse ? kryssing !== null : malt === null;
    return (
      antall +
      (inne(malt) || inne(trend) ? 1 : 0) +
      (trinn ? 1 : 0) +
      (nederst && (under ? lav : verdi) < BUNNFELT * topp ? 1 : 0)
    );
  }, 0);
}

/** Markøren på trendlinja i kryssingsuka (beslutning 2026-11-30), også når linja nådde grensen før. */
function kryssing(
  { punkter, kryssing: fra }: Graf,
  analyse: number,
  x: (nr: number) => number,
  y: (verdi: number) => number,
): Grafplan['kryssing'] {
  if (fra === null) {
    return null;
  }
  const nr = punkter.findIndex(({ uke }) => erLik(uke, fra.uke));
  const trend = punkter[nr]?.trend ?? null;
  if (trend === null) {
    return null;
  }
  const forste = analyse + 1;
  const siste = punkter.length - 1;
  return {
    x: x(nr),
    y: y(trend),
    tekst: fra.tekst,
    andel: siste === forste ? 0 : (nr - forste) / (siste - forste),
    over: y(trend) > (1 - KRYSSINGSFELT) * 100,
  };
}
