/**
 * Prognosen for opplastede data, `POST /api/prognose` (Story 3.4, AD-13). `fetch` byttes ut med
 * `vi.stubGlobal`, så testene sender aldri noe over nett. Hentingen på detaljsiden er i
 * `hentdetaljer.test.ts`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiFeil, TIDSGRENSE_MS } from '@/api/klient';
import { hentOpplastetPrognose } from '@/api/prognose';
import type { Detaljsvar, Prognoseforesporsel } from '@/api/typer';

import { TESTVIK } from './opplastingsdata';

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'test');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const FORESPORSEL: Prognoseforesporsel = {
  info: TESTVIK.info,
  serie: TESTVIK.serie,
  omrade: 'sor',
  analyseuke: { ar: 2026, uke: 40 },
};

const SVAR = { kilde: 'opplastet', anlegg: TESTVIK.info, analyseuke: { ar: 2026, uke: 40 } } as Detaljsvar;

function svar(status: number, kropp: unknown): Response {
  return new Response(JSON.stringify(kropp), { status, headers: { 'content-type': 'application/json' } });
}

describe('hentOpplastetPrognose', () => {
  it('sender anlegget, serien, området og uka som JSON og gir svaret', async () => {
    const falskFetch = vi.fn<typeof fetch>().mockResolvedValue(svar(200, SVAR));
    vi.stubGlobal('fetch', falskFetch);
    await expect(hentOpplastetPrognose(FORESPORSEL)).resolves.toEqual(SVAR);
    expect(falskFetch).toHaveBeenCalledWith('/api/prognose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(FORESPORSEL),
      signal: expect.any(AbortSignal),
    });
    const kropp = JSON.parse(String(falskFetch.mock.calls[0]?.[1]?.body)) as unknown;
    // Lusetallene er JSON-tall, slik skjemaet sier.
    expect(kropp).toEqual({
      info: { lokalitetsnr: 10001, navn: 'Testvik', kommune: 'Hitra', fylke: 'Trøndelag' },
      serie: { tellinger: [{ uke: { ar: 2026, uke: 40 }, verdi: 0.1 }] },
      omrade: 'sor',
      analyseuke: { ar: 2026, uke: 40 },
    });
  });

  it('gir `ApiFeil` med 422 når API-et ikke godtar bodyen', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(svar(422, { detail: [] })));
    await expect(hentOpplastetPrognose(FORESPORSEL)).rejects.toEqual(new ApiFeil(422, null));
  });

  it('avbrytes når signalet avbrytes, og har den vanlige tidsgrensen', async () => {
    vi.useFakeTimers();
    const falskFetch = vi.fn<typeof fetch>(
      (_sti, init) =>
        new Promise((_ferdig, feilet) => {
          init?.signal?.addEventListener('abort', () => feilet(init.signal?.reason));
        }),
    );
    vi.stubGlobal('fetch', falskFetch);
    const kontroller = new AbortController();
    const avbrutt = expect(hentOpplastetPrognose(FORESPORSEL, kontroller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });
    kontroller.abort();
    await avbrutt;
    const tidenUte = expect(hentOpplastetPrognose(FORESPORSEL)).rejects.toMatchObject({ name: 'TimeoutError' });
    await vi.advanceTimersByTimeAsync(TIDSGRENSE_MS);
    await tidenUte;
  });
});
