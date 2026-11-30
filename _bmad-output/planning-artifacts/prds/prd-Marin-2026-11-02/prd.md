---
title: "PRD: Marin"
status: final
created: 2026-11-03
updated: 2026-11-25
inputs:
  - briefs/brief-Marin-2026-09-17/brief.md
  - briefs/brief-Marin-2026-09-17/addendum.md
  - briefs/brief-Marin-2026-09-17/tilbakemelding-product-brief.md
  - prds/prd-Marin-2026-11-02/tilbakemelding-prd.md
  - ux-designs/ux-Marin-2026-11-11/EXPERIENCE.md
  - architecture/architecture-Marin-2026-11-16/ARCHITECTURE-SPINE.md
---

# PRD: Marin

> **Status: endelig.** Den første backtestkjøringen (A5) ble gjort 2026-11-25, og tallene står i kap. 11. Kontrollen av fasit (A4) ble gjort 2026-11-18.

## 1. Formål og bakgrunn

Marin er en web-app som gir driftsledere og fiskehelseansvarlige ved norske lakseoppdrettsanlegg en tidlig indikator på at anlegget kan være på vei mot å bryte lakselusgrensen. Appen trekker en trendlinje gjennom de siste ukenes lusetall og sammenligner den med grensen som gjelder i hver av de kommende ukene.

Problemet, løsningen og avgrensningene er beskrevet i product brief (`briefs/brief-Marin-2026-09-17/brief.md`).

**Normativ kilde.** Briefen i commit `633ca2f` er normativ for reglene R1–R5, testtilfellene T1–T12 og suksesskriteriene SK1–SK5. Tabellen under er en kortversjon, slik at kravene kan leses uten briefen. Hvis kortversjonen og briefen er uenige, gjelder briefen. Endres briefen, oppdateres PRD-en og commit-hashen her samme dag.

| Regel | Kortversjon | Brief |
|---|---|---|
| Grense | 0,2 voksne hunnlus per fisk i uke 16–21 (sør) og uke 21–26 (nord), ellers 0,5. En verdi ≥ grensen er brudd. Nord = Nordland, Troms og Finnmark, ellers sør. | R1 |
| Vindu | De 5 siste ukene, t − 4 til og med t. Minst 3 uker med telling, ellers «for lite data». t er høyst én uke eldre enn analyseuka, ellers «ingen ny telling». | R2 |
| Trend | Lineær regresjon med løpende ukenummer som x (årsskiftet er ett steg på +1). Estimatet avrundes til 2 desimaler (halvdeler opp), og negative estimater settes til 0. | R2 |
| Horisont | Uke a + 1 til og med a + 6, regnet fra analyseuka a. Hver uke sammenlignes med grensen som gjelder i den uka. | R2, R3 |
| Statusfarge | Rød: brudd nå eller grensen nås om 1–3 uker. Gul: 4–6 uker. Grønn: ingen kryssing innen 6 uker. Grå: ingen prognose. | R4 |
| Rekkefølge | 1) ukjent område, 2) ingen ny telling, 3) brudd nå, 4) for lite data, 5) prognose. Den første som slår til, gjelder. | R4 |

Andre ID-er fra briefen som brukes i PRD-en:

- **R6 / T1–T12:** testtilfeller med fasit
- **SK1–SK5:** suksesskriteriene i briefen, nummerert i samme rekkefølge

Hvert krav i PRD-en har en ID (FR, NFR), slik at epics, stories og tester kan vise til kravet. De åpne punktene A1–A6 (kap. 12) er PRD-ens egne ID-er. Briefen bruker ikke A-ID-er.

**Ordliste**

| Begrep | Betydning |
|---|---|
| Anlegg | Én lokalitet i BarentsWatch-dataene, identifisert med lokalitetsnummer. «Anlegg» og «lokalitet» betyr det samme. |
| Område | «Sør» eller «nord» etter R1. Avgjør hvilken vårgrense som gjelder. Mangler fylke, er området «ukjent» (FR3). |
| Grense | Lusegrensen for et område i en bestemt uke (R1). |
| Telling | En uke der `Voksne hunnlus` har en verdi (FR2). |
| Analyseuke (a) | Uka brukeren ser prognosen fra. Bare data til og med a brukes (FR7–FR8). |
| t | Siste uke med telling til og med a, høyst én uke eldre enn a (R2). Vinduet for trendlinja slutter i t. |
| Estimat | Verdien trendlinja gir for en kommende uke, avrundet til 2 desimaler (R2). |
| Uker til grensen | Antall uker fra a til første uke der estimatet er ≥ grensen (R2, R3). |
| Brudd nå | Siste målte verdi er ≥ grensen som gjelder i analyseuka. Gir rød status uten prognose (R2, R4). |
| Status | Resultatet appen viser for et anlegg og en analyseuke: rød, gul, grønn eller grå, alltid med symbol og tekst (R4). |
| Varsel | Rød status. I presisjonen teller bare rød status med prognose («✕ Varsel …»), ikke «✕ Brudd nå» (R4, SK2, FR28). |
| Kryssing | En uke med telling ≥ grensen der forrige telling var under (SK2). |
| Rød periode | Sammenhengende uker med rød status. Alle andre statuser bryter den (SK2). |
| Treffandel | Andelen kryssinger der en rød periode begynte 2–4 uker før. Kryssinger før 2025 uke 9 er ikke med (SK2, M1). |
| Presisjon | Andelen varsler (uker med «✕ Varsel …») der minst én telling i de 4 neste ukene er ≥ grensen. Varsler etter 2026 uke 38 er ikke med (SK2, M1-C, FR28). |
| Detaljside | Skjermbildet som viser status, graf, tabell og forklaringer for ett anlegg og én analyseuke (kap. 5.5, kap. 8). |

## 2. Mål

| ID | Mål | Måles ved |
|---|---|---|
| M1 | Brukeren får et forvarsel før grensen brytes, ikke bare et øyeblikksbilde | SK2: treffandel minst 25 % i backtesten |
| M1-C | Motmål til M1: varslene skal ikke være så ofte falske at de mister verdi | Presisjon (FR28), rapportert ved siden av treffandelen og vist i FR19. Se reaksjonen under. |
| M2 | Reglene er implementert riktig og kan kontrolleres av gruppen | SK1 (T1–T12 består) |
| M3 | Brukeren forstår status på ett anlegg uten datafaglig bakgrunn | SK3, SK4 |
| M4 | Sensor kan kjøre appen og testene selv | SK5 |

**Reaksjon på M1-C, bestemt før tallet er kjent:** er presisjonen under **20 %** i den endelige backtesten, omformuleres FR19-teksten og beskrivelsen i kap. 1, slik at Marin presenteres som en *tidlig indikator* som sier at brukeren bør følge ekstra med, ikke som et pålitelig varsel. M1-C avgjør ikke om SK2 er oppfylt.

**Utfall av A5 (2026-11-25):** presisjonen ble 13,3 %, under 20 %, så reaksjonen på M1-C slo inn. Første setning i kap. 1 og FR19 er endret med tekstene som ble låst før kjøringen. Treffandelen ble 16,3 %, under 25 %, så SK2 og M1 er ikke oppfylt. Det endrer ingen tekster i appen. Tallene står i kap. 11.

## 3. Brukere

**Primærbruker:** driftsleder eller fiskehelseansvarlig ved ett oppdrettsanlegg. Har god kjennskap til lakselus og lusegrensene, men ingen datafaglig bakgrunn. Vil vite: *Hvor lenge har jeg før grensen nås, og hvor sikker er den vurderingen?*

**Sensor/fagperson:** vil kjøre appen lokalt, prøve den på kjente historiske situasjoner og se at reglene stemmer.

Sekundærbrukere (regionledere med mange anlegg) er ikke utforsket og er ikke med i v1. Derfor har v1 ingen samlet oversikt over alle anlegg.

## 4. Brukerreiser

Hovedpersonen i alle tre reisene er Kari, driftsleder på et anlegg på Hitra i Trøndelag (område sør). Hun kjenner lusegrensene godt, men har ingen datafaglig bakgrunn. Samme person brukes i UX-dokumentet (`ux-designs/ux-Marin-2026-11-11/EXPERIENCE.md`).

### J1 Sjekk status for mitt anlegg

*Onsdag morgen sitter Kari på kontoret. Siste telling er lagt inn, og hun vil vite om hun må planlegge avlusing de neste ukene.*

1. Kari åpner appen. Har hun sett på anlegget sitt før i samme nettleser, åpner Marin detaljsiden for det direkte (FR6b). Ellers ser hun forsiden med en kort forklaring av Marin og fargene (FR6a) og søker opp anlegget på navn eller lokalitetsnummer (FR4, FR6).
2. Hun velger anlegget fra treflisten, der kommune og fylke skiller det fra anlegg med samme navn (FR5).
3. Detaljsiden viser status med farge, symbol, tekst og en forklarende setning (FR15, FR15a). Den viser også de siste ukenes lusetall, trendlinja fram i tid, grensen per uke og estimert uke for når grensen nås (FR16–FR18).
4. Kari vurderer om tiltak må planlegges. Teksten om usikkerhet minner henne om hvor ofte varslene slår til (FR19).

### J2 Se hvilken status Marin ville vist tidligere

*Kari husker et brudd i vår og vil vite om Marin ville gitt varsel i tide, før hun stoler på statusen hun ser nå.*

1. Fra detaljsiden velger Kari en tidligere analyseuke, f.eks. noen uker før bruddet (FR7).
2. Appen regner prognosen på nytt med bare de dataene som fantes til og med den uka (FR8), og viser hvilken uke prognosen er regnet fra (FR9).
3. Kari ser hva Marin ville vist da. For å se hva som faktisk skjedde, velger hun en senere analyseuke.

### J3 Få prognose på egne lusetall

*Kari har nettopp talt lus. Tallet er ikke med i utdraget, og hun vil se prognosen med de nyeste tallene.*

1. Kari går til opplastingssiden og laster opp et Excel-uttrekk fra BarentsWatch eller en CSV-fil fra sitt eget regneark (FR21, FR21b, FR22).
2. For Excel-filer med fylke viser appen området den har utledet. For CSV-filer og Excel-filer uten fylke velger Kari område, sør eller nord (FR23, FR23a).
3. Appen validerer fila og viser feil på en forståelig måte (FR24), eller viser detaljsiden for de opplastede dataene, merket «Dine opplastede tall» i statusboksen (FR25, FR25a).
4. Dataene lagres ikke, verken på serveren eller i nettleseren. De forsvinner når fanen lukkes eller siden lastes på nytt, når Kari går bort fra detaljsiden for dem, eller når en ny fil lastes opp (FR26).

## 5. Funksjonelle krav

Krav som gjelder det brukeren ser, har **testbare konsekvenser** med konkrete verdier. En story er ferdig når alle konsekvensene for kravene den dekker, er oppfylt. Eksemplene bruker data fra testtilfellene i briefen (R6). Fasiten er kontrollert (A4).

UX-1 til UX-7 i sporingskolonnen viser til tilleggene fra UX-steget (`ux-designs/ux-Marin-2026-11-11/EXPERIENCE.md`, «Avvik og tillegg til PRD»), ført inn 2026-11-16.

### 5.1 Datagrunnlag

| ID | Krav | Sporing |
|---|---|---|
| FR1 | Appen bruker lusetall fra BarentsWatch-utdraget i `data/barentswatch/` (2025 uke 1 til og med 2026 uke 42). Uker etter 2026 uke 42 leses ikke inn. Et skript gjør utdraget om til en forhåndsbehandlet datafil som committes, og appen leser den fila (arkitektur AD-10). | Omfang, SK5 |
| FR2 | En uke regnes som «uke med telling» når `Voksne hunnlus` har en verdi. Uker uten verdi regnes som uker uten telling, og ingen verdier fylles inn. | R2 |
| FR3 | Område (sør/nord) utledes av kolonnen `Fylke` etter R1. Mangler fylke, får anlegget område «ukjent». | R1 |

### 5.2 Søk og valg av anlegg

| ID | Krav | Sporing |
|---|---|---|
| FR4 | Brukeren kan søke etter anlegg på lokalitetsnavn (delvis treff, uavhengig av store og små bokstaver) eller lokalitetsnummer. | J1, SK3 |
| FR5 | Treflisten viser lokalitetsnavn, lokalitetsnummer, kommune og fylke, slik at anlegg med like navn kan skilles fra hverandre. | J1, SK3 |
| FR6 | Gir søket ingen treff, viser appen en melding om det. | J1 |
| FR6a | Forsiden viser én setning om hva Marin er og en fargeforklaring for statusene rød, gul, grønn og grå, hver med farge, symbol og navn. Forsiden ser lik ut ved første besøk og når brukeren kommer dit via «Bytt anlegg». | J1, SK4, UX-2 |
| FR6b | Marin husker sist viste innebygde anlegg per nettleser og enhet, uten innlogging. Finnes et husket anlegg i datagrunnlaget, åpner Marin detaljsiden for det direkte, med «Sist viste anlegg» over tittelen og analyseuka satt til standardvalget i FR7. Ellers åpnes forsiden. Bare lokalitetsnummeret lagres. Analyseuke, lusetall og opplastede data lagres ikke (FR26, NFR6). Lagringsteknikken avgjøres i arkitektursteget. | J1, UX-1 |

**Testbare konsekvenser**

- **FR6a** (1) Forsiden viser introsetningen og alle fire statusfargene med symbol og navn. (2) Forklaringen vises også når brukeren kommer til forsiden via «Bytt anlegg» med et husket anlegg.
- **FR6b** (1) Brukeren viser et anlegg med analyseuke 2025 uke 30, lukker fanen og åpner appen igjen i samme nettleser. Da vises detaljsiden for samme anlegg med «Sist viste anlegg» og analyseuke 2026 uke 42. (2) Ved første besøk, eller etter at nettleserdataene er tømt, åpnes forsiden. (3) Etter at brukeren har sett opplastede data, viser neste åpning det sist viste innebygde anlegget, eller forsiden. Opplastede data vises aldri. (4) Finnes ikke det huskede lokalitetsnummeret lenger i datagrunnlaget, åpnes forsiden uten feilmelding. (5) Nettleseren inneholder ingen lusetall fra Marin, bare lokalitetsnummeret.

### 5.3 Analyseuke

| ID | Krav | Sporing |
|---|---|---|
| FR7 | Brukeren kan velge analyseuke (ISO-år og ISO-uke) fra og med 2025 uke 1 til og med 2026 uke 42. Standardvalg er 2026 uke 42. Uke 53 kan bare velges for ISO-år som har uke 53. | J2 |
| FR8 | Prognosen for en valgt analyseuke bruker bare tellinger til og med analyseuka. Data etter analyseuka påvirker ikke prognosen. t er siste uke med telling til og med analyseuka, og kan være høyst én uke eldre enn analyseuka. Er t eldre enn det, gir appen ingen prognose og viser «ingen ny telling» (R2, R4). | J2, SK2, R2, T10 |
| FR9 | Detaljsiden viser teksten «Prognose regnet fra uke {uke}, {år}» i statusboksen. | J2 |

**Testbare konsekvenser**

- **FR7** (1) Uten eget valg er analyseuka 2026 uke 42. (2) 2026 uke 43 og 2024 uke 52 kan ikke velges. (3) 2025 uke 53 finnes ikke i valget, fordi ISO-året 2025 har 52 uker.
- **FR8** (1) Anlegg i sør med tellingene fra T5 (uke 30–34: 0,06 / 0,12 / 0,18 / 0,24 / 0,30) og en ekstra telling 0,90 i uke 36: prognosen med analyseuke 34 er identisk med prognosen når tellingen i uke 36 fjernes (gul, grensen nås om 4 uker). (2) Samme data med analyseuke 36 gir «✕ Brudd nå». (3) T10: analyseuke 42 med siste telling i uke 40 gir «– Ingen ny telling siden uke 40» og ingen prognose.
- **FR9** (1) Velges 2026 uke 30, står det «Prognose regnet fra uke 30, 2026». (2) Byttes analyseuka til uke 25, endres teksten, status, graf og tabell (FR15–FR17) samtidig. Ingen av dem viser den gamle uka. (3) Teksten vises også ved grå status og ved brudd nå.

### 5.4 Prognose og status

| ID | Krav | Sporing |
|---|---|---|
| FR10 | Appen finner gjeldende grense for et anlegg og en uke etter R1. | R1, T1–T4 |
| FR11 | Appen beregner trend med lineær regresjon etter R2: vindu på 5 uker, minst 3 tellinger, løpende ukenummer som x-verdi (årsskiftet er ett steg på +1), og estimatet avrundet til 2 desimaler før sammenligning med grensen. | R2, T5, T8, T12 |
| FR12 | Appen beregner «uker til grensen» med horisont 6 uker, regnet fra analyseuka (ikke fra siste telling), og sammenligner estimatet for hver kommende uke med grensen som gjelder i den uka. | R2, R3, T5, T6 |
| FR13 | Appen håndterer spesialtilfellene i R2: brudd nå, for lite data og negative estimater (settes til 0). | R2, T9 |
| FR14 | Appen setter status (rød, gul, grønn, grå) og statustekst etter R4, inkludert rekkefølgen når flere betingelser gjelder samtidig (ukjent område, ingen ny telling, brudd nå, for lite data, prognose). | R4, T5–T12 |

FR10–FR14 er beregninger. De testes automatisk med T1–T12 (NFR2) og trenger ingen egne konsekvenser utover fasiten i briefen.

### 5.5 Detaljside

| ID | Krav | Sporing |
|---|---|---|
| FR15 | Detaljsiden viser status med farge, symbol og tekst etter R4. | J1, SK3, SK4 |
| FR15a | Under R4-teksten i statusboksen står én forklarende setning etter malene i `EXPERIENCE.md` (Voice and Tone). R4-teksten endres ikke. Retningsordet («har steget», «har falt», «har ligget stabilt») følger fortegnet på trendlinja, og grensen i setningen er grensen som gjelder i den estimerte uka. Når trenden faller eller er flat, sier teksten hvorfor grensen likevel nås: trenden er alt på eller over den, eller grensen settes ned (avgjort 2026-11-30). | J1, UX-3 |
| FR15b | Statusboksen kan forstås alene i et skjermbilde. I tillegg til status og teksten fra FR9 inneholder den anleggsnavn, lokalitetsnummer, kommune og fylke. | J1, SK3, UX-6 |
| FR16 | Detaljsiden viser en graf med målte lusetall i vinduet, trendlinja forlenget til uke a + 6 og grensen per uke (som trapp når vårgrensen slår inn). | J1, SK3, R3 |
| FR17 | Detaljsiden viser en tabell med de 5 ukene i vinduet (uke og lusetall, eller «ikke telt»). | J1, SK3 |
| FR18 | Ved rød eller gul status (unntatt brudd nå) viser detaljsiden estimert ISO-uke for når grensen nås, og antall uker dit, regnet fra analyseuka. | J1, SK3, R2, T10 |
| FR19 | Detaljsiden viser en kort, fast tekst om at prognosen er en enkel trendberegning og ikke en garanti. Teksten viser treffandelen og presisjonen fra siste backtest i et språk brukeren forstår. Eksempel: «I en test på data fra 2025–2026 varslet Marin rødt 2–4 uker før X % av bruddene. Av alle røde varsler ble Y % fulgt av brudd innen 4 uker.» Er presisjonen under 20 %, regnet eksakt med antallene i resultatfila (varsler fulgt av brudd × 5 < varsler, ikke den avrundede andelen), er teksten etter reaksjonen på M1-C (låst 2026-11-25, før A5): «Prognosen er en enkel trendberegning, ikke en garanti. Rød status betyr at du bør følge ekstra med, ikke at grensen helt sikkert brytes. I en test på data fra 2025–2026 varslet Marin rødt 2–4 uker før X % av bruddene. Av alle røde varsler ble Y % fulgt av brudd innen 4 uker.» | M1, M1-C, SK2, brief: «Hva gjør dette annerledes» |
| FR20 | Ved grå status forklarer detaljsiden hvorfor det ikke finnes en prognose (for lite data, ingen ny telling eller ukjent område). | R4, T7, T9, T10 |
| FR20a | Når det ikke finnes prognose (grå status eller brudd nå), viser grafen og tabellen målte lusetall og grensen, men ingen trendlinje og ingen estimert uke. Ved «ingen ny telling» viser tabellen de 5 ukene før analyseuka. | R4, T7, T9–T11 |

**Testbare konsekvenser**

- **FR15** (1) T5 med analyseuke 34 gir gul farge og teksten «! Følg med: grensen kan nås om 4 uker». (2) T6 gir rød farge og «✕ Varsel: grensen nås om 2 uker». T11 gir rød farge og «✕ Brudd nå». (3) For hver av de sju statustekstene i R4 er teksten på skjermen tegn for tegn lik teksten i briefen, med symbolet først. (4) I et skjermbilde i gråtoner kan statusen fortsatt leses ut av symbol og tekst (NFR4).
- **FR15a** (1) T5 med analyseuke 34 (anlegg i sør) gir setningen «Lusetallene har steget de siste ukene. Fortsetter trenden, kan anlegget passere grensen på 0,5 i uke 38.» (2) T7 gir «Anlegget mangler fylke i datagrunnlaget. Da vet ikke Marin hvilken lusegrense som gjelder, og lager ingen prognose.» (3) Hver status viser nøyaktig én forklarende setning, og R4-teksten over er fortsatt tegn for tegn lik briefen (FR15 (3)).
- **FR15b** (1) Med T5 og analyseuke 34 viser statusboksen anleggsnavn, lokalitetsnummer, kommune, fylke, «Prognose regnet fra uke 34, …» og status. (2) Et skjermbilde beskåret til bare statusboksen viser hvilket anlegg, hvilken analyseuke og hvilken status det gjelder. (3) Byttes analyseuka, oppdateres teksten fra FR9 i statusboksen samtidig med statusen.
- **FR16** (1) T5 med analyseuke 34: grafen viser 5 målte punkter (uke 30–34), en trendlinje fra uke 30 til uke 40 og en flat grenselinje på 0,5. (2) T6 med analyseuke 14: grenselinja er 0,5 i uke 15 og faller som en trapp til 0,2 i uke 16–20. (3) T8: uker uten telling (37 og 39) vises ikke som punkter, og ingen punkter vises med verdien 0.
- **FR17** (1) T8 med analyseuke 40: tabellen har radene uke 36–40 med 0,20 / ikke telt / 0,28 / ikke telt / 0,36. (2) Ukene skrives som ISO-uker på formen «uke 36, {år}» (NFR5). (3) Byttes analyseuka, viser tabellen vinduet for den nye uka.
- **FR18** (1) T5 med analyseuke 34: estimert uke er uke 38, og antall uker dit er 4. Den nøyaktige ordlyden bestemmes i UX-steget. (2) T10 med analyseuke 41: uke 44, om 3 uker, regnet fra analyseuka og ikke fra siste telling. (3) Ved grønn status, grå status og brudd nå vises ingen estimert uke.
- **FR19** (1) Tallene X og Y leses fra resultatfila til backtesten (FR28), ikke skrevet fast inn i koden. Endres fila, endres teksten neste gang appen startes. (2) Teksten vises for alle statuser, også grå. (3) Mangler resultatfila, vises teksten uten tall, og appen krasjer ikke.
- **FR20** (1) T9 gir «– For lite data» og en forklaring om at færre enn 3 av de 5 siste ukene har telling. (2) T10 med analyseuke 42 gir «– Ingen ny telling siden uke 40» og en forklaring om at siste telling er mer enn én uke eldre enn analyseuka. (3) T7 gir «? Ukjent område: grensen kan ikke bestemmes» og en forklaring om at anlegget mangler fylke i datasettet.
- **FR20a** (1) T11 (brudd nå): grafen viser punktene i uke 29 og 30 og grensen, uten trendlinje og uten estimert uke. (2) T10 med analyseuke 42: tabellen viser uke 37–41 med ikke telt / 0,28 / ikke telt / 0,36 / ikke telt. (3) T7: grafen og tabellen viser målte lusetall, men ingen grenselinje, fordi grensen ikke kan bestemmes.

### 5.6 Opplasting av egne lusetall

Opplasting er et tillegg til v1 (kap. 9) og bygges i denne rekkefølgen: Excel fra BarentsWatch (FR22) først, deretter CSV med komma (FR21), og til slutt norsk CSV-format (FR21b). FR21b kan kuttes alene.

| ID | Krav | Sporing |
|---|---|---|
| FR21 | Brukeren kan laste opp en CSV-fil for ett anlegg med kolonnene `år`, `uke` og `voksne_hunnlus`, komma som skilletegn og desimalpunktum. Fila kan ha tegnkoden UTF-8 (med eller uten BOM) eller Windows-1252 (avgjort 2026-11-18). Kolonnenavn leses uavhengig av store og små bokstaver. Tom verdi betyr uke uten telling. | J3 |
| FR21b | Appen godtar også CSV med semikolon som skilletegn og desimalkomma (norsk Excel), med de samme tegnkodene som i FR21. Norsk Excel bruker semikolon også når fila lagres som «CSV UTF-8». Formatet finnes ut fra overskriftsraden. Kuttes FR21b, avviser appen slike filer med en feilmelding etter FR24. | J3 |
| FR22 | Brukeren kan laste opp et Excel-uttrekk i samme format som BarentsWatch-fila «Lakselus per fisk». Inneholder fila flere anlegg, velger brukeren ett etter opplasting. | J3 |
| FR23 | Ved Excel-opplasting der `Fylke` er utfylt, utleder appen område av `Fylke` etter R1, på samme måte som for det innebygde datasettet. Appen viser brukeren området med fylket først og regelen forklart (f.eks. «Område: Trøndelag – grense som for sør»). Brukeren velger ikke område. | J3, R1, UX-4 |
| FR23a | Ved CSV-opplasting, og ved Excel-opplasting der `Fylke` mangler eller er tom, velger brukeren område (sør eller nord). Grensen bestemmes ut fra valget etter R1. | J3, R1 |
| FR24 | Appen validerer fila og viser en feilmelding som sier hva som er galt og i hvilken rad: ukjent format (feilmeldingen nevner formatene som godtas), manglende kolonner, år utenfor 2000 til inneværende år, uke utenfor 1–53, eller uke 53 i et ISO-år som ikke har uke 53, negative eller ikke-numeriske lusetall, og samme uke flere ganger. Er fila større enn 4 MB, avvises den med en feilmelding som ber brukeren laste ned bare sitt eget anlegg. Grensen følger av Vercel (NFR12), og et årsuttrekk for alle anlegg er større. Nettleseren sjekker størrelsen før fila sendes, fordi Vercel stopper større forespørsler før de når appen (avgjort 2026-11-18). Ugyldige filer gir ingen prognose. | J3, NFR12 |
| FR25 | Etter vellykket opplasting vises samme detaljside som for BarentsWatch-anlegg (FR15–FR20a), med analyseuke lik uka på siste rad i fila. Brukeren kan velge blant alle ISO-uker fra første til siste rad i fila, også uker uten rad imellom (avgjort 2026-11-18). Intervallet i FR7 gjelder ikke for opplastede data. | J3 |
| FR25a | Når detaljsiden viser opplastede data, står «Dine opplastede tall: {filnavn}» inne i statusboksen, slik at et skjermbilde ikke kan forveksles med tall fra BarentsWatch-utdraget. «Sist viste anlegg» vises ikke for opplastede data. | J3, UX-5 |
| FR26 | Opplastede data ligger bare i minnet i nettleserfanen. Serveren leser fila og svarer, men lagrer den ikke, og dataene skrives aldri til disk eller nettleserlagring. De forsvinner når fanen lukkes eller siden lastes på nytt, når brukeren forlater detaljsiden for dem i samme fane, eller når en ny fil lastes opp. Tilbakeknappen fra detaljsiden går til opplastingssiden. Opplastingssiden har en kort lagringsnotis som sier dette. | J3, NFR6, UX-7 |

### 5.7 Backtest (utviklerverktøy)

| ID | Krav | Sporing |
|---|---|---|
| FR27 | Et skript kjører backtesten på hele datagrunnlaget etter definisjonen i SK2. Status for hver uke a er den statusen appen viser med analyseuke a, beregnet bare med data til og med a. Kryssinger og røde perioder bestemmes som i SK2: forrige telling i uke w − 1 eller w − 2, og alle andre statuser bryter en rød periode. | SK2, FR8 |
| FR27a | Parameterne i R2 og R4 (vindu 5 uker, minst 3 tellinger, horisont 6 uker, rød ved 0–3 uker) fryses før den endelige backtesten. Resultatet rapporteres uendret i README og refleksjonsrapporten, også om treffandelen er under 25 % eller presisjonen under 20 %. Parameterne justeres ikke for å nå tersklene. | SK2, M1-C |
| FR28 | Skriptet rapporterer antall grensekryssinger, antall treff, treffandel, antall varsler og presisjon, pluss hvor mange kryssinger og varsler som er holdt utenfor. Treffandel og presisjon regnes som i SK2 og ordlista: et varsel er en uke a med «✕ Varsel …» (ikke «✕ Brudd nå»), og det er fulgt av brudd hvis minst én telling i uke a + 1 til a + 4 er ≥ grensen i sin uke. Kryssinger før 2025 uke 9 og varsler etter 2026 uke 38 holdes utenfor. Resultatet skrives til en fil i repoet sammen med parameterne fra FR27a, slik at FR19 kan vise både treffandelen og presisjonen. | SK2, M1-C, FR19 |
| FR29 | Backtesten vises ikke som egen side i appen i v1. | Beslutning 2026-11-03 (kap. 9) |

## 6. Ikke-funksjonelle krav

«Tilbakemelding» i sporingskolonnen viser til foreleserens tilbakemelding på product brief (`briefs/brief-Marin-2026-09-17/tilbakemelding-product-brief.md`).

| ID | Krav | Sporing |
|---|---|---|
| NFR1 | Appen kan kjøres lokalt etter oppskriften i README, med datasettet i repoet, uten API-nøkler eller betalte kontoer. Nett trengs bare for å installere avhengigheter. Når appen kjører, bruker den ikke nett. | SK5 |
| NFR2 | T1–T12 finnes som automatiske tester og består. Testene kan kjøres med én kommando beskrevet i README. | SK1 |
| NFR3 | R1 testes i tillegg mot BarentsWatch-kolonnen `Lusegrense uke` som uavhengig fasit, med 0 avvik. | R1, addendum |
| NFR4 | Status kan forstås uten fargesyn: alltid farge, symbol og tekst sammen. | SK4 |
| NFR5 | Brukergrensesnittet er på norsk (bokmål). Uker vises som ISO-uker, f.eks. «uke 38, 2026». | SK3 |
| NFR6 | Appen behandler ingen personopplysninger. Lusetall per anlegg er offentlige data. Nettleseren lagrer bare lokalitetsnummeret til sist viste anlegg (FR6b). | Tilbakemelding (sikkerhet og personvern) |
| NFR7 | Appen inneholder ingen KI eller språkmodell. Prognosen er ren statistikk. | Brief |
| NFR8 | Detaljsiden vises på under 2 sekunder på en vanlig bærbar PC etter at appen har startet. | SK3 |
| NFR9 | Ingen hemmeligheter eller nøkler ligger i repoet. Kildedataene ligger i `data/`, den forhåndsbehandlede datafila og backtestresultatet i backend-pakken (arkitektur AD-10), og testdata i en egen testmappe. | Tilbakemelding (ryddighet i repoet) |
| NFR10 | Utover T1–T12 finnes automatiske tester for søk (FR4–FR6: delvis treff, store og små bokstaver, lokalitetsnummer, ingen treff), analyseuke (konsekvensene for FR7 og FR8), opplasting (FR21–FR24: én testfil per feiltype og per godkjent format, i testmappa) og backtest (FR27 og FR28: et lite, konstruert datasett med kryssinger, treff, varsler, presisjon og utelatte kanttilfeller regnet ut for hånd). Konsekvensene for detaljsiden (FR9, FR15–FR20a) testes automatisk der verdien kan hentes ut uten nettleser (tekster, tabellrader, estimert uke). Resten, også FR6a og FR6b, kontrolleres manuelt etter en sjekkliste i README. Sjekklisten er en ordrett kopi av konsekvensene i kap. 5.2, 5.3 og 5.5. | Tilbakemelding (kvalitetssikring og testing) |
| NFR11 | README oppgir datakilden (BarentsWatch, «Lakselus per fisk»), lisens (NLOD), nedlastingsdato (27.10.2026) og hvordan dataene ble hentet. | Tilbakemelding, SK5 |
| NFR12 | Appen er publisert på Vercel med samme funksjoner og data som lokalt, uten hemmeligheter. Adressen står i README. Fordi Vercel begrenser forespørsler til 4,5 MB, godtar opplastingen filer på høyst 4 MB (FR24). | Emnekrav (README) |

## 7. Data

**BarentsWatch-utdraget** (`data/barentswatch/lakselus_per_fisk_2025.xlsx` og `..._2026.xlsx`, ark «Lakselus per fisk»). Kolonner appen bruker:

| Kolonne | Bruk |
|---|---|
| `År`, `Uke` | ISO-år og ISO-uke |
| `Lokalitetsnummer`, `Lokalitetsnavn` | Identifisere og søke opp anlegg |
| `Kommune`, `Fylke` | Vises i treflisten. `Fylke` gir område (R1) |
| `Voksne hunnlus` | Lusetallet prognosen bygger på |
| `Lusegrense uke` | Bare som fasit i tester (NFR3), ikke i selve beregningen |

Øvrige kolonner (sjøtemperatur, produksjonsområde, koordinater og andre lusestadier) brukes ikke i v1.

Appen leser ikke Excel-filene direkte når den kjører. Et skript gjør dem om til en kompakt datafil i backend-pakken, med kontrollsum for kildefilene, og fila committes (FR1, arkitektur AD-10). Da starter appen raskt, også på Vercel (NFR8, NFR12).

**CSV for opplasting** (FR21), eksempel:

```
år,uke,voksne_hunnlus
2026,30,0.06
2026,31,0.12
2026,32,
2026,33,0.24
```

Samme fil i norsk format (FR21b):

```
år;uke;voksne_hunnlus
2026;30;0,06
2026;31;0,12
2026;32;
2026;33;0,24
```

## 8. Skjermbilder

1. **Forside / søk:** introsetning og fargeforklaring (FR6a), søkefelt, trefliste (FR4–FR6) og lenke til opplasting. Med et husket anlegg åpner appen detaljsiden i stedet (FR6b).
2. **Detaljside:** anleggsnavn og -info, analyseuke-velger, statusboks med anleggsnavn og sted, «Prognose regnet fra», status og forklarende setning (FR9, FR15–FR15b), graf, ukestabell og usikkerhetstekst (FR7–FR20a). For opplastede data også «Dine opplastede tall» (FR25a).
3. **Opplasting:** filvelger, valg eller visning av område, eventuelt valg av anlegg, feilmeldinger og lagringsnotis (FR21–FR24, FR26).

Skissene ligger i UX-steget (`ux-designs/ux-Marin-2026-11-11/mockups/`).

## 9. Omfang

**V1 er ferdig** når prioritet 1 og 2 er ferdig og testet. Opplasting (prioritet 3) er et tillegg. V1 kan leveres uten opplasting.

1. **Kjerneflyt:** datagrunnlag, forside, søk, husket anlegg, analyseuke, prognose og detaljside (FR1–FR20a, inkludert FR6a, FR6b, FR15a og FR15b), med T1–T12 og konsekvensene i kap. 5.2, 5.3 og 5.5.
2. **Backtest-skript** (FR27–FR29).
3. **Tillegg: opplasting av egne lusetall** (FR21–FR26), i denne rekkefølgen:
   - 3a. Excel fra BarentsWatch: FR22, FR23, FR23a, FR24, FR25, FR25a, FR26.
   - 3b. CSV med komma og UTF-8: FR21.
   - 3c. CSV i norsk format: FR21b. Kuttes først ved tidsnød.

**Tillegg i PRD-en utover briefens omfang:** valg av analyseuke (J2, FR7–FR9) og opplasting av egne lusetall (J3, FR21–FR26). Begge er bevisste tillegg. Briefens omfang nevner dem ikke. Fra UX-steget kommer i tillegg forklaring på forsiden (FR6a) og husket anlegg (FR6b). Begge er del av kjerneflyten (avgjort 2026-11-16). Publisering på Vercel (NFR12) er et emnekrav og ikke nevnt i briefen.

**Beslutninger 2026-11-03** (gruppens PRD-utkast, ført i `.memlog.md`): ingen samlet oversikt over anlegg i v1, backtesten finnes bare som skript (FR29), og opplastede data lagres ikke (FR26).

**Ute av v1** (fra briefen, pluss beslutningene 2026-11-03):

- Samlet oversikt over alle anlegg med status, filtrering og sortering (skisseres i UX-steget som mulig neste versjon, men bygges ikke i v1)
- Backtest som side i appen (finnes bare som skript, FR27–FR29)
- Lagring av opplastede data
- Sanntidsintegrasjon mot BarentsWatch-API-et
- Varsler på SMS, e-post eller push, og mobilapp
- Innlogging og flere selskaper
- Andre fiskehelseparametere enn lakselus
- Mer avansert prognosemodell, og temperatur- og sesongjustering (R5)
- Særskilte lusegrenser for tillatelser med kapasitetsøkning

## 10. Sporing fra brief til krav

| Brief | Dekket av |
|---|---|
| R1 | FR3, FR10, FR23, FR23a, NFR3 |
| R2 | FR2, FR8, FR11–FR13, FR18 |
| R3 | FR12, FR16 |
| R4 | FR14, FR15, FR20, FR20a, NFR4 |
| R5 | Omfang (ute av v1) |
| R6 / T1–T12 | NFR2 (T10: FR8, FR18, FR20; T11: FR14; T12: FR11). T5–T11 er også eksempeldata i konsekvensene i kap. 5.3 og 5.5. |
| SK1 | NFR2, NFR10 |
| SK2 | FR8, FR19, FR27, FR27a, FR28 |
| SK3 | FR4, FR5, FR15–FR18 (inkludert FR15b), NFR5, NFR8 |
| SK4 | FR6a, FR15, NFR4 |
| SK5 | FR1, NFR1, NFR11 |

## 11. Forutsetninger og risiko

| Forutsetning eller risiko | Eier |
|---|---|
| **Treffsikkerhet:** den første backtestkjøringen med FR27 (A5) ble gjort 2026-11-25 på hele utdraget, med parameterne fra FR27a: vindu 5 uker, minst 3 tellinger, horisont 6 uker og rød ved 0–3 uker. Av 778 kryssinger var 127 treff, en treffandel på 16,3 %. Av 5161 varsler ble 687 fulgt av brudd innen 4 uker, en presisjon på 13,3 %. 44 kryssinger før 2025 uke 9 og 281 varsler etter 2026 uke 38 er holdt utenfor. Tallene står i `backend/src/marin/data/backtest.json` og er rapportert uendret. Treffandelen er under 25 %, så **SK2 og M1 er ikke oppfylt**. Det endrer ingen tekster i appen. Presisjonen er under 20 %, så **reaksjonen på M1-C slo inn** (kap. 2): Marin presenteres som en tidlig indikator, og første setning i kap. 1 og FR19 er endret med tekstene som ble låst før kjøringen. Til sammenligning ga den grove skissen i addendumet (2026-10-29) omtrent 29 % treff og omtrent 14 % presisjon. Skissen ble regnet før A1, før uker til grensen ble regnet fra analyseuka, før SK2 ble presisert 2026-11-11 og før presisjon og kanttilfeller ble definert 2026-11-18. | Gruppen (A5) |
| **Datakvalitet:** utdraget er et fast øyeblikksbilde lastet ned 27.10.2026. Senere rettinger hos BarentsWatch kommer ikke med. | Fredrik |
| **Opplastede filer:** filer laget for hånd kan ha komma som desimaltegn, feil kolonnenavn eller hull. FR21 og FR21b godtar de vanlige formatene, og FR24 avviser resten med en forståelig feilmelding uten at appen krasjer. | Den som bygger opplasting (avklares i A3) |
| **Kontroll på KI-ens arbeid:** regelkoden skrives med Claude Code, og fasiten i T1–T12 er kontrollen på den. T5, T6, T8 og T10–T12 var merket som ukontrollert. De ble regnet av Claude med eksakte brøker og alle mellomregninger vist, og Fredrik kontrollerte hvert steg 2026-11-18 (`briefs/brief-Marin-2026-09-17/a4-handkontroll.md`). Den kontrollen er ikke helt uavhengig av KI, så risikoen er at KI-en og regelkoden gjør samme tolkningsfeil. R1 testes i tillegg mot BarentsWatch-kolonnen `Lusegrense uke` (NFR3). | Gruppen (A4) |
| **Publisering på Vercel:** oppsettet bruker Vercel Services, som er i beta. Endres tjenesten, er reserveplanen to Vercel-prosjekter i samme repo (arkitekturen, «Åpne punkter»). Grensen på 4,5 MB per forespørsel gjør at opplastingen godtar høyst 4 MB (FR24). | Gruppen |
| **Briefen og PRD-en i takt:** reglene står i kortversjon i kap. 1. Endres briefen uten at PRD-en oppdateres, kan krav og fasit gli fra hverandre. | Fredrik |

## 12. Åpne punkter

A1–A6 er PRD-ens egne ID-er og har ingen sammenheng med briefen.

- ~~**A1 Hvilken uke er t når brukeren velger analyseuke?**~~ Avgjort 2026-11-11: t er siste uke med telling til og med analyseuka, høyst én uke eldre enn analyseuka. Ellers grå status «ingen ny telling». Ført inn i R2, R4 og T10 i briefen og i FR8, FR20 og NFR2.
- ~~**A2 Område for Excel-opplasting**~~ Avgjort 2026-11-11: område utledes av `Fylke` når det finnes. Brukeren velger område for CSV og for Excel uten fylke. Ført inn i FR23, FR23a, J3 og kap. 8.
- **A3 Teknisk stack og arbeidsdeling:** stacken ble avgjort i arkitektursteget 2026-11-16 (Python/FastAPI og Next.js, publisert på Vercel, se `architecture/architecture-Marin-2026-11-16/ARCHITECTURE-SPINE.md`). Epics og stories ble laget 2026-11-18 (`epics.md`). Arbeidsdelingen settes per story når sprintplanen lages (avgjort 2026-11-18). Eier: Fredrik og Ella.
- ~~**A4 Håndkontroll av fasit**~~ Gjort 2026-11-18: Claude regnet T5, T6, T8 og T10–T12 med eksakte brøker og alle mellomregninger, og Fredrik kontrollerte hvert steg. Alle seks stemte med briefen. Merkingen er fjernet fra briefen (commit `633ca2f`). Avvik fra planen: fasiten ble ikke regnet for hånd av gruppen, men kontrollert steg for steg (se kap. 11). Dette er et punkt for refleksjonsrapporten.
- ~~**A5 Første backtestkjøring**~~ Gjort 2026-11-25 (Story 1.7): kjernen og backtest-skriptet ble bygget som første epic, med de samme kjernefunksjonene som appen bruker (arkitektur AD-1), og FR27 ble kjørt én gang før noen andre stories startet. Treffandelen ble 16,3 % og presisjonen 13,3 % (kap. 11). M1 holder ikke, og reaksjonen på M1-C slo inn. Kap. 1, FR19, `EXPERIENCE.md` og Story 2.6 er oppdatert.
- ~~**A6 Definisjon av presisjon og kanttilfeller**~~ Avgjort 2026-11-18: et varsel er en uke med «✕ Varsel …» (ikke «brudd nå»), brudd er en telling ≥ grensen i en av de 4 neste ukene, og kryssinger før 2025 uke 9 og varsler etter 2026 uke 38 holdes utenfor og telles opp. Ført inn i SK2 i briefen, ordlista og FR28.

## 13. Neste steg

1. ~~Arkitektursteget: velge og begrunne stack, dataflyt og mappestruktur (A3).~~ Gjort 2026-11-16.
2. ~~Håndkontroll av fasit for T5, T6, T8 og T10–T12 (A4).~~ Gjort 2026-11-18.
3. Epics og stories med henvisning til FR- og NFR-ID-ene. Første epic er kjernen (R1–R4 og SK2) og backtest-skriptet (FR27–FR28). README-sjekklisten kopieres fra konsekvensene i kap. 5.2, 5.3 og 5.5.
4. ~~Bygge første epic og kjøre backtesten (A5) før andre stories startes. Oppdatere kap. 11, M1-C-vurderingen og eventuelt FR19 og storyene som bygger på den.~~ Gjort 2026-11-25.
5. ~~Sette PRD-en til `final` når A5 er gjort.~~ Gjort 2026-11-25.
