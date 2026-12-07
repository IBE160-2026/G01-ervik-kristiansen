# Story 2.11 Sjekkliste og tilgjengelighetskontroll (Marin)

## 2026-12-05 kl. 13:43 — Fredrik Ervik

### Oppgave
Fredrik ba om å begynne på Story 2.11 «Sjekkliste og tilgjengelighetskontroll» med `bmad-build`. README skal få de testbare konsekvensene i PRD 5.2, 5.3 og 5.5 ordrett, og appen skal kontrolleres lokalt og på Vercel for gråtoner, reflow, tastatur, ytelse og den publiserte versjonen (NFR4, NFR8, NFR10, NFR12, UX-DR3, UX-DR32, UX-DR33). Valg underveis:
- «Jeg bygger, 3 reviewere».
- Claude krysser av med nettleserskript. Rader som krever skjønn, står åpne til gruppen: ekte skjermleser, ekte Safari og om gråtonebildene kan leses.
- T-data krysses av med henvisning til testen og et ekte anlegg i appen. FR6b (3) står åpen til Epic 3.
- De åtte bildene av statusboksene legges i `docs/sjekkliste/`.
- Kjente avvik rettes hvis rettingen er liten og bare i frontend.
- Spec-en beholdes hel og er godkjent.
- «la webkit være kjør bare firefox».
- Til slutt: «commit og push», mens gjennomgangen ennå ikke er gjort.

### Plan
- Grenen `story/2-11-sjekkliste-og-tilgjengelighetskontroll` er laget fra main (`0ff89b1`), med `7cb27a1` som setter 2.10 til done.
- Spec: [spec-2-11-sjekkliste-og-tilgjengelighetskontroll.md](../../_bmad-output/implementation-artifacts/spec-2-11-sjekkliste-og-tilgjengelighetskontroll.md), med baseline `7cb27a1`.
- Et skript i scratchpad (`s211/lag_sjekkliste.py`) henter konsekvensene fra `prd.md` og skriver delen «Sjekkliste» i README.
- Gjennomgang i Chrome (CDP) og Firefox (Playwright i scratchpad) lokalt, og i Chrome på Vercel. Så avkrysning, review med tre reviewere og commit.

### Resultat
- **Commit `415f035`** «Story 2.11 (pågår): sjekklisten i README og fargeforklaringen i rutenett». Grenen er pushet. Spec-en og sprint-status står som `in-progress`, og review er ikke kjørt.
- **README:** delen «Sjekkliste» har alle 44 testbare konsekvensene i PRD 5.2, 5.3 og 5.5 ordrett, hver med en linje «Kontroll:» med testen og et ekte anlegg. Et skript har kontrollert at hver konsekvens står ordrett én gang.
  - Samspillsradene fra 2.4 (9 rader) og 2.9 (4 rader) er lagt til. De 14 radene fra 2.10 er uendret.
  - Tilleggsdelene: gråtoner og deuteranopi (tabell med lenker til de åtte bildene, som ikke er tatt ennå), skjermbredde, zoom og tekst, tastatur og skjermleser, ytelse og publisert versjon.
  - Ingen rad er krysset av ennå.
- **Fargeforklaringen** (kjent avvik fra 2.4): rutenett med `subgrid` på desktop, så merkene er like brede og linjene begynner på samme sted. Ny test i `fargeforklaring.test.tsx`, og unntaket `grid-cols-[max-content_1fr]` i `egne-verdier.test.ts`. `npm test` 435 grønne, og `tsc` uten feil.
- **Grafetikettene** (kjent avvik fra 2.8) rettes ikke. Grense- og kryssingsetiketten ligger over hverandre også ved 100 % tekst (11971 uke 10, 2026), og en robust retting krever måling i nettleseren eller ny utforming. Det står i Implementation Notes i spec-en.
- **Firefox:** Playwright 1.59.1 ligger i scratchpad. Utpakkingen hang med Node v26.7.0, så Firefox er pakket ut fra den offisielle zip-fila og kjøres med `PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1`. WebKit er utelatt etter Fredriks beskjed. Resultatet for husket anlegg står i [2.10-loggen](975-2026-12-03-19-19-14-story-2-10-husket-anlegg-marin.md).
- **Vercel:** flettingen av PR #20 (`0ff89b1`) har ingen status, deploy eller check-run. Produksjonen kjører fortsatt bygget uten 2.10.

### Åpne punkter
- Story 2.11: gjennomgangen gjenstår. Det gjelder Chrome og Firefox lokalt, Chrome på Vercel, de åtte bildene i `docs/sjekkliste/`, målingen av detaljsiden (NFR8) og sammenligningen med Vercel (NFR12). Deretter avkrysning, `issues.md`, review med tre reviewere og commit.
- Vercel har ikke bygget flettingen av PR #20 (`0ff89b1`), så produksjonen mangler 2.10. Fredrik avgjør om det skal deployes på nytt.
- Grense- og kryssingsetiketten i grafen kan ligge over hverandre også ved 100 % tekst (oppdatert punkt fra 2.8).

## 2026-12-07 kl. 16:28 — Fredrik Ervik

### Oppgave
Fredrik: «La oss gå til neste steg i prosjektet». Det var gjennomgangen av sjekklisten i Story 2.11, med review og commit. Underveis avgjorde Fredrik at forhåndsvisningen av 2.10 skulle løftes til produksjon («Løft forhåndsvisningen»).

### Plan
- Regresjon: Chrome-sjekkene fra 2.7–2.10 lokalt.
- Nye skript i scratchpad:
  - `pw/sjekkliste.mjs` (Playwright, Chrome og Firefox) for radene i README;
  - `pw/bilder-tid.mjs` for bildene og tidsmålingen;
  - `s211/nfr12.py` for svarene fra API-et lokalt og på Vercel.
- Produksjonen fikk 2.10 med `vercel promote`, og sjekklisten ble kjørt mot den i Chrome.
- Avkrysning med målrettede endringer (`s211/kryss.py` og `kryss2.py`), review med tre reviewere, rettinger og commit.

### Resultat
- **Commit `97cb6c2`** «Story 2.11: sjekklisten gjennomgått lokalt og på Vercel». Spec-en står som `done` og sprint-status som `review`. Fredrik ba om push og PR: grenen er pushet, og PR #21 til `main` er opprettet (https://github.com/IBE160-2026/G01-ervik-kristiansen/pull/21).
- **Regresjon lokalt i Chrome:** 2.7 265, 2.8 1 403, 2.9 72 og 2.10 64 sjekker, ingen feil.
- **Sjekklisteskriptet lokalt:** 738 sjekker i Chrome 158 og Firefox 148 (Playwrights utgave). Den eneste feilen er advarsler i Firefox når skriptet navigerer bort mens forsiden forhåndslastes. Sidene gir ingen advarsler når de får laste ferdig.
- **Husket anlegg i Firefox** (`husk-pw.mjs`): 67 av 69, de samme to som 2026-12-04.
- **Produksjonen:**
  - Flettingen av PR #20 (`0ff89b1`) var aldri bygget. Fredrik valgte å løfte forhåndsvisningen av `d3ae778`, som har samme tre, med `vercel promote`. Den nye produksjonsdeployen er `dpl_75nGf8FTXRbgiP1xSj9DcyQ5YpVq`.
  - Mot produksjonen i Chrome: sjekklisteskriptet 320, 2.7 265, 2.9 72 og 2.10 64 sjekker, ingen feil. Den første kjøringen stoppet på en nettverksfeil og ble kjørt på nytt.
- **NFR12:**
  - 127 svar fra API-et er like lokalt og på Vercel.
  - Vercel-prosjektet har ingen miljøvariabler (`vercel env ls`), og repoet har ingen hemmeligheter.
  - Testene: 1 028 i backend og 435 i frontend.
- **NFR8:** median 544 ms i Chrome og 521 ms i Firefox til statusteksten, grafen og tabellen er tegnet. Maskinen har Intel Core i7-8565U og 16 GB minne.
- **Bildene:** åtte bilder av statusboksene i `docs/sjekkliste/`, tatt i Chrome med simulering av gråtoner og deuteranopi.
- **README:** 89 rader er krysset av med 2026-12-07, og 7 står åpne:
  - FR6b (3) venter på Epic 3;
  - etikettene i grafen har avvik;
  - gråtoner, deuteranopi, skjermleser og Safari er til gruppen.
- **Review:** 44 funn, 35 rader i triageloggen: 20 rettet, 2 utsatt og 13 avvist. Rettingene:
  - Meldingen om ingen treff gav 156 px vannrett rulling ved 320 px med en lang søketekst. Den bryter nå lange ord (`wrap-anywhere`).
  - Fargeforklaringen bruker kolonnen `auto` i stedet for `max-content`, så merkene har minstebredde som DESIGN.md sier. Testen krever også avstanden mellom merket og linja.
  - Nye rader i README: «Fargeforklaringen», «Full lagring» og «Safari».
  - Merknader i README om hvordan sperret lagring, piltastene og hemmelighetene er kontrollert, og et unntak for 200 % tekst.
  - Grafen er med i tidsmålingen.
  - Utsatt i `deferred-work.md`: årsaken til at `0ff89b1` ikke ble bygget, og at skriptene ligger utenfor repoet.
- **issues.md:**
  - Lukket: gjennomgangen av 2.11 og produksjonen uten 2.10.
  - Oppdatert: Firefox-punktene for 2.8 og 2.9.
  - Nye punkter: gruppens rader, FR6b (3) og ny kontroll mot Vercel etter fletting.
- **Etter fletting:** Fredrik flettet PR #21 (`3f0df53`). Vercel bygget flettingen, og produksjonen serverer fargeforklaringen i rutenett. Sjekklisteskriptet ga 369 sjekker uten feil mot produksjonen i Chrome. README er oppdatert med dette på grenen for 3.1.

### Åpne punkter
- Gruppen vurderer bildene i gråtoner og med deuteranopi, prøver med ekte skjermleser og sjekker Safari.
- Epic 3: kryss av FR6b (3) når opplasting finnes.
- Etikettene i grafen kan ligge over hverandre (punktet fra 2.8).

