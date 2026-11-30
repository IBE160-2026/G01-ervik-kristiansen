"""Svaret for detaljsiden, satt sammen av kjernens deler (AD-3, AD-13).

`bygg_detaljsvar` brukes av prognoseruten for de innebygde dataene, og senere av ruten for
opplastede data (Epic 3). Den regner ikke selv: statusen, tabellen, grafen og tekstene
kommer ferdige fra kjernen (AD-2). `usikkerhetstekst` er lik for alle anlegg, så den gis inn
av den som kaller.
"""

from marin.api.modeller import AnleggInfo, Detaljsvar, EstimertUke, Graf, Kilde, Status, Tabellrad, Uke
from marin.kjerne import modeller as kjerne
from marin.kjerne.detalj import graf, tabell
from marin.kjerne.formatering import format_kommune
from marin.kjerne.omrade import Omrade
from marin.kjerne.status import Vurdering, vurder
from marin.kjerne.tekster import forklaring, tekstoppsummering


def til_anlegginfo(info: kjerne.AnleggInfo) -> AnleggInfo:
    """Anleggsinfo fra kjernen som API-modell, med kommunen i vanlig skrivemåte.

    Alle ruter som svarer med `AnleggInfo`, lager den her: søket, anlegget og prognosen. Da
    får alle svarene samme skrivemåte, og datasett.json er uendret (beslutning 2026-11-27 i
    Story 2.4).
    """
    return AnleggInfo(
        lokalitetsnr=info.lokalitetsnr,
        navn=info.navn,
        kommune=format_kommune(info.kommune),
        fylke=info.fylke,
    )


def bygg_detaljsvar(
    info: kjerne.AnleggInfo,
    serie: kjerne.Serie,
    omrade: Omrade | str,
    analyseuke: kjerne.Uke,
    kilde: Kilde,
    *,
    usikkerhetstekst: str,
) -> Detaljsvar:
    """Hele detaljsiden for serien i området med analyseuka (FR7, FR8, FR15a–FR20a).

    Tar hele serien. `vurder` kalles én gang, og tabellen, grafen og tekstene lages av den
    samme vurderingen. Tekstoppsummeringen lages av den tabellen og den grafen som er i
    svaret. Kjernen ser selv bort fra tellinger etter analyseuka (FR8).
    """
    vurdering = vurder(serie, omrade, analyseuke)
    rader = tabell(serie, analyseuke, vurdering)
    grafen = graf(serie, omrade, analyseuke, vurdering)
    estimert = vurdering.estimert_uke
    return Detaljsvar(
        kilde=kilde,
        anlegg=til_anlegginfo(info),
        analyseuke=Uke.model_validate(analyseuke),
        status=_status(vurdering, forklaring(serie, omrade, analyseuke, vurdering)),
        estimert_uke=None if estimert is None else EstimertUke.model_validate(estimert),
        tabell=[Tabellrad.model_validate(rad) for rad in rader],
        graf=Graf.model_validate(grafen),
        tekstoppsummering=tekstoppsummering(rader, grafen, analyseuke, vurdering),
        usikkerhetstekst=usikkerhetstekst,
    )


def _status(vurdering: Vurdering, forklaring: str) -> Status:
    # Feltene er uendret fra kjernen (AD-2).
    return Status(
        farge=vurdering.farge,
        arsak=vurdering.arsak,
        symbol=vurdering.symbol,
        tekst=vurdering.tekst,
        uke_tekst=vurdering.uke_tekst,
        forklaring=forklaring,
    )
