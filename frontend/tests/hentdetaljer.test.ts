/**
 * Rekkefølgen i hentingen på detaljsiden (`hentDetaljer`): anlegget, så prognosen for standarduka,
 * og hva avbrudd og feil gir. `fetch` byttes ut, så testene sender aldri noe over nett.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { hentDetaljer } from '@/lib/detaljutfall';

const ANLEGG = { lokalitetsnr: 10560, navn: 'Kårvik', kommune: null, fylke: null };
const ANLEGGSVAR = {
  anlegg: ANLEGG,
  // Standarduka er verken først eller sist, så testen skiller den fra begge.
  analyseuker: [
    { ar: 2026, uke: 43 },
    { ar: 2026, uke: 42 },
    { ar: 2026, uke: 41 },
  ],
  standard_analyseuke: { ar: 2026, uke: 42 },
};
const DETALJSVAR = { kilde: 'innebygd', anlegg: ANLEGG };

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function svar(status: number, kropp: unknown): Response {
  return new Response(JSON.stringify(kropp), { status, headers: { 'content-type': 'application/json' } });
}

/** Bytter ut `fetch` med svarene i rekkefølge. En funksjon kjøres når kallet kommer. */
function stubFetch(...svarene: (Response | Error | (() => Response))[]) {
  const falskFetch = vi.fn<typeof fetch>(async () => {
    const neste = svarene.shift();
    if (neste === undefined) {
      throw new Error('Uventet kall');
    }
    if (neste instanceof Error) {
      throw neste;
    }
    return typeof neste === 'function' ? neste() : neste;
  });
  vi.stubGlobal('fetch', falskFetch);
  return falskFetch;
}

describe('hentDetaljer', () => {
  it('henter anlegget, viser det, og henter så prognosen for standarduka', async () => {
    const visAnlegg = vi.fn();
    const falskFetch = stubFetch(svar(200, ANLEGGSVAR), () => {
      expect(visAnlegg).toHaveBeenCalledExactlyOnceWith(ANLEGG);
      return svar(200, DETALJSVAR);
    });
    const { signal } = new AbortController();
    await expect(hentDetaljer('10560', signal, visAnlegg)).resolves.toEqual(DETALJSVAR);
    expect(falskFetch.mock.calls).toEqual([
      ['/api/anlegg/10560', { signal: expect.any(AbortSignal) }],
      ['/api/anlegg/10560/prognose?ar=2026&uke=42', { signal: expect.any(AbortSignal) }],
    ]);
  });

  it('henter og viser ikke mer når kallet er avbrutt mens anlegget hentes', async () => {
    const kontroller = new AbortController();
    const visAnlegg = vi.fn();
    const falskFetch = stubFetch(() => {
      kontroller.abort();
      return svar(200, ANLEGGSVAR);
    });
    await expect(hentDetaljer('10560', kontroller.signal, visAnlegg)).resolves.toBe('avbrutt');
    expect(visAnlegg).not.toHaveBeenCalled();
    expect(falskFetch).toHaveBeenCalledOnce();
  });

  it('gir ikke prognosen når kallet er avbrutt mens den hentes', async () => {
    const kontroller = new AbortController();
    stubFetch(svar(200, ANLEGGSVAR), () => {
      kontroller.abort();
      return svar(200, DETALJSVAR);
    });
    await expect(hentDetaljer('10560', kontroller.signal, vi.fn())).resolves.toBe('avbrutt');
  });

  it.each([
    ['404', () => svar(404, { detail: 'Fant ikke anlegget.' }), 'ukjent'],
    ['503', () => svar(503, {}), 'feil'],
    ['nettverksfeil', () => new TypeError('Failed to fetch'), 'feil'],
  ])('%s på anlegget gir utfallet, uten å vise eller hente mer', async (_navn, lagSvar, utfall) => {
    const visAnlegg = vi.fn();
    const falskFetch = stubFetch(lagSvar());
    await expect(hentDetaljer('1', new AbortController().signal, visAnlegg)).resolves.toBe(utfall);
    expect(visAnlegg).not.toHaveBeenCalled();
    expect(falskFetch).toHaveBeenCalledOnce();
  });

  it.each([
    ['404', () => svar(404, { detail: 'Fant ikke anlegget.' }), 'ukjent'],
    ['422', () => svar(422, {}), 'feil'],
    ['nettverksfeil', () => new TypeError('Failed to fetch'), 'feil'],
  ])('%s på prognosen gir utfallet, og anlegget er vist', async (_navn, lagSvar, utfall) => {
    const visAnlegg = vi.fn();
    stubFetch(svar(200, ANLEGGSVAR), lagSvar());
    await expect(hentDetaljer('1', new AbortController().signal, visAnlegg)).resolves.toBe(utfall);
    expect(visAnlegg).toHaveBeenCalledOnce();
  });
});
