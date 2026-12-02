---
title: 'Story 2.8: Trendgraf'
type: 'feature'
created: '2026-12-01'
status: 'done'
route: 'dispatch'
baseline_commit: '9445a3bb2caaedb0f670f892642bc1da31cf56bb'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-Marin-2026-11-11/DESIGN.md'
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-Marin-2026-11-11/mockups/key-detaljside.html'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Detaljsiden viser status og tabell, men ikke om og hvor trenden møter grensen (FR16, FR20a, UX-DR15–18). Forklaringen ved «ingen ny telling» viser til en graf som ikke finnes.

**Approach:** `TrendGraf` tegner `Detaljsvar.graf` som SVG mellom statusboksen og ukestabellen, under overskriften «Lusetall og trend», med tegnforklaring og tekstoppsummeringen fra API-et som figurtekst.

## Boundaries & Constraints

**Always:**
- Bare verdiene fra API-et tegnes. Frontend regner bare om til plassering og velger akseskala. Uker etter analyseuka uten `malt` er ikke «ikke telt».
- **Utseende** etter DESIGN.md `trend-graph` og skissen: rutenett, målte punkter i aksent med hvit kant, linje bare mellom tellinger i uker etter hverandre, hule punkter på x-aksen, trend heltrukken til analyseuka og stiplet etter, grense 2px, prikket analyseukelinje og analyseuka i fet.
- **«ikke telt»:** én etikett per sammenhengende gruppe, over de hule punktene.
- **Grensen:** trapp med steg midt mellom ukene. Hver grenseverdi har én etikett, for eksempel «Grense 0,5».
- **«Prognose →»** vises bare når det finnes trend. Den prikkede linja vises alltid.
- **Kryssing (beslutning, Fredrik 2026-11-30):** punktet står på trendlinja i `kryssing.uke`, med loddrett linje til x-aksen i statusens kantfarge. Etiketten viser `kryssing.tekst` uendret, med symbolet i statusens symbolfarge.
- **Y-aksen:** fra 0,0 til minst 0,6, med steg 0,2. Når verdiene går over 1,0, velges steg 0,5, 1, 2 eller 5, så aksen har høyst 5 steg.
- **X-aksen:** ukenumrene. På mobil annenhver uke, alltid med analyseuka. Under står «Uke (2026)», eller «Uke (2025–2026)» ved årsskiftet.
- **Tekst:** all tekst i grafen er HTML i `chart-label`, aldri SVG-tekst. Minst 13 CSS-px, og den følger tekstzoom. Ingen vannrett rulling ved 320px, 200 % tekst og 400 % zoom.
- **Tegnforklaring:** «Målt lusetall», «Trend (stiplet = prognose)» og «Grense per uke». Uten trend faller trendoppføringen bort. Ved ukjent område står «Grensen er ukjent» i stedet for grenseoppføringen.
- **Skjermleser:** grafen er ett element med `role="img"`, navngitt av overskriften og beskrevet av figurteksten (`aria-describedby`). SVG-en er `aria-hidden`. Ingen interaktive elementer.
- Faste tekster bare i `tekster.ts`, og bare tokenklasser.

**Never:**
- Ikke analyseukevelger (2.9), husket anlegg (2.10) eller opplastede data (Epic 3).
- Ingen nye pakker. Ingen endring i backend, `openapi.json`, `schema.ts`, `globals.css` eller planleggingsdokumentene.
- Ingen fulle statusflater, ingen animasjon, ingen måling av bredde i JavaScript.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| T5, uke 34 | følg med | 5 punkter, trend uke 30–40, flat grense 0,5, gul markør med mørk kant | N/A |
| T6, uke 14 | varsel | Trapp: 0,5 til og med uke 15, 0,2 i uke 16–20. Begge etikettene | N/A |
| T8, uke 40 | `malt = null` i 37 og 39 | To hule punkter og to «ikke telt», ingen verdi 0 | N/A |
| Telt null | `malt = 0` | Fylt punkt på 0, ikke hult | N/A |
| T11, uke 30 | brudd nå | Punkter i uke 29 og 30 og grense, uten trend, «Prognose →» og markør | N/A |
| T7 | ukjent område | Punkter uten grenselinje, «Grensen er ukjent» | N/A |
| Ingen telling | alle `malt = null` | Grense og hule punkter med én etikett | N/A |
| Grensen opp igjen | 3 trinn | To etiketter: 0,5 og 0,2 | N/A |
| Høye tall | verdi 8,3 | Steg 2, toppen 10 | N/A |
| Årsskifte | uke 50–8 | «Uke (2025–2026)» | N/A |
| Trend over grensen før a + 1 | 12022, uke 42 | Markøren i uke 43, på trendlinja | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/components/Detaljer.tsx` -- `Detaljvisning`: grafen inn mellom `Statusboks` og `Ukestabell`.
- `frontend/src/components/Ukestabell.tsx` -- mønsteret for `h2` med `useId` og avstander.
- `frontend/src/components/Statusboks.tsx` -- `STILER` per `farge`. Gjenbrukes ikke, for fargene i grafen er bare kant og symbol.
- `frontend/src/lib/format.ts` -- `formatLus` har to desimaler. Aksen og grensen trenger én.
- `frontend/src/tekster.ts` -- alle faste tekster.
- `frontend/src/api/typer.ts` -- `Graf`, `Grafpunkt`, `Kryssing`. Uendret.
- `frontend/tests/egne-verdier.test.ts` -- forbyr px, rem, hakeparenteser og `stroke-2`. SVG-attributter med tall, prosent i `style`, `aspect-3/2` og `<b>` går gjennom.
- `backend/tests/data/api_t5_t12.json` -- tellingene i T5–T12.

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/lib/graf.ts` og test -- rene funksjoner fra `Graf` og analyseuka til plassering i prosent: skala, punkter, linjestykker, trapp, etiketter og kryssing.
- [x] `frontend/src/lib/format.ts` og test -- tall med én desimal, for aksen og grensen.
- [x] `frontend/src/tekster.ts` -- grafens faste tekster.
- [x] `frontend/src/components/TrendGraf.tsx` og test -- grafen, tegnforklaringen og figurteksten.
- [x] `frontend/src/components/Detaljer.tsx` og test -- plasseringen på siden.
- [x] `README.md` -- setningen om hva frontendtestene sjekker.

**Acceptance Criteria:**
- Gitt bygget servert med uvicorn, når detaljsiden åpnes ved 320, 600 og 1280px, så er all tekst i grafen minst 13px, ingen etikett går ut av siden, og det er ingen vannrett rulling.
- Gitt 200 % tekst, når grafen vises, så er teksten dobbelt så stor.
- Gitt tilgjengelighetstreet, så er grafen ett bilde med navnet «Lusetall og trend» og oppsummeringen som beskrivelse, og figurteksten er synlig.
- Gitt 1280 × 720, så er hele statusboksen fortsatt synlig uten rulling.

## Implementation Notes

Valg som specen ikke bestemmer:

- **Grenseetiketten** står sist på delen og over linja (skissen). Er punkter, linjer eller etikettene nederst i veien, flyttes den til starten av delen eller under linja (`etikettplass`). Skissen flytter den også ved sen kryssing.
- **Kryssingsetiketten** står nederst, men over markøren når markøren er under 25 % av y-aksen (2 av 13 068 svar).
- **«ikke telt»** er høyst tre uker bred på mobil og to på desktop, og annenhver er hevet på mobil. Den begynner ved venstre kant i den første uka, og slutter ved analyseuka når kryssingsetiketten står på den andre siden (siste telling i uka før).
- **Høyden** er sideforholdet 3:2 på mobil og 8:3 på desktop, fordi DESIGN.md ikke har høydetoken, og minst 9 tekstlinjer. `lh` følger `chart-label`, og verdivakten forbyr den ikke.
- **Trendlinja (beslutning 2026-12-02, Fredrik):** heltrukken til analyseuka og stiplet etter, slik den låste delen sier, også når siste telling er i uka før analyseuka (153 av 13 068 svar). DESIGN.md og UX-DR15 sier «gjennom vinduet», som da slutter uka før. Specen gjelder.
- **«Prognose →»** står over plottet, ikke inne i det, så den ikke dekker «Grense 0,5» på en skala til 0,6.

Målt over 13 068 ekte svar (hver 8. uke, alle anlegg) ved 320px og vanlig tekst, etter review: en grenseetikett treffer et målt punkt i 87, et trappetrinn i 116 og markøren i 16 svar, og «ikke telt» treffer et målt punkt i 32. På desktop er tallene 19, 104, 7 og 0. Kryssingsetiketten dekker aldri «ikke telt» eller et målt punkt.

Kjente begrensninger: ved 200 % tekst kan grense- og kryssingsetiketten ligge over hverandre når grensen er lav på aksen (11971 uke 10 og 13837 uke 2, 2026, og 12011 uke 42, 2026 ved 320px). Oppsummeringen under har alle tallene.

## Spec Change Log

## Review Triage Log

Blind Hunter (B), Edge Case Hunter (E) og Verification Gap (V), 2026-12-01. 37 funn. Hovedøkten kontrollerte påstandene mot koden og 13 068 ekte svar, og rettet.

| # | Funn | Dom | Begrunnelse | Rute |
|---|------|-----|-------------|------|
| B1 | Kryssingsetiketten dekker «ikke telt» når analyseuka ikke er telt | medium | Stemmer i 42 av 13 068 svar, for eksempel 12594 i 2026 uke 42, også på desktop (25). | patch: teksten slutter ved analyseuka, 0 svar etterpå |
| B2 | Ingen test med siste telling i a − 1 | medium | Stemmer. Den låste delen sier «heltrukken til analyseuka», så delingen er bestemt. | patch: T10 uke 41 |
| B3 | «ikke telt» over målte punkter på mobil | low | 99 av 13 068 svar ved 320px. | patch: den laveste plassen velges, 32 svar etterpå |
| B4 | Kryssingsetiketten dekker grenseetiketten når den står over markøren | low | 2 av 13 068 svar. Grensedelen er bare én uke bred, så det finnes ingen ledig plass. | avvist |
| B5 | Tom graf gir ugyldig tegning, også i testene | low | API-et sender alltid punkter med analyseuka, så koden trenger ingen vakt. Testene tegnet likevel en tom graf. | patch: testene bruker T5 |
| B6 | Markøren faller bort når trenden mangler i kryssingsuka | false | `_kryssing` finnes bare med `estimert_uke`, som krever trend. 0 av 13 068 svar. | avvist |
| B7 | Svarene i `grafer.ts` er skrevet av, og T9 og T10 mangler | low | Verification Gap kontrollerte at alle stemmer. Teksten øverst var upresis. | patch: T9, T10 og teksten |
| B8 | T10 «ingen ny telling» er ikke testet | medium | Stemmer, og det er tilfellet specen begynner med. | patch: T10 uke 42 |
| B9 | Mer enn 5 steg på aksen over 25 | maybe-false | Stemmer for `skala`, men den høyeste verdien i utvalget er 8,3. Kan bare nås med opplastede data (Epic 3). Alvor hvis nådd: medium. | defer |
| B10 | «ikke telt» går ut i y-aksen i den første uka | low | Ved 320px begynner teksten utenfor plottet i 190 av 13 068 svar. | patch: teksten begynner ved venstre kant |
| B11 | «alle stedene er inne i plottet» mangler eksempler | low | Stemmer. | patch |
| B12 | To grenseetiketter kan dekke hverandre | low | 1 av 13 068 svar (17575 i 2026 uke 10). | avvist |
| B13 | `formatEnDesimal` runder av 0,25 | low | Grensene er 0,5 og 0,2 (R1), og vektorene tester dem nå. | avvist |
| B14 | Utilgjengelig reserve i `etikettplass` | false | TypeScript krever den (`noUncheckedIndexedAccess`). Konstantene gjelder smal skjerm, slik kommentaren sier. | avvist |
| B15 | Tegnforklaringen forklarer ikke alt | false | Oppføringene er låst. | avvist, av intensjonen |
| B16 | Skjermleseren leser oppsummeringen to ganger | maybe-false | `aria-describedby` er låst. Avgjøres med en ekte skjermleser, som alt er et åpent punkt. Alvor hvis sant: low. | avvist |
| B17 | Plasseringen har ingen automatisk test i nettleser | low | Krever en ny pakke, som er utelukket. Sjekket i Chrome og over datasettet. | avvist |
| B18 | 2.7-innhold i `epic-2-context.md`, og ulik status | false | Konteksten committes for seg, og `sprint-status` settes i steg 5. | avvist |
| E1 | Som B1 | medium | Se B1. | patch |
| E2 | Trappetrinnet går gjennom grenseetiketten på en smal del | medium | 1 263 av 13 068 svar ved 320px og 1 170 på desktop, i uke 10 (608) og 26 (202) i 2026 og uke 30 i 2025 (453). | patch: plassen viker for trinnet, 116 og 104 etterpå |
| E3 | Markøren dekker «Grense 0,2» på en sen del | low | 25 av 1 167 kryssinger (16 etter rettingene). Teksten står over markøren og kan leses. Å flytte den kan gi vannrett rulling ved 200 % tekst. | avvist |
| E4 | Grenseetiketten dekker markøren ved 320px og 200 % tekst | low | Stemmer. Kravet gjelder størrelse og rulling, og alle tallene står i oppsummeringen. | avvist |
| E5 | Som B4 | low | Se B4. | avvist |
| E6 | Kryssingsetiketten avbryter en lav grenselinje | low | 2 av 13 068 svar for grensen. Linja er vannrett på begge sider. | avvist |
| E7 | Som B3 | low | Se B3. | patch |
| E8 | Som B9 | maybe-false | Se B9. | defer |
| E9 | Som B5 | low | Se B5. | patch |
| E10 | Linjer tegnes over uker uten verdi | false | Grense og trend er null i alle ukene eller ingen: 0 av 13 068 svar har hull. | avvist |
| V1 | Linjene i tegningen sammenliknes ikke med planen | medium | Mutantene overlevde. | patch |
| V2 | Som B2 | medium | Mutantene overlevde. | patch |
| V3 | Trend på 0 kan falle bort | medium | Mutanten overlevde. | patch |
| V4 | Plasseringen av ukenumrene, «ikke telt» og «Prognose →» er ikke testet | medium | Mutantene overlevde. | patch |
| V5 | Symbolene i tegnforklaringen er ikke testet | low | Mutantene overlevde. | patch |
| V6 | Grensen testes ikke mot de felles vektorene | medium | AD-6 krever det, og nøkkelen finnes. | patch |
| V7 | At grenseetiketten viker for målte punkter, er ikke testet | low | Mutanten overlevde. | patch: 10410 uke 24 |
| V8 | Som B9 | maybe-false | Se B9. | defer |
| V9 | Som B5 | low | Se B5. | patch |

20 rettet, 3 utsatt (én oppføring) og 14 avvist. Ingen hull i intensjonen og ingen feil i specen.

## Design Notes

SVG-tekst følger trolig ikke ren tekstzoom i Firefox, og tekst i en skalert `viewBox` krymper. Derfor er etikettene HTML over SVG-en, plassert i prosent. Kryssingsetiketten står i feltet etter analyseuka, så den ikke dekker «ikke telt», og `left: x%` med `translateX(-x%)` holder den inne i feltet uten måling. Plottet har `min-height: 9lh`, så høyden følger teksten når den er større. Linjene ligger i en indre SVG med `preserveAspectRatio="none"` og `vector-effect="non-scaling-stroke"`, og punktene i en ytre uten `viewBox`, så sirklene er runde.

## Verification

**Commands:**
- `npm test`, `npx tsc --noEmit` og `npm run build` i `frontend/` -- expected: uten feil
- `uv run pytest` i `backend/` -- expected: 1 028 består
- `git diff --stat main` -- expected: ingen endring i filene under Never

**Manual checks (if no CLI):**
- Chrome uten vindu mot bygget: matrisen som finnes i datasettet, 320, 375, 599, 600 og 1280px, 200 % tekst, 400 % zoom og tilgjengelighetstreet, med skjermbilder.
