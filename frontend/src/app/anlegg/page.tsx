import { Suspense } from 'react';

import { Detaljer, DetaljerReserve } from '@/components/Detaljer';
import { Toppfelt } from '@/components/Toppfelt';
import { tekster } from '@/tekster';

/**
 * Detaljsiden `/anlegg/?nr=…` (FR9, FR15–FR15b, FR17–FR20a), og for opplastede data
 * `/anlegg/?opplastet=1` (FR25, FR25a). Delen som leser adressen, står i `<Suspense>`, så det
 * statiske bygget har tittelen «Anlegg» og lastetilstanden. Fanetittelen her gjelder til `Detaljer`
 * setter inn navnet på anlegget.
 */
export default function AnleggSide() {
  return (
    <>
      <title>{tekster.fanetittel(tekster.detaljside.tittelLaster)}</title>
      <Toppfelt />
      <main className="mx-auto max-w-content-max-width px-page-x-mobile pt-page-top-mobile pb-page-bottom-mobile desktop:px-page-x desktop:pt-page-top desktop:pb-page-bottom">
        <Suspense fallback={<DetaljerReserve />}>
          <Detaljer />
        </Suspense>
      </main>
    </>
  );
}
