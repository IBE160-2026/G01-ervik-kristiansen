---
title: 'Story 2.4: Forside og søk'
type: 'feature'
created: '2026-11-27'
status: 'ready-for-dev'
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
- [ ] `backend/src/marin/kjerne/formatering.py` og `backend/tests/test_formatering.py` -- `format_kommune` etter beslutningen.
  - Testen dekker matriseraden Kommune.
  - For alle kommunene i datasettet sjekker den at `format_kommune(k).upper() == k`, og at ingen ord unntatt «i» og «og» starter med liten bokstav.
- [ ] `backend/src/marin/api/sok.py` -- `sok(anlegg, q) -> list[kjerne.AnleggInfo]` etter Always, med norsk sorteringsnøkkel.
- [ ] `backend/src/marin/api/app.py` -- `sok_anlegg` bruker `sok` og gjør treffene om til API-modellen med `format_kommune`. Lag det som en hjelper som Story 2.5 kan bruke.
- [ ] `backend/tests/test_api_sok.py` -- matriseradene for backend, gjennom funksjonen og `TestClient`. Fjern `SOK` fra 501-testen.
- [ ] **`frontend/src/api/sok.ts` og `frontend/tests/sok.test.ts`:**
  - `sokAnlegg(q, signal)` bruker `hentJson` mot `/api/anlegg?q=` med `encodeURIComponent`.
  - Testen sjekker adressen for æ, ø, å, mellomrom og `&`.
- [ ] **`frontend/src/lib/format.ts` og `frontend/tests/format.test.ts`:**
  - `formatTreffMeta(anlegg)` gir «Lokalitetsnr. 12345 · Hitra, Trøndelag». Mangler kommune eller fylke, står bare det som finnes. Mangler begge, står bare nummeret.
  - Testen dekker alle fire tilfellene.
- [ ] `frontend/src/tekster.ts` -- alle de nye tekstene, og bare der:
  - ordrett fra skissen: intro, «Statusfargene», merkelappene og linjene i fargeforklaringen, «Finn anlegget ditt», etiketten, begge plassholderne og «Søk»
  - «Bytt anlegg» og «Søk / bytt»
  - ingen treff, den generelle feilen fra Always, «Uten navn» og «Lokalitetsnr.»
  - feilsiden: «Noe gikk galt.», «Prøv igjen» og «Gå til forsiden»
  - kildehenvisningen «Data levert av BarentsWatch»
- [ ] **`frontend/src/components/`:**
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
- [ ] **`frontend/src/app/page.tsx`:**
  - Øverst står `Toppfelt forside` og en `h1` med `sr-only` og appnavnet. Så kommer introen, «Statusfargene» og «Finn anlegget ditt».
  - `<Suspense>` rundt delen som leser `sok`.
  - `#sok` gir fokus i feltet når siden lastes.
- [ ] `frontend/src/app/anlegg/page.tsx` og `not-found.tsx` -- `<Toppfelt />` over `main`.
- [ ] `frontend/src/app/global-error.tsx` -- egen `<html lang="nb">`, `import './globals.css'`, `<title>`, overskrift, «Prøv igjen» (`retry`) og en lenke til forsiden.
- [ ] `frontend/tests/egne-verdier.test.ts` -- `TILLATT = ['font-[600]']` med begrunnelse. Rett også toppkommentaren.
- [ ] `frontend/src/app/layout.tsx` -- bunnteksten etter beslutningen. Lenken er minst `target-min` høy på mobil og `target-min-inline` på desktop, som i `not-found.tsx`.

**Acceptance Criteria:**
- Gitt `uv run pytest`, når testene kjører, så består alle, og `openapi.json` er uendret.
- Gitt `npm test` og `npm run build`, når de kjører, så består begge. `out/index.html` har introen, fargeforklaringen og skjemaet, og ingen `prefers-color-scheme: dark`.
- Gitt bygget servert med uvicorn, når en tester søk, ingen treff, toppfeltet på `/anlegg/`, `/#sok` og Tab gjennom treflisten, så stemmer frontendradene i matrisen.
- Gitt en bredde på 320px, når forsiden og `/anlegg/` vises, så er det ingen vannrett rulling, og toppfeltet bryter til to linjer.

## Implementation Notes

## Spec Change Log

## Review Triage Log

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
