/**
 * Adressene søket og toppfeltet bruker. De står i en vanlig modul, ikke i en `'use client'`-modul,
 * fordi en verdi som en serverkomponent importerer fra en klientmodul, blir en klientreferanse og
 * ikke selve verdien. `Toppfelt` er en serverkomponent og bruker `SOKEFELT_ID` og
 * `OPPLASTINGSADRESSE`.
 */

/** Opplastingssiden. Toppfeltet lenker hit fra alle sider. */
export const OPPLASTINGSADRESSE = '/opplasting/';

/** Id-en til søkefeltet på forsiden. `/#sok` gir fokus i feltet. */
export const SOKEFELT_ID = 'sok';

/** Adressen et søk gir, for eksempel `/?sok=Langholmen`. Toppfeltet og forsiden bruker den samme. */
export function sokeadresse(tekst: string): string {
  return `/?sok=${encodeURIComponent(tekst)}`;
}
