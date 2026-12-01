/**
 * Anlegget og prognosen for det, `GET /api/anlegg/{nr}` og `GET /api/anlegg/{nr}/prognose`
 * (FR7–FR20a). Backend eier ISO-kalenderen, så uka sendes som den kom fra API-et (AD-14).
 */
import { hentJson } from './klient';
import type { Anleggsvar, Detaljsvar, Uke } from './typer';

/** Anlegget med de valgbare analyseukene og standarduka. Et ukjent nummer gir `ApiFeil` med 404. */
export function hentAnlegg(nr: string, signal?: AbortSignal): Promise<Anleggsvar> {
  return hentJson<Anleggsvar>(`/api/anlegg/${encodeURIComponent(nr)}`, signal);
}

/** Prognosen for anlegget med analyseuka `uke`. */
export function hentPrognose(nr: string, uke: Uke, signal?: AbortSignal): Promise<Detaljsvar> {
  return hentJson<Detaljsvar>(`/api/anlegg/${encodeURIComponent(nr)}/prognose?ar=${uke.ar}&uke=${uke.uke}`, signal);
}
