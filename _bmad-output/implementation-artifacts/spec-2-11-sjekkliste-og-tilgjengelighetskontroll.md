---
title: 'Story 2.11: Sjekkliste og tilgjengelighetskontroll'
type: 'chore'
created: '2026-12-04'
status: 'in-progress'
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
- [ ] `README.md` -- sjekklisten: konsekvensene ordrett, tilleggskontrollene og samspillsradene, hver med hvordan den kontrolleres -- NFR10, UX-DR33.
- [ ] Gjennomgang lokalt (én prosess) i Chrome og Firefox, og på Vercel i Chrome -- krysses av med dato -- epicens AC 2. WebKit utelates (Fredrik 2026-12-04).
- [ ] `docs/sjekkliste/` -- skjermbildene av de fire statusboksene i gråtoner og med deuteranopi, med lenke fra README -- NFR4.
- [ ] `frontend/src/components/TrendGraf.tsx`, `Statusmerke.tsx` -- de kjente avvikene rettes hvis rettingen er liten, med test -- issues.md (2.4, 2.8).
- [ ] `README.md` -- måling av tiden til detaljsiden vises: median av fem målinger lokalt, med maskin og nettleser -- NFR8.
- [ ] Lokalt mot Vercel: søk og prognose for anlegg i hver status gir like svar. Ingen hemmeligheter i repoet eller i Vercel-prosjektet -- NFR12.
- [ ] `.logs/fredrik-ervik/issues.md` -- avvik føres, og punktene som 2.11 løser, lukkes.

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

## Spec Change Log

## Review Triage Log

## Design Notes

En rad med konsekvensen ordrett og kontrollen på egen linje:

```markdown
- [x] 2026-12-04 **FR7 (1)** Uten eget valg er analyseuka 2026 uke 42.
  Lokalt og Vercel, Chrome, Firefox og WebKit. Test: `frontend/tests/analyseukevelger.test.tsx`.
```

## Verification

**Commands:**
- `cd backend && uv run python -m pytest` -- expected: alle består
- `cd frontend && npm test && npx tsc --noEmit && npm run build` -- expected: ingen feil

**Manual checks (if no CLI):**
- Et skript i scratchpad henter hver konsekvens fra `prd.md` og finner den ordrett i README.
- Nettlesersjekkene i scratchpad mot bygget og mot Vercel gir ingen feil.
