/**
 * Svar fra `POST /api/opplasting` til testene av opplastingssiden. Anleggene er som i
 * `backend/tests/data/opplasting/gyldig_tre_anlegg.xlsx`: Testvik i Trøndelag (sør), Nordvik i
 * Troms (nord) og Ukjentvik uten fylke.
 */
import type { OpplastetAnlegg, Opplastingssvar } from '@/api/typer';

function lagAnlegg(
  lokalitetsnr: number,
  navn: string,
  kommune: string | null,
  fylke: string | null,
  omrade: 'sor' | 'nord' | null,
): OpplastetAnlegg {
  const uke = { ar: 2026, uke: 40 };
  return {
    info: { lokalitetsnr, navn, kommune, fylke },
    serie: { tellinger: [{ uke, verdi: 0.1 }] },
    omrade_utledet: omrade,
    omrade_tekst: omrade === null ? null : `Område: ${fylke} – grense som for ${omrade === 'sor' ? 'sør' : 'nord'}`,
    analyseuker: [uke],
    standard_analyseuke: uke,
  };
}

export const TESTVIK = lagAnlegg(10001, 'Testvik', 'Hitra', 'Trøndelag', 'sor');
export const NORDVIK = lagAnlegg(10002, 'Nordvik', 'Tromsø', 'Troms', 'nord');
export const UKJENTVIK = lagAnlegg(10003, 'Ukjentvik', null, null, null);

/** Et svar uten feil med `anlegg`. */
export function svarMed(...anlegg: OpplastetAnlegg[]): Opplastingssvar {
  return { filnavn: 'lusetall.xlsx', anlegg, feil: [], antall_feil: 0 };
}

/** Et svar med feilene i radene `rader` og `antall` feil i alt. */
export function svarMedFeil(rader: readonly number[], antall = rader.length): Opplastingssvar {
  return {
    filnavn: 'lusetall.xlsx',
    anlegg: [],
    feil: rader.map((rad) => ({ rad, melding: `Rad ${rad}: lusetallet «abc» er ikke et tall.` })),
    antall_feil: antall,
  };
}
