/**
 * Det opplastingssiden og toppfeltet viser (Story 3.3, UX-DR4, UX-DR24–UX-DR27), tegnet til HTML
 * med `renderToStaticMarkup` for hver tilstand. Tilstandene lages med stegene i
 * `opplastingsutfall.ts`, som har egne tester. At fokus faktisk flyttes, og tastatur, 320px og
 * 200 % tekst, krever en nettleser og sjekkes med et nettleserskript.
 */
import { readFileSync } from 'node:fs';

import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import AnleggSide from '@/app/anlegg/page';
import IkkeFunnet from '@/app/not-found';
import OpplastingSide from '@/app/opplasting/page';
import Forside from '@/app/page';
import { fokusId, lagIder, Opplastingsvisning } from '@/components/Opplastingsskjema';
import { Toppfelt } from '@/components/Toppfelt';
import {
  type Fokusmal,
  MAKS_STORRELSE,
  medSvar,
  nyFil,
  type Skjema,
  START,
  utenSvar,
  velgAnlegg,
  velgOmrade,
  visPrognose,
} from '@/lib/opplastingsutfall';
import { tekster } from '@/tekster';

import { NORDVIK, svarMed, svarMedFeil, TESTVIK, UKJENTVIK } from './opplastingsdata';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: () => undefined, push: () => undefined }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
}));

const ID = 'o-';
const IDER = lagIder(ID);
const FIL = { name: 'lusetall.xlsx', size: 100 };

function tegn(skjema: Skjema): string {
  const ingenting = () => undefined;
  return renderToStaticMarkup(
    <Opplastingsvisning
      skjema={skjema}
      id={ID}
      vedFil={ingenting}
      velgAnlegg={ingenting}
      velgOmrade={ingenting}
      visPrognose={ingenting}
    />,
  );
}

/** Starttaggen til elementet med `id`, eller `undefined`. */
function tagg(html: string, id: string): string | undefined {
  return new RegExp(`<[a-z0-9]+[^>]*\\sid="${id}"[^>]*>`).exec(html)?.[0];
}

/** Verdien til attributtet `navn` i starttaggen, eller `undefined`. */
function attr(starttagg: string | undefined, navn: string): string | undefined {
  return starttagg === undefined ? undefined : new RegExp(`\\s${navn}="([^"]*)"`).exec(starttagg)?.[1];
}

/** Skjemaet etter at fila er valgt og `svar` er kommet. */
function lest(svar = svarMed(TESTVIK), skjema: Skjema = START): Skjema {
  return medSvar(nyFil(skjema, FIL).skjema, svar).skjema;
}

/** Antall radioknapper i HTML-en, og hvor mange av dem som er valgt. */
function radioknapper(html: string) {
  const alle = html.match(/<input[^>]*type="radio"[^>]*>/g) ?? [];
  return { antall: alle.length, valgt: alle.filter((knapp) => knapp.includes('checked')).length };
}

function forventFokusmal(html: string, skjema: Skjema, mal: Fokusmal) {
  const id = fokusId(IDER, mal, skjema);
  expect(tagg(html, id)).toBeDefined();
  return tagg(html, id);
}

describe('siden', () => {
  const html = renderToStaticMarkup(<OpplastingSide />);

  it('har fanetittelen og overskriften', () => {
    expect([...html.matchAll(/<title>(.*?)<\/title>/g)].map(([, tekst]) => tekst)).toEqual([
      'Last opp egne tall – Marin',
    ]);
    expect(html).toMatch(/<h1[^>]*>Last opp egne tall<\/h1>/);
  });

  it('har filfeltet, den tomme statusregionen og lagringsnotisen før en fil er valgt', () => {
    expect(html).toMatch(/<input[^>]*type="file"/);
    expect(html).toMatch(/<p role="status" aria-live="polite"><\/p>/);
    expect(html).toContain(
      'Fila lagres ikke. Tallene forsvinner når du går bort fra prognosen for dem, lukker fanen eller laster opp en ny fil.',
    );
    expect(html).not.toContain(tekster.opplasting.visPrognose);
  });

  it('har ingen role="alert"', () => {
    expect(html).not.toContain('role="alert"');
  });
});

describe('filfeltet', () => {
  it('er et ekte filfelt for csv og xlsx med etiketten «Fil» og hjelpeteksten', () => {
    const html = tegn(START);
    const felt = tagg(html, IDER.fil);
    expect(felt).toMatch(/type="file"/);
    // Filtypene, ikke MIME-typer (utsatt fra Story 3.3).
    expect(attr(felt, 'accept')).toBe('.csv,.xlsx');
    expect(attr(felt, 'aria-labelledby')).toBe(`${IDER.filetikett} ${IDER.velgFil}`);
    expect(attr(felt, 'aria-describedby')).toBe(IDER.hjelp);
    expect(attr(felt, 'aria-invalid')).toBeUndefined();
    expect(html).toMatch(new RegExp(`<label id="${IDER.filetikett}" for="${IDER.fil}"[^>]*>Fil</label>`));
    expect(html).toMatch(new RegExp(`<label id="${IDER.velgFil}" for="${IDER.fil}"[^>]*>Velg fil</label>`));
    expect(html).toMatch(
      new RegExp(
        `<p id="${IDER.hjelp}"[^>]*>CSV med kolonnene år, uke og voksne_hunnlus, eller Excel-uttrekk fra BarentsWatch.</p>`,
      ),
    );
  });

  it('hjelpeteksten nevner ikke norsk CSV med semikolon, som ikke er bygd (Story 3.6)', () => {
    expect(tekster.opplasting.hjelpetekst).not.toMatch(/semikolon|desimalkomma/i);
  });

  it('viser filnavnet når en fil er valgt, og feltet peker fortsatt bare på hjelpeteksten', () => {
    const html = tegn(nyFil(START, FIL).skjema);
    expect(html).toContain('>lusetall.xlsx</span>');
    expect(attr(tagg(html, IDER.fil), 'aria-describedby')).toBe(IDER.hjelp);
  });

  it('«Velg fil» ser ut som en sekundærknapp og står rett etter feltet, så den viser fokusringen', () => {
    const html = tegn(START);
    expect(tagg(html, IDER.velgFil)).toContain('min-h-target-min');
    expect(tagg(html, IDER.velgFil)).toContain('text-accent');
    expect(html).toMatch(new RegExp(`<input [^>]*id="${IDER.fil}"[^>]*/><label id="${IDER.velgFil}"`));
    const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');
    expect(css).toContain('input[type="file"]:focus-visible + label {');
  });
});

describe('mens fila leses', () => {
  const skjema = nyFil(START, FIL).skjema;
  const html = tegn(skjema);

  it('står «Leser fila …» i statusregionen, og «Vis prognose» er deaktivert', () => {
    expect(html).toMatch(/<p role="status" aria-live="polite"[^>]*>Leser fila …<\/p>/);
    const knapp = tagg(html, IDER.visPrognose);
    expect(knapp).toMatch(/\sdisabled=""/);
    expect(knapp).toContain('border-border-strong');
    expect(knapp).toContain('text-ink-secondary');
    expect(knapp).not.toContain('bg-accent');
  });

  it('er resultatet av forrige fil borte', () => {
    const ny = nyFil(lest(svarMed(TESTVIK, NORDVIK)), { name: 'ny.xlsx', size: 1 }).skjema;
    const tegnet = tegn(ny);
    expect(tegnet).not.toContain(tekster.opplasting.velgAnlegg);
    expect(tegnet).not.toContain('Område:');
    expect(tegnet).toContain('Leser fila …');
  });
});

describe('ett anlegg med fylke', () => {
  const skjema = lest(svarMed(TESTVIK));
  const html = tegn(skjema);

  it('viser området som tekst og ikke «Velg anlegg»', () => {
    expect(html).not.toContain(tekster.opplasting.velgAnlegg);
    expect(html).toMatch(new RegExp(`<p id="${IDER.omradeLinje}"[^>]*>Område: Trøndelag – grense som for sør</p>`));
    expect(radioknapper(html).antall).toBe(0);
  });

  it('«Vis prognose» er aktiv og har områdelinja i aria-describedby', () => {
    const knapp = tagg(html, IDER.visPrognose);
    expect(knapp).not.toMatch(/\sdisabled/);
    expect(knapp).toContain('bg-accent');
    expect(attr(knapp, 'aria-describedby')).toBe(IDER.omradeLinje);
  });
});

describe('ett anlegg uten fylke', () => {
  const skjema = lest(svarMed(UKJENTVIK));
  const html = tegn(skjema);

  it('viser sør og nord uten forhåndsvalg, med hjelpeteksten', () => {
    expect(html).toMatch(new RegExp(`<h2 id="${IDER.omradeOverskrift}"[^>]*>Velg område</h2>`));
    expect(radioknapper(html)).toEqual({ antall: 2, valgt: 0 });
    expect(html).toContain('>Sør</span>');
    expect(html).toContain('>Nord</span>');
    expect(html).toMatch(
      new RegExp(`<p id="${IDER.omradeHjelp}"[^>]*>Nord: Nordland, Troms og Finnmark. Sør: alle andre fylker.</p>`),
    );
  });

  it('gruppen er en radiogruppe med overskriften som navn og hjelpeteksten som beskrivelse', () => {
    const gruppe = html.match(/<fieldset[^>]*>/)?.[0];
    expect(attr(gruppe, 'role')).toBe('radiogroup');
    expect(attr(gruppe, 'aria-labelledby')).toBe(IDER.omradeOverskrift);
    expect(attr(gruppe, 'aria-describedby')).toBe(IDER.omradeHjelp);
    expect(attr(gruppe, 'aria-invalid')).toBeUndefined();
  });

  it('beholder «Nord» når en ny fil av samme type uten fylke lastes opp', () => {
    const nord = velgOmrade(skjema, 'nord').skjema;
    const ny = tegn(lest(svarMed(UKJENTVIK), nord));
    expect(radioknapper(ny)).toEqual({ antall: 2, valgt: 1 });
    expect(tagg(ny, IDER.nord)).toContain('checked');
  });
});

describe('flere anlegg', () => {
  const skjema = lest(svarMed(TESTVIK, NORDVIK, UKJENTVIK));
  const html = tegn(skjema);

  it('viser «Velg anlegg» med en rad per anlegg uten forhåndsvalg og intet område', () => {
    expect(html).toMatch(new RegExp(`<h2 id="${IDER.anleggOverskrift}" tabindex="-1"[^>]*>Velg anlegg</h2>`));
    expect(radioknapper(html)).toEqual({ antall: 3, valgt: 0 });
    expect(html).not.toContain('Område:');
    expect(html).not.toContain(tekster.opplasting.velgOmrade);
  });

  it('radene har navnet og stedslinja som i treflisten og er klikkbare over hele raden', () => {
    expect(html).toContain('>Testvik</span>');
    expect(html).toContain('>Lokalitetsnr. 10002 · Tromsø, Troms</span>');
    const rader = html.match(/<label class="[^"]*"><input[^>]*type="radio"/g) ?? [];
    expect(rader).toHaveLength(3);
    for (const rad of rader) {
      expect(rad).toContain('min-h-target-min');
      expect(rad).toContain('cursor-pointer');
    }
  });

  it('viser området for anlegget Kari velger', () => {
    expect(tegn(velgAnlegg(skjema, 1).skjema)).toContain('Område: Troms – grense som for nord');
    expect(tegn(velgAnlegg(skjema, 2).skjema)).toContain(tekster.opplasting.velgOmrade);
  });
});

describe('«Vis prognose» uten valg', () => {
  it('uten anlegg gir teksten under «Velg anlegg», aria-invalid og kanten', () => {
    const steg = visPrognose(lest(svarMed(TESTVIK, NORDVIK)));
    const html = tegn(steg.skjema);
    const gruppe = html.match(/<fieldset[^>]*>/)?.[0];
    expect(attr(gruppe, 'aria-invalid')).toBe('true');
    expect(attr(gruppe, 'aria-describedby')).toBe(IDER.anleggFeil);
    // Kanten står på rammen rundt, fordi nettleseren tegner `legend` oppå kanten til `fieldset`.
    expect(gruppe).not.toContain('border');
    expect(html.match(/<div class="([^"]*)"><fieldset/)?.[1]).toContain('border-2 border-ink');
    expect(html).toMatch(
      new RegExp(`</legend><p id="${IDER.anleggFeil}"[^>]*>Velg ett av anleggene i fila.</p>`),
    );
    expect(forventFokusmal(html, steg.skjema, 'forsteAnlegg')).toMatch(/type="radio"/);
    expect(steg.fokus).toBe('forsteAnlegg');
  });

  it('uten område gir teksten under «Velg område» og fokus på «Sør»', () => {
    const steg = visPrognose(lest(svarMed(UKJENTVIK)));
    const html = tegn(steg.skjema);
    const gruppe = html.match(/<fieldset[^>]*>/)?.[0];
    expect(attr(gruppe, 'aria-invalid')).toBe('true');
    expect(attr(gruppe, 'aria-describedby')).toBe(`${IDER.omradeFeil} ${IDER.omradeHjelp}`);
    expect(html).toMatch(new RegExp(`</legend><p id="${IDER.omradeFeil}"[^>]*>Velg område: sør eller nord.</p>`));
    expect(steg.fokus).toBe('omrade');
    expect(fokusId(IDER, 'omrade', steg.skjema)).toBe(IDER.sor);
    forventFokusmal(html, steg.skjema, 'omrade');
  });

  it('teksten og kanten forsvinner når valget er gjort', () => {
    const steg = visPrognose(lest(svarMed(UKJENTVIK)));
    const html = tegn(velgOmrade(steg.skjema, 'sor').skjema);
    expect(html).not.toContain(tekster.opplasting.manglerOmrade);
    expect(html).not.toContain('aria-invalid');
    expect(html).not.toContain('border-2 border-ink');
  });
});

describe('feil i fila', () => {
  const steg = medSvar(nyFil(START, FIL).skjema, svarMedFeil([5]));
  const html = tegn(steg.skjema);

  it('står i en hvit boks med 2px mørk kant, uten statusrødt, med overskriften og én feil per linje', () => {
    const boks = tagg(html, IDER.feilboks);
    expect(boks).toContain('border-2 border-ink');
    expect(boks).toContain('bg-surface');
    expect(html).not.toMatch(/status-red/);
    expect(html).toMatch(
      new RegExp(
        `<h2 id="${IDER.feiloverskrift}" tabindex="-1"[^>]*>Fila har 1 feil. Marin har ikke laget noen prognose.</h2>`,
      ),
    );
    expect(html).toMatch(/<li[^>]*>Rad 5: lusetallet «abc» er ikke et tall.<\/li>/);
    expect(html).toMatch(/<ul role="list"[^>]*><li/);
  });

  it('står over filvelgeren, og fokus går til overskriften', () => {
    expect(html.indexOf(IDER.feilboks)).toBeLessThan(html.indexOf(`id="${IDER.fil}"`));
    expect(steg.fokus).toBe('feiloverskrift');
    forventFokusmal(html, steg.skjema, 'feiloverskrift');
  });

  it('filfeltet får aria-invalid og peker også på feilboksen', () => {
    const felt = tagg(html, IDER.fil);
    expect(attr(felt, 'aria-invalid')).toBe('true');
    expect(attr(felt, 'aria-describedby')).toBe(`${IDER.hjelp} ${IDER.feilboks}`);
  });

  it('bare feilboksen og filvelgeren vises, uten valg, knapp og role="alert"', () => {
    expect(radioknapper(html).antall).toBe(0);
    expect(html).not.toContain(tekster.opplasting.visPrognose);
    expect(html).not.toContain('role="alert"');
    expect(html).toContain(tekster.opplasting.lagringsnotis);
  });

  it('med 25 feil viser de 20 første og linja om de 5 andre', () => {
    const rader = Array.from({ length: 20 }, (_, i) => i + 2);
    const mange = tegn(lest(svarMedFeil(rader, 25)));
    expect(mange.match(/<li/g)).toHaveLength(20);
    expect(mange).toContain('Fila har 25 feil. Marin har ikke laget noen prognose.');
    expect(mange).toContain('… og 5 feil til. Rett feilene over og se etter samme feil i resten av fila.');
  });

  it('en fil over 4 MB gir boksen med 4 MB-meldingen', () => {
    const forStor = nyFil(START, { name: 'stor.xlsx', size: MAKS_STORRELSE + 1 });
    const tegnet = tegn(forStor.skjema);
    expect(tegnet).toContain('Fila har 1 feil. Marin har ikke laget noen prognose.');
    expect(tegnet).toContain(tekster.opplasting.forStor);
    expect(forStor.fokus).toBe('feiloverskrift');
  });
});

describe('rettet fil', () => {
  it.each([
    ['flere anlegg', svarMed(TESTVIK, NORDVIK), 'velgAnlegg', /^<h2 [^>]*tabindex="-1"/],
    ['ett anlegg uten fylke', svarMed(UKJENTVIK), 'omrade', /type="radio"/],
    ['ett anlegg med fylke', svarMed(TESTVIK), 'visPrognose', /^<button/],
  ] as const)('med %s fjerner boksen og flytter fokus til neste steg', (_navn, svar, mal, element) => {
    const medFeil = lest(svarMedFeil([5]));
    const steg = medSvar(nyFil(medFeil, FIL).skjema, svar);
    const html = tegn(steg.skjema);
    expect(html).not.toContain(IDER.feilboks);
    expect(attr(tagg(html, IDER.fil), 'aria-invalid')).toBeUndefined();
    expect(steg.fokus).toBe(mal);
    expect(forventFokusmal(html, steg.skjema, mal)).toMatch(element);
  });

  it('uten fylke etter at «Nord» er valgt, flytter fokus til «Nord», som er tabstoppet i gruppen', () => {
    const nord = velgOmrade(lest(svarMed(UKJENTVIK)), 'nord').skjema;
    const medFeil = lest(svarMedFeil([5]), nord);
    const steg = medSvar(nyFil(medFeil, FIL).skjema, svarMed(UKJENTVIK));
    expect(steg.fokus).toBe('omrade');
    expect(fokusId(IDER, 'omrade', steg.skjema)).toBe(IDER.nord);
    expect(forventFokusmal(tegn(steg.skjema), steg.skjema, 'omrade')).toContain('checked');
  });
});

describe('første fil', () => {
  it('uten feil flytter fokus til neste steg, som etter en rettet fil', () => {
    const steg = medSvar(nyFil(START, FIL).skjema, svarMed(TESTVIK));
    expect(steg.fokus).toBe('visPrognose');
    expect(forventFokusmal(tegn(steg.skjema), steg.skjema, 'visPrognose')).toMatch(/^<button/);
  });
});

describe('uten svar fra serveren', () => {
  const html = tegn(utenSvar(nyFil(START, FIL).skjema).skjema);

  it('står den generelle meldingen i statusregionen, uten knapp og uten feilboks', () => {
    expect(html).toMatch(
      /<p role="status" aria-live="polite"[^>]*>Marin fikk ikke svar fra serveren. Prøv igjen om litt.<\/p>/,
    );
    expect(html).not.toContain(tekster.opplasting.visPrognose);
    expect(html).not.toContain(IDER.feilboks);
  });
});

describe('statusregionen', () => {
  it('er det samme elementet på samme plass i alle tilstander', () => {
    const tilstander = [
      START,
      nyFil(START, FIL).skjema,
      lest(),
      lest(svarMedFeil([5])),
      utenSvar(nyFil(START, FIL).skjema).skjema,
    ];
    for (const skjema of tilstander) {
      const html = tegn(skjema);
      const filfelt = html.indexOf(`id="${IDER.fil}"`);
      const status = html.indexOf('role="status"');
      expect(html.match(/role="status"/g)).toHaveLength(1);
      expect(status).toBeGreaterThan(filfelt);
    }
  });
});

/**
 * Lenken til opplastingssiden. Next legger skråstreken til slutt på `href` bare i bygget
 * (`trailingSlash`), så her godtas begge. Bygget sjekkes i `out/`.
 */
const LENKE_TIL_OPPLASTING = /<a [^>]*href="\/opplasting\/?"[^>]*>Last opp egne tall<\/a>/g;

describe('toppfeltet', () => {
  it.each<[string, () => ReactElement]>([
    ['forsiden', Forside],
    ['detaljsiden', AnleggSide],
    ['opplastingssiden', OpplastingSide],
    ['404-siden', IkkeFunnet],
  ])('%s har lenken «Last opp egne tall» til /opplasting/', (_navn, Side) => {
    const html = renderToStaticMarkup(<Side />);
    const lenker = html.match(LENKE_TIL_OPPLASTING) ?? [];
    expect(lenker).toHaveLength(1);
    expect(lenker[0]).toContain('min-h-target-min');
    expect(lenker[0]).toContain('inline-flex');
    expect(lenker[0]).not.toMatch(/\bhidden\b/);
  });

  it('lenken har aria-current="page" bare på opplastingssiden', () => {
    const [lenke] = renderToStaticMarkup(<Toppfelt opplasting />).match(LENKE_TIL_OPPLASTING) ?? [];
    expect(attr(lenke, 'aria-current')).toBe('page');
    expect(renderToStaticMarkup(<Toppfelt />)).not.toContain('aria-current');
    expect(renderToStaticMarkup(<Toppfelt forside />)).not.toContain('aria-current');
  });

  it('på forsiden står bare logoen og «Last opp egne tall»', () => {
    const html = renderToStaticMarkup(<Toppfelt forside />);
    expect(html.match(/<a /g)).toHaveLength(2);
    expect(html).not.toContain(tekster.toppfelt.byttAnlegg);
  });
});
