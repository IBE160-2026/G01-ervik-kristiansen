/**
 * Den eneste veien til API-et (AD-3). Alle kall går gjennom `hentJson`, og ingen kode utenfor
 * `src/api/` bruker `fetch`. Kallene per rute står i egne filer ved siden av denne.
 */

/**
 * Starten på adressen til API-et. I utvikling kjører API-et for seg på port 8000, og CORS
 * tillater bare opphavet `http://localhost:3000`, der `npm run dev` kjører frontenden. I bygget
 * kommer API-et fra samme opphav som sidene, både lokalt fra FastAPI og på Vercel, så stien
 * brukes alene.
 */
export function apiBase(): string {
  return process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:8000' : '';
}

/**
 * Et svar fra API-et med en annen status enn 2xx. `detail` er teksten i FastAPIs `{detail}`,
 * for eksempel «Fant ikke anlegget.» ved 404. Den er `null` når `detail` ikke er en streng,
 * som listen ved 422, eller når kroppen ikke er JSON.
 */
export class ApiFeil extends Error {
  override readonly name = 'ApiFeil';

  constructor(
    readonly status: number,
    readonly detail: string | null,
  ) {
    super(detail ?? `API-et svarte ${status}`);
  }
}

/**
 * Hvor lenge et kall kan vare før det avbrytes, medregnet lesingen av kroppen (beslutning
 * 2026-12-01). Et kaldt kall på Vercel tar omtrent 2 sekunder, så grensen nås bare når serveren
 * eller nettet ikke svarer.
 */
export const TIDSGRENSE_MS = 20_000;

/**
 * Det et kall kan ha i tillegg til stien: metode, hoder og kropp som i `fetch`, og en annen
 * tidsgrense enn `TIDSGRENSE_MS`. Uten valg er kallet en GET.
 */
export type Kallvalg = Pick<RequestInit, 'method' | 'headers' | 'body'> & { tidsgrense?: number };

/**
 * Henter `sti` fra API-et og gir JSON-svaret ved 2xx. Ved andre statuser kastes `ApiFeil`.
 * Nettverksfeil og avbrudd fra `signal` slipper uendret gjennom, også når de kommer mens
 * kroppen leses. Etter `TIDSGRENSE_MS`, eller `valg.tidsgrense`, avbrytes kallet med
 * `TimeoutError`. Et kall er avbrutt av den som ba om det, bare når `signal.aborted` er sann.
 * Navnet på feilen er ikke nok, for nettlesere kan gi `AbortError` også når tiden er ute.
 *
 * `AbortSignal.any` kunne slått sammen signalene, men mangler i Safari før 17.4, og Next støtter
 * Safari fra 16.4.
 */
export async function hentJson<T>(sti: string, signal?: AbortSignal, valg: Kallvalg = {}): Promise<T> {
  const { tidsgrense = TIDSGRENSE_MS, ...foresporsel } = valg;
  const kontroller = new AbortController();
  const avbryt = () => kontroller.abort(signal?.reason);
  if (signal?.aborted) {
    avbryt();
  }
  signal?.addEventListener('abort', avbryt);
  const klokke = setTimeout(
    () => kontroller.abort(new DOMException('API-et svarte ikke i tide', 'TimeoutError')),
    tidsgrense,
  );
  try {
    const svar = await fetch(`${apiBase()}${sti}`, { ...foresporsel, signal: kontroller.signal });
    if (svar.ok) {
      return (await svar.json()) as T;
    }
    throw new ApiFeil(svar.status, await lesDetail(svar));
  } finally {
    clearTimeout(klokke);
    signal?.removeEventListener('abort', avbryt);
  }
}

/** Teksten i `detail` når kroppen er JSON med `detail` som streng, ellers `null`. */
async function lesDetail(svar: Response): Promise<string | null> {
  let kropp: unknown;
  try {
    kropp = await svar.json();
  } catch (feil) {
    // Bare en kropp som ikke er JSON, gir `null`. Avbrudd og nettverksfeil sendes videre.
    if (feil instanceof SyntaxError) {
      return null;
    }
    throw feil;
  }
  if (typeof kropp === 'object' && kropp !== null && 'detail' in kropp && typeof kropp.detail === 'string') {
    return kropp.detail;
  }
  return null;
}
