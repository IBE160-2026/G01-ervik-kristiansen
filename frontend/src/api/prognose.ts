/**
 * Prognosen for opplastede data, `POST /api/prognose` (FR25, FR25a, AD-13). Bodyen er anlegget og
 * serien fra `Opplastingssvar`, området og analyseuka, som JSON. Serveren lagrer ingenting, så hele
 * serien sendes for hver uke. Backend eier ISO-kalenderen, så uka sendes som den kom fra API-et
 * (AD-14).
 */
import { hentJson } from './klient';
import type { Detaljsvar, Prognoseforesporsel } from './typer';

/**
 * Prognosen for `foresporsel`. En body API-et ikke godtar, gir `ApiFeil` med 422. Feil og avbrudd
 * fra `signal` slipper gjennom som i `hentJson`. Funksjonen er `async`, så også en feil i
 * JSON-kodingen kommer som et avvist løfte.
 */
export async function hentOpplastetPrognose(
  foresporsel: Prognoseforesporsel,
  signal?: AbortSignal,
): Promise<Detaljsvar> {
  return hentJson<Detaljsvar>('/api/prognose', signal, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(foresporsel),
  });
}
