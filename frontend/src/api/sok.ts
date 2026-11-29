/**
 * Søket etter anlegg, `GET /api/anlegg?q=` (FR4–FR6). Backend trimmer søketeksten og
 * sorterer treffene, så kallet sender teksten som den er.
 */
import { hentJson } from './klient';
import type { AnleggInfo } from './typer';

/**
 * Anleggene som passer `q`. Teksten kodes med `encodeURIComponent`, så æ, ø, å, mellomrom og
 * `&` kommer fram uendret. Feil og avbrudd fra `signal` slipper gjennom som i `hentJson`.
 */
export function sokAnlegg(q: string, signal?: AbortSignal): Promise<AnleggInfo[]> {
  return hentJson<AnleggInfo[]>(`/api/anlegg?q=${encodeURIComponent(q)}`, signal);
}
