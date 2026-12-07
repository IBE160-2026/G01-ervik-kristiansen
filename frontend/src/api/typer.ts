/**
 * Typenavnene for svarene og bodyene i API-et, ett per skjema i `backend/openapi.json`. De
 * hentes fra `schema.ts`, som `npm run typer` lager, så komponentene slipper å skrive
 * `components['schemas']['…']`.
 */
import type { components } from './schema';

type Skjemaer = components['schemas'];

export type AnleggInfo = Skjemaer['AnleggInfo'];
export type Anleggsvar = Skjemaer['Anleggsvar'];
export type Arsak = Skjemaer['Arsak'];
export type Detaljsvar = Skjemaer['Detaljsvar'];
export type EstimertUke = Skjemaer['EstimertUke'];
export type Farge = Skjemaer['Farge'];
export type Feil = Skjemaer['Feil'];
export type Graf = Skjemaer['Graf'];
export type Grafpunkt = Skjemaer['Grafpunkt'];
export type Kryssing = Skjemaer['Kryssing'];
export type OpplastetAnlegg = Skjemaer['OpplastetAnlegg'];
export type Opplastingssvar = Skjemaer['Opplastingssvar'];
export type Prognoseforesporsel = Skjemaer['Prognoseforesporsel'];
export type Serie = Skjemaer['Serie'];
export type Status = Skjemaer['Status'];
export type Tabellrad = Skjemaer['Tabellrad'];
export type Telling = Skjemaer['Telling'];
export type Uke = Skjemaer['Uke'];

/** Et kjent område, `sor` eller `nord`. Skjemaet har det som en del av to modeller, ikke eget. */
export type Omradekode = Prognoseforesporsel['omrade'];
