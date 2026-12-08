---
title: 'Story 3.4: Prognose på opplastede data'
type: 'feature'
created: '2026-12-08'
status: 'ready-for-dev'
route: 'dispatch'
baseline_commit: 'e9c2586ff3a2bed8818e4569e21a728d7c98f1b6'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-3-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** «Vis prognose» på opplastingssiden gjør ingenting, og `POST /api/prognose` svarer 501. Kari får derfor ingen prognose for egne tall.

**Approach:** Ruta bygges med `bygg_detaljsvar` og `kilde = opplastet`. «Vis prognose» legger valgene i `opplastetData` og går til `/anlegg/?opplastet=1`, som viser samme detaljside. En lytter i rotlayouten tømmer dataene ved ruteskifte (AD-15).

## Boundaries & Constraints

**Always:**
- **`POST /api/prognose`** gir `Detaljsvar` med `kilde = opplastet`.
  - Svaret har samme usikkerhetstekst som for anleggene i utdraget.
  - Serveren utleder ikke området på nytt og lagrer ingenting.
  - Ruta svarer 422 med FastAPIs `{detail}`, aldri 500, når kjernen avviser bodyen: ugyldig ISO-uke, samme uke to ganger, negative, ikke-endelige eller for store lusetall, eller tom serie.
  - Den svarer også 422 når analyseuka ikke er blant ukene fra første til siste telling i serien.
- **«Vis prognose» med gyldige valg** kaller `sett({filnavn, anlegg, omrade})` og deretter `router.push('/anlegg/?opplastet=1')`. For Excel med fylke er `omrade` lik `omrade_utledet`.
- **`frontend/src/lib/opplastetData.ts`** holder dataene i en variabel på modulnivå, med `sett`, `hent` og `tom`.
- **Tømming:**
  - En lytter i rotlayouten tømmer dataene ved hvert ruteskifte til en annen adresse enn `/anlegg/?opplastet=1`.
  - `Opplastingsskjema` tømmer dem når en ny fil velges.
  - Ingen `useEffect`-opprydding tømmer dataene.
- **`/anlegg/?opplastet=1` uten data** gjør `router.replace('/opplasting/')` og viser reserven i mellomtiden.
- **`/anlegg/?opplastet=1` med data** viser `Detaljvisning` som for et anlegg i utdraget:
  - Analyseukevelgeren har `analyseuker`, og `standard_analyseuke` er valgt.
  - Prognosen hentes per valgt uke som i dag, med 300 ms ventetid og avbrudd, men med `POST /api/prognose` og uten `GET /api/anlegg`.
  - Tittelen, fanetittelen og navnet i statusboksen er `navn`, eller filnavnet når navnet mangler. Stedslinja viser kommune og fylke når fila har dem.
  - «Dine opplastede tall: {filnavn}» står i statusboksen rett under stedslinja, i `meta`. «Dine opplastede tall:» har vekt 700, og hele linja har samme tekstfarge som boksen.
  - «Sist viste anlegg» vises ikke, og ingenting huskes.
  - Feil gir «Marin fikk ikke svar …» og «Prøv igjen», som for anleggene i utdraget.
- **Y-aksen** har alltid høyst 5 steg. Over 25 fortsetter stegene med 10, 20, 50, 100 … (1-2-5), og til og med 25 er aksen som før (avgjort 2026-12-08). Punktet var utsatt fra 2.8 til Epic 3, fordi en tastefeil som 450 i en opplastet fil ellers gir 90 rutenettlinjer.

**Never:**
- Ingen nettleserlagring, ingen lagring på serveren og ingen nye pakker.
- Ingen ny side og ingen endring i modellene. Bygget er fortsatt statisk.
- Ingen CSV (3.5).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Excel med fylke | ett anlegg, «Vis prognose» | `/anlegg/?opplastet=1`, statusboksen med «Dine opplastede tall: fil.xlsx», område `sor` i bodyen | N/A |
| Valgt område | anlegg uten fylke, «Nord» | `omrade: nord` i bodyen | N/A |
| Samme tall | serien til et anlegg i utdraget, området fra fylket, 2026 uke 42 | det samme `Detaljsvar` som `GET /api/anlegg/{nr}/prognose`, bortsett fra `kilde` | N/A |
| Ny uke | en annen uke i velgeren | ny `POST` etter 300 ms, og det forrige kallet avbrytes | N/A |
| Forlater siden | logo, «Bytt anlegg», søk, «Last opp egne tall» | dataene er tømt | N/A |
| Tilbake og fram | tilbakeknappen, så fram-knappen | `/opplasting/`, så `replace` til `/opplasting/` | N/A |
| Ny lasting | `/anlegg/?opplastet=1` uten data | `replace` til `/opplasting/` | N/A |
| Ny åpning | ny fane etter opplastede data | det huskede innebygde anlegget eller forsiden | N/A |
| Ugyldig body | `omrade: ukjent`, uke 54, duplikat, `-1`, `1e300`, tom serie, uke utenfor serien | — | 422 |
| Serverfeil | 5xx, nettverksfeil eller tidsavbrudd | — | meldingen og «Prøv igjen» |
| Høye tall | høyeste verdi 450 | y-aksen 0–500 med steg på 100 | N/A |

</frozen-after-approval>

## Code Map

- `backend/src/marin/api/app.py` -- `prognose_for_opplastet` svarer 501. `hent_prognose` er mønsteret, med `BacktestAvhengighet` og `usikkerhetstekst(backtest)`. `_valgt_analyseuke` viser 422 med `RequestValidationError`.
- `backend/src/marin/api/detaljsvar.py` -- `bygg_detaljsvar(info, serie, omrade, analyseuke, kilde, *, usikkerhetstekst)`.
- `backend/src/marin/api/modeller.py` -- `Prognoseforesporsel`, `Serie`, `Telling` (`Lusetall` er `Decimal`) og `AnleggInfo`. Uendret.
- `backend/src/marin/kjerne/modeller.py` -- `Uke`, `Telling` og `Serie` gir `ValueError` eller `TypeError`. `avrund` gir `decimal.InvalidOperation` fra omtrent 1e26.
- `backend/src/marin/kjerne/uker.py` -- `alle_uker(fra, til)`.
- `backend/tests/test_api_app.py` -- testen for 501 (linje 97) byttes ut. Skjematesten for `/api/prognose` beholdes.
- `backend/openapi.json` og `frontend/src/api/schema.ts` -- lages på nytt hvis doc-kommentaren til ruta endres (README, «uv run python -m marin.api.openapi» og «npm run typer»).
- `frontend/src/lib/detaljutfall.ts` -- `lagDetaljhenter(nr, vis, ukjent)`, `hentUke` og `vent`. Hentingen må kunne starte med kjent anlegg og kjente uker og hente uka med `POST`.
- `frontend/src/components/Detaljer.tsx` -- `Detaljer` leser `nr`, `Anleggsdetaljer` kaller `huskAnlegg`, og `Detaljvisning` og `Tittel` viser siden.
- `frontend/src/components/Statusboks.tsx` -- `Hode`: navnet, stedet og «Prognose regnet fra».
- `frontend/src/components/Opplastingsskjema.tsx` og `frontend/src/lib/opplastingsutfall.ts` -- `visPrognose` gir `valg` (`Valg {filnavn, anlegg, omrade}`), som komponenten ikke bruker ennå. `vedFil`.
- `frontend/src/app/layout.tsx` -- serverkomponent. Lytteren må stå i `<Suspense fallback={null}>`, fordi den bruker `useSearchParams`.
- `frontend/src/api/klient.ts` og `frontend/src/api/opplasting.ts` -- `hentJson` med `method`, `headers` og `body`. `fetch` brukes bare i `src/api/`.
- `frontend/src/tekster.ts` -- `statusboks`.
- `frontend/src/lib/graf.ts` -- `skala`, med `STORE_STEG`, `STORSTE_STEG` og `FLEST_STEG`. Testene er i `tests/graf.test.ts`.
- `frontend/tests/husketkobling.test.tsx`, `detaljside.test.tsx`, `hentdetaljer.test.ts` og `opplastingskobling.test.tsx` -- mønstrene uten DOM.
- `README.md` -- raden FR6b (3) (linje 138) er åpen til opplastede data finnes.

## Tasks & Acceptance

**Execution:**
- [ ] `backend/src/marin/api/app.py` -- bygg ruta: lag kjernens `Serie` og `Uke` fra bodyen, sjekk analyseuka mot `alle_uker` og gjør `ValueError`, `TypeError` og `ArithmeticError` om til 422 -- AD-13, AD-14
- [ ] `backend/tests/` -- tester for svaret, «Samme tall» og hver ugyldige body -- matrisen
- [ ] `frontend/src/api/prognose.ts` (ny) -- `hentOpplastetPrognose(foresporsel, signal)` med JSON-body -- AD-3
- [ ] `frontend/src/lib/opplastetData.ts` (ny) og lytteren i `frontend/src/app/layout.tsx` -- AD-15
- [ ] `frontend/src/lib/detaljutfall.ts` og `frontend/src/components/Detaljer.tsx` -- hentingen og visningen for `opplastet=1`
- [ ] `frontend/src/components/Statusboks.tsx` og `frontend/src/tekster.ts` -- linja for opplastede data -- FR25a
- [ ] `frontend/src/components/Opplastingsskjema.tsx` -- `sett` og `router.push` ved gyldige valg, og `tom` ved ny fil
- [ ] `frontend/src/lib/graf.ts` -- stegene 10, 20, 50, 100 … over 25, så aksen har høyst 5 steg -- avgjort 2026-12-08
- [ ] `frontend/tests/` -- `opplastetData` (`sett`, `hent`, `tom`, ingen nettleserlagring, ingen tømming ved dobbel montering i Strict Mode), lytteren, hentingen, siden og koblingen fra skjemaet
- [ ] `README.md` -- kryss av FR6b (3) etter kontroll, og en rad for detaljsiden med opplastede data

**Acceptance Criteria:**
- Given det bygde appen og `gyldig_tre_anlegg.xlsx`, when Kari velger et anlegg og trykker «Vis prognose», then viser `/anlegg/?opplastet=1` statusboksen med «Dine opplastede tall: gyldig_tre_anlegg.xlsx», grafen, tabellen, usikkerhetsteksten og ukene fra fila.
- Given opplastede data er vist, when appen åpnes i en ny fane, then åpnes det huskede innebygde anlegget eller forsiden, og `localStorage` har bare lokalitetsnummeret.
- Given `npm run build`, when bygget lages, then er det statisk og har ingen nye sider.

## Implementation Notes

## Spec Change Log

## Review Triage Log

## Design Notes

- **Lytteren** leser `usePathname` og `useSearchParams` i en `useEffect` med adressen som avhengighet. Effektene i siden kjører før effekten i layouten i samme commit, så detaljsiden leser dataene før lytteren ser den nye adressen. Lytteren tømmer heller aldri på `/anlegg/?opplastet=1`.
- **Hentingen:** `lagDetaljhenter` får kilden som argument: et lokalitetsnummer, eller de opplastede dataene. For opplastede data er anlegget, ukene og standarduka kjent fra start, og bare prognosen hentes. Ventetiden, avbruddet og «Prøv igjen» er de samme.

## Verification

**Commands:**
- `cd backend && uv run python -m pytest -q` -- expected: alle består
- `cd frontend && npm test && npx tsc --noEmit && npm run build` -- expected: ingen feil
- `cd backend && uv run python -m marin.api.openapi` og `cd frontend && npm run typer` -- expected: ingen endring, eller en endring som committes

**Manual checks:**
- Playwright i scratchpad mot bygget servert av FastAPI, i Chrome og Firefox:
  - hele flyten fra fil til detaljside;
  - bytte av uke;
  - logo, «Bytt anlegg», søk og «Last opp egne tall»;
  - tilbake og fram, og ny lasting;
  - ny fane etter opplastede data (FR6b (3));
  - 320px.
