"""Leser for CSV med komma som skilletegn og desimalpunktum (FR21, FR23a, FR24, Story 3.5).

Fila har nøyaktig kolonnene `år`, `uke` og `voksne_hunnlus`, i hvilken som helst rekkefølge og
uavhengig av store og små bokstaver. En annen kolonne, en kolonne uten navn eller en kolonne
flere ganger er feil i overskriften, og da leses ingen rader (avgjort 2026-12-11). Ellers kunne
et desimalkomma uten anførselstegn forskyve lusetallet inn i en kolonne som ble ignorert. En
CSV-fil gir ett anlegg uten lokalitetsnummer, navn og sted, så brukeren velger området selv
(FR23a).

Fila leses som UTF-8 når bytene er gyldig UTF-8, med BOM-en fjernet, og ellers som
Windows-1252. Den er CSV med komma når overskriftsraden har minst ett komma og ingen semikolon.
Norsk CSV med semikolon og desimalkomma (Story 3.6) er ikke bygd. Sjekkene av år, uke og
lusetall er de samme som for Excel og ligger i `marin.kilder.regler`. Filstørrelsen og
meldingen for ukjent format ligger i `marin.kilder.opplasting`.
"""

import csv
import io
import re
import unicodedata
from decimal import Decimal
from typing import Final

from marin.kilder import regler
from marin.kilder.feil import Feil
from marin.kilder.regler import fang
from marin.kjerne.modeller import AnleggInfo, Serie, Telling, Uke

AR: Final = "år"
UKE: Final = "uke"
VOKSNE_HUNNLUS: Final = "voksne_hunnlus"

PAKREVDE: Final = (AR, UKE, VOKSNE_HUNNLUS)
"""Kolonnene som må finnes, med små bokstaver. Fila kan ikke ha andre."""

_KOLONNENE: Final = "Kolonnene må hete år, uke og voksne_hunnlus."
"""Andre setning i hver melding om overskriften."""

FEIL_FORMAT: Final = "Fila er ikke CSV med komma som skilletegn."
"""Feilen når fila ikke kan leses som CSV med komma. Opplastingen bytter den ut med sin egen."""

_HELTALL: Final = re.compile(r"[+-]?[0-9]+")
# Et tall med desimalpunktum: 0.3, 3, 3. og .3. NaN, inf og 1e5 er ikke med.
_TALL: Final = re.compile(r"[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)")
_DESIMALKOMMA: Final = re.compile(r"[+-]?[0-9]+,[0-9]+")
# Den første linja, som csv.reader deler den: ved \r\n, \r eller \n.
_FORSTE_LINJE: Final = re.compile(r"[^\r\n]*")

type Anlegg = tuple[AnleggInfo, Serie]


def les(innhold: bytes, inneverende_ar: int) -> tuple[list[Anlegg], list[Feil]]:
    """Leser en CSV-fil og gir anlegget i den, og feilene (FR21, FR24).

    Anlegget har `AnleggInfo` uten felt. Uten rader med lusetall er lista tom. Året i hver rad
    må være fra `regler.FORSTE_AR` til og med `inneverende_ar`. En rad med feil kommer ikke med,
    og ved duplikat beholdes den første raden. Radnumrene er som i regnearket: overskriften er
    rad 1, og tomme rader telles.
    """
    if not isinstance(innhold, bytes):
        raise TypeError(f"innhold må være bytes, ikke {type(innhold).__name__}")
    if not isinstance(inneverende_ar, int) or isinstance(inneverende_ar, bool):
        raise TypeError(f"inneverende_ar må være et heltall, ikke {type(inneverende_ar).__name__}")
    tekst = _dekod(innhold)
    if tekst is None or not _er_csv_med_komma(tekst):
        return [], [Feil(None, FEIL_FORMAT)]
    try:
        # skipinitialspace: `2026,30, "0,3"` er én verdi i anførselstegn, ikke `"0` og `3"`.
        rader = list(csv.reader(io.StringIO(tekst, newline=""), strict=True, skipinitialspace=True))
    except csv.Error:
        # For eksempel et anførselstegn som aldri lukkes, eller en verdi over feltgrensen.
        return [], [Feil(None, FEIL_FORMAT)]
    return _les_rader(rader, inneverende_ar)


def _dekod(innhold: bytes) -> str | None:
    """Teksten i fila, eller None når den ikke er tekst Marin kan lese."""
    try:
        tekst = innhold.decode("utf-8-sig")
    except UnicodeDecodeError:
        try:
            tekst = innhold.decode("cp1252")
        except UnicodeDecodeError:
            # Windows-1252 har fem bytes uten tegn (0x81, 0x8D, 0x8F, 0x90 og 0x9D).
            return None
    # NUL finnes ikke i tekstfiler, men i for eksempel UTF-16 og gamle Excel-filer (xls).
    return None if "\x00" in tekst else tekst


def _er_csv_med_komma(tekst: str) -> bool:
    overskrift = _FORSTE_LINJE.match(tekst).group()
    return "," in overskrift and ";" not in overskrift


def _les_rader(rader: list[list[str]], inneverende_ar: int) -> tuple[list[Anlegg], list[Feil]]:
    overskrift = rader[0] if rader else []
    kolonner: dict[str, int] = {}
    # Meldingene i rekkefølgen i overskriften, hver bare én gang. En dict, så sjekken er O(1)
    # også når overskriften har mange tusen kolonner.
    andre: dict[str, None] = {}
    for indeks, navn in enumerate(overskrift):
        vist = navn.strip()
        # NFC, så «å» skrevet som a + ring (macOS) blir samme tegn som «å».
        kolonne = unicodedata.normalize("NFC", vist).casefold()
        if not vist:
            melding = "Fila har en kolonne uten navn."
        elif kolonne not in PAKREVDE:
            melding = f"Fila har kolonnen «{vist}»."
        elif kolonne in kolonner:
            melding = f"Fila har kolonnen «{kolonne}» flere ganger."
        else:
            kolonner[kolonne] = indeks
            continue
        andre.setdefault(melding)
    # Manglende kolonner først, så de andre feilene i rekkefølgen i overskriften.
    overskriftsfeil = [f"Fila mangler kolonnen «{navn}»." for navn in PAKREVDE if navn not in kolonner] + list(andre)
    if overskriftsfeil:
        return [], [Feil(None, f"{melding} {_KOLONNENE}") for melding in overskriftsfeil]

    tellinger: list[Telling] = []
    forste_rad: dict[Uke, int] = {}
    feil: list[Feil] = []

    # Overskriften er rad 1. csv.reader gir også tomme rader, så nummeret stemmer.
    for radnr, rad in enumerate(rader[1:], start=2):
        if all(not verdi.strip() for verdi in rad):
            continue

        def celle(kolonne: str) -> str:
            # Mangler verdier på slutten av raden, er de tomme.
            indeks = kolonner[kolonne]
            return rad[indeks].strip() if indeks < len(rad) else ""

        radfeil: list[str] = []
        desimalkomma = _desimalkomma(rad, len(overskrift), kolonner[VOKSNE_HUNNLUS])
        if desimalkomma is not None:
            radfeil.append(
                f"«{desimalkomma}» – fila bruker komma som skilletegn, så tallet må ha desimalpunktum "
                f"({desimalkomma.replace(',', '.')})."
            )
        elif len(rad) > len(overskrift):
            radfeil.append(f"raden har {len(rad)} verdier, men overskriften har {len(overskrift)} kolonner.")
        ar = fang(radfeil, _heltall, celle(AR), AR)
        ukenr = fang(radfeil, _heltall, celle(UKE), UKE)
        uke = regler.uke(radfeil, ar, ukenr, inneverende_ar)
        # Lusetallet med desimalkomma er alt meldt.
        verdi = None if desimalkomma is not None else fang(radfeil, _lusetall, celle(VOKSNE_HUNNLUS))

        if uke is not None:
            regler.duplikat(radfeil, forste_rad, uke, uke, radnr)
        if radfeil:
            feil += [Feil.i_rad(radnr, tekst) for tekst in radfeil]
            continue
        tellinger.append(Telling(uke, verdi))

    anlegg = [(AnleggInfo(), Serie(tellinger))] if tellinger else []
    return anlegg, feil


def _desimalkomma(rad: list[str], bredde: int, indeks: int) -> str | None:
    """Lusetallet slik det står i fila når det har desimalkomma, ellers None.

    Står tallet i anførselstegn, er det én verdi, som "0,3". Uten anførselstegn blir 0,3 to
    verdier, og raden får én verdi for mye. Det kjennes bare igjen når `voksne_hunnlus` er den
    siste kolonnen, fordi verdiene ellers er forskjøvet. `bredde` er antall kolonner i
    overskriften, og `indeks` er kolonnen for `voksne_hunnlus`.
    """
    if indeks < len(rad) and _DESIMALKOMMA.fullmatch(rad[indeks].strip()):
        return rad[indeks].strip()
    if indeks == bredde - 1 and len(rad) == bredde + 1:
        sammen = f"{rad[indeks]},{rad[indeks + 1]}".strip()
        if _DESIMALKOMMA.fullmatch(sammen):
            return sammen
    return None


def _heltall(tekst: str, kolonne: str) -> int:
    if not tekst:
        raise regler.mangler(kolonne)
    if _HELTALL.fullmatch(tekst):
        try:
            return int(tekst)
        except ValueError:
            # Python gjør ikke tekst med over 4300 sifre om til int. Et så langt tall er
            # verken et år eller en uke, og meldes som en verdi som ikke er et heltall.
            pass
    raise regler.ikke_heltall(kolonne, tekst)


def _lusetall(tekst: str) -> Decimal | None:
    if not tekst:
        return None
    if not _TALL.fullmatch(tekst):
        raise regler.ikke_et_tall(tekst)
    # Fra teksten, så 0.145 blir 0,145 (Telling avrunder).
    return regler.lusetall(Decimal(tekst), tekst)
