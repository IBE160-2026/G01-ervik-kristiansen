# G01 — Marin
https://g01-ervik-kristiansen.vercel.app/ 
Gruppeprosjekt i **IBE160 Programmering med KI** ved Høgskolen i Molde, høsten 2026 (15 studiepoeng).

Repoet inneholder gruppens applikasjon og dokumentasjon av utvikling, testing og kvalitetssikring med KI.

## Backend og tester

Backend ligger i `backend/` og er et [uv](https://docs.astral.sh/uv/)-prosjekt med Python 3.14. Du trenger uv 0.12 eller nyere. uv henter Python 3.14 selv hvis den mangler.

```sh
cd backend
uv sync        # installerer avhengighetene (trenger nett første gang)
uv run pytest  # kjører alle backendtestene
```

To av testene leser hele BarentsWatch-utdraget, og én kjører backtesten på hele datasettet, så testene tar omtrent ett til to minutter.

### API-et

API-et er en FastAPI-app i `backend/src/marin/api/`. Den startes på port 8000, som beskrevet under [Kjøring](#kjøring). Rutene og svarmodellene vises da på http://127.0.0.1:8000/docs. Appen leser `datasett.json` og `backtest.json` én gang ved oppstart. Uten en gyldig `backtest.json` starter appen likevel, men usikkerhetsteksten har da ingen tall, og én advarsel skrives til stderr. CORS tillater bare `http://localhost:3000`, der frontenden kjører i utvikling.

`backend/openapi.json` er kontrakten mellom backend og frontend, og frontend-typene genereres fra den. Fila lages fra appen og committes. Endres en modell eller en rute, lages den på nytt slik:

```sh
cd backend
uv run python -m marin.api.openapi
```

Testene feiler hvis `openapi.json` ikke er lik skjemaet appen lager. Lag deretter frontend-typene på nytt fra den nye fila:

```sh
cd frontend
npm run typer   # lager src/api/schema.ts fra backend/openapi.json
```

`schema.ts` redigeres aldri for hånd. `npm test` feiler hvis den ikke er lik det `npm run typer` lager.

## Frontend

Frontenden ligger i `frontend/` og er et Next.js-prosjekt med TypeScript og Tailwind. Du trenger Node.js 22.12 eller nyere.

```sh
cd frontend
npm install    # installerer avhengighetene fra package-lock.json (trenger nett første gang)
npm test       # kjører alle frontendtestene med Vitest
```

Testene i `frontend/tests/` sjekker API-klienten, formatet på lusetall, grenser og uker mot de samme vektorene som backend, og at `src/api/schema.ts` er lik det `npm run typer` lager. De tegner også detaljsiden med grafen, fargeforklaringen og analyseukevelgeren til HTML og sjekker tekstene, plasseringen av punktene og linjene i grafen, rekkefølgen, statusfargene, fanetitlene og merkingen for skjermleser, og at et valg i velgeren går videre. I hentingen sjekker de rekkefølgen, ventetiden når analyseuka byttes, og at svar for en uke som ikke lenger er valgt, ikke vises. For husket anlegg sjekker de at bare lokalitetsnummeret lagres, at appen tåler at lagringen mangler eller feiler, og når forsiden sender videre til anlegget. De sjekker også at designtokenene i `src/app/globals.css` er de samme som i frontmatteren i `_bmad-output/planning-artifacts/ux-designs/ux-Marin-2026-11-11/DESIGN.md`, og at ingen annen fil under `src/` har egne fargekoder, pikselverdier, fontnavn eller klasser med egne verdier i hakeparentes, som `p-[13px]`.

Next.js sender anonym telemetri (bruksdata) over nett når `npm run dev` og `npm run build` kjøres. Slik slås den av:

```sh
cd frontend
npx next telemetry disable
```

Innstillingen gjelder alle Next.js-prosjekter for brukeren din på maskinen.

## Kjøring

Marin kan kjøres på tre måter: to lokalt og én på nett. Når avhengighetene er installert med `uv sync` og `npm install`, trenger de to lokale måtene ikke nett, nøkler, miljøvariabler eller kontoer.

### Utvikling, med to prosesser

Backend og frontend kjører hver i sin terminal:

```sh
cd backend
uv run uvicorn marin.api.app:app --reload   # API-et på port 8000
```

```sh
cd frontend
npm run dev                                 # frontenden på port 3000
```

Åpne http://localhost:3000. `--reload` starter API-et på nytt når koden endres, og `npm run dev` laster siden på nytt.

### Lokalt, som én prosess

Lag først et statisk bygg av frontenden, og start så API-et:

```sh
cd frontend
npm run build                      # lager frontend/out/
```

```sh
cd backend
uv run uvicorn marin.api.app:app   # API-et og frontenden på port 8000
```

Åpne http://127.0.0.1:8000. Når `frontend/out/` finnes, serverer FastAPI bygget på alle adresser utenom API-et under `/api/` og sidene `/docs`, `/redoc` og `/openapi.json`, som FastAPI lager selv. En ukjent side gir 404-siden til Marin, og en ukjent adresse under `/api/` gir JSON 404. Uten bygget virker bare API-et. Etter endringer i frontenden må `npm run build` kjøres på nytt. Fantes ikke `frontend/out/` da API-et startet, må det også startes på nytt.

### På nett

Marin er publisert på https://g01-ervik-kristiansen.vercel.app. Vercel bygger appen etter `vercel.json` i rotmappa, med to Vercel Services fra samme adresse: `backend` (FastAPI i `backend/`) får alle adresser under `/api/`, og `frontend` (Next.js-bygget i `frontend/`) får resten. Vercel-prosjektet har Framework Preset «Services» og tom Root Directory (rotmappa i repoet), så Vercel leser `vercel.json`. Vercel publiserer `main` på adressen og lager en forhåndsvisning for hver gren som pushes. Forhåndsvisningene krever innlogging i Vercel.

## Sjekkliste

Testene har ingen nettleser. Det de ikke dekker, kontrolleres her: lokalt som én prosess (se «Lokalt, som én prosess») og på Vercel.

- Radene med FR-nummer er en ordrett kopi av de testbare konsekvensene i PRD-en, kapittel 5.2, 5.3 og 5.5 (NFR10). Under hver rad står hvordan den er kontrollert: testen som dekker verdien, og et ekte anlegg og en analyseuke som viser det samme i appen. T5–T11 er testtilfellene fra briefen og finnes bare i testene.
- Resten er kontroll av gråtoner, skjermbredde, zoom, tastatur, ytelse og den publiserte versjonen (UX-DR3, UX-DR32, UX-DR33, NFR8, NFR12), og samspill som testene ikke når.
- `[x] ÅÅÅÅ-MM-DD` betyr at raden er kontrollert den dagen lokalt i Chrome og Firefox og på Vercel i Chrome, hvis raden ikke sier noe annet.
- Rader som krever skjønn, krysser gruppen av: ekte skjermleser, Safari og om bildene i gråtoner kan leses.
- En rad som ikke holder, står åpen med «Avvik:» og hva som gjenstår.

### Søk og forside (FR6a)

- [ ] **FR6a (1)** Forsiden viser introsetningen og alle fire statusfargene med symbol og navn.
  - Kontroll: `/` med tom lagring.
- [ ] **FR6a (2)** Forklaringen vises også når brukeren kommer til forsiden via «Bytt anlegg» med et husket anlegg.
  - Kontroll: Åpne et anlegg, og gå til forsiden med «Bytt anlegg» og med logoen. Forsiden er lik den ved første besøk.

Samspill på forsiden og i toppfeltet:

- [ ] **Tomt skjema:** «Søk» med tomt felt eller bare mellomrom sender ingen forespørsel, og adressen endres ikke.
- [ ] **Samme søk igjen** kjøres på nytt.
- [ ] **Ingen treff:** `langvik` gir meldingen om ingen treff, og søketeksten blir stående.
- [ ] **Uten navn:** `3877` gir raden «Uten navn» og «Lokalitetsnr. 3877».
- [ ] **Fra toppfeltet:** et søk på `/anlegg/?nr=…` gir `/?sok=…` med treflisten.
- [ ] **«Søk / bytt»** på mobil gir `/#sok` med fokus i søkefeltet.
- [ ] **Tilbakeknappen** fra detaljsiden gir treflisten igjen.
- [ ] **Tab gjennom treflisten:** raden med fokus får bakgrunnen `accent-tint`, uten understreking.
- [ ] **Uten JavaScript** sender skjemaet til `/?sok=…`.

### Husket anlegg (FR6b)

- [ ] **FR6b (1)** Brukeren viser et anlegg med analyseuke 2025 uke 30, lukker fanen og åpner appen igjen i samme nettleser. Da vises detaljsiden for samme anlegg med «Sist viste anlegg» og analyseuke 2026 uke 42.
  - Kontroll: Breidvika (12594). Test: `frontend/tests/husketAnlegg.test.ts` og `husketkobling.test.tsx`.
- [ ] **FR6b (2)** Ved første besøk, eller etter at nettleserdataene er tømt, åpnes forsiden.
  - Kontroll: `/` med tom lagring, og etter at `marin.sistViste` er slettet.
- [ ] **FR6b (3)** Etter at brukeren har sett opplastede data, viser neste åpning det sist viste innebygde anlegget, eller forsiden. Opplastede data vises aldri.
  - Kontroll: Åpen til Epic 3, når opplasting finnes. At opplastede data ikke lagres, testes i `frontend/tests/husketAnlegg.test.ts`.
- [ ] **FR6b (4)** Finnes ikke det huskede lokalitetsnummeret lenger i datagrunnlaget, åpnes forsiden uten feilmelding.
  - Kontroll: `marin.sistViste` satt til `99999999`. Forsiden vises, og nøkkelen er borte.
- [ ] **FR6b (5)** Nettleseren inneholder ingen lusetall fra Marin, bare lokalitetsnummeret.
  - Kontroll: Utviklerverktøyene etter at flere anlegg og uker er vist: `localStorage` har bare `marin.sistViste`, og `sessionStorage` og cookies er tomme. Test: `frontend/tests/husketAnlegg.test.ts`.

Marin husker lokalitetsnummeret til sist viste anlegg i `localStorage` under `marin.sistViste`. Lagringen ses og endres under Lagring eller Application i utviklerverktøyene. Tøm den før du begynner.

- [ ] **Første besøk:** `/` med tom lagring gir forsiden, og den blir stående.
- [ ] **Lagring:** åpne et anlegg fra søket og bytt analyseuke. `localStorage` har bare `marin.sistViste` med lokalitetsnummeret, og `sessionStorage` og cookies er tomme.
- [ ] **Åpning:** åpne `/` i en ny fane, med adressefeltet eller et bokmerke. Detaljsiden for anlegget vises med «Sist viste anlegg» over tittelen og analyseuke 2026 uke 42, også når en annen uke var valgt sist.
- [ ] **Tilbakeknappen** på detaljsiden går ikke til forsiden.
- [ ] **Bytte uke:** «Sist viste anlegg» blir stående.
- [ ] **Logoen og «Bytt anlegg»** gir forsiden, og den blir stående. Det gjelder også når de åpnes i en ny fane, med midtklikk eller Ctrl+klikk.
- [ ] **«Søk / bytt»** på mobil gir forsiden med fokus i søkefeltet, også i en ny fane.
- [ ] **Søk:** et søk fra toppfeltet gir forsiden med treffene. Det gjør også `/?sok=Breidvika` åpnet i en ny fane.
- [ ] **Ny lasting** av forsiden sender videre til anlegget.
- [ ] **Tilbake til forsiden:** gå til forsiden med logoen, så til en annen nettside med adressefeltet, og tilbake. Forsiden blir stående.
- [ ] **Ukjent nummer:** sett `marin.sistViste` til `99999999` og åpne `/`. Forsiden vises uten feilmelding, og nøkkelen er borte.
- [ ] **Ugyldig verdi:** `abc` eller tom tekst gir forsiden.
- [ ] **Sperret lagring:** blokker informasjonskapsler og nettstedsdata for siden i innstillingene til nettleseren. Forsiden og detaljsiden virker, uten feil i konsollen.
- [ ] **Smal skjerm:** 320 px bredde og 200 % tekst gir ingen vannrett rulling.

### Analyseuke (FR7–FR9)

- [ ] **FR7 (1)** Uten eget valg er analyseuka 2026 uke 42.
  - Kontroll: Velgeren på detaljsiden. Test: `test_anlegget_har_94_analyseuker_med_nyeste_forst` og `frontend/tests/detaljside.test.tsx`.
- [ ] **FR7 (2)** 2026 uke 43 og 2024 uke 52 kan ikke velges.
  - Kontroll: Lista går fra «uke 42, 2026» til «uke 1, 2025». Test: `test_uke_utenfor_lista_gir_422_i_samme_form_som_fastapi`.
- [ ] **FR7 (3)** 2025 uke 53 finnes ikke i valget, fordi ISO-året 2025 har 52 uker.
  - Kontroll: Etter «uke 1, 2026» kommer «uke 52, 2025». Test: som (2).
- [ ] **FR8 (1)** Anlegg i sør med tellingene fra T5 (uke 30–34: 0,06 / 0,12 / 0,18 / 0,24 / 0,30) og en ekstra telling 0,90 i uke 36: prognosen med analyseuke 34 er identisk med prognosen når tellingen i uke 36 fjernes (gul, grensen nås om 4 uker).
  - Kontroll: Test: `test_verdier_etter_analyseuka_er_aldri_med_fr8`. I appen: Tobbeholmane (10054), uke 40, 2026. Grafen og tabellen har ingen tall etter uke 40, selv om dataene har tellinger i uke 41 og 42.
- [ ] **FR8 (2)** Samme data med analyseuke 36 gir «✕ Brudd nå».
  - Kontroll: Test: `test_verdier_etter_analyseuka_er_aldri_med_fr8`. I appen: Seiskjæra (10398), uke 42, 2026, gir «✕ Brudd nå».
- [ ] **FR8 (3)** T10: analyseuke 42 med siste telling i uke 40 gir «– Ingen ny telling siden uke 40» og ingen prognose.
  - Kontroll: Test: `test_t10_ingen_ny_telling`. I appen: Hundbergan (10796), uke 42, 2026, gir «– Ingen ny telling siden uke 38», uten trendlinje og estimert uke.
- [ ] **FR9 (1)** Velges 2026 uke 30, står det «Prognose regnet fra uke 30, 2026».
  - Kontroll: Tobbeholmane (10054), uke 30, 2026. Test: `frontend/tests/detaljside.test.tsx`.
- [ ] **FR9 (2)** Byttes analyseuka til uke 25, endres teksten, status, graf og tabell (FR15–FR17) samtidig. Ingen av dem viser den gamle uka.
  - Kontroll: Tobbeholmane (10054), fra uke 30 til uke 25, 2026. Mens svaret hentes, står «Regner ut prognose …», og graf, tabell og usikkerhetstekst er skjult.
- [ ] **FR9 (3)** Teksten vises også ved grå status og ved brudd nå.
  - Kontroll: Trellevika (10090) og Seiskjæra (10398), uke 42, 2026.

Samspill med analyseukevelgeren:

- [ ] **Bytte uke** gir én ny forespørsel med den valgte uka, 300 ms etter valget.
- [ ] **Piltastene** i den lukkede lista, tre ganger raskt, gir én forespørsel, for den siste uka.
- [ ] **Rulleposisjonen** står stille, og fokus blir i velgeren.
- [ ] **Tilgjengelighetstreet:** velgeren heter «Analyseuke», og når uka byttes, er statusoverskriften det eneste live-elementet som endres.

### Detaljside (FR15–FR20a)

- [ ] **FR15 (1)** T5 med analyseuke 34 gir gul farge og teksten «! Følg med: grensen kan nås om 4 uker».
  - Kontroll: Test: `test_t5_folg_med`. I appen: Tobbeholmane (10054), uke 42, 2026, gir gul og «! Følg med: grensen kan nås om 4 uker».
- [ ] **FR15 (2)** T6 gir rød farge og «✕ Varsel: grensen nås om 2 uker». T11 gir rød farge og «✕ Brudd nå».
  - Kontroll: Test: `test_t6_vargrensen` og `test_t11_brudd_na`. I appen: Tobbeholmane (10054), uke 14, 2026, gir rød og «✕ Varsel: grensen nås om 2 uker». Seiskjæra (10398), uke 42, 2026, gir rød og «✕ Brudd nå».
- [ ] **FR15 (3)** For hver av de sju statustekstene i R4 er teksten på skjermen tegn for tegn lik teksten i briefen, med symbolet først.
  - Kontroll: Test: `backend/tests/test_status.py` og `test_alle_de_7_statusene_har_de_tre_tekstene_og_hver_sin_forklaring`. I appen, uke 42, 2026: Djupevik (10338), Seiskjæra (10398), Tobbeholmane (10054), Tuholmane Ø (10029), Trellevika (10090), Hundbergan (10796) og nr. 3877. Kalles «de sju anleggene» under.
- [ ] **FR15 (4)** I et skjermbilde i gråtoner kan statusen fortsatt leses ut av symbol og tekst (NFR4).
  - Kontroll: Bildene i [Gråtoner og deuteranopi](#gråtoner-og-deuteranopi). Gruppen vurderer.
- [ ] **FR15a (1)** T5 med analyseuke 34 (anlegg i sør) gir setningen «Lusetallene har steget de siste ukene. Fortsetter trenden, kan anlegget passere grensen på 0,5 i uke 38.»
  - Kontroll: Test: `test_tekstene_er_tegn_for_tegn_lik_malene`. I appen: Tobbeholmane (10054), uke 42, 2026: «Lusetallene har steget de siste ukene. Fortsetter trenden, kan anlegget passere grensen på 0,5 i uke 46.»
- [ ] **FR15a (2)** T7 gir «Anlegget mangler fylke i datagrunnlaget. Da vet ikke Marin hvilken lusegrense som gjelder, og lager ingen prognose.»
  - Kontroll: Test: `test_tekstene_er_tegn_for_tegn_lik_malene`. I appen: nr. 3877, uke 42, 2026.
- [ ] **FR15a (3)** Hver status viser nøyaktig én forklarende setning, og R4-teksten over er fortsatt tegn for tegn lik briefen (FR15 (3)).
  - Kontroll: De sju anleggene: hver status har én forklaring under R4-teksten. Malene for grå status i `EXPERIENCE.md` har flere setninger, og kravet er tolket som én forklaring per status (Story 2.6).
- [ ] **FR15b (1)** Med T5 og analyseuke 34 viser statusboksen anleggsnavn, lokalitetsnummer, kommune, fylke, «Prognose regnet fra uke 34, …» og status.
  - Kontroll: Tobbeholmane (10054), uke 42, 2026: boksen viser navnet, lokalitetsnummeret, kommunen, fylket, «Prognose regnet fra uke 42, 2026» og statusen.
- [ ] **FR15b (2)** Et skjermbilde beskåret til bare statusboksen viser hvilket anlegg, hvilken analyseuke og hvilken status det gjelder.
  - Kontroll: Bildene i [Gråtoner og deuteranopi](#gråtoner-og-deuteranopi) er beskåret til statusboksen.
- [ ] **FR15b (3)** Byttes analyseuka, oppdateres teksten fra FR9 i statusboksen samtidig med statusen.
  - Kontroll: Som FR9 (2).
- [ ] **FR16 (1)** T5 med analyseuke 34: grafen viser 5 målte punkter (uke 30–34), en trendlinje fra uke 30 til uke 40 og en flat grenselinje på 0,5.
  - Kontroll: Test: `test_t5_folg_med` og `frontend/tests/trendgraf.test.tsx`. I appen: Tobbeholmane (10054), uke 42, 2026: 5 målte punkter (uke 38–42), trendlinje til uke 48 og en flat grenselinje på 0,5.
- [ ] **FR16 (2)** T6 med analyseuke 14: grenselinja er 0,5 i uke 15 og faller som en trapp til 0,2 i uke 16–20.
  - Kontroll: Test: `test_t6_vargrensen`. I appen: Tobbeholmane (10054), uke 14, 2026: «Grensen er 0,5 til og med uke 15 og 0,2 fra uke 16.»
- [ ] **FR16 (3)** T8: uker uten telling (37 og 39) vises ikke som punkter, og ingen punkter vises med verdien 0.
  - Kontroll: Test: `test_t8_hull_i_serien` og `frontend/tests/graf.test.ts`. I appen: Alterosen (11179), uke 40, 2026: uke 36 og 38 har ingen punkter. Punktet på 0,00 i uke 35 er en telling.
- [ ] **FR17 (1)** T8 med analyseuke 40: tabellen har radene uke 36–40 med 0,20 / ikke telt / 0,28 / ikke telt / 0,36.
  - Kontroll: Test: `test_t8_hull_i_serien`. I appen: Alterosen (11179), uke 40, 2026: uke 35–39 med 0,00 / ikke telt / 0,17 / ikke telt / 0,46.
- [ ] **FR17 (2)** Ukene skrives som ISO-uker på formen «uke 36, {år}» (NFR5).
  - Kontroll: Tabellen på detaljsiden. Test: `frontend/tests/format.test.ts`.
- [ ] **FR17 (3)** Byttes analyseuka, viser tabellen vinduet for den nye uka.
  - Kontroll: Som FR9 (2).
- [ ] **FR18 (1)** T5 med analyseuke 34: estimert uke er uke 38, og antall uker dit er 4. Den nøyaktige ordlyden bestemmes i UX-steget.
  - Kontroll: Test: `test_t5_folg_med`. I appen: Tobbeholmane (10054), uke 42, 2026: «(uke 46)», om 4 uker.
- [ ] **FR18 (2)** T10 med analyseuke 41: uke 44, om 3 uker, regnet fra analyseuka og ikke fra siste telling.
  - Kontroll: Test: `test_t10_telling_i_uka_for`. I appen: Alterosen (11179), uke 40, 2026: siste telling er i uke 39, og statusen er «✕ Varsel: grensen nås om 1 uke» (uke 41).
- [ ] **FR18 (3)** Ved grønn status, grå status og brudd nå vises ingen estimert uke.
  - Kontroll: Test: `test_fallende_trend_gir_0_og_ingen_estimert_uke` og `test_t11_brudd_na`. I appen: Tuholmane Ø (10029), Trellevika (10090) og Seiskjæra (10398), uke 42, 2026.
- [ ] **FR19 (1)** Tallene X og Y leses fra resultatfila til backtesten (FR28), ikke skrevet fast inn i koden. Endres fila, endres teksten neste gang appen startes.
  - Kontroll: Test: `test_teksten_folger_fila_neste_gang_appen_startes` i `backend/tests/test_backtestfil.py`. I appen står 16 % og 13 %, som i `backtest.json`.
- [ ] **FR19 (2)** Teksten vises for alle statuser, også grå.
  - Kontroll: De sju anleggene.
- [ ] **FR19 (3)** Mangler resultatfila, vises teksten uten tall, og appen krasjer ikke.
  - Kontroll: Test: `test_appen_starter_uten_gyldig_fil_med_en_advarsel_og_bare_grunnteksten`. Ikke kontrollert i appen, fordi fila da må fjernes fra pakken.
- [ ] **FR20 (1)** T9 gir «– For lite data» og en forklaring om at færre enn 3 av de 5 siste ukene har telling.
  - Kontroll: Test: `test_t9_for_lite_data`. I appen: Dåvøya (10757), uke 42, 2026: «Bare 2 av de siste 5 ukene har telling. Marin trenger minst 3 tellinger for å lage en prognose.»
- [ ] **FR20 (2)** T10 med analyseuke 42 gir «– Ingen ny telling siden uke 40» og en forklaring om at siste telling er mer enn én uke eldre enn analyseuka.
  - Kontroll: Test: `test_t10_ingen_ny_telling`. I appen: Hundbergan (10796), uke 42, 2026: «– Ingen ny telling siden uke 38» og «Siste telling er fra uke 38, mer enn én uke før analyseuka. …»
- [ ] **FR20 (3)** T7 gir «? Ukjent område: grensen kan ikke bestemmes» og en forklaring om at anlegget mangler fylke i datasettet.
  - Kontroll: Test: `test_t7_ukjent_omrade`. I appen: nr. 3877, uke 42, 2026.
- [ ] **FR20a (1)** T11 (brudd nå): grafen viser punktene i uke 29 og 30 og grensen, uten trendlinje og uten estimert uke.
  - Kontroll: Test: `test_t11_brudd_na`. I appen: Seiskjæra (10398), uke 42, 2026: punktene og grensen, uten trendlinje og estimert uke.
- [ ] **FR20a (2)** T10 med analyseuke 42: tabellen viser uke 37–41 med ikke telt / 0,28 / ikke telt / 0,36 / ikke telt.
  - Kontroll: Test: `test_t10_ingen_ny_telling`. I appen: Hundbergan (10796), uke 42, 2026: uke 37–41 med 0,26 / 0,22 / ikke telt / ikke telt / ikke telt.
- [ ] **FR20a (3)** T7: grafen og tabellen viser målte lusetall, men ingen grenselinje, fordi grensen ikke kan bestemmes.
  - Kontroll: Test: `test_t7_ukjent_omrade`. I appen: nr. 112525, uke 16, 2026: 0,01 i uke 12, uten grenselinje.

- [ ] **Etikettene i grafen** dekker ikke hverandre, ved 100 % og 200 % tekst.

### Gråtoner og deuteranopi

Bildene er tatt i Chrome med Rendering → Emulate vision deficiencies (Achromatopsia og Deuteranopia) og beskåret til statusboksen, uke 42, 2026 (UX-DR33).

| Status | Anlegg | Gråtoner | Deuteranopi |
|---|---|---|---|
| Rød | Djupevik (10338) | ![Rød i gråtoner](docs/sjekkliste/statusboks-rod-gratoner.png) | ![Rød med deuteranopi](docs/sjekkliste/statusboks-rod-deuteranopi.png) |
| Gul | Tobbeholmane (10054) | ![Gul i gråtoner](docs/sjekkliste/statusboks-gul-gratoner.png) | ![Gul med deuteranopi](docs/sjekkliste/statusboks-gul-deuteranopi.png) |
| Grønn | Tuholmane Ø (10029) | ![Grønn i gråtoner](docs/sjekkliste/statusboks-gronn-gratoner.png) | ![Grønn med deuteranopi](docs/sjekkliste/statusboks-gronn-deuteranopi.png) |
| Grå | Trellevika (10090) | ![Grå i gråtoner](docs/sjekkliste/statusboks-gra-gratoner.png) | ![Grå med deuteranopi](docs/sjekkliste/statusboks-gra-deuteranopi.png) |

- [ ] **Gråtoner:** i alle fire boksene kan statusen leses ut av symbol og tekst (FR15 (4), NFR4). Gruppen vurderer.
- [ ] **Deuteranopi:** det samme med deuteranopi-simulering. Gruppen vurderer.

### Skjermbredde, zoom og tekst

Forsiden med treff og detaljsiden for de sju anleggene (UX-DR3, UX-DR33). 200 % tekst: Firefox med Vis → Zoom → Bare tekst, eller skriftstørrelse 32 i Chrome. Økt tekstavstand: linjehøyde 1,5, avsnitt 2 em, bokstavavstand 0,12 em og ordavstand 0,16 em (WCAG 1.4.12).

- [ ] **320 px:** ingen vannrett rulling, og ikke noe innhold går tapt.
- [ ] **600 px** og 599 px, på hver side av bruddpunktet: det samme, og toppfeltet bytter mellom mobil og desktop.
- [ ] **400 % zoom** (1280 × 720, som blir 320 × 180 CSS-px): det samme.
- [ ] **200 % tekst:** det samme, også i analyseukevelgeren.
- [ ] **Økt tekstavstand:** det samme.
- [ ] **Toppfeltet** bryter til to linjer ved behov.

### Tastatur og skjermleser

UX-DR32, på forsiden, i treflisten og på detaljsiden.

- [ ] **Tab og Shift+Tab** når alt, i leserekkefølgen: logoen, søkefeltet og «Søk» eller «Søk / bytt», «Bytt anlegg», radene i treflisten og analyseukevelgeren. Statusboksen, grafen og tabellen har ingen stopp.
- [ ] **Enter og mellomrom:** Enter i søkefeltet søker, Enter på en lenke eller en rad i treflisten åpner den, og Enter og mellomrom på knappene virker.
- [ ] **Piltastene** i den lukkede analyseukevelgeren bytter uke.
- [ ] **Fokus** er alltid synlig: 2 px aksent med 2 px avstand.
- [ ] **Ingen funksjon** finnes bare ved hover.
- [ ] **Trykkflater** er minst 44 × 44 px på mobil. På desktop er felt og knapper minst 44 px høye, og tekstlenker minst 24 × 24 px.
- [ ] **Språk:** siden har `lang="nb"`.
- [ ] **Skjermleser:** når detaljsiden åpnes, leses navnet på anlegget og så statusteksten. Når uka byttes, leses bare den nye statusoverskriften. Gruppen kontrollerer med en ekte skjermleser.

### Ytelse

- [ ] **Detaljsiden vises på under 2 sekunder** på en vanlig bærbar PC etter at appen har startet (NFR8).

### Publisert versjon

NFR12, mot https://g01-ervik-kristiansen.vercel.app.

- [ ] **Samme funksjoner:** sjekklisten er kjørt på Vercel i Chrome.
- [ ] **Samme data:** søk og prognose gir de samme svarene fra API-et lokalt og på Vercel, for anleggene i sjekklisten og alle 94 analyseukene for Tobbeholmane (10054).
- [ ] **Ingen hemmeligheter:** repoet har ingen nøkler eller `.env`-filer, og appen leser ingen miljøvariabler.
- [ ] **Testene består:** `uv run pytest` i `backend/` og `npm test` i `frontend/`.

## Data

Lusetallene kommer fra datasettet «Lakselus per fisk» i [BarentsWatch Fiskehelse](https://www.barentswatch.no/fiskehelse/). Det er anleggenes ukentlige rapportering av lakselus til Mattilsynet. Tallene ble lastet ned 27.10.2026 som Excel-uttrekk, ett per år (2025 og 2026). Uttrekkene har alle lokaliteter for laks, ørret og regnbueørret i akvakulturregisteret, unntatt dem på land. Arket «Om datasettet» i hver fil beskriver kolonnene.

Dataene er lisensiert under [Norsk lisens for offentlige data (NLOD)](https://data.norge.no/nlod), se også [vilkårene til BarentsWatch](https://www.barentswatch.no/en/articles/api-terms-and-conditions). Data levert av BarentsWatch. Opplysninger om lakselus er hentet fra Mattilsynet.

Appen bruker data fra 2025 uke 1 til og med 2026 uke 42. Uke 43 og 44 i 2026 var ikke ferdig rapportert da utdraget ble lastet ned, og leses ikke inn.

| Hva | Hvor |
| --- | --- |
| Kildedataene (Excel fra BarentsWatch) | `data/barentswatch/` |
| Den forhåndsbehandlede datafila som appen leser | `backend/src/marin/data/datasett.json` |
| Testdata | `backend/tests/data/` og i testene selv |

`datasett.json` lages av kildedataene og committes. Endres Excel-filene, lages den på nytt slik:

```sh
cd backend
uv run python -m marin.forbered
```

Skriptet stopper med en feilmelding hvis en fil har feil. Testene sjekker at sha256-hashene i `datasett.json` stemmer med Excel-filene, og at `datasett.json` er lik en ny kjøring av skriptet.

Backtesten etter SK2 leser `datasett.json`, regner treffandel og presisjon og skriver `backend/src/marin/data/backtest.json` og et sammendrag i terminalen:

```sh
cd backend
uv run python -m marin.backtest
```

`backtest.json` er committet, og tallene står under [Treffsikkerhet](#treffsikkerhet).

Datasettet er knyttet til dette utdraget. Byttes utdraget ut, må også `FORSTE_UKE` og `SISTE_UKE` i `backend/src/marin/kjerne/konstanter.py`, `FORSTE_KRYSSING` og `SISTE_VARSEL` i `backend/src/marin/kjerne/treffsikkerhet.py` og tallene som testene sjekker mot utdraget (antall anlegg og rader i `test_datasett_fil.py` og `test_nfr3.py`, og antall anlegg, lokalitetsnumre og søketreff i `test_api_*.py`), oppdateres.

## Treffsikkerhet

Backtesten etter SK2 ble kjørt én gang på hele datasettet 25.11.2026 (A5 i PRD-en). Parameterne ble fryst før kjøringen og er de samme som i kjernen: vindu 5 uker, minst 3 tellinger, horisont 6 uker og rød ved 0–3 uker. Tallene står i `backend/src/marin/data/backtest.json` og er rapportert slik skriptet ga dem, også når de er under tersklene (FR27a).

| | Antall | Holdt utenfor | Andel |
| --- | --- | --- | --- |
| Kryssinger | 778 | 44 før uke 9, 2025 | |
| Treff (rød status begynte 2–4 uker før kryssingen) | 127 | | Treffandel 16,3 % |
| Varsler («✕ Varsel …») | 5161 | 281 etter uke 38, 2026 | |
| Varsler fulgt av brudd innen 4 uker | 687 | | Presisjon 13,3 % |

- **M1 holder ikke.** Treffandelen er 16,3 %, under kravet på minst 25 %, så SK2 og M1 er ikke oppfylt. Det endrer ingen tekster i appen.
- **M1-C slår inn.** Presisjonen er 13,3 %, under 20 %. Etter reaksjonen på M1-C, som ble bestemt før kjøringen, presenteres Marin som en tidlig indikator: rød status betyr at brukeren bør følge ekstra med, ikke at grensen helt sikkert brytes. Kravteksten for usikkerhetsteksten (FR19 i PRD-en, `EXPERIENCE.md` og Story 2.6) og beskrivelsen av Marin i PRD-en er endret med tekstene som ble låst før kjøringen. Appen viser teksten fra Story 2.6.

Testene sjekker at `backtest.json` er lik en ny kjøring av skriptet, og at parameterne i fila er kjernens. Endres kjernen eller datasettet, feiler testen til backtesten er kjørt på nytt. Da må de nye tallene rapporteres for hånd her og i PRD kap. 11.

## Medlemmer

- Fredrik Ervik
- Ella Vågø Kristiansen
