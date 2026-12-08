/**
 * Logikken på opplastingssiden (Story 3.3, UX-DR24–UX-DR27): fila, svaret, valgene og hvor fokus
 * skal. Hva siden viser for hver tilstand, er i `opplastingsside.test.tsx`.
 */
import { readFileSync } from 'node:fs';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { OPPLASTING_TIDSGRENSE_MS } from '@/api/opplasting';
import type { Opplastingssvar } from '@/api/typer';
import {
  anleggsvalg,
  feilboks,
  filtype,
  gruppefeil,
  knappetilstand,
  lagOpplaster,
  MAKS_STORRELSE,
  medSvar,
  nyFil,
  omradevisning,
  type Skjema,
  START,
  statustekst,
  utenSvar,
  velgAnlegg,
  velgOmrade,
  visPrognose,
} from '@/lib/opplastingsutfall';
import { tekster } from '@/tekster';

import { NORDVIK, svarMed, svarMedFeil, TESTVIK, UKJENTVIK } from './opplastingsdata';

afterEach(() => {
  vi.unstubAllGlobals();
});

/** En fil med navn og størrelse. Innholdet brukes ikke av logikken. */
function fil(navn = 'lusetall.xlsx', storrelse = 100) {
  return { name: navn, size: storrelse };
}

/** Skjemaet etter at `navn` er valgt og `svar` er kommet. */
function lest(svar: Opplastingssvar, skjema: Skjema = START, navn = 'lusetall.xlsx'): Skjema {
  return medSvar(nyFil(skjema, fil(navn)).skjema, svar).skjema;
}

describe('filtype', () => {
  it.each([
    ['lusetall.xlsx', 'xlsx'],
    ['LUSETALL.XLSX', 'xlsx'],
    ['lus.2026.csv', 'csv'],
    ['uten_type', ''],
    ['.xlsx', ''],
  ])('%s gir «%s»', (navn, type) => {
    expect(filtype(navn)).toBe(type);
  });
});

describe('en ny fil', () => {
  it('sendes og gir «Leser fila …» uten å flytte fokus', () => {
    const steg = nyFil(START, fil());
    expect(steg.send).toBe(true);
    expect(steg.fokus).toBeNull();
    expect(steg.skjema.fase).toEqual({ type: 'leser', filnavn: 'lusetall.xlsx' });
    expect(statustekst(steg.skjema.fase)).toBe('Leser fila …');
  });

  it('på akkurat 4 MB sendes', () => {
    expect(MAKS_STORRELSE).toBe(4_194_304);
    expect(nyFil(START, fil('stor.xlsx', 4_194_304)).send).toBe(true);
  });

  it('over 4 MB sendes ikke og gir feilboksen med 4 MB-meldingen og fokus på overskriften', () => {
    const steg = nyFil(START, fil('stor.xlsx', 4_194_305));
    expect(steg.send).toBe(false);
    expect(steg.fokus).toBe('feiloverskrift');
    expect(feilboks(steg.skjema.fase)).toEqual({
      overskrift: 'Fila har 1 feil. Marin har ikke laget noen prognose.',
      linjer: ['Fila er større enn 4 MB. Last ned bare ditt eget anlegg fra BarentsWatch og prøv igjen.'],
      resten: null,
    });
  });

  it('erstatter resultatet og anleggsvalget, og «Vis prognose» er deaktivert', () => {
    const forrige = velgAnlegg(lest(svarMed(TESTVIK, NORDVIK)), 1).skjema;
    const { skjema } = nyFil(forrige, fil('ny.xlsx'));
    expect(skjema.fase).toEqual({ type: 'leser', filnavn: 'ny.xlsx' });
    expect(skjema.anlegg).toBeNull();
    expect(anleggsvalg(skjema)).toBeNull();
    expect(omradevisning(skjema)).toBeNull();
    expect(knappetilstand(skjema.fase)).toBe('deaktivert');
  });

  it('erstatter feilene', () => {
    const forrige = lest(svarMedFeil([5]));
    expect(feilboks(nyFil(forrige, fil()).skjema.fase)).toBeNull();
  });

  it('beholder områdevalget når fila er av samme type', () => {
    const forrige = velgOmrade(lest(svarMed(UKJENTVIK)), 'nord').skjema;
    const { skjema } = nyFil(forrige, fil('rettet.XLSX'));
    expect(skjema.omrade).toBe('nord');
    expect(lest(svarMed(UKJENTVIK), forrige, 'rettet.xlsx').omrade).toBe('nord');
  });

  it('beholder områdevalget også etter en fil med feil av samme type', () => {
    const valgt = velgOmrade(lest(svarMed(UKJENTVIK)), 'nord').skjema;
    const medFeil = lest(svarMedFeil([5]), valgt);
    expect(lest(svarMed(UKJENTVIK), medFeil).omrade).toBe('nord');
  });

  it('glemmer områdevalget når fila er av en annen type', () => {
    const forrige = velgOmrade(lest(svarMed(UKJENTVIK)), 'nord').skjema;
    const { skjema } = nyFil(forrige, fil('lusetall.csv'));
    expect(skjema.omrade).toBeNull();
    expect(skjema.omradetype).toBeNull();
  });

  it('fjerner tekstene om manglende valg', () => {
    const forrige = visPrognose(lest(svarMed(TESTVIK, UKJENTVIK))).skjema;
    expect(forrige.manglerAnlegg).toBe(true);
    const { skjema } = nyFil(forrige, fil());
    expect(skjema.manglerAnlegg).toBe(false);
    expect(skjema.manglerOmrade).toBe(false);
  });
});

describe('svaret', () => {
  it('med feil gir feilboksen, fokus på overskriften og ingen valg eller knapp', () => {
    const steg = medSvar(nyFil(START, fil()).skjema, svarMedFeil([5, 7]));
    expect(steg.fokus).toBe('feiloverskrift');
    expect(feilboks(steg.skjema.fase)).toEqual({
      overskrift: 'Fila har 2 feil. Marin har ikke laget noen prognose.',
      linjer: ['Rad 5: lusetallet «abc» er ikke et tall.', 'Rad 7: lusetallet «abc» er ikke et tall.'],
      resten: null,
    });
    expect(anleggsvalg(steg.skjema)).toBeNull();
    expect(omradevisning(steg.skjema)).toBeNull();
    expect(knappetilstand(steg.skjema.fase)).toBe('skjult');
    expect(statustekst(steg.skjema.fase)).toBe('');
  });

  it('med 25 feil viser de 20 i svaret og en linje om de 5 andre', () => {
    const rader = Array.from({ length: 20 }, (_, i) => i + 2);
    const boks = feilboks(lest(svarMedFeil(rader, 25)).fase);
    expect(boks?.overskrift).toBe('Fila har 25 feil. Marin har ikke laget noen prognose.');
    expect(boks?.linjer).toHaveLength(20);
    expect(boks?.resten).toBe('… og 5 feil til. Rett feilene over og se etter samme feil i resten av fila.');
  });

  it('med ett anlegg med fylke velger anlegget og viser området som tekst', () => {
    const skjema = lest(svarMed(TESTVIK));
    expect(skjema.anlegg).toBe(0);
    expect(anleggsvalg(skjema)).toBeNull();
    expect(omradevisning(skjema)).toEqual({ type: 'utledet', tekst: 'Område: Trøndelag – grense som for sør' });
    expect(knappetilstand(skjema.fase)).toBe('aktiv');
  });

  it('med ett anlegg uten fylke ber om området uten forhåndsvalg', () => {
    const skjema = lest(svarMed(UKJENTVIK));
    expect(omradevisning(skjema)).toEqual({ type: 'valg' });
    expect(skjema.omrade).toBeNull();
  });

  it('med flere anlegg ber om anlegget uten forhåndsvalg og viser ikke noe område før valget', () => {
    const skjema = lest(svarMed(TESTVIK, NORDVIK, UKJENTVIK));
    expect(anleggsvalg(skjema)).toEqual([TESTVIK, NORDVIK, UKJENTVIK]);
    expect(skjema.anlegg).toBeNull();
    expect(omradevisning(skjema)).toBeNull();
    expect(omradevisning(velgAnlegg(skjema, 1).skjema)).toEqual({
      type: 'utledet',
      tekst: 'Område: Troms – grense som for nord',
    });
  });

  const NESTE_STEG = [
    ['flere anlegg', [TESTVIK, NORDVIK], 'velgAnlegg'],
    ['ett anlegg uten fylke', [UKJENTVIK], 'omrade'],
    ['ett anlegg med fylke', [TESTVIK], 'visPrognose'],
  ] as const;

  it.each(NESTE_STEG)('for den første fila med %s flytter fokus til neste steg', (_navn, anlegg, mal) => {
    expect(medSvar(nyFil(START, fil()).skjema, svarMed(...anlegg)).fokus).toBe(mal);
  });

  it.each(NESTE_STEG)('etter en rettet fil med %s flytter fokus til neste steg', (_navn, anlegg, mal) => {
    const medFeil = lest(svarMedFeil([5]));
    const leser = nyFil(medFeil, fil()).skjema;
    const steg = medSvar(leser, svarMed(...anlegg));
    expect(feilboks(steg.skjema.fase)).toBeNull();
    expect(steg.fokus).toBe(mal);
  });

  it('etter en for stor fil flytter neste fil uten feil fokus til neste steg', () => {
    const forStor = nyFil(START, fil('stor.xlsx', MAKS_STORRELSE + 1)).skjema;
    expect(medSvar(nyFil(forStor, fil()).skjema, svarMed(TESTVIK)).fokus).toBe('visPrognose');
  });

  it('beholder områdevalget når Kari bytter anlegg i samme fil (avgjort 2026-12-08)', () => {
    const skjema = velgOmrade(velgAnlegg(lest(svarMed(UKJENTVIK, UKJENTVIK)), 0).skjema, 'nord').skjema;
    const byttet = velgAnlegg(skjema, 1).skjema;
    expect(byttet.omrade).toBe('nord');
    expect(visPrognose(byttet).valg?.omrade).toBe('nord');
  });

  it('endrer ingenting når siden ikke venter på et svar', () => {
    const skjema = lest(svarMed(TESTVIK));
    expect(medSvar(skjema, svarMedFeil([5]))).toEqual({ skjema, fokus: null });
    expect(utenSvar(skjema)).toEqual({ skjema, fokus: null });
  });
});

describe('uten svar fra API-et', () => {
  it('står den generelle meldingen i statusregionen, uten fokus, valg eller knapp', () => {
    const steg = utenSvar(nyFil(START, fil()).skjema);
    expect(steg.fokus).toBeNull();
    expect(statustekst(steg.skjema.fase)).toBe('Marin fikk ikke svar fra serveren. Prøv igjen om litt.');
    expect(feilboks(steg.skjema.fase)).toBeNull();
    expect(knappetilstand(steg.skjema.fase)).toBe('skjult');
  });
});

describe('før en fil er valgt', () => {
  it('er statusregionen tom, og «Vis prognose» vises ikke', () => {
    expect(statustekst(START.fase)).toBe('');
    expect(knappetilstand(START.fase)).toBe('skjult');
    expect(feilboks(START.fase)).toBeNull();
  });
});

describe('«Vis prognose»', () => {
  it('uten anlegg gir teksten om anlegget og fokus på første anlegg', () => {
    const steg = visPrognose(lest(svarMed(TESTVIK, NORDVIK)));
    expect(steg.fokus).toBe('forsteAnlegg');
    expect(steg.valg).toBeNull();
    expect(gruppefeil(steg.skjema)).toEqual({ anlegg: true, omrade: false });
  });

  it('uten område gir teksten om området og fokus på «Sør»', () => {
    const steg = visPrognose(lest(svarMed(UKJENTVIK)));
    expect(steg.fokus).toBe('omrade');
    expect(steg.valg).toBeNull();
    expect(gruppefeil(steg.skjema)).toEqual({ anlegg: false, omrade: true });
  });

  it('uten anlegg gir ikke teksten om området, fordi området står for det valgte anlegget', () => {
    const steg = visPrognose(lest(svarMed(UKJENTVIK, TESTVIK)));
    expect(gruppefeil(steg.skjema)).toEqual({ anlegg: true, omrade: false });
    expect(gruppefeil(velgAnlegg(steg.skjema, 0).skjema)).toEqual({ anlegg: false, omrade: false });
  });

  it('teksten forsvinner når valget er gjort', () => {
    const utenAnlegg = visPrognose(lest(svarMed(TESTVIK, UKJENTVIK))).skjema;
    expect(gruppefeil(velgAnlegg(utenAnlegg, 0).skjema).anlegg).toBe(false);
    const utenOmrade = visPrognose(lest(svarMed(UKJENTVIK))).skjema;
    expect(gruppefeil(velgOmrade(utenOmrade, 'sor').skjema).omrade).toBe(false);
  });

  it.each([
    ['utledet område', svarMed(TESTVIK), (s: Skjema) => s, 'sor'],
    ['valgt område', svarMed(UKJENTVIK), (s: Skjema) => velgOmrade(s, 'nord').skjema, 'nord'],
    ['valgt anlegg med utledet område', svarMed(UKJENTVIK, NORDVIK), (s: Skjema) => velgAnlegg(s, 1).skjema, 'nord'],
  ] as const)('med %s gir valgene uten tekst og uten fokus', (_navn, svar, velg, omrade) => {
    const steg = visPrognose(velg(lest(svar)));
    expect(steg.fokus).toBeNull();
    expect(steg.valg?.omrade).toBe(omrade);
    expect(steg.valg?.filnavn).toBe('lusetall.xlsx');
    expect(gruppefeil(steg.skjema)).toEqual({ anlegg: false, omrade: false });
  });

  it('gjør ingenting før fila er lest', () => {
    const leser = nyFil(START, fil()).skjema;
    expect(visPrognose(leser)).toEqual({ skjema: leser, fokus: null, valg: null });
  });
});

describe('opplasteren', () => {
  function stubFetch() {
    const svar: Array<(verdi: Response) => void> = [];
    const signaler: AbortSignal[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((_sti: string, init: RequestInit) => {
        signaler.push(init.signal as AbortSignal);
        return new Promise<Response>((ferdig, feilet) => {
          svar.push(ferdig);
          init.signal?.addEventListener('abort', () => feilet(new DOMException('avbrutt', 'AbortError')));
        });
      }),
    );
    return { svar, signaler };
  }

  const JSON_SVAR = (kropp: unknown, status = 200) =>
    new Response(JSON.stringify(kropp), { status, headers: { 'content-type': 'application/json' } });

  const FIL = new File(['x'], 'lusetall.xlsx');

  it('gir svaret videre', async () => {
    const { svar } = stubFetch();
    const levert = vi.fn();
    lagOpplaster(levert).send(FIL);
    svar[0]?.(JSON_SVAR(svarMed(TESTVIK)));
    await vi.waitFor(() => expect(levert).toHaveBeenCalledWith(svarMed(TESTVIK)));
  });

  it('gir null når API-et svarer med en annen status enn 200', async () => {
    const { svar } = stubFetch();
    const levert = vi.fn();
    lagOpplaster(levert).send(FIL);
    svar[0]?.(JSON_SVAR({ detail: 'Feil' }, 500));
    await vi.waitFor(() => expect(levert).toHaveBeenCalledWith(null));
  });

  it('gir null ved nettverksfeil', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const levert = vi.fn();
    lagOpplaster(levert).send(FIL);
    await vi.waitFor(() => expect(levert).toHaveBeenCalledWith(null));
  });

  it('gir null når tiden er ute', async () => {
    vi.useFakeTimers();
    try {
      stubFetch();
      const levert = vi.fn();
      lagOpplaster(levert).send(FIL);
      await vi.advanceTimersByTimeAsync(OPPLASTING_TIDSGRENSE_MS);
      expect(levert).toHaveBeenCalledWith(null);
    } finally {
      vi.useRealTimers();
    }
  });

  it('gir null når filnavnet ikke kan kodes, i stedet for å kaste', async () => {
    stubFetch();
    const levert = vi.fn();
    // En ensom surrogat får `encodeURIComponent` til å kaste `URIError`.
    expect(() => lagOpplaster(levert).send({ name: '\uD800.xlsx' } as File)).not.toThrow();
    await vi.waitFor(() => expect(levert).toHaveBeenCalledWith(null));
  });

  it('avbryter forrige fil når en ny sendes, og gir bare svaret for den nye', async () => {
    const { svar, signaler } = stubFetch();
    const levert = vi.fn();
    const opplaster = lagOpplaster(levert);
    opplaster.send(FIL);
    opplaster.send(new File(['y'], 'ny.xlsx'));
    expect(signaler[0]?.aborted).toBe(true);
    expect(signaler[1]?.aborted).toBe(false);
    svar[1]?.(JSON_SVAR(svarMed(NORDVIK)));
    await vi.waitFor(() => expect(levert).toHaveBeenCalledTimes(1));
    expect(levert).toHaveBeenCalledWith(svarMed(NORDVIK));
  });

  it('gir ingenting etter stopp', async () => {
    const { signaler } = stubFetch();
    const levert = vi.fn();
    const opplaster = lagOpplaster(levert);
    opplaster.send(FIL);
    opplaster.stopp();
    expect(signaler[0]?.aborted).toBe(true);
    await new Promise((ferdig) => setTimeout(ferdig, 0));
    expect(levert).not.toHaveBeenCalled();
  });
});

describe('grensen på 4 MB', () => {
  const sti = new URL('../../backend/src/marin/kilder/opplasting.py', import.meta.url);
  const BACKEND = readFileSync(sti, 'utf8').replace(/\r\n/g, '\n');

  it('er den samme som i backend', () => {
    expect(MAKS_STORRELSE).toBe(4 * 1024 * 1024);
    expect(BACKEND).toContain('MAKS_STORRELSE: Final = 4 * 1024 * 1024\n');
  });

  it('har den samme meldingen som i backend', () => {
    expect(BACKEND).toContain(`FOR_STOR: Final = "${tekster.opplasting.forStor}"\n`);
  });
});
