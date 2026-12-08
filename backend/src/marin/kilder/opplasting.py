"""Lesing av en opplastet fil med egne lusetall (FR22, FR24, AD-4, AD-12).

`les` tar fila slik den kom i forespørselen, som bytes i minnet, og gir anleggene og
feilene. Størrelsen sjekkes før fila leses. Excel leses med BarentsWatch-leseren, uten kutt
ved SISTE_UKE og med årsgrensen. Meldingen for ukjent format nevner formatene opplastingen
godtar, og Story 3.5 legger CSV til her. Ingenting skrives til disk: openpyxl leser fra en
BytesIO.
"""

from typing import Final

from marin.kilder import barentswatch
from marin.kilder.barentswatch import Anlegg
from marin.kilder.feil import Feil

MAKS_STORRELSE: Final = 4 * 1024 * 1024
"""Største fil i byte (4 MB). Vercel stopper forespørsler over 4,5 MB før de når appen, så
frontend sjekker samme grense før fila sendes. Sjekken her gjelder lokal kjøring (NFR12)."""

FOR_STOR: Final = "Fila er større enn 4 MB. Last ned bare ditt eget anlegg fra BarentsWatch og prøv igjen."

UKJENT_FORMAT: Final = "Marin kjenner ikke igjen formatet. Marin godtar Excel-uttrekk fra BarentsWatch."
"""Nevner bare formatene som er bygd (avgjort 2026-12-08). Story 3.5 legger CSV til."""

INGEN_RADER: Final = "Fila har ingen rader med lusetall."
"""Fila har arket og kolonnene, men ingen rader under overskriften (avgjort 2026-12-08)."""


def les(innhold: bytes, inneverende_ar: int) -> tuple[list[Anlegg], list[Feil]]:
    """Leser en opplastet fil og gir anleggene, eller feilene i fila (FR24).

    Har fila minst én feil, er anleggene tomme, så en ugyldig fil aldri gir prognose.
    Feilene står i den rekkefølgen leseren fant dem.
    """
    if not isinstance(innhold, bytes):
        raise TypeError(f"innhold må være bytes, ikke {type(innhold).__name__}")
    # Leseren godtar None og hopper da over årsgrensen. Opplastingen må alltid ha den.
    if not isinstance(inneverende_ar, int) or isinstance(inneverende_ar, bool):
        raise TypeError(f"inneverende_ar må være et heltall, ikke {type(inneverende_ar).__name__}")
    if len(innhold) > MAKS_STORRELSE:
        return [], [Feil(None, FOR_STOR)]
    anlegg, feil = barentswatch.les(innhold, inneverende_ar=inneverende_ar)
    feil = [Feil(None, UKJENT_FORMAT) if f == Feil(None, barentswatch.FEIL_FORMAT) else f for f in feil]
    if feil:
        return [], feil
    if not anlegg:
        return [], [Feil(None, INGEN_RADER)]
    return anlegg, []
