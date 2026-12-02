/**
 * Live-elementet i statusboksen er det samme DOM-elementet med og uten svar (UX-DR6). React
 * beholder et element når typen, nøkkelen og plassen er lik, og det vises ikke i HTML-en. Testen
 * kaller derfor komponenten som en funksjon og sammenlikner veien til elementet.
 */
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { expect, it, vi } from 'vitest';

import type { Detaljsvar } from '@/api/typer';
import { Statusboks } from '@/components/Statusboks';

import { T5 } from './grafer';

vi.mock('react', async (original) => ({ ...(await original<typeof import('react')>()), useId: () => 'id' }));

type Egenskaper = { children?: ReactNode; 'aria-live'?: string };

/** Type, nøkkel og plass for hvert element fra rota til live-elementet, eller `null`. */
function vei(node: ReactNode, plass: number): string[] | null {
  if (!isValidElement(node)) {
    return null;
  }
  const { type, key, props } = node as ReactElement<Egenskaper>;
  const ledd = `${typeof type === 'string' ? type : 'komponent'}#${key ?? ''}@${plass}`;
  if (props['aria-live'] !== undefined) {
    return [ledd];
  }
  const barn = Array.isArray(props.children) ? (props.children as ReactNode[]) : [props.children];
  for (const [i, ett] of barn.entries()) {
    const resten = vei(ett, i);
    if (resten !== null) {
      return [ledd, ...resten];
    }
  }
  return null;
}

it('live-elementet er det samme elementet mens siden laster og når svaret kommer', () => {
  const svar: Detaljsvar = {
    kilde: 'innebygd',
    anlegg: { lokalitetsnr: 1, navn: 'Kårvik', kommune: null, fylke: null },
    analyseuke: { ar: 2026, uke: 34 },
    status: { farge: 'rod', arsak: 'brudd_na', symbol: '✕', tekst: 'Brudd nå', uke_tekst: null, forklaring: 'F.' },
    estimert_uke: null,
    tabell: [],
    graf: T5.graf,
    tekstoppsummering: 'T.',
    usikkerhetstekst: 'U.',
  };
  const laster = vei(Statusboks({ svar: null }), 0);
  expect(laster).not.toBeNull();
  expect(vei(Statusboks({ svar }), 0)).toEqual(laster);
});
