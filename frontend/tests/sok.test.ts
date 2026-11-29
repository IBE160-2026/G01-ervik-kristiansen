/**
 * `sokAnlegg` (AD-3): adressen til søket og at svaret og signalet går gjennom `hentJson`.
 * `fetch` byttes ut med `vi.stubGlobal`, så testene sender aldri noe over nett.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiFeil } from '@/api/klient';
import { sokAnlegg } from '@/api/sok';
import { SOKEFELT_ID, sokeadresse } from '@/lib/adresser';

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function stubFetch(svar: Response) {
  const falskFetch = vi.fn<typeof fetch>().mockResolvedValue(svar);
  vi.stubGlobal('fetch', falskFetch);
  return falskFetch;
}

function jsonSvar(status: number, kropp: unknown): Response {
  return new Response(JSON.stringify(kropp), { status, headers: { 'content-type': 'application/json' } });
}

/** Adressen `fetch` ble kalt med første gang. */
function adresse(falskFetch: ReturnType<typeof stubFetch>): string {
  const forste = falskFetch.mock.calls[0]?.[0];
  if (typeof forste !== 'string') {
    throw new Error('fetch ble ikke kalt med en tekst');
  }
  return forste;
}

describe('sokAnlegg', () => {
  it.each([
    ['langholm', '/api/anlegg?q=langholm'],
    ['Ådnøy Sø', '/api/anlegg?q=%C3%85dn%C3%B8y%20S%C3%B8'],
    ['Æ og æ', '/api/anlegg?q=%C3%86%20og%20%C3%A6'],
    ['A & B', '/api/anlegg?q=A%20%26%20B'],
    ['a&q=b', '/api/anlegg?q=a%26q%3Db'],
    ['11116', '/api/anlegg?q=11116'],
  ])('kaller søket med «%s» som %s', async (q, forventet) => {
    const falskFetch = stubFetch(jsonSvar(200, []));
    await sokAnlegg(q);
    expect(adresse(falskFetch)).toBe(forventet);
    // Spørringen leses tilbake som den samme teksten, med `q` som eneste parameter.
    const parametere = new URL(forventet, 'http://marin').searchParams;
    expect([...parametere.keys()]).toEqual(['q']);
    expect(parametere.get('q')).toBe(q);
  });

  it('sender teksten uendret, også mellomrom foran og bak', async () => {
    const falskFetch = stubFetch(jsonSvar(200, []));
    await sokAnlegg(' lang ');
    expect(adresse(falskFetch)).toBe('/api/anlegg?q=%20lang%20');
  });

  it('gir treffene fra svaret og sender signalet videre', async () => {
    const treff = [{ lokalitetsnr: 11116, navn: 'Langholmen', kommune: 'Gildeskål', fylke: 'Nordland' }];
    const falskFetch = stubFetch(jsonSvar(200, treff));
    const signal = new AbortController().signal;
    await expect(sokAnlegg('langholm', signal)).resolves.toEqual(treff);
    expect(falskFetch).toHaveBeenCalledWith('/api/anlegg?q=langholm', { signal });
  });

  it('kaster ApiFeil ved 5xx', async () => {
    stubFetch(new Response(null, { status: 500 }));
    await expect(sokAnlegg('lang')).rejects.toBeInstanceOf(ApiFeil);
  });
});

describe('sokeadresse', () => {
  it.each([
    ['langholm', '/?sok=langholm'],
    ['Ådnøy Sø', '/?sok=%C3%85dn%C3%B8y%20S%C3%B8'],
    ['A & B', '/?sok=A%20%26%20B'],
  ])('gir forsiden med «%s» i sok: %s', (tekst, forventet) => {
    expect(sokeadresse(tekst)).toBe(forventet);
    expect(new URL(forventet, 'http://marin').searchParams.get('sok')).toBe(tekst);
  });

  it('søkefeltet har id-en i /#sok', () => {
    expect(SOKEFELT_ID).toBe('sok');
  });
});
