/** Nummeret i adressen og utfallet av en feil på detaljsiden (`lib/detaljutfall.ts`). */
import { describe, expect, it } from 'vitest';

import { ApiFeil } from '@/api/klient';
import { detaljfeil, gyldigNr } from '@/lib/detaljutfall';

describe('gyldigNr', () => {
  it.each(['10560', '1', '0012'])('godtar «%s»', (nr) => {
    expect(gyldigNr(nr)).toBe(nr);
  });

  it.each([null, '', ' ', 'abc', '12a', '-1', '1.5', '1 2', ' 12', '12\n', '²', '１２'])('avviser %j', (nr) => {
    expect(gyldigNr(nr)).toBeNull();
  });
});

describe('detaljfeil', () => {
  const aktiv = new AbortController().signal;

  function avbrutt(): AbortSignal {
    const kontroller = new AbortController();
    kontroller.abort();
    return kontroller.signal;
  }

  it('404 er et ukjent anlegg', () => {
    expect(detaljfeil(new ApiFeil(404, 'Fant ikke anlegget.'), aktiv)).toBe('ukjent');
  });

  it.each([
    ['500', new ApiFeil(500, null)],
    ['503', new ApiFeil(503, null)],
    ['422', new ApiFeil(422, null)],
    ['nettverksfeil', new TypeError('fetch failed')],
    ['et svar som ikke er JSON', new SyntaxError('Unexpected token')],
  ])('%s er en feil', (_navn, feil) => {
    expect(detaljfeil(feil, aktiv)).toBe('feil');
  });

  it.each(['TimeoutError', 'AbortError'])('%s er en feil når signalet ikke er avbrutt', (navn) => {
    expect(detaljfeil(new DOMException('Tiden er ute', navn), aktiv)).toBe('feil');
  });

  it.each([
    ['404', new ApiFeil(404, null)],
    ['500', new ApiFeil(500, null)],
    ['nettverksfeil', new TypeError('fetch failed')],
    ['AbortError', new DOMException('Avbrutt', 'AbortError')],
  ])('%s er avbrutt når signalet er avbrutt', (_navn, feil) => {
    expect(detaljfeil(feil, avbrutt())).toBe('avbrutt');
  });
});
