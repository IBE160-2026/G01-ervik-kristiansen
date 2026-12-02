/**
 * Det detaljsiden gjør med adressen, hentingen og feil fra API-et, uten React, så logikken kan
 * testes. `Detaljer` viser tilstanden.
 */
import { hentAnlegg, hentPrognose } from '@/api/anlegg';
import { ApiFeil } from '@/api/klient';
import type { AnleggInfo, Anleggsvar, Detaljsvar, Uke } from '@/api/typer';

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
 */
export async function hentUke(
  nr: string,
  uke: Uke,
  signal: AbortSignal,
  ventetid = 0,
): Promise<Detaljsvar | Detaljfeil> {
  if (!(await vent(ventetid, signal))) {
    return 'avbrutt';
  }
  try {
    const svar = await hentPrognose(nr, uke, signal);
    return signal.aborted ? 'avbrutt' : svar;
  } catch (feil) {
    return detaljfeil(feil, signal);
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
  /** Ukene i analyseukevelgeren, i rekkefølgen fra API-et. Tom til anlegget er hentet. */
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

/** Det `Detaljer` kan gjøre med hentingen. */
export type Detaljhenter = {
  /** Henter anlegget og så prognosen for standarduka, uten å vente. */
  start(): void;
  /** Velger en annen analyseuke. Prognosen hentes `VENTETID_MS` etter siste valg. */
  velg(uke: Uke): void;
  /** Henter det som feilet, på nytt og uten å vente. */
  provIgjen(): void;
  /** Avbryter det som hentes. Ingenting vises etterpå. */
  stopp(): void;
};

/**
 * Hentingen på detaljsiden for anlegget `nr` (AR21). Hver gang tilstanden endres, kalles `vis`.
 * Ett kall er ute om gangen: et nytt valg avbryter både ventetiden og kallet før det, så et svar
 * for en uke som ikke lenger er valgt, vises aldri. 404 kaller `ukjent`.
 */
export function lagDetaljhenter(nr: string, vis: (tilstand: Detaljtilstand) => void, ukjent: () => void): Detaljhenter {
  let tilstand = START;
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

  async function hentAlt() {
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
    const utfall = await hentUke(nr, uke, nyttKall(), ventetid);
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
      void hentAlt();
    },
    velg(uke) {
      sett({ valgt: uke, laster: true, feilet: false });
      void hentValgt(VENTETID_MS);
    },
    provIgjen() {
      sett({ laster: true, feilet: false });
      void (tilstand.valgt === null ? hentAlt() : hentValgt(0));
    },
    stopp() {
      kontroller?.abort();
    },
  };
}
