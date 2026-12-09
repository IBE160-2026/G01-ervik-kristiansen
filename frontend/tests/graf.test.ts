/** Plasseringen i grafen (`lib/graf.ts`): skala, punkter, linjer, trapp, etiketter og kryssing. */
import { describe, expect, it } from 'vitest';

import type { Grafpunkt } from '@/api/typer';
import { lagGrafplan, skala, type Sted } from '@/lib/graf';

import {
  ARSSKIFTE,
  type Eksempel,
  GRENSEN_OPP_IGJEN,
  HOYE_TALL,
  INGEN_TELLING,
  PUNKTER_I_VEIEN,
  T10_INGEN_NY,
  T10_UKA_FOR,
  T11,
  T5,
  T6,
  T7,
  T8,
  T9,
  TELT_NULL,
  TRE_GRUPPER,
  TREND_OVER_FOR,
  VAARGRENSE_SIST,
} from './grafer';

const plan = ({ graf, analyseuke }: Eksempel) => lagGrafplan(graf, analyseuke);

/** Midten av kolonnen til uka, i prosent. */
function midt({ graf }: Eksempel, uke: number): number {
  const nr = graf.punkter.findIndex((punkt) => punkt.uke.uke === uke);
  expect(nr).toBeGreaterThanOrEqual(0);
  return ((nr + 0.5) / graf.punkter.length) * 100;
}

/** Plassen og midten av feltet til hver «ikke telt», i uker fra venstre kant. */
function ikkeTelt(eksempel: Eksempel) {
  const { ikkeTeltGrupper, ukebredde } = plan(eksempel);
  return ikkeTeltGrupper.map(({ fra, plass, hevet }) => [
    Number((fra / ukebredde + (plass === 'venstre' ? 0 : plass === 'midt' ? 1.5 : 3)).toFixed(6)),
    plass,
    hevet,
  ]);
}

/** Verdien ved et sted, regnet tilbake fra prosentene. */
function verdi(eksempel: Eksempel, sted: Sted): number {
  return Number(((1 - sted.y / 100) * plan(eksempel).skala.topp).toFixed(6));
}

const punkt = (malt: number | null): Grafpunkt => ({ uke: { ar: 2026, uke: 1 }, malt, trend: null, grense: 0.5 });

describe('skalaen på y-aksen', () => {
  it.each([
    [null, 0.6, [0.6, 0.4, 0.2, 0]],
    [0.6, 0.6, [0.6, 0.4, 0.2, 0]],
    [0.61, 0.8, [0.8, 0.6, 0.4, 0.2, 0]],
    [1, 1, [1, 0.8, 0.6, 0.4, 0.2, 0]],
    [1.01, 1.5, [1.5, 1, 0.5, 0]],
    [2.5, 2.5, [2.5, 2, 1.5, 1, 0.5, 0]],
    [2.51, 3, [3, 2, 1, 0]],
    [5, 5, [5, 4, 3, 2, 1, 0]],
    [5.1, 6, [6, 4, 2, 0]],
    [8.3, 10, [10, 8, 6, 4, 2, 0]],
    [10.1, 15, [15, 10, 5, 0]],
    [25, 25, [25, 20, 15, 10, 5, 0]],
    // Over 25 fortsetter stegene med 10, 20, 50, 100 … (avgjort 2026-12-08).
    [25.01, 30, [30, 20, 10, 0]],
    [50, 50, [50, 40, 30, 20, 10, 0]],
    [50.1, 60, [60, 40, 20, 0]],
    [100, 100, [100, 80, 60, 40, 20, 0]],
    [100.5, 150, [150, 100, 50, 0]],
    [250, 250, [250, 200, 150, 100, 50, 0]],
    [450, 500, [500, 400, 300, 200, 100, 0]],
    [1234, 1500, [1500, 1000, 500, 0]],
    [99999, 100000, [100000, 80000, 60000, 40000, 20000, 0]],
  ])('høyeste verdi %s gir toppen %d', (hoyest, topp, verdier) => {
    expect(skala([punkt(hoyest)])).toEqual({ topp, verdier });
  });

  it('har 3 til 5 steg, og toppen har plass til den høyeste verdien', () => {
    const verdier = [0, 0.33, 0.61, 1, 1.01, 2.6, 9.99, 25, 25.5, 31, 77, 101, 499, 501, 7777, 1e6, 3.3e12, 9.99e25];
    for (const hoyest of verdier) {
      const { topp, verdier: linjer } = skala([punkt(hoyest)]);
      expect(linjer.length - 1, String(hoyest)).toBeLessThanOrEqual(5);
      expect(linjer.length - 1, String(hoyest)).toBeGreaterThanOrEqual(3);
      expect(topp, String(hoyest)).toBeGreaterThanOrEqual(hoyest);
      expect(linjer.at(-1)).toBe(0);
    }
  });

  it('går til minst 0,6 også når alle verdiene er lave', () => {
    expect(skala([{ ...punkt(0.1), grense: 0.2 }])).toEqual({ topp: 0.6, verdier: [0.6, 0.4, 0.2, 0] });
    expect(skala([{ ...punkt(null), grense: null }]).topp).toBe(0.6);
  });

  it('har plass til trenden og grensen også', () => {
    const uten = punkt(null);
    expect(skala([{ ...uten, trend: 0.9 }]).topp).toBe(1);
    expect(skala([{ ...uten, grense: 0.7 }]).topp).toBe(0.8);
  });
});

describe('ukene', () => {
  it('har like brede kolonner, én analyseuke og annenhver uke på mobil, alltid med analyseuka', () => {
    const { uker, analysex } = plan(T5);
    expect(uker.map(({ uke }) => uke.uke)).toEqual([30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40]);
    expect(uker.filter(({ analyseuke }) => analyseuke).map(({ uke }) => uke.uke)).toEqual([34]);
    expect(uker.filter(({ paaMobil }) => paaMobil).map(({ uke }) => uke.uke)).toEqual([30, 32, 34, 36, 38, 40]);
    expect(uker[0]?.x).toBeCloseTo(100 / 22);
    expect(uker[10]?.x).toBeCloseTo(100 - 100 / 22);
    expect(analysex).toBe(midt(T5, 34));
  });

  it('12 uker: analyseuka er med på mobil', () => {
    const { uker } = plan(INGEN_TELLING);
    expect(uker).toHaveLength(12);
    expect(uker.filter(({ paaMobil }) => paaMobil).map(({ uke }) => uke.uke)).toEqual([38, 40, 42, 44, 46, 48]);
  });

  it('har året, eller begge årene ved årsskiftet', () => {
    expect(plan(T5).ar).toBe('2026');
    expect(plan(ARSSKIFTE).ar).toBe('2025–2026');
    expect(plan(ARSSKIFTE).uker.find(({ analyseuke }) => analyseuke)?.uke).toEqual({ ar: 2026, uke: 2 });
  });

  it('skiller samme ukenummer i to år', () => {
    const punkter = [2025, 2026].map((ar) => ({ ...punkt(0.1), uke: { ar, uke: 1 } }));
    const { uker } = lagGrafplan({ punkter, kryssing: null }, { ar: 2026, uke: 1 });
    expect(uker.map(({ analyseuke }) => analyseuke)).toEqual([false, true]);
  });
});

describe('målte lusetall', () => {
  it('T5: fem punkter på riktig uke og høyde, med linje mellom alle', () => {
    const { malte, maltelinjer, ikkeTelte, ikkeTeltGrupper } = plan(T5);
    expect(malte.map(({ x }) => x)).toEqual([30, 31, 32, 33, 34].map((uke) => midt(T5, uke)));
    expect(malte.map((sted) => verdi(T5, sted))).toEqual([0.06, 0.12, 0.18, 0.24, 0.3]);
    expect(maltelinjer).toEqual([0, 1, 2, 3].map((nr) => [malte[nr], malte[nr + 1]]));
    expect(ikkeTelte).toEqual([]);
    expect(ikkeTeltGrupper).toEqual([]);
  });

  it('T8: hull i uke 37 og 39, ingen linje over hullet og ingen verdi 0', () => {
    const { malte, maltelinjer, ikkeTelte, ikkeTeltGrupper } = plan(T8);
    expect(malte.map((sted) => verdi(T8, sted))).toEqual([0.2, 0.28, 0.36]);
    expect(maltelinjer).toEqual([]);
    expect(ikkeTelte).toEqual([midt(T8, 37), midt(T8, 39)]);
    expect(ikkeTeltGrupper).toHaveLength(2);
  });

  it('telt null er et punkt på 0 og ikke et hull', () => {
    const { malte, maltelinjer, ikkeTelte } = plan(TELT_NULL);
    expect(malte.map((sted) => verdi(TELT_NULL, sted))).toEqual([0.08, 0.13, 0, 0, 0]);
    expect(malte[2]?.y).toBe(100);
    expect(maltelinjer).toHaveLength(4);
    expect(ikkeTelte).toEqual([]);
  });

  it('T11: to tellinger, og ett samlet «ikke telt» for uke 26–28', () => {
    const { malte, maltelinjer, ikkeTelte } = plan(T11);
    expect(malte.map(({ x }) => x)).toEqual([midt(T11, 29), midt(T11, 30)]);
    expect(maltelinjer).toHaveLength(1);
    expect(ikkeTelte).toHaveLength(3);
    expect(ikkeTelt(T11)).toEqual([[1.5, 'midt', false]]);
  });

  it('ingen telling: alle ukene til og med analyseuka er hule, i én gruppe', () => {
    const { malte, ikkeTelte } = plan(INGEN_TELLING);
    expect(malte).toEqual([]);
    expect(ikkeTelte).toEqual([37, 38, 39, 40, 41, 42].map((uke) => midt(INGEN_TELLING, uke)));
    expect(ikkeTelt(INGEN_TELLING)).toEqual([[3, 'midt', false]]);
  });

  it('T10 uke 41: uke 37, 39 og analyseuka er hule', () => {
    const { malte, ikkeTelte } = plan(T10_UKA_FOR);
    expect(malte.map(({ x }) => x)).toEqual([36, 38, 40].map((uke) => midt(T10_UKA_FOR, uke)));
    expect(ikkeTelte).toEqual([37, 39, 41].map((uke) => midt(T10_UKA_FOR, uke)));
  });

  it('har bredden på en uke i prosent', () => {
    expect(plan(T5).ukebredde).toBeCloseTo(100 / 11);
    expect(plan(TRE_GRUPPER).ukebredde).toBeCloseTo(100 / 12);
  });
});

describe('etiketten «ikke telt»', () => {
  it('står midt over gruppen, og annenhver er hevet', () => {
    expect(ikkeTelt(T8)).toEqual([
      [1.5, 'midt', false],
      [3.5, 'midt', true],
    ]);
  });

  it('begynner ved venstre kant i den første uka, og står midt over analyseuka uten kryssing', () => {
    expect(ikkeTelt(TRE_GRUPPER)).toEqual([
      [0, 'venstre', false],
      [2.5, 'midt', true],
      [5, 'midt', false],
    ]);
    expect(ikkeTelt(T10_INGEN_NY)).toEqual([
      [0, 'venstre', false],
      [2.5, 'midt', true],
      [5, 'midt', false],
    ]);
  });

  it('slutter ved analyseuka når kryssingsetiketten står på den andre siden', () => {
    expect(ikkeTelt(T10_UKA_FOR)).toEqual([
      [1.5, 'midt', false],
      [3.5, 'midt', true],
      [5.5, 'hoyre', false],
    ]);
  });

  it('er hevet når et målt punkt er i veien nederst, og de andre følger med', () => {
    const med = (malt: (number | null)[]): Eksempel => ({
      ...T8,
      graf: { ...T8.graf, punkter: T8.graf.punkter.map((gammelt, nr) => ({ ...gammelt, malt: malt[nr] ?? null })) },
    });
    expect(ikkeTelt(med([0.3, null, 0.3, 0.3, 0.3]))).toEqual([[1.5, 'midt', false]]);
    expect(ikkeTelt(med([0.06, null, 0.3, 0.3, 0.3]))).toEqual([[1.5, 'midt', true]]);
    expect(ikkeTelt(med([0.06, null, 0.3, null, 0.3]))).toEqual([
      [1.5, 'midt', true],
      [3.5, 'midt', false],
    ]);
    expect(ikkeTelt(med([0.06, null, 0.15, 0.15, 0.15]))).toEqual([[1.5, 'midt', false]]);
    // Punktene i uke 36 og 40 er for langt unna uke 38 til å være i veien.
    expect(ikkeTelt(med([0.06, 0.3, null, 0.3, 0.06]))).toEqual([[2.5, 'midt', false]]);
  });
});

describe('trenden', () => {
  it('T5: hel til og med uke 34, og prognose fra uke 34 til 40', () => {
    const { trend } = plan(T5);
    expect(trend?.historie.map(({ x }) => x)).toEqual([30, 31, 32, 33, 34].map((uke) => midt(T5, uke)));
    expect(trend?.prognose.map(({ x }) => x)).toEqual([34, 35, 36, 37, 38, 39, 40].map((uke) => midt(T5, uke)));
    expect(trend?.prognose.map((sted) => verdi(T5, sted))).toEqual([0.3, 0.36, 0.42, 0.48, 0.54, 0.6, 0.66]);
  });

  it('T10 uke 41: hel til og med analyseuka, også når den ikke er telt', () => {
    const { trend } = plan(T10_UKA_FOR);
    expect(trend?.historie.map(({ x }) => x)).toEqual([36, 37, 38, 39, 40, 41].map((uke) => midt(T10_UKA_FOR, uke)));
    expect(trend?.prognose.map(({ x }) => x)).toEqual(
      [41, 42, 43, 44, 45, 46, 47].map((uke) => midt(T10_UKA_FOR, uke)),
    );
  });

  it('har med ukene der trenden er 0', () => {
    const { trend } = plan(TELT_NULL);
    expect(trend?.historie.map((sted) => verdi(TELT_NULL, sted))).toEqual([0.1, 0.07, 0.04, 0.01, 0]);
    expect(trend?.prognose.map((sted) => verdi(TELT_NULL, sted))).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });

  it.each([
    ['T7', T7],
    ['T9', T9],
    ['T10 uke 42', T10_INGEN_NY],
    ['T11', T11],
    ['ingen telling', INGEN_TELLING],
  ])('%s: ingen trend og ingen kryssing', (_navn, eksempel) => {
    expect(plan(eksempel).trend).toBeNull();
    expect(plan(eksempel).kryssing).toBeNull();
  });
});

describe('grensen', () => {
  it('T5: flat linje over hele plottet', () => {
    const { grense } = plan(T5);
    expect(grense.map(({ x }) => x)).toEqual([0, 100]);
    expect(grense.map((sted) => verdi(T5, sted))).toEqual([0.5, 0.5]);
  });

  it('T6: trapp fra 0,5 til 0,2 midt mellom uke 15 og 16', () => {
    const { grense } = plan(T6);
    expect(grense.map((sted) => verdi(T6, sted))).toEqual([0.5, 0.5, 0.2, 0.2]);
    const steg = (midt(T6, 15) + midt(T6, 16)) / 2;
    expect(grense[0]?.x).toBe(0);
    expect(grense[1]?.x).toBeCloseTo(steg);
    expect(grense[2]?.x).toBe(grense[1]?.x);
    expect(grense[3]?.x).toBe(100);
  });

  it('T6: én etikett per grenseverdi, på sin egen del', () => {
    const { grense, grenseetiketter } = plan(T6);
    expect(grenseetiketter.map((etikett) => [etikett.verdi, verdi(T6, etikett)])).toEqual([
      [0.5, 0.5],
      [0.2, 0.2],
    ]);
    expect(grenseetiketter[0]).toMatchObject({ x: grense[1]?.x, start: false });
    // Trenden går gjennom plassen over 0,2, så etiketten står under.
    expect(grenseetiketter[1]).toMatchObject({ x: 100, start: false, under: true });
  });

  it('grensen opp igjen: tre trinn, men bare to etiketter, med 0,5 på den siste delen', () => {
    const { grense, grenseetiketter } = plan(GRENSEN_OPP_IGJEN);
    expect(grense.map((sted) => verdi(GRENSEN_OPP_IGJEN, sted))).toEqual([0.5, 0.5, 0.2, 0.2, 0.5, 0.5]);
    expect(grenseetiketter.map((etikett) => etikett.verdi)).toEqual([0.2, 0.5]);
    expect(grenseetiketter[1]).toMatchObject({ x: 100, start: false });
  });

  it('T7: ingen grenselinje og ingen etikett', () => {
    expect(plan(T7).grense).toEqual([]);
    expect(plan(T7).grenseetiketter).toEqual([]);
  });

  it('etiketten står sist når det er plass, og først når trenden krysser grensen der', () => {
    expect(plan(TELT_NULL).grenseetiketter).toMatchObject([{ x: 100, start: false }]);
    expect(plan(T8).grenseetiketter).toMatchObject([{ x: 0, start: true }]);
  });

  it('etiketten unngår «ikke telt» og kryssingsetiketten når grensen er lav på aksen', () => {
    const hoyt = (malt: (number | null)[], kryssing: boolean): Eksempel => ({
      analyseuke: { ar: 2026, uke: 34 },
      graf: {
        punkter: T5.graf.punkter.map(({ uke }, nr) => ({ uke, malt: malt[nr] ?? null, trend: null, grense: 0.5 })),
        kryssing: kryssing ? { uke: { ar: 2026, uke: 38 }, tekst: '✕ Varsel uke 38' } : null,
      },
    });
    const telt = [4, 4, 4, 4, 4];
    expect(plan(hoyt(telt, false)).grenseetiketter).toMatchObject([{ start: false }]);
    expect(plan(hoyt(telt, true)).grenseetiketter).toMatchObject([{ start: true }]);
    expect(plan(hoyt([null, null, null, 4, 4], true)).grenseetiketter).toMatchObject([{ start: false }]);
  });

  it('etiketten står under linja når markøren er der den ellers ville stått', () => {
    const { graf, analyseuke } = VAARGRENSE_SIST;
    const { punkter, kryssing } = graf;
    const hos = (endret: Eksempel['graf']) => lagGrafplan(endret, analyseuke).grenseetiketter;
    expect(hos({ punkter, kryssing })).toMatchObject([
      { verdi: 0.5, under: false },
      { verdi: 0.2, start: false, under: true },
    ]);
  });

  it('etiketten står ikke under linja når det er for lite plass over x-aksen', () => {
    const { graf, analyseuke } = VAARGRENSE_SIST;
    const med = (forste: number) => {
      const punkter = graf.punkter.map((gammelt, nr) => ({ ...gammelt, malt: nr === 0 ? forste : null, trend: null }));
      return lagGrafplan({ punkter, kryssing: null }, analyseuke).grenseetiketter[1];
    };
    expect(med(0.1)).toMatchObject({ verdi: 0.2, under: true });
    expect(med(1.2)).toMatchObject({ verdi: 0.2, under: false });
  });

  it('etiketten viker for målte punkter, også når trenden ikke er i veien', () => {
    expect(plan(PUNKTER_I_VEIEN).grenseetiketter.find((etikett) => etikett.verdi === 0.5)).toMatchObject({
      start: false,
      under: true,
    });
  });

  it('etiketten på en smal del står på den siden av linja der trinnet ikke går gjennom den', () => {
    const smal = (lav: boolean) => {
      const punkter = T11.graf.punkter.map((gammelt, nr) => ({
        ...gammelt,
        malt: null,
        grense: (nr === 10) === lav ? 0.2 : 0.5,
      }));
      return lagGrafplan({ punkter, kryssing: null }, T11.analyseuke).grenseetiketter;
    };
    expect(smal(true).find((etikett) => etikett.verdi === 0.2)).toMatchObject({ start: false, under: true });
    expect(smal(false).find((etikett) => etikett.verdi === 0.5)).toMatchObject({ start: false, under: false });
  });

  it('etiketten begynner aldri etter midten og slutter aldri før den', () => {
    for (let steg = 1; steg < 11; steg += 1) {
      const punkter = T5.graf.punkter.map((gammelt, nr) => ({ ...gammelt, grense: nr < steg ? 0.5 : 0.2 }));
      const etiketter = lagGrafplan({ punkter, kryssing: null }, T5.analyseuke).grenseetiketter;
      expect(etiketter).toHaveLength(2);
      for (const { x, start } of etiketter) {
        expect(start ? x < 50 : x >= 50).toBe(true);
      }
    }
  });
});

describe('kryssingen', () => {
  it.each([
    ['T5', T5, 38, 0.54],
    ['T6', T6, 16, 0.22],
    ['T8', T8, 44, 0.52],
    ['T10 uke 41', T10_UKA_FOR, 44, 0.52],
    ['trenden over grensen alt i analyseuka', TREND_OVER_FOR, 43, 0.61],
  ])('%s: står på trendlinja i kryssingsuka', (_navn, eksempel, uke, trend) => {
    const { kryssing, trend: linje } = plan(eksempel);
    expect(kryssing?.x).toBe(midt(eksempel, uke));
    expect(kryssing && verdi(eksempel, kryssing)).toBe(trend);
    expect(kryssing?.tekst).toBe(eksempel.graf.kryssing?.tekst);
    expect(linje?.prognose).toContainEqual({ x: kryssing?.x, y: kryssing?.y });
  });

  it('andelen går fra 0 i første uke etter analyseuka til 1 i den siste', () => {
    const andel = (uke: number) =>
      lagGrafplan({ ...T5.graf, kryssing: { uke: { ar: 2026, uke }, tekst: '! Følg med' } }, T5.analyseuke).kryssing
        ?.andel;
    expect([35, 36, 37, 38, 39, 40].map(andel)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
    // T10 uke 41: uke 42 er den første, uke 47 den siste og uke 44 den tredje av seks.
    expect(plan(T10_UKA_FOR).kryssing?.andel).toBe(0.4);
  });

  it('etiketten står over markøren bare når markøren er nederst på aksen', () => {
    expect(plan(T5).kryssing?.over).toBe(false);
    expect(plan(T6).kryssing?.over).toBe(false);
    const punkter = T6.graf.punkter.map((gammelt, nr) => (nr === 0 ? { ...gammelt, malt: 4.1 } : gammelt));
    expect(lagGrafplan({ ...T6.graf, punkter }, T6.analyseuke).kryssing?.over).toBe(true);
  });
});

it('alle stedene er inne i plottet', () => {
  const alle = [
    ...[T5, T6, T7, T8, T9, T10_UKA_FOR, T10_INGEN_NY, T11, TELT_NULL, INGEN_TELLING, TRE_GRUPPER],
    ...[GRENSEN_OPP_IGJEN, HOYE_TALL, ARSSKIFTE, TREND_OVER_FOR, PUNKTER_I_VEIEN, VAARGRENSE_SIST],
  ];
  for (const eksempel of alle) {
    const { malte, maltelinjer, grense, trend, kryssing, grenseetiketter, ikkeTelte, analysex } = plan(eksempel);
    const linjer = [...maltelinjer.flat(), ...grense, ...(trend?.historie ?? []), ...(trend?.prognose ?? [])];
    const merker = [...ikkeTelte, analysex].map((x) => ({ x, y: 100 }));
    for (const { x, y } of [...malte, ...linjer, ...grenseetiketter, ...merker, ...(kryssing === null ? [] : [kryssing])]) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    }
  }
});
