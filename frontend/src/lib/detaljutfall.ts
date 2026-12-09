/**
 * Det detaljsiden gjør med adressen, hentingen og feil fra API-et, uten React, så logikken kan
 * testes. `Detaljer` viser tilstanden.
 *
 * Siden viser enten et anlegg i utdraget, med lokalitetsnummeret i adressen, eller opplastede data
 * (Story 3.4). For opplastede data er anlegget, ukene og standarduka kjent fra start, og bare
 * prognosen hentes, med `POST /api/prognose`. Ventetiden, avbruddet og «Prøv igjen» er de samme.
 */
import { hentAnlegg, hentPrognose } from '@/api/anlegg';
import { ApiFeil } from '@/api/klient';
import { hentOpplastetPrognose } from '@/api/prognose';
import type { AnleggInfo, Anleggsvar, Detaljsvar, Prognoseforesporsel, Uke } from '@/api/typer';

import type { OpplastetData } from './opplastetData';

/** Hva detaljsiden viser: lokalitetsnummeret til et anlegg i utdraget, eller opplastede data. */
export type Detaljkilde = string | OpplastetData;

/** Bodyen i `POST /api/prognose` for de opplastede dataene og analyseuka `uke`. */
export function foresporsel(data: OpplastetData, uke: Uke): Prognoseforesporsel {
  return { info: data.anlegg.info, serie: data.anlegg.serie, omrade: data.omrade, analyseuke: uke };
}

/**
 * Hvor lenge siden venter etter et valg i analyseukevelgeren før prognosen hentes (AR21). Med
 * piltastene i en lukket nedtrekksliste blir hver uke et valg, og da går bare én forespørsel.
 */
export const VENTETID_MS = 300;

/**
 * Lokalitetsnummeret i adressen, eller `null` når det mangler eller ikke bare er sifre. Da finnes
 * det ikke noe anlegg å hente, og siden går til forsiden uten å spørre API-et.
 */
export function gyldigNr(nr: string | null): string | null {
  return nr !== null && /^\d+$/.test(nr) ? nr : null;
}

/**
 * Hva en feil fra API-et betyr for detaljsiden:
 *
 * - `avbrutt`: kallet er avbrutt og skal ikke vises.
 * - `ukjent`: 404, anlegget finnes ikke, og siden går til forsiden.
 * - `feil`: alle andre feil, som 5xx, 422, nettverksfeil og at tiden er ute. De gir den
 *   generelle meldingen.
 */
export type Detaljfeil = 'avbrutt' | 'ukjent' | 'feil';

/** Hva `feil` fra et kall med `signal` betyr for detaljsiden. */
export function detaljfeil(feil: unknown, signal: AbortSignal): Detaljfeil {
  if (signal.aborted) {
    return 'avbrutt';
  }
  return feil instanceof ApiFeil && feil.status === 404 ? 'ukjent' : 'feil';
}

/** Anlegget med de valgbare analyseukene og standarduka. */
export async function hentAnleggsvar(nr: string, signal: AbortSignal): Promise<Anleggsvar | Detaljfeil> {
  try {
    const svar = await hentAnlegg(nr, signal);
    return signal.aborted ? 'avbrutt' : svar;
  } catch (feil) {
    return detaljfeil(feil, signal);
  }
}

/**
 * Prognosen for analyseuka `uke`, hentet etter `ventetid` millisekunder. Avbrytes kallet mens det
 * venter, går ingen forespørsel, og utfallet er `avbrutt`.
 *
 * For et anlegg i utdraget hentes den med `GET /api/anlegg/{nr}/prognose`, og for opplastede data
 * med `POST /api/prognose`. 404 betyr at anlegget ikke finnes, og det gjelder bare anleggene i
 * utdraget. For opplastede data er 404 en feil som alle andre.
 */
export async function hentUke(
  kilde: Detaljkilde,
  uke: Uke,
  signal: AbortSignal,
  ventetid = 0,
): Promise<Detaljsvar | Detaljfeil> {
  if (!(await vent(ventetid, signal))) {
    return 'avbrutt';
  }
  try {
    const svar = await (typeof kilde === 'string'
      ? hentPrognose(kilde, uke, signal)
      : hentOpplastetPrognose(foresporsel(kilde, uke), signal));
    return signal.aborted ? 'avbrutt' : svar;
  } catch (feil) {
    const utfall = detaljfeil(feil, signal);
    return typeof kilde !== 'string' && utfall === 'ukjent' ? 'feil' : utfall;
  }
}

/** Venter `ms` millisekunder. Gir `false` hvis `signal` avbrytes før eller underveis. */
function vent(ms: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }
  if (ms <= 0) {
    return Promise.resolve(true);
  }
  return new Promise((ferdig) => {
    const avbryt = () => {
      clearTimeout(klokke);
      ferdig(false);
    };
    const klokke = setTimeout(() => {
      signal.removeEventListener('abort', avbryt);
      ferdig(true);
    }, ms);
    signal.addEventListener('abort', avbryt, { once: true });
  });
}

/** Det detaljsiden viser for anlegget. */
export type Detaljtilstand = {
  /** Anlegget, når det er hentet. */
  anlegg: AnleggInfo | null;
  /**
   * Ukene i analyseukevelgeren, i rekkefølgen fra API-et. Tom til anlegget er hentet. For opplastede
   * data er det `analyseuker` fra opplastingen.
   */
  uker: readonly Uke[];
  /** Den valgte analyseuka. Standarduka til brukeren velger en annen. */
  valgt: Uke | null;
  /** Det siste svaret som kom. Mens `laster` er sann, er det skjult og kan gjelde en annen uke. */
  svar: Detaljsvar | null;
  /** Svaret for den valgte uka er ikke kommet. */
  laster: boolean;
  /** Anlegget eller prognosen kunne ikke hentes, og siden viser meldingen og «Prøv igjen». */
  feilet: boolean;
};

/** Tilstanden før noe er hentet. */
export const START: Detaljtilstand = { anlegg: null, uker: [], valgt: null, svar: null, laster: true, feilet: false };

/**
 * Tilstanden før prognosen er hentet. For et anlegg i utdraget er det `START`. For opplastede data
 * er anlegget, ukene fra `analyseuker` og standarduka kjent, så tittelen og velgeren vises med en
 * gang.
 */
export function starttilstand(kilde: Detaljkilde): Detaljtilstand {
  if (typeof kilde === 'string') {
    return START;
  }
  const { info, analyseuker, standard_analyseuke } = kilde.anlegg;
  return { ...START, anlegg: info, uker: analyseuker, valgt: standard_analyseuke };
}

/** Det `Detaljer` kan gjøre med hentingen. */
export type Detaljhenter = {
  /**
   * Henter anlegget og så prognosen for standarduka, uten å vente. For opplastede data er anlegget
   * kjent, og bare prognosen hentes.
   */
  start(): void;
  /** Velger en annen analyseuke. Prognosen hentes `VENTETID_MS` etter siste valg. */
  velg(uke: Uke): void;
  /** Henter det som feilet, på nytt og uten å vente. */
  provIgjen(): void;
  /** Avbryter det som hentes. Ingenting vises etterpå. */
  stopp(): void;
};

/**
 * Hentingen på detaljsiden for `kilde`, anlegget med lokalitetsnummeret eller de opplastede dataene
 * (AR21). Hver gang tilstanden endres, kalles `vis`. Ett kall er ute om gangen: et nytt valg
 * avbryter både ventetiden og kallet før det, så et svar for en uke som ikke lenger er valgt, vises
 * aldri. 404 for et anlegg i utdraget kaller `ukjent`.
 */
export function lagDetaljhenter(
  kilde: Detaljkilde,
  vis: (tilstand: Detaljtilstand) => void,
  ukjent: () => void = () => undefined,
): Detaljhenter {
  let tilstand = starttilstand(kilde);
  let kontroller: AbortController | null = null;

  function sett(endring: Partial<Detaljtilstand>) {
    tilstand = { ...tilstand, ...endring };
    vis(tilstand);
  }

  /** Avbryter kallet som er ute, og gir signalet til det neste. */
  function nyttKall(): AbortSignal {
    kontroller?.abort();
    kontroller = new AbortController();
    return kontroller.signal;
  }

  /** Henter anlegget og ukene når de ikke er kjent, og så prognosen for den valgte uka. */
  function hentDetSomMangler() {
    void (typeof kilde === 'string' && tilstand.valgt === null ? hentAlt(kilde) : hentValgt(0));
  }

  async function hentAlt(nr: string) {
    const utfall = await hentAnleggsvar(nr, nyttKall());
    if (utfall === 'avbrutt') {
      return;
    }
    if (utfall === 'ukjent') {
      ukjent();
      return;
    }
    if (utfall === 'feil') {
      sett({ laster: false, feilet: true });
      return;
    }
    sett({ anlegg: utfall.anlegg, uker: utfall.analyseuker, valgt: utfall.standard_analyseuke });
    await hentValgt(0);
  }

  async function hentValgt(ventetid: number) {
    const uke = tilstand.valgt;
    if (uke === null) {
      return;
    }
    const utfall = await hentUke(kilde, uke, nyttKall(), ventetid);
    if (utfall === 'avbrutt') {
      return;
    }
    if (utfall === 'ukjent') {
      ukjent();
    } else if (utfall === 'feil') {
      sett({ laster: false, feilet: true });
    } else {
      sett({ svar: utfall, laster: false, feilet: false });
    }
  }

  return {
    start() {
      hentDetSomMangler();
    },
    velg(uke) {
      sett({ valgt: uke, laster: true, feilet: false });
      void hentValgt(VENTETID_MS);
    },
    provIgjen() {
      sett({ laster: true, feilet: false });
      hentDetSomMangler();
    },
    stopp() {
      kontroller?.abort();
    },
  };
}
