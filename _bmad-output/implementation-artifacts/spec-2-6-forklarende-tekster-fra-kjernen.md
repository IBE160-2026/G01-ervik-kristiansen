---
title: 'Story 2.6: Forklarende tekster fra kjernen'
type: 'feature'
created: '2026-11-30'
status: 'ready-for-dev'
route: 'dispatch'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Prognosesvaret har status, tabell og graf, men `forklaring`, `tekstoppsummering` og `usikkerhetstekst` er tomme. Kari får ikke vite hva statusen betyr, hva grafen viser eller hvor sikker prognosen er (FR15a, FR19, FR20, UX-DR29, UX-DR30).

**Approach:** Kjernen lager de tre tekstene. Forklaringen og tekstoppsummeringen lages av serien, `Vurdering`, tabellen og grafen. Usikkerhetsteksten lages av `backtest.json`, som API-et leser én gang ved oppstart. `bygg_detaljsvar` setter tekstene inn i svaret.

## Boundaries & Constraints

**Always:**
- Alle tre tekstene lages i kjernen (AD-2) og er tegn for tegn lik malene under. Frontend viser dem uendret.
- Tall skrives med `format_lus` og `format_grense`. Uker inne i en setning skrives med `format_uke_i_tekst`, så året tas med når det ikke er analyseukas år.
- Ukene i tekstoppsummeringen er tabellens 5 uker, og grensen gjelder ukene i grafen. Verdiene hentes fra tabellen og grafen fra Story 2.5 og regnes ikke ut på nytt.
- Trenden i tekstoppsummeringen er `trend` i grafpunktene a + 1 til a + 6 for alle prognoser, også når t = a − 1.
- Retningsordet følger fortegnet på `Trend.stigning`, regnet eksakt: > 0 «har steget», < 0 «har falt», 0 «har ligget stabilt».
- X og Y er `antall_treff / antall_kryssinger` og `antall_varsler_med_brudd / antall_varsler` fra fila, som hele prosent med halvdeler opp, regnet fra antallene.
- Fila er gyldig bare når antallene er gyldige og resten av innholdet er likt det `Backtestresultat` lager av dem (versjon, parametere, siste uke og andeler).

**Never:**
- Ingen endring i `vurder`, `Vurdering`, `tabell`, `graf`, trendregningen, `datasett.json` eller `backtest.json`, og ingen endring i feltene i `Detaljsvar`.
- Ingen frontend-endring utenom `schema.ts` hvis beskrivelser i skjemaet endres.
- Ingen lesing av `backtest.json` per forespørsel, og ingen tall fra fila i koden.

## Beslutninger (Fredrik, 2026-11-30)

- «Ingen ny telling» uten telling i de 5 ukene får egen siste setning, se malen.
- «For lite data» uten telling skrives «Ingen av de siste 5 ukene har telling.»
- Tekstoppsummeringen skriver «ingen av ukene er telt» når ingen av de 5 ukene er telt, i stedet for «ikke telt» fem ganger.
- Reserveteksten er bare grunnteksten, som i epics, også etter M1-C.

## Maler

**Forklaring** (`Y` er estimert uke, `G` grensen i `Y`):

| Årsak | Tekst |
|---|---|
| varsel | «Lusetallene {retning} de siste ukene. Fortsetter trenden, passerer anlegget grensen på {G} i {Y}.» |
| folg_med | «Lusetallene {retning} de siste ukene. Fortsetter trenden, kan anlegget passere grensen på {G} i {Y}.» |
| ingen_kryssing | «Fortsetter trenden fra de siste ukene, holder anlegget seg under grensen de neste 6 ukene.» |
| brudd_na | «Siste telling ({uke t}) var {verdi}. Det er på eller over grensen på {grensen i a} som gjelder denne uka.» |
| for_lite_data | «Bare {n} av de siste 5 ukene har telling. Marin trenger minst 3 tellinger for å lage en prognose.» `n` er antallet i `vindu`. Er `n` 0: «Ingen av de siste 5 ukene har telling. Marin trenger minst 3 tellinger for å lage en prognose.» |
| ingen_ny_telling | «Siste telling er fra {uke t}, mer enn én uke før analyseuka. Da lager Marin ingen prognose. Grafen og tabellen viser målte tall og grensen.» Har ingen av tabellens 5 uker telling, er siste setning «Ingen av de 5 ukene før analyseuka har telling, så grafen viser bare grensen.» |
| ukjent_omrade | «Anlegget mangler fylke i datagrunnlaget. Da vet ikke Marin hvilken lusegrense som gjelder, og lager ingen prognose.» |

**Tekstoppsummering** settes sammen av disse leddene i rekkefølge, med ett mellomrom mellom:

| Ledd | Når | Tekst |
|---|---|---|
| Målt | alltid | «Målte lusetall uke 10–14, 2026: 0,10, ikke telt, …, 0,16 og 0,18.» Over årsskiftet: «uke 50, 2025 til uke 2, 2026». Har ingen av ukene telling: «Målte lusetall uke 37–41, 2026: ingen av ukene er telt.» |
| Siste | alle unntatt for_lite_data, når t finnes | «Siste telling 0,18 i uke 14.» Ved brudd_na: «Siste telling 0,60 i uke 30, som er på eller over grensen på 0,5.» |
| Uten telling | ingen_ny_telling | «Ingen telling i uke 41–42.» (t + 1 til a). Over årsskiftet: «Ingen telling i uke 51, 2025 til uke 2.» |
| Trend | varsel, folg_med, ingen_kryssing | «Trenden gir 0,20 i uke 15, …, 0,28 i uke 19 og 0,30 i uke 20.» |
| Grense | alle unntatt brudd_na og ukjent_omrade | Ett trinn: «Grensen er 0,5 i alle ukene.» Flere: «Grensen er 0,5 til og med uke 15, 0,2 fra uke 16 til og med uke 21 og 0,5 fra uke 22.» Siste trinn har ingen sluttuke. |
| Ukjent grense | ukjent_omrade | «Grensen er ukjent fordi anlegget mangler fylke, så grafen viser ingen grenselinje.» |
| Slutt | alle | varsel/folg_med: «Trenden når grensen i {Y}.» ingen_kryssing: «Trenden når ikke grensen innen {uke a + 6}.» for_lite_data: «Ingen trendlinje: for få tellinger.» Ellers: «Ingen trendlinje.» |

**Usikkerhetstekst:**
- Grunntekst: «Prognosen er en enkel trendberegning, ikke en garanti.»
- Tall: « I en test på data fra 2025–2026 varslet Marin rødt 2–4 uker før X % av bruddene. Av alle røde varsler ble Y % fulgt av brudd innen 4 uker.»
- Når `antall_varsler_med_brudd` × 5 < `antall_varsler`, står «Rød status betyr at du bør følge ekstra med, ikke at grensen helt sikkert brytes.» mellom grunnteksten og tallene (M1-C).

## I/O & Edge-Case Matrix

Alle er i sør, hvis ikke annet står. «F» er forklaring og «O» tekstoppsummering.

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Følg med | T5, 2026 uke 34 | F: «Lusetallene har steget de siste ukene. Fortsetter trenden, kan anlegget passere grensen på 0,5 i uke 38.» O slutter med «Grensen er 0,5 i alle ukene. Trenden når grensen i uke 38.» | N/A |
| Vårgrense | T6, uke 14 | F: «Lusetallene har steget de siste ukene. Fortsetter trenden, passerer anlegget grensen på 0,2 i uke 16.» O er teksten i epics, tegn for tegn | N/A |
| T6 i nord | T6 i nord, uke 14 | F er malen for ingen_kryssing. O: «… Grensen er 0,5 i alle ukene. Trenden når ikke grensen innen uke 20.» | N/A |
| Fallende og flat med kryssing | Serier som når 0,2 i uke 16 med b < 0 og b = 0 | F starter med «Lusetallene har falt …» og «Lusetallene har ligget stabilt …» | N/A |
| Tre trinn | Prognose i uke 16 | «Grensen er 0,5 til og med uke 15, 0,2 fra uke 16 til og med uke 21 og 0,5 fra uke 22.» | N/A |
| t = a − 1 | T10, uke 41 | O: «Målte lusetall uke 36–40, 2026: 0,20, ikke telt, 0,28, ikke telt og 0,36. Siste telling 0,36 i uke 40. Trenden gir 0,44 i uke 42, 0,48 i uke 43, 0,52 i uke 44, 0,56 i uke 45, 0,60 i uke 46 og 0,64 i uke 47. Grensen er 0,5 i alle ukene. Trenden når grensen i uke 44.» | N/A |
| Ingen ny telling | T10, uke 42 | F er teksten i epics. O: «Målte lusetall uke 37–41, 2026: ikke telt, 0,28, ikke telt, 0,36 og ikke telt. Siste telling 0,36 i uke 40. Ingen telling i uke 41–42. Grensen er 0,5 i alle ukene. Ingen trendlinje.» | N/A |
| For lite data | T9, uke 40 | F: «Bare 2 av de siste 5 ukene har telling. …» O: «Målte lusetall uke 36–40, 2026: ikke telt, ikke telt, 0,20, ikke telt og 0,30. Grensen er 0,5 i alle ukene. Ingen trendlinje: for få tellinger.» | N/A |
| Brudd nå | T11, uke 30 | F: «Siste telling (uke 30) var 0,60. Det er på eller over grensen på 0,5 som gjelder denne uka.» O: «Målte lusetall uke 26–30, 2026: ikke telt, ikke telt, ikke telt, 0,30 og 0,60. Siste telling 0,60 i uke 30, som er på eller over grensen på 0,5. Ingen trendlinje.» | N/A |
| Brudd med t = a − 1 | 0,30 i uke 15, analyseuke 16 | F og O bruker grensen i a: 0,2 | N/A |
| Årsskifte | T12, 2026 uke 2 | O: «Målte lusetall uke 50, 2025 til uke 2, 2026: 0,30, 0,34, 0,38, 0,42 og 0,46. Siste telling 0,46 i uke 2. …» | N/A |
| År i setningen | T12, 2025 uke 52 | F slutter med «grensen på 0,5 i uke 3, 2026.» | N/A |
| Ukjent område | T7, uke 34 | F er malen. O slutter med «Siste telling 0,30 i uke 34. Grensen er ukjent fordi anlegget mangler fylke, så grafen viser ingen grenselinje. Ingen trendlinje.» | N/A |
| Ukjent område uten telling | Tom serie, ukjent | O: «Målte lusetall uke 38–42, 2026: ingen av ukene er telt. Grensen er ukjent fordi anlegget mangler fylke, så grafen viser ingen grenselinje. Ingen trendlinje.» | N/A |
| Ingen telling i tabellen | T10, 2026 uke 50 | F: «Siste telling er fra uke 40, mer enn én uke før analyseuka. Da lager Marin ingen prognose. Ingen av de 5 ukene før analyseuka har telling, så grafen viser bare grensen.» O: «Målte lusetall uke 45–49, 2026: ingen av ukene er telt. Siste telling 0,36 i uke 40. Ingen telling i uke 41–50. Grensen er 0,5 i alle ukene. Ingen trendlinje.» | N/A |
| Ingen telling over årsskiftet | T12, 2026 uke 10 | O har «Siste telling 0,46 i uke 2. Ingen telling i uke 3–10.» Er siste telling i fjor, har den år: «Siste telling 0,38 i uke 52, 2025. Ingen telling i uke 1–10.» | N/A |
| Ingen telling i serien | Tom serie, sør, 2026 uke 42 | F: «Ingen av de siste 5 ukene har telling. …» O: «Målte lusetall uke 38–42, 2026: ingen av ukene er telt. Grensen er 0,5 i alle ukene. Ingen trendlinje: for få tellinger.» | N/A |
| Usikkerhet, M1-C | Dagens fil (127/778, 687/5161) | Teksten med M1-C-setningen, X = 16 og Y = 13, for alle statuser | N/A |
| Usikkerhet, grensen | Varsler med brudd × 5 lik antall varsler | Teksten uten M1-C-setningen | N/A |
| Fila mangler eller er ugyldig | Fil borte, ikke JSON, feil felt, andre parametere eller andeler som ikke stemmer | Bare grunnteksten | Appen starter, og én advarsel skrives til stderr |

</frozen-after-approval>

## Code Map

- `backend/src/marin/kjerne/status.py` -- `Vurdering`, `Arsak`. Bare docstringen i linje 17 endres («kommer i Story 2.6»).
- `backend/src/marin/kjerne/detalj.py` -- `tabell`, `graf` og typene `Tabellrad`, `Grafpunkt` og `Graf`. Bare docstringen om Story 2.6 endres.
- `backend/src/marin/kjerne/trend.py` -- `vindu(serie, analyseuke)` gir antallet i for_lite_data. `Vurdering` får ikke noe nytt felt (`deferred-work.md`, 1.5).
- `backend/src/marin/kjerne/formatering.py` -- `format_lus`, `format_grense`, `format_uke`, `format_uke_i_tekst`.
- `backend/src/marin/kjerne/treffsikkerhet.py` -- `Backtestresultat` (regner andelene av seks antall, har `til_json`), `PARAMETERE`, `_avrund` (eksakt, halvdeler opp).
- `backend/src/marin/kilder/datasett.py` -- mønster for `last()` med `importlib.resources`.
- `backend/src/marin/api/app.py` -- `levetid` leser data ved oppstart, og `hent_datasett` er mønsteret for en avhengighet. `hent_prognose` kaller `bygg_detaljsvar`.
- `backend/src/marin/api/detaljsvar.py` -- tomme tekster i dag. Beholder de fem argumentene fra AD-13 og får `usikkerhetstekst` som navngitt argument.
- `backend/tests/hjelp_serie.py`, `tests/data/api_t5_t12.json` -- T5–T12 som serier og som API-data.
- `backend/tests/test_api_prognose.py` -- tester at tekstene er tomme (linje 382 og 406), og kaller `bygg_detaljsvar` fire steder. Fikturen `klient` kjører ikke oppstarten.
- `backend/tests/test_kjerne_importer.py` -- lista over kjernemoduler. Kjernen importerer bare standardbiblioteket og seg selv.

## Tasks & Acceptance

**Execution:**
- [ ] `backend/src/marin/kjerne/treffsikkerhet.py` -- `Backtestresultat.fra_json(tekst)` (ValueError når fila ikke er gyldig) og hele prosent av to antall -- lesing og skriving av formatet står samme sted.
- [ ] `backend/src/marin/kjerne/tekster.py` (ny) -- `forklaring(serie, omrade, analyseuke, vurdering)`, `tekstoppsummering(rader, graf, analyseuke, vurdering)` og `usikkerhetstekst(resultat)`, der `None` gir grunnteksten -- AD-2.
- [ ] `backend/src/marin/kilder/backtestfil.py` (ny) -- `last()` gir `Backtestresultat`, eller `None` og én advarsel på stderr -- AD-10.
- [ ] `backend/src/marin/api/detaljsvar.py`, `app.py` -- sett tekstene inn, og les fila i `levetid` med en avhengighet som `hent_datasett` -- FR19.
- [ ] `backend/src/marin/kjerne/status.py`, `detalj.py` -- docstringene om Story 2.6.
- [ ] `backend/tests/test_tekster.py`, `test_backtestfil.py` (nye), `test_api_prognose.py`, `test_treffsikkerhet.py`, `test_kjerne_importer.py` -- alle radene i matrisen, gjennom ruten der tallene finnes i API-dataene, og alle anleggene i datasettet i minst tre uker, med én uke i vårperioden -- teksten skal ikke ha «None», doble mellomrom eller krasje.
- [ ] `backend/openapi.json`, `frontend/src/api/schema.ts` -- genereres på nytt hvis beskrivelser endres.
- [ ] `_bmad-output/planning-artifacts/prds/prd-Marin-2026-11-02/prd.md` -- det vanlige FR19-eksempelet får ordlyden fra epics («varslet Marin rødt … Av alle røde varsler …») -- `deferred-work.md`, 1.7.
- [ ] `_bmad-output/planning-artifacts/ux-designs/ux-Marin-2026-11-11/EXPERIENCE.md` -- legg de besluttede tekstene inn i malene, og rett ukene i eksemplene i tekstoppsummeringen til 5 uker -- malene skal være kilden.

**Acceptance Criteria:**
- Given et svar fra prognoseruten for alle sju statusene, when det leses, then har `forklaring`, `tekstoppsummering` og `usikkerhetstekst` tekst, og hver status har nøyaktig én forklaring.
- Given at `backtest.json` endres, when appen startes på nytt, then endres usikkerhetsteksten uten kodeendring.
- Given den committede `backtest.json`, when appen starter, then skrives ingen advarsel.

## Implementation Notes

## Spec Change Log

## Review Triage Log

## Design Notes

**Trenden fra a + 1.** Status regnes fra a + 1 (R2). I 870 svar er trenden på eller over grensen i uke a, mens kryssingen er i a + 1 eller senere. Tas uke a med når t = a − 1, kan oppsummeringen si at trenden er over grensen før «Trenden når grensen i …».

**Ukene i eksemplene.** EXPERIENCE.md har eksempler med 6 uker («uke 37–42»), men tabellen har 5 (FR17, Story 2.5), og T6 i epics har «uke 10–14». Tabellen gjelder.

**Grønn med trend over grensen i uke a.** 1 762 grønne svar har et tidligere grafpunkt på eller over grensen. Malene er låst, og tekstoppsummeringen nevner bare a + 1 til a + 6.

**PRD og epic-konteksten.** Endringen i `prd.md` og `EXPERIENCE.md` gjør `epic-2-context.md` eldre enn kildene, så neste `bmad-build` kompilerer den på nytt.

## Verification

**Commands:**
- `cd backend && uv run pytest` -- forventet: alle består.
- `cd backend && uv run python -m marin.api.openapi`, så `cd frontend && npm run typer` -- forventet: ingen diff etter at filene er committet.
- `cd frontend && npm test && npm run build` -- forventet: begge består.
- `git diff --stat` mot baseline -- forventet: ingen endring i `datasett.json`, `backtest.json` eller `frontend/` utenom `schema.ts`.
- Uvicorn med `backtest.json` midlertidig flyttet i en kopi av backend -- forventet: advarsel på stderr, 200 og bare grunnteksten.
