'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { type Ref, useEffect, useRef, useState } from 'react';

import type { AnleggInfo, Uke } from '@/api/typer';
import { type Detaljhenter, type Detaljtilstand, gyldigNr, lagDetaljhenter, START } from '@/lib/detaljutfall';
import { formatNavn, formatSted } from '@/lib/format';
import { glemAnlegg, huskAnlegg } from '@/lib/husketAnlegg';
import { tekster } from '@/tekster';

import { Analyseukevelger } from './Analyseukevelger';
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
 * et annet anlegg starter på nytt, så siden aldri viser tall fra det forrige. `husket=1` betyr at
 * forsiden sendte Kari hit fordi anlegget var husket (FR6b).
 */
export function Detaljer() {
  const adresse = useSearchParams();
  const nr = gyldigNr(adresse.get('nr'));
  const husket = adresse.get('husket') === '1';
  const router = useRouter();

  useEffect(() => {
    if (nr === null) {
      router.replace('/');
    }
  }, [nr, router]);

  return nr === null ? <DetaljerReserve /> : <Anleggsdetaljer key={nr} nr={nr} husket={husket} />;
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
 * Henter anlegget og så prognosen for standarduka, og prognosen på nytt når en annen analyseuke
 * velges (`lagDetaljhenter`). Tittelen og velgeren kommer så snart anlegget er hentet, og hele
 * siden under velgeren tegnes fra ett `Detaljsvar` (AR21). Hvert svar huskes (FR6b, AD-8). Et
 * ukjent nummer glemmes, hvis det var det huskede, og går til forsiden.
 */
function Anleggsdetaljer({ nr, husket }: { nr: string; husket: boolean }) {
  const router = useRouter();
  const [tilstand, setTilstand] = useState<Detaljtilstand>(START);
  const henter = useRef<Detaljhenter | null>(null);
  const tittel = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const ny = lagDetaljhenter(nr, setTilstand, () => {
      glemAnlegg(nr);
      router.replace('/');
    });
    henter.current = ny;
    ny.start();
    return () => ny.stopp();
  }, [nr, router]);

  const { svar } = tilstand;
  useEffect(() => {
    if (svar !== null) {
      huskAnlegg(svar);
    }
  }, [svar]);

  function provIgjen() {
    henter.current?.provIgjen();
    // Knappen forsvinner, så fokus flyttes til tittelen i stedet for å gå tapt.
    tittel.current?.focus();
  }

  return (
    <Detaljvisning
      tilstand={tilstand}
      husket={husket}
      velg={(uke) => henter.current?.velg(uke)}
      provIgjen={provIgjen}
      tittel={tittel}
    />
  );
}

type Visning = {
  tilstand: Detaljtilstand;
  /** Om «Sist viste anlegg» skal stå over tittelen. */
  husket?: boolean;
  velg: (uke: Uke) => void;
  provIgjen: () => void;
  tittel?: Ref<HTMLHeadingElement>;
};

/**
 * Det siden viser: «Sist viste anlegg» ved `husket`, tittelen, analyseukevelgeren, meldingen eller
 * statusboksen, grafen, tabellen og usikkerhetsteksten. Fanetittelen med navnet settes inn når
 * anlegget er hentet, og gjelder foran den fra siden, fordi React setter det nyeste `<title>`
 * først. Den fjernes igjen når siden forlates.
 *
 * Mens svaret for en ny uke hentes, står lastetilstanden i statusboksens plass, og resten er
 * skjult, men beholder plassen, så rulleposisjonen står stille (beslutning 2026-12-02).
 * `invisible` tar det også ut av tilgjengelighetstreet.
 */
export function Detaljvisning({ tilstand, husket = false, velg, provIgjen, tittel }: Visning) {
  const { anlegg, uker, valgt, svar, laster, feilet } = tilstand;
  return (
    <>
      {anlegg === null ? null : <title>{tekster.fanetittel(formatNavn(anlegg))}</title>}
      {husket ? <p className="text-caption text-ink-secondary">{tekster.detaljside.sistViste}</p> : null}
      <Tittel anlegg={svar?.anlegg ?? anlegg} ref={tittel} live />
      {valgt === null ? null : <Analyseukevelger uker={uker} valgt={valgt} velg={velg} />}
      {/* Står i siden fra start, så skjermlesere leser opp meldingen når den kommer. */}
      <p role="status" aria-live="polite" className={feilet ? 'mt-heading-gap' : undefined}>
        {feilet ? tekster.feil.ikkeSvar : ''}
      </p>
      {feilet ? (
        <button type="button" onClick={provIgjen} className={`mt-heading-gap ${primarknapp}`}>
          {tekster.feil.provIgjen}
        </button>
      ) : (
        <Statusboks svar={laster ? null : svar} />
      )}
      {svar === null || feilet ? null : (
        <div className={laster ? 'invisible' : undefined}>
          <TrendGraf svar={svar} />
          <Ukestabell rader={svar.tabell} arsak={svar.status.arsak} />
          <Usikkerhetstekst tekst={svar.usikkerhetstekst} />
        </div>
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
