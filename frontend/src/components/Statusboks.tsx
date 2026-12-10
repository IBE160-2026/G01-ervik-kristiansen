import { useId } from 'react';

import type { Detaljsvar, Farge, Status } from '@/api/typer';
import { formatNavn, formatSted, formatUke } from '@/lib/format';
import { tekster } from '@/tekster';

/** Hjørnene og luften i boksen, likt for alle variantene og mens siden laster. */
const BOKS = 'mt-heading-gap rounded-default p-statusbox-mobile desktop:px-statusbox-x desktop:py-statusbox-y';

/** Lastetilstanden (DESIGN.md `status-loading`): hvit, tynn og heltrukken kant, ingen statusfarge. */
const LASTER = `${BOKS} border border-border bg-surface text-ink-secondary`;

/** Linjene i `meta`-rollen. Fargen arves fra boksen. */
const META = 'text-meta-mobile desktop:text-meta';

/**
 * Klassene per `farge` (DESIGN.md `status-box-*` og `status-symbol-badge`). Boksen er den eneste
 * fulle fargeflaten på siden. Den gule og den grå symbolsirkelen har kant, fordi hvitt mot gult
 * er svakt og den grå boksen er hvit.
 */
const STILER: Record<Farge, { boks: string; sirkel: string }> = {
  rod: {
    boks: 'border-status-red-border bg-status-red-fill text-status-red-on-fill',
    sirkel: 'text-status-red-symbol',
  },
  gul: {
    boks: 'border-status-yellow-border bg-status-yellow-fill text-status-yellow-on-fill',
    sirkel: 'border-2 border-status-yellow-border text-status-yellow-symbol',
  },
  gronn: {
    boks: 'border-status-green-border bg-status-green-fill text-status-green-on-fill',
    sirkel: 'text-status-green-symbol',
  },
  gra: {
    boks: 'border-dashed border-status-grey-border bg-status-grey-fill text-status-grey-on-fill',
    sirkel: 'border-2 border-dashed border-status-grey-border text-status-grey-symbol',
  },
};

/**
 * Statusboksen (DESIGN.md `status-box-*`, FR9, FR15–FR15b). Den kan forstås alene i et
 * skjermbilde: navn, sted, analyseuke, status og forklaring, og for opplastede data filnavnet
 * (FR25a). Tekstene fra API-et vises uendret (AD-2), og bare `farge` avgjør stilen. Ingen
 * interaktive elementer.
 *
 * `svar` er `null` mens prognosen hentes. Boksen er en region med navnet «Status», og bare
 * avsnittet med statusteksten er live. Det er det samme elementet med og uten svar, tomt mens
 * siden laster, så skjermleseren leser opp statusteksten når den kommer, men ikke resten. Derfor
 * har elementene samme plass i begge tilfellene, med `null` der noe mangler.
 *
 * `filnavn` gis bare for opplastede data. Da står «Dine opplastede tall: {filnavn}» under
 * stedslinja, og filnavnet er navnet når anlegget ikke har navn.
 */
export function Statusboks({ svar, filnavn = null }: { svar: Detaljsvar | null; filnavn?: string | null }) {
  const overskriftId = useId();
  const stil = svar === null ? null : STILER[svar.status.farge];
  return (
    <section aria-labelledby={overskriftId} className={stil === null ? LASTER : `${BOKS} border-2 ${stil.boks}`}>
      <h2 id={overskriftId} className="sr-only">
        {tekster.statusboks.navn}
      </h2>
      {svar === null ? <Lastetekst /> : <Hode svar={svar} filnavn={filnavn} />}
      <div className={svar === null ? undefined : 'mt-statusbox-line-gap flex items-center gap-x-control-x'}>
        {svar === null || stil === null ? null : (
          <span
            aria-hidden="true"
            className={`inline-grid min-h-status-symbol-badge-size-mobile min-w-status-symbol-badge-size-mobile shrink-0 place-items-center rounded-full bg-surface text-status-symbol desktop:min-h-status-symbol-badge-size desktop:min-w-status-symbol-badge-size ${stil.sirkel}`}
          >
            {svar.status.symbol}
          </span>
        )}
        <p aria-live="polite" className="text-status-headline-mobile wrap-anywhere desktop:text-status-headline">
          {svar === null ? '' : statustekst(svar.status)}
        </p>
      </div>
      {svar === null ? null : <p className={`mt-statusbox-line-gap ${META}`}>{svar.status.forklaring}</p>}
    </section>
  );
}

/** Lastetilstanden uten live-element, for reserven i `<Suspense>` og det statiske bygget. */
export function StatusboksReserve() {
  return (
    <div className={LASTER}>
      <Lastetekst />
    </div>
  );
}

function Lastetekst() {
  return <p className={META}>{tekster.statusboks.laster}</p>;
}

/**
 * Navnet, stedslinja og analyseuka øverst i boksen. For opplastede data står linja med filnavnet
 * rett under stedslinja, med samme farge som boksen (UX-DR9). Lange filnavn brytes, så boksen
 * aldri gir vannrett rulling.
 */
function Hode({ svar, filnavn }: { svar: Detaljsvar; filnavn: string | null }) {
  const sted = formatSted(svar.anlegg);
  return (
    <>
      <p className="text-status-name wrap-anywhere">{formatNavn(svar.anlegg, filnavn ?? undefined)}</p>
      {sted === '' ? null : <p className={META}>{sted}</p>}
      {filnavn === null ? null : (
        <p className={`${META} wrap-anywhere`}>
          <span className="font-[700]">{tekster.statusboks.opplastede}</span> {filnavn}
        </p>
      )}
      <p className={`mt-statusbox-line-gap ${META}`}>{tekster.statusboks.regnetFra(formatUke(svar.analyseuke))}</p>
    </>
  );
}

/** Statusteksten, med uka etter når den finnes: «Varsel: grensen nås om 2 uker (uke 16)». */
function statustekst(status: Status): string {
  return status.uke_tekst === null ? status.tekst : `${status.tekst} ${status.uke_tekst}`;
}
