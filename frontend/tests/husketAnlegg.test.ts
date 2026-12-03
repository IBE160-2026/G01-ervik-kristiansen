/**
 * Husket anlegg (`lib/husketAnlegg.ts`, FR6b, AD-8, AD-15): lagring, lesing og glemming, også når
 * lagringen mangler eller feiler, og om forsiden skal sende videre når appen åpnes. `localStorage`
 * og `performance` byttes ut, så testene trenger ingen nettleser. Samspillet med sidene sjekkes i
 * Chrome.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Detaljsvar } from '@/api/typer';
import { type Apningsinfo, glemAnlegg, husketNr, huskAnlegg, NOKKEL } from '@/lib/husketAnlegg';

/** En lagring i minnet med det `husketAnlegg` bruker av `localStorage`. */
function lagLagring(start: Record<string, string> = {}) {
  const data = new Map(Object.entries(start));
  const lagring = {
    getItem: (nokkel: string) => data.get(nokkel) ?? null,
    setItem: (nokkel: string, verdi: string) => {
      data.set(nokkel, String(verdi));
    },
    removeItem: (nokkel: string) => {
      data.delete(nokkel);
    },
  };
  vi.stubGlobal('localStorage', lagring);
  return data;
}

/** En lagring der alt kaster, som når nettleseren sperrer den eller den er full. */
function kastendeLagring() {
  const kast = () => {
    throw new DOMException('Lagringen er sperret.', 'SecurityError');
  };
  vi.stubGlobal('localStorage', { getItem: kast, setItem: kast, removeItem: kast });
}

/** Et svar for 12594 med analyseuke 2025 uke 30. Testene trenger bare kilden, anlegget og uka. */
function svar(kilde: Detaljsvar['kilde']): Detaljsvar {
  return {
    kilde,
    anlegg: { lokalitetsnr: 12594, navn: 'Breidvika', kommune: 'Hitra', fylke: 'Trøndelag' },
    analyseuke: { ar: 2025, uke: 30 },
  } as Detaljsvar;
}

/** Appen åpnet på forsiden med en vanlig navigasjon. */
const APNET: Apningsinfo = { sti: '/', sok: '', anker: '', type: 'navigate', fraMarin: false };

/** Modulen på nytt, som i et nytt dokument, så den ikke har spurt før. */
async function nyttDokument() {
  vi.resetModules();
  return import('@/lib/husketAnlegg');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('huskAnlegg', () => {
  it('lagrer bare lokalitetsnummeret for et innebygd anlegg, ikke uka eller tallene', () => {
    const data = lagLagring();
    huskAnlegg(svar('innebygd'));
    expect(Object.fromEntries(data)).toEqual({ 'marin.sistViste': '12594' });
  });

  it('lagrer ikke opplastede data, og beholder det som var husket', () => {
    const data = lagLagring({ [NOKKEL]: '10560' });
    huskAnlegg(svar('opplastet'));
    expect(Object.fromEntries(data)).toEqual({ 'marin.sistViste': '10560' });
  });

  it('feiler ikke når lagringen kaster eller mangler', () => {
    kastendeLagring();
    expect(() => huskAnlegg(svar('innebygd'))).not.toThrow();
    vi.stubGlobal('localStorage', undefined);
    expect(() => huskAnlegg(svar('innebygd'))).not.toThrow();
  });
});

describe('husketNr', () => {
  it('gir nummeret som er husket', () => {
    lagLagring({ [NOKKEL]: '12594' });
    expect(husketNr()).toBe('12594');
  });

  it.each([
    ['ingenting husket', {}],
    ['tom tekst', { [NOKKEL]: '' }],
    ['ikke bare sifre', { [NOKKEL]: 'abc' }],
    ['tall med tegn etter', { [NOKKEL]: '12594x' }],
  ])('gir `null` ved %s', (_navn, start: Record<string, string>) => {
    lagLagring(start);
    expect(husketNr()).toBeNull();
  });

  it('gir `null` når lagringen kaster eller mangler', () => {
    kastendeLagring();
    expect(husketNr()).toBeNull();
    vi.stubGlobal('localStorage', undefined);
    expect(husketNr()).toBeNull();
  });
});

describe('glemAnlegg', () => {
  it('glemmer nummeret når det er det huskede', () => {
    const data = lagLagring({ [NOKKEL]: '99999999' });
    glemAnlegg('99999999');
    expect(data.size).toBe(0);
  });

  it('beholder et annet husket nummer', () => {
    const data = lagLagring({ [NOKKEL]: '12594' });
    glemAnlegg('99999999');
    expect(Object.fromEntries(data)).toEqual({ 'marin.sistViste': '12594' });
  });

  it('feiler ikke når lagringen kaster eller mangler', () => {
    kastendeLagring();
    expect(() => glemAnlegg('12594')).not.toThrow();
    vi.stubGlobal('localStorage', undefined);
    expect(() => glemAnlegg('12594')).not.toThrow();
  });
});

describe('adresseVedApning', () => {
  it('sender til det huskede anlegget når appen åpnes på forsiden', async () => {
    const { adresseVedApning } = await nyttDokument();
    lagLagring({ [NOKKEL]: '12594' });
    expect(adresseVedApning(APNET)).toBe('/anlegg/?nr=12594&husket=1');
  });

  it('svarer bare første gang i et dokument, så logoen og «Bytt anlegg» gir forsiden', async () => {
    const { adresseVedApning } = await nyttDokument();
    lagLagring({ [NOKKEL]: '12594' });
    expect(adresseVedApning(APNET)).toBe('/anlegg/?nr=12594&husket=1');
    expect(adresseVedApning(APNET)).toBeNull();
  });

  it('gir forsiden ved første besøk, også når et anlegg er vist senere i samme dokument', async () => {
    const { adresseVedApning } = await nyttDokument();
    const data = lagLagring();
    expect(adresseVedApning(APNET)).toBeNull();
    data.set(NOKKEL, '12594');
    expect(adresseVedApning(APNET)).toBeNull();
  });

  const VIDERE = '/anlegg/?nr=12594&husket=1';

  it.each<[string, Apningsinfo | null, string | null]>([
    ['søk i adressen', { ...APNET, sok: '?sok=K%C3%A5rvik' }, null],
    ['«Søk / bytt» i ny fane', { ...APNET, anker: '#sok' }, null],
    ['et annet anker', { ...APNET, anker: '#topp' }, VIDERE],
    ['åpnet på detaljsiden', { ...APNET, sti: '/anlegg/', sok: '?nr=12594' }, null],
    ['tilbake/frem', { ...APNET, type: 'back_forward' }, null],
    ['ny lasting', { ...APNET, type: 'reload' }, VIDERE],
    ['logoen eller «Bytt anlegg» i ny fane', { ...APNET, fraMarin: true }, null],
    ['ny lasting av en fane åpnet fra Marin', { ...APNET, type: 'reload', fraMarin: true }, VIDERE],
    ['tilbake/frem til en fane åpnet fra Marin', { ...APNET, type: 'back_forward', fraMarin: true }, null],
    ['ukjent åpning', null, null],
  ])('%s', async (_navn, apning, forventet) => {
    const { adresseVedApning } = await nyttDokument();
    lagLagring({ [NOKKEL]: '12594' });
    expect(adresseVedApning(apning)).toBe(forventet);
  });

  it.each([
    ['ugyldig verdi', () => lagLagring({ [NOKKEL]: 'abc' })],
    ['lagring som kaster', kastendeLagring],
    ['ingen lagring', () => vi.stubGlobal('localStorage', undefined)],
  ])('gir forsiden ved %s', async (_navn, lagring) => {
    const { adresseVedApning } = await nyttDokument();
    lagring();
    expect(adresseVedApning(APNET)).toBeNull();
  });

  describe('åpningen fra `performance`', () => {
    /** `performance` med navigasjonen dokumentet ble åpnet med. */
    function apnet(adresse: string, type: string) {
      vi.stubGlobal('performance', {
        getEntriesByType: (navn: string) => (navn === 'navigation' ? [{ name: adresse, type }] : []),
      });
    }

    it('leser stien og typen fra navigasjonen', async () => {
      const { adresseVedApning } = await nyttDokument();
      lagLagring({ [NOKKEL]: '12594' });
      apnet('http://127.0.0.1:8765/', 'navigate');
      expect(adresseVedApning()).toBe('/anlegg/?nr=12594&husket=1');
    });

    it('ser ankeret i adressen', async () => {
      const { adresseVedApning } = await nyttDokument();
      lagLagring({ [NOKKEL]: '12594' });
      apnet('http://127.0.0.1:8765/#sok', 'navigate');
      expect(adresseVedApning()).toBeNull();
    });

    it.each([
      ['en side i Marin', 'http://127.0.0.1:8765/anlegg/?nr=12594', null],
      ['et annet nettsted', 'https://www.example.org/', '/anlegg/?nr=12594&husket=1'],
      ['et annet opphav for Marin', 'http://localhost:8765/anlegg/?nr=12594', '/anlegg/?nr=12594&husket=1'],
      ['ingen henvisning', '', '/anlegg/?nr=12594&husket=1'],
    ])('ser henvisningen fra %s', async (_navn, henvisning, forventet) => {
      const { adresseVedApning } = await nyttDokument();
      lagLagring({ [NOKKEL]: '12594' });
      apnet('http://127.0.0.1:8765/', 'navigate');
      vi.stubGlobal('document', { referrer: henvisning });
      expect(adresseVedApning()).toBe(forventet);
    });

    it('ser typen fra navigasjonen', async () => {
      const { adresseVedApning } = await nyttDokument();
      lagLagring({ [NOKKEL]: '12594' });
      apnet('http://127.0.0.1:8765/', 'back_forward');
      expect(adresseVedApning()).toBeNull();
    });

    it('ser søket i adressen', async () => {
      const { adresseVedApning } = await nyttDokument();
      lagLagring({ [NOKKEL]: '12594' });
      apnet('http://127.0.0.1:8765/?sok=Breidvika', 'navigate');
      expect(adresseVedApning()).toBeNull();
    });

    it('gir forsiden når nettleseren ikke har navigasjonen', async () => {
      const { adresseVedApning } = await nyttDokument();
      lagLagring({ [NOKKEL]: '12594' });
      vi.stubGlobal('performance', { getEntriesByType: () => [] });
      expect(adresseVedApning()).toBeNull();
      const neste = await nyttDokument();
      vi.stubGlobal('performance', undefined);
      expect(neste.adresseVedApning()).toBeNull();
    });
  });
});
