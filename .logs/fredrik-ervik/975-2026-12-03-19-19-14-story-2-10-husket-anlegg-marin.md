# Story 2.10 Husket anlegg (Marin)

## 2026-12-03 kl. 19:19 — Fredrik Ervik

### Oppgave
Fredrik ba om å begynne på Story 2.10 «Husket anlegg» med `bmad-build`. Når Kari åpner Marin, skal hun komme rett til detaljsiden for anlegget hun så sist, med «Sist viste anlegg» og standarduka (FR6b, AD-8, AD-15). Valg underveis:
- «Jeg bygger, 3 reviewere»: hovedøkten implementerer, og Blind Hunter, Edge Case Hunter og Verification Gap reviewer.
- uvicorn kjører bare under Chrome-sjekkene.
- Omdirigeringen skjer i en effekt på forsiden med `router.replace`, og et kort glimt av forsiden er greit.
- Spec-en beholdes hel.

### Plan
- Grenen `story/2-10-husket-anlegg` er laget fra main (`4037db8`).
- Spec: [spec-2-10-husket-anlegg.md](../../_bmad-output/implementation-artifacts/spec-2-10-husket-anlegg.md), med baseline `4869dc4`, låst del og matrise med ni rader.
- `lib/husketAnlegg.ts` lagrer, leser og glemmer nummeret og avgjør adressen ved åpning ut fra `performance.getEntriesByType('navigation')`. Et flagg på modulnivå gjør at det bare skjer én gang per dokument.
- `components/Apning.tsx` ligger på forsiden. `Detaljer.tsx` husker svaret, glemmer ved 404 og viser «Sist viste anlegg» ved `husket=1`.
- Enhetstester, Chrome mot bygget, review med tre reviewere, rettinger og så commit.

### Resultat
- **Commit `b026c85`** «Lar Marin huske sist viste anlegg (Story 2.10)» på `story/2-10-husket-anlegg`. Den er ikke pushet. Spec-en står som `done` og sprint-status som `review`.
- **Kode:**
  - `frontend/src/lib/husketAnlegg.ts` (ny): `huskAnlegg`, `husketNr`, `glemAnlegg` og `adresseVedApning`.
  - `frontend/src/components/Apning.tsx` (ny), og `<Apning />` i `app/page.tsx`.
  - `Detaljer.tsx`: lagrer etter hvert innebygd svar, glemmer ved 404 og viser «Sist viste anlegg» (`caption`, `ink-secondary`) over tittelen.
  - `tekster.ts`: `detaljside.sistViste`. README: setningen om frontendtestene.
- **Rettet underveis:** `/#sok` åpnet i ny fane sendte videre til anlegget. Det brøt den låste regelen «uten `sok` i adressen», så nå gir det forsiden med fokus i søkefeltet.
- **Tester:** `tests/husketAnlegg.test.ts` (ny), `tests/husketkobling.test.tsx` (ny, fra review) og `detaljside.test.tsx`. `npm test` har 427 grønne tester i 19 filer, og `tsc` og `npm run build` går uten feil. Koblingstestene fanget alle seks bevisste feil:
  - uten `<Apning />`;
  - `push` i stedet for `replace`;
  - `husket === 'true'`;
  - uten `husket={husket}`;
  - uten `huskAnlegg`;
  - uten `glemAnlegg`.
- **Chrome mot bygget** (skript i scratchpad, port 8765):
  - `huskesjekk.mjs`: 58 sjekker, 0 feil. Den dekker alle ni matriseradene, AC 1–5 og `/#sok`, og ble kjørt på nytt etter rettingene.
  - 2.7-sjekken: 265 sjekker. 2.8-grafsjekken: 1 403. 2.9-sjekken: 72. Alle uten feil.
  - 2.7-sjekken åpnet `/` etter å ha vist anlegg og ventet forsiden. Nå glemmer den det huskede anlegget først.
- **Minne:** Claude Code stoppet serveren og 2.7- og 2.8-sjekkene én gang fordi maskinen hadde for lite minne. Fredrik ba om å starte serveren igjen, og alt ble kjørt på nytt. Serveren er stoppet.
- **Review, 18 funn:**
  - Rettet (patch): tester for koblingen i komponentene (V1, V2, V3, B7), `SOKEFELT_ID` i stedet for `'#sok'` (B2), typen `Apning` heter nå `Apningsinfo` (B8), og manglende lagring i testene for `glemAnlegg` (B9).
  - Utsatt (`deferred-work.md`): Chrome-skriptene ligger utenfor repoet (B6).
  - Avvist som `false`: B5, B10, E1.
  - Avvist som `low`:
    - logoen eller «Bytt anlegg» i ny fane, og full sidelasting etter en deploy (B1, E3, E4);
    - `husket=1` i bokmerker og delte lenker (B3, E5);
    - siden hopper én linje ved direkte lasting (B4);
    - ledende nuller ved 404 (E2).

- **Etter sluttoppsummeringen: ny fane.** Fredrik avgjorde punktet om ny fane: «Du bytter anlegg i en annen fane.»
  - Commit `2687f45`: et dokument som åpnes på `/` med henvisning fra en side i Marin (`document.referrer` fra samme opphav), gir forsiden. Det gjelder logoen og «Bytt anlegg» i ny fane, og en full sidelasting etter en deploy. En ny lasting, et bokmerke, adressefeltet og en ekstern lenke sender videre som før.
  - Den låste delen av spec-en fikk regelen «Åpnet fra Marin» og en rad i matrisen. Endringen står i Spec Change Log.
  - Verifisert: `npm test` 434 grønne, `tsc` og `npm run build` uten feil, og `huskesjekk.mjs` 64 sjekker uten feil. Endringen er ikke reviewet på nytt av de tre reviewerne.
- **PR:** Fredrik ba om push og PR. Grenen er pushet, og [PR #20](https://github.com/IBE160-2026/G01-ervik-kristiansen/pull/20) «Story 2.10: husket anlegg» er opprettet mot main. Den er ikke flettet.
- **De to åpne punktene:** Fredrik ba om å gjøre dem.
  - README-sjekklisten: commit `24f1c56` la til delen «Sjekkliste» med 14 kontroller for husket anlegg, som Story 2.11 bygger videre på. Den er pushet til PR #20.
  - Firefox og Safari: ingen av dem er installert, og Safari finnes ikke for Windows. Fredrik valgte Playwright i scratchpad, utenfor repoet. `playwright@1.59.1` er installert der. Firefox var lastet ned og WebKit ikke ferdig da Fredrik lukket PC-en. Sjekkskriptet `pw/husk-pw.mjs` i scratchpad er skrevet, men ikke kjørt.

### Åpne punkter
- ~~Story 2.11: legg samspillet med husket anlegg i README-sjekklisten.~~ Løst 2026-12-03 i `24f1c56`.
- Sjekk husket anlegg i Firefox og Safari, særlig navigasjonstypen fra `performance`. Bare Chrome er sjekket. Gjenstår: fullfør `npx playwright install firefox webkit` med `PLAYWRIGHT_BROWSERS_PATH` i scratchpad, start serveren og kjør `husk-pw.mjs`. Ekte Safari krever iPhone eller Mac.
- ~~Fredrik: avgjør om logoen og «Bytt anlegg» åpnet i ny fane skal gi forsiden.~~ Løst 2026-12-03 i `2687f45`: de gir forsiden.

## 2026-12-05 kl. 13:43 — Fredrik Ervik

### Oppgave
Oppfølging etter flettingen av PR #20: sett 2.10 til done og sjekk husket anlegg i Firefox (åpent punkt fra 2026-12-03). Fredrik: «la webkit være kjør bare firefox».

### Plan
- `7cb27a1` setter 2.10 til done i sprint-status, på grenen for 2.11.
- `pw/husk-pw.mjs` i scratchpad kjøres med Playwright og Firefox mot bygget lokalt.

### Resultat
- PR #20 er flettet til main som `0ff89b1` (2026-12-04 kl. 08:45). `7cb27a1` setter 2.10 til done.
- **Vercel:** `0ff89b1` har ingen status, deploy eller check-run, mens flettingene av PR #17–#19 fikk status innen omtrent ett minutt. Produksjonen kjører fortsatt bygget uten 2.10.
- **Firefox:** 67 av 69 sjekker OK. De to andre:
  - Firefox erstatter `about:blank` i historikken, så tilbake fra det første anlegget gir ikke `about:blank`. Forventningen i skriptet var Chrome-spesifikk, og kravet holder.
  - `page.reload` i Playwright gir navigasjonstypen `navigate` i Firefox, ikke `reload`. Siden sendte likevel riktig videre. En ekte F5 i Firefox er ikke prøvd.
- WebKit er utelatt. Ekte Safari krever iPhone eller Mac.
- Story 2.11 fortsetter i [974-…-story-2-11-sjekkliste-og-tilgjengelighetskontroll-marin.md](974-2026-12-05-13-43-59-story-2-11-sjekkliste-og-tilgjengelighetskontroll-marin.md).

### Åpne punkter
- Vercel har ikke bygget `0ff89b1`, så produksjonen mangler 2.10.
- Husket anlegg: prøv en ekte F5 i Firefox, og sjekk i Safari.
