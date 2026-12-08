---
title: 'Story 3.1: API-kontrakten for opplasting'
type: 'feature'
created: '2026-12-07'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: 'dee5a44df07902274b285aae6fda6997d4f1e963'
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-3-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Det finnes ingen modeller eller ruter for opplasting. Backend (3.2) og frontend (3.3) kan ikke bygges parallelt før formen på opplastingssvaret og prognosebodyen er bestemt i kode (AD-3, AD-13).

**Approach:** `marin.api.modeller` får modellene for opplasting etter minsteformen i AD-3. Appen får `POST /api/opplasting` og `POST /api/prognose`, som svarer 501 til de bygges. `openapi.json`, `schema.ts` og typenavnene i frontend lages på nytt.

## Boundaries & Constraints

**Always:**
- Nye modeller i `marin.api.modeller`, med feltene fra AD-3:
  - `Telling` (`uke`, `verdi`) og `Serie` (`tellinger`), med de samme feltene som kjernens typer. De kan lages direkte fra et kjerneobjekt.
  - `Feil` (`rad`, `melding`). `rad` er et heltall eller `null`.
  - `OpplastetAnlegg` (`info`, `serie`, `omrade_utledet`, `omrade_tekst`, `analyseuker`, `standard_analyseuke`).
  - `Opplastingssvar` (`filnavn`, `anlegg`, `feil`, `antall_feil`).
  - `Prognoseforesporsel`, bodyen til `POST /api/prognose` (`info`, `serie`, `omrade`, `analyseuke`).
- `omrade_utledet` er `sor`, `nord` eller `null`, og `omrade` er `sor` eller `nord`. Kodene er kjernens `Omrade.SOR` og `Omrade.NORD` (`Literal`), så de finnes bare ett sted (AD-7).
- Alle felt er påkrevd, også de som kan være `null`.
- Lusetall er `number` i skjemaet både i svar og i forespørsel, aldri tekst (AD-6). Hver modell har derfor bare ett skjema, uten `-Input` og `-Output`.
- `Detaljsvar.kilde` tillater `opplastet`. Det gjør den allerede, og testen blir stående.
- Rutene:
  - `POST /api/opplasting?filnavn=`: `filnavn` er påkrevd tekst. Bodyen er rå (`application/octet-stream`) og står i skjemaet. Svarmodellen er `Opplastingssvar`.
  - `POST /api/prognose`: bodyen er `Prognoseforesporsel`, og svarmodellen er `Detaljsvar`.
  - Begge svarer HTTP 501 med `{"detail": …}` på norsk og nevner storyen som bygger dem (3.2 og 3.4). En body som ikke er gyldig, gir 422 fra FastAPI før det.
- CORS tillater også POST med `Content-Type` fra `http://localhost:3000`, og fortsatt bare det opphavet (AD-9).
- Skjemaet for de tre GET-rutene og modellene som finnes, er uendret.

**Never:**
- Rutene leser ikke fila og sjekker ikke størrelse, filtype eller tegnkoding (3.2), og de lager ingen prognose (3.4). Ingen multipart.
- Ingen endring i `marin.kjerne` eller `marin.kilder`. Ingen nye pakker.
- Ingen frontendkall eller sider for opplasting (3.3). `schema.ts` redigeres aldri for hånd.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Svaret | `Opplastingssvar` med ett anlegg og ingen feil | JSON-en har formen i AD-3, med lusetall som tall og `omrade_utledet` som `"sor"` | N/A |
| Feil i fila | `Feil(rad=None, melding="…")` | `"rad": null` | N/A |
| Fra kjernen | kjernens `Serie` med en telling uten verdi | API-modellen får de samme verdiene, og `verdi` er `null` | N/A |
| Lusetall i body | `"verdi": 0.28` | `Decimal("0.28")`. Skjemaet har én `Telling`, med `number` eller `null` | N/A |
| Opplasting | `POST /api/opplasting?filnavn=lus.xlsx` med noen bytes | HTTP 501 og `{"detail": "…"}` | N/A |
| Mangler filnavn | `POST /api/opplasting` | HTTP 422 | N/A |
| Prognose | gyldig body | HTTP 501 og `{"detail": "…"}` | N/A |
| Ukjent område | `omrade: "ukjent"` eller `"Sor"` | — | HTTP 422 |
| CORS | forhåndsforespørsel for POST med `Content-Type` fra `localhost:3000` | tillatt | andre opphav får ingen `access-control-allow-origin` |

</frozen-after-approval>

## Code Map

- `backend/src/marin/api/modeller.py` -- modellene, `Lusetall` og `Kilde`. Nye modeller legges her.
- `backend/src/marin/kjerne/modeller.py:39-73` -- `Telling(uke, verdi)` og `Serie(tellinger: tuple)`. Endres ikke.
- `backend/src/marin/kjerne/omrade.py:15` -- `Omrade` (`StrEnum`: `SOR`, `NORD`, `UKJENT`). Endres ikke.
- `backend/src/marin/api/app.py` -- `ruter`, `_UKJENT_ANLEGG` og CORS i `lag_app`, der kommentaren sier at Epic 3 trenger POST. Rutene legges til `ruter`.
- `backend/openapi.json` -- lages med `uv run python -m marin.api.openapi` i `backend/`.
- `backend/tests/test_api_app.py` -- `test_skjemaet_har_de_tre_rutene_…` krever akkurat tre stier og må oppdateres. Se også `forhandsforesporsel`, `test_alle_feltene_er_paakrevd_…` og `test_lusetall_er_number_…`.
- `backend/tests/test_api_modeller.py` -- `test_feltnavnene_er_like_kjernens`, `test_modellene_lages_direkte_fra_kjernens_typer` og `test_kilde_er_innebygd_eller_opplastet`.
- `frontend/src/api/schema.ts` -- lages med `npm run typer`. `frontend/tests/schema.test.ts` sjekker at fila er lik.
- `frontend/src/api/typer.ts` -- typenavnene per skjema.

## Tasks & Acceptance

**Execution:**
- [x] `backend/src/marin/api/modeller.py` -- de nye modellene, og ett skjema for `Lusetall` -- kontrakten (AD-3)
- [x] `backend/src/marin/api/app.py` -- de to rutene med 501, og POST i CORS -- rutene som 3.2–3.4 fyller
- [x] `backend/openapi.json` -- lag den på nytt -- kontrakttesten
- [x] `backend/tests/test_api_modeller.py` og `test_api_app.py` -- test matrisen og skjemaet for de nye rutene og modellene -- holder kontrakten fast
- [x] `frontend/src/api/schema.ts` og `typer.ts` -- `npm run typer`, og typenavn for de nye skjemaene -- frontend bygger med de nye typene

**Acceptance Criteria:**
- Given den nye kontrakten, when `openapi.json` og `schema.ts` lages på nytt, then består kontrakttestene i backend og frontend, og frontend bygger.
- Given `openapi.json` før og etter, when de sammenlignes, then er stiene og skjemaene som fantes, uendret.

## Implementation Notes

- Bygget 2026-12-07 i hovedøkten, uten subagent for byggingen (Fredriks valg).
- `Lusetall` har `WithJsonSchema({"type": "number"})`. `openapi.json` fikk 280 nye linjer og ingen endrede, så skjemaet for GET-rutene og de gamle modellene er uendret. Ingen skjemaer heter `-Input` eller `-Output`.
- `Omradekode = Literal[Omrade.SOR, Omrade.NORD]` gir `enum: ["sor", "nord"]` i skjemaet og kjernens `Omrade` i Python.
- `last_opp` er `async` og tar `Request`, så 3.2 kan lese bodyen med `await request.body()`. Bodyen står i skjemaet gjennom `openapi_extra`, og i `schema.ts` er den `string` under `application/octet-stream`.
- Docstringene til rutene står i `description` i skjemaet og sier at de svarer 501. 3.2 og 3.4 skriver dem om når rutene bygges.
- CORS tillater `GET` og `POST` og headeren `Content-Type`, fortsatt bare fra `http://localhost:3000`.
- `frontend/src/api/typer.ts` har typenavn for `Feil`, `OpplastetAnlegg`, `Opplastingssvar`, `Prognoseforesporsel`, `Serie` og `Telling`.
- Etter review: `filnavn` må ha minst ett tegn (`minLength: 1` i skjemaet), og docstringene til rutene beskriver kontrakten i stedet for 501. `typer.ts` har også `Omradekode`.
- Verifisering etter rettingene: backend 1 054 tester (26 nye), frontend 435, `tsc` og `npm run build` uten feil. `openapi.json` har 281 nye linjer og ingen endrede.

## Spec Change Log

## Review Triage Log

Blind Hunter (B), Edge Case Hunter (E) og Verification Gap (V), 2026-12-07. 25 funn, 19 rader etter sammenslåing av like funn. Hovedøkten kontrollerte påstandene mot koden og rettet. Alle tre reviewerne stoppet første gang etter 10 minutter uten svar og ble startet igjen der de slapp.

| # | Funn | Dom | Begrunnelse | Rute |
|---|------|-----|-------------|------|
| B1 | `Prognoseforesporsel` godtar negative lusetall, uke 99, duplikatuker og tom serie, og 3.4 kan da gi 500 i stedet for 422 | low | Riktig at modellene godtar det, men ruta svarer 501 i dag. Frontend sender serien serveren selv laget i 3.2. Rettingen er validatorer i modellene. Ført som punkt for 3.4 i issues.md. | avvist |
| E1 | Negativ eller svært stor `verdi` i bodyen gir 500 i kjernen i 3.4 | low | Samme som B1. | avvist |
| E2 | Uke 0, 54 eller uke 53 i et år uten den godtas i bodyen | low | Samme som B1. `kjerne.Uke` avviser dem, og 3.4 må gi 422. | avvist |
| E3 | Duplikatuker eller usortert serie godtas i bodyen | low | Samme som B1. | avvist |
| E4 | Tom serie eller analyseuke utenfor serien godtas | low | Analyseuka mot uke-lista er 3.4 etter epicen. Ellers samme som B1. | avvist |
| B2, E5 | Skjemaet sier `number`, men valideringen godtar tekst som "0.28" | low | Riktig. Frontend sender tall etter skjemaet, så ingen møter det. Docstringen sa ikke at tekst avvises, men sier det nå. | patch: docstringen til `Lusetall` |
| B3 | Testdataene blander Troms med `sor` og «Trøndelag – grense som for sør» | low | Riktig: Troms er nord etter R1, og kombinasjonen sto i referansetesten for AD-3. | patch: `nord` og «Område: Troms – grense som for nord» |
| B4, E6, E7, E8 | Reglene i docstringene håndheves ikke: tom `anlegg` ved feil, høyst 20 feil, `antall_feil`, `rad` over overskriften, `omrade_tekst` sammen med `omrade_utledet`, standarduka først | low | Riktig, men det er 3.2 som lager svaret og tester reglene der. Rettingen er validatorer i svarmodellene. | avvist |
| B5, E9 | `?filnavn=` (tomt) godtas | low | Riktig. Ett ord i signaturen. | patch: `Query(min_length=1)` og test for tomt filnavn |
| B6, E10, V (annet) | CORS-testen poster alltid til `/api/prognose`, også når `sti` er opplastingen | low | Riktig. | patch: testen poster til `sti` |
| B7 | Ingen test viser at andre headere enn `Content-Type` avvises | low | Starlette tillater bare de vanlige headerne som standard, og det er uendret. `Content-Type` er alltid tillatt (Verification Gap). | avvist |
| B8 | Frontend har ikke noe typenavn for områdekoden | low | Riktig: 3.3 måtte gjentatt `"sor" \| "nord"`. | patch: `Omradekode` i `typer.ts` |
| B9 | Bodyen i opplastingen er `string` i `schema.ts` | false | Frontend bruker bare `components` fra `schema.ts`, ikke rutetypene (`typer.ts` er eneste import). | avvist |
| B10 | Docstringene til rutene beskriver 501, som havner i skjemaet | low | Riktig. | patch: docstringene beskriver kontrakten, 501 står i en kommentar |
| B11 | README nevner ikke de nye rutene eller POST i CORS | false | README lister ingen ruter, men viser til `/docs`. Den sier hvilket opphav CORS tillater, og det er uendret. | avvist |
| B12 | Ukjente felt i bodyen forkastes stille | low | Riktig, og det er slik for alle modellene. `omrade` er påkrevd, så et feil navn gir 422 uansett. | avvist |
| B13 | Testen skiller ikke `Omrade.NORD` fra teksten `"nord"` | low | Riktig: `StrEnum` er lik teksten. | patch: `is Omrade.NORD` |
| B14 | Lange linjer i testene og kommentaren i `typer.ts` | low | Riktig for de nye linjene. Linja om `openapi.json` på 122 tegn fantes fra før. | patch: linjene er brutt |
| V | Ingen verifiseringsgap | – | Verification Gap fant tester for alle endringene, også at `0.28` blir `Decimal("0.28")` gjennom en ekte FastAPI-rute. | – |

## Design Notes

- **Ett skjema for lusetall:** når en modell brukes i både svar og body, lager FastAPI `Telling-Input` og `Telling-Output`, fordi Pydantic tar `Decimal` som tall eller tekst i input. Da blir `verdi` `number | string` i frontend. `WithJsonSchema({"type": "number"})` på `Lusetall` gir ett skjema og `number`. Prøvd 2026-12-07: `0.28` fra JSON blir `Decimal("0.28")`.
- **Rå body:** ruta tar `Request` og beskriver bodyen med `openapi_extra` (`application/octet-stream`, `string`/`binary`), så 3.2 leser den selv med `await request.body()` (AD-4).
- **501 står ikke i skjemaet.** Det er midlertidig, og skjemaet beskriver kontrakten som skal gjelde.

## Verification

**Commands:**
- `cd backend && uv run python -m pytest` -- expected: alle består
- `cd frontend && npm test && npx tsc --noEmit && npm run build` -- expected: alle består, og bygget går uten feil
- `git diff -U0 backend/openapi.json` -- expected: bare nye stier og skjemaer, ingen endrede linjer i de som fantes
