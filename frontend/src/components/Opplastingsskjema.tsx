'use client';

import { useRouter } from 'next/navigation';
import { type ChangeEvent, useEffect, useId, useRef, useState } from 'react';

import type { Omradekode } from '@/api/typer';
import { formatNavn, formatSted } from '@/lib/format';
import { OPPLASTET_ADRESSE, sett, tom } from '@/lib/opplastetData';
import {
  anleggsvalg,
  feilboks,
  filnavn,
  type Fokusmal,
  gruppefeil,
  knappetilstand,
  lagOpplaster,
  medSvar,
  nyFil,
  type Opplaster,
  omradevisning,
  type Skjema,
  START,
  type Steg,
  statustekst,
  utenSvar,
  velgAnlegg,
  velgOmrade,
  visPrognose,
} from '@/lib/opplastingsutfall';
import { tekster } from '@/tekster';

import { deaktivertKnapp, primarknapp, sekundarknapp } from './knapp';
import { RAD, RADLISTE, RADNAVN, RADPUNKT, RADSTED } from './Treffliste';

/** Klassene for overskriftene over anleggsvalget og områdevalget (DESIGN.md `section-heading`). */
const OVERSKRIFT = 'text-section-heading-mobile desktop:text-section-heading';

/** Avstanden over hver del av skjemaet under filvelgeren. */
const AVSTAND = 'mt-section-gap-mobile desktop:mt-section-gap';

/** Klassene for en radiorad: hele raden er etiketten, og raden med tastaturfokus får `accent-tint`. */
const RADIORAD = `flex cursor-pointer items-center gap-control-x ${RAD} has-focus-visible:bg-accent-tint`;

/** Hjelpetekst i `ink-secondary` (DESIGN.md `upload-form`). */
const HJELP = 'text-meta-mobile text-ink-secondary desktop:text-meta';

/** Feiltekst under en gruppeoverskrift, i `ink` og uten statusrødt (DESIGN.md `field-error`). */
const GRUPPEFEIL = 'mt-heading-gap text-body-mobile font-[600] text-ink desktop:text-body';

/**
 * Klassene for rammen rundt en gruppe radioknapper. Med feil får rammen kanten
 * `field-border-invalid` i `ink`. Kanten står på en `div` rundt `fieldset`, fordi nettleseren
 * tegner `legend` oppå kanten til `fieldset`.
 */
function gruppe(ugyldig: boolean): string {
  return ugyldig ? `${AVSTAND} rounded-default border-2 border-ink p-control-x` : AVSTAND;
}

/** Id-ene i skjemaet, laget fra `useId`, så fokus og `aria-*` peker på de samme elementene. */
export function lagIder(id: string) {
  return {
    fil: `${id}fil`,
    filetikett: `${id}fil-etikett`,
    velgFil: `${id}velg-fil`,
    hjelp: `${id}fil-hjelp`,
    feilboks: `${id}feilboks`,
    feiloverskrift: `${id}feiloverskrift`,
    anlegg: `${id}anlegg`,
    anleggOverskrift: `${id}anlegg-overskrift`,
    anleggFeil: `${id}anlegg-feil`,
    anleggRad: (indeks: number) => `${id}anlegg-${indeks}`,
    omrade: `${id}omrade`,
    omradeOverskrift: `${id}omrade-overskrift`,
    omradeFeil: `${id}omrade-feil`,
    omradeHjelp: `${id}omrade-hjelp`,
    omradeLinje: `${id}omrade-linje`,
    sor: `${id}sor`,
    nord: `${id}nord`,
    visPrognose: `${id}vis-prognose`,
  };
}

type Ider = ReturnType<typeof lagIder>;

/** Id-en til elementet som skal få fokus for `mal`. I områdevalget er det den valgte knappen, ellers «Sør». */
export function fokusId(ider: Ider, mal: Fokusmal, skjema: Skjema): string {
  switch (mal) {
    case 'feiloverskrift':
      return ider.feiloverskrift;
    case 'velgAnlegg':
      return ider.anleggOverskrift;
    case 'forsteAnlegg':
      return ider.anleggRad(0);
    case 'omrade':
      return skjema.omrade === 'nord' ? ider.nord : ider.sor;
    case 'visPrognose':
      return ider.visPrognose;
  }
}

/**
 * Opplastingsskjemaet (DESIGN.md `upload-form`, UX-DR24–UX-DR27, FR22–FR24). Kari velger en fil,
 * fila sendes som rå bytes, og siden viser feilene i fila eller anleggene og området.
 *
 * Tilstanden står også i `naa`, så et svar som kommer etter en ny fil, regnes fra den nyeste
 * tilstanden. Fokus flyttes etter at tilstanden er tegnet, når et steg ber om det.
 *
 * «Vis prognose» med gyldige valg legger filnavnet, anlegget og området i `opplastetData` og går
 * så til `/anlegg/?opplastet=1` med `router.push`, så tilbakeknappen kommer hit igjen (Story 3.4,
 * AD-15). En ny fil tømmer dataene.
 */
export function Opplastingsskjema() {
  const id = useId();
  const router = useRouter();
  const [skjema, setSkjema] = useState<Skjema>(START);
  const naa = useRef<Skjema>(START);
  const fokus = useRef<Fokusmal | null>(null);
  const opplaster = useRef<Opplaster | null>(null);

  function bruk(steg: Steg) {
    naa.current = steg.skjema;
    fokus.current = steg.fokus;
    setSkjema(steg.skjema);
  }

  useEffect(() => {
    const ny = lagOpplaster((svar) => bruk(svar === null ? utenSvar(naa.current) : medSvar(naa.current, svar)));
    opplaster.current = ny;
    return () => ny.stopp();
  }, []);

  // Kjører etter hver tegning, men gjør bare noe når et steg har bedt om fokus.
  useEffect(() => {
    const mal = fokus.current;
    if (mal !== null) {
      fokus.current = null;
      document.getElementById(fokusId(lagIder(id), mal, skjema))?.focus();
    }
  });

  function vedFil(hendelse: ChangeEvent<HTMLInputElement>) {
    const fil = hendelse.target.files?.[0];
    if (fil === undefined) {
      return;
    }
    tom();
    opplaster.current?.stopp();
    const steg = nyFil(naa.current, fil);
    bruk(steg);
    if (steg.send) {
      opplaster.current?.send(fil);
    }
  }

  return (
    <Opplastingsvisning
      skjema={skjema}
      id={id}
      vedFil={vedFil}
      velgAnlegg={(indeks) => bruk(velgAnlegg(naa.current, indeks))}
      velgOmrade={(omrade) => bruk(velgOmrade(naa.current, omrade))}
      visPrognose={() => {
        const steg = visPrognose(naa.current);
        bruk(steg);
        if (steg.valg !== null) {
          sett(steg.valg);
          router.push(OPPLASTET_ADRESSE);
        }
      }}
    />
  );
}

type Visning = {
  skjema: Skjema;
  /** Starten på id-ene i skjemaet, fra `useId`. */
  id: string;
  vedFil: (hendelse: ChangeEvent<HTMLInputElement>) => void;
  velgAnlegg: (indeks: number) => void;
  velgOmrade: (omrade: Omradekode) => void;
  visPrognose: () => void;
};

/**
 * Det skjemaet viser for `skjema`, ovenfra: feilboksen når fila har feil, filvelgeren,
 * statusregionen, anleggsvalget, området, «Vis prognose» og lagringsnotisen. Statusregionen står
 * i siden fra start, så skjermlesere leser opp «Leser fila …» når den kommer. Feil meldes med
 * fokus og aldri med `role="alert"`.
 *
 * Filfeltet er et ekte `<input type="file">`, visuelt skjult, men med fokus og i tabrekkefølgen.
 * «Velg fil» er en etikett for feltet med utseendet til en sekundærknapp, fordi teksten i
 * nettleserens egen knapp ikke kan styres. Feltets navn er «Fil Velg fil», så begge de synlige
 * tekstene er med, og verdien er filnavnet, som nettleseren gir skjermleseren.
 *
 * Feltet tømmes ved klikk, før dialogen åpnes, så `change` kommer også når Kari velger den samme
 * fila igjen etter å ha rettet den. Etter valget beholder feltet fila, så nettleseren ikke sier
 * «Ingen fil valgt» om en fil som er valgt.
 */
export function Opplastingsvisning({ skjema, id, vedFil, velgAnlegg, velgOmrade, visPrognose }: Visning) {
  const ider = lagIder(id);
  const boks = feilboks(skjema.fase);
  const navn = filnavn(skjema.fase);
  const anlegg = anleggsvalg(skjema);
  const omrade = omradevisning(skjema);
  const knapp = knappetilstand(skjema.fase);
  const status = statustekst(skjema.fase);
  const mangler = gruppefeil(skjema);
  const ugyldig = boks !== null;
  const beskrivelse = ugyldig ? `${ider.hjelp} ${ider.feilboks}` : ider.hjelp;

  return (
    <>
      {boks === null ? null : (
        <div
          id={ider.feilboks}
          className="mt-heading-gap rounded-default border-2 border-ink bg-surface p-statusbox-mobile text-ink desktop:px-statusbox-x desktop:py-statusbox-y"
        >
          <h2 id={ider.feiloverskrift} tabIndex={-1} className="text-body-mobile font-[700] desktop:text-body">
            {boks.overskrift}
          </h2>
          {/* `role="list"`: Safari tar bort listerollen fra lister uten punkttegn. */}
          <ul role="list" className="mt-statusbox-line-gap flex flex-col gap-statusbox-line-gap">
            {boks.linjer.map((linje, indeks) => (
              <li key={indeks} className="wrap-anywhere">
                {linje}
              </li>
            ))}
          </ul>
          {boks.resten === null ? null : <p className="mt-statusbox-line-gap">{boks.resten}</p>}
        </div>
      )}
      <div className={ugyldig ? AVSTAND : 'mt-heading-gap'}>
        <label
          id={ider.filetikett}
          htmlFor={ider.fil}
          className="block text-body-mobile font-[600] desktop:text-body"
        >
          {tekster.opplasting.fil}
        </label>
        <p id={ider.hjelp} className={HJELP}>
          {tekster.opplasting.hjelpetekst}
        </p>
        <div
          className={`relative mt-heading-gap flex flex-wrap items-center gap-control-x rounded-default bg-surface p-control-y ${ugyldig ? 'border-2 border-ink' : 'border border-border-strong'}`}
        >
          {/* Etiketten står rett etter feltet, så fokusringen i `globals.css` vises på den. */}
          <input
            id={ider.fil}
            type="file"
            accept=".csv,.xlsx"
            onChange={vedFil}
            onClick={(hendelse) => {
              hendelse.currentTarget.value = '';
            }}
            aria-labelledby={`${ider.filetikett} ${ider.velgFil}`}
            aria-describedby={beskrivelse}
            aria-invalid={ugyldig ? true : undefined}
            className="sr-only"
          />
          <label id={ider.velgFil} htmlFor={ider.fil} className={sekundarknapp}>
            {tekster.opplasting.velgFil}
          </label>
          {navn === null ? null : (
            <span className="wrap-anywhere text-field-mobile text-ink desktop:text-field">
              {navn}
            </span>
          )}
        </div>
      </div>
      <p role="status" aria-live="polite" className={status === '' ? undefined : 'mt-heading-gap'}>
        {status}
      </p>
      {anlegg === null ? null : (
        <div className={gruppe(mangler.anlegg)}>
          <fieldset
            role="radiogroup"
            aria-labelledby={ider.anleggOverskrift}
            aria-describedby={mangler.anlegg ? ider.anleggFeil : undefined}
            aria-invalid={mangler.anlegg ? true : undefined}
          >
            <legend>
              <h2 id={ider.anleggOverskrift} tabIndex={-1} className={OVERSKRIFT}>
                {tekster.opplasting.velgAnlegg}
              </h2>
            </legend>
            {mangler.anlegg ? (
              <p id={ider.anleggFeil} className={GRUPPEFEIL}>
                {tekster.opplasting.manglerAnlegg}
              </p>
            ) : null}
            <ul className={`mt-heading-gap ${RADLISTE}`}>
              {anlegg.map((ett, indeks) => (
                <li key={indeks} className={RADPUNKT}>
                  <label className={RADIORAD}>
                    <input
                      id={ider.anleggRad(indeks)}
                      type="radio"
                      name={ider.anlegg}
                      value={indeks}
                      checked={skjema.anlegg === indeks}
                      onChange={() => velgAnlegg(indeks)}
                      className="shrink-0 accent-accent"
                    />
                    <span>
                      <span className={`${RADNAVN} wrap-anywhere`}>{formatNavn(ett.info)}</span>
                      <span className={`${RADSTED} wrap-anywhere`}>{formatSted(ett.info)}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        </div>
      )}
      {omrade?.type === 'utledet' ? (
        <p id={ider.omradeLinje} className={AVSTAND}>
          {omrade.tekst}
        </p>
      ) : null}
      {omrade?.type === 'valg' ? (
        <div className={gruppe(mangler.omrade)}>
          <fieldset
            role="radiogroup"
            aria-labelledby={ider.omradeOverskrift}
            aria-describedby={mangler.omrade ? `${ider.omradeFeil} ${ider.omradeHjelp}` : ider.omradeHjelp}
            aria-invalid={mangler.omrade ? true : undefined}
          >
            <legend>
              <h2 id={ider.omradeOverskrift} className={OVERSKRIFT}>
                {tekster.opplasting.velgOmrade}
              </h2>
            </legend>
            {mangler.omrade ? (
              <p id={ider.omradeFeil} className={GRUPPEFEIL}>
                {tekster.opplasting.manglerOmrade}
              </p>
            ) : null}
            <p id={ider.omradeHjelp} className={`mt-heading-gap ${HJELP}`}>
              {tekster.opplasting.omradehjelp}
            </p>
            <ul className={`mt-heading-gap ${RADLISTE}`}>
              {(
                [
                  ['sor', ider.sor, tekster.opplasting.sor],
                  ['nord', ider.nord, tekster.opplasting.nord],
                ] as const
              ).map(([kode, knappId, tekst]) => (
                <li key={kode} className={RADPUNKT}>
                  <label className={RADIORAD}>
                    <input
                      id={knappId}
                      type="radio"
                      name={ider.omrade}
                      value={kode}
                      checked={skjema.omrade === kode}
                      onChange={() => velgOmrade(kode)}
                      className="shrink-0 accent-accent"
                    />
                    <span className="text-body-mobile desktop:text-body">{tekst}</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        </div>
      ) : null}
      {knapp === 'skjult' ? null : (
        <div className={AVSTAND}>
          <button
            id={ider.visPrognose}
            type="button"
            disabled={knapp === 'deaktivert'}
            onClick={visPrognose}
            aria-describedby={omrade?.type === 'utledet' ? ider.omradeLinje : undefined}
            className={`${knapp === 'deaktivert' ? deaktivertKnapp : primarknapp} w-full desktop:w-auto`}
          >
            {tekster.opplasting.visPrognose}
          </button>
        </div>
      )}
      <p className={`${AVSTAND} border-t border-border pt-heading-gap ${HJELP}`}>{tekster.opplasting.lagringsnotis}</p>
    </>
  );
}
