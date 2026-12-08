# Epic 3 Context: Kari får prognose på egne tall (J3, tillegg)

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Kari har nettopp talt lus, og tallet er ikke med i utdraget. Hun laster opp egne lusetall fra et Excel-uttrekk fra BarentsWatch eller en CSV-fil og får samme detaljside som for anleggene i utdraget. Statusboksen er merket «Dine opplastede tall», og tallene lagres verken på serveren eller i nettleseren. Epicen er et tillegg, og v1 kan leveres uten den. Storyene bygges i rekkefølgen 3a Excel (3.1–3.4), 3b CSV med komma (3.5) og 3c norsk CSV (3.6). Story 3.6 kuttes først. Epicen bygger på Epic 1 (kjernen og BarentsWatch-leseren) og Epic 2 (API-kontrakten, detaljsiden og `bygg_detaljsvar`), som begge er ferdige.

## Stories

- Story 3.1: API-kontrakten for opplasting
- Story 3.2: Lese og validere Excel-fil
- Story 3.3: Opplastingssiden
- Story 3.4: Prognose på opplastede data
- Story 3.5: CSV med komma (FR21)
- Story 3.6: Norsk CSV (FR21b)

## Requirements & Constraints

- **Formater:**
  - Excel: xlsx i formatet til BarentsWatch-fila «Lakselus per fisk». Har fila flere anlegg, velger brukeren ett.
  - CSV med komma (3.5): kolonnene `år`, `uke` og `voksne_hunnlus`, komma som skilletegn og desimalpunktum. Kolonnenavn leses uavhengig av store og små bokstaver. Tom verdi er uke uten telling.
  - Norsk CSV (3.6): semikolon og desimalkomma. Formatet finnes ut fra overskriftsraden.
  - Begge CSV-formatene leses som UTF-8 (med eller uten BOM) når fila er gyldig UTF-8, ellers som Windows-1252.
  - Hjelpeteksten, filtypene filfeltet godtar og meldingen for ukjent format nevner bare formatene som er bygd. Teksten lover aldri et format som er kuttet.
- **Validering:**
  - Feiltypene er ukjent format (også xlsx uten arket «Lakselus per fisk»), manglende kolonne (meldingen nevner kolonnen), år utenfor 2000 til inneværende år, uke utenfor 1–53 eller uke 53 i et år uten den, negativt eller ikke-numerisk lusetall, feil desimaltegn (CSV) og samme uke flere ganger.
  - Ordlyden følger feiltekstene i EXPERIENCE.md, for eksempel «Rad 9: uke 34, 2026 finnes allerede i rad 6.».
  - Ugyldige filer gir ingen prognose.
- **Størrelse:** høyst 4 MB. Vercel stopper forespørsler over 4,5 MB før de når FastAPI, så frontend sjekker størrelsen før fila sendes. Backend sjekker også, for lokal kjøring. Begge bruker «Fila er større enn 4 MB. Last ned bare ditt eget anlegg fra BarentsWatch og prøv igjen.», uten radnummer.
- **Område:**
  - Excel med kjent fylke: området utledes etter R1 og vises med fylket først, for eksempel «Område: Trøndelag – grense som for sør». Brukeren kan ikke endre det.
  - CSV, og Excel med tomt eller ukjent fylke: brukeren velger sør eller nord, uten forhåndsvalg.
- **Analyseuke:** valgbare uker er alle ISO-uker fra første til siste rad i fila, også uker uten rad imellom, med nyeste først. Standard er den nyeste uka i fila. Intervallet 2025 uke 1 til 2026 uke 42 og `SISTE_UKE` gjelder ikke for opplastede data.
- **Detaljside:** samme side som for innebygde anlegg, med statusboks, graf, ukestabell og usikkerhetstekst. Tittelen er lokalitetsnavnet fra Excel, eller filnavnet for CSV. «Dine opplastede tall: {filnavn}» står inne i statusboksen, og «Sist viste anlegg» vises ikke.
- **Ingen lagring:**
  - Serveren lagrer ingenting og skriver ingenting til disk.
  - Opplastede data skrives aldri til `localStorage`, `sessionStorage`, IndexedDB eller disk, og de huskes aldri som sist viste anlegg.
  - Dataene forsvinner når fanen lukkes eller siden lastes på nytt, når brukeren forlater detaljsiden for dem i samme fane, og når en ny fil velges.
  - Tilbakeknappen fra detaljsiden går til opplastingssiden.
- **Testing:**
  - `backend/tests/data/` har én testfil per feiltype og per godkjent format og variant, også UTF-8 med BOM og Windows-1252, og én gyldig Excel-fil med flere anlegg.
  - En test laster opp en fil over 1 MB mens `tempfile` er satt til å feile.
  - En test leser samme Excel-fil som opplasting og gjennom leseren til `forbered`, og seriene skal være like.
  - Vitest dekker `opplastetData`: `sett`, `hent` og `tom`, at ingenting havner i nettleserlagring, og at dataene overlever React Strict Mode.
- **Kutt:** kuttes 3.6, avvises semikolonfiler med meldingen for ukjent format fra 3.5, og README og PRD-en sier at FR21b er kuttet.

## Technical Decisions

- **Kontrakten først (3.1):** nye Pydantic-modeller i `marin.api`, med `openapi.json` og `schema.ts` laget på nytt:
  - `Opplastingssvar {filnavn, anlegg: [OpplastetAnlegg], feil: [Feil], antall_feil}`
  - `OpplastetAnlegg {info: AnleggInfo, serie, omrade_utledet: sor|nord|null, omrade_tekst|null, analyseuker, standard_analyseuke}`
  - `Feil {rad: int|null, melding}`
  - body for `POST /api/prognose`: `{info, serie, omrade: sor|nord, analyseuke}`. Lusetall er JSON-tall, og uker er `{ar, uke}`.
  - Begge rutene svarer HTTP 501 til de er bygd.
- **Ruter:**
  - `POST /api/opplasting?filnavn=` tar fila som rå body (`application/octet-stream`) og leser den med `await request.body()`, aldri som multipart. Starlette skriver multipart over 1 MB til disk. Ruta svarer alltid HTTP 200 med `Opplastingssvar`, og har fila minst én feil, er `anlegg` tom.
  - `POST /api/prognose` gir `Detaljsvar` med `kilde = opplastet`, bygd med `bygg_detaljsvar(info, serie, omrade, analyseuke, kilde)`. Et område som ikke er `sor` eller `nord`, gir 422, og det gjør også en analyseuke utenfor uke-lista for serien. Serveren utleder ikke området på nytt.
  - Andre feil bruker FastAPIs `{detail}`. Ved nettverks- eller 5xx-feil viser frontend en generell melding.
- **Feilformat:** `rad` er radnummeret som i regnearket, der overskriften er rad 1. `null` gjelder hele fila. `melding` er hele linja med «Rad N: » foran. Backend sender de 20 første feilene sortert på rad, og totalen i `antall_feil`.
- **Lesere:**
  - `marin.kilder.barentswatch` er den eneste leseren for BarentsWatch-formatet, og arknavn, kolonnenavn og typer står bare der. Opplastingen bruker den uten kutt ved `SISTE_UKE` og kjører FR24-reglene i tillegg. Duplikatnøkkelen er `(lokalitetsnr, år, uke)`.
  - CSV leses i `marin.kilder.csv`. En CSV-fil gir ett anlegg uten lokalitetsnummer, navn og utledet område.
  - `kilder` lager feilmeldingene. Kjernen lager områdeteksten.
- **Kjernen:**
  - Kjernen importerer bare stdlib og leser aldri klokka. Øvre årsgrense sendes inn som `inneverende_ar` fra API-skallet, og testene setter den selv.
  - Område er aldri et felt i `Serie` eller `AnleggInfo`. For Excel utledes det med `omrade_fra_fylke`, med fylket fra nyeste rad. Ellers kommer området fra forespørselen.
  - `Serie` er sortert og har én telling per rad i kilden. Den dikter ikke opp uker og gir `ValueError` ved duplikater. Lusetall avrundes med `Decimal` og `ROUND_HALF_UP` til 2 desimaler når `Serie` lages, og `round()` brukes aldri.
  - `marin.kjerne.uker` er den eneste ISO-kalenderen. Valgbare uker og standarduke lages i backend, og frontend har ingen ISO-kalender.
- **Frontend:**
  - Den nye siden er `/opplasting/`, og opplastede data vises på `/anlegg/?opplastet=1`. Bygget er fortsatt statisk, uten route handlers, server actions, middleware eller dynamiske ruter.
  - Fila sendes som rå bytes med filnavnet gjennom `frontend/src/api/`. Frontend velger anlegg lokalt fra svaret og sender aldri fila på nytt. For Excel med fylke sendes `omrade_utledet` videre som `omrade`.
  - `frontend/src/lib/opplastetData.ts` holder dataene i en variabel på modulnivå (`sett`, `hent`, `tom`), aldri i React-state på en side eller i nettleserlagring.
    - Dataene settes bare ved «Vis prognose», rett før `router.push('/anlegg/?opplastet=1')`.
    - En lytter i rotlayouten tømmer dem ved ruteskifte til en annen side og ved ny fil, aldri en `useEffect`-opprydding.
    - Mangler data på `/anlegg/?opplastet=1`, gjøres `router.replace('/opplasting/')`.
  - Detaljsiden henter som før: én forespørsel per valgt analyseuke, 300 ms etter siste endring, og et svar for en uke som ikke lenger er valgt, avbrytes med `AbortController`. For opplastede data går forespørselen til `POST /api/prognose`.
  - Faste tekster ligger i `frontend/src/tekster.ts`, også «Dine opplastede tall: {filnavn}», feiloverskriften, lagringsnotisen og 4 MB-meldingen. Tekster fra API-et vises uendret.

## UX & Interaction Patterns

- **Toppfelt:** lenken «Last opp egne tall» til `/opplasting/` står på alle sider, også forsiden, på desktop og mobil. Trykkflaten er minst 44px på mobil.
- **Opplastingsskjema**, ovenfra:
  1. H1 «Last opp egne tall»
  2. ekte filfelt med etiketten «Fil», knappen «Velg fil» og en hjelpetekst koblet med `aria-describedby`
  3. «Velg anlegg» med standard radioknapper og samme radoppsett som treflisten, ved Excel med flere anlegg
  4. områdevalg sør/nord med hjelpeteksten «Nord: Nordland, Troms og Finnmark. Sør: alle andre fylker.», eller utledet område som vanlig tekst
  5. primærknappen «Vis prognose»
- Lagringsnotisen «Fila lagres ikke. Tallene forsvinner når du går bort fra prognosen for dem, lukker fanen eller laster opp en ny fil.» står på siden.
- Radioradene er klikkbare over hele raden og minst 44px høye. Lastes en ny fil av samme type opp i samme økt, beholdes områdevalget. Dra-og-slipp er ikke med.
- **Lesing:** «Leser fila …» står under filvelgeren i en `role="status"`-region som finnes fra start. «Vis prognose» er deaktivert bare mens fila leses, med hvit flate, grå kant og sekundærtekst. Ellers er knappen alltid aktiv.
- **Feil i fila:**
  - Feilmeldingen er en hvit boks med 2px mørk kant over skjemaet. Den bruker ikke statusrødt, fordi rødt betyr brudd i Marin.
  - Overskriften «Fila har N feil. Marin har ikke laget noen prognose.» får fokus. Feilene står én per linje. Ved over 20 feil står de 20 første og «… og N feil til. Rett feilene over og se etter samme feil i resten av fila.».
  - Mens fila har feil, vises bare feilmeldingen og filvelgeren. Filfeltet får `aria-invalid="true"` og `aria-describedby` også til feilmeldingen. Fila kan velges på nytt uten å laste siden.
- **Manglende valg:** «Velg ett av anleggene i fila.» eller «Velg område: sør eller nord.» står under gruppens overskrift. Gruppen får `aria-invalid="true"` og 2px mørk kant, og fokus går til første radioknapp i den første gruppen med feil. Anleggsvalget står før områdevalget. Teksten forsvinner når et valg er gjort.
- **Fokus etter rettet fil:** fokus går til «Velg anlegg» ved flere anlegg, ellers til første radioknapp i områdevalget, ellers til «Vis prognose» med «Område: …»-linja i `aria-describedby`.
- Feil meldes med fokus, aldri med `role="alert"`, så ingenting leses opp to ganger.
- **Statusboks for opplastede data:** linja «Dine opplastede tall: {filnavn}» står rett under stedslinja i `meta`, med «Dine opplastede tall:» i vekt 700 og samme tekstfarge som boksen. Den står i selve boksen, så den følger med i et skjermbilde. Stedslinja viser kommune og fylke når fila har dem.

## Cross-Story Dependencies

- Epic 1 og 2 er ferdige. Epic 3 gjenbruker `marin.kilder.barentswatch`, `omrade_fra_fylke`, `marin.kjerne.uker`, `bygg_detaljsvar`, detaljsiden og `husketAnlegg`, som bare lagrer etter `kilde = innebygd`. `Detaljsvar.kilde` tillater allerede `opplastet`.
- Story 3.1 (kontrakten) kommer først. Deretter kan backend (3.2) og frontend (3.3) bygges parallelt. 3.4 bygger på svaret fra 3.2 og på «Vis prognose» fra 3.3.
- 3.5 og 3.6 legger CSV til i `kilder` og oppdaterer hjelpeteksten, filtypene og meldingen for ukjent format. 3.6 kuttes først.
- Fra Epic 2 står dette åpent (`_bmad-output/implementation-artifacts/deferred-work.md`):
  - Y-aksen i `TrendGraf` får mer enn 5 steg når den høyeste verdien er over 25. Det avgjøres i Epic 3, når det er klart hvor høye opplastede lusetall kan være.
  - `uv run pytest` blokkeres av Windows Programkontroll på Fredriks maskin. Bruk `uv run python -m pytest` i stedet.
  - Frontend har bare Vitest, uten DOM-miljø, og nye pakker var utelukket i Epic 2. Samspillet i nettleseren ble kontrollert med README-sjekklisten og nettleserskript utenfor repoet.
