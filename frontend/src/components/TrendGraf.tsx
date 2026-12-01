import { type ReactNode, useId } from 'react';

import type { Detaljsvar, Farge } from '@/api/typer';
import { formatEnDesimal } from '@/lib/format';
import { type Grafplan, type IkkeTelt, lagGrafplan, type Sted } from '@/lib/graf';
import { tekster } from '@/tekster';

/** Linja og punktet i kryssingen har statusens kantfarge, og symbolet statusens symbolfarge. */
const KRYSSING: Record<Farge, { linje: string; punkt: string; symbol: string }> = {
  rod: { linje: 'stroke-status-red-border', punkt: 'fill-status-red-border', symbol: 'text-status-red-symbol' },
  gul: {
    linje: 'stroke-status-yellow-border',
    punkt: 'fill-status-yellow-border',
    symbol: 'text-status-yellow-symbol',
  },
  gronn: {
    linje: 'stroke-status-green-border',
    punkt: 'fill-status-green-border',
    symbol: 'text-status-green-symbol',
  },
  gra: { linje: 'stroke-status-grey-border', punkt: 'fill-status-grey-border', symbol: 'text-status-grey-symbol' },
};

/**
 * Plassen til «ikke telt» i feltet sitt, og bredden på desktop. Feltet er tre uker bredt. Til høyre
 * er teksten nærmere naboen, så der er den smalere.
 */
const IKKE_TELT: Record<IkkeTelt['plass'], { felt: string; tekst: string }> = {
  venstre: { felt: 'justify-start text-left', tekst: 'desktop:max-w-2/3' },
  midt: { felt: 'justify-center text-center', tekst: 'desktop:max-w-2/3' },
  hoyre: { felt: 'justify-end text-right', tekst: 'desktop:max-w-1/2' },
};

/** Strekene i SVG-en. Tallene er CSS-piksler, for strekene skaleres ikke med plottet. */
const STREK = { vectorEffect: 'non-scaling-stroke', fill: 'none' } as const;
const TRENDSTREK = '6 5';

/**
 * Grafen på detaljsiden (DESIGN.md `trend-graph`, FR16, FR20a): målte lusetall, trenden og grensen
 * per uke, med tegnforklaring og tekstoppsummeringen fra API-et som figurtekst. Den tegner bare
 * `svar.graf` (AR23), og plasseringen kommer fra `lagGrafplan`.
 *
 * Etikettene er HTML over SVG-en, så de er minst 13 piksler ved alle bredder og følger tekstzoom
 * (UX-DR17). De plasseres i prosent, uten måling. Plottet er minst 9 tekstlinjer høyt (`lh`), så det
 * vokser med teksten. Linjene er i en indre SVG som strekkes til
 * plottet, og punktene i den ytre, som ikke strekkes, så de er runde.
 *
 * For skjermleser er grafen ett bilde med overskriften som navn og oppsummeringen som beskrivelse
 * (UX-DR18). Den er ikke interaktiv.
 */
export function TrendGraf({ svar }: { svar: Detaljsvar }) {
  const id = useId();
  const overskriftId = `${id}-overskrift`;
  const oppsummeringId = `${id}-oppsummering`;
  const plan = lagGrafplan(svar.graf, svar.analyseuke);
  const tekst = tekster.graf;
  return (
    <>
      <h2
        id={overskriftId}
        className="mt-section-gap-mobile mb-heading-gap text-section-heading-mobile desktop:mt-section-gap desktop:text-section-heading"
      >
        {tekst.overskrift}
      </h2>
      <figure>
        <div role="img" aria-labelledby={overskriftId} aria-describedby={oppsummeringId}>
          <div
            aria-hidden="true"
            className="grid text-chart-label text-ink-secondary"
            style={{ gridTemplateColumns: 'auto minmax(0, 1fr)' }}
          >
            {plan.trend === null ? null : (
              <div className="col-start-2" style={{ paddingLeft: `${plan.analysex}%` }}>
                {tekst.prognose}
              </div>
            )}
            <Yakse verdier={plan.skala.verdier} />
            <div className="relative aspect-3/2 w-full desktop:aspect-8/3" style={{ minHeight: '9lh' }}>
              <Tegning plan={plan} farge={svar.status.farge} />
              <Etiketter plan={plan} farge={svar.status.farge} symbol={svar.status.symbol} />
            </div>
            <Xakse plan={plan} />
            <div className="col-start-2">{tekst.uke(plan.ar)}</div>
          </div>
        </div>
        <Tegnforklaring trend={plan.trend !== null} grense={plan.grense.length > 0} />
        <figcaption id={oppsummeringId} className="mt-heading-gap text-meta-mobile text-ink desktop:text-meta">
          {svar.tekstoppsummering}
        </figcaption>
      </figure>
    </>
  );
}

/** Tallene på y-aksen. Hvert tall er midt på linja si, fordi boksen bare er én piksel høy. */
function Yakse({ verdier }: { verdier: readonly number[] }) {
  return (
    <div className="col-start-1 flex flex-col justify-between pr-table-cell-x-mobile">
      {verdier.map((verdi) => (
        <span key={verdi} className="flex h-px items-center justify-end">
          {formatEnDesimal(verdi)}
        </span>
      ))}
    </div>
  );
}

/** Ukenumrene under plottet, i samme kolonner som ukene i plottet. */
function Xakse({ plan }: { plan: Grafplan }) {
  return (
    <div
      className="col-start-2 grid pt-pill-y"
      style={{ gridTemplateColumns: `repeat(${plan.uker.length}, minmax(0, 1fr))` }}
    >
      {plan.uker.map(({ uke, analyseuke, paaMobil }) => (
        <span
          key={`${uke.ar}-${uke.uke}`}
          className={`flex justify-center ${paaMobil ? '' : 'invisible desktop:visible'}`}
        >
          {analyseuke ? <b className="text-ink">{uke.uke}</b> : uke.uke}
        </span>
      ))}
    </div>
  );
}

function Tegning({ plan, farge }: { plan: Grafplan; farge: Farge }) {
  const { kryssing } = plan;
  return (
    <svg aria-hidden="true" className="absolute size-full overflow-visible">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="overflow-visible">
        {plan.skala.verdier.map((verdi) => {
          const y = (1 - verdi / plan.skala.topp) * 100;
          return <path key={verdi} d={strek([{ x: 0, y }, { x: 100, y }])} className="stroke-border" {...STREK} />;
        })}
        <path
          d={strek([{ x: plan.analysex, y: 0 }, { x: plan.analysex, y: 100 }])}
          className="stroke-border-strong"
          strokeDasharray="2 3"
          {...STREK}
        />
        {plan.grense.length === 0 ? null : (
          <path d={strek(plan.grense)} className="stroke-ink" strokeWidth={2} {...STREK} />
        )}
        {plan.trend === null ? null : (
          <>
            <path
              d={strek(plan.trend.historie)}
              className="stroke-accent"
              strokeWidth={1.5}
              strokeOpacity={0.55}
              {...STREK}
            />
            <path
              d={strek(plan.trend.prognose)}
              className="stroke-accent"
              strokeWidth={2}
              strokeDasharray={TRENDSTREK}
              {...STREK}
            />
          </>
        )}
        {kryssing === null ? null : (
          <path
            d={strek([kryssing, { x: kryssing.x, y: 100 }])}
            className={KRYSSING[farge].linje}
            strokeWidth={2}
            {...STREK}
          />
        )}
        {plan.maltelinjer.map(([fra, til]) => (
          <path key={fra.x} d={strek([fra, til])} className="stroke-accent" strokeWidth={1.25} {...STREK} />
        ))}
      </svg>
      {kryssing === null ? null : (
        <circle cx={`${kryssing.x}%`} cy={`${kryssing.y}%`} r={5} className={KRYSSING[farge].punkt} />
      )}
      {plan.malte.map(({ x, y }) => (
        <circle key={x} cx={`${x}%`} cy={`${y}%`} r={4.5} className="fill-accent stroke-surface" strokeWidth={1.5} />
      ))}
      {plan.ikkeTelte.map((x) => (
        <circle
          key={x}
          cx={`${x}%`}
          cy="100%"
          r={4}
          className="fill-surface stroke-border-strong"
          strokeWidth={1.5}
          strokeDasharray="2 2"
        />
      ))}
    </svg>
  );
}

/** Etikettene inne i plottet. */
function Etiketter({ plan, farge, symbol }: { plan: Grafplan; farge: Farge; symbol: string }) {
  const tekst = tekster.graf;
  const { kryssing } = plan;
  return (
    <>
      {plan.grenseetiketter.map(({ verdi, x, y, start, under }) => (
        <span
          key={verdi}
          className="absolute px-pill-y font-[600] whitespace-nowrap text-ink"
          style={{
            ...(start ? { left: `${x}%` } : { right: `${100 - x}%` }),
            ...(under ? { top: `${y}%` } : { bottom: `${100 - y}%` }),
          }}
        >
          {tekst.grense(formatEnDesimal(verdi))}
        </span>
      ))}
      {plan.ikkeTeltGrupper.map(({ fra, plass, hevet }) => (
        // På mobil er etiketten høyst tre uker bred, og annenhver er hevet. På desktop er den høyst
        // to uker bred. Gruppene er minst to uker fra hverandre, så etikettene dekker ikke hverandre,
        // for teksten brytes når den er stor.
        <div
          key={fra}
          className={`absolute flex pb-pill-x ${IKKE_TELT[plass].felt} ${hevet ? '-translate-y-full desktop:translate-none' : ''}`}
          style={{ left: `${fra}%`, width: `${3 * plan.ukebredde}%`, bottom: 0 }}
        >
          <span className={IKKE_TELT[plass].tekst}>{tekst.ikkeTelt}</span>
        </div>
      ))}
      {kryssing === null ? null : (
        // Feltet fra analyseuka og ut, så etiketten ikke dekker «ikke telt» og tellingen i analyseuka.
        // `translateX` holder den inne i feltet uansett hvor bred den er, og den brytes når den er
        // bredere enn feltet.
        <div
          className="absolute pl-table-cell-x-mobile"
          style={{ left: `${plan.analysex}%`, right: 0, bottom: kryssing.over ? `${100 - kryssing.y}%` : 0 }}
        >
          <span
            className={`relative ${kryssing.over ? 'mb-pill-x' : 'mb-pill-y'} inline-block max-w-full rounded-sm bg-surface px-table-cell-x-mobile font-[600] text-ink`}
            style={{ left: `${100 * kryssing.andel}%`, transform: `translateX(-${100 * kryssing.andel}%)` }}
          >
            <Kryssingstekst tekst={kryssing.tekst} symbol={symbol} farge={farge} />
          </span>
        </div>
      )}
    </>
  );
}

/** Etiketten fra API-et, uendret. Begynner den med statussymbolet, har symbolet statusfarge. */
function Kryssingstekst({ tekst, symbol, farge }: { tekst: string; symbol: string; farge: Farge }) {
  if (!tekst.startsWith(symbol)) {
    return tekst;
  }
  return (
    <>
      <b className={KRYSSING[farge].symbol}>{symbol}</b>
      {tekst.slice(symbol.length)}
    </>
  );
}

/** Tegnforklaringen. Den er skjult for skjermleser, som får oppsummeringen (skissen). */
function Tegnforklaring({ trend, grense }: { trend: boolean; grense: boolean }) {
  const tekst = tekster.graf.tegnforklaring;
  return (
    <ul
      aria-hidden="true"
      className="mt-table-cell-x-mobile flex flex-wrap gap-x-page-x-mobile gap-y-pill-y text-chart-label text-ink-secondary"
    >
      <Oppforing tekst={tekst.malt}>
        <circle cx={5} cy={5} r={4.5} className="fill-accent" />
      </Oppforing>
      {trend ? (
        <Oppforing tekst={tekst.trend} bredde={22}>
          <path d="M0 5H22" className="stroke-accent" strokeWidth={2} strokeDasharray={TRENDSTREK} />
        </Oppforing>
      ) : null}
      {grense ? (
        <Oppforing tekst={tekst.grense} bredde={22}>
          <path d="M0 5H22" className="stroke-ink" strokeWidth={2} />
        </Oppforing>
      ) : (
        <li>{tekst.ukjentGrense}</li>
      )}
    </ul>
  );
}

function Oppforing({ tekst, bredde = 10, children }: { tekst: string; bredde?: number; children: ReactNode }) {
  return (
    <li className="flex items-center gap-x-table-cell-x-mobile">
      <svg width={bredde} height={10} className="shrink-0">
        {children}
      </svg>
      {tekst}
    </li>
  );
}

/** Stiene i SVG-en, for eksempel «M0 50L100 50». */
function strek(steder: readonly Sted[]): string {
  return steder.map(({ x, y }, nr) => `${nr === 0 ? 'M' : 'L'}${x} ${y}`).join('');
}
