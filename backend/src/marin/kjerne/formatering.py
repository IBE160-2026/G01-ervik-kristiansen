"""Tekstformat for lusetall, grenser, uker og kommunenavn (AD-6, NFR5).

Lusetall skrives alltid med 2 desimaler og desimalkomma («0,50»). Grenser skrives med
1 desimal («0,5»), som i briefen og R4-tekstene. Uker skrives «uke 42, 2026».
Frontend får tilsvarende funksjoner i Story 2.2, testet mot de samme vektorene i
backend/tests/data/format.json. I statustekstene, forklaringen og tekstoppsummeringen skrives
uker med `format_uke_i_tekst`, som bare finnes i backend. Kommunenavn skrives med
`format_kommune`, også bare i backend.
"""

from decimal import ROUND_HALF_UP, Decimal

from marin.kjerne.modeller import Uke
from marin.kjerne.tall import avrund

_EN_DESIMAL = Decimal("0.1")

_SMA_ORD = frozenset({"i", "og"})
"""Hele ord som har liten forbokstav i et kommunenavn, som i «Herøy i Møre og Romsdal»."""


def format_lus(verdi: Decimal) -> str:
    """Lusetall med 2 desimaler og desimalkomma, for eksempel «0,06» og «0,50»."""
    return _med_komma(avrund(verdi))


def format_grense(grense: Decimal) -> str:
    """Lusegrense med 1 desimal og desimalkomma, for eksempel «0,5» og «0,2»."""
    if not isinstance(grense, Decimal):
        raise TypeError(f"format_grense tar Decimal, ikke {type(grense).__name__}")
    return _med_komma(grense.quantize(_EN_DESIMAL, rounding=ROUND_HALF_UP))


def format_uke(uke: Uke) -> str:
    """ISO-uke med år, for eksempel «uke 42, 2026»."""
    return f"uke {uke.uke}, {uke.ar}"


def format_uke_i_tekst(uke: Uke, analyseuke: Uke) -> str:
    """ISO-uke inne i en tekst fra kjernen, med år bare når året er et annet enn analyseukas.

    «uke 44» når uka ligger i samme år som analyseuka, ellers «uke 1, 2027» og
    «uke 50, 2025» (EXPERIENCE.md). Brukes i statustekstene, kryssingsetiketten, forklaringen
    og tekstoppsummeringen. Funksjonen brukes bare i backend, fordi backend eier tekstene og
    frontend viser dem som de er (AD-2). Derfor har den ingen vektorer i format.json.
    """
    for navn, verdi in (("uke", uke), ("analyseuke", analyseuke)):
        if not isinstance(verdi, Uke):
            raise TypeError(f"{navn} må være Uke, ikke {type(verdi).__name__}")
    return f"uke {uke.uke}" if uke.ar == analyseuke.ar else format_uke(uke)


def format_kommune(kommune: str | None) -> str | None:
    """Kommunenavnet med vanlig skrivemåte, for eksempel «Bø i Nordland» for «BØ I NORDLAND».

    BarentsWatch skriver kommunen med store bokstaver. Navnet får `str.title()` på små
    bokstaver, så hvert ord får stor forbokstav, også etter bindestrek («Sør-Varanger»).
    Deretter får de hele ordene «i» og «og» liten forbokstav. `None` gir `None`.

    API-et gjør om kommunen når det lager `AnleggInfo` (Story 2.4), så datasett.json og
    BarentsWatch-leseren er uendret. Fylket står allerede med vanlig skrivemåte.
    """
    if kommune is None:
        return None
    ordene = kommune.lower().title().split(" ")
    return " ".join(ordet.lower() if ordet.lower() in _SMA_ORD else ordet for ordet in ordene)


def _med_komma(verdi: Decimal) -> str:
    return f"{verdi:f}".replace(".", ",")
