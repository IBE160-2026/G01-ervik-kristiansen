'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

import { erOpplastetAdresse, tom } from '@/lib/opplastetData';

/**
 * Lytteren i rotlayouten som tømmer opplastede data ved hvert ruteskifte til en annen adresse enn
 * `/anlegg/?opplastet=1` (AD-15, FR26): logoen, «Bytt anlegg», søket, «Last opp egne tall» og
 * tilbakeknappen. Den tegner ingenting.
 *
 * Effekten har adressen som avhengighet, så den kjører når appen starter og hver gang adressen
 * endres. Effektene i siden kjører før effekten her i samme commit, fordi lytteren står etter
 * sidene i layouten, og detaljsiden har da alt lest dataene. Lytteren tømmer heller aldri på
 * `/anlegg/?opplastet=1`, og den tømmer ingenting i en opprydding. `useSearchParams` gjør at
 * lytteren må stå i `<Suspense>`.
 */
export function OpplastetLytter() {
  const adresse = `${usePathname()}?${useSearchParams().toString()}`;
  useEffect(() => {
    if (!erOpplastetAdresse(adresse)) {
      tom();
    }
  }, [adresse]);
  return null;
}
