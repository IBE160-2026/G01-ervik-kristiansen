"""Søket etter anlegg i de innebygde dataene (FR4–FR6, Story 2.4).

Søket går gjennom anleggene i minnet, så det trenger ingen indeks: datasettet har litt
over tusen anlegg. Et anlegg er treff når søketeksten finnes i navnet, uten hensyn til
store og små bokstaver (`casefold`), eller når søketeksten er et helt lokalitetsnummer.
En del av et nummer, som «1111» for 11116, gir ikke nummertreff.

Treffene sorteres på navnet med norsk rekkefølge: æ, ø og å kommer etter z, i den
rekkefølgen. Like navn sorteres på lokalitetsnummer, og anlegg uten navn kommer sist.
Svaret har ikke noe tak på antall treff.
"""

import unicodedata
from collections.abc import Iterable

from marin.kjerne import modeller as kjerne

_ETTER_Z = {"æ": 0x110000, "ø": 0x110001, "å": 0x110002}
"""Plassen til æ, ø og å i sorteringen. Tallene er større enn alle tegnkoder i Unicode
(høyst 0x10FFFF), så bokstavene kommer etter z og etter alle andre tegn."""

_MAKS_SIFRE = 18
"""Lengste søketekst som gjøres om til et nummer. Lokalitetsnummeret har høyst 6 sifre, så
grensen gir plass til ledende nuller («011116») og hindrer at `int` feiler med ValueError
for mer enn 4300 sifre."""


def sok(anlegg: Iterable[kjerne.AnleggInfo], q: str) -> list[kjerne.AnleggInfo]:
    """Anleggene som passer søketeksten `q`, sortert med `sorteringsnokkel`.

    Søketeksten gjøres om til NFC, som navnene i datasettet, så «å» skrevet som «a» med
    ring over (NFD) også gir treff. Mellomrom foran og bak fjernes, og mellomrom inne i
    teksten, også dobbelt mellomrom og hardt mellomrom, blir ett vanlig mellomrom. En tom
    eller blank tekst gir ingen treff. Nummertreff krever at teksten bare har ASCII-sifre og
    høyst `_MAKS_SIFRE` tegn, så for eksempel «²» og arabisk-indiske sifre ikke blir gjort om
    til et tall.
    """
    tekst = " ".join(unicodedata.normalize("NFC", q).split())
    if not tekst:
        return []
    i_navn = tekst.casefold()
    er_nummer = len(tekst) <= _MAKS_SIFRE and tekst.isascii() and tekst.isdecimal()
    nummer = int(tekst) if er_nummer else None
    treff = [
        info
        for info in anlegg
        if (info.navn is not None and i_navn in info.navn.casefold())
        or (nummer is not None and info.lokalitetsnr == nummer)
    ]
    return sorted(treff, key=sorteringsnokkel)


def sorteringsnokkel(info: kjerne.AnleggInfo) -> tuple[bool, tuple[int, ...], bool, int]:
    """Nøkkelen treffene sorteres med: navn i norsk rekkefølge, så lokalitetsnummer.

    Navnet sammenlignes med `casefold`, tegn for tegn, med æ, ø og å etter z. Anlegg uten
    navn kommer sist, og anlegg uten lokalitetsnummer kommer sist blant like navn.
    """
    navn = () if info.navn is None else tuple(_ETTER_Z.get(tegn, ord(tegn)) for tegn in info.navn.casefold())
    nummer = info.lokalitetsnr
    return (info.navn is None, navn, nummer is None, 0 if nummer is None else nummer)
