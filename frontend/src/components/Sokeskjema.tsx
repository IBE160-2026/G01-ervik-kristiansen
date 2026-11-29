'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';

import { SOKEFELT_ID, sokeadresse } from '@/lib/adresser';
import { tekster } from '@/tekster';

import { primarknapp, sekundarknapp } from './knapp';

type Egenskaper = {
  /** `forside` har synlig etikett og primærknapp, `toppfelt` skjult etikett og sekundærknapp. */
  variant: 'forside' | 'toppfelt';
  /** Søketeksten fra `sok` i adressen. Feltet følger den når adressen endres. */
  verdi?: string;
  /** Kalles med den trimmede søketeksten etter `router.push`, så forsiden kan søke på nytt. */
  vedSok?: (tekst: string) => void;
};

/**
 * Søkeskjemaet (DESIGN.md `search-field`): etikett, felt og knappen «Søk».
 *
 * Skjemaet er `<form role="search" action="/" method="get">` med feltet `sok`, så det virker
 * også før JavaScript er lastet. Med JavaScript gir et søk `router.push('/?sok=…')`, og en tom
 * eller blank søketekst gjør ingenting. Søket kjører bare ved Enter eller «Søk».
 */
export function Sokeskjema({ variant, verdi = '', vedSok }: Egenskaper) {
  const router = useRouter();
  const forside = variant === 'forside';
  const egenId = useId();
  const feltId = forside ? SOKEFELT_ID : egenId;
  const felt = useRef<HTMLInputElement>(null);
  const desktop = useDesktop();

  // Feltet følger adressen, for eksempel ved tilbakeknappen, uten å miste fokus.
  const [tekst, setTekst] = useState(verdi);
  const [forrigeVerdi, setForrigeVerdi] = useState(verdi);
  if (verdi !== forrigeVerdi) {
    setForrigeVerdi(verdi);
    setTekst(verdi);
  }

  // `/#sok` gir fokus i feltet på forsiden, både når siden lastes og når bare ankeret endres.
  useEffect(() => {
    if (!forside) {
      return;
    }
    const fokuser = () => {
      if (window.location.hash === `#${SOKEFELT_ID}`) {
        felt.current?.focus();
      }
    };
    fokuser();
    window.addEventListener('hashchange', fokuser);
    return () => window.removeEventListener('hashchange', fokuser);
  }, [forside]);

  function send(hendelse: FormEvent<HTMLFormElement>) {
    hendelse.preventDefault();
    const sok = tekst.trim();
    if (sok === '') {
      return;
    }
    // På forsiden blir siden stående der den er, så treflisten kommer rett under feltet.
    // Fra toppfeltet åpnes forsiden øverst, som ved andre sideskift.
    router.push(sokeadresse(sok), { scroll: !forside });
    vedSok?.(sok);
  }

  return (
    // I toppfeltet fyller skjemaet plassen mellom logoen og «Bytt anlegg», med feltet og knappen
    // til høyre. Minstebredden er feltets og knappens, så toppfeltet bryter linje før skjemaet
    // blir for smalt.
    <form role="search" action="/" method="get" onSubmit={send} className={forside ? undefined : 'flex-1'}>
      <label
        htmlFor={feltId}
        className={forside ? 'block text-meta-mobile font-[600] desktop:text-meta' : 'sr-only'}
      >
        {tekster.sok.etikett}
      </label>
      <div className={`flex items-stretch gap-control-x ${forside ? '' : 'justify-end'}`}>
        <input
          ref={felt}
          id={feltId}
          name="sok"
          type="search"
          value={tekst}
          onChange={(hendelse) => setTekst(hendelse.target.value)}
          placeholder={desktop ? tekster.sok.plassholderDesktop : tekster.sok.plassholderMobil}
          autoComplete="off"
          enterKeyHint="search"
          className="min-h-target-min min-w-target-min max-w-search-max-width flex-1 rounded-default border border-border-strong bg-surface px-control-x py-control-y text-field-mobile text-ink placeholder:text-ink-secondary desktop:text-field"
        />
        <button type="submit" className={forside ? primarknapp : sekundarknapp}>
          {tekster.sok.knapp}
        </button>
      </div>
    </form>
  );
}

/**
 * Om vinduet er minst like bredt som `--breakpoint-desktop` i CSS-en. Verdien leses fra
 * `:root`, så bruddpunktet bare står i `globals.css`. Svaret er `true` til effekten har kjørt,
 * så det statiske bygget har desktopteksten.
 */
function useDesktop(): boolean {
  const [desktop, setDesktop] = useState(true);
  useEffect(() => {
    const bredde = getComputedStyle(document.documentElement).getPropertyValue('--breakpoint-desktop').trim();
    if (bredde === '') {
      return;
    }
    const sporring = window.matchMedia(`(min-width: ${bredde})`);
    const oppdater = () => setDesktop(sporring.matches);
    oppdater();
    sporring.addEventListener('change', oppdater);
    return () => sporring.removeEventListener('change', oppdater);
  }, []);
  return desktop;
}
