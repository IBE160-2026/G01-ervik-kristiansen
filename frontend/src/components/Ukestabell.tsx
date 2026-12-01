import { useId } from 'react';

import type { Arsak, Tabellrad } from '@/api/typer';
import { formatLus, formatUke } from '@/lib/format';
import { tekster } from '@/tekster';

import { Statusmerke } from './Statusmerke';

/** Klassene for alle cellene. Vekten kommer fra tekstrollen, også i radens `th`. */
const CELLE =
  'border-b border-border px-table-cell-x-mobile py-table-cell-y-mobile text-table-cell-mobile desktop:px-table-cell-x desktop:py-table-cell-y desktop:text-table-cell';

/**
 * Klassene for kolonneoverskriftene, som er i sekundærfarge og vekt 600. De kan brytes inne i et
 * ord, så tabellen ikke gir vannrett rulling på mobil med stor tekst.
 */
const KOLONNE = `${CELLE} font-[600] wrap-anywhere text-ink-secondary`;

/**
 * Ukestabellen (DESIGN.md `week-table`, FR17): ukene i rekkefølgen fra API-et, eldste øverst.
 * En uke uten telling har «–» og merket «– Ikke telt», og siste telling er merket. Overskriften
 * navngir tabellen, og den velges av `arsak`, fordi tabellen ved «ingen ny telling» har de 5
 * ukene før analyseuka (FR20a).
 */
export function Ukestabell({ rader, arsak }: { rader: readonly Tabellrad[]; arsak: Arsak }) {
  const overskriftId = useId();
  const tekst = tekster.ukestabell;
  return (
    <>
      <h2
        id={overskriftId}
        className="mt-section-gap-mobile mb-heading-gap text-section-heading-mobile desktop:mt-section-gap desktop:text-section-heading"
      >
        {arsak === 'ingen_ny_telling' ? tekst.overskriftIngenNyTelling : tekst.overskrift}
      </h2>
      <table aria-labelledby={overskriftId} className="w-full border-collapse">
        <thead>
          <tr>
            <th scope="col" className={`${KOLONNE} text-left`}>
              {tekst.uke}
            </th>
            <th scope="col" className={`${KOLONNE} text-right`}>
              {tekst.lusetall}
            </th>
            <th scope="col" className={`${KOLONNE} text-left`}>
              {tekst.merknad}
            </th>
          </tr>
        </thead>
        <tbody>
          {rader.map((rad) => (
            <tr key={formatUke(rad.uke)}>
              <th scope="row" className={`${CELLE} text-left`}>
                {formatUke(rad.uke)}
              </th>
              <td className={`${CELLE} text-right tabular-nums ${rad.verdi === null ? 'text-ink-secondary' : ''}`}>
                {rad.verdi === null ? tekst.ikkeTelt.symbol : formatLus(rad.verdi)}
              </td>
              <td className={`${CELLE} text-ink-secondary`}>
                {rad.verdi === null ? (
                  <Statusmerke
                    farge="grey"
                    symbol={tekst.ikkeTelt.symbol}
                    merkelapp={tekst.ikkeTelt.merkelapp}
                    liten
                  />
                ) : null}
                {rad.siste_telling ? tekst.sisteTelling : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
