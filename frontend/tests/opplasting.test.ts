/**
 * Opplastingen, `POST /api/opplasting?filnavn=` (AD-4), og valgene `hentJson` har fått for den.
 * `fetch` byttes ut med `vi.stubGlobal`, så testene sender aldri noe over nett. At GET er
 * uendret, er i `klient.test.ts`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { hentJson, TIDSGRENSE_MS } from '@/api/klient';
import { lastOpp, OPPLASTING_TIDSGRENSE_MS } from '@/api/opplasting';

import { svarMed, TESTVIK } from './opplastingsdata';

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'test');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function jsonSvar(kropp: unknown): Response {
  return new Response(JSON.stringify(kropp), { status: 200, headers: { 'content-type': 'application/json' } });
}

/** En `fetch` som aldri svarer, men avvises når kallet avbrytes. */
function fetchSomHenger() {
  const falskFetch = vi.fn<typeof fetch>(
    (_sti, init) =>
      new Promise((_ferdig, feilet) => {
        init?.signal?.addEventListener('abort', () => feilet(init.signal?.reason));
      }),
  );
  vi.stubGlobal('fetch', falskFetch);
  return falskFetch;
}

describe('lastOpp', () => {
  it('sender fila som rå bytes med filnavnet i adressen og gir svaret', async () => {
    const falskFetch = vi.fn<typeof fetch>().mockResolvedValue(jsonSvar(svarMed(TESTVIK)));
    vi.stubGlobal('fetch', falskFetch);
    const fil = new File(['innhold'], 'Lus på Hitra & co.xlsx');
    await expect(lastOpp(fil)).resolves.toEqual(svarMed(TESTVIK));
    expect(falskFetch).toHaveBeenCalledWith('/api/opplasting?filnavn=Lus%20p%C3%A5%20Hitra%20%26%20co.xlsx', {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: fil,
      signal: expect.any(AbortSignal),
    });
  });

  it('avbrytes når signalet avbrytes', async () => {
    const falskFetch = fetchSomHenger();
    const kontroller = new AbortController();
    const kall = lastOpp(new File(['x'], 'a.xlsx'), kontroller.signal);
    kontroller.abort();
    await expect(kall).rejects.toMatchObject({ name: 'AbortError' });
    expect(falskFetch.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    expect(kontroller.signal.aborted).toBe(true);
  });

  it('gir et avvist løfte, ikke en kastet feil, når filnavnet ikke kan kodes', async () => {
    fetchSomHenger();
    // En ensom surrogat får `encodeURIComponent` til å kaste `URIError`.
    const kall = lastOpp({ name: '\uD800.xlsx' } as File);
    await expect(kall).rejects.toBeInstanceOf(URIError);
  });

  it('har en tidsgrense på 60 sekunder, ikke 20', async () => {
    vi.useFakeTimers();
    const falskFetch = fetchSomHenger();
    const kall = lastOpp(new File(['x'], 'a.xlsx'));
    const avvist = expect(kall).rejects.toMatchObject({ name: 'TimeoutError' });
    await vi.advanceTimersByTimeAsync(TIDSGRENSE_MS);
    expect(falskFetch.mock.calls[0]?.[1]?.signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(OPPLASTING_TIDSGRENSE_MS - TIDSGRENSE_MS);
    expect(falskFetch.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    await avvist;
  });
});

describe('hentJson med valg', () => {
  it('sender metode, hoder og kropp videre til fetch', async () => {
    const falskFetch = vi.fn<typeof fetch>().mockResolvedValue(jsonSvar({}));
    vi.stubGlobal('fetch', falskFetch);
    await hentJson('/api/x', undefined, { method: 'POST', headers: { a: 'b' }, body: 'kropp' });
    expect(falskFetch).toHaveBeenCalledWith('/api/x', {
      method: 'POST',
      headers: { a: 'b' },
      body: 'kropp',
      signal: expect.any(AbortSignal),
    });
  });

  it('sender ikke tidsgrensen videre til fetch', async () => {
    const falskFetch = vi.fn<typeof fetch>().mockResolvedValue(jsonSvar({}));
    vi.stubGlobal('fetch', falskFetch);
    await hentJson('/api/x', undefined, { tidsgrense: 5 });
    expect(falskFetch).toHaveBeenCalledWith('/api/x', { signal: expect.any(AbortSignal) });
  });
});
