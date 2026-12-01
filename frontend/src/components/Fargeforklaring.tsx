import { tekster } from '@/tekster';

import { Statusmerke } from './Statusmerke';

/** Statusene i fargeforklaringen, i rekkefølgen de står. */
const STATUSER = ['red', 'yellow', 'green', 'grey'] as const;

/**
 * Fargeforklaringen på forsiden (DESIGN.md `status-legend`): fire statusmerker med én kort
 * forklarende linje hver. Symbolet har `aria-hidden`, så skjermleseren leser «Rød» og linja.
 * På mobil står linja under merket.
 */
export function Fargeforklaring() {
  return (
    <ul className="border-t border-border">
      {STATUSER.map((farge) => {
        const tekst = tekster.fargeforklaring[farge];
        return (
          <li
            key={farge}
            className="flex flex-col items-start gap-y-pill-y border-b border-border py-control-y desktop:flex-row desktop:items-baseline desktop:gap-x-control-x"
          >
            <Statusmerke farge={farge} symbol={tekst.symbol} merkelapp={tekst.merkelapp} />
            <span className="text-meta-mobile text-ink-secondary desktop:text-meta">{tekst.linje}</span>
          </li>
        );
      })}
    </ul>
  );
}
