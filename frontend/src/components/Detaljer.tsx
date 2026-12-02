'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { type Ref, useEffect, useRef, useState } from 'react';

import type { AnleggInfo, Detaljsvar } from '@/api/typer';
import { gyldigNr, hentDetaljer } from '@/lib/detaljutfall';
import { formatNavn, formatSted } from '@/lib/format';
import { tekster } from '@/tekster';

import { primarknapp } from './knapp';
import { Statusboks, StatusboksReserve } from './Statusboks';
import { TrendGraf } from './TrendGraf';
import { Ukestabell } from './Ukestabell';
import { Usikkerhetstekst } from './Usikkerhetstekst';

/**
 * Detaljsiden for anlegget i adressen, `/anlegg/?nr=…`. Komponenten leser `nr` med
 * `useSearchParams` og må stå inne i `<Suspense>`, med `DetaljerReserve` som reserve.
 *
 * Har adressen ikke et gyldig nummer, går siden til forsiden uten å spørre API-et. `key` gjør at
 * et annet anlegg starter på nytt, så siden aldri viser tall fra det forrige.
 */
export function Detaljer() {
  const nr = gyldigNr(useSearchParams().get('nr'));
  const router = useRouter();

  useEffect(() => {
    if (nr === null) {
      router.replace('/');
    }
  }, [nr, router]);

  return nr === null ? <DetaljerReserve /> : <Anleggsdetaljer key={nr} nr={nr} />;
}

/** Reserven mens `Detaljer` venter på adressen, og det statiske bygget har den. Ingen live-element. */
export function DetaljerReserve() {
  return (
    <>
      <Tittel anlegg={null} />
      <StatusboksReserve />
    </>
  );
}

/**
 * Henter anlegget og så prognosen for standarduka. Tittelen kommer så snart anlegget er hentet,
 * og når prognosen er hentet, tegnes hele siden fra det ene `Detaljsvar` (AR21). Et avbrutt kall
 * vises ikke, og et ukjent nummer går til forsiden.
 */
function Anleggsdetaljer({ nr }: { nr: string }) {
  const router = useRouter();
  const [anlegg, setAnlegg] = useState<AnleggInfo | null>(null);
  const [svar, setSvar] = useState<Detaljsvar | null>(null);
  const [feilet, setFeilet] = useState(false);
  // Telles opp ved «Prøv igjen», så effekten kjører på nytt med samme adresse.
  const [forsok, setForsok] = useState(0);
  const tittel = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const kontroller = new AbortController();
    async function hent() {
      const utfall = await hentDetaljer(nr, kontroller.signal, setAnlegg);
      if (utfall === 'ukjent') {
        router.replace('/');
      } else if (utfall === 'feil') {
        setFeilet(true);
      } else if (utfall !== 'avbrutt') {
        setSvar(utfall);
      }
    }
    void hent();
    return () => kontroller.abort();
  }, [nr, forsok, router]);

  function provIgjen() {
    setFeilet(false);
    setForsok((antall) => antall + 1);
    // Knappen forsvinner, så fokus flyttes til tittelen i stedet for å gå tapt.
    tittel.current?.focus();
  }

  return <Detaljvisning anlegg={anlegg} svar={svar} feilet={feilet} provIgjen={provIgjen} tittel={tittel} />;
}

type Visning = {
  anlegg: AnleggInfo | null;
  svar: Detaljsvar | null;
  feilet: boolean;
  provIgjen: () => void;
  tittel?: Ref<HTMLHeadingElement>;
};

/**
 * Det siden viser: tittelen, meldingen eller statusboksen, grafen, tabellen og usikkerhetsteksten.
 * Fanetittelen med navnet settes inn når anlegget er hentet, og gjelder foran den fra siden, fordi
 * React setter det nyeste `<title>` først. Den fjernes igjen når siden forlates.
 */
export function Detaljvisning({ anlegg, svar, feilet, provIgjen, tittel }: Visning) {
  return (
    <>
      {anlegg === null ? null : <title>{tekster.fanetittel(formatNavn(anlegg))}</title>}
      <Tittel anlegg={svar?.anlegg ?? anlegg} ref={tittel} live />
      {/* Står i siden fra start, så skjermlesere leser opp meldingen når den kommer. */}
      <p role="status" aria-live="polite" className={feilet ? 'mt-heading-gap' : undefined}>
        {feilet ? tekster.feil.ikkeSvar : ''}
      </p>
      {feilet ? (
        <button type="button" onClick={provIgjen} className={`mt-heading-gap ${primarknapp}`}>
          {tekster.feil.provIgjen}
        </button>
      ) : (
        <Statusboks svar={svar} />
      )}
      {svar === null || feilet ? null : (
        <>
          <TrendGraf svar={svar} />
          <Ukestabell rader={svar.tabell} arsak={svar.status.arsak} />
          <Usikkerhetstekst tekst={svar.usikkerhetstekst} />
        </>
      )}
    </>
  );
}

type Tittelegenskaper = { anlegg: AnleggInfo | null; ref?: Ref<HTMLHeadingElement>; live?: boolean };

/**
 * Tittelen med stedslinja. Uten anlegg er tittelen «Anlegg», som i fanen mens siden laster. Med
 * `live` leser skjermleseren opp navnet når det kommer (beslutning 2026-12-01). Når bare prognosen
 * er ny, er navnet det samme og leses ikke opp igjen.
 */
function Tittel({ anlegg, ref, live = false }: Tittelegenskaper) {
  const sted = anlegg === null ? '' : formatSted(anlegg);
  return (
    <>
      <h1
        ref={ref}
        tabIndex={-1}
        aria-live={live ? 'polite' : undefined}
        className="text-title-mobile wrap-anywhere desktop:text-title"
      >
        {anlegg === null ? tekster.detaljside.tittelLaster : formatNavn(anlegg)}
      </h1>
      {sted === '' ? null : <p className="text-meta-mobile text-ink-secondary desktop:text-meta">{sted}</p>}
    </>
  );
}
