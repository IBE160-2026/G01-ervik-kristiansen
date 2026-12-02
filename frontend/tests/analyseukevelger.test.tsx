/**
 * Hva som skjer når en uke velges i analyseukevelgeren. Det finnes ikke noe DOM-miljø, så testen
 * kaller komponentene som funksjoner og kaller `onChange` på lista selv. At `Anleggsdetaljer`
 * sender valget videre til hentingen, sjekkes i Chrome.
 */
import { type ChangeEvent, isValidElement, type ReactElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { Uke } from '@/api/typer';
import { Analyseukevelger } from '@/components/Analyseukevelger';
import { Detaljvisning } from '@/components/Detaljer';
import { START } from '@/lib/detaljutfall';

vi.mock('react', async (original) => ({ ...(await original<typeof import('react')>()), useId: () => 'id' }));

const UKER: Uke[] = [
  { ar: 2026, uke: 43 },
  { ar: 2026, uke: 42 },
  { ar: 2026, uke: 41 },
];

type Egenskaper = { children?: ReactNode };

/** Det første elementet av typen `type` i treet, uten å tegne komponentene i det. */
function finn(node: ReactNode, type: unknown): ReactElement | null {
  if (!isValidElement(node)) {
    return null;
  }
  if (node.type === type) {
    return node;
  }
  const { children } = node.props as Egenskaper;
  for (const barn of Array.isArray(children) ? (children as ReactNode[]) : [children]) {
    const treff = finn(barn, type);
    if (treff !== null) {
      return treff;
    }
  }
  return null;
}

/** Lista i velgeren, med `onChange`. */
function liste(velg: (uke: Uke) => void) {
  const select = finn(Analyseukevelger({ uker: UKER, valgt: UKER[1] as Uke, velg }), 'select');
  expect(select).not.toBeNull();
  return (select as ReactElement<{ onChange: (hendelse: ChangeEvent<HTMLSelectElement>) => void }>).props;
}

describe('et valg i analyseukevelgeren', () => {
  it('kaller `velg` med uka fra API-et', () => {
    const velg = vi.fn();
    liste(velg).onChange({ target: { value: '2026-41' } } as ChangeEvent<HTMLSelectElement>);
    expect(velg).toHaveBeenCalledOnce();
    expect(velg.mock.calls[0]?.[0]).toBe(UKER[2]);
  });

  it('kaller ikke `velg` for en verdi som ikke er i lista', () => {
    const velg = vi.fn();
    liste(velg).onChange({ target: { value: '2026-40' } } as ChangeEvent<HTMLSelectElement>);
    expect(velg).not.toHaveBeenCalled();
  });

  it('siden gir velgeren ukene, den valgte uka og `velg`', () => {
    const velg = vi.fn();
    const tilstand = { ...START, uker: UKER, valgt: UKER[1] as Uke };
    const velger = finn(Detaljvisning({ tilstand, velg, provIgjen: vi.fn() }), Analyseukevelger);
    expect(velger?.props).toEqual({ uker: UKER, valgt: UKER[1], velg });
  });
});
