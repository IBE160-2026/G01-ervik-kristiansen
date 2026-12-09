/**
 * Det detaljsiden viser av et `Detaljsvar`: «Sist viste anlegg», statusboksen,
 * analyseukevelgeren, ukestabellen, usikkerhetsteksten og reserven, hver for seg og samlet, tegnet
 * til HTML med `renderToStaticMarkup`. Fokus, rulleposisjonen og at fanetittelen følger med ved
 * navigasjon, krever en nettleser og sjekkes for hånd. Hentingen er i `hentdetaljer.test.ts`.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import type { Arsak, Detaljsvar, Farge, Status, Tabellrad, Uke } from '@/api/typer';
import { Analyseukevelger, finnUke, ukeverdi } from '@/components/Analyseukevelger';
import { DetaljerReserve, Detaljvisning } from '@/components/Detaljer';
import { Statusboks } from '@/components/Statusboks';
import { Ukestabell } from '@/components/Ukestabell';
import { Usikkerhetstekst } from '@/components/Usikkerhetstekst';
import { type Detaljtilstand, START } from '@/lib/detaljutfall';

import { T5 } from './grafer';

const LANGHOLMEN = { lokalitetsnr: 12345, navn: 'Langholmen', kommune: 'Hitra', fylke: 'Trøndelag' };

function lagStatus(
  farge: Farge,
  arsak: Arsak,
  symbol: string,
  tekst: string,
  uke_tekst: string | null = null,
): Status {
  return { farge, arsak, symbol, tekst, uke_tekst, forklaring: 'Forklaringen fra API-et.' };
}

function lagSvar(status: Status, resten: Partial<Detaljsvar> = {}): Detaljsvar {
  return {
    kilde: 'innebygd',
    anlegg: LANGHOLMEN,
    analyseuke: { ar: 2026, uke: 34 },
    status,
    estimert_uke: null,
    tabell: [],
    graf: T5.graf,
    tekstoppsummering: 'Tekstoppsummeringen.',
    usikkerhetstekst: 'Usikkerhetsteksten.',
    ...resten,
  };
}

/** Teksten i HTML-en, med ett mellomrom mellom elementene. */
function synlig(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Teksten i live-elementet. Feiler når det ikke er nøyaktig ett. */
function live(html: string): string {
  const treff = [...html.matchAll(/<(\w+)[^>]*\saria-live="polite"[^>]*>(.*?)<\/\1>/g)];
  expect(treff).toHaveLength(1);
  return treff[0]?.[2] ?? '';
}

/** Klassene på det første elementet med navnet `element`. */
function klasser(html: string, element: string): string[] {
  return new RegExp(`<${element}[^>]*class="([^"]*)"`).exec(html)?.[1]?.split(' ') ?? [];
}

const FOLG_MED = lagStatus('gul', 'folg_med', '!', 'Følg med: grensen kan nås om 4 uker', '(uke 38)');
const VARSEL = lagStatus('rod', 'varsel', '✕', 'Varsel: grensen nås om 2 uker', '(uke 16)');
const BRUDD = lagStatus('rod', 'brudd_na', '✕', 'Brudd nå');
const GRONN = lagStatus('gronn', 'ingen_kryssing', '✓', 'Ingen kryssing ventet innen 6 uker');
const LITE_DATA = lagStatus('gra', 'for_lite_data', '–', 'For lite data');
const INGEN_NY = lagStatus('gra', 'ingen_ny_telling', '–', 'Ingen ny telling siden uke 40');
const UKJENT = lagStatus('gra', 'ukjent_omrade', '?', 'Ukjent område: grensen kan ikke bestemmes');

describe('statusboksen', () => {
  it.each([
    ['T5', FOLG_MED, '! Følg med: grensen kan nås om 4 uker (uke 38)', 'yellow'],
    ['T6', VARSEL, '✕ Varsel: grensen nås om 2 uker (uke 16)', 'red'],
    ['T11', BRUDD, '✕ Brudd nå', 'red'],
    ['grønn', GRONN, '✓ Ingen kryssing ventet innen 6 uker', 'green'],
    ['for lite data', LITE_DATA, '– For lite data', 'grey'],
    ['ingen ny telling', INGEN_NY, '– Ingen ny telling siden uke 40', 'grey'],
    ['ukjent område', UKJENT, '? Ukjent område: grensen kan ikke bestemmes', 'grey'],
  ])('%s: viser innholdet i rekkefølge, uendret og i riktig farge', (_navn, status, statustekst, farge) => {
    const html = renderToStaticMarkup(<Statusboks svar={lagSvar(status)} />);
    expect(synlig(html)).toBe(
      'Status Langholmen Lokalitetsnr. 12345 · Hitra, Trøndelag Prognose regnet fra uke 34, 2026 ' +
        `${statustekst} Forklaringen fra API-et.`,
    );
    const boks = klasser(html, 'section');
    expect(boks).toContain('border-2');
    expect(boks).toContain(`border-status-${farge}-border`);
    expect(boks).toContain(`bg-status-${farge}-fill`);
    expect(boks).toContain(`text-status-${farge}-on-fill`);
    expect(boks.includes('border-dashed')).toBe(farge === 'grey');
    const sirkel = klasser(html, 'span');
    expect(sirkel).toContain(`text-status-${farge}-symbol`);
    expect(sirkel).toContain('bg-surface');
    expect(sirkel.includes('border-2')).toBe(farge === 'yellow' || farge === 'grey');
    expect(sirkel.includes('border-dashed')).toBe(farge === 'grey');
  });

  it('bare statusteksten er live, og uten mellomrom til slutt når uka mangler', () => {
    expect(live(renderToStaticMarkup(<Statusboks svar={lagSvar(VARSEL)} />))).toBe(
      'Varsel: grensen nås om 2 uker (uke 16)',
    );
    expect(live(renderToStaticMarkup(<Statusboks svar={lagSvar(BRUDD)} />))).toBe('Brudd nå');
    for (const svar of [null, lagSvar(VARSEL)]) {
      const html = renderToStaticMarkup(<Statusboks svar={svar} />);
      expect(html.match(/aria-live|role="(status|alert|log)"|<output/g)).toEqual(['aria-live']);
    }
  });

  it('symbolet er skjult for skjermleser', () => {
    const html = renderToStaticMarkup(<Statusboks svar={lagSvar(VARSEL)} />);
    expect(html).toMatch(/<span aria-hidden="true"[^>]*>✕<\/span>/);
  });

  it('er en region med navnet «Status»', () => {
    const html = renderToStaticMarkup(<Statusboks svar={lagSvar(VARSEL)} />);
    const id = /<section aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(`<h2 id="${id}" class="sr-only">Status</h2>`);
  });

  it('har ingen interaktive elementer', () => {
    const html = renderToStaticMarkup(<Statusboks svar={lagSvar(VARSEL)} />);
    expect(html).not.toMatch(/<(a|button|input|select|textarea)\b|tabindex/i);
  });

  it('viser det som finnes av navn og sted', () => {
    const uten = { lokalitetsnr: 3877, navn: null, kommune: null, fylke: null };
    expect(synlig(renderToStaticMarkup(<Statusboks svar={lagSvar(UKJENT, { anlegg: uten })} />))).toBe(
      'Status Uten navn Lokalitetsnr. 3877 Prognose regnet fra uke 34, 2026 ' +
        '? Ukjent område: grensen kan ikke bestemmes Forklaringen fra API-et.',
    );
    const bareNavn = { ...uten, lokalitetsnr: null, navn: 'egne_tall.csv' };
    expect(synlig(renderToStaticMarkup(<Statusboks svar={lagSvar(GRONN, { anlegg: bareNavn })} />))).toContain(
      'Status egne_tall.csv Prognose regnet fra',
    );
  });

  it('har lastetilstanden uten statusfarge, stipling og symbol, med live-elementet tomt', () => {
    const html = renderToStaticMarkup(<Statusboks svar={null} />);
    expect(synlig(html)).toBe('Status Regner ut prognose …');
    expect(live(html)).toBe('');
    const boks = klasser(html, 'section');
    expect(boks).toContain('border');
    expect(boks).toContain('border-border');
    expect(boks).toContain('bg-surface');
    expect(html).not.toMatch(/dashed|bg-status|border-status|text-status-(red|yellow|green|grey)|aria-hidden|animate/);
  });
});

describe('ukestabellen', () => {
  const rader: Tabellrad[] = [
    { uke: { ar: 2025, uke: 52 }, verdi: 0.2, siste_telling: false },
    { uke: { ar: 2026, uke: 1 }, verdi: null, siste_telling: false },
    { uke: { ar: 2026, uke: 2 }, verdi: 0, siste_telling: false },
    { uke: { ar: 2026, uke: 3 }, verdi: 0.36, siste_telling: true },
    { uke: { ar: 2026, uke: 4 }, verdi: null, siste_telling: false },
  ];

  /** Cellene per rad, også overskriftsraden. */
  function celler(html: string): string[][] {
    return [...html.matchAll(/<tr[^>]*>(.*?)<\/tr>/g)].map(([, rad]) =>
      [...(rad ?? '').matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map(([, celle]) => synlig(celle ?? '')),
    );
  }

  it('viser ukene i rekkefølgen fra API-et, med tall, «Ikke telt» og «Siste telling»', () => {
    expect(celler(renderToStaticMarkup(<Ukestabell rader={rader} arsak="varsel" />))).toEqual([
      ['Uke', 'Voksne hunnlus', 'Merknad'],
      ['uke 52, 2025', '0,20', ''],
      ['uke 1, 2026', '–', '– Ikke telt'],
      ['uke 2, 2026', '0,00', ''],
      ['uke 3, 2026', '0,36', 'Siste telling'],
      ['uke 4, 2026', '–', '– Ikke telt'],
    ]);
  });

  it.each<[Arsak, string]>([
    ['varsel', 'De siste 5 ukene'],
    ['brudd_na', 'De siste 5 ukene'],
    ['folg_med', 'De siste 5 ukene'],
    ['ingen_kryssing', 'De siste 5 ukene'],
    ['for_lite_data', 'De siste 5 ukene'],
    ['ukjent_omrade', 'De siste 5 ukene'],
    ['ingen_ny_telling', 'De 5 ukene før analyseuka'],
  ])('ved %s er overskriften «%s», og den navngir tabellen', (arsak, overskrift) => {
    const html = renderToStaticMarkup(<Ukestabell rader={rader} arsak={arsak} />);
    const treff = /<h2 id="([^"]+)"[^>]*>(.*?)<\/h2>/.exec(html);
    expect(treff?.[2]).toBe(overskrift);
    expect(html).toContain(`<table aria-labelledby="${treff?.[1]}"`);
  });

  it('har kolonne- og radoverskrifter og høyrejusterte tall med tabulære sifre', () => {
    const html = renderToStaticMarkup(<Ukestabell rader={rader} arsak="varsel" />);
    expect(html.match(/<th scope="col"/g)).toHaveLength(3);
    expect(html.match(/<th scope="row"/g)).toHaveLength(5);
    const tall = [...html.matchAll(/<td class="([^"]*)">(?:\d,\d\d|–)<\/td>/g)].map(([, klasse]) => klasse?.split(' '));
    expect(tall).toHaveLength(5);
    for (const klasse of tall) {
      expect(klasse).toContain('text-right');
      expect(klasse).toContain('tabular-nums');
    }
  });

  it('merket «– Ikke telt» er grått og lite, og symbolet er skjult for skjermleser', () => {
    const html = renderToStaticMarkup(<Ukestabell rader={rader} arsak="varsel" />);
    expect(html).toMatch(/<span aria-hidden="true" class="text-status-grey-symbol">–<\/span>Ikke telt/);
    expect(html).toContain('text-pill-xs');
    expect(html).not.toMatch(/status-(red|yellow|green)/);
  });
});

describe('usikkerhetsteksten', () => {
  it('viser teksten fra API-et uendret, med en strek over', () => {
    const html = renderToStaticMarkup(<Usikkerhetstekst tekst="Prognosen er ikke en garanti. 16 % av bruddene." />);
    expect(synlig(html)).toBe('Prognosen er ikke en garanti. 16 % av bruddene.');
    expect(klasser(html, 'p')).toContain('border-t');
  });
});

/** Ukene fra API-et i testene: nyeste først, og standarduka i midten. */
const UKER: Uke[] = [
  { ar: 2026, uke: 43 },
  { ar: 2026, uke: 42 },
  { ar: 2026, uke: 41 },
];

/**
 * Tilstanden på siden. Uten `valgt` er det ingen velger, slik det er før anlegget er hentet. Uten
 * `laster` laster siden bare når det verken er svar eller feil.
 */
function lagTilstand(endring: Partial<Detaljtilstand>): Detaljtilstand {
  const { svar = null, feilet = false } = endring;
  return { ...START, uker: UKER, laster: svar === null && !feilet, ...endring };
}

/** Hele siden for tilstanden. Med `husket` er siden åpnet med `husket=1`. */
function tegnSiden(endring: Partial<Detaljtilstand>, husket = false): string {
  return renderToStaticMarkup(
    <Detaljvisning
      tilstand={lagTilstand(endring)}
      husket={husket}
      velg={vi.fn()}
      provIgjen={vi.fn()}
      tittel={{ current: null }}
    />,
  );
}

describe('hele siden', () => {
  const rader: Tabellrad[] = [{ uke: { ar: 2026, uke: 33 }, verdi: 0.1, siste_telling: true }];

  function tegn(egenskaper: { anlegg?: Detaljsvar['anlegg'] | null; svar?: Detaljsvar; feilet?: boolean }): string {
    const { anlegg = null, svar = null, feilet = false } = egenskaper;
    return tegnSiden({ anlegg, svar, feilet });
  }

  it('viser tittelen «Anlegg» og lastetilstanden før anlegget er hentet, uten egen fanetittel', () => {
    const html = tegn({});
    expect(synlig(html)).toBe('Anlegg Status Regner ut prognose …');
    expect(html).not.toContain('<title>');
  });

  it('viser navnet, stedslinja og fanetittelen mens prognosen hentes', () => {
    const html = tegn({ anlegg: LANGHOLMEN });
    expect(html).toMatch(/<h1[^>]*>Langholmen<\/h1>/);
    expect(html).toContain('<title>Langholmen – Marin</title>');
    expect(synlig(html)).toBe(
      'Langholmen – Marin Langholmen Lokalitetsnr. 12345 · Hitra, Trøndelag Status Regner ut prognose …',
    );
    expect(html).not.toContain('<table');
  });

  it('viser tittelen, boksen, tabellen og usikkerhetsteksten i rekkefølge', () => {
    const html = tegn({ anlegg: LANGHOLMEN, svar: lagSvar(VARSEL, { tabell: rader }) });
    const plass = ['<h1', '<section', '<table', 'Usikkerhetsteksten.'].map((del) => html.indexOf(del));
    expect(plass).not.toContain(-1);
    expect(plass).toEqual([...plass].sort((a, b) => a - b));
    expect(html).toContain('De siste 5 ukene');
    expect(html).not.toContain('<button');
  });

  it('bruker årsaken fra svaret i overskriften over tabellen', () => {
    expect(tegn({ anlegg: LANGHOLMEN, svar: lagSvar(INGEN_NY, { tabell: rader }) })).toContain(
      'De 5 ukene før analyseuka',
    );
  });

  it.each([
    ['uten anlegget', null, 'Anlegg'],
    ['med anlegget', LANGHOLMEN, 'Langholmen'],
  ])('ved feil %s vises meldingen og «Prøv igjen», uten boks og tabell', (_navn, anlegg, tittel) => {
    const html = tegn({ anlegg, feilet: true });
    expect(html).toMatch(new RegExp(`<h1[^>]*>${tittel}</h1>`));
    expect(html).toMatch(
      /<p role="status" aria-live="polite"[^>]*>Marin fikk ikke svar fra serveren\. Prøv igjen om litt\.<\/p>/,
    );
    expect(html).toMatch(/<button type="button"[^>]*>Prøv igjen<\/button>/);
    expect(html).not.toMatch(/<section|<table/);
  });

  it('tittelen er live før og etter at navnet er kjent, så skjermlesere hører det', () => {
    expect(tegn({})).toMatch(/<h1 tabindex="-1" aria-live="polite"[^>]*>Anlegg<\/h1>/i);
    expect(tegn({ anlegg: LANGHOLMEN })).toMatch(/<h1 tabindex="-1" aria-live="polite"[^>]*>Langholmen<\/h1>/i);
  });

  it('meldingen står i siden fra start, tom, så den leses opp når den kommer', () => {
    expect(tegn({})).toMatch(/<p role="status" aria-live="polite"><\/p>/);
  });
});

describe('reserven', () => {
  it('er tittelen «Anlegg» og lastetilstanden, uten live-element', () => {
    const html = renderToStaticMarkup(<DetaljerReserve />);
    expect(synlig(html)).toBe('Anlegg Regner ut prognose …');
    expect(html).toMatch(/<h1[^>]*>Anlegg<\/h1>/);
    expect(html).not.toMatch(/aria-live|role="status"/);
  });
});

describe('grafen på siden', () => {
  const tegn = (svar: Detaljsvar | null, feilet: boolean) => tegnSiden({ anlegg: LANGHOLMEN, svar, feilet });

  it('står mellom statusboksen og ukestabellen, under «Lusetall og trend»', () => {
    const html = tegn(lagSvar(FOLG_MED), false);
    const merker = ['</section>', '>Lusetall og trend</h2>', '<figure>', 'Tekstoppsummeringen.', '</figure>', '<table'];
    const plasser = merker.map((merke) => html.indexOf(merke));
    expect(plasser).not.toContain(-1);
    expect(plasser).toEqual([...plasser].sort((a, b) => a - b));
  });

  it('vises ikke mens prognosen hentes eller ved feil', () => {
    expect(tegn(null, false)).not.toMatch(/<figure|Lusetall og trend|role="img"/);
    expect(tegn(lagSvar(FOLG_MED), true)).not.toMatch(/<figure|Lusetall og trend|role="img"/);
  });
});

describe('analyseukevelgeren', () => {
  const tegn = (valgt: Uke) => renderToStaticMarkup(<Analyseukevelger uker={UKER} valgt={valgt} velg={vi.fn()} />);

  it('har etiketten «Analyseuke», knyttet til lista', () => {
    const html = tegn({ ar: 2026, uke: 42 });
    const id = /<select id="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(
      `<label for="${id}" class="text-meta-mobile text-ink-secondary desktop:text-meta">Analyseuke</label>`,
    );
  });

  it('viser ukene fra API-et i samme rekkefølge, med standarduka valgt', () => {
    const html = tegn({ ar: 2026, uke: 42 });
    expect([...html.matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map((treff) => treff[1])).toEqual([
      'uke 43, 2026',
      'uke 42, 2026',
      'uke 41, 2026',
    ]);
    expect([...html.matchAll(/<option[^>]*selected=""[^>]*>([^<]*)</g)].map((treff) => treff[1])).toEqual([
      'uke 42, 2026',
    ]);
  });

  it('viser den valgte uka', () => {
    expect(tegn({ ar: 2026, uke: 41 })).toMatch(/<option[^>]*selected=""[^>]*>uke 41, 2026</);
  });

  it('finner uka fra API-et igjen ut fra verdien i lista', () => {
    expect(UKER.map(ukeverdi)).toEqual(['2026-43', '2026-42', '2026-41']);
    expect(finnUke(UKER, '2026-41')).toBe(UKER[2]);
    expect(finnUke(UKER, '2026-40')).toBeUndefined();
  });

  it('er et felt etter DESIGN.md, minst 44px høyt', () => {
    expect(klasser(tegn({ ar: 2026, uke: 42 }), 'select')).toEqual(
      expect.arrayContaining([
        'min-h-target-min',
        'rounded-default',
        'border',
        'border-border-strong',
        'bg-surface',
        'px-control-x',
        'py-control-y',
        'text-field-mobile',
        'desktop:text-field',
      ]),
    );
  });
});

describe('analyseukevelgeren på siden', () => {
  const VALGT = { ar: 2026, uke: 42 };

  it('står mellom tittelen og statusboksen', () => {
    const html = tegnSiden({ anlegg: LANGHOLMEN, valgt: VALGT, svar: lagSvar(VARSEL) });
    const plasser = ['<h1', '>Analyseuke</label>', '<select', '<section'].map((del) => html.indexOf(del));
    expect(plasser).not.toContain(-1);
    expect(plasser).toEqual([...plasser].sort((a, b) => a - b));
  });

  it('vises mens prognosen hentes og ved feil, men ikke før anlegget er hentet', () => {
    expect(tegnSiden({ anlegg: LANGHOLMEN, valgt: VALGT })).toContain('<select');
    expect(tegnSiden({ anlegg: LANGHOLMEN, valgt: VALGT, feilet: true })).toContain('<select');
    expect(tegnSiden({})).not.toContain('<select');
  });

  it('statusboksen viser uka i svaret: «Prognose regnet fra uke 30, 2026»', () => {
    const uke30 = { ar: 2026, uke: 30 };
    const html = tegnSiden({ anlegg: LANGHOLMEN, valgt: uke30, svar: lagSvar(VARSEL, { analyseuke: uke30 }) });
    expect(synlig(html)).toContain('Prognose regnet fra uke 30, 2026');
  });

  describe('mens svaret for en ny uke hentes', () => {
    const gammelt = lagSvar(VARSEL, { analyseuke: { ar: 2026, uke: 42 } });
    const html = tegnSiden({ anlegg: LANGHOLMEN, valgt: { ar: 2026, uke: 30 }, svar: gammelt, laster: true });

    it('står lastetilstanden i statusboksens plass, med tomt live-element', () => {
      expect(synlig(html.slice(html.indexOf('<section'), html.indexOf('</section>')))).toBe(
        'Status Regner ut prognose …',
      );
      expect(live(html.slice(html.indexOf('<section')))).toBe('');
      expect(html).not.toContain('Prognose regnet fra');
    });

    it('er graf, tabell og usikkerhetstekst skjult, men har plassen sin', () => {
      const start = html.indexOf('<div class="invisible">');
      expect(start).toBeGreaterThan(html.indexOf('</section>'));
      const skjult = html.slice(start);
      expect(skjult).toContain('<figure>');
      expect(skjult).toContain('<table');
      expect(skjult).toContain('Usikkerhetsteksten.');
      expect(html.slice(0, start)).not.toMatch(/<figure|<table|Usikkerhetsteksten/);
    });

    it('når svaret er kommet, er ingenting skjult', () => {
      const ferdig = tegnSiden({ anlegg: LANGHOLMEN, valgt: { ar: 2026, uke: 30 }, svar: lagSvar(VARSEL) });
      // Grafen bruker selv `invisible` på annenhver ukeetikett på mobil, så testen ser på beholderen.
      expect(ferdig).not.toContain('<div class="invisible">');
      expect(ferdig).toMatch(/<\/section><div><h2[^>]*>Lusetall og trend<\/h2><figure>/);
    });
  });
});

describe('«Sist viste anlegg»', () => {
  const VALGT = { ar: 2026, uke: 42 };
  const SIST_VISTE = '<p class="text-caption text-ink-secondary">Sist viste anlegg</p>';

  it('står over tittelen når siden er åpnet med `husket=1`', () => {
    const html = tegnSiden({ anlegg: LANGHOLMEN, valgt: VALGT, svar: lagSvar(VARSEL) }, true);
    expect(html).toContain(`${SIST_VISTE}<h1`);
    expect(html.match(/Sist viste anlegg/g)).toHaveLength(1);
  });

  it('står der også mens siden laster og ved feil', () => {
    expect(tegnSiden({}, true)).toContain(`${SIST_VISTE}<h1`);
    expect(tegnSiden({ anlegg: LANGHOLMEN, valgt: VALGT, feilet: true }, true)).toContain(`${SIST_VISTE}<h1`);
  });

  it('står ikke der uten `husket=1`', () => {
    expect(tegnSiden({ anlegg: LANGHOLMEN, valgt: VALGT, svar: lagSvar(VARSEL) })).not.toContain('Sist viste anlegg');
  });
});

describe('opplastede data (Story 3.4)', () => {
  const TESTVIK = { lokalitetsnr: 10001, navn: 'Testvik', kommune: 'Hitra', fylke: 'Trøndelag' };
  const FILNAVN = 'gyldig_tre_anlegg.xlsx';
  const LINJE =
    '<p class="text-meta-mobile desktop:text-meta wrap-anywhere"><span class="font-[700]">Dine opplastede tall:</span> gyldig_tre_anlegg.xlsx</p>';
  const opplastet = (anlegg: Detaljsvar['anlegg'] = TESTVIK) =>
    lagSvar(VARSEL, { kilde: 'opplastet', anlegg, analyseuke: { ar: 2026, uke: 2 } });

  /** Siden for opplastede data med `filnavn`. */
  function tegnOpplastet(endring: Partial<Detaljtilstand>, filnavn = FILNAVN): string {
    return renderToStaticMarkup(
      <Detaljvisning
        tilstand={lagTilstand(endring)}
        velg={vi.fn()}
        provIgjen={vi.fn()}
        tittel={{ current: null }}
        filnavn={filnavn}
      />,
    );
  }

  it('statusboksen har «Dine opplastede tall: {filnavn}» rett under stedslinja, i `meta`', () => {
    const html = renderToStaticMarkup(<Statusboks svar={opplastet()} filnavn={FILNAVN} />);
    expect(synlig(html)).toBe(
      'Status Testvik Lokalitetsnr. 10001 · Hitra, Trøndelag Dine opplastede tall: gyldig_tre_anlegg.xlsx ' +
        'Prognose regnet fra uke 2, 2026 ✕ Varsel: grensen nås om 2 uker (uke 16) Forklaringen fra API-et.',
    );
    expect(html).toContain(`<p class="text-meta-mobile desktop:text-meta">Lokalitetsnr. 10001 · Hitra, Trøndelag</p>${LINJE}`);
  });

  it('linja har samme tekstfarge som boksen, og bare «Dine opplastede tall:» har vekt 700', () => {
    const html = renderToStaticMarkup(<Statusboks svar={opplastet()} filnavn={FILNAVN} />);
    const linje = html.slice(html.indexOf(LINJE), html.indexOf(LINJE) + LINJE.length);
    expect(linje).not.toMatch(/text-(ink|status|accent)/);
    expect(linje.match(/font-/g)).toEqual(['font-']);
    expect(klasser(html, 'section')).toContain('text-status-red-on-fill');
  });

  it('linja står i selve boksen, så den er med i et skjermbilde av boksen', () => {
    const html = renderToStaticMarkup(<Statusboks svar={opplastet()} filnavn={FILNAVN} />);
    expect(html.indexOf(LINJE)).toBeGreaterThan(html.indexOf('<section'));
    expect(html.indexOf(LINJE)).toBeLessThan(html.indexOf('</section>'));
  });

  it('uten filnavn er det ingen linje, som for anleggene i utdraget', () => {
    expect(renderToStaticMarkup(<Statusboks svar={lagSvar(VARSEL)} />)).not.toContain('Dine opplastede tall');
  });

  it('uten sted står linja rett under navnet', () => {
    const uten = { lokalitetsnr: null, navn: 'Testvik', kommune: null, fylke: null };
    const html = renderToStaticMarkup(<Statusboks svar={opplastet(uten)} filnavn={FILNAVN} />);
    expect(html).toContain(`<p class="text-status-name wrap-anywhere">Testvik</p>${LINJE}`);
  });

  it('tittelen, fanetittelen og navnet i boksen er navnet fra fila, og stedslinja har kommune og fylke', () => {
    const html = tegnOpplastet({ anlegg: TESTVIK, valgt: { ar: 2026, uke: 2 }, svar: opplastet() });
    expect(html).toContain('<title>Testvik – Marin</title>');
    expect(html).toMatch(/<h1[^>]*>Testvik<\/h1><p[^>]*>Lokalitetsnr\. 10001 · Hitra, Trøndelag<\/p>/);
    expect(html).toContain('<p class="text-status-name wrap-anywhere">Testvik</p>');
    expect(html).toContain(LINJE);
  });

  it('uten navn er tittelen, fanetittelen og navnet i boksen filnavnet', () => {
    const uten = { lokalitetsnr: null, navn: null, kommune: null, fylke: null };
    const html = tegnOpplastet(
      { anlegg: uten, valgt: { ar: 2026, uke: 2 }, svar: opplastet(uten) },
      'egne_tall.csv',
    );
    expect(html).toContain('<title>egne_tall.csv – Marin</title>');
    expect(html).toMatch(/<h1[^>]*>egne_tall\.csv<\/h1>/);
    expect(html).toContain('<p class="text-status-name wrap-anywhere">egne_tall.csv</p>');
    expect(html).not.toContain('Uten navn');
  });

  it('viser grafen, tabellen og usikkerhetsteksten, og ikke «Sist viste anlegg»', () => {
    const html = tegnOpplastet({ anlegg: TESTVIK, valgt: { ar: 2026, uke: 2 }, svar: opplastet() });
    for (const del of ['<section', '<figure>', '<table', 'Usikkerhetsteksten.']) {
      expect(html).toContain(del);
    }
    expect(html).not.toContain('Sist viste anlegg');
  });

  it('mens prognosen hentes, står navnet og velgeren med ukene fra fila, og lastetilstanden', () => {
    const html = tegnOpplastet({ anlegg: TESTVIK, valgt: { ar: 2026, uke: 42 } });
    expect(html).toMatch(/<h1[^>]*>Testvik<\/h1>/);
    expect(html).toContain('<select');
    expect(synlig(html.slice(html.indexOf('<section')))).toBe('Status Regner ut prognose …');
    expect(html).not.toContain('Dine opplastede tall');
  });

  it('feil gir meldingen og «Prøv igjen», som for anleggene i utdraget', () => {
    const html = tegnOpplastet({ anlegg: TESTVIK, valgt: { ar: 2026, uke: 2 }, feilet: true });
    expect(html).toMatch(/<p role="status" aria-live="polite"[^>]*>Marin fikk ikke svar fra serveren\. Prøv igjen om litt\.<\/p>/);
    expect(html).toMatch(/<button type="button"[^>]*>Prøv igjen<\/button>/);
    expect(html).not.toMatch(/<section|<table/);
  });
});
