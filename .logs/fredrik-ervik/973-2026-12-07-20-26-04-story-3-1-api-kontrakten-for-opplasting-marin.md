# Story 3.1 API-kontrakten for opplasting (Marin)

## 2026-12-07 kl. 20:26 — Fredrik Ervik

### Oppgave
Fredrik: «La oss gå til neste steg i prosjektet», etter at han flettet PR #21 (Story 2.11). Neste steg var Epic 3, som starter med Story 3.1: modellene og tomme ruter for opplasting, så backend (3.2) og frontend (3.3) kan bygges parallelt mot samme kontrakt.

### Plan
- Gren `story/3-1-api-kontrakten-for-opplasting` fra main (`3f0df53`), med en commit som setter 2.11 og Epic 2 til `done` (`2d22fa6`).
- bmad-build med Fredriks valg «Kontekst + jeg bygger, 3 reviewere». En subagent lagde `epic-3-context.md`.
- Spec-en [spec-3-1-api-kontrakten-for-opplasting.md](../../_bmad-output/implementation-artifacts/spec-3-1-api-kontrakten-for-opplasting.md) ble godkjent hel («Behold hel», «Godkjenn og fortsett»), på omtrent 2 000 tokens.

### Resultat
- **Commit `859a6c6`** «Story 3.1: API-kontrakten for opplasting». Spec-en står som `done` og sprint-status som `review`. Fredrik ba om push: grenen `story/3-1-api-kontrakten-for-opplasting` er pushet til origin med alle commitene fra i dag. Det er ikke laget noen PR.
- **Modeller** i `marin.api.modeller`: `Telling`, `Serie`, `Feil`, `OpplastetAnlegg`, `Opplastingssvar` og `Prognoseforesporsel`, etter minsteformen i AD-3.
  - Områdekodene er `Literal[Omrade.SOR, Omrade.NORD]`, så `ukjent` gir 422.
  - `Lusetall` har `WithJsonSchema({"type": "number"})`. Uten det lager FastAPI `Telling-Input` og `Telling-Output`, og `verdi` blir `number | string` i frontend-typene.
- **Ruter:** `POST /api/opplasting?filnavn=` og `POST /api/prognose` svarer 501 til 3.2 og 3.4 bygger dem.
  - Opplastingen tar rå body (`application/octet-stream`) og krever et filnavn med minst ett tegn.
  - CORS tillater også POST fra `localhost:3000`.
- **Kontrakten:** `openapi.json` fikk 281 nye linjer og ingen endrede. `schema.ts` er laget på nytt, og `typer.ts` har typenavn for de nye skjemaene og `Omradekode`.
- **Tester:** backend 1 054 (26 nye), frontend 435. `tsc` og `npm run build` gikk uten feil.
- **Review:** 25 funn, 19 rader i triageloggen: 9 rettet, 9 avvist og ingen utsatt. Alle tre reviewerne stoppet første gang etter 10 minutter uten svar og ble startet igjen der de slapp.
  - Rettet: CORS-testen postet alltid til samme rute, tomt filnavn ble godtatt, testdataene blandet Troms med sør, og docstringene beskrev 501 i stedet for kontrakten.
- **Før grenen:** etter flettingen av PR #21 er README oppdatert med kontrollen mot produksjonen (`05d605a`), og loggen for 2.11 er oppdatert (`dee5a44`).

### Åpne punkter
- Story 3.4: `POST /api/prognose` må gi 422, ikke 500, når kjernen avviser serien eller uka i bodyen. Det gjelder ugyldig ISO-uke, duplikatuker, negative eller svært store lusetall og tom serie. Modellene i 3.1 sjekker bare formen (review B1, E1–E4).
- Fredrik ba om at PR-en til `main` fra `story/3-1-api-kontrakten-for-opplasting` lages 2026-12-08, ikke i dag.

## 2026-12-08 kl. 08:43 — Fredrik Ervik

### Oppgave
Fredrik: «La oss forsette der vi slapp igår med å lage pr». PR-en for Story 3.1 skulle lages i dag.

### Plan
- Sjekke at grenen er ren og pushet, at det ikke finnes noen PR fra før, og at Vercel har bygget `f4876ce`.
- Lage PR-en i samme form som PR #21 (Hva, Verifisering, Review, Se særlig på).

### Resultat
- **PR #22** «Story 3.1: API-kontrakten for opplasting» fra `story/3-1-api-kontrakten-for-opplasting` til `main`: https://github.com/IBE160-2026/G01-ervik-kristiansen/pull/22
- Vercel bygget forhåndsvisningen av `f4876ce` uten feil.
- Testene ble ikke kjørt på nytt i dag. Koden er uendret siden gårsdagens kjøring (backend 1 054, frontend 435).
- PR-punktet i `issues.md` er krysset av.

### Åpne punkter
- Story 3.4: `POST /api/prognose` må gi 422, ikke 500, når kjernen avviser serien eller uka i bodyen (står fra før i `issues.md`).
