---
title: 'Story 2.7: Detaljside med statusboks og ukestabell'
type: 'feature'
created: '2026-12-01'
status: 'done'
route: 'dispatch'
baseline_commit: '7a9c0f7c7b112248862e20fcf62e4c2db0f201ab'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-Marin-2026-11-11/DESIGN.md'
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-Marin-2026-11-11/mockups/key-detaljside.html'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `/anlegg/` er tom. Treflisten lenker dit, men Kari ser verken status, lusetall eller usikkerhetstekst (FR9, FR15–FR15b, FR17, FR18, FR20, NFR4, NFR5). Alle sidene har samme fanetittel.

**Approach:** Detaljsiden henter anlegget og prognosen for standarduka og tegner tittel, statusboks, ukestabell og usikkerhetstekst fra svaret. Sidene får egne fanetitler.

## Boundaries & Constraints

**Always:**
- **Henting:** først `GET /api/anlegg/{nr}`, så prognosen for `standard_analyseuke`, uten forsinkelse. Kallene går gjennom `src/api/` og avbrytes med `AbortController` når siden forlates eller `nr` endres. Avbrutte kall vises ikke. Et annet `nr` viser aldri tall fra det forrige. Alle kall til API-et, også søket, har en tidsgrense på 20 sekunder (beslutning, Fredrik 2026-12-01).
- **Ukjent nummer:** 404 gir `router.replace('/')`. Mangler `nr`, eller er det noe annet enn sifre, gjelder det samme, uten forespørsel.
- **Rekkefølge:** én kolonne på maks 760px: tittel (`h1`) med stedslinje, statusboks, ukestabell, usikkerhetstekst. Grafen (2.8) kommer mellom statusboksen og tabellen.
- **Tittel mens siden laster:** «Anlegg» til anlegget er hentet, så navnet, også mens prognosen hentes. Uten navn: «Uten navn».
- **Stedslinja:** «Lokalitetsnr. 12345 · Hitra, Trøndelag», under tittelen og i boksen. Bare det som finnes, vises. Er alt tomt, faller linja bort.
- **Statusboks:** innhold og rekkefølge etter UX-DR5 og DESIGN.md. `symbol`, `tekst`, `uke_tekst` og `forklaring` vises uendret, med mellomrom mellom `tekst` og `uke_tekst`. Stilen velges bare av `farge`. «Prognose regnet fra uke X, ÅÅÅÅ» vises for alle statuser og bruker `Detaljsvar.analyseuke`.
- **Skjermleser:** boksen er en region med navnet «Status». I boksen er bare avsnittet med statusteksten `aria-live="polite"`. Tittelen er også live, så skjermleseren leser opp navnet på anlegget når siden åpnes (beslutning, Fredrik 2026-12-01). Det samme DOM-elementet står tomt mens siden laster og får teksten når svaret kommer. Symbolet har `aria-hidden`. «Regner ut prognose …» står utenfor elementet.
- **Ukestabell:** en `table` med `th scope="col"`, navngitt av overskriften. Radene kommer fra `tabell` i rekkefølgen de har, ukene med `formatUke` og tallene med `formatLus`. Overskriften velges av `arsak`.
- **Suspense:** reserven er tittelen «Anlegg» og lastetilstanden, uten live-element.
- **Fanetitler (beslutning, Fredrik 2026-11-30):** «Marin» på forsiden, «Kårvik – Marin» på detaljsiden, «Anlegg – Marin» mens den laster, «Fant ikke siden – Marin» på 404. Tittelen følger også med ved tilbakeknappen og intern navigasjon.
- **Feil (beslutning, Fredrik 2026-12-01):** meldingen og primærknappen «Prøv igjen», som henter på nytt uten å laste siden. Fokus går til tittelen, så det ikke mistes når knappen forsvinner.
- Faste tekster bare i `tekster.ts`, og bare tokenklasser. `border-2` legges i `TILLATT` med begrunnelse.

**Never:**
- Ikke graf, tekstoppsummering (2.8), analyseukevelger (2.9), husket anlegg (2.10) eller opplastede data (Epic 3).
- Ingen utregning av status, uker, rader eller grense i frontend.
- Ingen nye pakker. Ingen endring i backend, `openapi.json`, `schema.ts`, `globals.css`, DESIGN.md eller planleggingsdokumentene.
- Ingen statusfarge utenfor statusboksen, unntatt i merket «– Ikke telt» etter DESIGN.md.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Følg med | T5, analyseuke 34 | Gul boks, «!» og «Følg med: grensen kan nås om 4 uker (uke 38)» | N/A |
| Varsel | T6 | Rød boks, «✕» og «Varsel: grensen nås om 2 uker (uke 16)» | N/A |
| Brudd nå | T11 | Rød boks, «✕» og «Brudd nå», uten mellomrom til slutt | N/A |
| Grønn og de tre grå | de andre statustekstene | Riktig variant. «Prognose regnet fra» vises | N/A |
| Ingen ny telling | `arsak = ingen_ny_telling` | «De 5 ukene før analyseuka». Ellers «De siste 5 ukene» | N/A |
| Uke uten telling | `verdi = null` | «–» og merket «– Ikke telt» | N/A |
| Telt null | `verdi = 0` | «0,00», ikke «–» | N/A |
| Ukjent område | 3877 | «Uten navn», «Lokalitetsnr. 3877», grå boks med «?» | N/A |
| Laster | svaret er ikke kommet | «Regner ut prognose …» på hvit flate med tynn, heltrukken kant | N/A |
| Ukjent nr | `nr=999999` | Forsiden | 404 |
| Ugyldig nr | `/anlegg/`, `?nr=`, `?nr=abc` | Forsiden | Ingen forespørsel |
| Feil på anlegget eller prognosen | 5xx, 422, nettverksfeil eller ikke svar på 20 sekunder | «Marin fikk ikke svar fra serveren. Prøv igjen om litt.» og «Prøv igjen» i boksens plass. Meldingen leses opp av skjermleser. Navnet står hvis det er hentet. Ingen tabell | `ApiFeil`, `TypeError` eller `TimeoutError`, ikke avbrudd |

</frozen-after-approval>

## Code Map

- `frontend/src/app/anlegg/page.tsx` -- serverkomponent med tom `<main />`. Får `<title>`, `<main>`-klassene fra `not-found.tsx` og `<Suspense>`.
- `frontend/src/app/not-found.tsx` og `layout.tsx` -- `metadata`. Rotlayouten har `title: tekster.appnavn`.
- `frontend/src/components/Anleggssok.tsx` -- mønster for effekt, `AbortController`, `forsok`-teller og `role="status"` fra start.
- `frontend/src/lib/sokeutfall.ts` -- mønster for rene utfallsfunksjoner. `utfallAvFeil` skiller avbrudd fra feil.
- `frontend/src/api/klient.ts` -- `hentJson`, `ApiFeil.status`. `typer.ts` har `Anleggsvar`, `Detaljsvar`, `Uke`. `sok.ts` er mønster for et kall.
- `frontend/src/lib/format.ts` -- `formatTreffMeta` krever `lokalitetsnr: number`. Utvid den til `number | null`.
- `frontend/src/components/Fargeforklaring.tsx` -- merket er skrevet direkte i komponenten. Trekk det ut som `Statusmerke`, som tabellen bruker i `pill-xs`.
- `frontend/src/components/knapp.ts` -- `primarknapp`.
- Klasser: `bg-status-*-fill`, `text-status-*-on-fill`, `border-status-*-border`, `size-status-symbol-badge-size(-mobile)`, `p-statusbox-mobile desktop:px-statusbox-x desktop:py-statusbox-y`, `text-status-headline(-mobile)`, `text-status-name`, `gap-statusbox-line-gap`, `pt-uncertainty-rule-gap`, `mt-uncertainty-top`, `tabular-nums`.
- API-et: 404 ved ukjent nr, 422 når nr ikke er et tall. 3877, 112525 og 450036 mangler navn, kommune og fylke.

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/api/anlegg.ts` og `tests/anlegg.test.ts` -- `hentAnlegg(nr, signal)` og `hentPrognose(nr, uke, signal)`, med adressene og signalet testet.
- [x] `frontend/src/lib/detaljutfall.ts` og test -- rene funksjoner for gyldig `nr` og for utfallet av en feil: avbrutt, ukjent (404) eller feil.
- [x] `frontend/src/lib/format.ts` og test -- stedslinja uten nummer, og uten noe.
- [x] `frontend/src/tekster.ts` -- de nye tekstene. Feilteksten er den samme som ved søk og skal stå ett sted.
- [x] `frontend/src/components/Statusmerke.tsx` og `Fargeforklaring.tsx` -- uttrekket. Forsiden ser lik ut som før.
- [x] `frontend/src/components/Statusboks.tsx`, `Ukestabell.tsx`, `Usikkerhetstekst.tsx` -- rene visningskomponenter.
- [x] `frontend/src/components/Detaljer.tsx` -- adressen, hentingen, feilen, fanetittelen og reserven.
- [x] `frontend/src/app/anlegg/page.tsx` og `not-found.tsx` -- siden og titlene.
- [x] `frontend/tests/detaljside.test.tsx` -- visningsradene i matrisen med `renderToStaticMarkup` fra `react-dom/server`, alle sju statusene, rekkefølgen i boksen og at live-elementet bare har statusteksten.
- [x] `frontend/tests/egne-verdier.test.ts` -- `border-2` i `TILLATT`.
- [x] `README.md` -- setningen om hva frontendtestene sjekker.

**Acceptance Criteria:**
- Gitt `npm test`, `npx tsc --noEmit`, `npm run build` og `uv run pytest`, når de kjører, så består alle.
- Gitt bygget servert med uvicorn, når Kari velger et anlegg i treflisten og går tilbake, så stemmer siden, treflisten og fanetitlene.
- Gitt en bredde på 320px, 400 % zoom eller 200 % tekst, når detaljsiden vises, så er det ingen vannrett rulling.
- Gitt et vindu på 1280 × 720 ved 100 % zoom, når statusen vises, så er hele boksen synlig uten rulling.
- Gitt en treg prognose, når svaret kommer, så er live-elementet det samme DOM-elementet som før svaret.

## Implementation Notes

- Hovedøkten bygde selv, etter Fredriks valg. Ingen subagent brukte specen.
- `formatTreffMeta` heter nå `formatSted`, fordi detaljsiden bruker den samme linja. Navnet skrives med `formatNavn`. `tekster.treff` heter `tekster.anlegg`, og `tekster.sok.feil` er flyttet til `tekster.feil.ikkeSvar`. «Prøv igjen» deles med `global-error.tsx`.
- Et kall er avbrutt bare når `signal.aborted` er sann. Navnet på feilen er ikke nok, for noen nettlesere kan gi `AbortError` når tidsgrensen nås mens kroppen leses.
- Tidsgrensen er i `hentJson`, med en egen `AbortController`. `AbortSignal.any` mangler i Safari før 17.4, og Next støtter fra 16.4. Et trolig kaldt kall på Vercel tok 2,0 s.
- `Statusboks` har de samme elementene i samme rekkefølge med og uten svar, så React beholder live-elementet. Overskriften «Status» er en `h2` med `sr-only`, som navngir regionen. Statusteksten er et avsnitt, som i skissen.
- Radens uke er `th scope="row"`.
- Hver side har sitt eget `<title>`, og `Detaljvisning` setter inn navnet når anlegget er hentet. Den første løsningen, `metadata` og `document.title` i en effekt, tapte kappløpet mot Next, se endringsloggen. `<head>` har to `title` mens detaljsiden er åpen, og den nyeste står først og gjelder.
- `hentDetaljer` (rekkefølgen i hentingen) og `Detaljvisning` (det siden viser) er skilt ut etter reviewen, så de kan testes uten nye pakker.
- Under rettingen kjørte hovedøkten `git checkout` på `klient.ts` og `sokeutfall.ts`, og fjernet egne endringer som ikke var committet. De er lagt tilbake fra den lagrede diffen og er kontrollert like.
- Rettet etter skjermbildene: symbolsirkelen har minste bredde og høyde i stedet for fast størrelse, så symbolet ikke vokser ut av sirkelen ved 200 % tekst. Kolonneoverskriftene og statusteksten kan brytes inne i et ord, så det ikke blir vannrett rulling ved 200 % tekst på 320 og 375 px.
- Forklaringen ved «ingen ny telling» nevner grafen, som kommer i 2.8.
- **Verifisert:** `npm test` 225 bestått (138 før), `npx tsc --noEmit` og `npm run build` uten feil, `uv run pytest` 1 028 bestått. `out/anlegg/index.html` og `out/404.html` har de besluttede titlene. HTML-en for fargeforklaringen i `out/index.html` er lik den før uttrekket.
- **Nettleseren:** Chrome uten vindu mot bygget servert med uvicorn, 265 sjekker, alle OK: de sju statusene i 2026 uke 42, fanetitlene, ukjent og ugyldig nummer, treg prognose med samme live-element, bytte av nummer, feil og ny henting med fokus, 320–1280 px, tekstavstand, 200 % tekst, 400 % zoom og 1280 × 720. Skriptet ligger i scratchpad og er ikke i repoet, som i 2.4. Et eget skript kjørte treflisten, tilbake og direkte lasting 36 ganger, med vanlig og øyeblikkelig API og med 6 ganger tregere CPU: riktig tittel alle gangene.
- **Etter beslutningene 2026-12-01:** `npm test` 232 bestått, de 265 sjekkene på nytt uten feil, og 17 nye i Chrome mot en tjener som tier: meldingen kommer etter 20 s når anlegget, prognosen eller søket ikke svarer, og når prognosen stopper midt i kroppen. Tittelen er det samme live-elementet fra «Anlegg» til navnet, også fra treflisten. Ikke prøvd med en ekte skjermleser.
- **Mutasjoner (før beslutningene):** 20 endringer i en kopi av `frontend/`, én om gangen. Alle ga feil i `npm test`, og den uendrede kopien besto.

## Spec Change Log

- 2026-12-01, review (E1, E2, E10): Design Notes sa at `<title>` i en klientkomponent ikke virker, og at `document.title` i en effekt er nok. Det er bare sant når API-et svarer etter at Next har satt inn tittelen fra `metadata`. Design Notes er rettet, og titlene er `<title>` på hver side. Unngått tilstand: fanen blir stående på «Anlegg – Marin», og en tittel blir igjen på forsiden. Den låste delen er ikke endret. Beholdt: alt annet. Etter malen skulle koden vært tilbakestilt og bygget på nytt. Hovedøkten rettet i stedet bare titlene, siden feilen var avgrenset til dem.
- 2026-12-01, beslutninger fra Fredrik etter reviewen: tidsgrense på alle kall (B2, E4), med lengden valgt av hovedøkten, og skjermleseren skal høre navnet på anlegget (B6). Ført inn i den låste delen. `AbortError` uten eget avbrudd (B1, E3) er rettet i samme endring. Triageloggen under viser dommene før beslutningene.
- 2026-12-01, Fredrik: EXPERIENCE.md sier at tittelen på detaljsiden er live, etter beslutningen over. Det er det eneste unntaket fra at planleggingsdokumentene ikke endres.

## Review Triage Log

Blind Hunter (B), Verification Gap (V) og Edge Case Hunter (E), 2026-12-01. Hovedøkten kontrollerte påstandene og rettet. Titlene, `formatNavn` og `aspect-square` ble endret før triagen var skrevet.

| # | Funn | Dom | Begrunnelse | Rute |
|---|------|-----|-------------|------|
| B1 | `AbortError` uten eget avbrudd gir evig lasting | maybe-false | I Chrome gir `window.stop()` `TypeError`, som gir meldingen. Firefox og Safari er ikke prøvd. | defer |
| B2 | Ingen tidsgrense på kallene | medium | Stemmer for alle kall gjennom `hentJson` siden 2.4, også søket. Hvor lenge Kari skal vente, må avgjøres. | defer |
| B3 | `catch` gjør kontraktsfeil til «fikk ikke svar» | low | Stemmer, men gjelder bare utvikling, og fiksen er mer enn en direkte retting. | avvist |
| B4 | Ukjent `farge` krasjer siden | low | Krever frontend og API fra ulike versjoner. Fargen er en lukket liste i skjemaet. Ikke vist at det kan skje. | avvist |
| B5 | Alle 404 er ukjent anlegg | low | Den låste delen sier at 404 gir forsiden. | avvist, av intensjonen |
| B6 | Skjermleseren hører ikke navnet ved navigasjon | low | Den låste delen bestemmer både tittelen mens siden laster, og at bare statusteksten er live. Ført som åpent punkt. | avvist, av intensjonen |
| B7 | Live-elementet beholdes ikke etter feil | false | Ved «Prøv igjen» står den nye boksen med tomt live-element før svaret kommer, så teksten settes inn i et element som finnes. «I boksens plass» er låst. | avvist |
| B8 | Ingen tester av logikken i `Detaljer` | medium | Samme rot som V1. | patch |
| B9 | Testen av live ser bare etter `polite` | medium | Testen godtok `role="alert"`. Utvidet. | patch |
| B10 | Kodingen av `nr` er ikke testet i `hentPrognose` | medium | Testen utvidet. Mutasjonen fanges. | patch |
| B11 | `Statusmerke` har ingen regresjonstest | medium | Samme rot som V5. | patch |
| B12 | Sirkelen blir oval ved 200 % tekst | low | Kosmetisk. `aspect-square` ble prøvd og gjorde at symbolet vokste ut av sirkelen igjen, så den er tatt ut. | avvist |
| B13 | `formatNavn` godtar tom streng | low | Direkte retting, samme regel som `formatSted`. Om datasettet har tomme navn, er ikke undersøkt. | patch |
| B14 | `farge` betyr to ting | low | Ingen kaller trenger oversettelsen i dag. | avvist |
| B15 | `border-2` er tillatt overalt | low | Den låste delen legger den i `TILLATT`. | avvist, av intensjonen |
| V1 | Henterekkefølgen er ikke testet | medium | Skilt ut som `hentDetaljer`, med tester. Koblingen til ruteren sjekkes i nettleseren. | patch |
| V2 | Hele siden og feiltilstanden tegnes ikke i noen test | medium | Skilt ut som `Detaljvisning`, med tester. | patch |
| V3 | «Samme live-element» er ikke beskyttet | medium | Ny `live-element.test.tsx`. | patch |
| V4 | Fanetitlene er ikke testet | medium | Ny `fanetitler.test.tsx`. | patch |
| V5 | Uttrekket av `Statusmerke` er ikke testet for forsiden | medium | Ny `fargeforklaring.test.tsx`. | patch |
| V6 | Fokus ved «Prøv igjen» er ikke testet automatisk | medium | Krever et DOM-miljø, og nye pakker er utelukket. Sjekkes i nettleseren. | defer |
| E1 | Next setter tittelen etter effekten | high | Gjenskapt: 12 av 12 med øyeblikkelig API, og 2 av 6 ved direkte lasting med vanlig API og treg CPU. | patch |
| E2 | Foreldreløs `<title>` blir igjen | high | Gjenskapt: ekstra tittel på forsiden etter tilbake i 11 av 12. Samme rot som E1. | patch |
| E3 | `AbortError` uten eget avbrudd | maybe-false | Som B1. | defer |
| E4 | Ingen tidsgrense | medium | Som B2. | defer |
| E5 | 404 som ikke er ukjent anlegg | low | Som B5. | avvist, av intensjonen |
| E6 | `nr` på over 4 300 sifre gir 422 | low | Bekreftet (422), men ingen skriver det, og den låste delen gir 422 meldingen. | avvist |
| E7 | Tomt navn | low | Som B13. | patch |
| E8 | Ukjent `farge` | low | Som B4. | avvist |
| E9 | 200 uten `anlegg` krasjer siden | low | Backend har svarmodeller. Ikke vist at det kan skje. | avvist |
| E10 | Fanetitlene i akseptkriteriet avhenger av timing | high | Samme rot som E1. | patch |

## Design Notes

Den første tittelen i `<head>` gjelder, og React setter det nyeste `<title>` først og fjerner det med komponenten. Next setter inn tittelen fra `metadata` på et eget tidspunkt, noen ganger etter at anlegget er hentet. Derfor har `metadata` ingen tittel, og hver side har sitt eget `<title>`. Detaljsiden har «Anlegg – Marin» og setter inn navnet i tillegg når det er kjent.

Komponenttester finnes ikke fra før. `renderToStaticMarkup` trenger ingen nye pakker, og `npm test` fanger da feil i tekstene og rekkefølgen. Fokus og navigasjonen kontrolleres i nettleseren.

## Verification

**Commands:**
- `npm test` i `frontend/` -- expected: alle består
- `npx tsc --noEmit` og `npm run build` i `frontend/` -- expected: uten feil, `out/anlegg/index.html` har «Anlegg – Marin» og «Regner ut prognose …», og `out/404.html` har «Fant ikke siden – Marin»
- `uv run pytest` i `backend/` -- expected: 1 028 består, også testen av det ekte bygget
- `git diff --stat main` -- expected: ingen endring i filene under Never

**Manual checks (if no CLI):**
- Chrome uten vindu mot bygget: matrisen, fanetitlene, live-elementet, feil og ny henting, 320px, 400 % zoom og 1280 × 720.
