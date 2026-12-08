---
title: 'Story 3.2: Lese og validere Excel-fil'
type: 'feature'
created: '2026-12-08'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '58dc9878db7fc0d69bad30507eee4fccff318a35'
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-3-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `POST /api/opplasting` svarer 501. Kari kan ikke få Excel-uttrekket sitt lest, og hun får ikke vite hva som er galt i fila (FR22–FR24).

**Approach:** Ruta leser den rå bodyen og bruker BarentsWatch-leseren uten kutt ved `SISTE_UKE`. I tillegg sjekker den FR24-reglene for opplasting: størrelse, ukjent format og årsgrense. Svaret er `Opplastingssvar` med anleggene, utledet område og valgbare uker, eller feilene i fila.

## Boundaries & Constraints

**Always:**
- Bodyen leses med `await request.body()`, aldri som multipart. Ingenting skrives til disk eller holdes etter svaret (AD-4).
- Svaret er alltid HTTP 200 med `Opplastingssvar` (AD-13). Har fila minst én feil, er `anlegg` tom. `feil` har de 20 første feilene sortert på rad, med `null` først. `antall_feil` er totalen.
- `marin.kilder.barentswatch` er den eneste Excel-leseren (AD-12). Årsgrensen 2000 til `inneverende_ar` gjelder bare når den sendes inn, så `forbered` er uendret.
- `inneverende_ar` er ISO-året til dagens dato (`date.today().isocalendar().year`) i API-skallet, fordi «År» i fila er ISO-året til uka (Fredrik 2026-12-08, etter review). Det kommer gjennom en avhengighet som testene overstyrer (AD-5). Kjernen leser aldri klokka.
- Over 4 MB (4 × 1024 × 1024 byte): «Fila er større enn 4 MB. Last ned bare ditt eget anlegg fra BarentsWatch og prøv igjen.», med `rad: null`. Fila leses ikke.
- Ukjent format, også xlsx uten arket: «Marin kjenner ikke igjen formatet. Marin godtar Excel-uttrekk fra BarentsWatch.», med `rad: null`. Det er EXPERIENCE-teksten uten CSV-delene, fordi CSV ikke er bygd (Fredrik 2026-12-08).
- Fil med ark og kolonner, men uten datarader: «Fila har ingen rader med lusetall.», med `rad: null` (Fredrik 2026-12-08).
- Område: `omrade_fra_fylke(info.fylke)`. Ved sør eller nord er `omrade_tekst` «Område: {fylke} – grense som for sør» eller «… nord», og den lages i kjernen (`marin.kjerne.tekster`). Ukjent eller tomt fylke gir `null` i begge felt (FR23a).
- `analyseuker` er alle ISO-uker fra første til siste uke i serien, nyeste først (`alle_uker`). `standard_analyseuke` er siste uke i serien, også når den er uten telling (FR25).
- `info` lages med `til_anlegginfo`, som for de innebygde anleggene.

**Never:**
- Ingen prognose (3.4), ingen CSV (3.5) og ingen frontend (3.3). Ingen nye pakker.
- `openapi.json`, `schema.ts` og API-modellene endres ikke.
- Filnavnet avgjør ikke formatet. Innholdet gjør det.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Flere anlegg | gyldig xlsx med 3 anlegg | 3 `OpplastetAnlegg` sortert på lokalitetsnr, `feil: []`, `antall_feil: 0` | N/A |
| Fylke | Trøndelag / Troms / tomt | `sor` + «Område: Trøndelag – grense som for sør» / `nord` + «… Troms – grense som for nord» / `null` + `null` | N/A |
| Uker med hull | rader 2025-52 og 2026-2 | `analyseuker` 2026-2, 2026-1, 2025-52. Standard er 2026-2 | N/A |
| Ny uke | rad i 2026 uke 50, `inneverende_ar` 2026 | med, uten kutt ved `SISTE_UKE` | N/A |
| År utenfor | rad 4 med år 1999 | — | «Rad 4: året 1999 er utenfor 2000–2026.» |
| Uke | 54 / 53 i 2025 | — | «Rad 5: uke 54 finnes ikke. Uke må være 1–53.» / «Rad 5: 2025 har ikke uke 53.» |
| Lusetall | «abc» / -0,2 | — | «Rad 7: lusetallet «abc» er ikke et tall.» / «… «-0,2» er negativt.» |
| Duplikat | uke 34, 2026 i rad 6 og 9 | — | «Rad 9: uke 34, 2026 finnes allerede i rad 6.» |
| Manglende kolonne | uten «Voksne hunnlus» | — | «Fila mangler kolonnen «Voksne hunnlus».», `rad: null` |
| Ukjent format | ikke xlsx, eller xlsx uten arket | — | meldingen for ukjent format, `rad: null` |
| Ingen datarader | bare overskriften | — | «Fila har ingen rader med lusetall.», `rad: null` |
| Mange feil | 25 rader med feil | 20 i `feil`, `antall_feil: 25` | `anlegg: []` |

</frozen-after-approval>

## Code Map

- `backend/src/marin/kilder/barentswatch.py` -- `les(innhold, til_og_med)`, `_les_rader`, `_uke`, `FEIL_FORMAT` og `PAKREVDE`. Får parameteren `inneverende_ar`. Feilmeldingene for uke, lusetall, duplikat og kolonne finnes allerede og gjenbrukes.
- `backend/src/marin/kilder/feil.py` -- `Feil(rad, melding)` og `Feil.i_rad`.
- `backend/src/marin/forbered/__init__.py` -- kaller `barentswatch.les(…, til_og_med=SISTE_UKE)`. Endres ikke.
- `backend/src/marin/api/app.py` -- `last_opp` (501 i dag) og mønsteret med `hent_datasett` og `Depends`.
- `backend/src/marin/api/detaljsvar.py` -- `til_anlegginfo`.
- `backend/src/marin/api/modeller.py` -- `Opplastingssvar`, `OpplastetAnlegg`, `Feil` og `Serie`, med `from_attributes`, så `Serie.model_validate(kjerneserie)` virker.
- `backend/src/marin/kjerne/omrade.py` (`omrade_fra_fylke`), `uker.py` (`alle_uker`) og `tekster.py` (ny `omradetekst`).
- `backend/tests/hjelp_xlsx.py` -- `rad` og `lag_xlsx` for xlsx i minnet.
- `backend/tests/test_api_app.py` -- `test_opplasting_svarer_501_til_den_er_bygd` byttes ut.

## Tasks & Acceptance

**Execution:**
- [x] `backend/src/marin/kilder/barentswatch.py` -- `inneverende_ar: int | None = None` og `FORSTE_AR = 2000`. År utenfor gir radfeil. Uke 1–53 sjekkes fortsatt, uke 53 bare når året er innenfor. Docstringen oppdateres -- FR24, AD-12
- [x] `backend/src/marin/kilder/opplasting.py` (ny) -- `les(innhold, inneverende_ar)`: størrelse, så leseren, meldingen for ukjent format og fil uten datarader. Konstantene `MAKS_STORRELSE`, `FOR_STOR`, `UKJENT_FORMAT` og `INGEN_RADER` -- kildene lager feilmeldingene
- [x] `backend/src/marin/kjerne/tekster.py` -- `omradetekst(fylke, omrade)`. Ukjent område gir `ValueError` -- FR23, kjernen lager områdeteksten
- [x] `backend/src/marin/api/opplasting.py` (ny) -- `bygg_opplastingssvar(filnavn, innhold, inneverende_ar)`: sortering, 20 feil, område og uker -- AD-13
- [x] `backend/src/marin/api/app.py` -- `hent_inneverende_ar`, og `last_opp` leser bodyen og bygger svaret i `run_in_threadpool`. Docstringen i modulen oppdateres -- AD-4
- [x] `backend/tests/lag_opplastingsfiler.py` og `backend/tests/data/opplasting/` -- skriptet lager testfilene: én gyldig fil med 3 anlegg og én fil per feiltype. Filene committes -- NFR10
- [x] `backend/tests/test_opplasting.py`, `test_api_opplasting.py`, `test_barentswatch.py` og `test_tekster.py` -- matrisen, testfilene, tempfile-testen og samme serie begge veier -- AC

**Acceptance Criteria:**
- Given en gyldig xlsx over 1 MB, when den lastes opp mens `tempfile.SpooledTemporaryFile`, `TemporaryFile`, `NamedTemporaryFile`, `mkstemp` og `mkdtemp` gir unntak, then er svaret 200 uten feil.
- Given en body på 4 MB + 1 byte, when den lastes opp, then er `feil` bare 4 MB-meldingen, og `anlegg` er tom.
- Given den gyldige testfila, when den leses gjennom ruta og gjennom `forbered.kjor` til `datasett.json`, then er seriene like for hvert anlegg.
- Given `backend/tests/data/opplasting/`, when testene kjører, then har mappa nøyaktig de forventede filene, og hver feilfil gir meldingen sin.
- Given endringen, when `openapi.json` lages på nytt, then er den uendret.

## Implementation Notes

- Bygget 2026-12-08 i hovedøkten, uten subagent for byggingen (Fredriks valg, som i 3.1).
- `barentswatch.les` har fått `inneverende_ar` og `FORSTE_AR = 2000`. Er året utenfor, meldes det også når uka mangler, og uke utenfor 1–53 meldes også, men uke 53 sjekkes bare mot et gyldig år. `_ukenr` er skilt ut fra `_uke` for dette. Uten `inneverende_ar` er leseren uendret.
- `kilder.opplasting.les` krever `inneverende_ar` som heltall, fordi leseren hopper over årsgrensen med `None`. Har fila feil, er anleggene tomme allerede i `kilder`.
- `api.opplasting.bygg_opplastingssvar` sorterer feilene med nøkkelen `(rad is not None, rad or 0)`. `sorted` er stabil, så feil i samme rad står som leseren fant dem.
- `hent_inneverende_ar` er en avhengighet i `app.py` og gir ISO-året til dagens dato (endret etter review, Fredriks valg). Testene for ruta lager en egen app med `lag_app(frontend_bygg=None)` og overstyrer den med 2026, og med 2030 og 2024 i testen som viser at ruta bruker verdien.
- `openapi.json` er laget på nytt og er uendret, også med den nye avhengigheten.
- Testfilene: 11 filer i `backend/tests/data/opplasting/`, laget med `uv run python tests/lag_opplastingsfiler.py`. Fasiten står i `test_opplasting.py`.
- Verifisering etter rettingene: backend 1 130 tester (76 nye), frontend 435. `openapi.json` er uendret.
- Målt etter review: de ekte filene i `data/barentswatch/` er over 4 MB og stoppes av størrelsesgrensen. Leses de likevel, gir 2026-fila (4,31 MB, 1 078 anlegg) 3,20 MB JSON på 10 s, og 2025-fila (5,14 MB) 3,76 MB JSON. En ekte eksport under 4 MB gir derfor svar under Vercels grense på 4,5 MB.
- Prøvd på forhåndsvisningen av PR #23 (`d4c7216`): den gyldige testfila ga 3 anlegg og duplikatfila feilen for rad 9. En ekte eksport på 4,1 MB (2026-utdraget til og med uke 39, alle 20 kolonnene) ga HTTP 200 med 1 078 anlegg og 2,87 MB JSON på 11 s, så det utsatte punktet om tidsgrensen holder.


## Review Triage Log

Blind Hunter (B), Edge Case Hunter (E) og Verification Gap (V), 2026-12-08. 21 funn, 15 rader etter sammenslåing av like funn. Hovedøkten kontrollerte påstandene mot koden, målte svarstørrelsen med de ekte filene og rettet.

| # | Funn | Dom | Begrunnelse | Rute |
|---|------|-----|-------------|------|
| B1, E1 | Årsgrensen bruker kalenderåret, men «År» i fila er ISO-året. 29.–31.12.2025 ville avvist «2026, uke 1» | low | Riktig, men skjer bare noen dager rundt enkelte nyttår (neste gang 31.12.2029). Linja står i den låste delen av specen, og Fredrik valgte ISO-året. | patch: `date.today().isocalendar().year`, test med fast dato |
| B2, E2 | Hele bodyen leses i minnet før størrelsen sjekkes | low | Riktig, men gjelder bare lokal kjøring. Vercel stopper forespørsler over 4,5 MB. Rettingen er en ny sjekk av `Content-Length` eller strømming. | avvist |
| B3, B4, E4 | Ingen grense for rader, anlegg eller utpakket størrelse. Laget filer på under 4 MB gir 9 MB JSON eller 30 s | low | Gjelder bare laget filer. Målt: ekte eksport med 20 kolonner gir mindre JSON enn fila (4,31 MB → 3,20 MB), så ekte filer under 4 MB holder seg under 4,5 MB. Rettingen er en ny regel med ny melding. | avvist |
| B4 (målt) | En ekte fil nær 4 MB tar omtrent 10 s å lese | maybe-false | Avhenger av tidsgrensen for funksjonen på Vercel, som ikke er satt i `vercel.json`. Avgjøres ved å laste opp en fil nær 4 MB til forhåndsvisningen. | utsatt |
| E3, E8 | Et diagramark med navnet «Lakselus per fisk» gir 500 | false | Prøvd: openpyxl i `read_only` gir meldingen for ukjent format, ikke unntak. | avvist |
| E5 | `inneverende_ar` under 2000 gir meldingen «2000–1999» | false | Avhengigheten gir alltid dagens år. Bare en test kan sette noe annet. | avvist |
| E6 | År utenfor meldes ikke når uka mangler eller ikke er et heltall | low | Riktig. Brukeren retter uka og får så årsfeilen. | patch: årsgrensen sjekkes uavhengig av uka |
| E7 | Lokalitetsnummer 0, negativt eller over 2^53 godtas | low | Riktig, og slik leseren var fra før. Ekte eksporter har gyldige numre. Rettingen er en ny regel. | avvist |
| V1 | Ingen test viser at ruta bruker året fra avhengigheten. Overstyringen er 2026, som også er årstallet i dag | – | Verification Gap viste at en rute med 2026 skrevet inn består alle testene. | patch: test med 2030 og 2024 |
| V (annet), B5 | Tempfile-testen fanger ikke Starlettes egen referanse til `SpooledTemporaryFile` | low | Riktig. Et bytte til multipart ville likevel feilet testen, fordi bodyen er rå. At ingenting holdes etter svaret, har ingen test, men ruta har ingen tilstand. | patch: `starlette.formparsers.SpooledTemporaryFile` settes også til å feile |
| B6 | Anlegget med radene baklengs sjekkes ikke | low | Riktig. Det er tilfellet der «siste rad» og «nyeste uke» er ulike, og specen sier nyeste uke. | patch: test for Nordvik (10002) |
| B7 | Ingen test for at filnavnet ikke avgjør formatet | low | Riktig, og 3.5 bygger formatvalget her. | patch: xlsx som `lus.csv`, `lus` og `lus.txt`, og tekst som `lus.xlsx` |
| B8 | Skriptet og de committede testfilene kan komme ut av takt | low | Fasiten i `test_opplasting.py` sjekker innholdet i filene. Endres skriptet uten ny kjøring, er filene og testene fortsatt i takt. | avvist |
| B9 | Erstatningen for 501-testen sjekker bare `antall_feil` | low | Riktig. | patch: hele svaret med meldingen for ukjent format |
| B10 | Framtidige uker i inneværende år godtas | false | Det er meningen: FR24 og matrisen («Ny uke», 2026 uke 50) har bare årsgrensen. | avvist |

## Design Notes

- **4 MB er 4 × 1024 × 1024 byte.** Windows Utforsker viser «MB» i 1024-steg, så en fil som vises som 4,0 MB, slipper gjennom. Det er også under Vercels grense på 4,5 MB. Frontend (3.3) bruker samme tall.
- **Ukjent format:** leseren gir `Feil(None, barentswatch.FEIL_FORMAT)`, og `kilder.opplasting` bytter den ut med `UKJENT_FORMAT`. Leseren vet ikke hvilke formater opplastingen godtar, og 3.5 legger CSV til bare i `opplasting`.
- **`run_in_threadpool`:** lesingen av xlsx er CPU-arbeid i en `async`-rute. Uten tråd ville den stoppe andre forespørsler.
- **Klokka:** `date.today()` er UTC på Vercel. Den første timen av et nytt år i Norge gir derfor fjorårets grense. Det er godtatt, fordi `zoneinfo` trenger pakken `tzdata` på Windows.
- **Testfilene** lages av skriptet med `hjelp_xlsx`, så innholdet står i kode. Bytene endres ved ny kjøring (tidsstempel i xlsx), men innholdet gjør det ikke. Fila over 4 MB og fila over 1 MB lages i testen, ikke i mappa.

## Verification

**Commands:**
- `cd backend && uv run python -m pytest` -- expected: alle består
- `cd backend && uv run python -m marin.api.openapi && git diff --exit-code openapi.json` -- expected: ingen endring
- `cd frontend && npm test` -- expected: alle består, `schema.ts` er uendret
