# Story 3.3 Opplastingssiden (Marin)

## 2026-12-08 kl. 13:02 — Fredrik Ervik

### Oppgave
Fredrik ba om Story 3.3 i samme melding som PR-en for 3.2 («Push lag pr og deretter story 3.3»), og flettet PR #23 først. Story 3.3 lager opplastingssiden: Kari velger en Excel-fil og ser feilene i fila, eller velger anlegg og område (FR22–FR24, UX-DR24–UX-DR27).

### Plan
- **Grenen:** `story/3-3-opplastingssiden` fra `main` etter flettingen av PR #23, med en commit som setter 3.2 til `done` (`5d3f8ef`).
- **Byggingen:** bmad-build fra repoets kopi. Jeg bygget i hovedøkta, og tre reviewere gikk gjennom etterpå, som for 3.1 og 3.2.
- **Specen:** [spec-3-3-opplastingssiden.md](../../_bmad-output/implementation-artifacts/spec-3-3-opplastingssiden.md). Fredrik valgte:
  - «Vis prognose» med gyldige valg sjekker bare valgene og gjør ingenting mer før 3.4;
  - overskriften «Velg område» med knappene «Sør» og «Nord»;
  - «Behold hel» for specen.
- **Etter review** valgte Fredrik:
  - fokus til neste steg også etter den første fila uten feil;
  - områdevalget beholdes når Kari bytter anlegg i samme fil;
  - Playwright og Firefox installeres i scratchpad og kjøres;
  - beslutningene skrives inn med dato i den låste delen av specen og kodes direkte, som ISO-året i 3.2.

### Resultat
- **Commit `91ea5e8`** «Story 3.3: opplastingssiden». Specen står som `done` og sprint-status som `review`. Ikke pushet, og det er ikke laget noen PR.
- **Siden `/opplasting/`** har:
  - filfeltet med «Fil» og «Velg fil», en etikett med utseendet til en sekundærknapp;
  - statusregionen;
  - feilboksen med opptil 20 linjer og linja om resten;
  - anleggsvalget;
  - området som tekst eller som radioknapper;
  - «Vis prognose» og lagringsnotisen.
- **Toppfeltet:** lenken «Last opp egne tall» står på alle sider, med `aria-current` på opplastingssiden.
- **API-kallet:** `lastOpp` sender fila som `application/octet-stream` med en tidsgrense på 60 s. `hentJson` tar metode, hoder, kropp og tidsgrense, og GET er uendret.
- **4 MB-grensen** sjekkes før fila sendes, med samme melding som `FOR_STOR`. En test leser konstantene fra backend.
- **Tester:** frontend 538 (103 nye) og backend 1 130. `tsc` gir ingen feil, og bygget har `out/opplasting/index.html`.
- **Nettleser:** Playwright 1.59 mot bygget servert av uvicorn ga 85 av 85 sjekker i Chrome 158 og 84 av 84 i Firefox 148. Før review ga et CDP-skript 80 av 80 i Chrome. Firefox er pakket ut fra Playwrights zip, fordi `playwright install` hang med Node 26. Skriptene ligger i scratchpad.
- **Review:** 23 funn og 19 rader i triageloggen: 11 rettet, 7 avvist og 1 utsatt.
  - **Rettet:**
    - en ny test for koblingen i komponenten (`opplastingskobling.test.tsx`);
    - fokus til neste steg etter den første fila;
    - feltet tømmes ved klikk og ikke etter valget, så nettleseren ikke sier «Ingen fil valgt»;
    - kanten ved feil står på en ramme rundt gruppen;
    - `lastOpp` er `async`;
    - `role="list"` på feillista;
    - strengere avbruddstest og tester for nettverksfeil og tidsavbrudd;
    - en test for fokus til «Nord»;
    - doc-kommentarene i `opplastingsutfall.ts` og `Toppfelt.tsx`;
    - README-sjekklisten.
  - **Utsatt:** `accept` med MIME-type på Android, i `deferred-work.md`.
- **README:** et underpunkt i Tab-raden og en åpen rad for opplastingssiden.
- **`issues.md`:** punktet om 4 MB-grensen fra 3.2 er krysset av.

### Åpne punkter
- Kontroller opplastingssiden på Vercel når PR-en er laget, og kryss av raden «Opplastingssiden» og underpunktet i Tab-raden i README.
- Android: se om `accept=".xlsx"` uten MIME-type skjuler fila i filvelgeren (`deferred-work.md`).
- Prøv opplastingssiden med en ekte skjermleser og i Safari. Sjekk at filnavnet leses som verdien til feltet, og at fokus etter fila oppleves riktig.

## 2026-12-08 kl. 13:25 — Fredrik Ervik

### Oppgave
Fredrik: «Push og lag pr».

### Plan
- Pushe grenen og lage PR-en i samme form som #23.
- Se at Vercel bygger forhåndsvisningen, og gjøre en røyktest med `vercel curl`.

### Resultat
- **PR #24** «Story 3.3: opplastingssiden»: https://github.com/IBE160-2026/G01-ervik-kristiansen/pull/24. Vercel bygget forhåndsvisningen av `a2fad59` uten feil.
- **Røyktest på forhåndsvisningen** med `vercel curl`:
  - `/opplasting/` har fanetittelen «Last opp egne tall – Marin», «Velg fil», statusregionen og lagringsnotisen;
  - forsiden har lenken «Last opp egne tall» til `/opplasting/`;
  - den gyldige testfila ga HTTP 200 med 3 anlegg på 2,5 s, to med område og ett uten.
- Nettleserskriptet er ikke kjørt mot forhåndsvisningen, så radene i README står fortsatt åpne.

### Åpne punkter
- Kontroller opplastingssiden i nettleseren på Vercel og kryss av radene i README (står fra før i `issues.md`).

## 2026-12-08 kl. 13:27 — Fredrik Ervik

### Oppgave
Fredrik flettet PR #24 selv (`gh pr merge 24 --merge`).

### Plan
- Se at Vercel bygger flettingen til produksjon, og gjøre en røyktest der.
- Lage neste gren fra `main` og sette 3.3 til `done` der, som etter tidligere flettinger.

### Resultat
- **Flettingen** `19c2442` ble bygget av Vercel uten feil.
- **Røyktest i produksjonen** (https://g01-ervik-kristiansen.vercel.app):
  - `/opplasting/` har fanetittelen, «Velg fil» og lagringsnotisen;
  - forsiden har lenken «Last opp egne tall»;
  - den gyldige testfila ga HTTP 200 med 3 anlegg på 1,3 s.
- **Grenen** `story/3-4-prognose-pa-opplastede-data` er laget fra `main`, med en commit som setter 3.3 til `done` i sprint-status. Story 3.4 er ikke startet.
- Nettleserskriptet er ikke kjørt mot produksjonen, så radene i README står fortsatt åpne.

### Åpne punkter
- Kontroller opplastingssiden i nettleseren på Vercel og kryss av radene i README (står fra før i `issues.md`).

## 2026-12-08 kl. 15:20 — Fredrik Ervik

### Oppgave
Fredrik: «Kjør nettleserskriptet mot produksjonen og kryss av radene. Deretter start på 3.4».

### Plan
- Kjøre `s33/sjekk-pw.mjs` mot produksjonen med adressen som miljøvariabel (`BASE`), i Chrome og Firefox.
- Krysse av radene i README på grenen for 3.4.

### Resultat
- **Produksjonen** (https://g01-ervik-kristiansen.vercel.app, flettingen `19c2442`): 85 av 85 sjekker i Chrome 158 og 84 av 84 i Firefox 148, det samme som lokalt.
- **README** (`ab09d21`): raden «Opplastingssiden» er krysset av 2026-12-08, og underpunktet i Tab-raden sier at lenken er kontrollert lokalt og i produksjonen.
- Punktet om kontroll på Vercel er krysset av i `issues.md`.

### Åpne punkter
- Android, ekte skjermleser og Safari for opplastingssiden (står fra før i `issues.md`).
