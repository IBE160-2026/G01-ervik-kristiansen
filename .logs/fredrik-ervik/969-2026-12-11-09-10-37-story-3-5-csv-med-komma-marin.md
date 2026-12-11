# Story 3.5 CSV med komma (Marin)

## 2026-12-11 kl. 09:10 — Fredrik Ervik

### Oppgave
Fredrik ba om å starte Story 3.5 (CSV med komma, FR21) med bmad-build på grenen `story/3-5-csv-med-komma-fr21`. Kari skal kunne laste opp lusetall fra sitt eget regneark som CSV, og ikke bare Excel-uttrekk fra BarentsWatch. Økta startet 2026-12-10, etter flettingen av PR #25 for 3.4 og kontrollen i produksjonen (se [story-3-4-prognose-pa-opplastede-data-marin](970-2026-12-08-16-04-21-story-3-4-prognose-pa-opplastede-data-marin.md)). Deretter ba han om push og PR, og så om røyktest av forhåndsvisningen, fletting og nettleserskriptet mot produksjonen.

### Plan
- bmad-build fra repoets egen skillkopi. Spec: [`spec-3-5-csv-med-komma-fr21.md`](../../_bmad-output/implementation-artifacts/spec-3-5-csv-med-komma-fr21.md).
- **Specen:** Fredrik avgjorde tre spørsmål:
  - for mange verdier i en rad gir en ny feilmelding
  - verdier i meldingene står som i fila
  - specen beholdes hel
- Han godkjente specen ved sjekkpunkt 1 og ga lov til subagenter for hele flyten.
- **Bygging og review:** en byggeagent bygde fra specen. Tre reviewere (Blind Hunter, Edge Case Hunter og Verification Gap) gikk gjennom diffen i to runder, og hovedøkta kontrollerte og triagerte funnene.
- **Runde 1:** fant at et desimalkomma uten anførselstegn ble lest som 0,00 uten feil når fila hadde en ekstra kolonne (G1, intent_gap). Fredrik valgte at fila bare kan ha de tre kolonnene, og at den bygde koden rettes i stedet for å tilbakestilles. Det er et avvik fra arbeidsflyten. Endringen står i Spec Change Log.

### Resultat
- **Commit og PR:** `0fc8df3` («Story 3.5: CSV med komma (FR21)»). Fredrik ba om push og PR: grenen er pushet, og PR #26 til `main` er laget. Vercel bygget forhåndsvisningen uten feil, og PR-en kan flettes.
- **Ny leser `backend/src/marin/kilder/csv.py`:**
  - UTF-8 med eller uten BOM, ellers Windows-1252.
  - Fila må ha nøyaktig kolonnene `år`, `uke` og `voksne_hunnlus`. En annen kolonne, en kolonne uten navn eller en kolonne flere ganger gir en melding om overskriften, og da leses ingen rader.
  - Desimalkomma har egen melding, både i anførselstegn og uten, og det samme har for mange verdier.
  - `skipinitialspace=True`, så `2026,30, "0,3"` gir meldingen for desimalkomma.
- **`backend/src/marin/kilder/regler.py`:** sjekkene av år, uke og lusetall er flyttet hit fra `barentswatch.py`. Meldingene og Excel-testene er uendret.
- **`opplasting.les`:** velger leser ut fra innholdet (zip er Excel, ellers CSV). Meldingen for ukjent format nevner nå begge formatene.
- **Frontend:**
  - Ny hjelpetekst: «CSV med kolonnene år, uke og voksne_hunnlus, eller Excel-uttrekk fra BarentsWatch.»
  - Filfeltet har `accept=".csv,.xlsx"`.
- **Testdata:**
  - 19 CSV-testfiler i `backend/tests/data/opplasting/`: 3 gyldige varianter og 16 feilfiler.
  - `.gitattributes` setter `-text`, så `core.autocrlf` ikke endrer linjeskiftene.
- **Review runde 1:** 17 funn, 13 rader.
  - G1 ble kolonneregelen.
  - ECH3 (mellomrom før anførselstegn) og BH9 (usynlige tegn i to tester) ble rettet.
  - Resten ble avvist.
- **Review runde 2:** 18 funn, 15 rader.
  - Rettet: den kvadratiske sjekken av like meldinger i overskriften (20 000 kolonner tok 9 s, nå 0,08 s).
  - Ny test: låser at `2026,30,0,3,5` gir «for mange verdier».
  - Utsatt i `deferred-work.md`: alle radfeil samles før API-et kutter ved 20 (2-E3, medium, mønsteret er fra 3.2).
  - Resten ble avvist.
- **Verifisering etter siste retting:**
  - backend 1 328 tester bestått
  - frontend 621 tester bestått, `tsc` og bygget uten feil
  - Playwright lokalt mot bygget servert av FastAPI: 38 sjekker uten feil i både Chrome 158 og Firefox 148, med de tre nye overskriftsfeilene. Skriptet ligger i scratchpad (`pw35/csv.mjs`).
- **README:** rad for CSV-opplasting i sjekklisten, med «Ikke kontrollert på Vercel ennå».
- **Status:** `sprint-status.yaml` har 3.5 som `review`, og specen er `done`.
- **Kjent grense, står i specen:** når `voksne_hunnlus` ikke er siste kolonne, og en rad både mangler den siste verdien og har desimalkomma uten anførselstegn, flyttes verdiene uten melding.
- **Røyktest av forhåndsvisningen** av PR #26 med `vercel curl`, kjørt fra scratchpad: 17 av 17 sjekker uten feil, og repoet ble ikke koblet til Vercel.
  - Opplastingssiden har den nye hjelpeteksten og `accept=".csv,.xlsx"`.
  - 12 CSV-filer og `gyldig_tre_anlegg.xlsx` ga samme svar fra `POST /api/opplasting` som den samme koden lokalt (`forventet35.py` og `kontroll-3-5-vercel.sh` i scratchpad).
  - `POST /api/prognose` ga 200 med anlegget fra `gyldig_utf8.csv`.
- **Fletting:** PR #26 er flettet med merge-commit (`4f68ab4`), og Vercel publiserte den i produksjonen.
- **Nettleserskriptet mot produksjonen** (https://g01-ervik-kristiansen.vercel.app): 76 av 76 sjekker uten feil, 38 i Chrome 158 og 38 i Firefox 148.
- **Etter flettingen:** grenen `story/3-6-norsk-csv-fr21b` er laget fra `main`, ikke pushet. På den grenen:
  - 3.5 er satt til `done` i `sprint-status.yaml` (`1e696d1`).
  - README-raden er krysset av for Vercel, og «Ikke kontrollert på Vercel ennå» er fjernet (`48eb93b`).

### Åpne punkter
- Story 3.5 (2-E3 i `deferred-work.md`): opplastingen lager alle radfeilene før API-et kutter ved 20. En laget CSV på 4 MB med ugyldige rader kan gi millioner av `Feil` og bruke mye minne og tid. Det gjelder også Excel.
