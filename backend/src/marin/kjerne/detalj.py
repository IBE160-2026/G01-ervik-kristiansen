"""Ukestabellen og grafen på detaljsiden (FR8, FR16–FR18, FR20a, AD-1, AD-2).

`tabell` og `graf` lages av den samme serien og den samme `Vurdering` som statusen, så de
tre delene av detaljsiden aldri viser ulike tall. Funksjonene regner ikke ut status eller
trend på nytt. De velger bare hvilke uker som er med, og henter verdiene:

- Tabellen har alltid 5 uker. Grafen går fra den første av dem til og med analyseuka + 6.
- Målte verdier er tellingene til og med analyseuka. Verdier fra senere uker er aldri med
  (FR8), og en uke uten telling er None, aldri 0.
- Trenden er `Trend.estimat` i hver uke når vurderingen har trend, også før første telling
  i vinduet. Grensen er R1-grensen i hver uke, eller None når området er ukjent.

Typene har de samme feltene som modellene med samme navn i `marin.api.modeller` (AD-3).
Tekstoppsummeringen under grafen (`marin.kjerne.tekster`) lages av det samme innholdet.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from decimal import Decimal
from types import MappingProxyType
from typing import Final

from marin.kjerne.formatering import format_uke_i_tekst
from marin.kjerne.konstanter import HORISONT, VINDU
from marin.kjerne.lusegrense import grense
from marin.kjerne.modeller import Serie, Uke
from marin.kjerne.omrade import Omrade
from marin.kjerne.status import Arsak, Vurdering
from marin.kjerne.uker import alle_uker, mellom, pluss

_STATUSORD: Final[Mapping[Arsak, str]] = MappingProxyType(
    {Arsak.VARSEL: "Varsel", Arsak.FOLG_MED: "Følg med"}
)
"""Statusordet i kryssingsetiketten. Bare disse to årsakene har estimert uke (FR18)."""


@dataclass(frozen=True, slots=True)
class Tabellrad:
    """Én uke i ukestabellen. `verdi` er None når uka ikke er telt."""

    uke: Uke
    verdi: Decimal | None
    siste_telling: bool


@dataclass(frozen=True, slots=True)
class Grafpunkt:
    """Én uke i grafen. None betyr at verdien ikke finnes for uka.

    Til og med analyseuka betyr `malt` None at uka ikke er telt. I ukene etter analyseuka er
    `malt` alltid None, fordi de ligger fram i tid (FR8).
    """

    uke: Uke
    malt: Decimal | None
    trend: Decimal | None
    grense: Decimal | None


@dataclass(frozen=True, slots=True)
class Kryssing:
    """Kryssingsuka, med etiketten i grafen, for eksempel «✕ Varsel uke 44».

    `uke` er den første uka fra a + 1 til a + 6 (a er analyseuka) der trenden når grensen,
    altså den samme som i `estimert_uke`. Trenden kan være på eller over grensen også i
    tidligere uker i grafen.
    """

    uke: Uke
    tekst: str


@dataclass(frozen=True, slots=True)
class Graf:
    """Alt grafen tegner. `kryssing` er None når det ikke finnes noen `estimert_uke`.

    Det gjelder når trenden ikke når grensen i uke a + 1 til a + 6 (a er analyseuka), og når
    det ikke er prognose.
    """

    punkter: tuple[Grafpunkt, ...]
    kryssing: Kryssing | None


def tabell(serie: Serie, analyseuke: Uke, vurdering: Vurdering) -> tuple[Tabellrad, ...]:
    """Ukestabellen: alltid 5 uker, eldste først (FR17, FR20a).

    `vurdering` skal være `vurder` av den samme serien og analyseuka. Uker uten telling, også
    uker før serien begynner, har `verdi` None. `siste_telling` er sann bare i uka til
    `Vurdering.siste_telling`, så ingen rad er merket når den uka ikke er i tabellen.
    """
    _sjekk(serie, analyseuke, vurdering)
    verdier = _malte_verdier(serie, analyseuke)
    siste = None if vurdering.siste_telling is None else vurdering.siste_telling.uke
    return tuple(
        Tabellrad(uke=uke, verdi=verdier.get(uke), siste_telling=uke == siste)
        for uke in _tabelluker(analyseuke, vurdering)
    )


def graf(serie: Serie, omrade: Omrade | str, analyseuke: Uke, vurdering: Vurdering) -> Graf:
    """Grafen: ett punkt per uke fra tabellens første uke til og med analyseuka + 6 (FR16).

    `vurdering` skal være `vurder` av den samme serien, det samme området og den samme
    analyseuka. Ukene velges på samme måte for alle statuser. Uten prognose er trenden og
    kryssingen None, og ved ukjent område er grensen None (FR20a).
    """
    _sjekk(serie, analyseuke, vurdering)
    if not isinstance(omrade, str):
        raise TypeError(f"omrade må være Omrade eller tekst, ikke {type(omrade).__name__}")
    omrade = Omrade(omrade)
    verdier = _malte_verdier(serie, analyseuke)
    trend = vurdering.trend
    forste = _tabelluker(analyseuke, vurdering)[0]
    punkter = tuple(
        Grafpunkt(
            uke=uke,
            malt=verdier.get(uke),
            trend=None if trend is None else trend.estimat(uke),
            grense=grense(omrade, uke),
        )
        for uke in alle_uker(forste, pluss(analyseuke, HORISONT))
    )
    return Graf(punkter=punkter, kryssing=_kryssing(analyseuke, vurdering))


def _tabelluker(analyseuke: Uke, vurdering: Vurdering) -> list[Uke]:
    siste = _siste_tabelluke(analyseuke, vurdering)
    return alle_uker(pluss(siste, -(VINDU - 1)), siste)


def _siste_tabelluke(analyseuke: Uke, vurdering: Vurdering) -> Uke:
    # «De 5 ukene før analyseuka» (FR20a)
    if vurdering.arsak is Arsak.INGEN_NY_TELLING:
        return pluss(analyseuke, -1)
    # Vinduet t − 4 til t, som trenden regnes av (FR17)
    siste = vurdering.siste_telling
    if siste is not None and mellom(siste.uke, analyseuke) in (0, 1):
        return siste.uke
    # Ingen telling, eller ukjent område med en eldre telling
    return analyseuke


def _malte_verdier(serie: Serie, analyseuke: Uke) -> dict[Uke, Decimal | None]:
    # Eneste sted tellingene hentes, så ingen verdi etter analyseuka kommer med (FR8).
    return {telling.uke: telling.verdi for telling in serie.tellinger if telling.uke <= analyseuke}


def _kryssing(analyseuke: Uke, vurdering: Vurdering) -> Kryssing | None:
    estimert = vurdering.estimert_uke
    if estimert is None:
        return None
    uketekst = format_uke_i_tekst(estimert.uke, analyseuke)
    return Kryssing(
        uke=estimert.uke,
        tekst=f"{vurdering.symbol} {_STATUSORD[vurdering.arsak]} {uketekst}",
    )


def _sjekk(serie: Serie, analyseuke: Uke, vurdering: Vurdering) -> None:
    if not isinstance(serie, Serie):
        raise TypeError(f"serie må være Serie, ikke {type(serie).__name__}")
    if not isinstance(analyseuke, Uke):
        raise TypeError(f"analyseuke må være Uke, ikke {type(analyseuke).__name__}")
    if not isinstance(vurdering, Vurdering):
        raise TypeError(f"vurdering må være Vurdering, ikke {type(vurdering).__name__}")
