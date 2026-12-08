/**
 * Opplastingen av en fil med egne lusetall, `POST /api/opplasting?filnavn=` (FR21–FR24, AD-4).
 * Fila sendes som rå bytes i kroppen, aldri som multipart, og API-et svarer alltid 200 med
 * `Opplastingssvar` (AD-13). Har fila feil, står de i svaret.
 */
import { hentJson } from './klient';
import type { Opplastingssvar } from './typer';

/**
 * Hvor lenge opplastingen kan vare. En ekte fil på 4,1 MB tok 11 sekunder på Vercel (Story 3.2),
 * og på en treg mobilforbindelse tar det mer enn `TIDSGRENSE_MS` å sende 4 MB.
 */
export const OPPLASTING_TIDSGRENSE_MS = 60_000;

/**
 * Sender `fil` og gir svaret. Filnavnet kodes med `encodeURIComponent`, så æ, ø, å og mellomrom
 * kommer fram uendret. Feil og avbrudd fra `signal` slipper gjennom som i `hentJson`. Funksjonen er
 * `async`, så også en feil i kodingen av filnavnet kommer som et avvist løfte.
 */
export async function lastOpp(fil: File, signal?: AbortSignal): Promise<Opplastingssvar> {
  return hentJson<Opplastingssvar>(`/api/opplasting?filnavn=${encodeURIComponent(fil.name)}`, signal, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: fil,
    tidsgrense: OPPLASTING_TIDSGRENSE_MS,
  });
}
