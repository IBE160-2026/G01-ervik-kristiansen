---
title: 'Story 3.3: Opplastingssiden'
type: 'feature'
created: '2026-12-08'
status: 'done'
route: 'dispatch'
baseline_commit: '5d3f8ef1abb56580323cfd0d0f84287ffc52be3b'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-3-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Kari kan ikke laste opp egne tall. Det finnes ingen side og ingen lenke til den, selv om `POST /api/opplasting` er bygd (3.2).

**Approach:** Ny side `/opplasting/` med filfelt, feilmelding, anleggsvalg og områdevalg etter UX-DR24–UX-DR27, og lenken «Last opp egne tall» i toppfeltet på alle sider. Fila sendes rå gjennom `frontend/src/api/`. Det som skjer etter «Vis prognose» med gyldige valg, hører til 3.4.

## Boundaries & Constraints

**Always:**
- **Toppfeltet** har «Last opp egne tall» til `/opplasting/` på alle sider, også forsiden, på desktop og mobil. Trykkflaten er minst 44px, og på `/opplasting/` har lenken `aria-current="page"`.
- **Siden**, ovenfra: H1 «Last opp egne tall», feilboksen når fila har feil, etiketten «Fil», hjelpeteksten «Excel-uttrekk fra BarentsWatch.» og knappen «Velg fil» med filnavnet. Under kommer `role="status"`-regionen, som finnes fra start, deretter «Velg anlegg», området, «Vis prognose» og lagringsnotisen.
- **Filfeltet** er et ekte `<input type="file" accept=".xlsx">` med `aria-describedby` til hjelpeteksten. Hjelpeteksten og `accept` nevner bare Excel, fordi CSV ikke er bygd.
- **Fil over 4 MB** (4 × 1024 × 1024 byte) sendes ikke. Den vises som en filfeil med «Fila er større enn 4 MB. Last ned bare ditt eget anlegg fra BarentsWatch og prøv igjen.» fra `tekster.ts`.
- **Mens fila leses:**
  - «Leser fila …» står i statusregionen.
  - «Vis prognose» vises deaktivert, med hvit flate, kant i `border-strong` og tekst i `ink-secondary`.
  - En ny fil erstatter resultatet og avbryter en lesing som pågår.
- **Feilboksen** er hvit med 2px kant i `ink`, uten statusrødt.
  - Overskriften er «Fila har N feil. Marin har ikke laget noen prognose.», med N = `antall_feil`, og feilene står én per linje.
  - Er det flere enn 20 feil, står «… og N feil til. Rett feilene over og se etter samme feil i resten av fila.».
  - Overskriften får fokus. Filfeltet får `aria-invalid="true"` og `aria-describedby` også til boksen. `role="alert"` brukes ikke.
  - Bare boksen og filvelgeren vises.
- **«Velg anlegg»** vises bare når fila har flere anlegg. Radioknappene har ikke noe forhåndsvalg og samme radoppsett som treflisten (`formatNavn`, `formatSted`).
- **Området** gjelder det valgte anlegget, og står ikke før et anlegg er valgt.
  - Med `omrade_utledet` står `omrade_tekst` som vanlig tekst.
  - Ellers står radioknappene sør og nord uten forhåndsvalg, med hjelpeteksten «Nord: Nordland, Troms og Finnmark. Sør: alle andre fylker.».
  - Områdevalget beholdes ved en ny fil av samme type i samme økt.
  - Områdevalget beholdes også når Kari bytter anlegg i samme fil (avgjort 2026-12-08 etter review).
- **«Vis prognose» med gyldige valg** gjør ingenting i 3.3 (avgjort 2026-12-08). Story 3.4 kobler knappen til `opplastetData` og detaljsiden.
- **Områdevalget** har overskriften «Velg område» og knappene «Sør» og «Nord» (avgjort 2026-12-08).
- **«Vis prognose» uten valg:**
  - Feilteksten står under gruppens overskrift: «Velg ett av anleggene i fila.» / «Velg område: sør eller nord.».
  - Gruppen får `aria-invalid` og 2px kant i `ink`, og fokus går til første radioknapp i første gruppe med feil.
  - Teksten forsvinner når et valg er gjort.
- **Fokus etter en fil uten feil**, både den første og en rettet fil (avgjort 2026-12-08 etter review, så skjermleserbrukere merker at valgene har kommet):
  - til overskriften «Velg anlegg» ved flere anlegg;
  - ellers til første radioknapp i områdevalget;
  - ellers til «Vis prognose», som har «Område: …»-linja i `aria-describedby`.
- **Radioradene** er klikkbare over hele raden og minst 44px høye.
- **«Vis prognose»** vises ikke før en fil er valgt, og heller ikke ved feil. Den er deaktivert mens fila leses og aktiv når fila er lest uten feil. Det finnes ingen tekst for «ingen fil valgt».
- **Svar som ikke er 200**, nettverksfeil eller tidsavbrudd: `tekster.feil.ikkeSvar` står i statusregionen der «Leser fila …» stod, som ved søk og på detaljsiden, uten fokus. Kari velger fila på nytt.
- **Lagringsnotisen:** «Fila lagres ikke. Tallene forsvinner når du går bort fra prognosen for dem, lukker fanen eller laster opp en ny fil.».
- **Fanetittelen** er «Last opp egne tall – Marin».

**Never:**
- Ingen `opplastetData`, ingen navigering til `/anlegg/?opplastet=1` og ingen `POST /api/prognose` (3.4). Ingen CSV (3.5).
- Ingen nettleserlagring, ingen `role="alert"` og ingen nye pakker. Bygget er fortsatt statisk. Backend endres ikke.
- Dra-og-slipp er ikke med.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Ett anlegg med fylke | svar med 1 anlegg, `sor` | ingen «Velg anlegg», «Område: Trøndelag – grense som for sør», «Vis prognose» | N/A |
| Ett anlegg uten fylke | `omrade_utledet: null` | radioknappene sør og nord uten valg | N/A |
| Flere anlegg | 3 anlegg | «Velg anlegg» med 3 rader uten valg, og intet område før valget | N/A |
| Mangler valg | flere anlegg, ingen valgt, «Vis prognose» | — | «Velg ett av anleggene i fila.», fokus på første anleggsrad |
| Mangler område | anlegg uten fylke valgt, «Vis prognose» | — | «Velg område: sør eller nord.», fokus på «Sør» |
| Feil i fila | `antall_feil: 1` | boksen med «Fila har 1 feil. …» og linja, fokus på overskriften | ingen valg og ingen knapp |
| Mange feil | 20 i `feil`, `antall_feil: 25` | 20 linjer og «… og 5 feil til. …» | N/A |
| For stor fil | `size` 4 194 305 | ingen forespørsel, boksen med 4 MB-meldingen | N/A |
| Rettet fil | feil, så svar med 3 anlegg | boksen borte, fokus på «Velg anlegg» | N/A |
| Første fil | ingen fil før, svar med 1 anlegg med fylke | fokus på «Vis prognose» | N/A |
| Ny fil | resultat vises, ny fil velges | resultatet borte, «Leser fila …», knappen deaktivert, forrige kall avbrutt | N/A |
| Områdevalg beholdes | «Nord» valgt, ny xlsx uten fylke | «Nord» er valgt | N/A |
| Serverfeil | 500, nettverksfeil eller tidsavbrudd | — | `tekster.feil.ikkeSvar` i statusregionen, ingen knapp |
| Ingen fil ennå | siden åpnet | H1, filfeltet, tom statusregion, lagringsnotisen, ingen «Vis prognose» | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/components/Toppfelt.tsx` -- `LENKE`, `forside`. Lenken legges til, og en egenskap gir `aria-current`.
- `frontend/src/components/Treffliste.tsx` -- radoppsettet og klassene som anleggsvalget gjenbruker.
- `frontend/src/components/knapp.ts` -- `primarknapp` og `sekundarknapp`. Den deaktiverte varianten mangler.
- `frontend/src/components/Sokeskjema.tsx` -- mønster for etikett, felt og `'use client'`.
- `frontend/src/api/klient.ts` -- `hentJson` kan bare GET, med `TIDSGRENSE_MS` på 20 s. `fetch` brukes bare i `src/api/`.
- `frontend/src/api/anlegg.ts` -- mønster for en fil per rute.
- `frontend/src/api/typer.ts` -- `Opplastingssvar`, `OpplastetAnlegg`, `Feil` og `Omradekode` finnes.
- `frontend/src/lib/format.ts` -- `formatNavn` og `formatSted`.
- `frontend/src/lib/detaljutfall.ts` -- mønster for ren tilstandslogikk som testes uten DOM.
- `frontend/src/tekster.ts` -- de faste tekstene. Nye står under `opplasting` og `toppfelt`.
- `frontend/src/app/anlegg/page.tsx` -- mønster for sidene (`<title>`, `Toppfelt`, `main`).
- `frontend/src/app/globals.css` -- tokens fra DESIGN.md, kontrollert av `tests/tokens.test.ts`. Det trengs ingen nye tokens (`border-2`, `border-ink`).
- `frontend/tests/detaljside.test.tsx` (`renderToStaticMarkup`) og `husketkobling.test.tsx` (komponenter kalt som funksjoner) -- testmønstrene uten DOM.
- `backend/src/marin/kilder/opplasting.py` -- `MAKS_STORRELSE` og `FOR_STOR`, som frontend speiler.

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/tekster.ts` -- `toppfelt.lastOpp` og `opplasting`: overskrift, etikett, hjelpetekst, «Velg fil», «Leser fila …», feiloverskrift, resten-linja, gruppene, feiltekstene, «Vis prognose», lagringsnotisen og 4 MB-meldingen -- AD-2
- [x] `frontend/src/components/Toppfelt.tsx` -- lenken på alle sider og `aria-current` på opplastingssiden -- UX-DR4
- [x] `frontend/src/api/klient.ts` og `frontend/src/api/opplasting.ts` (ny) -- `hentJson` får et valgfritt tredje argument (`method`, `headers`, `body`, tidsgrense), og GET er uendret. `lastOpp(fil, signal)` sender `POST /api/opplasting?filnavn=…` med fila som `application/octet-stream` og en tidsgrense på 60 s -- AD-4
- [x] `frontend/src/lib/opplastingsutfall.ts` (ny) -- ren logikk: størrelsessjekk, feillinjer og resten, hvilke grupper som vises, sjekk av valg, fokusmål etter svar, filtype og når områdevalget beholdes -- testbar uten DOM
- [x] `frontend/src/components/knapp.ts` -- deaktivert utseende for knappene (DESIGN.md) -- UX-DR25
- [x] `frontend/src/components/Opplastingsskjema.tsx` (ny) -- klientkomponenten med tilstand, henting, avbrudd og fokus, og en ren visningsdel som tegnes fra tilstanden -- UX-DR24–27
- [x] `frontend/src/app/opplasting/page.tsx` (ny) -- siden -- FR22–FR24
- [x] `frontend/tests/` -- `opplastingsutfall.test.ts`, `opplasting.test.ts` (API), `opplastingsside.test.tsx` (markup per rad i matrisen) og en test for lenken i toppfeltet -- matrisen. Etter review også `opplastingskobling.test.tsx` (koblingen i komponenten, som `husketkobling.test.tsx`)

**Acceptance Criteria:**
- Given `npm run build`, when bygget lages, then finnes `out/opplasting/index.html` med H1, filfeltet, statusregionen og lagringsnotisen, og bygget er statisk.
- Given filfeltet, when markupen leses, then har `<input type="file">` etiketten «Fil» og `aria-describedby` til hjelpeteksten, og ingen side har `role="alert"`.
- Given toppfeltet på forsiden, detaljsiden og opplastingssiden, when det tegnes, then har det lenken til `/opplasting/`, og den er minst `target-min` høy.
- Given en ekte nettleser mot `npm run build` og backend, when sjekklisten i Verification kjøres, then stemmer fokus, tastatur, 320px og 200 % tekst.

## Implementation Notes

- **Bygget i hovedøkta** etter Fredriks valg, uten underagent, som i 3.1 og 3.2.
- **Fokusringen på «Velg fil»** står som en grunnregel i `globals.css`: `input[type="file"]:focus-visible + label`. `peer-focus-visible:outline-2` stoppes av `egne-verdier.test.ts`, og ringen er da definert ett sted.
- **Vekt 700** i feiloverskriften (`font-[700]`) står som et unntak med begrunnelse i `egne-verdier.test.ts`, slik testen ber om for nye egne verdier. Eksempelet testen bruker for vekter, er endret fra `font-[700]` til `font-[800]`.
- **Fokus i områdevalget:** etter en fil uten feil går fokus til den valgte radioknappen når områdevalget er beholdt, ellers til «Sør». En radiogruppe har den valgte knappen som tabstopp. Ved «Vis prognose» uten område er ingen valgt, så fokus går til «Sør» som i speken.
- **Filnavnet** er verdien til filfeltet, som nettleseren gir skjermleseren. Feltet tømmes ved klikk, før dialogen åpnes, og ikke etter valget, så nettleseren ikke sier «Ingen fil valgt» (BH4 i review). Filnavnet står derfor ikke i `aria-describedby`.
- **Radiogruppene** er `<fieldset role="radiogroup">` med `aria-labelledby` til overskriften, fordi `aria-invalid` ikke er gyldig på rollen `group`.
- **`Treffliste`** eksporterer klassene for radene (`RAD`, `RADNAVN`, `RADSTED`, `RADLISTE`, `RADPUNKT`), så anleggsvalget har samme radoppsett. Treflisten ser ut som før.
- **Nettleserskriptet** `s33/sjekk.mjs` i scratchpad kjørte Chrome via DevTools-protokollen mot bygget servert av uvicorn, før review. Det ga 80 av 80 sjekker OK:
  - fokus, tastatur og tabrekkefølge;
  - lesing med forsinkelse, avbrudd og serverfeil;
  - 4 MB, 25 feil og områdevalget som beholdes;
  - lenken i toppfeltet på fire sider ved 1080 og 375 px;
  - ingen vannrett rulling ved 320 px.
- **Etter review** er skriptet skrevet om til Playwright 1.59 (`s33/sjekk-pw.mjs`), som i 2.11, og kjørt i Chrome 158 og Firefox 148. Det ga 85 av 85 sjekker i Chrome og 84 av 84 i Firefox. Filene velges gjennom den ekte fildialogen, så tømmingen ved klikk blir prøvd. Nye sjekker:
  - fokus til «Velg anlegg» etter den første fila;
  - feltet beholder fila, og den samme fila sendes igjen;
  - kanten står på rammen rundt gruppen med overskriften inni;
  - `role="list"` på feillista;
  - i Chrome: filfeltet har navnet «Fil Velg fil» og filnavnet som verdi i tilgjengelighetstreet.
- **Firefox** er pakket ut fra Playwrights egen zip, fordi `playwright install` hang under utpakkingen med Node 26, som i 2.11. Skriptet og nettleseren ligger utenfor repoet.
- **200 % tekst:** tekststørrelsene er i px, så 200 % betyr zoom. 320 px dekker zoom på 400 % av 1280 px.

## Spec Change Log

## Review Triage Log

Blind Hunter (BH), Edge Case Hunter (ECH) og Verification Gap (VG), 2026-12-08. 23 funn (14 + 7 + 2), 19 rader etter sammenslåing av like funn. Hovedøkta kontrollerte påstandene mot koden og i tilgjengelighetstreet i Chrome. Fredrik avgjorde to spørsmål om intensjonen, om fokus etter den første fila og om områdevalget når anlegget byttes. Beslutningene er skrevet inn med dato i den låste delen og kodet direkte, som ISO-året i 3.2.

| # | Funn | Dom | Begrunnelse | Rute |
|---|------|-----|-------------|------|
| VG1, BH7 | Ingen test kjører koblingen i `Opplastingsskjema`: sendingen, `send: false` over 4 MB, svar og feil fra opplasteren, fokuseffekten og handlingene i visningen. Nettleserskriptet ligger utenfor repoet, og Firefox er ikke kjørt | medium | Riktig: `npm test` besto selv om `opplaster.current?.send(fil)` var fjernet. Nye pakker som jsdom er utelukket, men `husketkobling.test.tsx` viser en måte uten DOM. | patch: `tests/opplastingskobling.test.tsx`; Firefox kjørt med Playwright i scratchpad, som 2.11 |
| VG2 | Ingen test sjekker at fokus går til «Nord» når områdevalget er beholdt | low | Riktig: alle testene besto med `return ider.sor` i `fokusId`. | patch: test i «rettet fil» |
| BH1 | Kanten ved feil står på `fieldset`, så `legend` tegnes oppå kanten | low | Riktig: nettleseren legger `legend` over toppkanten til `fieldset` og lager et brudd i linja. | patch: kanten og innrykket står på en `div` rundt |
| BH2, ECH4 | Et svar med 0 feil og ingen anlegg gir «Fila har 0 feil» over en tom liste | false | `kilder/opplasting.py`, linje 46–47, gir alltid `INGEN_RADER` når fila er uten feil og uten anlegg, så API-et sender aldri det svaret. | avvist |
| BH3, ECH6 | Etter den første fila uten feil får ikke skjermleseren vite at valgene er kommet: statusregionen blir tom, og fokus blir stående | medium | Riktig. Den låste delen nevnte bare en rettet fil. Fredrik avgjorde 2026-12-08: fokus går til neste steg også etter den første fila. | patch: `medSvar` flytter fokus etter hvert svar uten feil, og `haddeFeil` er fjernet; den låste delen og matrisen er oppdatert |
| BH4 | Feltet tømmes etter valget, så nettleseren sier «Ingen fil valgt» ved siden av filnavnet | medium | Bekreftet i tilgjengelighetstreet i Chrome: verdien var «Ingen fil valgt», og filnavnet kom bare som beskrivelse. | patch: feltet tømmes ved klikk, før dialogen åpnes, og filnavnet er tatt ut av `aria-describedby` |
| BH5, ECH5 | Områdevalget for ett anlegg følger med når Kari bytter til et annet anlegg i samme fil | low | Riktig, men «Nord» står synlig valgt og kan endres. Fredrik avgjorde 2026-12-08 at valget skal beholdes. | avvist: ønsket oppførsel, skrevet inn i den låste delen og testet |
| BH6 | Doc-kommentaren kaller modulen rene funksjoner, men `lagOpplaster` sender fila | low | Riktig om kommentaren. `detaljutfall.ts` har samme oppdeling med `hentAnleggsvar`, så en flytting ville bare endret testene. | patch: kommentaren sier at `lagOpplaster` er unntaket |
| BH8 | Avbruddstesten godtar enhver avvisning, og nettverksfeil og tidsavbrudd i opplasteren er ikke testet | low | Riktig: `.rejects.toBeDefined()` godtar også `TimeoutError`. | patch: testen krever `AbortError`, og opplasteren har tester for nettverksfeil og tidsavbrudd |
| BH9 | Testen av 4 MB-grensen leser Python-linjene ordrett | low | Riktig, men testen feiler høylytt hvis linjene skrives om, og backend har ingen formaterer. Rettingen er en ny delt datafil. | avvist |
| BH10 | `accept=".xlsx"` uten MIME-type kan skjule fila i enkelte filvelgere på Android | maybe-false | Ikke prøvd på Android. Avgjøres ved å velge en xlsx-fil fra Filer og fra Google Disk på en Android-telefon. | utsatt (medium hvis sant) |
| BH11 | README-sjekklisten mangler opplastingssiden, og raden for Tab er utdatert | low | Riktig: «Last opp egne tall» er et nytt tabstopp på alle sider. | patch: underpunkt i Tab-raden og en åpen rad for opplastingssiden |
| BH12 | Doc-kommentaren i `Toppfelt` sier at «bare» «Søk / bytt» står på mobil | low | Riktig. | patch |
| BH13 | Klassene for radene eksporteres fra komponentfila `Treffliste.tsx` | false | Ingen navngitt skade: `Treffliste.tsx` har ikke `'use client'`, og klassene har fortsatt én kilde. | avvist |
| BH14 | Lista i feilboksen kan miste listerollen i Safari | low | Riktig for WebKit når lista har `list-style: none`. | patch: `role="list"` |
| ECH1 | En fil som velges før effekten har laget opplasteren, sendes ikke | low | Bare mulig i millisekundene mellom hydrering og effekten. Rettingen er ny logikk ved oppstart. | avvist |
| ECH2 | Et filnavn med en ensom surrogat får `encodeURIComponent` til å kaste, og siden blir stående på «Leser fila …» | low | Riktig, men sjeldent. Den direkte rettingen er `async` på `lastOpp`, så feilen blir et avvist løfte og gir `ikkeSvar`. | patch, med test |
| ECH3 | Et 200-svar uten `anlegg` eller `feil` får `medSvar` til å kaste | false | Ruta har returtypen `Opplastingssvar`, som FastAPI bruker som svarmodell, så begge listene er alltid med. | avvist |
| ECH7 | `tidsgrense` 0, negativ eller for stor gir tidsavbrudd med en gang | false | Bare konstantene `TIDSGRENSE_MS` og `OPPLASTING_TIDSGRENSE_MS` sendes inn. | avvist |

## Design Notes

- **Filfeltet:** `<input type="file">` er visuelt skjult (`sr-only`), men har fortsatt fokus og står i tabrekkefølgen.
  - «Velg fil» er en `<label htmlFor>` med utseendet til `sekundarknapp`. Den står rett etter feltet, og fokusringen vises på den med en grunnregel i `globals.css`.
  - Navnet er `aria-labelledby` til «Fil» og «Velg fil», så begge de synlige tekstene er med (WCAG 2.5.3).
  - Knappeteksten i nettleserens egen filknapp kan ikke styres, derfor denne løsningen.
- **Samme fil på nytt:** `input.value` tømmes ved klikk, før dialogen åpnes, så `change` kommer også når Kari velger den samme, rettede fila igjen. Etter valget beholder feltet fila. Filnavnet står også i tilstanden.
- **Tidsgrense på 60 s for opplasting:** en fil på 4,1 MB tok 11 s på Vercel (3.2). En treg mobilforbindelse trenger mer enn 20 s for å sende 4 MB.
- **Tilstanden** står i `opplastingsutfall.ts` som rene funksjoner, med `lagOpplaster` som eneste unntak. Komponenten holder bare tilstand, henting og fokus. Testene tegner visningen med `renderToStaticMarkup` for hver tilstand, som `detaljside.test.tsx`.

## Verification

**Commands:**
- `cd frontend && npm test` -- expected: alle består
- `cd frontend && npx tsc --noEmit && npm run build` -- expected: ingen feil, `out/opplasting/index.html` finnes
- `cd backend && uv run python -m pytest -q` -- expected: alle består (backend er uendret)

**Manual checks:**
- Nettleserskript i scratchpad mot bygget servert av FastAPI, i Chrome og Firefox:
  - filene i `backend/tests/data/opplasting/`;
  - fokus etter feil, etter rettet fil og etter manglende valg;
  - tastatur gjennom filfelt og radioknapper;
  - ingen vannrett rulling ved 320px og 200 % tekst;
  - lenken i toppfeltet på alle sider.
