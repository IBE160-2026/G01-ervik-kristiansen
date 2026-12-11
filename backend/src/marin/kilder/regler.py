"""Reglene for radene i en opplastet fil som ikke avhenger av formatet (FR24, Story 3.5).

Begge leserne bruker dem: `barentswatch` for Excel og `csv` for CSV med komma. Leserne gjør
selv cellene om til tall, fordi det avhenger av formatet, og kaller sjekkene her. Dermed har
meldingene samme ordlyd i begge formatene. En feil i én celle er `Radfeil`, med meldingen
uten «Rad N: » foran.
"""

from collections.abc import Callable
from decimal import Decimal
from typing import Final

from marin.kjerne.formatering import format_uke
from marin.kjerne.modeller import Uke

FORSTE_AR: Final = 2000
"""Det første året en opplastet fil kan ha (FR24). Det siste er inneværende år."""


class Radfeil(Exception):
    """En feil i én celle. Teksten er meldingen uten «Rad N: »."""


def fang[T](radfeil: list[str], funksjon: Callable[..., T], *argumenter: object) -> T | None:
    """Kaller funksjonen. Gir den Radfeil, legges teksten i radfeil og svaret blir None."""
    try:
        return funksjon(*argumenter)
    except Radfeil as feil:
        radfeil.append(str(feil))
        return None


def mangler(kolonne: str) -> Radfeil:
    """Feilen når cellen for et heltall er tom."""
    return Radfeil(f"«{kolonne}» mangler.")


def ikke_heltall(kolonne: str, vist: str) -> Radfeil:
    """Feilen når cellen ikke er et heltall. `vist` er verdien slik brukeren ser den."""
    return Radfeil(f"«{kolonne}» må være et heltall, ikke «{vist}».")


def ikke_et_tall(vist: str) -> Radfeil:
    """Feilen når lusetallet ikke er et tall. `vist` er verdien slik brukeren ser den."""
    return Radfeil(f"lusetallet «{vist}» er ikke et tall.")


def uke(radfeil: list[str], ar: int | None, ukenr: int | None, inneverende_ar: int | None) -> Uke | None:
    """Gir uka i raden, eller None. Feilene i året og uka legges i radfeil.

    `ar` og `ukenr` er None når leseren ikke fant et heltall i cellen. Uten `inneverende_ar`
    gjelder ingen årsgrense, slik det innebygde datasettet leses. Et år utenfor grensen
    meldes også når uka mangler, så brukeren ser alle feilene i raden på én gang. Uke 1–53
    meldes også da, men uke 53 kan bare sjekkes mot et gyldig år.
    """
    ar_innenfor = ar is not None and (inneverende_ar is None or FORSTE_AR <= ar <= inneverende_ar)
    if ar is not None and not ar_innenfor:
        radfeil.append(f"året {ar} er utenfor {FORSTE_AR}–{inneverende_ar}.")
    if ar is None or ukenr is None:
        return None
    if ar_innenfor:
        return fang(radfeil, _uke, ar, ukenr)
    fang(radfeil, _ukenr, ukenr)
    return None


def lusetall(tall: Decimal, vist: str) -> Decimal:
    """Sjekker et lusetall som leseren har gjort om til Decimal, og gir det tilbake.

    `vist` er verdien slik brukeren ser den i fila, og den står i meldingen.
    """
    if not tall.is_finite():
        raise ikke_et_tall(vist)
    if tall < 0:
        raise Radfeil(f"lusetallet «{vist}» er negativt.")
    if tall.adjusted() >= 20:
        # Så store tall kan ikke avrundes til 2 desimaler med Decimal sin standardpresisjon.
        raise Radfeil(f"lusetallet «{vist}» er for stort.")
    return tall


def duplikat[K](radfeil: list[str], forste_rad: dict[K, int], nokkel: K, uke: Uke, radnr: int) -> None:
    """Melder uka hvis nøkkelen har kommet i en tidligere rad. Ellers huskes raden.

    Nøkkelen er det som gjør en rad unik i formatet, for eksempel (lokalitetsnr, uke) i Excel.
    Den første raden med nøkkelen er den som beholdes.
    """
    forste = forste_rad.setdefault(nokkel, radnr)
    if forste != radnr:
        radfeil.append(f"{format_uke(uke)} finnes allerede i rad {forste}.")


def _ukenr(ukenr: int) -> None:
    if not 1 <= ukenr <= 53:
        raise Radfeil(f"uke {ukenr} finnes ikke. Uke må være 1–53.")


def _uke(ar: int, ukenr: int) -> Uke:
    _ukenr(ukenr)
    try:
        return Uke(ar, ukenr)
    except ValueError:
        # For år som finnes i kalenderen, kan bare uke 53 være ugyldig.
        if 1 <= ar <= 9999:
            raise Radfeil(f"{ar} har ikke uke 53.") from None
        raise Radfeil(f"året {ar} finnes ikke i kalenderen.") from None
