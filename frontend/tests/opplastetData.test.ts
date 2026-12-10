/**
 * Opplastede data i minnet (`lib/opplastetData.ts`, AD-15, FR26, NFR6): `sett`, `hent` og `tom`, at
 * ingenting havner i nettleserlagring, og hvilke adresser som er detaljsiden for opplastede data.
 * At dataene overlever dobbel montering i React Strict Mode, og at lytteren og skjemaet tømmer dem,
 * er i `opplastetkobling.test.tsx` og `opplastingskobling.test.tsx`.
 */
import { readFileSync } from 'node:fs';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  erOpplastet,
  erOpplastetAdresse,
  hent,
  OPPLASTET_ADRESSE,
  type OpplastetData,
  sett,
  tom,
} from '@/lib/opplastetData';

import { NORDVIK, TESTVIK } from './opplastingsdata';

const DATA: OpplastetData = { filnavn: 'gyldig_tre_anlegg.xlsx', anlegg: TESTVIK, omrade: 'sor' };

beforeEach(() => {
  tom();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sett, hent og tom', () => {
  it('er tomt fra start', () => {
    expect(hent()).toBeNull();
  });

  it('gir dataene som ble satt, også når de leses flere ganger', () => {
    sett(DATA);
    expect(hent()).toBe(DATA);
    expect(hent()).toBe(DATA);
  });

  it('erstatter dataene ved en ny `sett`', () => {
    sett(DATA);
    const nye: OpplastetData = { filnavn: 'ny.xlsx', anlegg: NORDVIK, omrade: 'nord' };
    sett(nye);
    expect(hent()).toBe(nye);
  });

  it('tømmer dataene, også når de alt er tomme', () => {
    sett(DATA);
    tom();
    expect(hent()).toBeNull();
    tom();
    expect(hent()).toBeNull();
  });
});

describe('ingen nettleserlagring (NFR6)', () => {
  /** Lagringene i nettleseren, der hvert kall feiler testen. */
  function lagringSomFeiler() {
    const brukt: string[] = [];
    const lagring = (navn: string) =>
      new Proxy(
        {},
        {
          get: (_mal, egenskap) => {
            brukt.push(`${navn}.${String(egenskap)}`);
            return () => undefined;
          },
        },
      );
    vi.stubGlobal('localStorage', lagring('localStorage'));
    vi.stubGlobal('sessionStorage', lagring('sessionStorage'));
    vi.stubGlobal('indexedDB', lagring('indexedDB'));
    vi.stubGlobal('document', lagring('document'));
    return brukt;
  }

  it('sett, hent og tom bruker verken localStorage, sessionStorage, IndexedDB eller informasjonskapsler', () => {
    const brukt = lagringSomFeiler();
    sett(DATA);
    hent();
    tom();
    expect(brukt).toEqual([]);
  });

  it('modulen nevner ingen lagring i nettleseren', () => {
    const kode = readFileSync(new URL('../src/lib/opplastetData.ts', import.meta.url), 'utf8');
    // Kommentarene nevner lagringene ved navn, så bare koden sjekkes.
    const utenKommentarer = kode.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(utenKommentarer).not.toMatch(/localStorage|sessionStorage|indexedDB|cookie|caches|navigator/i);
  });
});

describe('adressen', () => {
  it('er `/anlegg/?opplastet=1`', () => {
    expect(OPPLASTET_ADRESSE).toBe('/anlegg/?opplastet=1');
    expect(erOpplastetAdresse(OPPLASTET_ADRESSE)).toBe(true);
  });

  it.each([
    ['/anlegg/?opplastet=1', true],
    ['/anlegg?opplastet=1', true],
    ['/anlegg/?opplastet=1&nr=12594', true],
    ['/anlegg/?nr=12594&opplastet=1', true],
    ['/anlegg/?opplastet=0', false],
    ['/anlegg/?opplastet=true', false],
    ['/anlegg/?nr=12594', false],
    ['/anlegg/?', false],
    ['/?opplastet=1', false],
    ['/opplasting/?opplastet=1', false],
    ['/opplasting/?', false],
    ['/?sok=Breidvika', false],
    ['/?', false],
  ])('%s er detaljsiden for opplastede data: %s', (adresse, svar) => {
    expect(erOpplastetAdresse(adresse)).toBe(svar);
  });

  it('`erOpplastet` leser bare `opplastet=1` i søket', () => {
    expect(erOpplastet(new URLSearchParams('opplastet=1'))).toBe(true);
    expect(erOpplastet(new URLSearchParams('opplastet=1&opplastet=0'))).toBe(true);
    expect(erOpplastet(new URLSearchParams('nr=1'))).toBe(false);
  });
});
