# Story 2.9 Bytte analyseuke (Marin)

## 2026-12-02 kl. 09:48 — Fredrik Ervik

### Oppgave
Bygge Story 2.9 med `bmad-build`: en nedtrekksliste «Analyseuke» på detaljsiden, så Kari kan se hva Marin ville vist en tidligere uke (FR7–FR9, J2, UX-DR11, AR21).

### Plan
- Spec: [spec-2-9-bytte-analyseuke.md](../../_bmad-output/implementation-artifacts/spec-2-9-bytte-analyseuke.md), godkjent av Fredrik («Godkjenn og fortsett»), på grenen `story/2-9-bytte-analyseuke`.
- Valg fra Fredrik: hovedøkten bygger og tre reviewere leser. Mens et nytt svar hentes, står lastetilstanden i statusboksen, og resten skjules med plassen sin. Specen beholdes hel. Den lokale serveren startes bare for sjekken i Chrome og stoppes etterpå.
- Bygge, sjekke i Chrome over DevTools-protokollen, la Blind Hunter, Edge Case Hunter og Verification Gap lese diffen, rette og committe lokalt.

### Resultat
- Story 2.9 er committet lokalt som `ea52cc9` på `story/2-9-bytte-analyseuke`. Sprintstatus: `review`. Ikke pushet.
- Nedtrekkslista `Analyseukevelger.tsx` står mellom tittelen og statusboksen, med ukene fra API-et. Hentingen er `lagDetaljhenter` i `lib/detaljutfall.ts`, uten React: én forespørsel 300 ms etter siste valg, og et nytt valg avbryter ventetiden og kallet før. Uka står ikke i adressen.
- Mens svaret hentes, er graf, tabell og usikkerhetstekst skjult i en beholder med `invisible`. Rulleposisjonen står stille, og fokus blir i velgeren.
- Reviewen ga 24 funn, alle i triageloggen i specen: 8 rettet, 1 utsatt og resten avvist. Viktigst: på desktop viste annenhver ukeetikett fra den gamle grafen gjennom den skjulte beholderen, fordi etikettene hadde `desktop:visible`. De er nå `max-desktop:invisible` i `TrendGraf.tsx`. To testhull er også tettet: ingen test merket at velgeren ikke kalte `velg`, eller at sjekken av avbrutte kall etter `await` var borte. De fire mutasjonene til Verification Gap gir nå feil.
- Akseptkriteriet om live-elementer er endret etter godkjenningen (ikke i den låste delen). Det sa at bare tittelen og statusoverskriften er live. Meldingsfeltet fra 2.7 er også live, så nå står det at statusoverskriften er det eneste som endres når uka byttes. Grunnen står i Implementation Notes.
- Verifisert: `npm test` 384 bestått (352 før storyen), `npx tsc --noEmit` og `npm run build` uten feil. I Chrome mot bygget: 72 nye sjekker, og de 265 fra 2.7 og 1 403 fra 2.8, alle uten feil. Sjekken av usikkerhetsteksten fra 2.7 fikk ny velger fordi teksten nå står i beholderen. Backend er ikke endret.
- Feil underveis: en `git status` med tom `GIT_INDEX_FILE` viste alle filene som slettet. Repoet var urørt.

#### Etter sluttoppsummeringen: PR
- Fredrik: «Push og lagpr for 2.9». Grenen er pushet, og [PR #19](https://github.com/IBE160-2026/G01-ervik-kristiansen/pull/19) er laget.
- Vercel er grønn. På forhåndsvisningen svarer detaljsiden for 12594, `/api/anlegg/12594` og prognosen for 2026 uke 30 med 200, og prognosen gjelder uke 30.
- Fredrik: «Flett #19 når vercel er grønn». Denne linja pushes til PR-en før flettingen. Flettingen og sjekken mot produksjon føres i neste logg.

#### Fletting
- PR #19 er flettet (`4037db8`) etter at Vercel var grønn for `08e98df`. Produksjonsbygget er grønt.
- Mot produksjon ga sjekken for 2.9 72 sjekker og sjekken av detaljsiden fra 2.7 265 sjekker, alle uten feil. Grafsjekken fra 2.8 er ikke kjørt mot produksjon, bare lokalt mot samme kode.
- Gruppen committer ikke rett på `main`. Derfor committes denne delen av loggen på grenen for neste story, sammen med at 2.9 settes til `done`.

### Åpne punkter
- Story 2.11: legg samspillet med analyseukevelgeren i README-sjekklisten: koblingen til hentingen, piltaster i lukket liste, rulleposisjonen, fokus, 200 % tekst, 400 % zoom og tilgjengelighetstreet (`deferred-work.md`).
- Sjekk analyseukevelgeren i Firefox og Safari. Bare Chrome er sjekket.
