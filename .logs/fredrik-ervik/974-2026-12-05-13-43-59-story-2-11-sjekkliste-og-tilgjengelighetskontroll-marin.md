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
