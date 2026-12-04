/**
 * Koblingen av husket anlegg i komponentene (FR6b, AD-8, AD-15): at forsiden har `Apning`, at
 * `Apning` erstatter adressen med det huskede anlegget, at `Detaljer` leser `husket=1`, og at
 * `Anleggsdetaljer` husker svaret og glemmer et ukjent nummer før den går til forsiden. Det finnes
 * ikke noe DOM-miljø, så komponentene kalles som funksjoner, og effektene kjøres med en gang.
 * Avgjørelsene selv er i `husketAnlegg.test.ts`.
 */
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Detaljsvar } from '@/api/typer';
import { Detaljer } from '@/components/Detaljer';
import { type Detaljtilstand, START } from '@/lib/detaljutfall';
import { NOKKEL } from '@/lib/husketAnlegg';

/** Ruteren, adressen og tilstanden komponentene får, og `ukjent`-kallet til hentingen. */
const mock = vi.hoisted(() => ({
  ruter: { replace: vi.fn(), push: vi.fn() },
  adresse: new URLSearchParams(),
  tilstand: undefined as unknown,
  ukjent: undefined as (() => void) | undefined,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mock.ruter,
  useSearchParams: () => mock.adresse,
  usePathname: () => '/',
}));

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useEffect: (effekt: () => void) => {
    effekt();
  },
  useRef: (start: unknown) => ({ current: start }),
  useState: (start: unknown) => [mock.tilstand ?? start, () => undefined],
}));

vi.mock('@/lib/detaljutfall', async (original) => ({
  ...(await original<typeof import('@/lib/detaljutfall')>()),
  lagDetaljhenter: (_nr: string, _sett: unknown, ukjent: () => void) => {
    mock.ukjent = ukjent;
    return { start: () => undefined, stopp: () => undefined, velg: () => undefined, provIgjen: () => undefined };
  },
}));

/** En lagring i minnet med det `husketAnlegg` bruker av `localStorage`. */
function lagLagring(start: Record<string, string> = {}) {
  const data = new Map(Object.entries(start));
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

/** `performance` med navigasjonen dokumentet ble åpnet med. */
function apnet(adresse: string, type: string) {
  vi.stubGlobal('performance', {
    getEntriesByType: (navn: string) => (navn === 'navigation' ? [{ name: adresse, type }] : []),
  });
}

/** Et innebygd svar for 12594. Koblingen trenger bare kilden og anlegget. */
const SVAR = {
  kilde: 'innebygd',
  anlegg: { lokalitetsnr: 12594, navn: 'Breidvika', kommune: 'Osen', fylke: 'Trøndelag' },
} as Detaljsvar;

type Egenskaper = { children?: ReactNode };

/** Det første elementet av typen `type` i treet, uten å tegne komponentene i det. */
function finn(node: ReactNode, type: unknown): ReactElement | null {
  if (!isValidElement(node)) {
    return null;
  }
  if (node.type === type) {
    return node;
  }
  const { children } = node.props as Egenskaper;
  for (const barn of Array.isArray(children) ? (children as ReactNode[]) : [children]) {
    const treff = finn(barn, type);
    if (treff !== null) {
      return treff;
    }
  }
  return null;
}

type Detaljegenskaper = { nr: string; husket: boolean };

/** `Detaljer` for adressen, med elementet for `Anleggsdetaljer`. */
function detaljer(sok: string): ReactElement<Detaljegenskaper> {
  mock.adresse = new URLSearchParams(sok);
  return Detaljer() as ReactElement<Detaljegenskaper>;
}

/** `Anleggsdetaljer` kalt som funksjon, med elementet for `Detaljvisning` den gir. */
function anleggsdetaljer(element: ReactElement<Detaljegenskaper>): ReactElement<{ husket: boolean }> {
  const komponent = element.type as (egenskaper: Detaljegenskaper) => ReactElement<{ husket: boolean }>;
  return komponent(element.props);
}

beforeEach(() => {
  mock.ruter.replace.mockReset();
  mock.ruter.push.mockReset();
  mock.tilstand = undefined;
  mock.ukjent = undefined;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Apning på forsiden', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('står på forsiden', async () => {
    const { default: Forside } = await import('@/app/page');
    const { Apning } = await import('@/components/Apning');
    expect(finn(Forside(), Apning)).not.toBeNull();
  });

  it('erstatter forsiden med det huskede anlegget, så tilbakeknappen ikke går dit', async () => {
    lagLagring({ [NOKKEL]: '12594' });
    apnet('http://127.0.0.1:8765/', 'navigate');
    const { Apning } = await import('@/components/Apning');
    expect(Apning()).toBeNull();
    expect(mock.ruter.replace).toHaveBeenCalledExactlyOnceWith('/anlegg/?nr=12594&husket=1');
    expect(mock.ruter.push).not.toHaveBeenCalled();
  });

  it('gjør ingenting når ingenting er husket', async () => {
    lagLagring();
    apnet('http://127.0.0.1:8765/', 'navigate');
    const { Apning } = await import('@/components/Apning');
    Apning();
    expect(mock.ruter.replace).not.toHaveBeenCalled();
  });
});

describe('Detaljer', () => {
  it('sender `husket` videre fra adressen forsiden gir', async () => {
    vi.resetModules();
    lagLagring({ [NOKKEL]: '12594' });
    const { adresseVedApning } = await import('@/lib/husketAnlegg');
    const til = adresseVedApning({ sti: '/', sok: '', anker: '', type: 'navigate', fraMarin: false });
    expect(til).not.toBeNull();
    const element = detaljer(new URL(til as string, 'http://127.0.0.1').search);
    expect(element.props).toEqual({ nr: '12594', husket: true });
    expect(anleggsdetaljer(element).props.husket).toBe(true);
  });

  it.each(['nr=12594', 'nr=12594&husket=0', 'nr=12594&husket=true'])('gir ikke `husket` for %s', (sok) => {
    lagLagring();
    const element = detaljer(sok);
    expect(element.props).toEqual({ nr: '12594', husket: false });
    expect(anleggsdetaljer(element).props.husket).toBe(false);
  });
});

describe('Anleggsdetaljer', () => {
  it('husker nummeret når svaret er kommet', () => {
    const data = lagLagring({ [NOKKEL]: '10560' });
    mock.tilstand = { ...START, svar: SVAR } satisfies Detaljtilstand;
    anleggsdetaljer(detaljer('nr=12594'));
    expect(Object.fromEntries(data)).toEqual({ 'marin.sistViste': '12594' });
  });

  it('husker ingenting før svaret er kommet', () => {
    const data = lagLagring({ [NOKKEL]: '10560' });
    anleggsdetaljer(detaljer('nr=12594'));
    expect(Object.fromEntries(data)).toEqual({ 'marin.sistViste': '10560' });
  });

  it('glemmer et ukjent nummer før den går til forsiden', () => {
    const data = lagLagring({ [NOKKEL]: '99999999' });
    let lagretVedForsiden: string | undefined = 'ikke kalt';
    mock.ruter.replace.mockImplementation(() => {
      lagretVedForsiden = data.get(NOKKEL);
    });
    anleggsdetaljer(detaljer('nr=99999999'));
    expect(mock.ukjent).toBeDefined();
    mock.ukjent?.();
    expect(mock.ruter.replace).toHaveBeenCalledExactlyOnceWith('/');
    expect(lagretVedForsiden).toBeUndefined();
  });
});
