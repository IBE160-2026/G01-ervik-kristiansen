import { useId } from 'react';

import type { Uke } from '@/api/typer';
import { formatUke } from '@/lib/format';
import { tekster } from '@/tekster';

/** Verdien til en uke i lista. Den brukes bare til å finne uka igjen, ikke til å regne. */
export function ukeverdi(uke: Uke): string {
  return `${uke.ar}-${uke.uke}`;
}

/** Uka i `uker` med verdien `verdi`, eller `undefined`. Uka er den fra API-et, ikke en kopi. */
export function finnUke(uker: readonly Uke[], verdi: string): Uke | undefined {
  return uker.find((uke) => ukeverdi(uke) === verdi);
}

type Egenskaper = {
  /** Ukene fra API-et, i rekkefølgen de kom (nyeste først). */
  uker: readonly Uke[];
  valgt: Uke;
  velg: (uke: Uke) => void;
};

/**
 * Analyseukevelgeren (DESIGN.md `analysis-week-select`, FR7, UX-DR11): en vanlig nedtrekksliste
 * med synlig etikett, som i skissen `key-detaljside.html`. Frontend lager, sorterer og filtrerer
 * ingen uker (AD-14). Et valg gjelder med en gang, uten «Oppdater»-knapp.
 */
export function Analyseukevelger({ uker, valgt, velg }: Egenskaper) {
  const id = useId();
  return (
    <div className="mt-heading-gap flex flex-wrap items-center gap-x-control-x gap-y-control-y">
      <label htmlFor={id} className="text-meta-mobile text-ink-secondary desktop:text-meta">
        {tekster.analyseukevelger.etikett}
      </label>
      <select
        id={id}
        value={ukeverdi(valgt)}
        onChange={(hendelse) => {
          const uke = finnUke(uker, hendelse.target.value);
          if (uke !== undefined) {
            velg(uke);
          }
        }}
        className="min-h-target-min max-w-full rounded-default border border-border-strong bg-surface px-control-x py-control-y text-field-mobile text-ink desktop:text-field"
      >
        {uker.map((uke) => (
          <option key={ukeverdi(uke)} value={ukeverdi(uke)}>
            {formatUke(uke)}
          </option>
        ))}
      </select>
    </div>
  );
}
