/**
 * Grafene API-et svarer med for T5–T11 (tellingene er i backend/tests/data/api_t5_t12.json) og for
 * noen anlegg i datasettet, skrevet av fra svarene. `null` er det som mangler.
 */
import type { Graf, Uke } from '@/api/typer';

type Tall = number | null;

/** Grafen med punkter fra og med `forste`, uke for uke. `siste` er siste uke i året. */
function lagGraf(
  forste: Uke,
  malt: readonly Tall[],
  trend: readonly Tall[] | null,
  grense: readonly Tall[] | number | null,
  kryssing: Graf['kryssing'] = null,
  antall = 11,
  siste = 53,
): Graf {
  return {
    punkter: Array.from({ length: antall }, (_, nr) => {
      const uke = forste.uke + nr;
      return {
        uke: uke > siste ? { ar: forste.ar + 1, uke: uke - siste } : { ar: forste.ar, uke },
        malt: malt[nr] ?? null,
        trend: trend?.[nr] ?? null,
        grense: typeof grense === 'object' ? (grense?.[nr] ?? null) : grense,
      };
    }),
    kryssing,
  };
}

const i2026 = (uke: number): Uke => ({ ar: 2026, uke });

export type Eksempel = { graf: Graf; analyseuke: Uke };

export const T5: Eksempel = {
  analyseuke: i2026(34),
  graf: lagGraf(
    i2026(30),
    [0.06, 0.12, 0.18, 0.24, 0.3],
    [0.06, 0.12, 0.18, 0.24, 0.3, 0.36, 0.42, 0.48, 0.54, 0.6, 0.66],
    0.5,
    { uke: i2026(38), tekst: '! Følg med uke 38' },
  ),
};

export const T6: Eksempel = {
  analyseuke: i2026(14),
  graf: lagGraf(
    i2026(10),
    [0.1, 0.12, 0.14, 0.16, 0.18],
    [0.1, 0.12, 0.14, 0.16, 0.18, 0.2, 0.22, 0.24, 0.26, 0.28, 0.3],
    [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.2, 0.2, 0.2, 0.2, 0.2],
    { uke: i2026(16), tekst: '✕ Varsel uke 16' },
  ),
};

export const T7: Eksempel = {
  analyseuke: i2026(34),
  graf: lagGraf(i2026(30), [0.06, 0.12, 0.18, 0.24, 0.3], null, null),
};

export const T8: Eksempel = {
  analyseuke: i2026(40),
  graf: lagGraf(
    i2026(36),
    [0.2, null, 0.28, null, 0.36],
    [0.2, 0.24, 0.28, 0.32, 0.36, 0.4, 0.44, 0.48, 0.52, 0.56, 0.6],
    0.5,
    { uke: i2026(44), tekst: '! Følg med uke 44' },
  ),
};

export const T9: Eksempel = {
  analyseuke: i2026(40),
  graf: lagGraf(i2026(36), [null, null, 0.2, null, 0.3], null, 0.5),
};

/** T10 i uke 41: siste telling er i uka før analyseuka, så grafen har 12 uker, med prognose. */
export const T10_UKA_FOR: Eksempel = {
  analyseuke: i2026(41),
  graf: lagGraf(
    i2026(36),
    [0.2, null, 0.28, null, 0.36],
    [0.2, 0.24, 0.28, 0.32, 0.36, 0.4, 0.44, 0.48, 0.52, 0.56, 0.6, 0.64],
    0.5,
    { uke: i2026(44), tekst: '✕ Varsel uke 44' },
    12,
  ),
};

/** T10 i uke 42: ingen ny telling siden uke 40. */
export const T10_INGEN_NY: Eksempel = {
  analyseuke: i2026(42),
  graf: lagGraf(i2026(37), [null, 0.28, null, 0.36], null, 0.5, null, 12),
};

export const T11: Eksempel = {
  analyseuke: i2026(30),
  graf: lagGraf(i2026(26), [null, null, null, 0.3, 0.6], null, 0.5),
};

/** 12067 uke 42: tre tellinger på 0 og en trend som ender på 0. */
export const TELT_NULL: Eksempel = {
  analyseuke: i2026(42),
  graf: lagGraf(i2026(38), [0.08, 0.13, 0, 0, 0], [0.1, 0.07, 0.04, 0.01, 0, 0, 0, 0, 0, 0, 0], 0.5),
};

/** 15196 uke 42: ingen telling i tabellen eller analyseuka. Det er én uke mer før analyseuka. */
export const INGEN_TELLING: Eksempel = { analyseuke: i2026(42), graf: lagGraf(i2026(37), [], null, 0.5, null, 12) };

/** 11179 uke 34: tre grupper av uker som ikke er telt, den siste med analyseuka. */
export const TRE_GRUPPER: Eksempel = {
  analyseuke: i2026(34),
  graf: lagGraf(i2026(29), [null, 0.1, null, 0, null, null], null, 0.5, null, 12),
};

/** 15196 uke 18: grensen går ned til 0,2 og opp igjen. */
export const GRENSEN_OPP_IGJEN: Eksempel = {
  analyseuke: i2026(18),
  graf: lagGraf(
    i2026(14),
    [0.03, 0.27, 0.48, 0.05, 0.03],
    [0.22, 0.19, 0.17, 0.15, 0.13, 0.11, 0.08, 0.06, 0.04, 0.02, 0],
    [0.5, 0.5, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.5, 0.5, 0.5],
  ),
};

/** 11534 uke 38, 2025: det høyeste lusetallet i utvalget. */
export const HOYE_TALL: Eksempel = {
  analyseuke: { ar: 2025, uke: 38 },
  graf: lagGraf(
    { ar: 2025, uke: 34 },
    [8.3, 4.2, 3.77, 3.64, 0.26],
    [7.36, 5.7, 4.03, 2.37, 0.71, 0, 0, 0, 0, 0, 0],
    0.5,
  ),
};

/** 15196 uke 2: ukene 50, 2025 til 8, 2026. */
export const ARSSKIFTE: Eksempel = {
  analyseuke: i2026(2),
  graf: lagGraf(
    { ar: 2025, uke: 50 },
    [0.11, 0.14, 0.3, 0.36, 0],
    Array.from({ length: 11 }, () => 0.18),
    0.5,
    null,
    11,
    52,
  ),
};

/** 12022 uke 42: trenden er over grensen alt i analyseuka, men statusen sier uke 43. */
export const TREND_OVER_FOR: Eksempel = {
  analyseuke: i2026(42),
  graf: lagGraf(
    i2026(38),
    [0.1, 0.29, 0.49, 0.48, 0.42],
    [0.19, 0.27, 0.36, 0.44, 0.52, 0.61, 0.69, 0.77, 0.85, 0.94, 1.02],
    0.5,
    { uke: i2026(43), tekst: '✕ Varsel uke 43' },
  ),
};

/** 10410 uke 24: målte punkter, men ikke trenden, er i veien over den siste grensen. */
export const PUNKTER_I_VEIEN: Eksempel = {
  analyseuke: i2026(24),
  graf: lagGraf(
    i2026(20),
    [0.15, 0.18, 0.49, 0.43, 0.28],
    [0.2, 0.26, 0.31, 0.36, 0.41, 0.46, 0.51, 0.56, 0.61, 0.66, 0.71],
    [0.2, 0.2, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
    { uke: i2026(26), tekst: '✕ Varsel uke 26' },
  ),
};

/** Laget for testene, etter 11971 uke 10: grensen går ned til 0,2 bare i siste uke, der trenden møter den. */
export const VAARGRENSE_SIST: Eksempel = {
  analyseuke: i2026(10),
  graf: lagGraf(
    i2026(6),
    [0.1, 0.11, 0.12, 0.13, 0.14],
    Array.from({ length: 11 }, (_, nr) => 0.1 + nr / 75),
    [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.2],
    { uke: i2026(16), tekst: '! Følg med uke 16' },
  ),
};
