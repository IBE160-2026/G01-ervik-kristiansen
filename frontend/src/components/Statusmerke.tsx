/**
 * Klassene per status, etter regelen *status nøytral* (DESIGN.md `status-pill`): merket er
 * hvitt, og bare markøren, symbolet og kanten på gul og grå bærer statusfargen. Markøren er
 * i `*-fill`, gul med kant og grå hvit med stiplet kant.
 */
const STILER = {
  red: {
    merke: 'border-border',
    markor: 'bg-status-red-fill',
    symbol: 'text-status-red-symbol',
  },
  yellow: {
    merke: 'border-status-yellow-border',
    markor: 'border border-status-yellow-border bg-status-yellow-fill',
    symbol: 'text-status-yellow-symbol',
  },
  green: {
    merke: 'border-border',
    markor: 'bg-status-green-fill',
    symbol: 'text-status-green-symbol',
  },
  grey: {
    merke: 'border-dashed border-status-grey-border',
    markor: 'border border-dashed border-status-grey-border bg-status-grey-fill',
    symbol: 'text-status-grey-symbol',
  },
} as const;

type Egenskaper = {
  farge: keyof typeof STILER;
  symbol: string;
  merkelapp: string;
  /** Størrelsen `pill-xs`, som i ukestabellen. Ellers `pill`. */
  liten?: boolean;
};

/**
 * Statusmerket i fargeforklaringen og ukestabellen (DESIGN.md `status-pill`). Symbolet har
 * `aria-hidden`, så skjermleseren leser bare merkelappen. Merket er ikke interaktivt.
 */
export function Statusmerke({ farge, symbol, merkelapp, liten = false }: Egenskaper) {
  const stil = STILER[farge];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-x-pill-y rounded-full border bg-surface px-pill-x py-pill-y ${liten ? 'text-pill-xs' : 'text-pill'} text-ink ${stil.merke}`}
    >
      <span className={`size-status-marker shrink-0 rounded-full ${stil.markor}`} />
      <span aria-hidden="true" className={stil.symbol}>
        {symbol}
      </span>
      {merkelapp}
    </span>
  );
}
