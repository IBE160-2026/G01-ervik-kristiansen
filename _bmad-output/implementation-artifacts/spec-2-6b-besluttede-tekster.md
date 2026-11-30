---
title: 'Story 2.6b: Besluttede tekster for fallende trend, brudd nå og grønn status'
type: 'feature'
created: '2026-11-30'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Tre tekster fra Story 2.6 følger malene, men er vanskelige å forstå. Forklaringen sier «har falt … passerer anlegget grensen på 0,5» når trenden alt er over en uendret grense (100 svar), og nevner ikke at grensen settes ned (233 svar). Oppsummeringen ved brudd nå nevner ikke at grensen endres i grafen (292 svar). Den grønne oppsummeringen sier «Trenden når ikke grensen innen uke 48.» når linja i grafen har vært på eller over grensen (1 762 svar).

**Approach:** Tekstene endres i `kjerne/tekster.py` etter Fredriks beslutninger 2026-11-30, og malene i EXPERIENCE.md, PRD FR15a og epics rettes likt:

- **Forklaring ved varsel og følg med når stigningen er 0 eller mindre** (stigende trend er uendret). «{retning}» er «har falt» eller «har ligget stabilt»:
  - Grensen i den estimerte uka er ikke lavere enn i analyseuka: «Lusetallene {retning} de siste ukene, men trenden ligger fortsatt på eller over grensen på 0,5 i uke 36.»
  - Grensen i den estimerte uka er lavere enn i analyseuka: «Lusetallene {retning} de siste ukene, men grensen settes ned til 0,2 i uke 16. Fortsetter trenden, passerer anlegget grensen da.» Ved følg med: «Fortsetter trenden, kan anlegget passere grensen da.»
- **Tekstoppsummering ved brudd nå:** grensesetningen («Grensen er 0,5 til og med uke 15 og 0,2 fra uke 16.») står før «Ingen trendlinje.» bare når grensen endres i grafens uker.
- **Tekstoppsummering ved grønn status:** har trenden i grafen vært på eller over grensen i analyseuka eller en tidligere uke, er siste setning «Trenden er under grensen fra uke 43 til uke 48.» (a + 1 til a + 6). Ellers er den uendret.

Teksten ved kryssing, statusen, grafen og kontrakten er uendret. Kryssingsmarkøren hører til Story 2.8 og fanetitlene til Story 2.7.

**Beslutninger etter review (Fredrik, 2026-11-30), som går foran punktene over:**

- «Settes ned» brukes bare når linja i den estimerte uka er under grensen som gjelder i analyseuka. Ellers brukes «ligger fortsatt på eller over», også når grensen settes ned.
- Ved brudd nå står uka grensen gjelder («grensen på 0,2 i uke 16») når grensen i uka til siste telling er en annen enn i analyseuka.
- Den grønne setningen begynner i uka etter den siste uka linja er på eller over grensen: «Trenden er under grensen fra uke 41 til uke 48.»
- «Trenden når grensen i uke 36.» i oppsummeringen beholdes også når forklaringen sier «ligger fortsatt på eller over».

</frozen-after-approval>

## Implementation Notes

- `kjerne/tekster.py`: `_ventet_kryssing` lager forklaringen ved varsel og følg med, `tekstoppsummering` tar med grensen ved brudd nå når den endres, og `_slutt` sier fra når linja i grafen har vært på eller over grensen. Ingen nye offentlige funksjoner og ingen endring i kontrakten.
- En trend som ikke stiger, er høyest i den første uka. Nås en uendret grense, er uka derfor alltid a + 1, og nås en lavere grense, er det i uka den settes ned. Grensen kan også settes opp i den estimerte uka (sør uke 22, nord uke 27). Linja er da over begge grensene, og den første setningen brukes (0 svar i datasettet).
- «Har vært på eller over grensen» regnes av trenden og grensen i grafens punkter, per uke, med `er_brudd`.
- Verifisert etter rettelsene: `uv run pytest` 1 028 bestått (1 000 før), `npm test` 138, `npm run build` lykkes, og `openapi.json` og `schema.ts` på nytt gir likt innhold. 18 mutanter i en kopi ble alle fanget. Antallene i datasettet er 100, 233 (136 varsel, 97 følg med), 292 og 1 762 (13 i 2026 uke 42).
- 8 tester i `test_tekster.py` og testen for alle anleggene låste den gamle ordlyden og er rettet. Nye tester dekker alle de nye setningene med hele ordlyden, årsskiftet, nord (forklaringen og brudd nå), grensen nøyaktig på og like under, og t = a − 1. Testen for alle anleggene har fått tre uker til.
- Dokumentene som har malene, er rettet likt: EXPERIENCE.md, PRD FR15a og epics. `epic-2-context.md` var utdatert etter 2.6 og er oppdatert for hånd.
- Grenen er 2.7-grenen fra 2.6, som ikke var pushet, med nytt navn. Storyen går under nøkkelen `2-6-forklarende-tekster-fra-kjernen` i sprint-status, som alt er `done`, som for 2.2b.

## Review Triage Log

Blind Hunter, 2026-11-30. Påstandene er kontrollert av hovedøkten i datasettet, over alle 94 analyseukene.

| # | Funn | Dom | Begrunnelse | Rute |
|---|------|-----|-------------|------|
| 1 | Brudd nå motsier seg selv når t = a − 1 og grensen endres mellom ukene | medium | Bekreftet: 19 av 292 svar, 0 i 2026 uke 42. Innført av endringen. | spurt, rettet |
| 2 | «Settes ned» gir feil årsak når linja er over også den gamle grensen | medium | Bekreftet med en serie. 0 svar i datasettet, men kan skje med opplastede tall. | spurt, rettet |
| 3 | «Kan passere … da» når linja var over grensen i analyseuka | low | 2 svar. Teksten er sann: linja kommer under og når grensen når den settes ned. Testen har fått oppsummeringen. | rettet (test) |
| 4 | «fra uke 43» leses som at linja var over i uke 42 | medium | Bekreftet: 1 671 av 1 762 svar var under i analyseuka. | spurt, rettet |
| 5 | Grønn med stigende trend og hevet grense er ikke testet | low | Bekreftet: 81 svar. Teksten er sann. | rettet (test) |
| 6 | Den grønne forklaringen er uendret | false | Fredrik valgte at bare oppsummeringen endres. «De neste 6 ukene» er sant. | avvist |
| 7 | «ligger fortsatt» og «Trenden når grensen» på samme side | low | Bekreftet: 100 svar. Oppsummeringen bruker statusens ord. | spurt, beholdt |
| 8 | «ligger fortsatt … i uke 36» mangler «Fortsetter trenden» | low | Ordlyden er godkjent av Fredrik. Usikkerhetsteksten har forbeholdet. | avvist |
| 9 | Stigende trend som alt er over grensen, er ikke med | low | Bekreftet: 768 svar (11 i 2026 uke 42). Fredrik valgte at teksten ved kryssing er uendret. | avvist |
| 10 | Utdaterte setninger i `tekster.py`, epics og EXPERIENCE.md | low | Riktig, unntatt «nøyaktig én forklaring per status», som fortsatt er sant. | rettet |
| 11 | PRD-konsekvensene, UX-DR29 og UX-DR30 er ikke utvidet | low | De er fortsatt sanne, og kjernetestene dekker ordlyden. Nye konsekvenser utvider README-sjekklisten. | avvist |
| 12 | `deferred-work.md` er ikke oppdatert | low | Eksisterende oppføringer endres ikke, og `issues.md` er oppdatert. Setningen i `epic-2-context.md` er rettet. | delvis rettet |
| 13 | Testen for alle anleggene når nesten ikke de nye grenene | low | Riktig, men alle grenene er testet i kjernen. Tre uker og skillet mellom setningene er lagt til. | rettet |
| 14 | Nord og t = a − 1 mangler i forklaringstestene | low | Riktig. Begge er lagt til, og notatet er rettet. | rettet |
| 15 | Specen mangler baseline, verifisering og egen overskrift i epics | false | Den direkte ruten har ikke disse delene. 2.2b ble ført på samme måte. | avvist |
