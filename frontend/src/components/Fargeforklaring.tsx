import { tekster } from '@/tekster';

import { Statusmerke } from './Statusmerke';

/** Statusene i fargeforklaringen, i rekkefølgen de står. */
const STATUSER = ['red', 'yellow', 'green', 'grey'] as const;

/**
 * Fargeforklaringen på forsiden (DESIGN.md `status-legend`): fire statusmerker med én kort
 * forklarende linje hver. Symbolet har `aria-hidden`, så skjermleseren leser «Rød» og linja.
 * På mobil står linja under merket. På desktop er lista et rutenett der hver rad deler kolonnene
 * (`subgrid`): merkene er like brede som det bredeste, og linjene begynner på samme sted. Kolonnen
 * er `auto`, så merkene har minstebredde og ikke fast bredde, og teksten i dem kan bryte linje
 * når plassen blir liten (DESIGN.md).
 */
export function Fargeforklaring() {
  return (
    <ul className="border-t border-border desktop:grid desktop:grid-cols-[auto_1fr] desktop:gap-x-control-x">
      {STATUSER.map((farge) => {
        const tekst = tekster.fargeforklaring[farge];
        return (
          <li
            key={farge}
            className="flex flex-col items-start gap-y-pill-y border-b border-border py-control-y desktop:col-span-2 desktop:grid desktop:grid-cols-subgrid desktop:items-baseline"
          >
            <Statusmerke farge={farge} symbol={tekst.symbol} merkelapp={tekst.merkelapp} />
            <span className="text-meta-mobile text-ink-secondary desktop:text-meta">{tekst.linje}</span>
          </li>
        );
      })}
    </ul>
  );
}
