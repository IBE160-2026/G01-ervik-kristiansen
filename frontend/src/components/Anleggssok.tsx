'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { sokAnlegg } from '@/api/sok';
import { type Utfall, utfallAvFeil, utfallAvSvar } from '@/lib/sokeutfall';
import { tekster } from '@/tekster';

import { Sokeskjema } from './Sokeskjema';
import { Treffliste } from './Treffliste';

/**
 * Klassene for meldingen under feltet ved ingen treff og ved feil. Meldingen gjentar søketeksten,
 * så et langt ord uten mellomrom brytes, ellers ruller siden vannrett ved 320 px (Story 2.11).
 */
const MELDING = 'mt-heading-gap wrap-anywhere';

/**
 * Søket på forsiden: skjemaet, meldingen og treflisten. Søket står i adressen som `/?sok=…`,
 * så tilbakeknappen fra detaljsiden gir treflisten igjen. Komponenten leser `sok` med
 * `useSearchParams` og må stå inne i `<Suspense>`, med `AnleggssokReserve` som reserve.
 *
 * Et nytt søk avbryter det forrige med `AbortController`, og et avbrutt kall vises ikke.
 * Sendes samme søk igjen, kjøres det på nytt.
 */
export function Anleggssok() {
  const sok = useSearchParams().get('sok') ?? '';
  const q = sok.trim();
  // Utfallet av siste søk. `null` betyr at ingenting skal vises: ingen søk, eller søket pågår.
  const [utfall, setUtfall] = useState<Utfall | null>(null);
  // Telles opp når samme søk sendes igjen, så effekten kjører på nytt med samme adresse.
  const [forsok, setForsok] = useState(0);

  useEffect(() => {
    setUtfall(null);
    if (q === '') {
      return;
    }
    const kontroller = new AbortController();
    sokAnlegg(q, kontroller.signal).then(
      (svar) => setUtfall(utfallAvSvar(svar, q)),
      () => {
        // Et avbrutt kall gir `null` og endrer ingenting, så det ikke visker ut et nyere søk.
        const nytt = utfallAvFeil(kontroller.signal);
        if (nytt !== null) {
          setUtfall(nytt);
        }
      },
    );
    return () => kontroller.abort();
  }, [q, forsok]);

  const vedSok = useCallback(
    (tekst: string) => {
      if (tekst === q) {
        setForsok((antall) => antall + 1);
      }
    },
    [q],
  );

  let melding = '';
  if (utfall?.type === 'ingen') {
    melding = tekster.sok.ingenTreff(utfall.sok);
  } else if (utfall?.type === 'feil') {
    melding = tekster.feil.ikkeSvar;
  }

  return (
    <>
      <Sokeskjema variant="forside" verdi={sok} vedSok={vedSok} />
      {/* Står i siden fra start, så skjermlesere leser opp meldingen når den kommer. */}
      <p role="status" aria-live="polite" className={melding === '' ? undefined : MELDING}>
        {melding}
      </p>
      {utfall?.type === 'treff' ? <Treffliste treff={utfall.treff} /> : null}
    </>
  );
}

/**
 * Reserven mens `Anleggssok` venter på adressen, og det statiske bygget har den: det samme
 * skjemaet uten treff. Skjemaet virker også før JavaScript er lastet (`action="/"`).
 */
export function AnleggssokReserve() {
  return (
    <>
      <Sokeskjema variant="forside" />
      <p role="status" aria-live="polite" />
    </>
  );
}
