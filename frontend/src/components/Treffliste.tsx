import Link from 'next/link';

import { formatNavn, formatSted } from '@/lib/format';
import type { VisbartTreff } from '@/lib/sokeutfall';

/**
 * Klassene for radene i treflisten (DESIGN.md `hit-list-row`). Anleggsvalget på opplastingssiden
 * bruker de samme, så radoppsettet er likt (UX-DR24).
 */
export const RADLISTE = 'border-t border-border';
export const RADPUNKT = 'border-b border-border';
export const RAD =
  'min-h-target-min px-table-cell-x-mobile py-table-cell-y-mobile text-ink desktop:px-table-cell-x desktop:py-table-cell-y';
export const RADNAVN = 'block text-body-mobile font-[600] desktop:text-body';
export const RADSTED = 'block text-meta-mobile text-ink-secondary desktop:text-meta';

/**
 * Treflisten under søkefeltet på forsiden (DESIGN.md `hit-list-row`). Hver rad lenker til
 * detaljsiden, med navnet øverst og «Lokalitetsnr. 12345 · Hitra, Trøndelag» under. Radene er
 * minst `target-min` høye, skilles med `border`, og raden med tastaturfokus får `accent-tint`.
 * Ingen statusfarge i listen.
 */
export function Treffliste({ treff }: { treff: readonly VisbartTreff[] }) {
  return (
    <ul className={`mt-heading-gap ${RADLISTE}`}>
      {treff.map((anlegg) => (
        <li key={anlegg.lokalitetsnr} className={RADPUNKT}>
          <Link
            href={`/anlegg/?nr=${anlegg.lokalitetsnr}`}
            className={`block ${RAD} no-underline focus-visible:bg-accent-tint`}
          >
            <span className={RADNAVN}>{formatNavn(anlegg)}</span>
            <span className={RADSTED}>{formatSted(anlegg)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
