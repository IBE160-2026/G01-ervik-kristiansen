/**
 * Utfallet av et søk på forsiden (`lib/sokeutfall.ts`): svar til treff eller ingen treff, og
 * feil til den generelle meldingen, men ingenting for et avbrutt kall.
 */
import { describe, expect, it } from 'vitest';

import type { AnleggInfo } from '@/api/typer';
import { utfallAvFeil, utfallAvSvar, visbareTreff } from '@/lib/sokeutfall';

const LANGHOLMEN: AnleggInfo = { lokalitetsnr: 11116, navn: 'Langholmen', kommune: 'Gildeskål', fylke: 'Nordland' };
const UTEN_NUMMER: AnleggInfo = { lokalitetsnr: null, navn: 'Opplastet', kommune: null, fylke: null };
const UTEN_NAVN: AnleggInfo = { lokalitetsnr: 3877, navn: null, kommune: null, fylke: null };

function aktivtSignal(): AbortSignal {
  return new AbortController().signal;
}

function avbruttSignal(): AbortSignal {
  const kontroller = new AbortController();
  kontroller.abort();
  return kontroller.signal;
}

describe('visbareTreff', () => {
  it('beholder treff med lokalitetsnummer, også uten navn, i samme rekkefølge', () => {
    expect(visbareTreff([UTEN_NAVN, LANGHOLMEN])).toEqual([UTEN_NAVN, LANGHOLMEN]);
  });

  it('tar bort treff uten lokalitetsnummer', () => {
    expect(visbareTreff([UTEN_NUMMER, LANGHOLMEN, UTEN_NUMMER])).toEqual([LANGHOLMEN]);
  });
});

describe('utfallAvSvar', () => {
  it('gir treffene når svaret har anlegg', () => {
    expect(utfallAvSvar([LANGHOLMEN, UTEN_NAVN], 'lang')).toEqual({ type: 'treff', treff: [LANGHOLMEN, UTEN_NAVN] });
  });

  it('gir treffene uten dem som mangler lokalitetsnummer', () => {
    expect(utfallAvSvar([UTEN_NUMMER, LANGHOLMEN], 'lang')).toEqual({ type: 'treff', treff: [LANGHOLMEN] });
  });

  it('gir ingen treff med søketeksten for en tom liste', () => {
    expect(utfallAvSvar([], 'langvik')).toEqual({ type: 'ingen', sok: 'langvik' });
  });

  it('gir ingen treff når ingen av treffene har lokalitetsnummer', () => {
    expect(utfallAvSvar([UTEN_NUMMER], 'opplastet')).toEqual({ type: 'ingen', sok: 'opplastet' });
  });
});

describe('utfallAvFeil', () => {
  it('gir ingenting når signalet er avbrutt', () => {
    expect(utfallAvFeil(avbruttSignal())).toBeNull();
  });

  it('gir den generelle feilen når signalet ikke er avbrutt, også når tiden er ute', () => {
    expect(utfallAvFeil(aktivtSignal())).toEqual({ type: 'feil' });
  });
});
