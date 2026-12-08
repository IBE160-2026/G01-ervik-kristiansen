import Link from 'next/link';

import { OPPLASTINGSADRESSE, SOKEFELT_ID } from '@/lib/adresser';
import { tekster } from '@/tekster';

import { Sokeskjema } from './Sokeskjema';

/**
 * Klassene for lenkene i toppfeltet: trykkflaten er minst `target-min` høy. Visningen
 * (`inline-flex` eller `hidden`) står på hver lenke, så to visningsklasser aldri står sammen
 * uten variant.
 */
const LENKE = 'items-center min-h-target-min whitespace-nowrap';

type Egenskaper = {
  /** Forsiden har sitt eget søk, så toppfeltet har bare logoen og «Last opp egne tall». */
  forside?: boolean;
  /** På opplastingssiden har «Last opp egne tall» `aria-current="page"`. */
  opplasting?: boolean;
};

/**
 * Toppfeltet (DESIGN.md `top-bar`): logoen til venstre som lenke til forsiden.
 *
 * - På desktop står søkeskjemaet med skjult etikett og sekundærknapp, og «Bytt anlegg».
 * - På mobil står lenken «Søk / bytt» til søkefeltet på forsiden (`/#sok`) i stedet.
 * - På forsiden (`forside`) står ingen av dem, fordi siden har sitt eget søk.
 * - «Last opp egne tall» står sist på alle sider, også forsiden, på desktop og mobil (UX-DR4).
 *
 * Feltet bryter til flere linjer i stedet for å gi vannrett rulling.
 */
export function Toppfelt({ forside = false, opplasting = false }: Egenskaper) {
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
      <Link
        href={OPPLASTINGSADRESSE}
        aria-current={opplasting ? 'page' : undefined}
        className={forside ? `${LENKE} ml-auto inline-flex` : `${LENKE} inline-flex`}
      >
        {tekster.toppfelt.lastOpp}
      </Link>
    </header>
  );
}
