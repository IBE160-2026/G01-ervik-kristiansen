import { type ReactNode, Suspense } from 'react';

import { OpplastetLytter } from '@/components/OpplastetLytter';
import { tekster } from '@/tekster';

import './globals.css';

/**
 * Rotlayouten: norsk språk, og grunnreglene for font, farger, lenker og fokus fra `globals.css`.
 * Under innholdet på alle sider står kildehenvisningen «Data levert av BarentsWatch», som
 * BarentsWatch-vilkårene krever (beslutning 2026-11-27 i Story 2.4).
 *
 * Hver side har sitt eget `<title>`, og `metadata` har ingen tittel. Next setter inn tittelen fra
 * `metadata` på et eget tidspunkt, noen ganger etter at detaljsiden har satt navnet på anlegget,
 * og da blir den stående. React lar det nyeste `<title>` gjelde og fjerner det igjen med siden.
 *
 * `OpplastetLytter` tømmer opplastede data ved ruteskifte (AD-15). Den står etter sidene, så
 * effektene i siden kjører først, og i `<Suspense>`, fordi den leser adressen med
 * `useSearchParams`. Reserven er tom, så lytteren tegner ingenting i det statiske bygget heller.
 */
export default function RotLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="nb">
      <body>
        {children}
        <Suspense fallback={null}>
          <OpplastetLytter />
        </Suspense>
        <footer className="mx-auto max-w-content-max-width px-page-x-mobile desktop:px-page-x">
          <p className="border-t border-border py-heading-gap text-meta-mobile text-ink-secondary desktop:text-meta">
            {tekster.kildehenvisning.forLenken}
            {/* Trykkflaten er minst `target-min` høy på mobil og `target-min-inline` på desktop (DESIGN.md). */}
            <a
              href={tekster.kildehenvisning.adresse}
              className="inline-flex items-center min-h-target-min desktop:min-h-target-min-inline"
            >
              {tekster.kildehenvisning.lenke}
            </a>
          </p>
        </footer>
      </body>
    </html>
  );
}
