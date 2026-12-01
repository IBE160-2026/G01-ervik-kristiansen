/**
 * `hentAnlegg` og `hentPrognose` (AD-3): adressene, og at svaret og signalet går gjennom
 * `hentJson`. `fetch` byttes ut med `vi.stubGlobal`, så testene sender aldri noe over nett.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { hentAnlegg, hentPrognose } from '@/api/anlegg';
import { ApiFeil } from '@/api/klient';

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function stubFetch(status: number, kropp: unknown) {
  const svar = new Response(JSON.stringify(kropp), { status, headers: { 'content-type': 'application/json' } });
  const falskFetch = vi.fn<typeof fetch>().mockResolvedValue(svar);
  vi.stubGlobal('fetch', falskFetch);
  return falskFetch;
}

describe('hentAnlegg', () => {
  it('kaller anlegget og gir svaret', async () => {
    const svar = { anlegg: { lokalitetsnr: 10560 }, analyseuker: [], standard_analyseuke: { ar: 2026, uke: 42 } };
    const falskFetch = stubFetch(200, svar);
    const { signal } = new AbortController();
    await expect(hentAnlegg('10560', signal)).resolves.toEqual(svar);
    expect(falskFetch).toHaveBeenCalledExactlyOnceWith('/api/anlegg/10560', { signal: expect.any(AbortSignal) });
  });

  it('gir ApiFeil med 404 når nummeret er ukjent', async () => {
    stubFetch(404, { detail: 'Fant ikke anlegget.' });
    const lofte = hentAnlegg('999999');
    await expect(lofte).rejects.toBeInstanceOf(ApiFeil);
    await expect(lofte).rejects.toMatchObject({ status: 404 });
  });
});

describe('hentPrognose', () => {
  it('kaller prognosen for uka og gir svaret', async () => {
    const svar = { kilde: 'innebygd' };
    const falskFetch = stubFetch(200, svar);
    const { signal } = new AbortController();
    await expect(hentPrognose('10560', { ar: 2025, uke: 7 }, signal)).resolves.toEqual(svar);
    expect(falskFetch).toHaveBeenCalledExactlyOnceWith('/api/anlegg/10560/prognose?ar=2025&uke=7', {
      signal: expect.any(AbortSignal),
    });
  });
});

it.each([
  ['hentAnlegg', (signal: AbortSignal) => hentAnlegg('10560', signal)],
  ['hentPrognose', (signal: AbortSignal) => hentPrognose('10560', { ar: 2025, uke: 7 }, signal)],
])('%s avbrytes med signalet', async (_navn, kall) => {
  const grunn = new Error('grunnen');
  const falskFetch = stubFetch(200, {});
  await kall(AbortSignal.abort(grunn));
  expect(falskFetch.mock.calls[0]?.[1]?.signal?.reason).toBe(grunn);
});

it('nummeret kodes, så det ikke kan endre stien', async () => {
  const falskFetch = stubFetch(200, {});
  await hentAnlegg('1/prognose?x=1');
  expect(falskFetch.mock.calls[0]?.[0]).toBe('/api/anlegg/1%2Fprognose%3Fx%3D1');
  const falskPrognose = stubFetch(200, {});
  await hentPrognose('1/x?y', { ar: 2025, uke: 7 });
  expect(falskPrognose.mock.calls[0]?.[0]).toBe('/api/anlegg/1%2Fx%3Fy/prognose?ar=2025&uke=7');
});
