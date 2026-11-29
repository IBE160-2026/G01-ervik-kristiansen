import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { tekster } from '@/tekster';

import './globals.css';

export const metadata: Metadata = {
  title: tekster.appnavn,
};

/**
 * Rotlayouten: norsk språk, og grunnreglene for font, farger, lenker og fokus fra `globals.css`.
 * Under innholdet på alle sider står kildehenvisningen «Data levert av BarentsWatch», som
 * BarentsWatch-vilkårene krever (beslutning 2026-11-27 i Story 2.4).
 */
export default function RotLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="nb">
      <body>
        {children}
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
