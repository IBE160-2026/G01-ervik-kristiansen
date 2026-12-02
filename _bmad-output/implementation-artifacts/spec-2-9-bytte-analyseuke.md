---
title: 'Story 2.9: Bytte analyseuke'
type: 'feature'
created: '2026-12-02'
status: 'done'
route: 'dispatch'
baseline_commit: 'f70f0eb470e263b2ba923bf8c29354342365213c'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-Marin-2026-11-11/DESIGN.md'
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-Marin-2026-11-11/mockups/key-detaljside.html'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Detaljsiden viser bare standarduka, 2026 uke 42. Kari kan ikke se hva Marin ville vist en tidligere uke, og dermed ikke sjekke om varselet ville kommet i tide før et brudd hun husker (FR7–FR9, J2, UX-DR11, AR21).

**Approach:** En nedtrekksliste «Analyseuke» mellom tittelen og statusboksen, med ukene fra `GET /api/anlegg/{nr}`. Et valg henter prognosen for uka 300 ms etter siste endring, og alt under velgeren tegnes fra det nye svaret.

## Boundaries & Constraints

**Always:**
- **Velgeren:** `<select>` med synlig `<label>` «Analyseuke», som i skissen: etiketten til venstre i `meta` og `ink-secondary`, og lista under når det ikke er plass. Valgene er `analyseuker` i rekkefølgen fra API-et, skrevet med `formatUke` («uke 42, 2026»), og `standard_analyseuke` er valgt først. Feltet følger DESIGN.md `analysis-week-select` og er minst `target-min` høyt. Velgeren vises når anlegget er hentet, også mens prognosen hentes og ved feil på prognosen.
- **Ingen kalender (AD-14):** frontend lager, sorterer og filtrerer ingen uker. Den valgte uka sendes som `{ar, uke}` fra lista.
- **Henting (AR21):** standarduka hentes med en gang, som før. Etter et valg går én forespørsel 300 ms etter siste endring. Et nytt valg avbryter både ventetiden og kallet som er ute, med `AbortController`. Svaret for en uke som ikke lenger er valgt, vises aldri.
- **Mens det nye svaret hentes (beslutning, Fredrik 2026-12-02):** «Regner ut prognose …» står i statusboksens plass fra valget til svaret kommer. Graf, tabell og usikkerhetstekst skjules, men beholder plassen, så rulleposisjonen står stille. Mens de er skjult, er de verken synlige eller i tilgjengelighetstreet.
- **Når svaret kommer:** «Prognose regnet fra», status, forklaring, graf, tabell og usikkerhetstekst kommer fra det ene `Detaljsvar` og byttes samtidig. Ingen av dem viser den gamle uka (FR9 (2)).
- **Beholdes:** anlegget, tittelen, fokus i velgeren og rulleposisjonen. Adressen er fortsatt `/anlegg/?nr=…`. Uka står ikke i adressen og lagres ikke (FR6b), så en ny lasting gir standarduka.
- **Skjermleser:** bare den nye statusoverskriften leses opp, ikke navn, sted, forklaring eller «Regner ut prognose …». Live-elementene fra 2.7 er uendret.
- **Feil:** som i 2.7, med melding og «Prøv igjen» i statusboksens plass. «Prøv igjen» henter den valgte uka med en gang. Et nytt valg fjerner feilen og henter. 404 gir forsiden.
- Faste tekster bare i `tekster.ts`, og bare tokenklasser.

**Never:**
- Ikke «Sist viste anlegg» eller lagring (2.10), opplastede data (Epic 3) eller sjekklisten (2.11).
- Ingen «Oppdater»-knapp, egen listekomponent eller nye pakker.
- Ingen endring i backend, `openapi.json`, `schema.ts`, `globals.css` eller planleggingsdokumentene.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Lista | `analyseuker` med tre uker, standarden i midten | Samme rekkefølge, standarden valgt | N/A |
| Velg uke 30 | T5-anlegget, 2026 uke 30 | Én forespørsel med `ar=2026&uke=30` etter 300 ms. «Prognose regnet fra uke 30, 2026» | N/A |
| Mens svaret hentes | uke 30 er valgt, svaret er ikke kommet | «Regner ut prognose …». Graf, tabell og tekst er skjult med samme plass | N/A |
| Piltaster | uke 41, 40 og 39 med under 300 ms mellom | Én forespørsel, for uke 39 | Ventetiden for 41 og 40 avbrytes |
| Nytt valg mens kallet er ute | uke 30 hentes, så velges uke 25 | Kallet for uke 30 avbrytes, og siden viser uke 25 | `AbortController` |
| Feil ved bytte | 5xx, nettverksfeil eller 20 sekunder | Melding og «Prøv igjen». Velgeren står med den valgte uka | «Prøv igjen» henter den valgte uka |
| Ukjent anlegg ved bytte | 404 | Forsiden | `router.replace('/')` |

</frozen-after-approval>

## Code Map

- `frontend/src/components/Detaljer.tsx` -- `Anleggsdetaljer` (tilstand og henting), `Detaljvisning` (rekkefølgen), `Tittel`. Velgeren kommer mellom `Tittel` og meldingen eller statusboksen.
- `frontend/src/lib/detaljutfall.ts` -- `hentDetaljer` henter anlegget og standarduka i ett. Deles i to. `detaljfeil` og `gyldigNr` gjenbrukes.
- `frontend/src/api/anlegg.ts` -- `hentAnlegg` og `hentPrognose(nr, uke, signal)`. Uendret.
- `frontend/src/api/klient.ts` -- `hentJson` med tidsgrense og `signal`. Uendret.
- `frontend/src/components/Statusboks.tsx` -- `svar = null` gir lastetilstanden og et tomt live-element. Uendret.
- `frontend/src/components/Sokeskjema.tsx` -- klassene for et felt etter DESIGN.md: `min-h-target-min rounded-default border border-border-strong bg-surface px-control-x py-control-y text-field-mobile desktop:text-field`.
- `frontend/src/lib/format.ts` -- `formatUke`.
- `frontend/tests/hentdetaljer.test.ts`, `detaljside.test.tsx`, `live-element.test.tsx`, `klient.test.ts` -- mønstrene: `stubFetch`, `renderToStaticMarkup` og falske klokker. Det finnes ikke noe DOM-miljø, så samspillet sjekkes i Chrome.

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/lib/detaljutfall.ts` og test -- del `hentDetaljer` i anlegget og prognosen for én uke med ventetid. Avbrytes ventingen, går ingen forespørsel. Utfallene `avbrutt`, `ukjent` og `feil` er som før -- testbart uten DOM.
- [x] `frontend/src/tekster.ts` -- «Analyseuke».
- [x] `frontend/src/components/Analyseukevelger.tsx` og test -- etiketten, `select`, valgene og den valgte uka.
- [x] `frontend/src/components/Detaljer.tsx` og test -- valgt uke i tilstand, henting per uke, velgeren i rekkefølgen og visningen mens svaret hentes.
- [x] `README.md` -- setningen om hva frontendtestene sjekker.

**Acceptance Criteria:**
- Gitt bygget i Chrome, når piltastene trykkes tre ganger raskt i den lukkede velgeren, så går én prognoseforespørsel, og siden viser den siste uka.
- Gitt et svar som er forsinket, når en ny uke velges, så vises den gamle uka aldri.
- Gitt siden rullet ned, når uka byttes, så står rulleposisjonen, og fokus er i velgeren.
- Gitt 320px, 200 % tekst og 400 % zoom, så er det ingen vannrett rulling, og velgeren er minst 44px høy.
- Gitt tilgjengelighetstreet, så heter velgeren «Analyseuke», og når uka byttes, er statusoverskriften det eneste live-elementet som endres.

## Implementation Notes

- **Hentingen** er `lagDetaljhenter` i `lib/detaljutfall.ts`, uten React, så ventetid, avbrudd og feil testes med falske klokker. `Detaljer` lager én per `nr` og stopper den når siden forlates. `hentDetaljer` er erstattet av `hentAnleggsvar` og `hentUke`.
- **Verdien i lista** er «år-uke». Den brukes bare til å finne uka fra API-et igjen (`finnUke`), ikke til å regne.
- **Skjult under lasting:** graf, tabell og usikkerhetstekst står i en beholder med `invisible` mens svaret hentes. Sjekken fra 2.7 fant usikkerhetsteksten med `main > p:last-of-type` og ble rettet til det siste avsnittet i `main`. Teksten står fortsatt sist.
- **Akseptkriteriet om live-elementer** sa først at bare tittelen og statusoverskriften er live. Meldingsfeltet fra 2.7 er også live, men tomt. Kriteriet sier nå at statusoverskriften er det eneste som endres når uka byttes.
- **Ukeetikettene i grafen** var `invisible desktop:visible`, og `visible` på et barn vises gjennom `invisible` på beholderen. På desktop sto annenhver ukeetikett fra den gamle uka synlig mens den nye ble hentet (B1). De er nå `max-desktop:invisible`, slik at de bare skjules på mobil og ellers arver synligheten fra beholderen.
- **Verifisert:** `npm test` 384 bestått (352 før), `npx tsc --noEmit` og `npm run build` uten feil. I Chrome mot bygget: 72 nye sjekker uten feil. Tre piltaster i den lukkede lista gir én forespørsel, for uke 39, og et forsinket svar for uke 30 vises aldri. Ingen tekst under statusboksen er synlig mens svaret hentes, heller ikke på 1280px. Rulleposisjonen står stille mens svaret hentes og etterpå, både på 320px rullet til 120 og på 1280px rullet til velgeren står øverst. Fokus blir i velgeren. Sjekkene dekker også 320–1280px, 200 % tekst, 400 % zoom, den eldste uka i lista og tilgjengelighetstreet. De 265 sjekkene fra 2.7 og de 1 403 fra 2.8 gir heller ingen feil.

## Spec Change Log

## Review Triage Log

Blind Hunter (B), Edge Case Hunter (E) og Verification Gap (V), 2026-12-02. 24 funn. B10 og V1 er delt i to rader fordi delene har ulik rute. Hovedøkten kontrollerte påstandene mot koden, i Chrome mot bygget og med mutasjonene fra V, og rettet.

| # | Funn | Dom | Begrunnelse | Rute |
|---|------|-----|-------------|------|
| B1 | Ukeetikettene fra den gamle grafen vises på desktop mens den nye uka hentes | high | Bekreftet i Chrome: på 1280px var 37, 39, 41, 43, 45 og 47 synlige under lastetilstanden. `desktop:visible` i `TrendGraf.tsx:118` slår på synligheten gjennom `invisible` på beholderen. Bryter «Ingen av dem viser den gamle uka». | patch: `max-desktop:invisible`, test at ingen klasse i grafen slår på `visible`, og Chrome-sjekk av synlig tekst under statusboksen |
| B2 | Statusboksen krymper mens svaret hentes, så det skjulte innholdet flytter seg | low | Stemmer, men det som flytter seg, er usynlig, og lastetilstanden i statusboksens plass er beslutningen i den låste delen. Rulleposisjonen står stille på 320px rullet til 120 og på 1280px med velgeren øverst. Å holde på høyden krever en ny gren i statusboksen. | avvist |
| B3 | En feil ved bytte fjerner graf og tabell, så siden blir kortere | low | Stemmer, og er «Feil: som i 2.7» i den låste delen. Feil ved bytte er sjeldne, og meldingen og «Prøv igjen» står øverst. | avvist |
| B4 | Statusen i specen og i sprint-status er ulik | false | Specen er `in-review` mens reviewen pågår. Steg 5 setter specen til `done` og sprint-status til `review`. | avvist |
| B5 | Akseptkriteriet om live-elementer er endret uten rad i Spec Change Log | low | Endringen og grunnen står i Implementation Notes, og retten er en endring i denne specen. | avvist, Fredrik får beskjed i oppsummeringen |
| B6 | Sjekken av `signal.aborted` etter `await` er ikke testet lenger | medium | Samme som V2. | patch, se V2 |
| B7 | Chrome-sjekkene som akseptkriteriene hviler på, ligger ikke i repoet | medium | Stemmer, og gjelder også 2.4 og 2.7 (deferred-work). Ikke laget av denne storyen. | defer |
| B8 | Ingen test av en tidlig uke uten ny telling (FR8) | false | Siden tegnes fra `Detaljsvar` uansett hvordan uka er valgt. Grå status og «ingen ny telling» er testet i `detaljside.test.tsx` (`INGEN_NY`) og grafen uten trend i T10. I Chrome vises den eldste uka, 2025 uke 1, uten feil. | avvist |
| B9 | Navnet `hentdetaljer.test.ts` passer ikke lenger | false | Fila har fortsatt hentingen på detaljsiden, og `detaljutfall.test.ts` finnes alt. Ingen fil under `src/`, `tests/` eller README nevner `hentDetaljer`. | avvist |
| B10a | Å gå tilbake til uka som vises, henter den på nytt | low | Stemmer. Den låste delen sier én forespørsel etter hvert valg, og den ekstra forespørselen gjør ingen skade. Å hoppe over den krever en ny gren. | avvist |
| B10b | Kommentaren til `Detaljtilstand.svar` sier at svaret gjelder en annen uke mens siden laster | low | Stemmer ikke for 42 → 41 → 42. Rettes direkte. | patch: kommentaren |
| B11 | Standarduka kan mangle i lista, eller lista kan være tom | false | `ANALYSEUKER` er alle uker fra `FORSTE_UKE` til `SISTE_UKE` (`app.py:45`), og standarduka er `SISTE_UKE` (`app.py:148`). I Chrome: 94 uker med standarduka valgt. | avvist |
| B12 | Ingen test av et valg mens standarduka hentes | low | Riktig oppførsel, men utestet, og velgeren står på siden før prognosen kommer. | patch: test i `hentdetaljer.test.ts` |
| B13 | Fokus går til tittelen etter «Prøv igjen», ikke til velgeren | false | Fokus var på knappen, ikke i velgeren, og flyttes som i 2.7 («Feil: som i 2.7»). Fokus i velgeren beholdes ved bytte, sjekket i Chrome. | avvist |
| B14 | README nevner ikke velgeren, og to setninger begynner med «De sjekker også» | low | Stemmer. Rettes direkte. | patch: README |
| E1 | Ukeetikettene med `desktop:visible` vises gjennom `invisible` | high | Samme som B1. | patch, se B1 |
| E2 | Innholdet under flytter seg når statusboksen krymper | low | Samme som B2. | avvist |
| E3 | En feil ved bytte gjør siden kortere, og rulleposisjonen hopper | low | Samme som B3. | avvist |
| E4 | Standarduka mangler i lista, eller lista er tom | false | Samme som B11. | avvist |
| E5 | `stopp` mellom svaret og fortsettelsen gir et nytt kall etter at siden er forlatt | false | `hentAnleggsvar` og `hentUke` gir `avbrutt` når signalet er avbrutt etter `await` (`detaljutfall.ts:45`, `:66`). Veien derfra til `hentAlt` og `hentValgt` er mikrooppgaver, så oppryddingen kan ikke komme imellom. Testet i «`stopp` avbryter …». | avvist |
| E6 | Den falske `fetch` svarer aldri på et signal som alt er avbrutt | false | Ingen test når `fetch` med et avbrutt signal: `vent` gir `false` først (`detaljutfall.ts:74`), og `hentJson` kaster før `fetch` (`klient.ts:52`). | avvist |
| E7 | Den gamle uka vises på desktop mens et forsinket svar hentes | high | Samme som B1. | patch, se B1 |
| V1a | Ingen test kjører `onChange` i velgeren eller sjekker at siden sender `velg` videre | medium | Kom verifisert: mutasjonene M4 og M5 lot alle 378 testene bestå. | patch: `analyseukevelger.test.tsx`, og M4 og M5 gir nå feil |
| V1b | Koblingen fra `Anleggsdetaljer` til `henter.velg` er ikke testet | medium | Krever DOM eller en testrenderer, og nye pakker er utelukket. Sjekket i Chrome. Samme årsak som B7. | defer |
| V2 | Sjekken av `signal.aborted` etter `await` er ikke testet, fordi den falske `fetch` alltid avviser ved avbrudd | medium | Kom verifisert: mutasjonene M1 og M2 lot testene bestå. | patch: `stubFetch(false)` svarer selv om kallet er avbrutt, tre nye tester, og M1 og M2 gir nå feil |
| V3 | Ukeetikettene fra den gamle uka vises på desktop | high | Samme som B1. | patch, se B1 |

## Design Notes

Én henting per valgt uke, med avbrudd i oppryddingen til effekten. Ventetiden er en del av hentingen, så den kan testes med falske klokker:

```ts
// 0 ms for standarduka og ved «Prøv igjen», 300 ms etter et valg.
const utfall = await hentUke(nr, uke, signal, etterValg ? VENTETID_MS : 0);
```

## Verification

**Commands:**
- `cd frontend && npm test` -- expected: alle består
- `cd frontend && npx tsc --noEmit && npm run build` -- expected: ingen feil

**Manual checks (if no CLI):**
- Chrome over DevTools mot bygget: antall forespørsler ved raske valg, et forsinket svar, rulleposisjon og fokus, 320px, 200 % tekst, 400 % zoom og tilgjengelighetstreet. Sjekkene fra 2.7 og 2.8 kjøres på nytt.
