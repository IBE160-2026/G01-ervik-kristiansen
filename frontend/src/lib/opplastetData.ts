/**
 * Opplastede data (FR25, FR26, AD-15): filnavnet, anlegget Kari valgte fra `Opplastingssvar` og
 * området, i en variabel på modulnivå. Dataene ligger aldri i React-state på en side og aldri i
 * `localStorage`, `sessionStorage`, IndexedDB eller informasjonskapsler (NFR6), så de forsvinner når
 * fanen lukkes eller siden lastes på nytt.
 *
 * - **Settes** bare av opplastingssiden ved «Vis prognose», rett før
 *   `router.push(OPPLASTET_ADRESSE)`.
 * - **Leses** av detaljsiden på `/anlegg/?opplastet=1`. Å lese tømmer ingenting, så en side som
 *   tegnes eller monteres to ganger (React Strict Mode), får de samme dataene.
 * - **Tømmes** av lytteren i rotlayouten (`OpplastetLytter`) ved hvert ruteskifte til en annen
 *   adresse, og av opplastingsskjemaet når en ny fil velges. Aldri i en `useEffect`-opprydding.
 */
import type { Omradekode, OpplastetAnlegg } from '@/api/typer';

/** Det Kari valgte ved «Vis prognose»: fila, anlegget i den og området prognosen regnes for. */
export type OpplastetData = {
  /** Filnavnet, som i «Dine opplastede tall: {filnavn}» og som tittel når anlegget mangler navn. */
  filnavn: string;
  anlegg: OpplastetAnlegg;
  /** `omrade_utledet` når fila har et kjent fylke, ellers det Kari valgte. */
  omrade: Omradekode;
};

/** Adressen til detaljsiden for opplastede data. */
export const OPPLASTET_ADRESSE = '/anlegg/?opplastet=1';

let data: OpplastetData | null = null;

/** Setter dataene, og erstatter dem som var der. */
export function sett(ny: OpplastetData): void {
  data = ny;
}

/** Dataene, eller `null` når ingenting er satt eller dataene er tømt. */
export function hent(): OpplastetData | null {
  return data;
}

/** Tømmer dataene. */
export function tom(): void {
  data = null;
}

/** Om søket i adressen ber om opplastede data: `opplastet=1`. */
export function erOpplastet(sok: Pick<URLSearchParams, 'get'>): boolean {
  return sok.get('opplastet') === '1';
}

/**
 * Om `adresse`, en sti med søk som `/anlegg/?opplastet=1`, er detaljsiden for opplastede data.
 * Stien godtas med og uten skråstrek til slutt, fordi `usePathname` kan gi begge.
 */
export function erOpplastetAdresse(adresse: string): boolean {
  const url = new URL(adresse, 'http://marin.invalid');
  return (url.pathname === '/anlegg' || url.pathname === '/anlegg/') && erOpplastet(url.searchParams);
}
