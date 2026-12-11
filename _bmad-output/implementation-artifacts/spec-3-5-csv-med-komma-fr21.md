---
title: 'Story 3.5: CSV med komma (FR21)'
type: 'feature'
created: '2026-12-10'
status: 'done'
route: 'dispatch'
baseline_commit: '341dda560a9f361cf3030d35e06d7eb704c52605'
review_loop_iteration: 1
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-3-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Opplastingen godtar bare Excel-uttrekk fra BarentsWatch. Kari kan ikke bruke tall fra sitt eget regneark (FR21, FR23a, FR24).

**Approach:** En ny leser, `marin.kilder.csv`, leser CSV med komma og desimalpunktum og gir ett anlegg uten lokalitetsnummer, navn og område. `opplasting.les` velger leseren ut fra innholdet. Resten av flyten fra 3.2–3.4 brukes som den er.

## Boundaries & Constraints

**Always:**
- **Format:** bytes som begynner med `PK\x03\x04`, leses som Excel. Ellers er fila CSV med komma når overskriftsraden har minst ett komma og ingen semikolon. Alt annet gir meldingen for ukjent format, også semikolonfiler (3.6 er ikke bygd).
- **Tegnkoding:** UTF-8 (BOM fjernes) når bytene er gyldig UTF-8, ellers Windows-1252. Bytes som ikke kan leses slik, eller tekst med NUL, gir ukjent format.
- **Kolonner:** nøyaktig `år`, `uke` og `voksne_hunnlus`, i hvilken som helst rekkefølge, uavhengig av store og små bokstaver og mellomrom rundt (avgjort 2026-12-11, så et desimalkomma uten anførselstegn ikke kan forskyve verdiene inn i en kolonne som ignoreres). Feil i overskriften gir disse meldingene, og da leses ingen rader:
  - For hver manglende kolonne: «Fila mangler kolonnen «X». Kolonnene må hete år, uke og voksne_hunnlus.»
  - For hver annen kolonne, med navnet slik det står i fila: «Fila har kolonnen «merknad». Kolonnene må hete år, uke og voksne_hunnlus.»
  - For en kolonne uten navn, også et komma på slutten av overskriften: «Fila har en kolonne uten navn. Kolonnene må hete år, uke og voksne_hunnlus.»
  - For en av de tre kolonnene som står mer enn én gang: «Fila har kolonnen «uke» flere ganger. Kolonnene må hete år, uke og voksne_hunnlus.»
  - Meldingene om manglende kolonner kommer først. De andre følger i rekkefølgen i overskriften, og hver melding kommer bare én gang.
- **Rader:** overskriften er rad 1. Tomme rader hoppes over, men telles. Mangler verdier på slutten av en rad, er de tomme. Tom `voksne_hunnlus` er uke uten telling.
- **FR24-reglene er de samme som for Excel,** med samme ordlyd: år 2000 til `inneverende_ar`, uke 1–53 og uke 53, negativt, ikke-tall og for stort lusetall, og «uke 34, 2026 finnes allerede i rad 6.» med nøkkelen `(år, uke)`. Kolonnenavnet i meldingene er «år» og «uke».
- **Desimalkomma:** «Rad 7: «0,3» – fila bruker komma som skilletegn, så tallet må ha desimalpunktum (0.3).» Det gjelder både `"0,3"` i anførselstegn og `0,3` uten, som gir én verdi for mye i en rad der `voksne_hunnlus` er siste kolonne.
- **For mange verdier** i en rad, når det ikke er desimalkomma: «Rad 5: raden har 4 verdier, men overskriften har 3 kolonner.» (avgjort 2026-12-10).
- **Verdier i meldingene** står som i fila, for eksempel «Rad 7: lusetallet «-0.2» er negativt.» (avgjort 2026-12-10).
- **Svaret** har ett anlegg med `AnleggInfo` uten felt, så `omrade_utledet` og `omrade_tekst` er null. Uker og standarduke lages som for Excel.
- **Ukjent format:** «Marin kjenner ikke igjen formatet. Marin godtar CSV med komma som skilletegn og punktum som desimaltegn, og Excel-uttrekk fra BarentsWatch.»
- **Opplastingssiden:** hjelpeteksten er «CSV med kolonnene år, uke og voksne_hunnlus, eller Excel-uttrekk fra BarentsWatch.», og filfeltet har `accept=".csv,.xlsx"`.
- Testfiler i `backend/tests/data/opplasting/`: én per feiltype og per godkjent variant, også UTF-8, UTF-8 med BOM og Windows-1252.

**Never:**
- Ingen nye pakker, ingen endring i API-modellene eller `openapi.json`, og ingen ny side.
- Ikke semikolon og desimalkomma (3.6). Ikke `accept` med MIME-type (utsatt fra 3.3).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| PRD-eksempelet | `år,uke,voksne_hunnlus` med uke 30–33, 2026 | 0,06, 0,12, ikke telt, 0,24. Ukene 33–30, standard uke 33 | N/A |
| Store bokstaver, BOM, CRLF | `﻿ÅR,Uke,Voksne_Hunnlus\r\n…` | samme serie | N/A |
| Windows-1252 | `år` som byte `0xE5` | samme serie | N/A |
| Ekstra kolonne | `år,uke,voksne_hunnlus,merknad`, også med raden `2026,30,0,3` | — | «Fila har kolonnen «merknad». …», ingen rader leses |
| Kolonne uten navn eller flere ganger | `år,uke,voksne_hunnlus,` / `år,uke,voksne_hunnlus,uke` | — | meldingen for kolonne uten navn / for kolonne flere ganger |
| Semikolon | `år;uke;voksne_hunnlus` | — | ukjent format |
| Desimalkomma | `2026,30,0,3` eller `2026,30,"0,3"` | — | meldingen for desimalkomma |
| Tom fil eller bare overskrift | `` / `år,uke,voksne_hunnlus` | — | ukjent format / «Fila har ingen rader med lusetall.» |

</frozen-after-approval>

## Code Map

- `backend/src/marin/kilder/barentswatch.py` -- `_les_rader` med `FORSTE_AR`, `_Radfeil`, `_fang`, `_ukenr`, `_uke` og `_lusetall` (negativt, ikke-tall, «for stort» ved `adjusted() >= 20`). Sjekkene som ikke er knyttet til formatet, flyttes til en ny `marin/kilder/regler.py`, som begge leserne bruker. Meldingene og testene for Excel skal være uendret.
- `backend/src/marin/kilder/opplasting.py` -- `les` sjekker størrelsen og kaller bare `barentswatch.les`. `UKJENT_FORMAT` og docstringen nevner at 3.5 legger CSV til. `INGEN_RADER` gjelder også CSV.
- `backend/src/marin/kilder/feil.py` -- `Feil` og `Feil.i_rad`.
- `backend/src/marin/kjerne/modeller.py` -- `AnleggInfo()` tillater at alle feltene mangler. `Serie` sorterer tellingene.
- `backend/src/marin/api/opplasting.py` -- `bygg_opplastingssvar` og `_opplastet_anlegg` er uendret: `omrade_fra_fylke(None)` gir `UKJENT`.
- `backend/tests/lag_opplastingsfiler.py` -- lager testfilene (`FILER`). `test_opplasting.py` har `FASIT` og en test for at mappa har nøyaktig disse filene. Testene for `UKJENT_FORMAT` (`test_opplasting.py:85`, `test_api_opplasting.py:107`, `test_api_app.py:85`) bruker konstanten.
- `frontend/src/tekster.ts:49` -- `opplasting.hjelpetekst`. `frontend/src/components/Opplastingsskjema.tsx:250` -- `accept`.
- `frontend/src/lib/opplastingsutfall.ts` -- `filtype` beholder områdevalget ved samme filtype, også for `csv`. Uendret.
- `frontend/src/lib/format.ts` (`formatNavn`, `formatSted`), `Statusboks.tsx` (`Hode`) og `Detaljer.tsx` (`Tittel`) -- viser allerede filnavnet som tittel og utelater stedslinja når den er tom. Uendret.
- `README.md` -- delen «Samspill med opplastede data» i sjekklisten.

## Tasks & Acceptance

**Execution:**
- [x] `backend/src/marin/kilder/regler.py` (ny) og `barentswatch.py` -- flytt sjekkene for år, uke og lusetall dit, uten endring i meldingene
- [x] `backend/src/marin/kilder/csv.py` (ny) -- `les(innhold, inneverende_ar)` etter reglene over
- [x] `backend/src/marin/kilder/opplasting.py` -- velg leser etter innholdet, ny `UKJENT_FORMAT`
- [x] `backend/tests/lag_opplastingsfiler.py` og `tests/data/opplasting/` -- CSV-filene for variantene og feiltypene
- [x] `backend/tests/` -- `test_csv.py` for matrisen, `FASIT` og testene for ukjent format i `test_opplasting.py`, og ett API-kall med CSV i `test_api_opplasting.py`
- [x] `frontend/src/tekster.ts`, `Opplastingsskjema.tsx` og en test -- hjelpeteksten og `accept`
- [x] `README.md` -- en rad for CSV-opplasting i sjekklisten, og en setning om CSV-testene
- [x] `backend/src/marin/kilder/csv.py` -- bare de tre kolonnene, med de nye meldingene for overskriften, og `csv.reader(..., skipinitialspace=True)` så `2026,30, "0,3"` gir meldingen for desimalkomma (review ECH3)
- [x] `backend/tests/` -- `gyldig_ekstra_kolonne.csv` erstattes av feilfiler for annen kolonne, kolonne uten navn og kolonne flere ganger, med tester og `FASIT`. NFC- og BOM-testene i `test_csv.py` skriver de usynlige tegnene som escape, og NFC-testen sjekker at overskriften ikke er NFC (review BH9)
- [x] `README.md` -- setningen om CSV-testene nevner ikke lenger en ekstra kolonne som godkjent variant

**Acceptance Criteria:**
- Given `POST /api/opplasting` med en gyldig CSV-fil, when svaret kommer, then har det ett anlegg der `info` bare har null, `omrade_utledet` er null, og ukene går fra siste til første rad.
- Given den bygde appen og en gyldig CSV-fil, when Kari velger område og trykker «Vis prognose», then er tittelen filnavnet, stedslinja mangler, og statusboksen har «Dine opplastede tall: {filnavn}».
- Given testene for Excel fra 3.2, when `regler.py` er laget, then består de uendret.

## Implementation Notes

- `regler.py` har `FORSTE_AR`, `Radfeil`, `fang`, sjekken av år og uke (`uke`), `lusetall` (ikke endelig, negativt, for stort), `duplikat` og meldingene for tom og ikke-heltall. Leserne gjør selv cellene om til tall. Excel-testene fra 3.2 består uendret.
- `csv.les` leser med `csv.reader(..., strict=True)`, så et anførselstegn som aldri lukkes, gir ukjent format i stedet for at resten av fila blir én verdi. Formatfeilen fra CSV-leseren byttes ut med `UKJENT_FORMAT` i `opplasting.les`, som for Excel. Bytes som begynner med `PK\x03\x04`, går til Excel, alt annet til CSV.
- Kolonnenavn normaliseres med NFC og `casefold`, så «å» skrevet som a + ring godtas. Rader der alle verdiene er tomme (også `,,`), hoppes over og telles. Antall verdier telles bokstavelig: en tom verdi på slutten gir også «for mange verdier» når overskriften ikke har kolonnen.
- Kolonneregelen (review 1, G1): `_les_rader` går gjennom overskriften én gang. En kolonne uten navn (tom etter `strip`), en kolonne som ikke er en av de tre, og en av de tre som har kommet før, gir hver sin melding, samlet uten duplikater i rekkefølgen i overskriften. Meldingene om manglende kolonner kommer først, og ved feil i overskriften returneres ingen rader. «Fila har kolonnen «X».» viser navnet fra fila uten mellomrom rundt, og «… flere ganger» bruker det normaliserte navnet («uke»). `csv.reader` har nå også `skipinitialspace=True` (ECH3).
- Ved desimalkomma hoppes sjekken av lusetallet over, så tallet ikke meldes to ganger. År og uke sjekkes fortsatt.
- År og uke må være sifre med valgfritt fortegn. Over 4300 sifre gir «må være et heltall», fordi `int()` ikke tar så lang tekst.
- Testfilene: 3 gyldige CSV-varianter og 16 CSV-feilfiler (etter review 1 er `gyldig_ekstra_kolonne.csv` byttet ut med `annen_kolonne.csv`, `kolonne_uten_navn.csv` og `kolonne_flere_ganger.csv`). `.gitattributes` setter `-text` for `backend/tests/data/opplasting/*.csv`, så `core.autocrlf` ikke bytter linjeskiftene. En test sjekker at filene er byte for byte det skriptet lager. Bare CSV-filene ble skrevet nå, så xlsx-filene er uendret.

## Spec Change Log

- **2026-12-11, review 1, funn G1 (intent_gap):** `år,uke,voksne_hunnlus,merknad` med raden `2026,30,0,3` ga 0,00 i uke 30 uten feil, fordi `0,3` ble to verdier og `3` havnet i kolonnen som ble ignorert. Fredrik valgte at fila bare kan ha de tre kolonnene. Endret i den låste delen: regelen for kolonner, raden for ekstra kolonne i matrisen og en ny rad for kolonne uten navn eller flere ganger. Unngått tilstand: et lusetall med desimalkomma lagres som 0 uten melding, og statusen ser trygg ut. Fredrik valgte også at koden ikke tilbakestilles. Samme byggeagent endrer den bygde koden. KEEP: alt annet fra første bygging, det vil si `regler.py` og Excel-testene, valget av leser i `opplasting.py`, tegnkodingen, meldingene, testfilene og testene for de andre radene i matrisen, frontend og README-raden i sjekklisten. Gjenstående grense: når `voksne_hunnlus` ikke er siste kolonne, og en rad både mangler den siste verdien og har desimalkomma uten anførselstegn, flyttes verdiene uten melding. Raden har da to feil.

## Review Triage Log

Blind Hunter (BH), Edge Case Hunter (ECH) og Verification Gap (VG), 2026-12-10. VG fant ingen hull i verifiseringen og ett annet funn. 17 funn i alt (11 + 5 + 1), 13 rader etter sammenslåing av like funn. Hovedøkta kjørte leseren for G1, BH2, ECH3, G2 og G3.

| # | Funn | Dom | Begrunnelse | Rute |
|---|------|-----|-------------|------|
| G1 (VG, ECH1, BH1) | Desimalkomma uten anførselstegn leses som 0,00 uten feil når `voksne_hunnlus` ikke er siste kolonne | medium | Kjørt: `år,uke,voksne_hunnlus,merknad` med `2026,30,0,3` gir uke 30 = 0,00, og `år,voksne_hunnlus,uke,merknad` med `2026,0,3,30` gir uke 3 = 0,00, begge uten feil. «Andre kolonner ignoreres» og «Mangler verdier på slutten … er tomme» i den låste delen tillater det. Med tre kolonner kommer meldingen. Hvordan det skal rettes, er ikke avgjort (heuristikk med falske treff, eller strengere kolonneregel). | intent_gap: Fredrik valgte 2026-12-11 bare de tre kolonnene (Spec Change Log) |
| BH2 | Desimalkomma i anførselstegn skjuler «for mange verdier» i samme rad (`elif`) | low | Kjørt: `2026,30,"0,3",ja` gir bare meldingen for desimalkomma. Etter rettingen kommer den andre. Sjelden kombinasjon, og rettingen krever en ny betingelse. | avvist |
| ECH3 | Mellomrom før en verdi i anførselstegn, `2026,30, "0,3"`, gir to misvisende feil | low | Kjørt: «raden har 4 verdier …» og «lusetallet «"0» er ikke et tall». `skipinitialspace=True` i `csv.reader` er en direkte retting, fordi verdiene uansett trimmes. | patch |
| G2 (ECH2, BH3) | UTF-8 med BOM og én ugyldig byte faller tilbake til Windows-1252 og gir «mangler kolonnen «år»» | low | Kjørt: stemmer. Også UTF-8 uten BOM og Mac Roman gir samme melding. Fila har blandet tegnkoding, som en fil lagret fra et regneark ikke har. Rettingen er en ny vakt for ett av tilfellene. | avvist |
| ECH4 | Verdien i meldingen har ingen lengdegrense, så 20 feil kan gi et svar på flere MB | low | Stemmer, men krever celler på over 100 000 tegn. Gjelder også Excel fra 3.2. En grense endrer meldingene for begge formatene. | avvist |
| G3 (ECH5, BH4) | En første linje `sep=,` gir tre «mangler kolonnen» | low | Kjørt: stemmer. Excel leser slike linjer, men skriver dem ikke, og heller ikke Google Regneark eller LibreOffice. Rettingen krever å hoppe over linja og forskyve radnumrene. | avvist |
| BH5 | Hjelpeteksten sier ikke «komma» eller «punktum», mens AC-en i epics sier at siden nevner CSV med komma | low | Teksten er låst ordrett i specen fra EXPERIENCE.md og godkjent. Meldingen for ukjent format forklarer skilletegn og desimaltegn. Rettingen er å endre specen. | avvist |
| BH6 | Specen står som `in-review` og `sprint-status.yaml` som `in-progress` | false | Steg 5 i bmad-build setter storyen til `review` (`sync-sprint-status`), som for 3.4. | avvist |
| BH7 | Ikke kontrollert på Vercel | low | Stemmer, og README sier det. Kontrollen gjøres etter PR-en, som for 3.3 og 3.4. Ingen feil i diffen. | avvist |
| BH8 | Modulnavnet `marin.kilder.csv` skygger for `csv` i standardbiblioteket | low | Navnet kommer fra arkitekturen og epicen. `test_csv.py` bruker `std_csv`, og ingen modul trenger begge i dag. Å bytte navn er mer enn en direkte retting. | avvist |
| BH9 | To tester bruker usynlige tegn (dekomponert «å» og U+FEFF) i kildekoden | low | Stemmer for NFC-testen: normaliserer en editor fila, tester den ingenting, og ingen sjekk fanger det. Rettingen er å skrive tegnene som escape og sjekke at overskriften ikke er NFC. | patch |
| BH10 | Den nye meldingen og «verdier som i fila» står bare i specen, ikke i EXPERIENCE.md | low | Stemmer. Planleggingsdokumentene endres av Fredrik utenfor storyene (praksis fra 2.7), og en endring gjør `epic-3-context.md` ugyldig. Beslutningene står i den låste delen. | avvist |
| BH11 | `regler.duplikat` tar både `nokkel` og `uke`, og CSV-leseren sender `uke, uke` | low | Kosmetisk. Ingen kaller får feil resultat. | avvist |

**Runde 2, 2026-12-11,** etter kolonneregelen og rettingene for ECH3 og BH9. BH fant 12 funn, ECH 5 og VG ett hull. Det blir 15 rader etter sammenslåing. Hovedøkta kjørte leseren for 2-E1, 2-E2, 2-BH2, 2-E5 og 2-VG.

| # | Funn | Dom | Begrunnelse | Rute |
|---|------|-----|-------------|------|
| 2-E2 | Sjekken av like meldinger i overskriften (`melding not in andre`, en liste) er kvadratisk | medium | Kjørt: 20 000 kolonner (129 kB) tar 9 s. En overskrift på 4 MB kan holde en funksjon opptatt i timevis. Rettingen er en mengde i stedet for en liste. | patch |
| 2-VG | Vakten `len(rad) == bredde + 1` i `_desimalkomma` er ikke låst av noen test | gap (VG) | Pre-verifisert: med `len(rad) > bredde` består alle testene, og `2026,30,0,3,5` gir da meldingen for desimalkomma. Kjørt: i dag gir raden «raden har 5 verdier …». | patch |
| 2-E3 (BH6, ECH3) | Alle feilene samles før API-et kutter ved `MAKS_FEIL` = 20, så en CSV på 4 MB med ugyldige rader gir millioner av `Feil` | medium | Stemmer ifølge målingene til reviewerne: 1 MB ga 1 048 552 `Feil` på 9 s. Bare en laget fil med nøyaktig de tre kolonnene kommer forbi overskriften. Mønsteret, alle feil i `les` og kutt i API-et, er fra 3.2 og gjelder også Excel. Rettingen endrer hva `les` gir tilbake for begge leserne. | defer |
| 2-E1 (BH1, ECH1) | Mellomrom etter et lukkende anførselstegn, som `"0.3" `, gir ukjent format uten radnummer | low | Kjørt: stemmer. Regneark skriver ikke slike mellomrom. `strict=False` ville la et anførselstegn som aldri lukkes, sluke resten av fila, så rettingen er mer enn en direkte endring. | avvist |
| 2-BH2 | Forslaget i meldingen for desimalkomma kan selv være ugyldig: `"-0,2"` gir «(-0.2)» | low | Kjørt: stemmer, og meldingen om negativt tall kommer først etter neste opplasting. Negative lusetall med desimalkomma er sjeldne, og rettingen krever en ny gren. | avvist |
| 2-BH3 | Playwright-kontrollen i README er fra før kolonneregelen, og statusfilene er gamle | low | Kontrollen kjøres på nytt i verifiseringen. Overskriftsfeil uten radnummer vises med samme liste som «mangler kolonnen» fra 3.2. Delen om `sprint-status.yaml`: carried BH6, steg 5 setter `review`. | avvist |
| 2-BH4 | `FOR_STOR` sier «Last ned bare ditt eget anlegg fra BarentsWatch» også for CSV | low | Stemmer, men en CSV med tre kolonner for ett anlegg er under 100 kB. Bare filer som ikke er lusetall, kommer over 4 MB. Teksten kommer fra EXPERIENCE.md. | avvist |
| 2-BH5 | Feiltypene «mangler uke», «må være et heltall» og «for stort» og tre CSV-feil har ingen testfil | low | Stemmer, men Excel fra 3.2 har heller ikke filer for disse, og `test_csv.py` dekker alle. | avvist |
| 2-BH7 | `lag_opplastingsfiler.main()` skriver alltid alle filene, også xlsx | low | Gjelder bare utviklere. Rettingen legger til et argument. | avvist |
| 2-BH8 | `PRD`, `OVERSKRIFT`, CSV-hjelperen og `type Anlegg` finnes flere steder | low | Ingen kaller får feil resultat i dag, og typene er like. Å samle dem er en omskriving. | avvist |
| 2-BH9 (ECH4) | Et semikolon i et kolonnenavn i anførselstegn gir ukjent format | low | Stemmer, men en slik kolonne er uansett feil, og et semikolon i et kolonnenavn er sjeldent. | avvist |
| 2-BH10 | `test_fil_paa_akkurat_4_mb_leses` tester bare CSV-veien, og kommentaren er utdatert | false | Kommentaren «Bytene er ikke xlsx …» stemmer fortsatt. Størrelsen sjekkes før leseren velges, og valget av leser har egne tester. | avvist |
| 2-BH11 | To negative sjekker etter eksakte sjekker tilfører ingenting | false | Testene er overflødige, men gir ikke feil resultat. De eksakte sjekkene feiler ved enhver endring i teksten. | avvist |
| 2-BH12 | Det gjenstående hullet (forskjøvne verdier når både siste verdi mangler og desimalkomma) har ingen test | low | Står i Spec Change Log og i docstringen til `_desimalkomma`. En test ville låse feil oppførsel. | avvist |
| 2-E5 | År og uke med fortegn eller ledende null vises som tall i meldingen: `0999` blir «året 999» | low | Kjørt: stemmer, og regelen «Verdier i meldingene står som i fila» brytes. Ingen skriver slike år og uker i regneark, og rettingen legger en parameter til `regler.uke`. | avvist |

## Design Notes

- **Lesing:** `csv.reader` over `io.StringIO(tekst, newline="")`. `csv.Error` gir ukjent format. Lusetall må være et tall med punktum, for eksempel `0.3`, `3` eller `.3`, og leses som `Decimal` fra teksten. `NaN`, `1e5` og lignende er «ikke et tall».
- **Rekkefølge i en rad:** desimalkomma eller for mange verdier sjekkes først. Deretter gjelder de samme sjekkene som i `_les_rader`, i samme rekkefølge, så alle feilene i raden meldes samtidig.

## Verification

**Commands:**
- `cd backend && uv run python -m pytest -q` -- expected: alle består
- `cd frontend && npm test && npx tsc --noEmit && npm run build` -- expected: ingen feil

**Manual checks:**
- Playwright i scratchpad mot bygget servert av FastAPI, i Chrome og Firefox: PRD-eksempelet som CSV fra opplasting til detaljside, feilmeldingen for desimalkomma, og filvelgeren som viser `.csv`.
