---
title: 'Story 2.10: Husket anlegg'
type: 'feature'
created: '2026-12-02'
status: 'done'
route: 'dispatch'
baseline_commit: '4869dc4fba2296be3e7cfe93c4d29df19af977d1'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-Marin-2026-11-11/mockups/key-detaljside.html'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Kari må søke opp anlegget sitt hver gang hun åpner Marin. Onsdagssjekken skal gå rett til detaljsiden for anlegget hun så sist (FR6a, FR6b, NFR6, AD-8, AD-15).

**Approach:** Detaljsiden husker lokalitetsnummeret etter et vellykket svar for et innebygd anlegg. Når appen åpnes på forsiden, sendes Kari videre til `/anlegg/?nr={nr}&husket=1`, der «Sist viste anlegg» står over tittelen.

## Boundaries & Constraints

**Always:**
- **Lagring (AD-8):** all lesing og skriving går gjennom `frontend/src/lib/husketAnlegg.ts`, i `localStorage` under `marin.sistViste`, og bare lokalitetsnummeret. Det lagres etter hvert vellykket `Detaljsvar` med `kilde = innebygd`, også etter bytte av uke. Mangler lagringen eller kaster den, går appen videre som om ingenting var husket.
- **Åpning (AD-15):** forsiden sender videre, og erstatter `/` i historikken, bare når dokumentet ble åpnet på `/`, uten `sok` i adressen og ikke med tilbake/frem, og bare én gang per dokument. En ny lasting av `/` er en ny åpning. Intern navigasjon (logoen, «Bytt anlegg», «Søk / bytt», søk) gir aldri omdirigering.
- **Åpnet fra Marin (beslutning, Fredrik 2026-12-03):** den som åpner «Bytt anlegg» i en ny fane, vil bytte anlegg der. Et dokument som åpnes på `/` fra en side i Marin, altså med henvisning fra samme opphav, gir derfor forsiden. Det gjelder logoen og «Bytt anlegg» i en ny fane, og en full sidelasting etter en deploy. En ny lasting av en slik fane er fortsatt en ny åpning.
- **Omdirigeringen (beslutning, Fredrik 2026-12-02):** skjer i en effekt på forsiden med `router.replace`, etter at appen er lastet. Forsiden kan blinke et øyeblikk før detaljsiden, og den virker uten JavaScript.
- **Nummeret finnes ikke lenger:** detaljsiden får 404 og går til forsiden som før, uten feilmelding. Er nummeret det huskede, glemmes det, så neste åpning går rett til forsiden.
- En verdi i lagringen som ikke bare er sifre, regnes som at ingenting er husket.
- **«Sist viste anlegg»** står over tittelen i `caption` og `ink-secondary`, som `crumb` i skissen, bare når adressen har `husket=1`. Det blir stående ved bytte av uke. Analyseuka er standarduka, 2026 uke 42.
- Faste tekster bare i `tekster.ts`, og bare tokenklasser.

**Never:**
- Ikke lagre analyseuke, lusetall, navn eller noe annet enn nummeret, verken i `localStorage`, `sessionStorage` eller cookies.
- Ingen opplasting (Epic 3), sjekkliste (2.11) eller nye pakker.
- Ingen endring i backend, `openapi.json`, `schema.ts`, `globals.css` eller planleggingsdokumentene.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Første besøk | tom lagring, `/` åpnes | Forsiden | N/A |
| Husket | `marin.sistViste = "12594"`, `/` åpnes | `/anlegg/?nr=12594&husket=1` med «Sist viste anlegg» og uke 42 | N/A |
| Annen uke sist | 12594 vist med 2025 uke 30, fanen lukkes, `/` åpnes | Detaljsiden med uke 42 | N/A |
| Intern navigasjon | husket, logoen eller «Bytt anlegg» | Forsiden med intro og fargeforklaring | N/A |
| Ny fane fra Marin | husket, logoen eller «Bytt anlegg» åpnet i ny fane, eller full sidelasting fra en side i Marin | Forsiden. En ny lasting sender videre. | N/A |
| Søk i adressen | husket, `/?sok=Kårvik` åpnes | Forsiden med treffene | N/A |
| Ukjent nummer | `"99999999"` | Forsiden uten feilmelding, nummeret er glemt | 404 → `router.replace('/')` |
| Ugyldig verdi | `"abc"` eller tom tekst | Forsiden | Ignoreres |
| Lagringen feiler | `localStorage` mangler eller kaster | Forsiden og detaljsiden virker | Fanges i `husketAnlegg` |
| Opplastet svar | `kilde = opplastet` | Lagres ikke | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/app/page.tsx` -- forsiden, en serverkomponent. Omdirigeringen kommer i en liten klientkomponent her, utenfor `<Suspense>`.
- `frontend/src/components/Detaljer.tsx` -- `Detaljer` leser `nr` med `useSearchParams` og skal også lese `husket`. `Anleggsdetaljer` kaller `lagDetaljhenter(nr, setTilstand, () => router.replace('/'))`: lagre etter svar, glem ved 404. `Detaljvisning` har rekkefølgen, og «Sist viste anlegg» kommer foran `Tittel`.
- `frontend/src/lib/detaljutfall.ts` -- `gyldigNr` (bare sifre) gjenbrukes til verdien i lagringen. `lagDetaljhenter` er uendret.
- `frontend/src/components/Toppfelt.tsx` -- logoen og «Bytt anlegg» er `<Link href="/">`, «Søk / bytt» er `/#sok`. Uendret.
- `frontend/src/tekster.ts` -- `detaljside` får «Sist viste anlegg».
- `frontend/src/app/globals.css` -- `text-caption` (14px) og `text-ink-secondary` finnes. Uendret.
- `frontend/tests/detaljside.test.tsx` (`tegnSiden`), `analyseukevelger.test.tsx` (komponent kalt som funksjon) og `hentdetaljer.test.ts` (`vi.stubGlobal`) -- mønstrene. Det finnes ikke noe DOM-miljø, så `localStorage` og `performance` byttes ut med `vi.stubGlobal`, og samspillet sjekkes i Chrome.

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/lib/husketAnlegg.ts` og `frontend/tests/husketAnlegg.test.ts` -- husk etter svar, les, glem, og adressen ved åpning ut fra adressen dokumentet ble åpnet med og navigasjonstypen -- tåler manglende og feilende lagring, testbart uten DOM.
- [x] `frontend/src/components/Apning.tsx` og `frontend/src/app/page.tsx` -- omdirigeringen på forsiden -- AD-15.
- [x] `frontend/src/components/Detaljer.tsx` og `frontend/tests/detaljside.test.tsx` -- lagre etter svar, glem ved 404, «Sist viste anlegg» ved `husket=1`.
- [x] `frontend/src/tekster.ts` -- «Sist viste anlegg».
- [x] `README.md` -- setningen om hva frontendtestene sjekker.

**Acceptance Criteria:**
- Gitt en ny fane i Chrome etter at et anlegg er vist, når `/` åpnes, så vises detaljsiden for anlegget med «Sist viste anlegg» og uke 42, og tilbakeknappen går ikke til forsiden.
- Gitt detaljsiden etter omdirigeringen, når logoen eller «Bytt anlegg» brukes, så vises forsiden, og den blir stående.
- Gitt nettleseren etter flere anlegg og uker, så har `localStorage` bare `marin.sistViste` med et lokalitetsnummer, og `sessionStorage` og cookies er tomme.
- Gitt `localStorage` som kaster, når appen åpnes og et anlegg vises, så virker forsiden og detaljsiden uten feil i konsollen.
- Gitt 320px og 200 % tekst, så gir «Sist viste anlegg» ingen vannrett rulling.

## Implementation Notes

- Lesefunksjonen heter `husketNr`. `adresseVedApning` bruker opp flagget ved første kall, uansett svar, så forsiden sender aldri videre senere i samme dokument (logoen, «Bytt anlegg», søk eller etter 404).
- `huskAnlegg` kjøres i en effekt på `tilstand.svar` i `Anleggsdetaljer`, så nummeret lagres etter hvert svar, også etter bytte av uke. 404-kallet gjør `glemAnlegg(nr)` før `router.replace('/')`.
- «Uten `sok` i adressen» gjelder både `/?sok=…` og `/#sok`, så «Søk / bytt» åpnet i en ny fane gir forsiden med fokus i søkefeltet. Andre ankre sender videre.
- Verifisert 2026-12-03 før review: `npm test` 417 grønne (18 filer), `tsc` og `npm run build` uten feil. Chrome mot bygget: `huskesjekk.mjs` 58 sjekker (alle ni matriseradene, AC 1–5 og `/#sok`), 2.7-sjekken 265, 2.8-grafsjekken 1 403 og 2.9-sjekken 72, alle uten feil.
- 2.7-sjekken åpnet `/` etter å ha vist anlegg og ventet forsiden, men 2.10 sender da videre som den skal. Sjekken glemmer nå det huskede anlegget før den åpner `/`.
- Etter review: typen heter `Apningsinfo`, `#sok` kommer fra `SOKEFELT_ID`, og `tests/husketkobling.test.tsx` kaller `Forside`, `Apning`, `Detaljer` og `Anleggsdetaljer` som funksjoner med effektene kjørt med en gang. `npm test` 427 grønne (19 filer), `tsc` og `npm run build` uten feil, og `huskesjekk.mjs` 58 sjekker uten feil mot det nye bygget.
- Etter beslutningen 2026-12-03 (Spec Change Log): `Apningsinfo` har `fraMarin`, som er sann når `document.referrer` har samme opphav som adressen dokumentet ble åpnet med. `adresseVedApning` gir `null` for `navigate` fra Marin. `npm test` 434 grønne (19 filer), `tsc` og `npm run build` uten feil, og `huskesjekk.mjs` 64 sjekker uten feil: ny fane med henvisning fra Marin gir forsiden, ny lasting av den sender videre, full sidelasting fra detaljsiden gir forsiden, og en lenke fra et annet nettsted sender videre.

## Spec Change Log

- **2026-12-03, etter review:** Fredrik avgjorde B1 og E4 fra review: «Du bytter anlegg i en annen fane.» Den låste delen fikk regelen «Åpnet fra Marin» og en rad i matrisen. Avverget: logoen eller «Bytt anlegg» i ny fane, og en full sidelasting etter en deploy (E3), ga det huskede anlegget i stedet for forsiden. KEEP: alt annet i 2.10 står som før, også at en ny lasting, en ekstern lenke, et bokmerke og adressefeltet sender videre.

## Review Triage Log

Blind Hunter (B), Edge Case Hunter (E) og Verification Gap (V), 2026-12-03. 18 funn. Hovedøkten kontrollerte påstandene mot koden, backend og AD-15, og rettet. De nye koblingstestene ble kjørt mot seks bevisste feil, og alle seks ble fanget.

| # | Funn | Dom | Begrunnelse | Rute |
|---|------|-----|-------------|------|
| B1 | Logoen eller «Bytt anlegg» åpnet i ny fane, og F5 på forsiden, sender til det huskede anlegget | low | En ny fane er et nytt dokument åpnet på `/`, og det er en åpning etter den låste regelen. En ny lasting er en ny åpning etter den samme regelen. Midtklikk på lenkene i toppfeltet er sjeldent, og ett klikk til gir forsiden. En sperre ut fra `document.referrer` er en ny gren. | avvist |
| B2 | `'#sok'` står i `husketAnlegg.ts` selv om `adresser.ts` har `SOKEFELT_ID` | low | Stemmer. Endres `SOKEFELT_ID`, slutter `/#sok` stille å stoppe omdirigeringen, fordi `Toppfelt` bygger lenken fra konstanten. Rettet med `` `#${SOKEFELT_ID}` ``. En egen hjelper for detaljadressen er ny offentlig flate og trengs ikke for feilen. | patch |
| B3 | `husket=1` blir stående i adressen, så «Sist viste anlegg» vises i et bokmerke eller en delt lenke | low | Stemmer for en delt lenke og for et bokmerke etter at et annet anlegg er vist, og det gjelder bare teksten. Ved ny lasting er teksten sann. Å fjerne flagget fra adressen strider mot den låste regelen om at teksten står bare ved `husket=1`, og en sperre mot lagret nummer er en ny gren. | avvist |
| B4 | Siden hopper én tekstlinje ved direkte lasting av en `husket=1`-adresse | low | Stemmer. Det statiske bygget har bare reserven, og den kan ikke vite om `husket=1`, fordi adressen ikke finnes i bygget. Det skjer bare ved ny lasting eller bokmerke, og navnelinja kommer uansett når anlegget er hentet. | avvist |
| B5 | `sprint-status.yaml` sier `in-progress` mens spec-en sier `in-review` | false | Steg 5 setter `review` og `last_updated`. Underveis i review er `in-progress` riktig, og i 2.9 skjedde endringen i commiten fra steg 5. | avvist |
| B6 | Chrome-skriptene som spec-en viser til, og endringen i 2.7-sjekken, ligger ikke i repoet | low | Stemmer, men det er praksisen siden 2.4, og den er ført opp som utsatt arbeid for 2.4 og 2.9. Ikke forårsaket av denne storyen. | defer |
| B7 | Koblingen i komponentene har ingen automatisk test: `replace` i `Apning`, `huskAnlegg` i effekten og `glemAnlegg` før `replace('/')` | medium | Samme som V1 og V3. Rettet i `tests/husketkobling.test.tsx`. | patch |
| B8 | Typen `Apning` i `husketAnlegg.ts` og komponenten `Apning` har samme navn | low | Stemmer. En fil som trenger begge, som en test av komponenten med typen, får et navnesammenstøt. Rettet ved å kalle typen `Apningsinfo`. | patch |
| B9 | Testene for `glemAnlegg` dekker ikke manglende lagring | low | Stemmer. Koden er riktig, fordi `try` fanger `TypeError`, men raden i matrisen sier «mangler eller kaster». Rettet med ett tilfelle til. | patch |
| B10 | Skjermleserbrukere får ikke vite hvorfor de havnet på detaljsiden | false | «Sist viste anlegg» er det første i `main` og leses rett før `h1` i lesefølgen. Fanetittelen med navnet leses opp ved ruteskiftet. Ingenting skjuler teksten. | avvist |
| E1 | `lokalitetsnr` som er `null`, lagres som teksten `'null'` | false | Innebygde svar kommer fra `finn_anlegg` (`backend/src/marin/api/app.py:102`), som bare gir et anlegg der `info.lokalitetsnr == lokalitetsnr`, altså et heltall. Opplastede svar lagres ikke. | avvist |
| E2 | En 404 for `nr` med ledende nuller glemmer ikke det lagrede nummeret | low | Stemmer bare når noen skriver adressen med ledende nuller for et nummer som er fjernet fra dataene. Neste åpning sender videre med det lagrede nummeret, får 404 og glemmer det da. Normalisering er en ny gren. | avvist |
| E3 | Logoen eller «Bytt anlegg» gir en full sidelasting etter en ny deploy, og da sender forsiden videre | low | Stemmer. Next laster hele siden når bygget er byttet, og et nytt dokument på `/` er en åpning. Det gjelder bare første interne klikk etter en deploy i en åpen fane, og neste klikk gir forsiden. En sperre ut fra `document.referrer` er en ny gren. | avvist |
| E4 | Logoen eller «Bytt anlegg» åpnet i ny fane sender til det huskede anlegget | low | Samme som B1. | avvist |
| E5 | `husket=1` for et nummer som ikke er det lagrede, gir «Sist viste anlegg» | low | Samme som B3. | avvist |
| V1 | Ingen test kjører `Apning` eller sjekker at forsiden har den | medium | Forhåndsverifisert. Rettet i `tests/husketkobling.test.tsx`: `Forside` har `Apning`, og `Apning` kaller `replace` én gang med `/anlegg/?nr=12594&husket=1` og aldri `push`. Fanger uten `<Apning />` og `push`. | patch |
| V2 | Ingen test sjekker at `Detaljer` leser `husket=1` og sender det videre | low | Forhåndsverifisert. Rettet: adressen fra `adresseVedApning` gir `husket` hos `Anleggsdetaljer` og `Detaljvisning`, og `husket=0` og `husket=true` gir det ikke. Fanger `=== 'true'` og manglende `husket={husket}`. | patch |
| V3 | Ingen test sjekker at `Anleggsdetaljer` husker svaret og glemmer et ukjent nummer | medium | Forhåndsverifisert. Rettet: svaret lagrer nummeret, ingenting lagres før svaret, og nummeret er glemt når `replace('/')` kalles. Fanger manglende `huskAnlegg` og `glemAnlegg`. | patch |

## Design Notes

Avgjørelsen er en ren funksjon i `husketAnlegg.ts`, så den kan testes uten nettleser. Adressen dokumentet ble åpnet med, og navigasjonstypen leses fra `performance.getEntriesByType('navigation')` og endres ikke av intern navigasjon. Et flagg på modulnivå hindrer en ny omdirigering når forsiden tegnes igjen i samme dokument, for eksempel etter 404.

```ts
// `/anlegg/?nr=12594&husket=1` første gang, ellers `null`.
const adresse = adresseVedApning();
```

## Verification

**Commands:**
- `cd frontend && npm test` -- expected: alle består
- `cd frontend && npx tsc --noEmit && npm run build` -- expected: ingen feil

**Manual checks (if no CLI):**
- Chrome over DevTools mot bygget: ny fane, logoen, «Bytt anlegg», tømt lagring, ukjent og ugyldig nummer, lagring som kaster, tilbake/frem, ny lasting, 320px og 200 % tekst. Sjekkene fra 2.7, 2.8 og 2.9 kjøres på nytt.
