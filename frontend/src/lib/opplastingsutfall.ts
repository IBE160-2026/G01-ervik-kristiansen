/**
 * Det opplastingssiden gjør med fila, svaret og valgene, uten React og DOM, så logikken kan testes
 * (Story 3.3). `Opplastingsskjema` holder tilstanden, sender fila og flytter fokus dit et steg ber
 * om.
 *
 * Stegene er rene funksjoner: hvert steg gir en ny tilstand og eventuelt et fokusmål, og ingen av
 * dem endrer tilstanden den får. Unntaket er `lagOpplaster`, som sender fila til API-et, som
 * `hentAnleggsvar` i `detaljutfall.ts`.
 */
import { lastOpp } from '@/api/opplasting';
import type { Omradekode, OpplastetAnlegg, Opplastingssvar } from '@/api/typer';
import { tekster } from '@/tekster';

import type { OpplastetData } from './opplastetData';

/**
 * Største fil i byte (4 MB), som `MAKS_STORRELSE` i `backend/src/marin/kilder/opplasting.py`.
 * Vercel stopper forespørsler over 4,5 MB før de når API-et, så en større fil sendes ikke.
 */
export const MAKS_STORRELSE = 4 * 1024 * 1024;

/**
 * Hvor langt siden har kommet med fila:
 *
 * - `tom`: ingen fil er valgt.
 * - `leser`: fila er sendt, og svaret er ikke kommet.
 * - `ikkeSvar`: API-et svarte ikke, eller svarte med en annen status enn 200.
 * - `feil`: fila har feil. `linjer` er feilene som skal vises, og `antall` er alle feilene.
 * - `lest`: fila er lest uten feil, med minst ett anlegg.
 */
export type Fase =
  | { type: 'tom' }
  | { type: 'leser'; filnavn: string }
  | { type: 'ikkeSvar'; filnavn: string }
  | { type: 'feil'; filnavn: string; linjer: string[]; antall: number }
  | { type: 'lest'; filnavn: string; anlegg: OpplastetAnlegg[] };

/** Alt opplastingssiden viser. */
export type Skjema = {
  fase: Fase;
  /** Plassen til det valgte anlegget i `fase.anlegg`. Har fila ett anlegg, er det valgt. */
  anlegg: number | null;
  /** Området Kari har valgt for et anlegg uten utledet område. */
  omrade: Omradekode | null;
  /** Filtypen områdevalget ble gjort for. En ny fil av samme type beholder valget. */
  omradetype: string | null;
  /** «Vis prognose» ble trykt uten anlegg. Teksten vises til et anlegg er valgt. */
  manglerAnlegg: boolean;
  /** «Vis prognose» ble trykt uten område. Teksten vises til et område er valgt. */
  manglerOmrade: boolean;
};

/** Siden før en fil er valgt. */
export const START: Skjema = {
  fase: { type: 'tom' },
  anlegg: null,
  omrade: null,
  omradetype: null,
  manglerAnlegg: false,
  manglerOmrade: false,
};

/**
 * Hvor fokus skal etter et steg (UX-DR26, UX-DR27):
 *
 * - `feiloverskrift`: overskriften i feilboksen.
 * - `velgAnlegg`: overskriften «Velg anlegg».
 * - `forsteAnlegg`: den første radioknappen i anleggsvalget.
 * - `omrade`: radioknappen i områdevalget, den valgte eller ellers «Sør».
 * - `visPrognose`: knappen «Vis prognose».
 */
export type Fokusmal = 'feiloverskrift' | 'velgAnlegg' | 'forsteAnlegg' | 'omrade' | 'visPrognose';

/** Tilstanden etter et steg, og hvor fokus skal, eller `null` når fokus blir der det er. */
export type Steg = { skjema: Skjema; fokus: Fokusmal | null };

/**
 * Det Kari har valgt når «Vis prognose» har gyldige valg. `Opplastingsskjema` legger det i
 * `opplastetData` før siden går til detaljsiden (Story 3.4).
 */
export type Valg = OpplastetData;

/** Filtypen i et filnavn, med små bokstaver og uten punktum, for eksempel `xlsx`. Uten type: tom. */
export function filtype(filnavn: string): string {
  const punktum = filnavn.lastIndexOf('.');
  return punktum <= 0 ? '' : filnavn.slice(punktum + 1).toLowerCase();
}

/** Om anlegget har et utledet område, så området vises som tekst og ikke kan velges (FR23). */
export function utledet(anlegg: OpplastetAnlegg): boolean {
  return anlegg.omrade_utledet !== null && anlegg.omrade_tekst !== null;
}

/** Filnavnet til fila siden viser, eller `null` før en fil er valgt. */
export function filnavn(fase: Fase): string | null {
  return fase.type === 'tom' ? null : fase.filnavn;
}

/**
 * Kari har valgt `fil`. Forrige resultat og anleggsvalget forsvinner, og områdevalget beholdes
 * når fila er av samme type som da området ble valgt. En fil over `MAKS_STORRELSE` gir feilen med
 * en gang og sendes ikke. `send` sier om fila skal sendes.
 */
export function nyFil(skjema: Skjema, fil: Pick<File, 'name' | 'size'>): Steg & { send: boolean } {
  const beholdes = skjema.omradetype !== null && skjema.omradetype === filtype(fil.name);
  const felles = {
    anlegg: null,
    omrade: beholdes ? skjema.omrade : null,
    omradetype: beholdes ? skjema.omradetype : null,
    manglerAnlegg: false,
    manglerOmrade: false,
  };
  if (fil.size > MAKS_STORRELSE) {
    const fase: Fase = { type: 'feil', filnavn: fil.name, linjer: [tekster.opplasting.forStor], antall: 1 };
    return { skjema: { ...felles, fase }, fokus: 'feiloverskrift', send: false };
  }
  const fase: Fase = { type: 'leser', filnavn: fil.name };
  return { skjema: { ...felles, fase }, fokus: null, send: true };
}

/**
 * Svaret fra API-et er kommet. Har fila feil, vises feilboksen, og fokus går til overskriften i
 * den. Ellers vises anleggene, et eneste anlegg er valgt, og fokus går til neste steg, både etter
 * den første fila og etter en rettet fil (avgjort 2026-12-08). Kommer svaret når siden ikke venter
 * på det, endres ingenting.
 */
export function medSvar(skjema: Skjema, svar: Opplastingssvar): Steg {
  const { fase } = skjema;
  if (fase.type !== 'leser') {
    return { skjema, fokus: null };
  }
  if (svar.antall_feil > 0 || svar.anlegg.length === 0) {
    const linjer = svar.feil.map((feil) => feil.melding);
    const ny: Fase = { type: 'feil', filnavn: fase.filnavn, linjer, antall: Math.max(svar.antall_feil, linjer.length) };
    return { skjema: { ...skjema, fase: ny }, fokus: 'feiloverskrift' };
  }
  const ny: Fase = { type: 'lest', filnavn: fase.filnavn, anlegg: svar.anlegg };
  const anlegg = svar.anlegg.length === 1 ? 0 : null;
  return { skjema: { ...skjema, fase: ny, anlegg }, fokus: nesteSteg(svar.anlegg) };
}

/**
 * Fokusmålet etter en fil uten feil (UX-DR27): «Velg anlegg» ved flere anlegg, ellers områdevalget
 * når området må velges, ellers «Vis prognose».
 */
function nesteSteg(anlegg: readonly OpplastetAnlegg[]): Fokusmal {
  const [forste] = anlegg;
  if (anlegg.length > 1 || forste === undefined) {
    return 'velgAnlegg';
  }
  return utledet(forste) ? 'visPrognose' : 'omrade';
}

/** API-et svarte ikke, eller med en annen status enn 200. Fila kan velges på nytt. */
export function utenSvar(skjema: Skjema): Steg {
  const { fase } = skjema;
  if (fase.type !== 'leser') {
    return { skjema, fokus: null };
  }
  return { skjema: { ...skjema, fase: { type: 'ikkeSvar', filnavn: fase.filnavn } }, fokus: null };
}

/**
 * Kari velger anlegget på plass `indeks`. Teksten om manglende anlegg forsvinner. Områdevalget
 * beholdes også når hun bytter anlegg (avgjort 2026-12-08).
 */
export function velgAnlegg(skjema: Skjema, indeks: number): Steg {
  return { skjema: { ...skjema, anlegg: indeks, manglerAnlegg: false }, fokus: null };
}

/** Kari velger området `omrade` for fila hun har valgt. Teksten om manglende område forsvinner. */
export function velgOmrade(skjema: Skjema, omrade: Omradekode): Steg {
  const navn = filnavn(skjema.fase);
  const omradetype = navn === null ? null : filtype(navn);
  return { skjema: { ...skjema, omrade, omradetype, manglerOmrade: false }, fokus: null };
}

/** Det valgte anlegget, eller `null` når fila ikke er lest eller Kari ikke har valgt. */
export function valgtAnlegg(skjema: Skjema): OpplastetAnlegg | null {
  const { fase, anlegg } = skjema;
  return fase.type === 'lest' && anlegg !== null ? (fase.anlegg[anlegg] ?? null) : null;
}

/**
 * Kari trykker «Vis prognose». Mangler anlegget eller området, vises teksten under gruppen, og
 * fokus går til første radioknapp i den første gruppen med feil (UX-DR27). Området kan bare
 * mangle når et anlegg er valgt, fordi områdevalget står for det valgte anlegget. `valg` er
 * valgene når de er gyldige, ellers `null`.
 */
export function visPrognose(skjema: Skjema): Steg & { valg: Valg | null } {
  const { fase } = skjema;
  if (fase.type !== 'lest') {
    return { skjema, fokus: null, valg: null };
  }
  const anlegg = valgtAnlegg(skjema);
  const omrade = anlegg === null ? null : utledet(anlegg) ? anlegg.omrade_utledet : skjema.omrade;
  const manglerAnlegg = anlegg === null;
  const manglerOmrade = anlegg !== null && omrade === null;
  const fokus = manglerAnlegg ? 'forsteAnlegg' : manglerOmrade ? 'omrade' : null;
  const valg = anlegg !== null && omrade !== null ? { filnavn: fase.filnavn, anlegg, omrade } : null;
  return { skjema: { ...skjema, manglerAnlegg, manglerOmrade }, fokus, valg };
}

/** Feilboksen: overskriften, feilene som skal vises, og linja om resten. */
export type Feilboks = { overskrift: string; linjer: string[]; resten: string | null };

/** Feilboksen når fila har feil, ellers `null`. Resten er feilene som ikke står i lista. */
export function feilboks(fase: Fase): Feilboks | null {
  if (fase.type !== 'feil') {
    return null;
  }
  const resten = fase.antall - fase.linjer.length;
  return {
    overskrift: tekster.opplasting.feiloverskrift(fase.antall),
    linjer: fase.linjer,
    resten: resten > 0 ? tekster.opplasting.flereFeil(resten) : null,
  };
}

/** Teksten i statusregionen: «Leser fila …», den generelle feilmeldingen eller ingenting. */
export function statustekst(fase: Fase): string {
  if (fase.type === 'leser') {
    return tekster.opplasting.leser;
  }
  return fase.type === 'ikkeSvar' ? tekster.feil.ikkeSvar : '';
}

/** «Vis prognose» vises bare når en fil leses eller er lest, og er deaktivert mens fila leses. */
export function knappetilstand(fase: Fase): 'skjult' | 'deaktivert' | 'aktiv' {
  if (fase.type === 'leser') {
    return 'deaktivert';
  }
  return fase.type === 'lest' ? 'aktiv' : 'skjult';
}

/** Anleggene Kari kan velge mellom, når fila har flere enn ett, ellers `null`. */
export function anleggsvalg(skjema: Skjema): OpplastetAnlegg[] | null {
  const { fase } = skjema;
  return fase.type === 'lest' && fase.anlegg.length > 1 ? fase.anlegg : null;
}

/**
 * Området for det valgte anlegget: teksten når området er utledet, ellers valget sør eller nord.
 * Før et anlegg er valgt, vises ikke noe område.
 */
export function omradevisning(skjema: Skjema): { type: 'utledet'; tekst: string } | { type: 'valg' } | null {
  const anlegg = valgtAnlegg(skjema);
  if (anlegg === null) {
    return null;
  }
  return utledet(anlegg) && anlegg.omrade_tekst !== null ? { type: 'utledet', tekst: anlegg.omrade_tekst } : { type: 'valg' };
}

/** Om teksten om manglende anlegg og manglende område skal stå. Den forsvinner når valget er gjort. */
export function gruppefeil(skjema: Skjema): { anlegg: boolean; omrade: boolean } {
  return {
    anlegg: skjema.manglerAnlegg && skjema.anlegg === null,
    omrade: skjema.manglerOmrade && skjema.omrade === null,
  };
}

/** Sender filer og gir svaret videre. En ny fil eller `stopp` avbryter fila som sendes. */
export type Opplaster = { send: (fil: File) => void; stopp: () => void };

/**
 * Lager en opplaster som gir `levert` svaret, eller `null` når API-et ikke svarte eller svarte
 * med en annen status enn 200. Et avbrutt kall gir ingenting, så et gammelt svar aldri
 * erstatter et nyere.
 */
export function lagOpplaster(levert: (svar: Opplastingssvar | null) => void): Opplaster {
  let kontroller: AbortController | null = null;
  function stopp() {
    kontroller?.abort();
    kontroller = null;
  }
  return {
    send(fil) {
      stopp();
      const egen = new AbortController();
      kontroller = egen;
      lastOpp(fil, egen.signal).then(
        (svar) => {
          if (!egen.signal.aborted) {
            levert(svar);
          }
        },
        () => {
          if (!egen.signal.aborted) {
            levert(null);
          }
        },
      );
    },
    stopp,
  };
}
