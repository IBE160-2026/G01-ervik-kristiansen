import Link from 'next/link';

import { formatTreffMeta } from '@/lib/format';
import type { VisbartTreff } from '@/lib/sokeutfall';
import { tekster } from '@/tekster';

/**
 * Treflisten under søkefeltet på forsiden (DESIGN.md `hit-list-row`). Hver rad lenker til
 * detaljsiden, med navnet øverst og «Lokalitetsnr. 12345 · Hitra, Trøndelag» under. Radene er
 * minst `target-min` høye, skilles med `border`, og raden med tastaturfokus får `accent-tint`.
 * Ingen statusfarge i listen.
 */
export function Treffliste({ treff }: { treff: readonly VisbartTreff[] }) {
  return (
    <ul className="mt-heading-gap border-t border-border">
      {treff.map((anlegg) => (
        <li key={anlegg.lokalitetsnr} className="border-b border-border">
          <Link
            href={`/anlegg/?nr=${anlegg.lokalitetsnr}`}
            className="block min-h-target-min px-table-cell-x-mobile py-table-cell-y-mobile text-ink no-underline focus-visible:bg-accent-tint desktop:px-table-cell-x desktop:py-table-cell-y"
          >
            <span className="block text-body-mobile font-[600] desktop:text-body">
              {anlegg.navn ?? tekster.treff.utenNavn}
            </span>
            <span className="block text-meta-mobile text-ink-secondary desktop:text-meta">
              {formatTreffMeta(anlegg)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
