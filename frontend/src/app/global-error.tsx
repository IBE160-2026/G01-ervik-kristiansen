'use client';

import { primarknapp } from '@/components/knapp';
import { tekster } from '@/tekster';

import './globals.css';

/**
 * Feilsiden når appen krasjer i nettleseren. Den erstatter rotlayouten, så den har egen
 * `<html lang="nb">`, importerer `globals.css` selv og setter `<title>` som React-element
 * (Next 16, `global-error`). Uten den viser Next en engelsk feilside med mørk modus.
 *
 * «Prøv igjen» kaller `retry`, som henter og tegner siden på nytt. Lenken til forsiden er en
 * vanlig `<a>`, så nettleseren laster siden helt på nytt i stedet for å bruke appen som krasjet.
 */
export default function GlobalFeil({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="nb">
      <body>
        <title>{tekster.appnavn}</title>
        <main className="mx-auto max-w-content-max-width px-page-x-mobile pt-page-top-mobile pb-page-bottom-mobile desktop:px-page-x desktop:pt-page-top desktop:pb-page-bottom">
          <h1 className="text-title-mobile desktop:text-title">{tekster.feilside.overskrift}</h1>
          <div className="mt-heading-gap flex flex-wrap items-center gap-x-topbar-gap gap-y-heading-gap">
            <button type="button" onClick={() => retry()} className={primarknapp}>
              {tekster.feilside.provIgjen}
            </button>
            {/* Trykkflaten er minst `target-min` høy på mobil og `target-min-inline` på desktop (DESIGN.md). */}
            <a href="/" className="inline-flex items-center min-h-target-min desktop:min-h-target-min-inline">
              {tekster.feilside.tilForsiden}
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
