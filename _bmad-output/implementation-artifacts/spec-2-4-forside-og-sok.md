---
title: 'Story 2.4: Forside og søk'
type: 'feature'
created: '2026-11-27'
status: 'done'
baseline_commit: '088c45957e157683c5f3a6fe105fbbf5e5349ee5'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-Marin-2026-11-11/DESIGN.md'
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-Marin-2026-11-11/mockups/key-forside.html'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `GET /api/anlegg?q=` svarer 501, og forsiden og toppfeltet er tomme. Kari kan ikke finne anlegget sitt eller lese hva statusfargene betyr (FR4–FR6a, UX-DR4, UX-DR10–14, UX-DR21–22). Når appen krasjer i nettleseren, viser Next en engelsk feilside med mørk modus. Kildehenvisningen som BarentsWatch-vilkårene krever, vises ikke noe sted.

**Approach:** Backend søker i datasettet i minnet og sorterer på norsk. Forsiden får intro, fargeforklaring, søkeskjema og trefliste, og søket står i adressen som `/?sok=`. Et felles toppfelt kommer på alle andre sider. I tillegg kommer en norsk `global-error.tsx` og kildehenvisningen.

## Boundaries & Constraints

**Always:**
- **Søket i backend:**
  - Søketeksten trimmes. Et anlegg er treff når teksten finnes i navnet med `casefold()`, eller når den bare har ASCII-sifre og `int(q)` er lik lokalitetsnummeret.
  - Treffene sorteres på navnet med `casefold()`, med æ, ø og å etter z og i den rekkefølgen. Ved likt navn sorteres de på lokalitetsnummer, og anlegg uten navn kommer sist.
  - Svaret er `list[AnleggInfo]` uten tak på antall.
- **Søket i frontend:**
  - Et søk kjører bare ved Enter eller «Søk», og en tom eller blank søketekst gjør ingenting.
  - Et søk gir `router.push('/?sok=…')`, og forsiden søker ut fra `sok` i adressen. Skjemaet er `<form role="search" action="/" method="get">` med feltet `name="sok"`, så det virker også før JavaScript er lastet.
  - Sendes samme søk igjen, kjøres det på nytt. Et nytt søk avbryter det forrige med `AbortController`.
- Alle kall går gjennom `src/api/`, og alle faste tekster står i `src/tekster.ts`.
- Komponentene bruker bare tokennavn. Skissen viser oppsettet, men pikselverdiene i den skal ikke kopieres. Vekt 600 skrives `font-[600]`, og den klassen legges i `TILLATT` med en kommentar. Senere unntak som `border-2` eller nullverdier skal også stå som egne strenger i `TILLATT`, ikke som nye tokens. `min-w-0` gir ingen CSS.
- `useSearchParams` brukes bare inne i `<Suspense>`. Reserven er det samme skjemaet uten treff.
- **Tekster og meldinger:**
  - Ingen treff gir «Fant ingen anlegg som passer «{søk}». Søk på lokalitetsnavn eller lokalitetsnummer.» i et `aria-live="polite"`-element som finnes i siden fra start, og søketeksten blir stående i feltet.
  - Nettverksfeil og andre feil gir «Marin fikk ikke svar fra serveren. Prøv igjen om litt.» i det samme elementet. Avbrutte kall vises ikke.
- **Beslutning, Fredrik 2026-11-27: kommunenavn.**
  - Backend skriver kommunen med vanlig skrivemåte når API-et lager `AnleggInfo`. Det gjøres med `format_kommune` i `marin.kjerne.formatering`.
  - Navnet får `str.title()` på små bokstaver, og så får hele ordene «i» og «og» liten forbokstav.
  - `None` gir `None`. Fylke er uendret.
  - Story 2.5 og 2.7 bruker den samme omgjøringen.
- **Beslutning, Fredrik 2026-11-27: kildehenvisning.**
  - Bunnteksten i rotlayouten står på alle sider, under innholdet: «Data levert av BarentsWatch».
  - «BarentsWatch» lenker til `https://www.barentswatch.no/fiskehelse/`.
  - Teksten er i `text-meta-mobile desktop:text-meta` og `ink-secondary`, med en strek i `border` over.

**Never:**
- Ingen nye pakker eller verktøy.
- Ikke `/opplasting/`, «Last opp egne tall», husket anlegg (2.10) eller innhold på detaljsiden (2.7).
- Ingen statusfarger i treflisten, og ingen fulle fargeflater i fargeforklaringen.
- Ikke `autofocus`. Søkefeltet får fokus bare ved `/#sok`.
- Ikke endre `datasett.json`, `globals.css`-tokenene eller DESIGN.md.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Delvis treff | `q=langholm`, `LANGHOLMEN` eller ` langholm ` | Langholmen (11116), så Langholmen N (34637) | N/A |
| Nummer | `q=11116` | Langholmen (11116) er med | N/A |
| Del av et nummer | `q=1111` | Ingen nummertreff. Bare navn som inneholder «1111» | N/A |
| Siffer i navn | `q=1` | «Vikane 1», «Andholmen 1» og så videre, pluss nr. 1 hvis det finnes | N/A |
| Æ, ø og å | `q=ÅDNØY` | «Ådnøy Sø» er med | N/A |
| Ingen treff | `q=langvik` | `[]`, HTTP 200 | N/A |
| Blank | `q=` eller `q=%20%20` | `[]` | N/A |
| Andre sifre | `q=²` | `[]`, ikke 500 | `isdecimal`/`isascii` |
| Sortering | treff på A, Z, Æ, Ø og Å | A … Z, Æ, Ø, Å. Like navn etter nummer, uten navn sist | N/A |
| Tomt skjema | «Søk» med tomt felt eller bare mellomrom | Ingen forespørsel, og adressen endres ikke | N/A |
| Fra toppfeltet | søk på `/anlegg/?nr=1` | `/?sok=…` med treflisten | N/A |
| Uten navn | treff på nr. 3877 (uten navn og sted) | Raden viser «Uten navn» og «Lokalitetsnr. 3877» | N/A |
| Kommune | `GILDESKÅL`, `BØ I NORDLAND`, `SØR-VARANGER`, `GÁIVUOTNA - KÅFJORD - KAIVUONO` | «Gildeskål», «Bø i Nordland», «Sør-Varanger», «Gáivuotna - Kåfjord - Kaivuono» | `None` gir `None` |
| Feil | 5xx eller nettverksfeil | Den generelle meldingen | `ApiFeil` eller `TypeError`, men ikke `AbortError` |

</frozen-after-approval>

## Code Map

- **`backend/src/marin/api/app.py`:**
  - `sok_anlegg` kaster `_ikke_bygget`. Behold signaturen og docstringen, så `openapi.json` blir uendret.
  - `DatasettAvhengighet` gir `datasett.anlegg`, som er en tuple av `(kjerne.AnleggInfo, Serie)`.
- `backend/src/marin/api/modeller.py` -- `AnleggInfo` har de samme feltene som kjernen. Den lages med `model_validate` eller med feltene.
- **Datasettet:**
  - 1 092 anlegg med unike numre.
  - 3 anlegg mangler navn, kommune og fylke (3877, 112525 og 450036).
  - Navnene har bare æ, ø og å utenom ASCII, og 18 navn finnes mer enn én gang.
  - Kommune står med store bokstaver, og fylke med vanlig skrivemåte.
- `backend/src/marin/kjerne/formatering.py` -- tekstformat, bare stdlib. `format_kommune` skal ligge her. `backend/tests/test_formatering.py` har testene.
- `backend/tests/test_api_app.py` -- `SOK` står i parametriseringen til `test_rutene_svarer_501_til_de_bygges` og må fjernes der. Fixturen `oppstart` viser hvordan `TestClient` brukes.
- **API og formatering i frontend:**
  - `frontend/src/api/klient.ts` -- `hentJson<T>(sti, signal)` og `ApiFeil`.
  - `frontend/src/api/typer.ts` -- `AnleggInfo`.
  - `frontend/src/lib/format.ts` -- formateringen.
- **Sidene:**
  - `frontend/src/app/page.tsx` og `frontend/src/app/anlegg/page.tsx` -- tomme `<main />`.
  - `frontend/src/app/not-found.tsx` -- mønster for klassene i `main`.
  - `frontend/src/app/layout.tsx` -- `<html lang="nb"><body>`.
- `frontend/src/tekster.ts` -- `tekster` med `as const`.
- `frontend/src/app/globals.css` -- tokenene, og grunnreglene for `a` (aksent, understreket) og `:focus-visible`.
  - Disse klassene virker: `sr-only`, `no-underline`, `hidden`, `flex-wrap`, `size-status-marker`, `border-dashed`, `max-w-search-max-width`, `focus-visible:bg-accent-tint` og `placeholder:text-ink-secondary`.
- `frontend/tests/egne-verdier.test.ts` -- `TILLATT` (linje 22). `px` gir treff også i kommentarer.
- `frontend/node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md` -- `global-error` i Next 16:
  - Fila er `'use client'` og får `retry`, ikke `reset`.
  - Den har egen `<html>` og `<body>` og importerer CSS selv.
  - `<title>` settes som React-element.

## Tasks & Acceptance

**Execution:**
- [x] `backend/src/marin/kjerne/formatering.py` og `backend/tests/test_formatering.py` -- `format_kommune` etter beslutningen.
  - Testen dekker matriseraden Kommune.
  - For alle kommunene i datasettet sjekker den at `format_kommune(k).upper() == k`, og at ingen ord unntatt «i» og «og» starter med liten bokstav.
- [x] `backend/src/marin/api/sok.py` -- `sok(anlegg, q) -> list[kjerne.AnleggInfo]` etter Always, med norsk sorteringsnøkkel.
- [x] `backend/src/marin/api/app.py` -- `sok_anlegg` bruker `sok` og gjør treffene om til API-modellen med `format_kommune`. Lag det som en hjelper som Story 2.5 kan bruke.
- [x] `backend/tests/test_api_sok.py` -- matriseradene for backend, gjennom funksjonen og `TestClient`. Fjern `SOK` fra 501-testen.
- [x] **`frontend/src/api/sok.ts` og `frontend/tests/sok.test.ts`:**
  - `sokAnlegg(q, signal)` bruker `hentJson` mot `/api/anlegg?q=` med `encodeURIComponent`.
  - Testen sjekker adressen for æ, ø, å, mellomrom og `&`.
- [x] **`frontend/src/lib/format.ts` og `frontend/tests/format.test.ts`:**
  - `formatTreffMeta(anlegg)` gir «Lokalitetsnr. 12345 · Hitra, Trøndelag». Mangler kommune eller fylke, står bare det som finnes. Mangler begge, står bare nummeret.
  - Testen dekker alle fire tilfellene.
- [x] `frontend/src/tekster.ts` -- alle de nye tekstene, og bare der:
  - ordrett fra skissen: intro, «Statusfargene», merkelappene og linjene i fargeforklaringen, «Finn anlegget ditt», etiketten, begge plassholderne og «Søk»
  - «Bytt anlegg» og «Søk / bytt»
  - ingen treff, den generelle feilen fra Always, «Uten navn» og «Lokalitetsnr.»
  - feilsiden: «Noe gikk galt.», «Prøv igjen» og «Gå til forsiden»
  - kildehenvisningen «Data levert av BarentsWatch»
- [x] **`frontend/src/components/`:**
  - **`Toppfelt` (prop `forside`):**
    - Logoen er en lenke til `/`.
    - På desktop står `Sokeskjema` med skjult etikett og sekundærknapp, og «Bytt anlegg» som lenke til `/`.
    - På mobil står «Søk / bytt» som lenke til `/#sok`. På forsiden står bare logoen.
    - Feltet har `flex-wrap`, og trykkflatene er minst `target-min`.
  - **`Sokeskjema` (variant for forsiden og for toppfeltet):**
    - Plassholderen velges med `matchMedia` mot `--breakpoint-desktop` lest fra CSS-en.
    - Desktopteksten brukes til effekten har kjørt.
  - **`Fargeforklaring`:**
    - Statusmerker med en rund markør i `*-fill`. Gul har kant, og grå er hvit med stiplet kant.
    - Symbolet er i `*-symbol` og har `aria-hidden`.
    - Linja står i `ink-secondary`.
  - **`Treffliste`:**
    - Hver rad er en `Link` til `/anlegg/?nr={nr}` med navnet i `text-body` og `font-[600]`, og `formatTreffMeta` under.
    - Radene skilles med `border-border` og er minst `target-min` høye.
    - Raden har `focus-visible:bg-accent-tint` og ingen understreking.
    - Et treff uten lokalitetsnummer vises ikke. De innebygde dataene har ingen slike.
- [x] **`frontend/src/app/page.tsx`:**
  - Øverst står `Toppfelt forside` og en `h1` med `sr-only` og appnavnet. Så kommer introen, «Statusfargene» og «Finn anlegget ditt».
  - `<Suspense>` rundt delen som leser `sok`.
  - `#sok` gir fokus i feltet når siden lastes.
- [x] `frontend/src/app/anlegg/page.tsx` og `not-found.tsx` -- `<Toppfelt />` over `main`.
- [x] `frontend/src/app/global-error.tsx` -- egen `<html lang="nb">`, `import './globals.css'`, `<title>`, overskrift, «Prøv igjen» (`retry`) og en lenke til forsiden.
- [x] `frontend/tests/egne-verdier.test.ts` -- `TILLATT = ['font-[600]']` med begrunnelse. Rett også toppkommentaren.
- [x] `frontend/src/app/layout.tsx` -- bunnteksten etter beslutningen. Lenken er minst `target-min` høy på mobil og `target-min-inline` på desktop, som i `not-found.tsx`.

**Acceptance Criteria:**
- Gitt `uv run pytest`, når testene kjører, så består alle, og `openapi.json` er uendret.
- Gitt `npm test` og `npm run build`, når de kjører, så består begge. `out/index.html` har introen, fargeforklaringen og skjemaet, og ingen `prefers-color-scheme: dark`.
- Gitt bygget servert med uvicorn, når en tester søk, ingen treff, toppfeltet på `/anlegg/`, `/#sok` og Tab gjennom treflisten, så stemmer frontendradene i matrisen.
- Gitt en bredde på 320px, eller 600px med tekst på 200 %, når forsiden og `/anlegg/` vises, så er det ingen vannrett rulling. Toppfeltet bryter linje når innholdet ikke får plass på én (epics.md: «bryter til to linjer ved smal skjerm i stedet for å gi vannrett rulling»).

## Implementation Notes

- **Backend:**
  - `sok` tar en `Iterable[kjerne.AnleggInfo]`, ikke parene fra datasettet, så det kan brukes også for opplastede anlegg. `sorteringsnokkel` gir æ, ø og å plassene 0x110000–0x110002, som er større enn alle tegnkoder i Unicode.
  - Hjelperen for Story 2.5 heter `til_anlegginfo` og står i `app.py`.
  - Etter reviewen:
    - Søketeksten lages med `" ".join(unicodedata.normalize("NFC", q).split())`. En tekst i NFD gir derfor treff, og det gjør også dobbelt mellomrom og hardt mellomrom inne i teksten.
    - Bare tekst på høyst 18 tegn gjøres om til et tall. `int` feiler med ValueError over 4300 sifre, og uten grensen ga det HTTP 500.
    - `test_det_ekte_bygget_…` sjekker også innholdet i bygget: `href="/#sok"`, skjemaet uten JavaScript, `aria-live`, introen og bunnteksten.
  - `test_api_statisk.py` testet også at søket svarte 501. `SOK` er nå `?q=langholm`, og testene sjekker 200 med de to treffene. POST gir fortsatt 405.
- **Frontend:**
  - `SOKEFELT_ID` og `sokeadresse` står i `lib/adresser.ts`, ikke i `Sokeskjema.tsx`. `Toppfelt` er en serverkomponent, og en verdi den importerer fra en `'use client'`-modul blir en klientreferanse. Lenken «Søk / bytt» ble da `/#function(){throw …}` i bygget. Feilen ble funnet i nettleseren og rettet.
  - Et nytt søk på forsiden bruker `router.push(…, { scroll: false })`, så siden blir stående og treflisten kommer under feltet. Uten det ruller Next til toppen. Fra toppfeltet åpnes forsiden øverst.
  - Samme søk igjen: `router.push` til samme adresse gir `replaceState` i Next, så en teller i `Anleggssok` kjører søket på nytt. Effekten avhenger av den trimmede søketeksten.
  - Feltet i skjemaet har `min-w-target-min`, så det kan krympe på 320px uten `min-w-0`.
  - Knappeklassene står i `components/knapp.ts` og brukes av søkeskjemaet og `global-error.tsx`.
  - Utfallet av et søk og `visbareTreff` står i `lib/sokeutfall.ts` og testes i `tests/sokeutfall.test.ts`. Et avbrutt kall gir `null`, og `Anleggssok` endrer da ingenting, så et sent avbrudd ikke visker ut et nyere søk.
  - Fargeforklaringen har ingen minstebredde på merkene, fordi det ikke finnes et token for den. Linjene starter derfor ikke på samme sted på desktop.
- **`egne-verdier.test.ts`:** Eksempelet `font-[600]` i mønstertestene er byttet ut med `font-[700]` og `min-w-[0]`. Nye tester sjekker at `font-[600]` godtas, og at hvert unntak i `TILLATT` faktisk er et treff for mønstrene.
- **Treff fra Next i `grep`:** `out/_next/static/chunks/34rjkinfk6d4p.js` har «This page couldn’t load» og `prefers-color-scheme: dark`. Det er `next/dist/client/components/builtin/global-error.js`, som `app-router.js` alltid tar med som siste reserve når selve ruteren krasjer. Den kan ikke byttes ut. Feil i appen viser `global-error.tsx`, og HTML- og CSS-filene i `out/` har ingen treff.
- **Verifisert:**
  - `uv run pytest` i `backend/` gir 617 bestått, også testen av det ekte bygget. `git diff` er tom for `openapi.json`, `datasett.json`, `globals.css` og DESIGN.md.
  - `npm test` gir 127 bestått, og `npm run build` lykkes. `out/index.html` har introen, fargeforklaringen, skjemaet med `action="/"` og `name="sok"`, den tomme `aria-live`-meldingen og bunnteksten.
  - Bygget ble servert med uvicorn og testet i Chrome uten vindu over DevTools-protokollen. 59 sjekker besto ved 1080, 600, 375 og 320 px. De dekker alle frontendradene i matrisen: tomt skjema, delvis treff, samme søk igjen, ingen treff, «Uten navn», 500, nettverksfeil og avbrudd. De dekker også Tab gjennom treflisten med `accent-tint`, tilbakeknappen, toppfeltet på `/anlegg/`, «Søk / bytt» til `/#sok` med fokus, direkte lasting av `/#sok` og skjemaet uten JavaScript.
  - Ved 320 og 375 px er det ingen vannrett rulling, også med 634 treff. Toppfeltet er én linje (69 px), fordi logoen og «Søk / bytt» får plass. Bryting ble testet med tekst forstørret til 200 % ved 600 og 700 px: toppfeltet brøt til tre linjer uten vannrett rulling.
  - Ved 600 px blir desktopplassholderen kuttet i det smale feltet.
- **Kontroll i steg 3 (hovedøkten, 2026-11-29):**
  - Kjørte på nytt:
    - `npm test`: 127 bestått.
    - `npm run build`: lykkes.
    - `uv run pytest`: 617 bestått.
    - De to nettleserskriptene mot bygget servert av uvicorn: 59 og 13 sjekker, alle OK.
  - `git diff 088c459` er tom for `openapi.json`, `src/marin/data`, `globals.css` og planleggingsdokumentene.
  - Treffet i `grep` kommer fra `builtin/global-error.js`, som `app-router.js` importerer.
  - Akseptkriteriet om toppfeltet sa «bryter til to linjer» ved 320 px. Det er presisert etter epics.md, fordi innholdet får plass på én linje ved 320 px. Bryting er sjekket med tekst på 200–300 % ved 600, 700 og 1080 px.
  - **Matrisen:**
    - Backendradene dekkes av `test_api_sok.py` og `test_formatering.py`.
    - Frontendradene dekkes av nettleserskriptene. De ligger i scratchpad og er ikke i repoet, fordi frontend ikke har noe verktøy for komponenttester (epic 2: Vitest bare for logikk, resten i README-sjekklisten i 2.11).
    - Logikken bak frontendradene testes i `sok.test.ts` og `format.test.ts`.
- **Kontroll etter rettelsene fra review (hovedøkten, 2026-11-29):**
  - Kjørte på nytt:
    - `npm test`: 138 bestått i 7 filer, også `sokeutfall.test.ts`.
    - `npm run build` og `npx tsc --noEmit`: lykkes.
    - `uv run pytest`: 626 bestått, også testen av det ekte bygget.
    - Begge nettleserskriptene: alle sjekkene OK.
  - `GET /api/anlegg?q=` med 4 301 sifre gir 200.
  - `openapi.json`, datasettet, `globals.css`, `package.json`, lockfila og planleggingsdokumentene er uendret siden baseline.

## Spec Change Log

## Review Triage Log

Første gjennomgang 2026-11-29 med Blind Hunter (B), Edge Case Hunter (E) og Verification Gap (V). Diffen var uten specen, men B leste specen likevel.

| # | Funn | Dom | Begrunnelse | Rute |
|---|------|-----|-------------|------|
| B1 | `sok.py`: `int()` på mer enn 4 300 sifre gir `ValueError` og 500 | medium | Reprodusert med TestClient: 4 301 sifre gir 500. Matrisen «Andre sifre» sier «ikke 500». | patch (gruppe A) |
| E1 | Det samme som B1 | medium | Samme årsak som B1. | patch (gruppe A) |
| B2 | `sok.py`: søketekst i NFD gir ingen treff | low | Reprodusert: NFD-«ådnøy» gir `[]`. Alle navnene er NFC. Rettingen er ett kall, `unicodedata.normalize`. | patch (gruppe B) |
| E2 | Det samme som B2 | low | Samme årsak som B2. | patch (gruppe B) |
| E3 | `sok.py`: doble mellomrom eller NBSP i søket gir ingen treff | low | Reprodusert: «langholmen  n» og «langholmen n» gir `[]`. Ingen navn har doble mellomrom eller NBSP. Rettingen er ett uttrykk, `" ".join(….split())`. | patch (gruppe D) |
| B3 | `sorteringsnokkel`: á, é, ä og ö sorteres etter kodepunkt | false | Navnene i datasettet har bare æ, ø og å utenom ASCII (sjekket). Søket gjelder bare de innebygde dataene, og opplastingen bruker det ikke. | avvist |
| B4 | `global-error.tsx` logger ikke feilen | false | `onCaughtError` i `next/dist/client/react-client-callbacks/error-boundary-callbacks.js` kaller `originConsoleError(thrownValue)` også i produksjon. | avvist |
| B5 | `global-error.tsx` mangler kildehenvisningen | low | Beslutningen legger bunnteksten i rotlayouten, og `global-error` erstatter rotlayouten. Feilsiden viser ingen data og vises sjelden. Å rette det krever en ny felles komponent. | avvist |
| E7 | Det samme som B5 | low | Som B5. | avvist |
| V4 | Det samme som B5 (Other findings) | low | Som B5. | avvist |
| B6 | Ingen tilbakemelding mens søket går, og antall treff leses ikke opp | low | FR6 og EXPERIENCE krever bare opplesing av «ingen treff», og ingen lastetilstand er beskrevet for søket. Å legge det til gir ny tilstand og ny oppførsel. | avvist |
| B7 | `visbareTreff` og tolkningen av utfallet i `Anleggssok` har ingen test | medium | Bekreftet av V2: ingen test importerer dem. | patch (gruppe C) |
| V2 | Det samme som B7. Avbrudd skal ikke gi melding, mens `TypeError` og `ApiFeil` skal | medium | Gap verifisert av V: ingen test dekker det. | patch (gruppe C) |
| B8 | Radene i treflisten reagerer bare på tastaturfokus, ikke hover | false | DESIGN.md: `accent-tint` markerer aktiv rad ved tastaturnavigering og «brukes ellers ikke i retning A». | avvist |
| B9 | Testnavnet for `TILLATT` lover mer enn testen sjekker. Et unntak som ikke lenger brukes, blir stående | low | Lite trolig å møte. Å rette det krever en ny sjekk av bruken under `src/`. | avvist |
| B10 | `test_ruten_tar_blank_soketekst_fra_adressen` tester også «²» og lager egen TestClient | low | Riktig. Rettingen er bare nytt navn og å bruke fixturen `klient`. | patch (gruppe E) |
| B11 | Ingen test sjekker at fylket allerede har vanlig skrivemåte | low | `datasett.json` er committet og endres bare med `forbered`. Å rette det krever en ny test for noe lite trolig. | avvist |
| E4 | Gamle treff vises når `abort()` kommer etter at kroppen er lest | maybe-false | Kommer `abort()` mens kroppen fortsatt er lesbar, avviser `json()` med `AbortError`. For å avgjøre det trengs et kall der `json()` lykkes etter `abort()`. Er det riktig, er det low, så det avvises. | avvist |
| E5 | 2xx som ikke er en liste, gir et uhåndtert løfte | false | Kontrakten er `list[AnleggInfo]`, og ruten svarer alltid med en liste. Det samme ble avvist for 2.2b. | avvist |
| E6 | En enslig surrogat i feltet gir `URIError` i `encodeURIComponent` | low | Skjer nesten aldri med vanlig skriving og innliming. `toWellFormed` krever ES2024-lib og er mer enn en direkte retting. | avvist |
| V1 | Ingen test sjekker innholdet i det ekte bygget: `href="/#sok"`, skjemaet uten JS og bunnteksten | medium | Gap verifisert av V. Feilen med `/#function(){throw …}` skjedde allerede én gang og ble bare funnet i nettleseren. | patch (gruppe F) |
| V3 | Samspillsradene i matrisen sjekkes bare av skript i scratchpad | medium | Gap verifisert av V. Epic 2 legger komponentoppførsel i README-sjekklisten (2.11), og specen forbyr nye verktøy. | defer |

## Design Notes

**Søket i adressen.** `/?sok=` er felles for toppfeltet og forsiden, som i skissen (`marin / ?sok=lang`). Tilbakeknappen fra detaljsiden gir dermed treflisten igjen. `action="/"` med `name="sok"` gjør at skjemaet også virker før JavaScript er lastet.

**Kildehenvisningen.** BarentsWatch-vilkårene krever at «Data levert av BarentsWatch» er godt synlig i appen (README, `issues.md`). Teksten står ikke i UX-dokumentene. Fredrik valgte en bunntekst på alle sider.

**Kommunen gjøres om i API-et, ikke i datasettet.** `datasett.json` og BarentsWatch-leseren er uendret. Omgjøringen skjer ett sted, når API-et lager `AnleggInfo`, så søket, detaljsiden (2.5) og opplastingen (Epic 3) får samme skrivemåte.

## Verification

**Commands:**
- `cd backend && uv run pytest` -- forventet: alle består, og `git diff -- backend/openapi.json` er tom.
- `cd frontend && npm test && npm run build` -- forventet: alle består, og bygget lykkes.
- `grep -rl "This page couldn't load\|prefers-color-scheme: dark" frontend/out` -- forventet: ingen treff. Kommer et treff fra andre deler av Next, føres det i Implementation Notes.

**Manual checks:**
- Kjør `npm run build` og så `uv run uvicorn marin.api.app:app` i `backend/`. Prøv matriseradene for frontend på `http://127.0.0.1:8000/`, med smal og bred bredde.
