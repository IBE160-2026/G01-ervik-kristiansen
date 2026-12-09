/**
 * Tekstformat for lusetall og uker (AD-6, NFR5), som `format_lus` og `format_uke` i
 * `backend/src/marin/kjerne/formatering.py`. Begge testes mot vektorene i
 * `backend/tests/data/format.json`, grensen i grafen også. Statustekstene skriver kjernen selv.
 * Navnet og stedslinja i treflisten og på detaljsiden lages med `formatNavn` og `formatSted`.
 */
import type { AnleggInfo, Uke } from '@/api/typer';
import { tekster } from '@/tekster';

/**
 * Lusetall med 2 desimaler og desimalkomma, for eksempel «0,06» og «0,50». Kjernen har
 * allerede avrundet lusetallene til høyst 2 desimaler, så `toFixed` endrer ikke verdien. Null
 * har aldri minustegn, som i kjernen.
 */
export function formatLus(verdi: number): string {
  const tekst = verdi.toFixed(2);
  return (tekst === '-0.00' ? '0.00' : tekst).replace('.', ',');
}

/**
 * Tall med 1 desimal og desimalkomma, for grensen og aksen i grafen, for eksempel «0,5», som
 * `format_grense` i kjernen. Grensene og stegene på aksen har høyst 1 desimal.
 */
export function formatEnDesimal(verdi: number): string {
  return verdi.toFixed(1).replace('.', ',');
}

/** ISO-uke med år, for eksempel «uke 42, 2026». */
export function formatUke(uke: Uke): string {
  return `uke ${uke.uke}, ${uke.ar}`;
}

/**
 * Anleggsnavnet, eller `utenNavn` når anlegget ikke har navn. Det er «Uten navn», og filnavnet for
 * opplastede data (Story 3.4).
 */
export function formatNavn(anlegg: Pick<AnleggInfo, 'navn'>, utenNavn: string = tekster.anlegg.utenNavn): string {
  return anlegg.navn === null || anlegg.navn === '' ? utenNavn : anlegg.navn;
}

/**
 * Stedslinja: lokalitetsnummer, kommune og fylke, for eksempel
 * «Lokalitetsnr. 12345 · Hitra, Trøndelag». Bare det som finnes, er med, og mangler alt, er linja
 * en tom tekst.
 */
export function formatSted(anlegg: Pick<AnleggInfo, 'lokalitetsnr' | 'kommune' | 'fylke'>): string {
  const nummer = anlegg.lokalitetsnr === null ? '' : `${tekster.anlegg.lokalitetsnr} ${anlegg.lokalitetsnr}`;
  const sted = [anlegg.kommune, anlegg.fylke].filter((del) => del !== null && del !== '').join(', ');
  return [nummer, sted].filter((del) => del !== '').join(' · ');
}
