import Link from 'next/link';

import { SOKEFELT_ID } from '@/lib/adresser';
import { tekster } from '@/tekster';

import { Sokeskjema } from './Sokeskjema';

/**
 * Klassene for lenkene i toppfeltet: trykkflaten er minst `target-min` høy. Visningen
 * (`inline-flex` eller `hidden`) står på hver lenke, så to visningsklasser aldri står sammen
 * uten variant.
 */
const LENKE = 'items-center min-h-target-min whitespace-nowrap';

/**
 * Toppfeltet (DESIGN.md `top-bar`): logoen til venstre som lenke til forsiden.
 *
 * - På desktop står søkeskjemaet med skjult etikett og sekundærknapp, og «Bytt anlegg».
 * - På mobil står bare lenken «Søk / bytt» til søkefeltet på forsiden (`/#sok`).
 * - På forsiden (`forside`) står bare logoen, fordi siden har sitt eget søk.
 *
 * Feltet bryter til flere linjer i stedet for å gi vannrett rulling.
 */
export function Toppfelt({ forside = false }: { forside?: boolean }) {
  return (
    <header className="flex flex-wrap items-center gap-x-topbar-gap gap-y-topbar-y-mobile border-b border-border bg-surface px-page-x-mobile py-topbar-y-mobile desktop:px-page-x desktop:py-topbar-y">
      <Link href="/" className={`${LENKE} inline-flex text-logo text-accent no-underline`}>
        {tekster.appnavn}
      </Link>
      {forside ? null : (
        <>
          <div className="hidden flex-1 desktop:flex">
            <Sokeskjema variant="toppfelt" />
          </div>
          <Link href="/" className={`${LENKE} hidden desktop:inline-flex`}>
            {tekster.toppfelt.byttAnlegg}
          </Link>
          <Link href={`/#${SOKEFELT_ID}`} className={`${LENKE} ml-auto inline-flex desktop:hidden`}>
            {tekster.toppfelt.sokBytt}
          </Link>
        </>
      )}
    </header>
  );
}
