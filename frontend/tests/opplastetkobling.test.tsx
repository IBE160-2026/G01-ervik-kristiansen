/**
 * Koblingen av opplastede data i komponentene (Story 3.4, AD-15, FR26): lytteren i rotlayouten som
 * tømmer dataene ved ruteskifte, og detaljsiden på `/anlegg/?opplastet=1`, med og uten data, også
 * når den monteres to ganger som i React Strict Mode. Det finnes ikke noe DOM-miljø, så
 * komponentene kalles som funksjoner, som i `husketkobling.test.tsx`. Effektene samles, så testene
 * kan kjøre dem, ryddingen etter dem og dem igjen. Hentingen er i `hentdetaljer.test.ts`, og
 * visningen i `detaljside.test.tsx`.
 */
import { isValidElement, type ReactElement, type ReactNode, Suspense } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import RotLayout from '@/app/layout';
import { Detaljer, DetaljerReserve, Detaljvisning } from '@/components/Detaljer';
import { OpplastetLytter } from '@/components/OpplastetLytter';
import { type Detaljtilstand, starttilstand } from '@/lib/detaljutfall';
import { hent, type OpplastetData, sett, tom } from '@/lib/opplastetData';

import { UKJENTVIK } from './opplastingsdata';

type Effekt = { effekt: () => void | (() => void); avhengigheter: unknown[] | undefined };

/** Ruteren, adressen, effektene og hentingen komponentene får. */
const mock = vi.hoisted(() => ({
  ruter: { replace: vi.fn(), push: vi.fn() },
  sti: '/',
  adresse: new URLSearchParams(),
  effekter: [] as Effekt[],
  tilstand: undefined as unknown,
  henter: { start: vi.fn(), stopp: vi.fn(), velg: vi.fn(), provIgjen: vi.fn() },
  kilder: [] as unknown[],
  vis: [] as unknown[],
  /** Setteren `useState` gir, så testene kan se at hentingen får den. */
  setter: () => undefined,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mock.ruter,
  useSearchParams: () => mock.adresse,
  usePathname: () => mock.sti,
}));

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useEffect: (effekt: () => void | (() => void), avhengigheter?: unknown[]) => {
    mock.effekter.push({ effekt, avhengigheter });
  },
  useRef: (start: unknown) => ({ current: start }),
  // Som i React: en funksjon er en startverdi som kalles.
  useState: (start: unknown) => [
    mock.tilstand ?? (typeof start === 'function' ? (start as () => unknown)() : start),
    mock.setter,
  ],
}));

vi.mock('@/lib/detaljutfall', async (original) => ({
  ...(await original<typeof import('@/lib/detaljutfall')>()),
  lagDetaljhenter: (kilde: unknown, vis: unknown) => {
    mock.kilder.push(kilde);
    mock.vis.push(vis);
    return mock.henter;
  },
}));

const DATA: OpplastetData = { filnavn: 'egne_tall.xlsx', anlegg: UKJENTVIK, omrade: 'nord' };

/** Kjører effektene som er samlet, og gir ryddingen etter dem. */
function kjorEffekter(): Array<() => void> {
  const effekter = mock.effekter.splice(0);
  return effekter.flatMap(({ effekt }) => {
    const rydding = effekt();
    return typeof rydding === 'function' ? [rydding] : [];
  });
}

/** Komponenten i `element`, kalt som funksjon. */
function tegn<P>(element: ReactElement<P>): ReactElement {
  return (element.type as (egenskaper: P) => ReactElement)(element.props);
}

/** Detaljsiden på adressen `sok`, med elementet `Detaljer` gir. */
function detaljer(sok: string): ReactElement {
  mock.sti = '/anlegg/';
  mock.adresse = new URLSearchParams(sok);
  return Detaljer() as ReactElement;
}

/** Lytteren på adressen, med effekten kjørt. */
function lytter(sti: string, sok = '') {
  mock.sti = sti;
  mock.adresse = new URLSearchParams(sok);
  expect(OpplastetLytter()).toBeNull();
  kjorEffekter();
}

/** En lagring i minnet med det `husketAnlegg` bruker av `localStorage`. */
function lagLagring() {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (nokkel: string) => data.get(nokkel) ?? null,
    setItem: (nokkel: string, verdi: string) => {
      data.set(nokkel, String(verdi));
    },
    removeItem: (nokkel: string) => {
      data.delete(nokkel);
    },
  });
  return data;
}

beforeEach(() => {
  tom();
  mock.ruter.replace.mockReset();
  mock.ruter.push.mockReset();
  mock.effekter = [];
  mock.tilstand = undefined;
  mock.kilder = [];
  mock.vis = [];
  for (const funksjon of Object.values(mock.henter)) {
    funksjon.mockReset();
  }
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('lytteren i rotlayouten', () => {
  it.each([
    ['logoen og «Bytt anlegg»', '/', ''],
    ['søket', '/', 'sok=Breidvika'],
    ['«Søk / bytt»', '/', ''],
    ['«Last opp egne tall» og tilbakeknappen', '/opplasting/', ''],
    ['et anlegg i utdraget', '/anlegg/', 'nr=12594'],
    ['detaljsiden uten søk', '/anlegg/', ''],
  ])('tømmer dataene ved skifte til %s', (_navn, sti, sok) => {
    lytter('/anlegg/', 'opplastet=1');
    sett(DATA);
    lytter(sti, sok);
    expect(hent()).toBeNull();
  });

  it.each([
    ['/anlegg/', 'opplastet=1'],
    ['/anlegg', 'opplastet=1'],
    ['/anlegg/', 'opplastet=1&nr=12594'],
  ])('tømmer aldri på %s?%s', (sti, sok) => {
    sett(DATA);
    lytter(sti, sok);
    expect(hent()).toBe(DATA);
  });

  it('har hele adressen som avhengighet, så effekten kjører ved hvert ruteskifte', () => {
    mock.sti = '/';
    mock.adresse = new URLSearchParams('sok=Breidvika');
    OpplastetLytter();
    expect(mock.effekter.map(({ avhengigheter }) => avhengigheter)).toEqual([['/?sok=Breidvika']]);
  });

  it('tømmer ingenting i en opprydding', () => {
    sett(DATA);
    mock.sti = '/anlegg/';
    mock.adresse = new URLSearchParams('opplastet=1');
    OpplastetLytter();
    expect(kjorEffekter()).toEqual([]);
    expect(hent()).toBe(DATA);
  });

  it('står i rotlayouten etter sidene, i `<Suspense>` uten reserve', () => {
    const side = <main />;
    const html = RotLayout({ children: side });
    const body = (html.props as { children: ReactElement }).children;
    const barn = (body.props as { children: ReactNode[] }).children;
    const suspense = barn.findIndex((node) => isValidElement(node) && node.type === Suspense);
    expect(barn.indexOf(side)).toBe(0);
    expect(suspense).toBe(1);
    const element = barn[suspense] as ReactElement<{ fallback: ReactNode; children: ReactElement }>;
    expect(element.props.fallback).toBeNull();
    expect(element.props.children.type).toBe(OpplastetLytter);
  });
});

describe('detaljsiden på `/anlegg/?opplastet=1`', () => {
  it('uten data viser reserven og går til opplastingssiden med `replace`', () => {
    const opplastede = tegn(detaljer('opplastet=1'));
    expect(opplastede.type).toBe(DetaljerReserve);
    kjorEffekter();
    expect(mock.ruter.replace).toHaveBeenCalledExactlyOnceWith('/opplasting/');
    expect(mock.ruter.push).not.toHaveBeenCalled();
    expect(mock.kilder).toEqual([]);
  });

  it('med data viser detaljene for dataene, med filnavnet og uten «Sist viste anlegg»', () => {
    sett(DATA);
    const opplastede = tegn(detaljer('opplastet=1&husket=1'));
    const visning = tegn(opplastede as ReactElement<{ data: OpplastetData }>) as ReactElement<
      Parameters<typeof Detaljvisning>[0]
    >;
    expect(visning.type).toBe(Detaljvisning);
    expect(visning.props.filnavn).toBe('egne_tall.xlsx');
    expect(visning.props.husket).toBeUndefined();
    expect(visning.props.tilstand).toEqual(starttilstand(DATA));
    kjorEffekter();
    expect(mock.ruter.replace).not.toHaveBeenCalled();
    expect(mock.kilder).toEqual([DATA]);
    expect(mock.henter.start).toHaveBeenCalledOnce();
  });

  it('hentingen får setteren fra `useState`, og velgeren og «Prøv igjen» går til hentingen', () => {
    sett(DATA);
    const opplastede = tegn(detaljer('opplastet=1')) as ReactElement<{ data: OpplastetData }>;
    const visning = tegn(opplastede) as ReactElement<Parameters<typeof Detaljvisning>[0]>;
    kjorEffekter();
    expect(mock.vis).toHaveLength(1);
    expect(mock.vis[0]).toBe(mock.setter);
    visning.props.velg({ ar: 2026, uke: 1 });
    expect(mock.henter.velg).toHaveBeenCalledExactlyOnceWith({ ar: 2026, uke: 1 });
    visning.props.provIgjen();
    expect(mock.henter.provIgjen).toHaveBeenCalledOnce();
  });

  it('går foran et nummer i adressen og sender ikke til forsiden', () => {
    sett(DATA);
    tegn(detaljer('opplastet=1&nr=12594'));
    kjorEffekter();
    expect(mock.ruter.replace).not.toHaveBeenCalled();
  });

  it('beholder dataene når siden monteres, ryddes og monteres igjen, som i Strict Mode', () => {
    sett(DATA);
    const forste = tegn(tegn(detaljer('opplastet=1')) as ReactElement<{ data: OpplastetData }>);
    const ryddinger = kjorEffekter();
    expect(ryddinger).toHaveLength(1);
    for (const rydding of ryddinger) {
      rydding();
    }
    expect(mock.henter.stopp).toHaveBeenCalledOnce();
    expect(hent()).toBe(DATA);
    const andre = tegn(tegn(detaljer('opplastet=1')) as ReactElement<{ data: OpplastetData }>);
    kjorEffekter();
    expect(hent()).toBe(DATA);
    expect(mock.kilder).toEqual([DATA, DATA]);
    expect(mock.henter.start).toHaveBeenCalledTimes(2);
    const { filnavn, tilstand } = andre.props as Parameters<typeof Detaljvisning>[0];
    expect({ filnavn, tilstand }).toEqual({ filnavn: DATA.filnavn, tilstand: starttilstand(DATA) });
    expect((forste.props as Parameters<typeof Detaljvisning>[0]).tilstand).toEqual(tilstand);
  });

  it('husker ingenting, heller ikke når svaret er kommet', () => {
    const lagring = lagLagring();
    sett(DATA);
    const opplastede = tegn(detaljer('opplastet=1')) as ReactElement<{ data: OpplastetData }>;
    // Tilstanden med svaret settes først nå, fordi `useState` over også leser dataene.
    const svar = { kilde: 'opplastet', anlegg: DATA.anlegg.info } as Detaljtilstand['svar'];
    mock.tilstand = { ...starttilstand(DATA), svar, laster: false } satisfies Detaljtilstand;
    const visning = tegn(opplastede) as ReactElement<Parameters<typeof Detaljvisning>[0]>;
    expect(visning.props.tilstand.svar).toBe(svar);
    kjorEffekter();
    expect(Object.fromEntries(lagring)).toEqual({});
  });

  it('lytteren som ser adressen etter at siden har lest dataene, tømmer dem ikke', () => {
    // Siden leser dataene før lytterens effekt, og lytteren ser `/anlegg/?opplastet=1`.
    sett(DATA);
    tegn(tegn(detaljer('opplastet=1')) as ReactElement<{ data: OpplastetData }>);
    kjorEffekter();
    lytter('/anlegg/', 'opplastet=1');
    expect(hent()).toBe(DATA);
    // Tilbake til opplastingssiden og fram igjen: dataene er borte, og siden går tilbake.
    lytter('/opplasting/');
    expect(hent()).toBeNull();
    expect(tegn(detaljer('opplastet=1')).type).toBe(DetaljerReserve);
    kjorEffekter();
    expect(mock.ruter.replace).toHaveBeenLastCalledWith('/opplasting/');
  });
});
