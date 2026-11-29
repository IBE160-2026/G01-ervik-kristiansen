/**
 * Tekstformat for lusetall og uker (AD-6, NFR5), som `format_lus` og `format_uke` i
 * `backend/src/marin/kjerne/formatering.py`. Begge testes mot vektorene i
 * `backend/tests/data/format.json`. Grenser og uker i statustekster skriver kjernen selv.
 * Linja under navnet i treflisten lages med `formatTreffMeta`.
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

/** ISO-uke med år, for eksempel «uke 42, 2026». */
export function formatUke(uke: Uke): string {
  return `uke ${uke.uke}, ${uke.ar}`;
}

/**
 * Lokalitetsnummer og sted for en rad i treflisten, for eksempel
 * «Lokalitetsnr. 12345 · Hitra, Trøndelag». Mangler kommune eller fylke, står bare det som
 * finnes, og mangler begge, står bare nummeret. Treflisten viser bare anlegg med nummer.
 */
export function formatTreffMeta(anlegg: Pick<AnleggInfo, 'kommune' | 'fylke'> & { lokalitetsnr: number }): string {
  const nummer = `${tekster.treff.lokalitetsnr} ${anlegg.lokalitetsnr}`;
  const sted = [anlegg.kommune, anlegg.fylke].filter((del) => del !== null && del !== '').join(', ');
  return sted === '' ? nummer : `${nummer} · ${sted}`;
}
