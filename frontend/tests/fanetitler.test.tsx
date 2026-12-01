/**
 * Fanetitlene på sidene (beslutning 2026-11-30), tegnet til HTML. Navnet på anlegget er i
 * `detaljside.test.tsx`, og at tittelen følger med ved navigasjon, sjekkes i nettleseren.
 */
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

import AnleggSide from '@/app/anlegg/page';
import IkkeFunnet from '@/app/not-found';
import Forside from '@/app/page';
import { tekster } from '@/tekster';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: () => undefined, push: () => undefined }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
}));

it.each<[string, () => ReactElement, string]>([
  ['forsiden', Forside, 'Marin'],
  ['detaljsiden mens den laster', AnleggSide, 'Anlegg – Marin'],
  ['404-siden', IkkeFunnet, 'Fant ikke siden – Marin'],
])('%s har én fanetittel', (_navn, Side, tittel) => {
  const html = renderToStaticMarkup(<Side />);
  expect([...html.matchAll(/<title>(.*?)<\/title>/g)].map(([, tekst]) => tekst)).toEqual([tittel]);
});

it('navnet står foran appnavnet', () => {
  expect(tekster.fanetittel('Kårvik')).toBe('Kårvik – Marin');
});
