/**
 * Grafen (`TrendGraf`) tegnet til HTML: tekstene, tegnforklaringen, fargene og det skjermleseren
 * får. Plasseringen er i `graf.test.ts`. Skriftstørrelser, tekstzoom og at etikettene ikke dekker
 * hverandre, krever en nettleser og sjekkes for hånd.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { Detaljsvar, Farge } from '@/api/typer';
import { TrendGraf } from '@/components/TrendGraf';
import { lagGrafplan } from '@/lib/graf';

import {
  ARSSKIFTE,
  type Eksempel,
  GRENSEN_OPP_IGJEN,
  HOYE_TALL,
  INGEN_TELLING,
  T10_INGEN_NY,
  T10_UKA_FOR,
  T11,
  T5,
  T6,
  T7,
  T8,
  TELT_NULL,
  TRE_GRUPPER,
  TREND_OVER_FOR,
  VAARGRENSE_SIST,
} from './grafer';

function tegn({ graf, analyseuke }: Eksempel, farge: Farge = 'gra', symbol = '–'): string {
  const svar: Detaljsvar = {
    kilde: 'innebygd',
    anlegg: { lokalitetsnr: 12345, navn: 'Langholmen', kommune: 'Hitra', fylke: 'Trøndelag' },
    analyseuke,
    status: { farge, arsak: 'varsel', symbol, tekst: 'Statusteksten', uke_tekst: null, forklaring: 'Forklaringen.' },
    estimert_uke: null,
    tabell: [],
    graf,
    tekstoppsummering: 'Målte lusetall: 0,06 & 0,12.',
    usikkerhetstekst: 'Usikkerhetsteksten.',
  };
  return renderToStaticMarkup(<TrendGraf svar={svar} />);
}

/** Tekstene i HTML-en, i rekkefølge. */
function tekster(html: string): string[] {
  return [...html.matchAll(/>([^<>]+)</g)].map((treff) => treff[1] ?? '');
}

/** HTML-en til bildet (`role="img"`) og til tegnforklaringen, hver for seg. */
const bildet = (html: string) => /<div role="img".*(?=<ul)/.exec(html)?.[0] ?? '';
const tegnforklaring = (html: string) => /<ul.*<\/ul>/.exec(html)?.[0] ?? '';
const sirkler = (html: string) => bildet(html).match(/<circle[^>]*>/g) ?? [];
const stier = (html: string) => bildet(html).match(/<path[^>]*>/g) ?? [];

function antall(liste: readonly string[], del: string): number {
  return liste.filter((tekst) => tekst.includes(del)).length;
}

describe('det skjermleseren får', () => {
  const html = tegn(T5, 'gul', '!');

  it('er ett bilde med overskriften som navn og figurteksten som beskrivelse', () => {
    const [, navn, beskrivelse] = /role="img" aria-labelledby="([^"]+)" aria-describedby="([^"]+)"/.exec(html) ?? [];
    expect(html).toMatch(new RegExp(`<h2 id="${navn}"[^>]*>Lusetall og trend</h2>`));
    expect(html).toMatch(new RegExp(`<figcaption id="${beskrivelse}"[^>]*>Målte lusetall: 0,06 &amp; 0,12.</figcaption>`));
    expect(html.match(/role="img"/g)).toHaveLength(1);
  });

  it('har SVG-en, etikettene og tegnforklaringen skjult, men ikke figurteksten', () => {
    expect(bildet(html)).toMatch(/^<div role="img"[^>]*><div aria-hidden="true"/);
    expect(bildet(html)).toContain('<svg aria-hidden="true"');
    expect(tegnforklaring(html)).toMatch(/^<ul aria-hidden="true"/);
    expect(html).toMatch(/<figcaption id="[^"]*" class="[^"]*text-meta-mobile text-ink desktop:text-meta">/);
    expect(html).not.toMatch(/<figcaption[^>]*(hidden|sr-only)/);
  });

  it('har figurteksten etter tegnforklaringen, i samme figur', () => {
    expect(html).toMatch(/<figure>.*<\/ul><figcaption.*<\/figcaption><\/figure>$/);
  });

  it('har ingen interaktive elementer og ingen SVG-tekst', () => {
    expect(html).not.toMatch(/<(a|button|input|select|textarea|text|tspan|title)\b|tabindex/i);
  });
});

describe('tekstene', () => {
  it('T5: akse, uker, grense, prognose og kryssing, i chart-label', () => {
    const bilde = bildet(tegn(T5, 'gul', '!'));
    expect(tekster(bilde)).toEqual([
      'Prognose →',
      ...['0,8', '0,6', '0,4', '0,2', '0,0'],
      'Grense 0,5',
      ...['!', ' Følg med uke 38'],
      ...['30', '31', '32', '33', '34', '35', '36', '37', '38', '39', '40'],
      'Uke (2026)',
    ]);
    // Størrelsen settes én gang, på elementet rundt alle tekstene, og ingen av dem endrer den.
    expect(bilde).toMatch(/^<div role="img"[^>]*><div aria-hidden="true" class="[^"]*text-chart-label/);
    expect(bilde.match(/text-(chart-label|meta|body|section-heading)/g)).toEqual(['text-chart-label']);
    expect(bilde).toContain('<b class="text-ink">34</b>');
    expect(bilde.match(/max-desktop:invisible/g)).toHaveLength(5);
    // Etiketten slår aldri `visibility` på selv, så den skjules når grafen skjules (Story 2.9).
    const klassene = [...bilde.matchAll(/class="([^"]*)"/g)].flatMap((treff) => treff[1]?.split(/\s+/) ?? []);
    expect(klassene.filter((klasse) => klasse.split(':').at(-1) === 'visible')).toEqual([]);
  });

  it('plottet vokser med teksten', () => {
    expect(bildet(tegn(T5))).toContain('style="min-height:9lh"');
  });

  it('T8: to «ikke telt», i hver sin høyde på mobil', () => {
    const bilde = bildet(tegn(T8, 'gul', '!'));
    expect(tekster(bilde).filter((tekst) => tekst === 'ikke telt')).toHaveLength(2);
    expect(bilde.match(/-translate-y-full desktop:translate-none/g)).toHaveLength(1);
  });

  it('tre grupper gir tre «ikke telt», og ingen telling gir én', () => {
    expect(tekster(tegn(TRE_GRUPPER)).filter((tekst) => tekst === 'ikke telt')).toHaveLength(3);
    expect(tekster(tegn(INGEN_TELLING)).filter((tekst) => tekst === 'ikke telt')).toHaveLength(1);
  });

  it.each([
    ['T6', T6, ['Grense 0,5', 'Grense 0,2']],
    ['grensen opp igjen', GRENSEN_OPP_IGJEN, ['Grense 0,2', 'Grense 0,5']],
    ['T7', T7, []],
    ['ingen telling', INGEN_TELLING, ['Grense 0,5']],
  ])('%s: én etikett per grenseverdi', (_navn, eksempel, ventet) => {
    expect(tekster(bildet(tegn(eksempel))).filter((tekst) => tekst.startsWith('Grense'))).toEqual(ventet);
  });

  it('høye tall gir større steg, og årsskiftet gir begge årene', () => {
    expect(tekster(bildet(tegn(HOYE_TALL))).slice(1, 7)).toEqual(['10,0', '8,0', '6,0', '4,0', '2,0', '0,0']);
    expect(tekster(bildet(tegn(ARSSKIFTE)))).toContain('Uke (2025–2026)');
  });

  it.each([
    ['T5', T5, true],
    ['T11', T11, false],
    ['T7', T7, false],
    ['ingen telling', INGEN_TELLING, false],
  ])('%s: «Prognose →» vises bare med trend, men den prikkede linja alltid', (_navn, eksempel, med) => {
    const html = tegn(eksempel);
    expect(tekster(html).includes('Prognose →')).toBe(med);
    expect(antall(stier(html), 'stroke-dasharray="2 3"')).toBe(1);
  });
});

/** Stilen på det nærmeste elementet med `style` foran teksten, uten det som er likt for alle. */
function stil(html: string, tekst: string): string {
  const foran = html.slice(0, html.indexOf(`>${tekst}<`));
  return /style="([^"]*)"[^"]*$/.exec(foran)?.[1] ?? '';
}

describe('plasseringen', () => {
  it.each([
    ['T5', T5],
    ['T8', T8],
  ])('%s: punktene og markøren står der planen sier', (_navn, eksempel) => {
    const plan = lagGrafplan(eksempel.graf, eksempel.analyseuke);
    const alle = sirkler(tegn(eksempel, 'gul', '!'));
    const sted = (sirkel: string) => [/cx="([^"]*)%"/.exec(sirkel)?.[1], /cy="([^"]*)%"/.exec(sirkel)?.[1]].map(Number);
    const steder = (del: string) => alle.filter((sirkel) => sirkel.includes(del)).map(sted);
    expect(steder('fill-accent')).toEqual(plan.malte.map(({ x, y }) => [x, y]));
    expect(steder('stroke-border-strong')).toEqual(plan.ikkeTelte.map((x) => [x, 100]));
    expect(steder('fill-status-yellow-border')).toEqual([[plan.kryssing?.x, plan.kryssing?.y]]);
    expect(plan.kryssing).not.toBeNull();
  });

  const sti = (steder: readonly { x: number; y: number }[]) =>
    ` d="${steder.map(({ x, y }, nr) => `${nr === 0 ? 'M' : 'L'}${x} ${y}`).join('')}"`;

  it.each([
    ['T6', T6],
    ['T10 uke 41', T10_UKA_FOR],
    ['trenden over grensen før', TREND_OVER_FOR],
    ['grensen opp igjen', GRENSEN_OPP_IGJEN],
  ])('%s: linjene er de i planen, hver i sin farge', (_navn, eksempel) => {
    const plan = lagGrafplan(eksempel.graf, eksempel.analyseuke);
    const alle = stier(tegn(eksempel, 'rod', '✕'));
    const med = (del: string) => alle.filter((linje) => linje.includes(del)).map((linje) => / d="[^"]*"/.exec(linje)?.[0]);
    expect(med('class="stroke-ink"')).toEqual([sti(plan.grense)]);
    expect(med('stroke-opacity')).toEqual([sti(plan.trend?.historie ?? [])]);
    expect(med('stroke-dasharray="6 5"')).toEqual([sti(plan.trend?.prognose ?? [])]);
    expect(med('stroke-width="1.25"')).toEqual(plan.maltelinjer.map(sti));
    expect(med('stroke-dasharray="2 3"')).toEqual([sti([0, 100].map((y) => ({ x: plan.analysex, y })))]);
    expect(med('class="stroke-border"')).toEqual(
      plan.skala.verdier.map((verdi) =>
        sti([0, 100].map((x) => ({ x, y: (1 - verdi / plan.skala.topp) * 100 }))),
      ),
    );
  });

  it('linjene og punktene har samme koordinater: den indre SVG-en strekkes til plottet', () => {
    expect(bildet(tegn(T5))).toMatch(
      /<svg aria-hidden="true" class="absolute size-full overflow-visible"><svg viewBox="0 0 100 100" preserveAspectRatio="none"/,
    );
  });

  it('ukenumrene har én kolonne per uke', () => {
    expect(bildet(tegn(T5))).toContain('grid-template-columns:repeat(11, minmax(0, 1fr))');
    expect(bildet(tegn(T10_UKA_FOR))).toContain('grid-template-columns:repeat(12, minmax(0, 1fr))');
  });

  it('«Prognose →» begynner ved analyseuka', () => {
    const { analysex } = lagGrafplan(T5.graf, T5.analyseuke);
    expect(stil(tegn(T5), 'Prognose →')).toBe(`padding-left:${analysex}%`);
  });

  it.each([
    ['T8', T8, ['justify-center text-center ', 'justify-center text-center -translate']],
    ['T10 uke 41', T10_UKA_FOR, ['justify-center', 'justify-center text-center -translate', 'justify-end text-right ']],
    ['T10 uke 42', T10_INGEN_NY, ['justify-start text-left ', 'justify-center', 'justify-center']],
  ])('%s: «ikke telt» står i feltene i planen', (_navn, eksempel, ventet) => {
    const plan = lagGrafplan(eksempel.graf, eksempel.analyseuke);
    const felt = [...tegn(eksempel, 'gul', '!').matchAll(/<div class="absolute flex pb-pill-x ([^"]*)" style="([^"]*)">/g)];
    expect(felt.map(([, , stilen]) => stilen)).toEqual(
      plan.ikkeTeltGrupper.map(({ fra }) => `left:${fra}%;width:${3 * plan.ukebredde}%;bottom:0`),
    );
    expect(felt).toHaveLength(ventet.length);
    felt.forEach(([, klasser], nr) => expect(klasser?.startsWith(ventet[nr] ?? '?')).toBe(true));
  });

  it('T5: markørlinja går loddrett fra markøren til x-aksen', () => {
    const { kryssing } = lagGrafplan(T5.graf, T5.analyseuke);
    const linje = stier(tegn(T5, 'gul', '!')).find((sti) => sti.includes('stroke-status-yellow-border'));
    expect(linje).toContain(` d="M${kryssing?.x} ${kryssing?.y}L${kryssing?.x} 100"`);
  });

  it('grenseetiketten står over linja, ved høyre eller venstre kant', () => {
    expect(stil(tegn(TELT_NULL), 'Grense 0,5')).toMatch(/^right:0%;bottom:83\.3+\d*%$/);
    expect(stil(tegn(T8), 'Grense 0,5')).toMatch(/^left:0%;bottom:83\.3+\d*%$/);
  });

  it('grenseetiketten står under linja når markøren står i veien over den', () => {
    expect(stil(tegn(VAARGRENSE_SIST, 'gul', '!'), 'Grense 0,2')).toMatch(/^right:0%;top:66\.6+\d*%$/);
  });

  it('kryssingsetiketten står nederst, men over markøren når den er lav på aksen', () => {
    const felt = (eksempel: Eksempel) =>
      /<div class="absolute pl-table-cell-x-mobile" style="([^"]*)"/.exec(tegn(eksempel, 'rod', '✕'))?.[1];
    expect(felt(T6)).toMatch(/^left:40\.9\d*%;right:0;bottom:0$/);
    const punkter = T6.graf.punkter.map((gammelt, nr) => (nr === 0 ? { ...gammelt, malt: 4.1 } : gammelt));
    // Markøren er på 0,22 av 5,0.
    expect(felt({ ...T6, graf: { ...T6.graf, punkter } })).toMatch(/;bottom:4\.(3999|4)\d*%$/);
  });

  it('kryssingsetiketten holdes inne i feltet etter analyseuka', () => {
    const inni = (eksempel: Eksempel) =>
      /<span class="relative [^"]*" style="([^"]*)"/.exec(tegn(eksempel, 'rod', '✕'))?.[1];
    expect(inni(T6)).toBe('left:20%;transform:translateX(-20%)');
    expect(inni(VAARGRENSE_SIST)).toBe('left:100%;transform:translateX(-100%)');
  });
});

describe('tegnforklaringen', () => {
  it.each([
    ['T5', T5, ['Målt lusetall', 'Trend (stiplet = prognose)', 'Grense per uke']],
    ['T11', T11, ['Målt lusetall', 'Grense per uke']],
    ['T10 uke 42', T10_INGEN_NY, ['Målt lusetall', 'Grense per uke']],
    ['ingen telling', INGEN_TELLING, ['Målt lusetall', 'Grense per uke']],
    ['T7', T7, ['Målt lusetall', 'Grensen er ukjent']],
  ])('%s', (_navn, eksempel, ventet) => {
    expect(tekster(tegnforklaring(tegn(eksempel)))).toEqual(ventet);
  });

  it('har samme farge og strek som det den forklarer', () => {
    const [malt, trend, grense] = tegnforklaring(tegn(T5)).match(/<li.*?<\/li>/g) ?? [];
    expect(malt).toMatch(/<circle[^>]*class="fill-accent"/);
    expect(malt).not.toContain('<path');
    expect(trend).toMatch(/<path[^>]*class="stroke-accent" stroke-width="2" stroke-dasharray="6 5"/);
    expect(grense).toMatch(/<path[^>]*class="stroke-ink" stroke-width="2"/);
    expect(grense).not.toContain('stroke-dasharray');
    // «Grensen er ukjent» har ingen strek.
    expect(tegnforklaring(tegn(T7))).not.toContain('<path');
  });
});

describe('tegningen', () => {
  it.each([
    ['T5', T5, 5, 0],
    ['T8', T8, 3, 2],
    ['T11', T11, 2, 3],
    ['T7', T7, 5, 0],
    ['telt null', TELT_NULL, 5, 0],
    ['ingen telling', INGEN_TELLING, 0, 6],
    ['T10 uke 41', T10_UKA_FOR, 3, 3],
    ['T10 uke 42', T10_INGEN_NY, 2, 4],
  ])('%s: har riktig antall fylte og hule punkter', (_navn, eksempel, malte, hule) => {
    const alle = sirkler(tegn(eksempel));
    expect(antall(alle, 'fill-accent stroke-surface')).toBe(malte);
    const funnet = alle.filter((sirkel) => sirkel.includes('stroke-border-strong'));
    expect(funnet).toHaveLength(hule);
    for (const sirkel of funnet) {
      expect(sirkel).toContain('cy="100%"');
      expect(sirkel).toContain('fill-surface');
      expect(sirkel).toContain('stroke-dasharray');
    }
  });

  it('T5: rutenett, grense på 2px, hel trend og stiplet prognose', () => {
    const alle = stier(tegn(T5, 'gul', '!'));
    expect(antall(alle, 'class="stroke-border"')).toBe(5);
    expect(alle.filter((sti) => sti.includes('stroke-ink') && sti.includes('stroke-width="2"'))).toHaveLength(1);
    const trend = alle.filter((sti) => sti.includes('stroke-opacity'));
    expect(trend).toHaveLength(1);
    expect(trend[0]).toContain('stroke-accent');
    expect(trend[0]).not.toContain('stroke-dasharray');
    const prognose = alle.filter((sti) => sti.includes('stroke-dasharray="6 5"'));
    expect(prognose).toHaveLength(1);
    expect(prognose[0]).toContain('stroke-accent');
    expect(antall(alle, 'stroke-width="1.25"')).toBe(4);
    expect(antall(alle, 'vector-effect="non-scaling-stroke"')).toBe(alle.length);
    expect(antall(alle, 'fill="none"')).toBe(alle.length);
  });

  it('T5: prognosen begynner der trenden slutter, i analyseuka', () => {
    const d = (del: string) => stier(tegn(T5)).find((sti) => sti.includes(del))?.match(/ d="M([^"]*)"/)?.[1]?.split('L');
    expect(d('stroke-opacity')).toHaveLength(5);
    expect(d('"6 5"')).toHaveLength(7);
    expect(d('"6 5"')?.[0]).toBe(d('stroke-opacity')?.at(-1));
  });

  it('T7 og T11: uten trend, og T7 uten grense', () => {
    for (const eksempel of [T7, T11]) {
      expect(antall(stier(tegn(eksempel)), 'stroke-opacity')).toBe(0);
      expect(antall(stier(tegn(eksempel)), 'stroke-dasharray="6 5"')).toBe(0);
    }
    expect(antall(stier(tegn(T7)), 'stroke-ink')).toBe(0);
    expect(antall(stier(tegn(T11)), 'stroke-ink')).toBe(1);
  });

  it.each([
    ['rod', '✕', 'red', T6, 'Varsel uke 16'],
    ['gul', '!', 'yellow', T5, 'Følg med uke 38'],
  ] as const)('kryssing, %s: kantfarge på linja og punktet, symbolfarge på symbolet', (farge, symbol, navn, eksempel, tekst) => {
    const html = tegn(eksempel, farge, symbol);
    expect(antall(sirkler(html), `fill-status-${navn}-border`)).toBe(1);
    expect(antall(stier(html), `stroke-status-${navn}-border`)).toBe(1);
    expect(html).toContain(`<b class="text-status-${navn}-symbol">${symbol}</b> ${tekst}</span>`);
    expect(html).toMatch(/<span class="relative [^"]*rounded-sm bg-surface [^"]*font-\[600\] text-ink"/);
    expect(html).not.toMatch(/status-\w+-fill/);
  });

  it('kryssingsteksten står uendret når den ikke begynner med symbolet', () => {
    const html = tegn(T6, 'rod', '?');
    expect(html).toContain('>✕ Varsel uke 16</span>');
    expect(html).not.toContain('-symbol');
  });

  it('T11: ingen markør', () => {
    expect(tegn(T11, 'rod', '✕')).not.toContain('status-');
  });
});
