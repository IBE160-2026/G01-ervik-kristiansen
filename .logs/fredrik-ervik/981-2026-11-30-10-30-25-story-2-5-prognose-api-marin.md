# Story 2.5 prognose API marin

## 2026-11-30 kl. 10:30 — Fredrik Ervik

### Oppgave
Fredrik ba meg fortsette der vi slapp 29.11. Da var det avtalt å ta Story 2.5 (prognose for et anlegg i API-et) med `bmad-build`, og å bruke `til_anlegginfo` i rutene.

### Plan
- **Gren:** `story/2-5-prognose-for-et-anlegg-i-api-et`, laget fra `main` etter flettingen av PR #13.
- **Fredriks valg:**
  - Ved «Ingen ny telling» starter grafen i a − 5, som tabellen. Kildene var uenige om dette.
  - Specen holdes samlet.
  - Svaret ved sjekkpunkt 1 var «Godkjenn og fortsett».
- **Spec:** [spec-2-5-prognose-for-et-anlegg-i-api-et.md](../../_bmad-output/implementation-artifacts/spec-2-5-prognose-for-et-anlegg-i-api-et.md). Den ble committet som `ready-for-dev` (`3960dc0`), og den commiten er baseline.
- **Arbeidsform:** én subagent implementerte, og tre andre gjorde review (Blind Hunter, Edge Case Hunter og Verification Gap). To av dem stoppet opp i 10 minutter og ble gjenopptatt der de slapp.

### Resultat
- **Backend:**
  - `kjerne/detalj.py` lager ukestabellen og grafen fra serien og `Vurdering`. Tellingene hentes ett sted, og det kutter etter analyseuka (FR8).
  - `api/detaljsvar.py` har `bygg_detaljsvar` og `til_anlegginfo`, som er flyttet fra `app.py`.
  - `GET /api/anlegg/{nr}` og `/api/anlegg/{nr}/prognose` svarer 200. Ukjent anlegg gir 404 med «Fant ikke anlegget.», også når uka er ugyldig. En uke utenfor lista gir 422.
  - `openapi.json` og `schema.ts` er generert på nytt. `vurder`, `Vurdering`, trendregningen og `datasett.json` er uendret.
- **Review:** 29 funn, ført i Review Triage Log i specen.
  - **Rettet (12):**
    - Rutetestene hadde ikke et anlegg i nord der vårgrensen er ulik. Anlegg 15, «T6 i nord», er lagt til i `api_t5_t12.json`.
    - Testene fanget heller ikke feil område til grafen, tapt merke når siste telling er 0, og feil vindu når t = a − 1.
    - Docstringene for `Graf`, `Kryssing`, `Grafpunkt` og modulen `modeller.py` er rettet.
    - README nevner nå tallene i `test_api_*.py`.
    - Etiketten med år testes gjennom ruten (T12 med 2025 uke 52).
  - **Utsatt til Story 2.8 (2, `deferred-work.md`):** kryssingsmarkøren når trendlinja alt er over grensen, og fargen på symbolet i etiketten.
  - **Avvist (15):** begrunnet i loggen.
- **Feil hos meg:** rettelseslista til agenten sa at T5 med analyseuke 35 gir følg med. Den gir varsel. Agenten la til et eget tilfelle for følg med.
- **Verifisert av meg etter rettelsene:**
  - `uv run pytest`: 815 bestått på 73 s (626 før storyen).
  - `npm test`: 138 bestått. `npm run build` lykkes.
  - `marin.api.openapi` og `npm run typer` på nytt gir like filer.
  - Fem av reviewernes mutanter og to egne ble prøvd i en kopi av backend. Testene fanget alle.
  - Før review, mot uvicorn: 10560 gir 200 på 18 ms med kommunen «Tromsø». 2025 uke 53 gir 422, og ukjent nr gir 404. Dette er ikke kjørt på nytt, og rettelsene endret bare docstringer, tester og README.
- **Testtid:** den var 130–134 s da alt ble kjørt første gang, 73 s nå og 54 s i morges. De nye testene tok ca. 6 s da de kom. Resten av forskjellen er ikke forklart.
- **Commit og status:** `3e8d6eb`, pushet da PR-en ble laget. Specen står som `done`, og Story 2.5 står som `review` i sprint-status.
- **Løst i `issues.md`:** docstringen i `trend.py`, 404 i `openapi.json`, avrunding av trenden i `Grafpunkt`, beskrivelsen i `format.json` og `til_anlegginfo` i rutene.
- **PR:** Fredrik ba meg pushe grenen og lage PR-en: [PR #14](https://github.com/IBE160-2026/G01-ervik-kristiansen/pull/14).
  - Sjekken «Vercel» består.
  - På forhåndsvisningen ga `vercel curl` disse svarene:
    - 10560 gir 200 med kommunen «Tromsø», og prognosen for 2026 uke 42 gir 5 rader og 11 punkter.
    - 12022 gir «✕ Varsel: grensen nås om 1 uke» og etiketten «✕ Varsel uke 43».
    - 2025 uke 53 gir 422, og et ukjent nummer med uke 99 gir 404 med «Fant ikke anlegget.».
    - Søket på «langholm» gir de samme to treffene som før, og forsiden svarer 200.
  - Det første forsøket traff produksjon, fordi adressen ble tom. Det var bare lesing, og `main` svarte 501 som ventet.
- **Vercel-koblingen:** det første forsøket koblet også mappen til Vercel-prosjektet. CLI-en laget `.vercel/` og la `.vercel` til i `.gitignore`. Begge er fjernet, og ingenting av det ble committet.
- **Fletting:** Fredrik ba meg flette PR #14 med merge-commit (`0f4ee64`).
  - Vercel-bygget av `main` lyktes.
  - I produksjon på https://g01-ervik-kristiansen.vercel.app gir 10560 og 12022 200, 2025 uke 53 gir 422, og et ukjent nummer gir 404. Et par kall under utrullingen ga fortsatt 501.
  - Grenen `story/2-6-forklarende-tekster-fra-kjernen` er laget fra `main`, og Story 2.5 er satt til `done` der.

### Åpne punkter
- Story 2.8: avgjør hvordan kryssingsmarkøren tegnes når trendlinja allerede er på eller over grensen i analyseuka eller før. Det gjelder 11 av 125 svar med kryssing i 2026 uke 42, for eksempel 12022 (`deferred-work.md`).
- Story 2.8: avgjør hvordan symbolet i `kryssing.tekst` får statusfarge (`deferred-work.md`).
- Story 2.6: tilpass «Grafen og tabellen viser målte tall og grensen.» og tekstoppsummeringen ved «Ingen ny telling». I 2026 uke 42 har 273 av 1 092 anlegg ingen målte punkter i grafen.
