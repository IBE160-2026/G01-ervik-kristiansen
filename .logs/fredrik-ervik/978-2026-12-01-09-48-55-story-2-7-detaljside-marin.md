# Story 2.7: detaljside med statusboks og ukestabell (Marin)

## 2026-12-01 kl. 09:48 — Fredrik Ervik

### Oppgave
Fortsette der forrige økt slapp: flette PR #16 (2.6b) og bygge Story 2.7, så Kari ser status, lusetall og usikkerhetstekst på detaljsiden. Sidene skulle også få egne fanetitler.

### Plan
- Plandokument: [spec-2-7](../../_bmad-output/implementation-artifacts/spec-2-7-detaljside-med-statusboks-og-ukestabell.md), godkjent av Fredrik («Godkjenn og fortsett»).
- Valg fra Fredrik: melding og «Prøv igjen» ved feil, specen beholdes hel, hovedøkten bygger selv og tre reviewere leser.
- Bygge, kontrollere i Chrome, la Blind Hunter, Edge Case Hunter og Verification Gap lese diffen, rette og committe.

### Resultat
- PR #16 er flettet (`7a9c0f7`). Produksjonen er sjekket for 10181, 10050 og 10147.
- Story 2.7 er committet lokalt som `abd41a5` på `story/2-7-detaljside-med-statusboks-og-ukestabell`. Sprintstatus: `review`.
- Reviewen ga 31 funn, alle i triageloggen i specen. Viktigst: fanetittelen tapte et kappløp mot Next og kunne bli stående på «Anlegg – Marin», med en ekstra tittel igjen på forsiden. Gjenskapt og rettet med `<title>` på hver side i stedet for `metadata` og `document.title`. Design Notes i specen er rettet, den låste delen er ikke endret. Koden ble ikke tilbakestilt og bygget på nytt, slik malen sier, og reviewerne har ikke lest rettingene.
- Testhullene er tettet: `hentDetaljer` og `Detaljvisning` er skilt ut, og fire nye testfiler er lagt til.
- Verifisert: `npm test` 225 bestått (138 før storyen), `npx tsc --noEmit` og `npm run build` uten feil, `uv run pytest` 1 028 bestått, 265 sjekker i Chrome uten feil, riktig tittel i 36 av 36 runder, og 20 av 20 mutasjoner fanget.
- Feil underveis: hovedøkten kjørte `git checkout` på `klient.ts` og `sokeutfall.ts` og fjernet egne, ukommitterte endringer. De er lagt tilbake fra den lagrede diffen og kontrollert like. `aspect-square` på symbolsirkelen ble prøvd og tatt ut igjen, fordi symbolet vokste ut av sirkelen.
- Lukket i `issues.md`: egne fanetitler (2.7).

#### Etter sluttoppsummeringen: beslutninger og PR
- Fredrik: alle kall skal ha tidsgrense (lengden var opp til økten), skjermleseren skal høre navnet på anlegget, og grenen skal pushes med PR.
- `17388a7`: 20 sekunder per kall i `hentJson`, også for søket. Bare `signal.aborted` avgjør om et kall er avbrutt. Tittelen på detaljsiden er live. Den låste delen av specen er oppdatert med beslutningene.
- Verifisert: `npm test` 232 bestått, `npx tsc --noEmit` og bygget uten feil, de 265 sjekkene i Chrome på nytt, og 17 nye mot en tjener som tier. Av backendtestene ble bare `test_api_statisk.py` kjørt på nytt (21 bestått). Mutasjonene er ikke kjørt på nytt, og reviewerne har ikke lest commiten.
- Pushet, og [PR #17](https://github.com/IBE160-2026/G01-ervik-kristiansen/pull/17) er laget, ikke flettet. Vercel er grønn. På forhåndsvisningen gir forsiden, detaljsiden, 404-siden og API-et riktige statuser, titler og svar.
- Lukket i `issues.md`: tidsgrensen, `AbortError`, navnet til skjermleser og kontrollen på forhåndsvisningen (erstattet av punktet om nettleser).

### Åpne punkter
- Sjekk detaljsiden på forhåndsvisningen eller i produksjon i en nettleser. Bare svarene fra serveren er kontrollert på Vercel (statuser, fanetitler i HTML-en og API-et).
- Prøv detaljsiden med en ekte skjermleser: navnet på anlegget og så statusteksten skal leses opp.
- Fredrik: avgjør om EXPERIENCE.md skal si at tittelen på detaljsiden er live. Specen for 2.7 holder planleggingsdokumentene utenfor.
- Fokus ved «Prøv igjen» er ikke testet automatisk, det krever et DOM-miljø som jsdom (`deferred-work.md`).
- Story 2.8: forklaringen ved «ingen ny telling» nevner grafen, som ikke finnes på siden før 2.8.
