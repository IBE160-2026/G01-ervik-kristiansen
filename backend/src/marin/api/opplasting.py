"""Svaret på en opplastet fil (FR22–FR25, AD-13, AD-14).

`bygg_opplastingssvar` setter sammen `Opplastingssvar` av det kildene og kjernen lager:
anleggene og feilene fra `marin.kilder.opplasting`, området fra `omrade_fra_fylke`,
områdeteksten fra `marin.kjerne.tekster` og de valgbare ukene fra `marin.kjerne.uker`. Her
regnes det ikke selv, bortsett fra å sortere feilene og ta med de første.
"""

from typing import Final

from marin.api.detaljsvar import til_anlegginfo
from marin.api.modeller import Feil, OpplastetAnlegg, Opplastingssvar, Serie, Uke
from marin.kilder import opplasting
from marin.kjerne import modeller as kjerne
from marin.kjerne.omrade import Omrade, omrade_fra_fylke
from marin.kjerne.tekster import omradetekst
from marin.kjerne.uker import alle_uker

MAKS_FEIL: Final = 20
"""Så mange feil står i svaret. `antall_feil` er alle (AR20)."""


def bygg_opplastingssvar(filnavn: str, innhold: bytes, inneverende_ar: int) -> Opplastingssvar:
    """Leser fila og gir anleggene i den, eller de første feilene og antallet (AD-13).

    Feilene sorteres på rad, med feil for hele fila (`rad` null) først. Feil i samme rad
    står i den rekkefølgen leseren fant dem.
    """
    anlegg, feil = opplasting.les(innhold, inneverende_ar)
    feil = sorted(feil, key=lambda f: (f.rad is not None, f.rad or 0))
    return Opplastingssvar(
        filnavn=filnavn,
        anlegg=[_opplastet_anlegg(info, serie) for info, serie in anlegg],
        feil=[Feil.model_validate(f) for f in feil[:MAKS_FEIL]],
        antall_feil=len(feil),
    )


def _opplastet_anlegg(info: kjerne.AnleggInfo, serie: kjerne.Serie) -> OpplastetAnlegg:
    # Leseren lager bare anlegg med minst én rad, så serien har minst én telling.
    forste, siste = serie.tellinger[0].uke, serie.tellinger[-1].uke
    omrade = omrade_fra_fylke(info.fylke)
    kjent = omrade is not Omrade.UKJENT
    return OpplastetAnlegg(
        info=til_anlegginfo(info),
        serie=Serie.model_validate(serie),
        omrade_utledet=omrade if kjent else None,
        omrade_tekst=omradetekst(info.fylke, omrade) if kjent else None,
        analyseuker=[Uke.model_validate(uke) for uke in reversed(alle_uker(forste, siste))],
        standard_analyseuke=Uke.model_validate(siste),
    )
