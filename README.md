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

Testene har ingen nettleser, så dette kontrolleres for hånd, lokalt som én prosess og på Vercel, i Chrome, Firefox og Safari. Story 2.11 legger inn resten av sjekklisten.

### Husket anlegg (FR6b)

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
