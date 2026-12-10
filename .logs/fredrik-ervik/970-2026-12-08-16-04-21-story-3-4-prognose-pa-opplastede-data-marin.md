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

## 2026-12-09 kl. 16:26 — Fredrik Ervik

### Oppgave
Fredrik ba om å starte `bmad-build` for Story 3.4 og gå rett til byggingen, fordi specen var ferdig fra økta 2026-12-08. Specen var eneste fasit for byggingen.

### Plan
- **Flyten:** `bmad-build`, rendret fra repoets egen kopi i `.claude/skills/`. Specen var `ready-for-dev`, så økta gikk rett til steg 3 (bygging med en egen agent), så steg 4 (review med tre reviewere og triage) og steg 5 (lokal commit).
- **Underlaget:** specen [spec-3-4-prognose-pa-opplastede-data.md](../../_bmad-output/implementation-artifacts/spec-3-4-prognose-pa-opplastede-data.md) og alle filene i `context:`.
- **Backend:** ruta, så testene for matrisen.
- **Frontend:** `opplastetData`, lytteren, hentingen, visningen, skjemaet og y-aksen, så testene.
- **Kontroll:** Playwright i scratchpad mot bygget servert av FastAPI, i Chrome og Firefox. Så README.

### Resultat
Committet lokalt i `725ed23` («Story 3.4: prognose på opplastede data») på grenen `story/3-4-prognose-pa-opplastede-data`, ikke pushet. Specen står som `done`, og storyen som `review` i `sprint-status.yaml`. `docs/refleksjonsrapport-utkast.md` dukket opp utracket under økta (laget 16:42). Den hører ikke til 3.4 og er ikke rørt.

**Backend:**
- `backend/src/marin/api/app.py`:
  - `POST /api/prognose` bygger kjernens `AnleggInfo`, `Telling`, `Serie` og `Uke` fra bodyen, sjekker at analyseuka ligger fra første til siste telling og gir svaret fra `bygg_detaljsvar` med `kilde=opplastet` og samme usikkerhetstekst som anleggene i utdraget.
  - `ValueError`, `TypeError` og `ArithmeticError` gir 422 i FastAPIs form. Det gjelder også når `bygg_detaljsvar` regner (år 1, år 9999, og en trend over omtrent 1e26).
  - En ny felles handler for `RequestValidationError` gjør NaN og uendelig om til tekst. Tidligere ga NaN, `Infinity` og `1e400` i JSON-bodyen 500, fordi svaret ikke kunne skrives som JSON.
- **Tester:** `backend/tests/test_api_prognose_opplastet.py` er ny. Den sjekker:
  - svaret og usikkerhetsteksten;
  - «Samme tall» mot `GET` for hvert 20. anlegg og 10054 i tre uker;
  - at området i bodyen brukes som det er;
  - uke 53 og hull i serien;
  - 19 ugyldige bodyer og NaN/uendelig;
  - at ingenting lagres.
- I `test_api_app.py` er testen for 501 byttet ut. `openapi.json` og `schema.ts` er laget på nytt, og bare beskrivelsen av ruta er endret.

**Frontend:**
- **Nye filer:**
  - `src/api/prognose.ts`;
  - `src/lib/opplastetData.ts`, med `sett`, `hent`, `tom` og `erOpplastetAdresse`, og dataene bare i minnet;
  - `src/components/OpplastetLytter.tsx`, som står i `<Suspense fallback={null}>` etter sidene i `layout.tsx`.
- **`detaljutfall.ts`:** kilden er et nummer eller de opplastede dataene. Bruker `starttilstand` og `foresporsel`, og for opplastede data gir 404 en vanlig feil.
- **`Detaljer.tsx`:**
  - `opplastet=1` gir `OpplastedeDetaljer`. Uten data blir det `replace` til `/opplasting/`, og med data `Opplastingsdetaljer`.
  - Ingen «Sist viste anlegg», og ingenting huskes.
  - Navnet faller tilbake på filnavnet.
- **`Statusboks.tsx` og `tekster.ts`:** «Dine opplastede tall: {filnavn}» står rett under stedslinja.
- **`Opplastingsskjema.tsx`:** «Vis prognose» med gyldige valg kaller `sett` og så `router.push('/anlegg/?opplastet=1')`. En ny fil kaller `tom()`.
- **`graf.ts`:** over 25 er stegene 10, 20, 50, 100 …, og aksen har høyst 5 steg.
- **Tester:**
  - nye: `prognose.test.ts`, `opplastetData.test.ts` og `opplastetkobling.test.tsx` (lytteren, rotlayouten, siden med og uten data, og dobbel montering som i Strict Mode);
  - utvidet: `hentdetaljer.test.ts`, `detaljside.test.tsx`, `opplastingskobling.test.tsx` og `graf.test.ts`.

**Kontroll:**
- `uv run python -m pytest -q`: 1 176 bestått.
- `npm test`: 620 bestått i 26 filer.
- `npx tsc --noEmit` og `npm run build` er uten feil. Bygget er statisk med de samme fire sidene.
- **Playwright 1.59** lokalt mot bygget servert av FastAPI: 53 sjekker uten feil i Chrome 158 og i Firefox 148. Skriptet ligger utenfor repoet. Det dekker:
  - hele flyten;
  - bytte av uke, også med piltastene;
  - logoen, «Bytt anlegg», søket, «Søk / bytt» og «Last opp egne tall»;
  - tilbake og fram, ny lasting og en direkte lenke;
  - ny fane (FR6b (3));
  - Ukjentvik med valgt område;
  - en verdi på 450, som gir aksen 0–500;
  - 503 og «Prøv igjen»;
  - 320 px med et filnavn på 95 tegn.
- **Firefox** krevde `PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1`, fordi `winldd` mangler i nettleserinstallasjonen i scratchpad.

**README:**
- FR6b (3) er krysset av 2026-12-09, med merknaden «ikke på Vercel ennå».
- Ny rad «Detaljsiden med opplastede data» under Detaljside.
- En setning om testene for opplastede data.

**Funn utenfor 3.4:**
- Next 16 forhåndshenter `/<side>/__next.<side>.__PAGE__.txt`, men eksporten skriver `__next.<side>/__PAGE__.txt`. FastAPI svarer derfor 404 på forhåndshentingen av `/opplasting/` og `/anlegg/`, og konsollen viser «Failed to load resource». Navigasjonen virker.
- Punktet i `issues.md` om CORS for `POST` ser løst ut fra før, for `app.py` tillater `GET`, `POST` og `Content-Type`. Jeg har ikke lukket det.

**Lukket i `issues.md`:**
- y-aksen over 25;
- 422 og ikke 500 for `POST /api/prognose`;
- FR6b (3), med Vercel som eget punkt;
- «bygg fra specen».

**Review (steg 4):** Blind Hunter, Edge Case Hunter og Verification Gap ga 16 funn, 15 rader i `## Review Triage Log` i specen. Tre ble rettet (under), elleve ble avvist med begrunnelse, og to ble utsatt i `deferred-work.md`:
- BH13: rekkefølgen i AD-15 kontrolleres bare av Playwright-skriptet utenfor repoet.
- ECH2: «Vis prognose» kan bli en full sidelasting, for eksempel etter en publisering, og da er dataene borte. Avgjøres på Vercel.

Etter rettingene kjørte hovedøkta hele verifiseringen på nytt: `pytest` 1 176 bestått, `npm test` 621 bestått, `tsc` og `npm run build` uten feil (statisk, fire sider), og `openapi.json` og `schema.ts` uendret ved ny generering.

**Etter kodegjennomgangen (samme dag):**
- **`app.py`:** analyseuka sjekkes med `serie.tellinger[0].uke <= analyseuke <= serie.tellinger[-1].uke` i stedet for å slå opp i `alle_uker`. Resultatet er det samme, fordi `Uke` alltid er gyldig og sorteres kronologisk. En body med tellinger i uke 1, år 1 og uke 52, år 9999 tar nå omtrent 5 ms (median 4,6–6,1 ms), mot 0,7–1,5 s før. `test_api_prognose_opplastet.py` og `test_api_app.py`: 81 bestått.
- **`opplastetkobling.test.tsx`:** en ny test sjekker at hentingen får setteren fra `useState`, og at velgeren og «Prøv igjen» går til hentingen. Den feiler hvis setteren, `velg` eller `provIgjen` kobles fra i `Detaljer.tsx` (prøvd).
- **`deferred-work.md`:** punktet om y-aksen fra 2.8 har fått «Løst 2026-12-09 (Story 3.4)».
- Punktet om `alle_uker` er lukket i `issues.md`.

### Åpne punkter
- **Story 3.4, neste steg:** PR og kontroll på Vercel av detaljsiden med opplastede data og FR6b (3). Fjern så «ikke på Vercel ennå» i README.
- **Full sidelasting ved «Vis prognose» (ECH2):** sjekk på forhåndsvisningen at «Vis prognose» ikke gir en ny dokumentforespørsel, og at detaljsiden viser prognosen.
- **AD-15 uten nettlesertest i repoet (BH13):** rekkefølgen siden leser og lytteren tømmer i, kontrolleres bare av Playwright-skriptet i scratchpad.
- **Forhåndshenting av RSC-filer:** den statiske eksporten gir 404 når `/opplasting/` og `/anlegg/` forhåndshentes (`__next.<side>.__PAGE__.txt` mot `__next.<side>/__PAGE__.txt`). Lenkene som forhåndshentes, fantes før 3.4, så feilen kommer trolig ikke fra 3.4, men det er ikke prøvd på `main`. Se om Vercel gjør det samme, og om FastAPI bør svare på begge stiene.

## 2026-12-10 kl. 17:26 — Fredrik Ervik

### Oppgave
Fredrik spurte hva neste steg i prosjektet er, og ba meg deretter pushe grenen og lage PR for Story 3.4. Etterpå ba han meg kontrollere forhåndsvisningen av PR-en (oppdatert kl. 17:45). Til slutt valgte han å flette PR #25 og kjøre nettleserskriptet mot produksjonen, slik som for 3.3 (oppdatert kl. 18:00).

### Plan
- Lese `sprint-status.yaml`, loggen og `issues.md` for å finne neste steg.
- Pushe `story/3-4-prognose-pa-opplastede-data` og lage PR til `main` i samme form som PR #24.
- Kjøre Playwright-skriptet for 3.4 (53 sjekker, i scratchpad fra 2026-12-09) mot forhåndsvisningen. Det krever hemmeligheten «Protection Bypass for Automation».
- Siden det ikke gikk: kontrollere sidene, RSC-filene og API-et med `vercel curl` i stedet.
- Flette PR #25 med en merge-commit, vente på produksjonen og kjøre skriptet der i Chrome og Firefox, med en ny sjekk for ECH2.
- Etter flettingen: lage grenen for 3.5 fra `main`, sette 3.4 til `done` og rette README og `deferred-work.md` der, som etter PR #24.

### Resultat
- **Neste steg:** 3.4 står som `review`, og grenen lå 4 commits foran origin uten PR. Etter 3.4 gjenstår 3.5 (CSV med komma) og 3.6 (norsk CSV). Jeg anbefalte å bli ferdig med 3.4 og 3.5 10.–11.12, kutte 3.6 slik planen allerede åpner for, og bruke tiden fram til 15.12 på refleksjonsrapporten. Utkastet har flere `[FYLL INN]`-felt som bare gruppen kan svare på. Planen om å være ferdig med koden rundt 8.12 holdt ikke, og arbeidet ligger omtrent to dager bak.
- **Push:** grenen er pushet (`f54c937..5581be9`).
- **PR #25** («Story 3.4: prognose på opplastede data») er laget mot `main`. Den har Hva, Verifisering, Review, Se særlig på og en sjekkliste for kontrollen på forhåndsvisningen. Vercel har bygget forhåndsvisningen uten feil.
- `docs/refleksjonsrapport-utkast.md` er fortsatt utracket og er ikke med i PR-en.

**Kontroll av forhåndsvisningen** (`g01-ervik-kristiansen-ifpffuuhs-fredrik-ervik.vercel.app`, `dpl_H7RCtvxZNNCtXiPby9L4skUdAZnv`):
- **Nettleserskriptet er ikke kjørt.** Forhåndsvisningen krever innlogging. Da jeg prøvde å lese bypass-hemmeligheten fra prosjektet med `vercel api`, avviste tillatelsessjekken i auto-modus kommandoen, og jeg prøvde ikke andre veier.
- **Med `vercel curl`:** 20 sjekker uten feil (skriptet `kontroll-3-4-vercel.sh` i scratchpad):
  - `/`, `/opplasting/`, `/anlegg/` og `/anlegg/?opplastet=1` gir 200 med HTML, og bygget har `OpplastetLytter`.
  - `POST /api/opplasting` med `gyldig_tre_anlegg.xlsx` gir 200 med tre anlegg. Bodyen laget som `foresporsel` i `detaljutfall.ts` gir 200 med `kilde = opplastet` for Testvik (sør), Nordvik (nord) og Ukjentvik (valgt nord).
  - Ugyldig område, uke 54, uke utenfor serien, duplikat, tom serie, NaN og −1 gir 422, ikke 500.
- **Forhåndshentingen (RSC):** på Vercel gir stien klienten ber om, `__next.<side>.__PAGE__.txt`, 200 med `text/plain` for både `/anlegg/` og `/opplasting/`. 404-ene kommer altså bare lokalt, når FastAPI serverer eksporten.
- **ECH2, indirekte:** navigasjonen henter `<side>/index.txt`, og Vercel svarer 200 med `text/plain` for `/`, `/anlegg/` og `/opplasting/`. Next godtar `text/plain` i en statisk eksport, så «Vis prognose» bør bli en vanlig navigasjon på klienten. En nettleser som teller dokumentforespørslene, har ikke kontrollert det.
- **Uhell:** den første `vercel curl` kjørte i repoet fordi `cd` feilet, og koblet mappen til prosjektet: den laget `.vercel/` og la `.vercel` til i `.gitignore`. Jeg fjernet mappen og satte `.gitignore` tilbake, så repoet er som før.

**Fletting og kontroll i produksjonen:**
- De to loggcommitene (`103a999`, `9023d3d`) ble pushet til PR-grenen før flettingen. PR #25 er flettet med merge-commit `6feb269`, og Vercel bygget produksjonen uten feil. `https://g01-ervik-kristiansen.vercel.app` har 3.4: `POST /api/prognose` med tom body gir 422, ikke 501.
- **Nettleserskriptet** (`sjekk-3-4-prod.mjs` i scratchpad, kopi av skriptet fra 2026-12-09) ga **54 av 54 sjekker uten feil i både Chrome 158 og Firefox 148** i produksjonen. Den nye sjekken er ECH2: ingen av de 12 klikkene på «Vis prognose» ga en ny dokumentforespørsel, og alle endte på `/anlegg/?opplastet=1`. FR6b (3) (F1–F9) består.
- **Forhåndshentingen** ga ingen 404 i produksjonen, i noen av nettleserne.
- **Grenen `story/3-5-csv-med-komma-fr21`** er laget fra `main` (`6feb269`), med to commits som ikke er pushet:
  - `9cf910f` setter 3.4 til `done` i `sprint-status.yaml`;
  - `963a629` fjerner «ikke på Vercel ennå» i README (FR6b (3) og «Detaljsiden med opplastede data», med en ny linje for ECH2) og gir ECH2 i `deferred-work.md` notisen «Løst 2026-12-10». Versjonsskjevhet rett etter en ny publisering er ikke prøvd, og det står i notisen.
- **Lukket i `issues.md`:** kontrollen på Vercel av 3.4 og ECH2.

### Åpne punkter
- **3.6:** Fredrik avgjør om norsk CSV (FR21b) skal kuttes for å få tid til refleksjonsrapporten.
