/**
 * `formatLus` og `formatUke` mot de samme vektorene som kjernen (AD-6), i
 * `backend/tests/data/format.json`. Nøkkelen `grense` har ingen motpart i frontend.
 * `formatTreffMeta` har bare frontend, så den testes med egne eksempler.
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

// Importen går gjennom aliaset `@/` i vitest.config.ts.
import { formatLus, formatTreffMeta, formatUke } from '@/lib/format';

type Vektorer = {
  lus: { verdi: number; tekst: string }[];
  uke: { ar: number; uke: number; tekst: string }[];
};

const vektorer = JSON.parse(
  readFileSync(new URL('../../backend/tests/data/format.json', import.meta.url), 'utf8'),
) as Vektorer;

describe('vektorene', () => {
  it('har lusetall og uker', () => {
    expect(vektorer.lus.length).toBeGreaterThan(0);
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

describe('formatUke', () => {
  it.each(vektorer.uke)('skriver år $ar uke $uke som «$tekst»', ({ ar, uke, tekst }) => {
    expect(formatUke({ ar, uke })).toBe(tekst);
  });
});

describe('formatTreffMeta', () => {
  it.each([
    ['kommune og fylke', 'Hitra', 'Trøndelag', 'Lokalitetsnr. 12345 · Hitra, Trøndelag'],
    ['bare kommune', 'Hitra', null, 'Lokalitetsnr. 12345 · Hitra'],
    ['bare fylke', null, 'Trøndelag', 'Lokalitetsnr. 12345 · Trøndelag'],
    ['verken kommune eller fylke', null, null, 'Lokalitetsnr. 12345'],
  ])('skriver nummeret og %s', (_navn, kommune, fylke, tekst) => {
    expect(formatTreffMeta({ lokalitetsnr: 12345, kommune, fylke })).toBe(tekst);
  });

  it('regner tom tekst som manglende', () => {
    expect(formatTreffMeta({ lokalitetsnr: 3877, kommune: '', fylke: '' })).toBe('Lokalitetsnr. 3877');
  });
});
