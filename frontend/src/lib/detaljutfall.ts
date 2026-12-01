/**
 * Det detaljsiden gjør med adressen, hentingen og feil fra API-et, uten React, så logikken kan
 * testes. `Detaljer` viser utfallet.
 */
import { hentAnlegg, hentPrognose } from '@/api/anlegg';
import { ApiFeil } from '@/api/klient';
import type { AnleggInfo, Detaljsvar } from '@/api/typer';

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

/**
 * Henter anlegget og så prognosen for standarduka. `visAnlegg` kalles så snart anlegget er hentet.
 * Er kallet avbrutt underveis, er utfallet `avbrutt`, og ingenting mer hentes eller vises.
 */
export async function hentDetaljer(
  nr: string,
  signal: AbortSignal,
  visAnlegg: (anlegg: AnleggInfo) => void,
): Promise<Detaljsvar | Detaljfeil> {
  try {
    const anleggsvar = await hentAnlegg(nr, signal);
    if (signal.aborted) {
      return 'avbrutt';
    }
    visAnlegg(anleggsvar.anlegg);
    const detaljsvar = await hentPrognose(nr, anleggsvar.standard_analyseuke, signal);
    return signal.aborted ? 'avbrutt' : detaljsvar;
  } catch (feil) {
    return detaljfeil(feil, signal);
  }
}
