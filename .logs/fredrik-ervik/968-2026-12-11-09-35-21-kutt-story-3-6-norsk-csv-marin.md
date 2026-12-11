# Kutt av Story 3.6 Norsk CSV (Marin)

## 2026-12-11 kl. 09:35 — Fredrik Ervik

### Oppgave
Fredrik bestemte at Story 3.6 (norsk CSV med semikolon og desimalkomma, FR21b) skal kuttes, så det blir tid til refleksjonsrapporten før fristen 15.12. Han skrev først «Kutt story 2.6», men rettet det til 3.6. Story 2.6 er ferdig og ble ikke rørt. Etterpå ba han om push og PR.

### Plan
- Merk 3.6 som kuttet og Epic 3 som ferdig i `sprint-status.yaml`, uten å endre planleggingsdokumentene.
- Gi grenen `story/3-6-norsk-csv-fr21b` et nytt navn, siden den bare har statusen etter 3.5 og ikke skal brukes til 3.6.

### Resultat
- **`sprint-status.yaml`:**
  - `epic-3` er `done`, med en kommentar om at 3.1–3.5 er ferdige og 3.6 er kuttet.
  - `3-6-norsk-csv-fr21b` står fortsatt som `backlog`, fordi filen ikke har noen status for kuttede stories. En kommentar over linja sier at den er kuttet 2026-12-11 av Fredrik.
  - Commit: `4340245`.
- **Grenen** heter nå `epic-3-avslutning`. Den ble laget fra `main` etter flettingen av PR #26, er ikke pushet og har disse commitene:
  - `1e696d1`: 3.5 satt til `done`
  - `48eb93b`: README krysset av for Vercel
  - `c2ba8ec`: loggen for 3.5
  - `4340245`: kuttet
- **Ikke endret:**
  - Planleggingsdokumentene (PRD med FR21b, `epics.md` og `epic-3-context.md`) nevner fortsatt 3.6.
  - Kodekommentarene i `csv.py`, `opplasting.py` og `tekster.ts` sier at norsk CSV ikke er bygd, og det stemmer fortsatt.
  - Semikolonfiler gir meldingen for ukjent format, som nevner CSV med komma og Excel.
- **Minnet om fristen** er oppdatert: 3.6 er kuttet, og resten av tiden går til refleksjonsrapporten.
- **`issues.md`:** punktet om å avgjøre 3.6 er lukket.
- **PR:** Fredrik ba om push og PR. Grenen `epic-3-avslutning` er pushet, og PR #27 til `main` er laget. Vercel bygget forhåndsvisningen uten feil, og PR-en kan flettes.

### Åpne punkter
- Fredrik: avgjør om PRD-en og `epics.md` skal si at FR21b og Story 3.6 er kuttet. Det kan også være verdt å nevne i refleksjonsrapporten.
