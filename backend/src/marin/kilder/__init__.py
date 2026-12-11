"""Kildene i Marin: tynne skall som gjør filer om til kjernens typer.

`barentswatch` leser Excel-uttrekket fra BarentsWatch, `csv` leser CSV med komma, og
`datasett` eier formatet til den forhåndsbehandlede datafila i pakken. `opplasting` velger
leseren for en opplastet fil, og `regler` har sjekkene av radene som begge leserne bruker.
Kildene lager feilmeldingene til brukeren (`Feil`), mens kjernen aldri gjør I/O (AD-1, AD-12).
"""
