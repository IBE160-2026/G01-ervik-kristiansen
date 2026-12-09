/**
 * Koblingen i `Opplastingsskjema` (Story 3.3 og 3.4): at en valgt fil sendes eller stoppes, at
 * svaret og feilen fra opplasteren blir tilstand, at fokus flyttes etter neste tegning, at
 * radioknappene, filfeltet og «Vis prognose» kaller riktig handling, og at «Vis prognose» med
 * gyldige valg legger dataene i `opplastetData` og går til detaljsiden. Det finnes ikke noe
 * DOM-miljø, så komponentene kalles som funksjoner, som i `husketkobling.test.tsx`. Effektene
 * kjøres med en gang, og `useRef` gir samme objekt på samme plass ved neste tegning. Stegene selv
 * er i `opplastingsutfall.test.ts`.
 */
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Opplastingsskjema, Opplastingsvisning } from '@/components/Opplastingsskjema';
import { hent, type OpplastetData, sett, tom } from '@/lib/opplastetData';
import { MAKS_STORRELSE, type Skjema, START } from '@/lib/opplastingsutfall';

import { NORDVIK, svarMed, svarMedFeil, TESTVIK, UKJENTVIK } from './opplastingsdata';

/** Hookene komponenten får, opplasteren den lager, og ruteren. */
const mock = vi.hoisted(() => ({
  refs: [] as Array<{ current: unknown }>,
  plass: 0,
  tilstand: undefined as unknown,
  satt: [] as unknown[],
  levert: undefined as ((svar: unknown) => void) | undefined,
  send: vi.fn(),
  stopp: vi.fn(),
  ruter: { push: vi.fn(), replace: vi.fn() },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mock.ruter,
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
  mock.ruter.push.mockReset();
  mock.ruter.replace.mockReset();
  tom();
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

describe('«Vis prognose» med gyldige valg (Story 3.4)', () => {
  /** Leser fila med `anlegg` og gir visningen etter svaret. */
  function lest(...anlegg: Parameters<typeof svarMed>): Visning {
    velg(tegn(), LITEN);
    mock.levert?.(svarMed(...anlegg));
    return tegn();
  }

  it('Excel med fylke: setter dataene med det utledede området og går så til detaljsiden', () => {
    let vedPush: OpplastetData | null = null;
    mock.ruter.push.mockImplementation(() => {
      vedPush = hent();
    });
    lest(TESTVIK).visPrognose();
    const forventet: OpplastetData = { filnavn: 'lusetall.xlsx', anlegg: TESTVIK, omrade: 'sor' };
    expect(mock.ruter.push).toHaveBeenCalledExactlyOnceWith('/anlegg/?opplastet=1');
    expect(mock.ruter.replace).not.toHaveBeenCalled();
    expect(vedPush).toEqual(forventet);
    expect(hent()).toEqual(forventet);
  });

  it('valgt område for et anlegg uten fylke', () => {
    const visning = lest(TESTVIK, UKJENTVIK);
    visning.velgAnlegg(1);
    visning.velgOmrade('nord');
    tegn().visPrognose();
    expect(hent()).toEqual({ filnavn: 'lusetall.xlsx', anlegg: UKJENTVIK, omrade: 'nord' });
    expect(mock.ruter.push).toHaveBeenCalledExactlyOnceWith('/anlegg/?opplastet=1');
  });

  it('det utledede området gjelder, også når et område var valgt for et annet anlegg', () => {
    const visning = lest(NORDVIK, UKJENTVIK);
    visning.velgAnlegg(1);
    visning.velgOmrade('sor');
    tegn().velgAnlegg(0);
    tegn().visPrognose();
    expect(hent()?.omrade).toBe('nord');
  });

  it.each([
    ['uten valgt anlegg', () => lest(TESTVIK, NORDVIK)],
    ['uten valgt område', () => lest(UKJENTVIK)],
  ])('%s setter ingenting og går ingen steder', (_navn, lag) => {
    lag().visPrognose();
    expect(hent()).toBeNull();
    expect(mock.ruter.push).not.toHaveBeenCalled();
  });

  it('mens fila leses, setter ingenting og går ingen steder', () => {
    velg(tegn(), LITEN);
    tegn().visPrognose();
    expect(hent()).toBeNull();
    expect(mock.ruter.push).not.toHaveBeenCalled();
  });
});

describe('en ny fil tømmer dataene (Story 3.4)', () => {
  const DATA: OpplastetData = { filnavn: 'gammel.xlsx', anlegg: TESTVIK, omrade: 'sor' };

  it('når en fil velges', () => {
    sett(DATA);
    velg(tegn(), LITEN);
    expect(hent()).toBeNull();
  });

  it('også når fila er over 4 MB og ikke sendes', () => {
    sett(DATA);
    velg(tegn(), { name: 'stor.xlsx', size: MAKS_STORRELSE + 1 });
    expect(hent()).toBeNull();
  });

  it('men ikke når dialogen avbrytes uten fil', () => {
    sett(DATA);
    velg(tegn());
    expect(hent()).toBe(DATA);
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
