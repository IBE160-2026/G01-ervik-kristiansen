/**
 * Koblingen i `Opplastingsskjema` (Story 3.3): at en valgt fil sendes eller stoppes, at svaret og
 * feilen fra opplasteren blir tilstand, at fokus flyttes etter neste tegning, og at radioknappene,
 * filfeltet og «Vis prognose» kaller riktig handling. Det finnes ikke noe DOM-miljø, så
 * komponentene kalles som funksjoner, som i `husketkobling.test.tsx`. Effektene kjøres med en
 * gang, og `useRef` gir samme objekt på samme plass ved neste tegning. Stegene selv er i
 * `opplastingsutfall.test.ts`.
 */
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Opplastingsskjema, Opplastingsvisning } from '@/components/Opplastingsskjema';
import { MAKS_STORRELSE, type Skjema, START } from '@/lib/opplastingsutfall';

import { NORDVIK, svarMed, svarMedFeil, TESTVIK, UKJENTVIK } from './opplastingsdata';

/** Hookene komponenten får, og opplasteren den lager. */
const mock = vi.hoisted(() => ({
  refs: [] as Array<{ current: unknown }>,
  plass: 0,
  tilstand: undefined as unknown,
  satt: [] as unknown[],
  levert: undefined as ((svar: unknown) => void) | undefined,
  send: vi.fn(),
  stopp: vi.fn(),
}));

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useEffect: (effekt: () => void) => {
    effekt();
  },
  useId: () => 'o-',
  useRef: (start: unknown) => {
    const plass = mock.plass++;
    mock.refs[plass] ??= { current: start };
    return mock.refs[plass];
  },
  useState: (start: unknown) => [
    mock.tilstand ?? start,
    (ny: unknown) => {
      mock.satt.push(ny);
    },
  ],
}));

vi.mock('@/lib/opplastingsutfall', async (original) => ({
  ...(await original<typeof import('@/lib/opplastingsutfall')>()),
  lagOpplaster: (levert: (svar: unknown) => void) => {
    mock.levert = levert;
    return { send: mock.send, stopp: mock.stopp };
  },
}));

type Visning = Parameters<typeof Opplastingsvisning>[0];

const fokusert: string[] = [];

beforeEach(() => {
  mock.refs = [];
  mock.tilstand = undefined;
  mock.satt = [];
  mock.levert = undefined;
  mock.send.mockClear();
  mock.stopp.mockClear();
  fokusert.length = 0;
  vi.stubGlobal('document', {
    getElementById: (id: string) => ({
      focus: () => {
        fokusert.push(id);
      },
    }),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Tegner skjemaet med den siste tilstanden og gir egenskapene til visningen. */
function tegn(): Visning {
  mock.plass = 0;
  mock.tilstand = mock.satt.at(-1);
  return (Opplastingsskjema() as ReactElement<Visning>).props;
}

function sisteSkjema(): Skjema {
  return mock.satt.at(-1) as Skjema;
}

/** En `change` fra filfeltet med `filer`. */
function velg(visning: Visning, ...filer: Array<{ name: string; size: number }>) {
  visning.vedFil({ target: { files: filer } } as never);
}

const LITEN = { name: 'lusetall.xlsx', size: 100 };

describe('en valgt fil', () => {
  it('sendes etter at forrige fil er stoppet, og siden leser', () => {
    velg(tegn(), LITEN);
    expect(mock.stopp).toHaveBeenCalledTimes(1);
    expect(mock.send).toHaveBeenCalledWith(LITEN);
    expect(mock.stopp.mock.invocationCallOrder[0]).toBeLessThan(mock.send.mock.invocationCallOrder[0] ?? 0);
    expect(sisteSkjema().fase).toEqual({ type: 'leser', filnavn: 'lusetall.xlsx' });
  });

  it('over 4 MB sendes ikke, men stopper forrige fil og gir feilen', () => {
    velg(tegn(), { name: 'stor.xlsx', size: MAKS_STORRELSE + 1 });
    expect(mock.stopp).toHaveBeenCalledTimes(1);
    expect(mock.send).not.toHaveBeenCalled();
    expect(sisteSkjema().fase.type).toBe('feil');
  });

  it('uten fil, når dialogen avbrytes, endrer ingenting', () => {
    velg(tegn());
    expect(mock.stopp).not.toHaveBeenCalled();
    expect(mock.send).not.toHaveBeenCalled();
    expect(mock.satt).toEqual([]);
  });
});

describe('svaret fra opplasteren', () => {
  it('blir tilstanden, og fokus flyttes etter neste tegning', () => {
    velg(tegn(), LITEN);
    mock.levert?.(svarMed(TESTVIK));
    expect(sisteSkjema().fase.type).toBe('lest');
    expect(fokusert).toEqual([]);
    tegn();
    expect(fokusert).toEqual(['o-vis-prognose']);
    tegn();
    expect(fokusert).toEqual(['o-vis-prognose']);
  });

  it('med feil flytter fokus til feiloverskriften', () => {
    velg(tegn(), LITEN);
    mock.levert?.(svarMedFeil([5]));
    tegn();
    expect(sisteSkjema().fase.type).toBe('feil');
    expect(fokusert).toEqual(['o-feiloverskrift']);
  });

  it('uten svar gir den generelle meldingen og flytter ikke fokus', () => {
    velg(tegn(), LITEN);
    mock.levert?.(null);
    tegn();
    expect(sisteSkjema().fase).toEqual({ type: 'ikkeSvar', filnavn: 'lusetall.xlsx' });
    expect(fokusert).toEqual([]);
  });
});

describe('valgene', () => {
  it('velgAnlegg, velgOmrade og visPrognose regnes fra den nyeste tilstanden', () => {
    velg(tegn(), LITEN);
    mock.levert?.(svarMed(TESTVIK, UKJENTVIK));
    const visning = tegn();
    visning.visPrognose();
    expect(sisteSkjema().manglerAnlegg).toBe(true);
    visning.velgAnlegg(1);
    expect(sisteSkjema().anlegg).toBe(1);
    visning.visPrognose();
    expect(sisteSkjema().manglerOmrade).toBe(true);
    visning.velgOmrade('nord');
    expect(sisteSkjema().omrade).toBe('nord');
  });
});

/** Alle elementer i treet under `node` som `passer`. Visningen har bare HTML-elementer. */
function finn(node: ReactNode, passer: (element: ReactElement<Record<string, unknown>>) => boolean) {
  const funnet: Array<ReactElement<Record<string, unknown>>> = [];
  const besok = (barn: ReactNode) => {
    if (Array.isArray(barn)) {
      barn.forEach(besok);
      return;
    }
    if (!isValidElement(barn)) {
      return;
    }
    const element = barn as ReactElement<Record<string, unknown>>;
    if (passer(element)) {
      funnet.push(element);
    }
    besok(element.props.children as ReactNode);
  };
  besok(node);
  return funnet;
}

describe('visningen', () => {
  function lag(skjema: Skjema) {
    const handlinger = { vedFil: vi.fn(), velgAnlegg: vi.fn(), velgOmrade: vi.fn(), visPrognose: vi.fn() };
    const tre = Opplastingsvisning({ skjema, id: 'o-', ...handlinger });
    return { handlinger, tre };
  }
  const lestMed = (...anlegg: Parameters<typeof svarMed>): Skjema => ({
    ...START,
    fase: { type: 'lest', filnavn: 'lusetall.xlsx', anlegg: svarMed(...anlegg).anlegg },
  });

  it('anleggsradene kaller velgAnlegg med plassen sin', () => {
    const { handlinger, tre } = lag(lestMed(TESTVIK, NORDVIK, UKJENTVIK));
    const rader = finn(tre, (e) => e.type === 'input' && e.props.name === 'o-anlegg');
    expect(rader).toHaveLength(3);
    for (const [plass, rad] of rader.entries()) {
      (rad.props.onChange as () => void)();
      expect(handlinger.velgAnlegg).toHaveBeenLastCalledWith(plass);
    }
  });

  it('områdeknappene kaller velgOmrade med koden sin', () => {
    const { handlinger, tre } = lag({ ...lestMed(UKJENTVIK), anlegg: 0 });
    const knapper = finn(tre, (e) => e.type === 'input' && e.props.name === 'o-omrade');
    expect(knapper.map((k) => k.props.value)).toEqual(['sor', 'nord']);
    for (const knapp of knapper) {
      (knapp.props.onChange as () => void)();
      expect(handlinger.velgOmrade).toHaveBeenLastCalledWith(knapp.props.value);
    }
  });

  it('«Vis prognose» kaller visPrognose', () => {
    const { handlinger, tre } = lag({ ...lestMed(TESTVIK), anlegg: 0 });
    const [knapp] = finn(tre, (e) => e.type === 'button');
    (knapp?.props.onClick as () => void)();
    expect(handlinger.visPrognose).toHaveBeenCalledTimes(1);
  });

  it('filfeltet kaller vedFil ved change og tømmes ved klikk, før dialogen åpnes', () => {
    const { handlinger, tre } = lag(START);
    const [felt] = finn(tre, (e) => e.type === 'input' && e.props.type === 'file');
    expect(felt?.props.onChange).toBe(handlinger.vedFil);
    const klikk = { currentTarget: { value: 'C:\\fakepath\\lusetall.xlsx' } };
    (felt?.props.onClick as (hendelse: typeof klikk) => void)(klikk);
    expect(klikk.currentTarget.value).toBe('');
  });
});
