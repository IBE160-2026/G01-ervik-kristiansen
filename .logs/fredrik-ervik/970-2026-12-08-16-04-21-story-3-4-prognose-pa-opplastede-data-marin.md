# Story 3.4 Prognose på opplastede data (Marin)

## 2026-12-08 kl. 16:04 — Fredrik Ervik

### Oppgave
Fredrik ba meg kjøre nettleserskriptet for 3.3 mot produksjonen og krysse av radene, og deretter starte på 3.4 (det første er logget i [3.3-loggen](971-2026-12-08-13-02-02-story-3-3-opplastingssiden-marin.md)). Story 3.4 gir Kari prognose på egne tall: `POST /api/prognose` og detaljsiden på `/anlegg/?opplastet=1` (FR6b (3), FR25, FR25a, FR26, AD-15).

### Plan
- **Byggingen:** bmad-build fra repoets kopi på grenen `story/3-4-prognose-pa-opplastede-data`, med samme oppsett som for 3.1–3.3.
- **Specen:** [spec-3-4-prognose-pa-opplastede-data.md](../../_bmad-output/implementation-artifacts/spec-3-4-prognose-pa-opplastede-data.md) er på omtrent 2 800 tokens. Fredrik valgte:
  - «Behold hel»;
  - y-aksen får stegene 10, 20, 50, 100 … over 25, så den alltid har høyst 5 steg (punktet var utsatt fra 2.8 til Epic 3).
- **Godkjenning:** Fredrik valgte «Godkjenn og stopp». Specen står som `ready-for-dev`, og en ny bmad-build-økt fortsetter med byggingen.

### Resultat
- **Specen** er skrevet, godkjent og committet (`bf6272e`). Ingen kode er endret for 3.4.
- **Undersøkt:**
  - Kjernen gir `decimal.InvalidOperation`, ikke `ValueError`, for lusetall fra omtrent 1e26. Det prøvde jeg med 1e300. Ruta må derfor gjøre også `ArithmeticError` om til 422.
  - Testen for 501 i `backend/tests/test_api_app.py` (linje 97) må byttes ut.
  - Lytteren i rotlayouten må stå i `<Suspense>`, fordi den bruker `useSearchParams`.
- **Grenen** er pushet på slutten av dagen etter at Fredrik ba om det («commit og push ferdig for i dag»). Den har 3.3 satt til `done`, loggcommits for 3.3, README med opplastingssiden krysset av (`ab09d21`) og specen for 3.4. Det er ikke laget noen PR.

### Åpne punkter
- Story 3.4: bygg fra specen i en ny bmad-build-økt. Specen står som `ready-for-dev`.
