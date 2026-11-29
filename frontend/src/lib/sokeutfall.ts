/**
 * Utfallet av et søk på forsiden, som rene funksjoner, så logikken kan testes uten React.
 * `Anleggssok` viser utfallet, og `Treffliste` viser treffene.
 */
import type { AnleggInfo } from '@/api/typer';

/** Et treff som kan vises: treflisten lenker på lokalitetsnummeret. */
export type VisbartTreff = AnleggInfo & { lokalitetsnr: number };

/** Hva søket ga: treff, ingen treff for søketeksten, eller en feil. */
export type Utfall = { type: 'treff'; treff: VisbartTreff[] } | { type: 'ingen'; sok: string } | { type: 'feil' };

/**
 * Treffene som kan vises. Et treff uten lokalitetsnummer har ingen detaljside og vises ikke.
 * De innebygde dataene har ingen slike, men `AnleggInfo` tillater det.
 */
export function visbareTreff(treff: readonly AnleggInfo[]): VisbartTreff[] {
  return treff.filter((anlegg): anlegg is VisbartTreff => anlegg.lokalitetsnr !== null);
}

/** Utfallet av svaret for søketeksten `sok`. Uten treff som kan vises, blir det «ingen». */
export function utfallAvSvar(svar: readonly AnleggInfo[], sok: string): Utfall {
  const treff = visbareTreff(svar);
  return treff.length > 0 ? { type: 'treff', treff } : { type: 'ingen', sok };
}

/**
 * Utfallet av en feil fra søket, eller `null` når kallet er avbrutt. Et avbrutt kall er
 * erstattet av et nytt søk og skal ikke vises, uansett hvilken feil det ga. Alle andre feil,
 * som `ApiFeil` ved 5xx og `TypeError` ved nettverksfeil, gir den generelle meldingen.
 */
export function utfallAvFeil(feil: unknown, signal: AbortSignal): Utfall | null {
  if (signal.aborted || (feil instanceof DOMException && feil.name === 'AbortError')) {
    return null;
  }
  return { type: 'feil' };
}
