/**
 * Hentingen på detaljsiden (`lib/detaljutfall.ts`): anlegget, så prognosen for standarduka, og
 * prognosen på nytt når en annen analyseuke velges (AR21). For opplastede data er anlegget og ukene
 * kjent, og bare prognosen hentes, med `POST /api/prognose` (Story 3.4). `fetch` byttes ut, så
 * testene sender aldri noe over nett, og klokka er falsk, så ventetiden kan testes. Samspillet med
 * React og nettleseren sjekkes i Chrome.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TIDSGRENSE_MS } from '@/api/klient';
import type { Detaljsvar, OpplastetAnlegg, Uke } from '@/api/typer';
import {
  type Detaljtilstand,
  foresporsel,
  hentAnleggsvar,
  hentUke,
  lagDetaljhenter,
  START,
  starttilstand,
  VENTETID_MS,
} from '@/lib/detaljutfall';
import type { OpplastetData } from '@/lib/opplastetData';

const ANLEGG = { lokalitetsnr: 10560, navn: 'Kårvik', kommune: null, fylke: null };
const UKE_43 = { ar: 2026, uke: 43 };
const UKE_42 = { ar: 2026, uke: 42 };
const UKE_41 = { ar: 2026, uke: 41 };
const ANLEGGSVAR = {
  anlegg: ANLEGG,
  // Standarduka er verken først eller sist, så testen skiller den fra begge.
  analyseuker: [UKE_43, UKE_42, UKE_41],
  standard_analyseuke: UKE_42,
};

/** Et svar for analyseuka `uke`. Testene trenger bare uka for å se hvilket svar som vises. */
function detaljsvar(uke: Uke): Detaljsvar {
  return { kilde: 'innebygd', anlegg: ANLEGG, analyseuke: uke } as Detaljsvar;
}

const ADRESSE = '/api/anlegg/10560';
const prognose = (uke: Uke) => `${ADRESSE}/prognose?ar=${uke.ar}&uke=${uke.uke}`;

function svar(status: number, kropp: unknown): Response {
  return new Response(JSON.stringify(kropp), { status, headers: { 'content-type': 'application/json' } });
}

type Kall = {
  adresse: string;
  signal: AbortSignal;
  init: RequestInit | undefined;
  svar: (svaret: Response | Error) => void;
};

/**
 * Bytter ut `fetch` med kall som venter til testen svarer på dem, eller til signalet avbrytes,
 * som `fetch` i nettleseren. Med `avbrytes = false` svarer kallet selv om signalet er avbrutt, så
 * testene når sjekken etter `await`.
 */
function stubFetch(avbrytes = true): Kall[] {
  const kall: Kall[] = [];
  const falskFetch = vi.fn<typeof fetch>(
    (adresse, init) =>
      new Promise((los, avvis) => {
        const signal = init?.signal ?? new AbortController().signal;
        if (avbrytes) {
          signal.addEventListener('abort', () => avvis(signal.reason));
        }
        kall.push({
          adresse: String(adresse),
          signal,
          init,
          svar: (svaret) => (svaret instanceof Error ? avvis(svaret) : los(svaret)),
        });
      }),
  );
  vi.stubGlobal('fetch', falskFetch);
  return kall;
}

/** Lar klokka gå `ms` millisekunder og løftene som venter, bli ferdige. */
const tid = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('hentAnleggsvar', () => {
  it('gir anlegget med ukene', async () => {
    const kall = stubFetch();
    const lofte = hentAnleggsvar('10560', new AbortController().signal);
    await tid();
    kall[0]?.svar(svar(200, ANLEGGSVAR));
    await expect(lofte).resolves.toEqual(ANLEGGSVAR);
    expect(kall.map(({ adresse }) => adresse)).toEqual([ADRESSE]);
  });

  it.each([
    ['404', () => svar(404, { detail: 'Fant ikke anlegget.' }), 'ukjent'],
    ['503', () => svar(503, {}), 'feil'],
    ['nettverksfeil', () => new TypeError('Failed to fetch'), 'feil'],
  ])('%s gir utfallet', async (_navn, lagSvar, utfall) => {
    const kall = stubFetch();
    const lofte = hentAnleggsvar('1', new AbortController().signal);
    await tid();
    kall[0]?.svar(lagSvar());
    await expect(lofte).resolves.toBe(utfall);
  });

  it('gir `avbrutt` når kallet avbrytes', async () => {
    const kall = stubFetch();
    const kontroller = new AbortController();
    const lofte = hentAnleggsvar('10560', kontroller.signal);
    await tid();
    kontroller.abort();
    await expect(lofte).resolves.toBe('avbrutt');
    expect(kall).toHaveLength(1);
  });

  it('gir `avbrutt` når svaret kommer etter at kallet er avbrutt', async () => {
    const kall = stubFetch(false);
    const kontroller = new AbortController();
    const lofte = hentAnleggsvar('10560', kontroller.signal);
    await tid();
    kontroller.abort();
    kall[0]?.svar(svar(200, ANLEGGSVAR));
    await expect(lofte).resolves.toBe('avbrutt');
  });
});

describe('hentUke', () => {
  it('spør etter prognosen for uka med en gang uten ventetid', async () => {
    const kall = stubFetch();
    const lofte = hentUke('10560', UKE_41, new AbortController().signal);
    await tid();
    expect(kall.map(({ adresse }) => adresse)).toEqual([prognose(UKE_41)]);
    kall[0]?.svar(svar(200, detaljsvar(UKE_41)));
    await expect(lofte).resolves.toEqual(detaljsvar(UKE_41));
  });

  it('spør først når ventetiden er ute', async () => {
    const kall = stubFetch();
    void hentUke('10560', { ar: 2026, uke: 30 }, new AbortController().signal, VENTETID_MS);
    await tid(VENTETID_MS - 1);
    expect(kall).toHaveLength(0);
    await tid(1);
    expect(kall.map(({ adresse }) => adresse)).toEqual(['/api/anlegg/10560/prognose?ar=2026&uke=30']);
  });

  it('spør ikke når kallet avbrytes mens det venter, og klokka er borte', async () => {
    const kall = stubFetch();
    const kontroller = new AbortController();
    const lofte = hentUke('10560', UKE_41, kontroller.signal, VENTETID_MS);
    await tid(VENTETID_MS - 1);
    kontroller.abort();
    await expect(lofte).resolves.toBe('avbrutt');
    await tid(VENTETID_MS);
    expect(kall).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('spør ikke når kallet alt er avbrutt', async () => {
    const kall = stubFetch();
    const kontroller = new AbortController();
    kontroller.abort();
    await expect(hentUke('10560', UKE_41, kontroller.signal)).resolves.toBe('avbrutt');
    expect(kall).toHaveLength(0);
  });

  it('gir `avbrutt` når kallet avbrytes mens svaret hentes', async () => {
    stubFetch();
    const kontroller = new AbortController();
    const lofte = hentUke('10560', UKE_41, kontroller.signal);
    await tid();
    kontroller.abort();
    await expect(lofte).resolves.toBe('avbrutt');
  });

  it('gir `avbrutt` når svaret kommer etter at kallet er avbrutt', async () => {
    const kall = stubFetch(false);
    const kontroller = new AbortController();
    const lofte = hentUke('10560', UKE_41, kontroller.signal);
    await tid();
    kontroller.abort();
    kall[0]?.svar(svar(200, detaljsvar(UKE_41)));
    await expect(lofte).resolves.toBe('avbrutt');
  });

  it.each([
    ['404', () => svar(404, { detail: 'Fant ikke anlegget.' }), 'ukjent'],
    ['422', () => svar(422, {}), 'feil'],
    ['nettverksfeil', () => new TypeError('Failed to fetch'), 'feil'],
  ])('%s gir utfallet', async (_navn, lagSvar, utfall) => {
    const kall = stubFetch();
    const lofte = hentUke('1', UKE_41, new AbortController().signal);
    await tid();
    kall[0]?.svar(lagSvar());
    await expect(lofte).resolves.toBe(utfall);
  });
});

describe('lagDetaljhenter', () => {
  /** En henter for anlegget 10560 med kallene, tilstandene den har vist, og `ukjent`. */
  function lagHenter(avbrytes = true) {
    const kall = stubFetch(avbrytes);
    const vist: Detaljtilstand[] = [];
    const ukjent = vi.fn();
    const henter = lagDetaljhenter('10560', (tilstand) => vist.push(tilstand), ukjent);
    const siste = () => vist.at(-1) ?? START;
    return { kall, vist, ukjent, henter, siste };
  }

  /** Starter og svarer på anlegget og standarduka. */
  async function startet(avbrytes = true) {
    const henter = lagHenter(avbrytes);
    henter.henter.start();
    await tid();
    henter.kall[0]?.svar(svar(200, ANLEGGSVAR));
    await tid();
    henter.kall[1]?.svar(svar(200, detaljsvar(UKE_42)));
    await tid();
    return henter;
  }

  it('henter anlegget og så standarduka, uten ventetid', async () => {
    const { kall, vist, henter } = lagHenter();
    henter.start();
    await tid();
    expect(kall.map(({ adresse }) => adresse)).toEqual([ADRESSE]);
    kall[0]?.svar(svar(200, ANLEGGSVAR));
    await tid();
    expect(kall.map(({ adresse }) => adresse)).toEqual([ADRESSE, prognose(UKE_42)]);
    expect(vist).toEqual([{ ...START, anlegg: ANLEGG, uker: ANLEGGSVAR.analyseuker, valgt: UKE_42 }]);
    kall[1]?.svar(svar(200, detaljsvar(UKE_42)));
    await tid();
    expect(vist.at(-1)).toEqual({
      anlegg: ANLEGG,
      uker: ANLEGGSVAR.analyseuker,
      valgt: UKE_42,
      svar: detaljsvar(UKE_42),
      laster: false,
      feilet: false,
    });
  });

  it('viser lastetilstanden med en gang et valg er gjort, og henter etter 300 ms', async () => {
    const { kall, henter, siste } = await startet();
    henter.velg({ ar: 2026, uke: 30 });
    expect(siste()).toMatchObject({ valgt: { ar: 2026, uke: 30 }, laster: true, svar: detaljsvar(UKE_42) });
    await tid(VENTETID_MS - 1);
    expect(kall).toHaveLength(2);
    await tid(1);
    expect(kall[2]?.adresse).toBe('/api/anlegg/10560/prognose?ar=2026&uke=30');
    kall[2]?.svar(svar(200, detaljsvar({ ar: 2026, uke: 30 })));
    await tid();
    expect(siste()).toMatchObject({ svar: detaljsvar({ ar: 2026, uke: 30 }), laster: false, feilet: false });
  });

  it('sender én forespørsel, for den siste uka, når uka endres flere ganger raskt', async () => {
    const { kall, henter, siste } = await startet();
    for (const uke of [41, 40, 39]) {
      henter.velg({ ar: 2026, uke });
      await tid(VENTETID_MS - 1);
    }
    expect(kall).toHaveLength(2);
    await tid(1);
    expect(kall.slice(2).map(({ adresse }) => adresse)).toEqual(['/api/anlegg/10560/prognose?ar=2026&uke=39']);
    kall[2]?.svar(svar(200, detaljsvar({ ar: 2026, uke: 39 })));
    await tid(VENTETID_MS);
    expect(kall).toHaveLength(3);
    expect(siste().svar).toEqual(detaljsvar({ ar: 2026, uke: 39 }));
  });

  it('avbryter kallet som er ute ved et nytt valg, og viser aldri den gamle uka', async () => {
    // Kallet svarer selv om det er avbrutt, så testen når sjekken etter `await`.
    const { kall, vist, henter, siste } = await startet(false);
    henter.velg({ ar: 2026, uke: 30 });
    await tid(VENTETID_MS);
    const gammelt = kall[2];
    henter.velg({ ar: 2026, uke: 25 });
    expect(gammelt?.signal.aborted).toBe(true);
    // Svaret for uke 30 kommer likevel, etter at kallet er avbrutt.
    gammelt?.svar(svar(200, detaljsvar({ ar: 2026, uke: 30 })));
    await tid(VENTETID_MS);
    kall[3]?.svar(svar(200, detaljsvar({ ar: 2026, uke: 25 })));
    await tid();
    expect(vist.map(({ svar: svaret }) => svaret?.analyseuke.uke)).not.toContain(30);
    expect(siste()).toMatchObject({ valgt: { ar: 2026, uke: 25 }, svar: detaljsvar({ ar: 2026, uke: 25 }), laster: false });
  });

  it('et valg mens standarduka hentes, avbryter den og henter den valgte uka etter ventetiden', async () => {
    const { kall, vist, henter, siste } = lagHenter(false);
    henter.start();
    await tid();
    kall[0]?.svar(svar(200, ANLEGGSVAR));
    await tid();
    henter.velg(UKE_41);
    expect(kall[1]?.signal.aborted).toBe(true);
    expect(siste()).toMatchObject({ valgt: UKE_41, svar: null, laster: true, feilet: false });
    kall[1]?.svar(svar(200, detaljsvar(UKE_42)));
    await tid(VENTETID_MS);
    expect(kall.slice(2).map(({ adresse }) => adresse)).toEqual([prognose(UKE_41)]);
    kall[2]?.svar(svar(200, detaljsvar(UKE_41)));
    await tid();
    expect(vist.map(({ svar: svaret }) => svaret?.analyseuke.uke)).not.toContain(42);
    expect(siste()).toMatchObject({ valgt: UKE_41, svar: detaljsvar(UKE_41), laster: false });
  });

  it('viser feilen ved bytte, beholder uka, og «Prøv igjen» henter den uten ventetid', async () => {
    const { kall, henter, siste } = await startet();
    henter.velg({ ar: 2026, uke: 30 });
    await tid(VENTETID_MS);
    kall[2]?.svar(svar(503, {}));
    await tid();
    expect(siste()).toMatchObject({ valgt: { ar: 2026, uke: 30 }, laster: false, feilet: true });
    henter.provIgjen();
    expect(siste()).toMatchObject({ laster: true, feilet: false });
    await tid();
    expect(kall[3]?.adresse).toBe('/api/anlegg/10560/prognose?ar=2026&uke=30');
    kall[3]?.svar(svar(200, detaljsvar({ ar: 2026, uke: 30 })));
    await tid();
    expect(siste()).toMatchObject({ svar: detaljsvar({ ar: 2026, uke: 30 }), laster: false, feilet: false });
  });

  it('et nytt valg etter en feil fjerner feilen og henter etter ventetiden', async () => {
    const { kall, henter, siste } = await startet();
    henter.velg({ ar: 2026, uke: 30 });
    await tid(VENTETID_MS);
    kall[2]?.svar(new TypeError('Failed to fetch'));
    await tid();
    henter.velg(UKE_41);
    expect(siste()).toMatchObject({ valgt: UKE_41, laster: true, feilet: false });
    await tid(VENTETID_MS);
    expect(kall[3]?.adresse).toBe(prognose(UKE_41));
  });

  it('404 ved bytte går til forsiden', async () => {
    const { kall, henter, ukjent } = await startet();
    henter.velg({ ar: 2026, uke: 30 });
    await tid(VENTETID_MS);
    kall[2]?.svar(svar(404, { detail: 'Fant ikke anlegget.' }));
    await tid();
    expect(ukjent).toHaveBeenCalledOnce();
  });

  it('404 på anlegget går til forsiden uten å vise noe', async () => {
    const { kall, vist, henter, ukjent } = lagHenter();
    henter.start();
    await tid();
    kall[0]?.svar(svar(404, { detail: 'Fant ikke anlegget.' }));
    await tid();
    expect(ukjent).toHaveBeenCalledOnce();
    expect(vist).toEqual([]);
    expect(kall).toHaveLength(1);
  });

  it('feil på anlegget gir feilen, og «Prøv igjen» henter anlegget og standarduka', async () => {
    const { kall, henter, siste } = lagHenter();
    henter.start();
    await tid();
    kall[0]?.svar(svar(503, {}));
    await tid();
    expect(siste()).toEqual({ ...START, laster: false, feilet: true });
    henter.provIgjen();
    await tid();
    kall[1]?.svar(svar(200, ANLEGGSVAR));
    await tid();
    expect(kall.map(({ adresse }) => adresse)).toEqual([ADRESSE, ADRESSE, prognose(UKE_42)]);
  });

  it('feil på standarduka viser anlegget og ukene med feilen', async () => {
    const { kall, henter, siste } = lagHenter();
    henter.start();
    await tid();
    kall[0]?.svar(svar(200, ANLEGGSVAR));
    await tid();
    kall[1]?.svar(svar(500, {}));
    await tid();
    expect(siste()).toMatchObject({ anlegg: ANLEGG, valgt: UKE_42, svar: null, laster: false, feilet: true });
  });

  it('`stopp` avbryter både ventetiden og kallet, og ingenting vises etterpå', async () => {
    const { kall, vist, henter } = await startet();
    henter.velg(UKE_41);
    const antall = vist.length;
    henter.stopp();
    await tid(VENTETID_MS);
    expect(kall).toHaveLength(2);
    expect(vist).toHaveLength(antall);

    const andre = lagHenter();
    andre.henter.start();
    await tid();
    andre.henter.stopp();
    expect(andre.kall[0]?.signal.aborted).toBe(true);
    andre.kall[0]?.svar(svar(200, ANLEGGSVAR));
    await tid();
    expect(andre.vist).toEqual([]);
  });
});

describe('opplastede data (Story 3.4)', () => {
  const UKE_2 = { ar: 2026, uke: 2 };
  const UKE_1 = { ar: 2026, uke: 1 };
  const UKE_52 = { ar: 2025, uke: 52 };
  const INFO = { lokalitetsnr: 10001, navn: 'Testvik', kommune: 'Hitra', fylke: 'Trøndelag' };
  const ANLEGGET: OpplastetAnlegg = {
    info: INFO,
    serie: { tellinger: [{ uke: UKE_52, verdi: 0.12 }, { uke: UKE_2, verdi: 0.31 }] },
    omrade_utledet: 'sor',
    omrade_tekst: 'Område: Trøndelag – grense som for sør',
    analyseuker: [UKE_2, UKE_1, UKE_52],
    standard_analyseuke: UKE_2,
  };
  const DATA: OpplastetData = { filnavn: 'gyldig_tre_anlegg.xlsx', anlegg: ANLEGGET, omrade: 'sor' };

  function opplastetSvar(uke: Uke): Detaljsvar {
    return { kilde: 'opplastet', anlegg: INFO, analyseuke: uke } as Detaljsvar;
  }

  /** Uka i bodyen til kallet, og at resten av bodyen er anlegget, serien og området. */
  function ukeIKallet(kall: Kall | undefined): Uke {
    expect(kall?.adresse).toBe('/api/prognose');
    expect(kall?.init?.method).toBe('POST');
    expect(kall?.init?.headers).toEqual({ 'Content-Type': 'application/json' });
    const kropp = JSON.parse(String(kall?.init?.body)) as ReturnType<typeof foresporsel>;
    expect(kropp).toEqual({ ...foresporsel(DATA, kropp.analyseuke), analyseuke: kropp.analyseuke });
    return kropp.analyseuke;
  }

  function lagHenter(avbrytes = true) {
    const kall = stubFetch(avbrytes);
    const vist: Detaljtilstand[] = [];
    const henter = lagDetaljhenter(DATA, (tilstand) => vist.push(tilstand));
    const siste = () => vist.at(-1) ?? starttilstand(DATA);
    return { kall, vist, henter, siste };
  }

  it('bodyen er anlegget, serien og området fra dataene, med uka', () => {
    expect(foresporsel(DATA, UKE_1)).toEqual({
      info: INFO,
      serie: ANLEGGET.serie,
      omrade: 'sor',
      analyseuke: UKE_1,
    });
  });

  it('starttilstanden har anlegget, ukene fra opplastingen og standarduka', () => {
    expect(starttilstand(DATA)).toEqual({
      ...START,
      anlegg: INFO,
      uker: [UKE_2, UKE_1, UKE_52],
      valgt: UKE_2,
    });
    expect(starttilstand('10560')).toBe(START);
  });

  it('henter bare prognosen for standarduka, med POST og uten GET /api/anlegg', async () => {
    const { kall, vist, henter, siste } = lagHenter();
    henter.start();
    await tid();
    expect(kall).toHaveLength(1);
    expect(ukeIKallet(kall[0])).toEqual(UKE_2);
    expect(vist).toEqual([]);
    kall[0]?.svar(svar(200, opplastetSvar(UKE_2)));
    await tid();
    expect(siste()).toEqual({ ...starttilstand(DATA), svar: opplastetSvar(UKE_2), laster: false });
    expect(kall.every(({ adresse }) => !adresse.startsWith('/api/anlegg'))).toBe(true);
  });

  it('en ny uke gir ny POST etter 300 ms, og kallet før avbrytes', async () => {
    const { kall, vist, henter, siste } = lagHenter(false);
    henter.start();
    await tid();
    kall[0]?.svar(svar(200, opplastetSvar(UKE_2)));
    await tid();
    henter.velg(UKE_1);
    expect(siste()).toMatchObject({ valgt: UKE_1, laster: true });
    await tid(VENTETID_MS - 1);
    expect(kall).toHaveLength(1);
    await tid(1);
    expect(ukeIKallet(kall[1])).toEqual(UKE_1);
    const gammelt = kall[1];
    henter.velg(UKE_52);
    expect(gammelt?.signal.aborted).toBe(true);
    gammelt?.svar(svar(200, opplastetSvar(UKE_1)));
    await tid(VENTETID_MS);
    expect(ukeIKallet(kall[2])).toEqual(UKE_52);
    kall[2]?.svar(svar(200, opplastetSvar(UKE_52)));
    await tid();
    expect(vist.map(({ svar: svaret }) => svaret?.analyseuke)).not.toContainEqual(UKE_1);
    expect(siste()).toMatchObject({ valgt: UKE_52, svar: opplastetSvar(UKE_52), laster: false, feilet: false });
  });

  it.each([
    ['5xx', () => svar(503, {})],
    ['422', () => svar(422, { detail: [] })],
    ['404', () => svar(404, { detail: 'Not Found' })],
    ['nettverksfeil', () => new TypeError('Failed to fetch')],
  ])('%s gir meldingen og «Prøv igjen», som henter uka på nytt uten ventetid', async (_navn, lagSvar) => {
    const { kall, henter, siste } = lagHenter();
    henter.start();
    await tid();
    kall[0]?.svar(lagSvar());
    await tid();
    expect(siste()).toEqual({ ...starttilstand(DATA), laster: false, feilet: true });
    henter.provIgjen();
    expect(siste()).toMatchObject({ laster: true, feilet: false });
    await tid();
    expect(kall).toHaveLength(2);
    expect(ukeIKallet(kall[1])).toEqual(UKE_2);
  });

  it('`hentUke` gir `feil` og ikke `ukjent` ved 404', async () => {
    const kall = stubFetch();
    const lofte = hentUke(DATA, UKE_1, new AbortController().signal);
    await tid();
    kall[0]?.svar(svar(404, { detail: 'Not Found' }));
    await expect(lofte).resolves.toBe('feil');
  });

  it('tidsavbrudd gir meldingen', async () => {
    const { kall, henter, siste } = lagHenter();
    henter.start();
    await tid(TIDSGRENSE_MS);
    expect(kall[0]?.signal.aborted).toBe(true);
    await tid();
    expect(siste()).toMatchObject({ laster: false, feilet: true });
  });

  it('`stopp` avbryter kallet, og ingenting vises etterpå', async () => {
    const { kall, vist, henter } = lagHenter();
    henter.start();
    await tid();
    henter.stopp();
    expect(kall[0]?.signal.aborted).toBe(true);
    await tid();
    expect(vist).toEqual([]);
  });
});
