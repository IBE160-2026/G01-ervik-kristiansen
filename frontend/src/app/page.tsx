import { Suspense } from 'react';

import { Anleggssok, AnleggssokReserve } from '@/components/Anleggssok';
import { Apning } from '@/components/Apning';
import { Fargeforklaring } from '@/components/Fargeforklaring';
import { Toppfelt } from '@/components/Toppfelt';
import { tekster } from '@/tekster';

/** Klassene for seksjonsoverskriftene på forsiden (DESIGN.md `section-heading`). */
const OVERSKRIFT =
  'mt-section-gap-mobile mb-heading-gap text-section-heading-mobile desktop:mt-section-gap desktop:text-section-heading';

/**
 * Forsiden `/` (FR4–FR6a): intro, fargeforklaringen og søket. Søket står i adressen som
 * `/?sok=…`. Delen som leser adressen, står i `<Suspense>`, så det statiske bygget har introen,
 * fargeforklaringen og skjemaet uten treff. `/#sok` gir fokus i søkefeltet.
 *
 * Åpnes appen her med et husket anlegg, sender `Apning` Kari videre til det (FR6b).
 */
export default function Forside() {
  return (
    <>
      <title>{tekster.appnavn}</title>
      <Apning />
      <Toppfelt forside />
      <main className="mx-auto max-w-content-max-width px-page-x-mobile pt-page-top-mobile pb-page-bottom-mobile desktop:px-page-x desktop:pt-page-top desktop:pb-page-bottom">
        <h1 className="sr-only">{tekster.appnavn}</h1>
        <p>{tekster.forside.intro}</p>
        <h2 className={OVERSKRIFT}>{tekster.forside.statusfargene}</h2>
        <Fargeforklaring />
        <h2 className={OVERSKRIFT}>{tekster.forside.finnAnlegget}</h2>
        <Suspense fallback={<AnleggssokReserve />}>
          <Anleggssok />
        </Suspense>
      </main>
    </>
  );
}
