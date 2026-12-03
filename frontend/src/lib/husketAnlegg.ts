/**
 * Husket anlegg (FR6b, AD-8, AD-15): lokalitetsnummeret til sist viste innebygde anlegg, i
 * `localStorage` under `marin.sistViste`. Bare nummeret lagres, aldri analyseuke eller lusetall
 * (NFR6). Mangler lagringen eller kaster den, oppfører appen seg som om ingenting er husket.
 */
import type { Detaljsvar } from '@/api/typer';

import { SOKEFELT_ID } from './adresser';
import { gyldigNr } from './detaljutfall';

/** Nøkkelen i `localStorage`. */
export const NOKKEL = 'marin.sistViste';

/** Husker anlegget i svaret, men bare for de innebygde dataene, aldri for opplastede (FR26). */
export function huskAnlegg(svar: Detaljsvar): void {
  if (svar.kilde !== 'innebygd') {
    return;
  }
  try {
    localStorage.setItem(NOKKEL, String(svar.anlegg.lokalitetsnr));
  } catch {
    // Lagringen mangler, er sperret eller er full. Da huskes ingenting.
  }
}

/**
 * Det huskede lokalitetsnummeret, eller `null` når ingenting gyldig er husket eller lagringen
 * feiler.
 */
export function husketNr(): string | null {
  try {
    return gyldigNr(localStorage.getItem(NOKKEL));
  } catch {
    return null;
  }
}

/** Glemmer `nr` hvis det er det huskede, for eksempel når anlegget ikke finnes i dataene lenger. */
export function glemAnlegg(nr: string): void {
  try {
    if (localStorage.getItem(NOKKEL) === nr) {
      localStorage.removeItem(NOKKEL);
    }
  } catch {
    // Som ved lagring: feiler lagringen, er det ingenting å glemme.
  }
}

/** Hvordan dokumentet ble åpnet: stien, søket og ankeret i adressen, og navigasjonstypen. */
export type Apningsinfo = { sti: string; sok: string; anker: string; type: string };

/**
 * Adressen og navigasjonstypen dokumentet ble åpnet med, fra `performance`, eller `null` når
 * nettleseren ikke har dem. Intern navigasjon i appen endrer dem ikke.
 */
function apningen(): Apningsinfo | null {
  try {
    const [inngang] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    if (inngang === undefined) {
      return null;
    }
    const adresse = new URL(inngang.name);
    return { sti: adresse.pathname, sok: adresse.search, anker: adresse.hash, type: inngang.type };
  } catch {
    return null;
  }
}

/** Om forsiden alt har spurt i dette dokumentet. Variabelen lever til siden lastes på nytt (AD-15). */
let spurt = false;

/**
 * Adressen forsiden skal sende Kari videre til, `/anlegg/?nr={nr}&husket=1`, eller `null`
 * (FR6b, AD-15). Svaret kan bare være en adresse første gang det spørres i et dokument, og bare
 * når dokumentet ble åpnet på `/` uten `sok` i adressen og ikke med tilbake/frem. `/?sok=…` er et
 * søk, og `/#sok` er «Søk / bytt» åpnet i en ny fane. Når forsiden tegnes igjen i samme dokument,
 * etter logoen, «Bytt anlegg» eller en 404, er svaret alltid `null`.
 */
export function adresseVedApning(apning: Apningsinfo | null = apningen()): string | null {
  if (spurt) {
    return null;
  }
  spurt = true;
  if (apning === null || apning.sti !== '/' || apning.type === 'back_forward') {
    return null;
  }
  if (new URLSearchParams(apning.sok).has('sok') || apning.anker === `#${SOKEFELT_ID}`) {
    return null;
  }
  const nr = husketNr();
  return nr === null ? null : `/anlegg/?nr=${nr}&husket=1`;
}
