import { tekster } from '@/tekster';

/**
 * Klassene per status, etter regelen *status nøytral* (DESIGN.md `status-pill`): merket er
 * hvitt, og bare markøren, symbolet og kanten på gul og grå bærer statusfargen. Markøren er
 * i `*-fill`, gul med kant og grå hvit med stiplet kant.
 */
const STATUSER = [
  {
    nokkel: 'red',
    merke: 'border-border',
    markor: 'bg-status-red-fill',
    symbol: 'text-status-red-symbol',
  },
  {
    nokkel: 'yellow',
    merke: 'border-status-yellow-border',
    markor: 'border border-status-yellow-border bg-status-yellow-fill',
    symbol: 'text-status-yellow-symbol',
  },
  {
    nokkel: 'green',
    merke: 'border-border',
    markor: 'bg-status-green-fill',
    symbol: 'text-status-green-symbol',
  },
  {
    nokkel: 'grey',
    merke: 'border-dashed border-status-grey-border',
    markor: 'border border-dashed border-status-grey-border bg-status-grey-fill',
    symbol: 'text-status-grey-symbol',
  },
] as const;

/**
 * Fargeforklaringen på forsiden (DESIGN.md `status-legend`): fire statusmerker med én kort
 * forklarende linje hver. Symbolet har `aria-hidden`, så skjermleseren leser «Rød» og linja.
 * På mobil står linja under merket.
 */
export function Fargeforklaring() {
  return (
    <ul className="border-t border-border">
      {STATUSER.map(({ nokkel, merke, markor, symbol }) => {
        const tekst = tekster.fargeforklaring[nokkel];
        return (
          <li
            key={nokkel}
            className="flex flex-col items-start gap-y-pill-y border-b border-border py-control-y desktop:flex-row desktop:items-baseline desktop:gap-x-control-x"
          >
            <span
              className={`inline-flex shrink-0 items-center gap-x-pill-y rounded-full border bg-surface px-pill-x py-pill-y text-pill text-ink ${merke}`}
            >
              <span className={`size-status-marker shrink-0 rounded-full ${markor}`} />
              <span aria-hidden="true" className={symbol}>
                {tekst.symbol}
              </span>
              {tekst.merkelapp}
            </span>
            <span className="text-meta-mobile text-ink-secondary desktop:text-meta">{tekst.linje}</span>
          </li>
        );
      })}
    </ul>
  );
}
