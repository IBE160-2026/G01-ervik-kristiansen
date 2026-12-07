---
title: 'Story 2.11: Sjekkliste og tilgjengelighetskontroll'
type: 'chore'
created: '2026-12-04'
status: 'done'
baseline_commit: '7cb27a1'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/planning-artifacts/prds/prd-Marin-2026-11-02/prd.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Sensor kan ikke se at kravene som ikke testes automatisk, er oppfylt. README har bare radene for husket anlegg fra 2.10. Appen er ikke kontrollert samlet for gråtoner, reflow, tastatur, ytelse og den publiserte versjonen (NFR4, NFR8, NFR10, NFR12, UX-DR3, UX-DR32, UX-DR33).

**Approach:** Delen «Sjekkliste» i README får en ordrett kopi av de testbare konsekvensene i PRD 5.2, 5.3 og 5.5, tilleggskontrollene og samspillsradene. Så gås den gjennom lokalt og på Vercel. Hver rad krysses av med dato, og avvik rettes eller føres i `issues.md`.

## Boundaries & Constraints

**Always:**
- **Ordrett kopi (NFR10):** hver nummerert konsekvens i 5.2 (FR6a, FR6b), 5.3 (FR7–FR9) og 5.5 (FR15–FR20a) har sin egen rad med teksten fra `prd.md` uendret. Hvordan raden er kontrollert, står på en egen linje under.
- **Tillegg:**
  - de fire statusboksene i gråtoner og med deuteranopi (UX-DR33, NFR4);
  - 320px, 600px, 400 % zoom, 200 % tekst og økt tekstavstand (WCAG 1.4.12), uten vannrett rulling og uten tapt innhold (UX-DR3);
  - bare tastatur: Tab, Shift+Tab, Enter, mellomrom og piltaster, Tab-rekkefølge lik leserekkefølgen, synlig fokus, ingenting bare ved hover, og trykkflater på minst 44 × 44px på mobil (UX-DR32);
  - detaljsiden vises på under 2 sekunder, og målingen står i README (NFR8);
  - Vercel har samme funksjoner og data som lokal kjøring, uten hemmeligheter, og `uv run python -m pytest` og `npm test` består (NFR12).
- **Samspill:** radene fra 2.4 (forside og toppfelt), 2.9 (analyseukevelgeren) og 2.10 (husket anlegg) står i sjekklisten, slik `deferred-work.md` sier.
- **Avkrysning:** `- [x] ÅÅÅÅ-MM-DD`, med hvor raden er kontrollert (lokalt, Vercel) og hvordan.
- **Avvik** rettes, eller føres i `issues.md` med henvisning til raden.
- Kontrollene mot Vercel bare leser.

**Beslutninger (Fredrik 2026-12-04):**
- **Avkrysning:** Claude kontrollerer med nettleserskript lokalt og på Vercel og krysser av med dato. Rader som krever skjønn, står åpne til gruppen: ekte skjermleser, ekte Safari og om gråtonebildene kan leses.
- **T-data:** en rad med T5–T11 krysses av med henvisning til testen som dekker verdien. Der det går, kontrolleres den også i appen med et ekte anlegg som viser det samme. FR6b (3) står åpen til Epic 3.
- **Skjermbilder:** de åtte bildene (fire statusbokser i gråtoner og med deuteranopi) legges i `docs/sjekkliste/`, med lenke fra README.
- **Kjente avvik:** etikettene i grafen ved 200 % tekst (2.8) og minstebredden på merkene i fargeforklaringen (2.4) rettes i 2.11 hvis rettingen er liten og bare i frontend. Ellers blir de stående i `issues.md`.

**Never:**
- Ikke endre teksten i PRD-konsekvensene for at de skal passe.
- Ingen endring i backend, API-et, `openapi.json`, `schema.ts` eller planleggingsdokumentene.
- Ingen nye pakker i repoet. Playwright brukes bare i scratchpad.
- Ingen opplasting (Epic 3).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Kan sjekkes i appen | rad uten testdata, som FR7 (1) | krysset av med dato, sted og nettlesere | N/A |
| Avvik | raden holder ikke lokalt eller på Vercel | avviket er rettet og raden krysset av, eller raden står åpen med henvisning til `issues.md` | ingen rad krysses av uten kontroll |
| Ulikt lokalt og på Vercel | et svar fra API-et er ulikt | NFR12-raden står åpen, og avviket føres | N/A |

</frozen-after-approval>

## Code Map

- `README.md` -- delen «Sjekkliste» etter «Kjøring», med radene for husket anlegg fra 2.10 (`24f1c56`). Den utvides. Delen «Frontend» beskriver testene.
- `_bmad-output/planning-artifacts/prds/prd-Marin-2026-11-02/prd.md:138-196` -- konsekvensene som kopieres. Endres ikke.
- `_bmad-output/implementation-artifacts/deferred-work.md` -- samspillsradene fra 2.4 (V3), 2.9 (B7/V1b) og 2.10 (B6).
- `.logs/fredrik-ervik/issues.md` -- punktene for 2.11: samspillsrader og etikettene ved 200 % tekst. Avvik føres her.
- `backend/tests/test_api_prognose.py`, `test_detalj.py`, `test_status.py`, `test_tekster.py`, `backend/tests/data/api_t5_t12.json` -- testene for konsekvensene med T5–T12.
- `frontend/tests/` -- tekster, tabell, graf, ukevelger og husket anlegg.
- `frontend/src/app/globals.css:184` -- `:focus-visible` med 2px aksent og 2px avstand.
- `frontend/src/components/TrendGraf.tsx:199-240` -- grense- og kryssingsetikettene.
- `frontend/src/components/Statusmerke.tsx` -- merket i fargeforklaringen og tabellen, uten minstebredde.
- Scratchpad: `nettleser27/sjekk.mjs` (2.7), `ukesjekk.mjs` (2.9), `grafsjekk.mjs` (2.8), `huskesjekk.mjs` (2.10) og `pw/husk-pw.mjs` (Firefox og WebKit). Gjenbrukes. CDP `Emulation.setEmulatedVisionDeficiency` med `achromatopsia` og `deuteranopia` gir gråtoner og deuteranopi.

## Tasks & Acceptance

**Execution:**
- [x] `README.md` -- sjekklisten: konsekvensene ordrett, tilleggskontrollene og samspillsradene, hver med hvordan den kontrolleres -- NFR10, UX-DR33.
- [x] Gjennomgang lokalt (én prosess) i Chrome og Firefox, og på Vercel i Chrome -- krysses av med dato -- epicens AC 2. WebKit utelates (Fredrik 2026-12-04).
- [x] `docs/sjekkliste/` -- skjermbildene av de fire statusboksene i gråtoner og med deuteranopi, med lenke fra README -- NFR4.
- [x] `frontend/src/components/TrendGraf.tsx`, `Statusmerke.tsx` -- de kjente avvikene rettes hvis rettingen er liten, med test -- issues.md (2.4, 2.8).
- [x] `README.md` -- måling av tiden til detaljsiden vises: median av fem målinger lokalt, med maskin og nettleser -- NFR8.
- [x] Lokalt mot Vercel: søk og prognose for anlegg i hver status gir like svar. Ingen hemmeligheter i repoet eller i Vercel-prosjektet -- NFR12.
- [x] `.logs/fredrik-ervik/issues.md` -- avvik føres, og punktene som 2.11 løser, lukkes.

**Acceptance Criteria:**
- Gitt README, når sjekklisten sammenlignes med `prd.md`, så står hver konsekvens i 5.2, 5.3 og 5.5 ordrett der.
- Gitt sjekklisten etter gjennomgangen, så er hver rad krysset av med dato eller har et avvik ført i `issues.md`.
- Gitt gråtonebildene, så kan statusen leses ut av symbol og tekst i alle fire boksene.
- Gitt 320px, 400 % zoom eller økt tekstavstand, så har forsiden og detaljsiden ingen vannrett rulling og ikke noe tapt innhold.
- Gitt bare tastatur, så kan alt på forsiden og detaljsiden nås og brukes, i leserekkefølge og med synlig fokus.

## Implementation Notes

- Fredrik 2026-12-04: WebKit utelates. Playwright-utpakkingen hang med Node v26.7.0; Firefox ble pakket ut fra den offisielle zip-fila og kjøres med `PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1` (uten `winldd`).
- Grafetikettene (2.8) rettes ikke: overlappet skjer også ved 100 % (11971 uke 10, laveste grense bare i siste uke og lav markør), og en robust retting krever måling i nettleseren eller ny utforming. Står i `issues.md`.
- Fargeforklaringen: rutenett med `subgrid` på desktop, så merkene er like brede og linjene begynner likt.
- Gjennomgangen 2026-12-07: `pw/sjekkliste.mjs` i scratchpad (Playwright, Chrome 158 og Firefox 148) dekker radene som kan sjekkes i appen, og de gamle sjekkene fra 2.7–2.10 er kjørt på nytt. 200 % tekst er simulert ved å doble `--text-*`, som i 2.7.
- Firefox logger «Loading failed for the <script>» når skriptet navigerer bort mens Next.js forhåndslaster forsiden. Sidene gir ingen advarsler når de får laste ferdig, så det er ikke en feil i appen.
- Fredrik 2026-12-07: produksjonen manglet 2.10, fordi flettingen av PR #20 (`0ff89b1`) aldri ble bygget. Forhåndsvisningen av `d3ae778`, med samme tre som `0ff89b1`, ble løftet til produksjon med `vercel promote` før kontrollen på Vercel.
- Vercel-prosjektet har ingen miljøvariabler (`vercel env ls` med prosjekt- og team-id, 2026-12-07). Koden leser bare `NODE_ENV`.

## Spec Change Log

## Review Triage Log

Blind Hunter (B), Edge Case Hunter (E) og Verification Gap (V), 2026-12-07. 44 funn, 35 rader etter sammenslåing av like funn. Hovedøkten kontrollerte påstandene mot koden, DESIGN.md, Vercel-prosjektet og i Chrome og Firefox, og rettet.

| # | Funn | Dom | Begrunnelse | Rute |
|---|------|-----|-------------|------|
| V1, E2 | Avstanden mellom merket og linja står nå på `ul`, men testen sjekker den ikke | low | Riktig: `desktop:gap-x-control-x` kan fjernes uten at testen feiler. | patch: testen krever klassen |
| V2 | Like brede merker og lik linjestart er ikke låst av test eller rad i sjekklisten | low | Riktig: oppsettet kan bare ses i nettleser, og ingen rad dekket det. | patch: raden «Fargeforklaringen» og sjekk i skriptet ved 600 og 1280 px, med og uten 200 % tekst |
| B6 | `max-content` gir fast bredde, ikke minstebredde, og hindrer at teksten i merkene bryter linje | low | Riktig: DESIGN.md sier at statusmerker bruker minstebredde og kan bryte linje. Ingen overflyt ble funnet med de korte merkene. | patch: kolonnen er `auto`, og kommentarene er rettet |
| V3, B1a, E6 | «Samme funksjoner» er krysset av, men produksjonen kjørte 2.10, og 2.11 kontrolleres ikke etter fletting | low | Riktig at endringene i 2.11 bare er kontrollert lokalt. Raden sa det, men ikke at Vercel skal kontrolleres igjen. | patch: raden sier at skriptet kjøres igjen etter fletting, og punkt i issues.md |
| B1b | Hvorfor flettingen av PR #20 ikke ble bygget, er ikke fulgt opp | medium | Riktig: `0ff89b1` har ingen status eller deploy, og årsaken er ukjent. Det kan skje igjen. Fantes før 2.11. | defer |
| B1c | `vercel promote` bryter regelen «Kontrollene mot Vercel bare leser» | false | Løftingen var Fredriks beslutning, ikke en kontroll, og står i Implementation Notes. Kontrollene leste bare. | avvist |
| B2a, E13 | FR6b (3), FR15 (4), Gråtoner og Deuteranopi står åpne uten punkt i issues.md | low | Riktig: issues.md hadde bare skjermleseren og etikettene. | patch: punkter i issues.md |
| B2b, E12 | Ingen rad for Safari, selv om innledningen sier at gruppen kontrollerer Safari | low | Riktig: linja om Safari i den gamle innledningen ble fjernet uten en rad i stedet. | patch: åpen rad «Safari» |
| B2c | Spec-en er i review med alle oppgaver krysset av, selv om gråtonebildene ikke er vurdert | false | Beslutningen 2026-12-04 sier at rader som krever skjønn, står åpne til gruppen. Bildene er tatt og lenket, som oppgaven sier. | avvist |
| B2d, E11 | sprint-status sier `in-progress` med `last_updated` 12-04 | false | Steg 5 setter `review` og `last_updated`. | avvist |
| B2e, E15 | Punktene for 2.11 i issues.md er ikke lukket | low | Riktig da reviewen ble kjørt. issues.md oppdateres med loggen. | patch: punktene lukkes i loggcommiten |
| B3a | Raden «Full lagring» fra 2.10 mangler | low | Riktig: `deferred-work.md` nevner sperret og full lagring. `husk-pw.mjs` og `huskesjekk.mjs` sjekker begge. | patch: raden «Full lagring» |
| B3b | «Sperret lagring» beskriver en annen fremgangsmåte enn skriptet brukte | low | Riktig: skriptet lar `localStorage` kaste. | patch: underpunkt om hvordan |
| B4a | «200 % tekst» er krysset av, selv om etikettene i grafen kan ligge over hverandre | low | Riktig at raden ikke nevnte unntaket. Anleggene med overlapp er ikke blant sidene i delen. | patch: underpunkt om unntaket |
| B4b | 200 % tekst er simulert ved å doble `--text-*` | false | Innledningen til delen sier det. All tekst bruker tokenene (`egne-verdier.test.ts`), også velgeren (`text-field`). | avvist |
| B5a | Appkontrollen for FR8 (1) viser ikke konsekvensen | false | Tobbeholmane uke 40 viser at tellingene i uke 41 og 42 ikke er med i graf og tabell. Det er den delen av FR8 appen kan vise. | avvist |
| B5b | Appkontrollen for FR8 (2) viser bare at «Brudd nå» finnes | low | Riktig: Seiskjæra viser ikke at de samme dataene gir «Brudd nå» med en senere uke. | patch: kontrollinja sier at det bare dekkes av testen |
| B7 | NFR8-målingen tar ikke med grafen og måler innsetting, ikke tegning | low | Riktig: sluttbetingelsen var statusteksten og tabellen. | patch: grafen og to bilderammer er med, målt på nytt |
| B8, E14 | «Ingen hemmeligheter» uten at Vercel-prosjektet er sjekket, og hemmeligheten for forhåndsvisningene er ikke nevnt | low | Riktig da. `vercel env ls` viser nå ingen miljøvariabler. | patch: raden nevner begge |
| B9, E8 | Bildene viser fire av de sju statusene, og bare på desktop | low | Riktig, men den låste delen og beslutningen 2026-12-04 sier fire bokser og åtte bilder. | avvist: utenfor intensjonen |
| B10a | Testnavn uten filsti, og noen finnes i to filer | low | Riktig: tre navn finnes i både `test_api_prognose.py` og `test_detalj.py`. | patch: innledningen sier hvor testene står |
| B10b | Nettleserskriptene ligger utenfor repoet, og kjøringen er ikke registrert i repoet | low | Riktig, og det samme er utsatt for 2.9 og 2.10. Resultatene står i sesjonsloggen. | defer |
| B11a | Oppgaven for `TrendGraf.tsx` og `Statusmerke.tsx` er krysset av, men ingen av filene er endret | – | Rettingen er å endre spec-en. Beslutningen og Implementation Notes forklarer hvorfor. | avvist (spec) |
| B11b | `uv run pytest` i README, `uv run python -m pytest` i spec-en | false | Begge virker, fordi pytest er en utviklingsavhengighet i backend. | avvist |
| B11c | Kontrollen av ordrett kopi har ikke noe resultat | – | Rettingen er å endre spec-en. Resultatet, 44 av 44, står i sesjonsloggen. | avvist (spec) |
| B12a | Avsnittet «Tøm den før du begynner» står etter FR6b-radene | low | Riktig: avsnittet er innledningen til samspillsradene. | patch: linja «Samspill med husket anlegg:» |
| B12b | «Etikettene i grafen» står uten innledning og ser ut som en PRD-rad | low | Riktig. | patch: linja «Samspill med grafen:» |
| B12c | Firefox er Playwrights utgave | low | Riktig. | patch: innledningen sier det |
| E1 | Nettlesere uten `subgrid` (Chrome 111–116) viser merket over linja | low | Riktig, men alt innholdet vises, som på mobil, og de versjonene er sjeldne i 2026. Rettingen krever en egen `@supports`-gren. | avvist |
| E3 | En lang søketekst uten mellomrom gir vannrett rulling ved 320 px | medium | Riktig: 60 tegn gir 156 px overflyt i Chrome og Firefox. Fantes fra 2.4, men vises av reflowkravet i 2.11. | patch: `wrap-anywhere` på meldingen, og siden er med i sjekken |
| E4 | Reflow og tastatur sjekker ikke feil- og tomtilstander | low | Riktig for ingen treff og 404-siden. Lastetilstanden og feilmeldingen er korte tilstander og er ikke med. | patch: ingen treff, lang søketekst og 404-siden er med i reflowsjekken |
| E5 | «Ny lasting» er krysset av, selv om en ekte F5 i Firefox ikke er prøvd | false | Raden sier selv hva som er kontrollert i Firefox, slik innledningen tillater («hvis raden ikke sier noe annet»), og siden sendte videre. | avvist |
| E7 | Alterosen har siste telling i uke 39, ikke i analyseuka | low | Riktig, men kontrollinjene sier hvilke uker appen viser, og hullene vises på samme måte. Et nytt eksempel krever et nytt søk i dataene. | avvist |
| E9 | FR6b (5) sjekker ikke IndexedDB og Cache Storage | false | Appen bruker verken `indexedDB`, `caches` eller en service worker (søk i `frontend/src`). | avvist |
| E10 | Piltastene på Mac kan åpne lista i stedet for å bytte uke | low | Riktig at raden bare er kontrollert i Windows. | patch: underpunkt |

## Design Notes

En rad med konsekvensen ordrett og kontrollen på egen linje:

```markdown
- [x] 2026-12-04 **FR7 (1)** Uten eget valg er analyseuka 2026 uke 42.
  - Kontroll: Velgeren på detaljsiden. Test: `frontend/tests/detaljside.test.tsx`.
```

## Verification

**Commands:**
- `cd backend && uv run python -m pytest` -- expected: alle består
- `cd frontend && npm test && npx tsc --noEmit && npm run build` -- expected: ingen feil

**Manual checks (if no CLI):**
- Et skript i scratchpad henter hver konsekvens fra `prd.md` og finner den ordrett i README.
- Nettlesersjekkene i scratchpad mot bygget og mot Vercel gir ingen feil.
