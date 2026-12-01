/** Fargeforklaringen på forsiden, tegnet til HTML: rekkefølgen, fargene, tekstene og størrelsen. */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { Fargeforklaring } from '@/components/Fargeforklaring';
import { tekster } from '@/tekster';

const html = renderToStaticMarkup(<Fargeforklaring />);
const linjer = [...html.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map(([, linje]) => linje ?? '');

describe('fargeforklaringen', () => {
  it('har de fire statusene', () => {
    expect(linjer).toHaveLength(4);
  });

  it.each([
    [0, 'red', 'Rød'],
    [1, 'yellow', 'Gul'],
    [2, 'green', 'Grønn'],
    [3, 'grey', 'Grå'],
  ] as const)('linje %i er %s, med egen markør, eget symbol og egen tekst', (nr, farge, merkelapp) => {
    const linje = linjer[nr] ?? '';
    const tekst = tekster.fargeforklaring[farge];
    expect(tekst.merkelapp).toBe(merkelapp);
    expect(linje).toContain(`bg-status-${farge}-fill`);
    expect(linje).toContain(
      `<span aria-hidden="true" class="text-status-${farge}-symbol">${tekst.symbol}</span>${tekst.merkelapp}</span>`,
    );
    expect(linje).toContain(`>${tekst.linje}</span>`);
    for (const annen of ['red', 'yellow', 'green', 'grey'].filter((en) => en !== farge)) {
      expect(linje).not.toContain(`status-${annen}-`);
    }
  });

  it('har merkene i vanlig størrelse', () => {
    expect(html.match(/\btext-pill(?!-)/g)).toHaveLength(4);
    expect(html).not.toContain('text-pill-xs');
  });
});
