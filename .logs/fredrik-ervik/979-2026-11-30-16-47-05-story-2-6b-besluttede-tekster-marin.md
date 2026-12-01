# Story 2.6b besluttede tekster marin

## 2026-11-30 kl. 16:47 — Fredrik Ervik

### Oppgave
Fredrik ba om spørsmålene som gjensto etter Story 2.6, svarte på dem, og ba meg starte 2.6b: bygge de besluttede tekstene i `kjerne/tekster.py` med `bmad-build`.

### Plan
- **Beslutningene** står i [loggen for 2.6](980-2026-11-30-14-21-39-story-2-6-forklarende-tekster-marin.md), og fire nye etter reviewen i specen.
- **Gren:** `story/2-6b-besluttede-tekster`. Det er 2.7-grenen fra 2.6, som ikke var pushet, med nytt navn. Storyen går under nøkkelen for 2.6 i sprint-status, som alt er `done`, som for 2.2b.
- **Arbeidsform:** den direkte ruten i `bmad-build` (ingen åpne valg, én kodefil). Jeg implementerte selv, og Fredrik godkjente én review-subagent (Blind Hunter).
- **Spec:** [spec-2-6b-besluttede-tekster.md](../../_bmad-output/implementation-artifacts/spec-2-6b-besluttede-tekster.md).

### Resultat
- **Tekstene:**
  - Forklaringen ved fallende eller flat trend sier «… men trenden ligger fortsatt på eller over grensen på 0,5 i uke 36.» (100 svar) eller «… men grensen settes ned til 0,2 i uke 16. Fortsetter trenden, passerer anlegget grensen da.» (233 svar, 136 varsel og 97 følg med).
  - Oppsummeringen ved brudd nå har grensen per uke når den endres i grafen (292 svar). Er grensen en annen i uka til siste telling, står «grensen på 0,2 i uke 16» (19 svar).
  - Grønn oppsummering slutter med «Trenden er under grensen fra uke 41 til uke 48.» når linja har vært på eller over grensen (1 762 svar, 13 i 2026 uke 42).
  - Stigende trend, statusen, grafen, kontrakten og frontend er uendret.
- **Dokumenter:** EXPERIENCE.md, PRD FR15a og epics har de samme malene. `epic-2-context.md` var utdatert etter 2.6 og er oppdatert.
- **Review:** 15 funn, ført i specen. Fire gjaldt besluttet ordlyd, og Fredrik avgjorde dem: tre er rettet, og «Trenden når grensen i uke …» er beholdt ved fallende trend. Resten er rettet (6) eller avvist (5).
- **Verifisert av meg etter rettelsene:**
  - `uv run pytest`: 1 028 bestått på 87 s (1 000 før). `npm test`: 138 bestått. `npm run build` lykkes.
  - `marin.api.openapi` og `npm run typer` på nytt gir likt innhold.
  - 18 mutanter i en kopi av backend ble alle fanget.
  - Etter den fulle kjøringen ble bare en kommentar i `tekster.py` og specen endret. De berørte testene (250) ble kjørt på nytt og besto.
- **Commit:** `7a162c4`, pushet da PR-en ble laget. Specen står som `done`.
- **Rettet i loggen for 2.6:** den sa at setningen om 2026 uke 42 også var upresis i `deferred-work.md`. Der gjelder den fallende trend og er riktig.
- **Løst i `issues.md`:** bygg de besluttede tekstene.
- **PR:** Fredrik ba meg pushe grenen og lage PR-en: [PR #16](https://github.com/IBE160-2026/G01-ervik-kristiansen/pull/16).
  - Sjekken «Vercel» består. `vercel inspect` hang første gang og virket på andre forsøk.
  - På forhåndsvisningen ga `vercel curl` de besluttede tekstene for 10181 (2025 uke 35), 10054 (2026 uke 15), 10110 (2026 uke 10), 10147 (2025 uke 10), 10213 (2026 uke 16) og 10050 (2026 uke 42). 12022 (2026 uke 42) er uendret, og forsiden svarer 200.
- **Slutt for dagen:** Fredrik ba meg pushe commit og logg. PR #16 er klar, men ikke flettet. Neste steg er Story 2.7.

### Åpne punkter
Ingen nye. Fanetitlene (2.7) og kryssingsmarkøren (2.8) står i `issues.md` fra 2.6.
