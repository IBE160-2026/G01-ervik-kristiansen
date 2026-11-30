---
title: 'Story 2.5: Prognose for et anlegg i API-et'
type: 'feature'
created: '2026-11-30'
status: 'ready-for-dev'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-2-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Rutene for anlegget og prognosen svarer 501. Detaljsiden (2.7–2.9) kan derfor ikke vise status, estimert uke, tabell eller graf (FR7, FR8, FR16–FR18, FR20a, AD-13, AD-14).

**Approach:** Kjernen får funksjoner som lager tabellradene og grafen fra serien og `Vurdering`. API-et setter dem sammen med status i `bygg_detaljsvar`, og de to rutene bruker det innebygde datasettet. De tre forklarende tekstfeltene er tomme strenger til Story 2.6.

## Boundaries & Constraints

**Always:**
- Valget av tabelluker, grafuker, trendverdier, grense og kryssingsetikett ligger i `marin.kjerne` (AD-1, AD-2). `bygg_detaljsvar(info, serie, omrade, analyseuke, kilde)` ligger i `marin.api`, kaller `vurder` én gang med hele serien og regner ikke selv.
- Ingen verdi fra uker etter analyseuka `a` er med i svaret, heller ikke som målt verdi i grafen (FR8).
- **Tabellen** har alltid 5 rader, eldste først. `siste_telling` er sann bare i uka til `Vurdering.siste_telling` (t). Ukene er:
  - a − 5 til a − 1 ved `ingen_ny_telling` (FR20a)
  - t − 4 til t når t er a eller a − 1 (FR17)
  - a − 4 til a ellers, altså uten telling, eller ved ukjent område med eldre t («De siste 5 ukene» i EXPERIENCE.md)
- **Grafen** har ett punkt per uke, uten hull, fra tabellens første uke til og med a + 6, for alle statuser.
  - **Beslutning, Fredrik 2026-11-30:** Ved `ingen_ny_telling` starter grafen derfor i a − 5, som i skissen, og ikke i t − 4 (DESIGN.md og epics). Er siste telling eldre enn det, har grafen ingen målte punkter.
  - `malt` er tellingen i uka, eller `null` når den ikke er telt. Den er aldri 0 for en uke uten telling.
  - `trend` er `Trend.estimat` i alle punktene når `Vurdering` har trend (DESIGN.md: «gjennom vinduet»), ellers `null`.
  - `grense` er R1-grensen i uka, eller `null` ved ukjent område.
  - `kryssing` finnes bare når `estimert_uke` finnes. Teksten er `{symbol} Varsel {uke}` eller `{symbol} Følg med {uke}`, med `format_uke_i_tekst`, så året er med når det er et annet enn analyseukas.
- `analyseuker` er ukene fra `FORSTE_UKE` til `SISTE_UKE` fra `marin.kjerne.uker`, nyeste først. `standard_analyseuke` er `SISTE_UKE` (AD-14).
- Alle svar lager `AnleggInfo` med `til_anlegginfo`, så kommunen får vanlig skrivemåte (beslutning i Story 2.4).
- **Feil:**
  - Ukjent lokalitetsnummer gir 404 med `{"detail": "Fant ikke anlegget."}`, også når uka er ugyldig. 404 føres opp i `openapi.json` for de to rutene.
  - En uke utenfor `analyseuker` gir 422 i samme form som FastAPIs egne valideringsfeil, så 422 har én form i kontrakten.

**Never:**
- Ingen tekst i `forklaring`, `tekstoppsummering` eller `usikkerhetstekst`, og ingen lesing av `backtest.json` (2.6).
- Ingen endring i `vurder`, `Vurdering`, trendregningen, `datasett.json` eller feltene i `Detaljsvar` og `Anleggsvar`.
- Ingen endring i frontend utenom den genererte `schema.ts`. Ingen nye avhengigheter og ingen ruter for opplasting.

## I/O & Edge-Case Matrix

Anleggene kommer fra testdatasettet. T10 har T8-tellingene. Alle er i sør, unntatt T7 (uten fylke).

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Anlegg | `/api/anlegg/{nr}` | 94 uker fra 2026 uke 42 til 2025 uke 1, standard 2026 uke 42, uten 2026 uke 43, 2024 uke 52 og 2025 uke 53 | Ukjent nr: 404 |
| T5, a = 34 | prognose | `estimert_uke` 38 om 4. Målt 30–34, trend 30–40, grense 0,5 i alle. «! Følg med uke 38» | N/A |
| T6, a = 14 | prognose | Grense 0,5 til og med uke 15, 0,2 i uke 16–20. «✕ Varsel uke 16» | N/A |
| T7, a = 34 | ukjent område | Målte verdier, `grense` og `trend` `null`, ingen kryssing | N/A |
| T8, a = 40 | hull i serien | Tabell 36–40: 0,20 / `null` / 0,28 / `null` / 0,36, siste telling uke 40. `malt` er `null` i 37 og 39 | N/A |
| T9, a = 40 | for lite data | Tabell 36–40, ingen trend, kryssing eller estimert uke | N/A |
| T10, a = 41 | t = a − 1 | `estimert_uke` 44 om 3. Tabell 36–40. «✕ Varsel uke 44» | N/A |
| T10, a = 42 | ingen ny telling | Tabell 37–41: `null` / 0,28 / `null` / 0,36 / `null`, siste telling uke 40. Graf 37–48 | N/A |
| Gammel telling | t eldre enn a − 5 | Tabell a − 5 til a − 1, alle `null`, ingen siste telling. Graf a − 5 til a + 6 uten målte punkter | N/A |
| T11, a = 30 | brudd nå | Målt i 29 og 30, grense, ingen trend, kryssing eller estimert uke | N/A |
| T12, a = 2026 uke 2 | årsskifte | Tabell 2025 uke 50 til 2026 uke 2. `estimert_uke` 2026 uke 3 om 1. «✕ Varsel uke 3» | N/A |
| Estimert i neste år | a = 2026 uke 52 (kjernen, ikke ruten) | «✕ Varsel uke 1, 2027» | N/A |
| FR8 | T5 + 0,90 i uke 36 | a = 34: likt T5 utenom `anlegg`. a = 36: «✕ Brudd nå» | N/A |
| Ingen telling | `a` før første telling | Tabell a − 4 til a, alle `null`, ingen siste telling | N/A |
| Kort serie | a = 2025 uke 1 | 5 rader fra 2024 uke 49, `null` før første rad i datasettet | N/A |
| Fallende trend | estimat under 0 | `trend` 0, aldri negativ | N/A |
| Ugyldig uke | 2026/43, 2024/52, 2025/53, 2026/0, 2026/99 | — | 422, aldri 500 |
| Ukjent nr og ugyldig uke | `/api/anlegg/1/prognose?ar=2026&uke=99` | — | 404 |

</frozen-after-approval>

## Code Map

- `backend/src/marin/kjerne/status.py` -- `vurder` og `Vurdering` (`arsak`, `symbol`, `tekst`, `uke_tekst`, `estimert_uke`, `siste_telling`, `trend`). `trend` finnes bare ved varsel, følg med og ingen kryssing. Ved ukjent område kan `siste_telling` være vilkårlig gammel eller `None`. Endres ikke.
- `backend/src/marin/kjerne/trend.py` -- `Trend.estimat(uke)` er avrundet til 2 desimaler og aldri under 0. Bare linje 14 i docstringen endres («Status kommer i Story 1.5.» er utdatert, `deferred-work.md`).
- `backend/src/marin/kjerne/uker.py` (`pluss`, `mellom`, `alle_uker`), `lusegrense.py` (`grense` gir `None` ved ukjent område), `konstanter.py` (`FORSTE_UKE`, `SISTE_UKE`, `VINDU`, `HORISONT`), `formatering.py` (`format_uke_i_tekst`), `omrade.py` (`omrade_fra_fylke`) -- gjenbrukes.
- `kjerne.Uke(2025, 53)` gir `ValueError`. Ruten må derfor sammenligne `(ar, uke)` med lista før den lager en `Uke`.
- `backend/src/marin/api/app.py` -- rutene (linje 94–103), `_ikke_bygget` (fjernes) og `til_anlegginfo`. `bygg_detaljsvar` trenger `til_anlegginfo`, så den flyttes ut av `app.py` for å unngå sirkulær import. `test_api_sok.py` importerer den fra `marin.api.app`.
- `backend/src/marin/api/modeller.py` -- alle modellene har `from_attributes=True`, så de kan lages fra kjernens dataclasses. 404-svaret trenger en liten modell med `detail`.
- `backend/src/marin/kilder/datasett.py` -- `Datasett.fra_json` leser testdatasettet. `datasett.anlegg` er par av `(AnleggInfo, Serie)`, med unike numre i det ekte settet.
- `backend/tests/test_api_app.py` -- 501-testen fjernes. `hent_datasett` kan overstyres med `app.dependency_overrides`. 10560 finnes i datasettet.
- `backend/tests/hjelp_serie.py` (T5, T6, T8, T12) og `test_status.py` (T9, T11, FLAT) -- fasittellingene.
- `backend/tests/test_kjerne_importer.py` -- kjernen importerer bare stdlib og seg selv, uten `round`. `test_kjernen_har_moduler` lister modulene.
- `frontend/src/api/schema.ts` -- lages med `npm run typer`. `tests/schema.test.ts` feiler når den er utdatert.
- `frontend/src/api/klient.ts` -- `ApiFeil.detail` er tekst ved 404 og `null` når 422 har en liste. Endres ikke.

## Tasks & Acceptance

**Execution:**
- [ ] `backend/src/marin/kjerne/detalj.py` -- frosne typer `Tabellrad`, `Grafpunkt`, `Kryssing` og `Graf` med samme felt som API-modellene (AD-3), og funksjonene `tabell(serie, analyseuke, vurdering)` og `graf(serie, omrade, analyseuke, vurdering)`. Story 2.6 bruker dem til tekstoppsummeringen.
- [ ] `backend/src/marin/api/detaljsvar.py` -- `til_anlegginfo` (flyttet) og `bygg_detaljsvar`.
- [ ] `backend/src/marin/api/modeller.py` og `app.py` -- 404-modellen, de to rutene og en oppdatert moduldocstring. Fjern `_ikke_bygget`.
- [ ] `backend/openapi.json` og `frontend/src/api/schema.ts` -- lages på nytt med kommandoene i README.
- [ ] `backend/tests/data/api_t5_t12.json` -- i formatet til `datasett.json`: T5–T12 (T8 uten rader for uke 37 og 39, T10 med `null`-rader), T5 + 0,90 i uke 36, og ett grønt anlegg.
- [ ] `backend/tests/test_detalj.py` -- tabell og graf i kjernen: matriseradene, alle 7 årsakene, og at feltene er de samme som i API-modellene.
- [ ] `backend/tests/test_api_prognose.py` -- matriseradene gjennom `TestClient` med testdatasettet, og at tellingene i fila er de samme som i `hjelp_serie.py`. Over hele det ekte datasettet for 2026 uke 42, 2025 uke 1 og 2026 uke 1: 5 sammenhengende tabellrader, sammenhengende grafuker fra tabellens første uke til a + 6, og ingen målt verdi etter `a`.
- [ ] `backend/tests/test_api_app.py`, `test_api_sok.py` og `test_kjerne_importer.py` -- fjern 501-testen, rett importen, legg til `detalj.py`, og test at 404 står i skjemaet for begge rutene.
- [ ] `backend/src/marin/kjerne/trend.py` (linje 14) og `backend/tests/data/format.json` (`beskrivelse` nevner `formatGrense`, som ikke finnes i frontend) -- rett de to utdaterte tekstene, som ventet på en story som endrer backend (`issues.md`).

**Acceptance Criteria:**
- Gitt `uv run pytest`, når testene kjører, så består alle, også de 626 fra før (utenom 501-testen som fjernes).
- Gitt `npm test` og `npm run build` i `frontend/`, når de kjører, så består begge med den nye `schema.ts`.
- Gitt appen startet med uvicorn, når `/api/anlegg/10560` og `/api/anlegg/10560/prognose?ar=2026&uke=42` hentes, så svarer begge 200, kommunen er «Tromsø», lusetall er JSON-tall, og de tre tekstfeltene er `""`.

## Implementation Notes

## Spec Change Log

## Review Triage Log

## Design Notes

**Uker før 2025 uke 1.** Ved de første analyseukene (2025 uke 1–5) går tabellen tilbake til 2024, der Marin ikke har data. Epics krever alltid 5 rader med verdi eller `null`, så ukene vises som «ikke telt».

**Grafen ved «Ingen ny telling» (til Story 2.6 og 2.8).** I 2026 uke 42 har 313 av 1 092 anlegg denne statusen, og hos 273 er siste telling eldre enn a − 5. Grafen deres har ingen målte punkter, så 2.6 må tilpasse «Grafen og tabellen viser målte tall og grensen.» og tekstoppsummeringen.

**422 i FastAPIs form.** `RequestValidationError` fra ruten gir den samme lista som `openapi.json` allerede lover for 422. En tekst i `detail` ville gitt to former. Frontend viser uansett bare uker fra lista.

**Trend før første telling.** DESIGN.md tegner trenden «gjennom vinduet», så den har verdi fra første uke i grafen, også når de første ukene ikke er telt. Det gjelder omtrent 6,5 % av prognosene.

## Verification

**Commands:**
- `cd backend && uv run pytest` -- forventet: alle består.
- `cd backend && uv run python -m marin.api.openapi`, så `cd frontend && npm run typer` -- forventet: ingen ny diff etter at filene er committet.
- `cd frontend && npm test && npm run build` -- forventet: begge består.
- `git diff --stat` mot baseline -- forventet: ingen endring i `datasett.json`, `backtest.json` eller `frontend/` utenom `schema.ts`.
