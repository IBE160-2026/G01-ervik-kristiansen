# Story 2.6 forklarende tekster marin

## 2026-11-30 kl. 14:21 — Fredrik Ervik

### Oppgave
Fredrik ba meg pushe loggcommiten for Story 2.5, flette PR #14 og fortsette på neste steg. Neste steg var Story 2.6: forklaringen, tekstoppsummeringen og usikkerhetsteksten fra kjernen, med `bmad-build`.

### Plan
- **Gren:** `story/2-6-forklarende-tekster-fra-kjernen`, laget fra `main` etter flettingen av PR #14.
- **Fredriks valg:**
  - «Ingen ny telling» uten telling i de 5 ukene: «Ingen av de 5 ukene før analyseuka har telling, så grafen viser bare grensen.»
  - «For lite data» uten telling: «Ingen av de siste 5 ukene har telling. …»
  - Tekstoppsummeringen skriver «ingen av ukene er telt» i stedet for «ikke telt» fem ganger.
  - Uten gyldig `backtest.json` vises bare grunnteksten.
  - Specen holdes samlet. Svaret ved sjekkpunkt 1 var «Godkjenn og fortsett».
- **Spec:** [spec-2-6-forklarende-tekster-fra-kjernen.md](../../_bmad-output/implementation-artifacts/spec-2-6-forklarende-tekster-fra-kjernen.md). Den ble committet som `ready-for-dev` (`085f945`), og den commiten er baseline.
- **Arbeidsform:** én subagent implementerte, og tre andre gjorde review (Blind Hunter, Edge Case Hunter og Verification Gap). Verification Gap stoppet på bruksgrensen og ble gjenopptatt der den slapp.

### Resultat
- **Backend:**
  - `kjerne/tekster.py` lager de tre tekstene.
  - `kilder/backtestfil.py` leser `backtest.json` én gang ved oppstart. Er fila ugyldig eller borte, skrives én advarsel på stderr, og usikkerhetsteksten har ingen tall.
  - `Backtestresultat.fra_json` og `hele_prosent` er nye i `kjerne/treffsikkerhet.py`.
  - `vurder`, `Vurdering`, trendregningen, `datasett.json`, `backtest.json`, `openapi.json` og `schema.ts` er uendret. `status.py`, `detalj.py` og `formatering.py` har bare endret docstring.
- **Dokumenter:** FR19-eksempelet i PRD-en har samme ordlyd som storyen. EXPERIENCE.md har de besluttede tekstene, og et umulig eksempel på «for lite data» og grenseregelen er rettet. README nevner `backtest.json`, og testtiden er ett til to minutter.
- **Review:** 32 funn, ført i Review Triage Log i specen.
  - **Rettet (7):** to hull i testene (området som sendes til forklaringen, og antallet i vinduet når t = a − 1), to svake tester, README, grenseregelen i EXPERIENCE.md og docstringen i `formatering.py`. Koden var riktig i de to hullene, men testene låste det ikke.
  - **Utsatt til Fredrik (7, samlet i 3 spørsmål, `deferred-work.md`):** se åpne punkter. Tallene er talt på nytt av meg over alle 94 analyseukene.
  - **Avvist (18):** 5 stemmer ikke, og 13 er små. Begrunnet i loggen.
- **Verifisert av meg etter rettelsene:**
  - `uv run pytest`: 1 000 bestått på 142 s (815 før storyen). `npm test`: 138 bestått. `npm run build` lykkes.
  - `marin.api.openapi` og `npm run typer` på nytt gir like filer.
  - Fem mutanter i en kopi av backend ble alle fanget, også de to som overlevde i review.
  - Uvicorn i en kopi uten `backtest.json`: appen starter, gir bare grunnteksten og skriver én advarsel.
  - Uvicorn med fila, før review: 10560 og 12022 i 2026 uke 42 ga tekstene i malene, 16 % og 13 %.
- **Testtid:** kjøringene tok 127 s og 142 s. Den var 73 s etter Story 2.5. 815 tester ble til 1 000, men jeg har ikke målt hva den nye tiden skyldes.
- **Commit og status:** `4e69982`, pushet da PR-en ble laget. Specen står som `done`, og Story 2.6 står som `review` i sprint-status.
- **Løst i `issues.md`:** forklaringen som egen funksjon og teksten uten telling, antallet i vinduet, FR19-eksempelet i PRD-en, reserveteksten uten `backtest.json` og tekstene ved «Ingen ny telling».
- **PR:** Fredrik ba meg pushe grenen og lage PR-en: [PR #15](https://github.com/IBE160-2026/G01-ervik-kristiansen/pull/15).
  - Sjekken «Vercel» består.
  - På forhåndsvisningen ga `vercel curl` de samme tekstene for 10560 og 12022 som lokalt, med 16 % og 13 % i usikkerhetsteksten. `backtest.json` er altså med i bygget.
  - 2025 uke 53 gir 422, et ukjent nummer gir 404, og forsiden svarer 200.
- **Fletting:** Fredrik ba meg flette PR #15 med merge-commit (`2fdf7da`).
  - Vercel-bygget av `main` lyktes. I produksjon på https://g01-ervik-kristiansen.vercel.app har 10560 og 12022 de samme tekstene, med 16 % og 13 %. 2025 uke 53 gir 422, et ukjent nummer gir 404, og forsiden svarer 200.
  - Grenen `story/2-7-detaljside-med-statusboks-og-ukestabell` er laget fra `main`, og Story 2.6 er satt til `done` der (`d65bd13`).
- **Fredriks beslutninger etter flettingen (2026-11-30).** Ingen av dem er bygget ennå.
  - **Fallende eller flat trend ved varsel og følg med:** to egne setninger. «Retning» er «har falt» eller «har ligget stabilt».
    - Uendret grense: «Lusetallene har falt de siste ukene, men trenden ligger fortsatt på eller over grensen på 0,5 i uke 36.»
    - Grensen settes ned: «Lusetallene har falt de siste ukene, men grensen settes ned til 0,2 i uke 16. Fortsetter trenden, passerer anlegget grensen da.» Ved følg med: «… kan anlegget passere grensen da.»
  - **Brudd nå:** tekstoppsummeringen får grensesetningen bare når grensen endres i grafens uker, for eksempel «Grensen er 0,5 til og med uke 15 og 0,2 fra uke 16.» før «Ingen trendlinje.» Fredrik skrev «Bare nå den endres», som jeg leser som alternativ A.
  - **Trendlinje på eller over grensen før a + 1:** kryssingsmarkøren (Story 2.8) står på trendlinja i samme uke som statusen og etiketten. Berørte grønne svar får siste setning «Trenden er under grensen fra uke 43 til uke 48.» Teksten ved kryssing er uendret.
  - **Fanetitler (Story 2.7):** «Marin» på forsiden, «Kårvik – Marin» på detaljsiden, «Anlegg – Marin» mens den laster, og «Fant ikke siden – Marin» på 404.
- **Presisering av tallene:** 100 er 99 fallende og 1 flat, alle varsel med estimert uke a + 1. 233 er 220 fallende og 13 flate, og i alle settes grensen ned. For trendlinja over grensen talte jeg i reviewen bare analyseuka (91 grønne, 0 i 2026 uke 42). Regnes ukene før med, er det 1 762 grønne (13 i 2026 uke 42) og 1 051 med kryssing (11 i 2026 uke 42). Formuleringen i PR #15 og `deferred-work.md` om at ingen av de telte tilfellene er i 2026 uke 42, gjelder bare analyseuka.

### Åpne punkter
- Bygg de besluttede tekstene (fallende eller flat trend, brudd nå, grønn med linja over grensen) i `tekster.py`, og rett malene i FR15a, epics og EXPERIENCE.md.
- Story 2.7: egne fanetitler, også for 404-siden.
- Story 2.8: tegn kryssingsmarkøren på trendlinja i samme uke som statusen.
