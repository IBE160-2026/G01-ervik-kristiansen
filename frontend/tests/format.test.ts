/**
 * `formatLus`, `formatEnDesimal` og `formatUke` mot de samme vektorene som kjernen (AD-6), i
 * `backend/tests/data/format.json`. `formatEnDesimal` skriver grensen, som `format_grense`.
 * `formatNavn` og `formatSted` har bare frontend, så de testes med egne eksempler.
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

// Importen går gjennom aliaset `@/` i vitest.config.ts.
import { formatEnDesimal, formatLus, formatNavn, formatSted, formatUke } from '@/lib/format';

type Vektorer = {
  lus: { verdi: number; tekst: string }[];
  grense: { verdi: number; tekst: string }[];
  uke: { ar: number; uke: number; tekst: string }[];
};

const vektorer = JSON.parse(
  readFileSync(new URL('../../backend/tests/data/format.json', import.meta.url), 'utf8'),
) as Vektorer;

describe('vektorene', () => {
  it('har lusetall, grenser og uker', () => {
    expect(vektorer.lus.length).toBeGreaterThan(0);
    expect(vektorer.grense.length).toBeGreaterThan(0);
    expect(vektorer.uke.length).toBeGreaterThan(0);
  });
});

describe('formatLus', () => {
  it.each(vektorer.lus)('skriver $verdi som «$tekst»', ({ verdi, tekst }) => {
    expect(formatLus(verdi)).toBe(tekst);
  });

  it('skriver aldri null med minustegn', () => {
    expect(formatLus(-0)).toBe('0,00');
    expect(formatLus(-0.001)).toBe('0,00');
  });
});

describe('formatEnDesimal', () => {
  it.each(vektorer.grense)('skriver grensen $verdi som «$tekst»', ({ verdi, tekst }) => {
    expect(formatEnDesimal(verdi)).toBe(tekst);
  });

  it.each([
    [0, '0,0'],
    [0.8, '0,8'],
    [2.5, '2,5'],
    [10, '10,0'],
  ])('skriver %d på aksen som «%s»', (verdi, tekst) => {
    expect(formatEnDesimal(verdi)).toBe(tekst);
  });
});

describe('formatUke', () => {
  it.each(vektorer.uke)('skriver år $ar uke $uke som «$tekst»', ({ ar, uke, tekst }) => {
    expect(formatUke({ ar, uke })).toBe(tekst);
  });
});

describe('formatNavn', () => {
  it('gir navnet', () => {
    expect(formatNavn({ navn: 'Kårvik' })).toBe('Kårvik');
  });

  it.each([null, ''])('gir «Uten navn» når navnet er %j', (navn) => {
    expect(formatNavn({ navn })).toBe('Uten navn');
  });
});

describe('formatSted', () => {
  it.each([
    ['kommune og fylke', 'Hitra', 'Trøndelag', 'Lokalitetsnr. 12345 · Hitra, Trøndelag'],
    ['bare kommune', 'Hitra', null, 'Lokalitetsnr. 12345 · Hitra'],
    ['bare fylke', null, 'Trøndelag', 'Lokalitetsnr. 12345 · Trøndelag'],
    ['verken kommune eller fylke', null, null, 'Lokalitetsnr. 12345'],
  ])('skriver nummeret og %s', (_navn, kommune, fylke, tekst) => {
    expect(formatSted({ lokalitetsnr: 12345, kommune, fylke })).toBe(tekst);
  });

  it('regner tom tekst som manglende', () => {
    expect(formatSted({ lokalitetsnr: 3877, kommune: '', fylke: '' })).toBe('Lokalitetsnr. 3877');
  });

  it('skriver bare stedet når nummeret mangler', () => {
    expect(formatSted({ lokalitetsnr: null, kommune: 'Hitra', fylke: 'Trøndelag' })).toBe('Hitra, Trøndelag');
  });

  it('er tom når alt mangler', () => {
    expect(formatSted({ lokalitetsnr: null, kommune: null, fylke: null })).toBe('');
  });
});
