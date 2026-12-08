"""Tester for lesingen av en opplastet fil i marin.kilder.opplasting (Story 3.2, FR22, FR24).

Testfilene i tests/data/opplasting/ lages av lag_opplastingsfiler.py. Fasiten for hva hver
fil skal gi, står her og ikke i skriptet. Radnumrene er radnumrene i regnearket, der
overskriften er rad 1.
"""

from pathlib import Path

import pytest
from hjelp_xlsx import KOLONNER, lag_xlsx, rad

from marin.kilder import barentswatch, opplasting
from marin.kilder.feil import Feil
from marin.kilder.opplasting import FOR_STOR, INGEN_RADER, MAKS_STORRELSE, UKJENT_FORMAT, les
from marin.kjerne.modeller import Uke

MAPPE = Path(__file__).parent / "data" / "opplasting"
AR = 2026

FASIT: dict[str, list[Feil]] = {
    "ukjent_format.txt": [Feil(None, UKJENT_FORMAT)],
    "uten_ark.xlsx": [Feil(None, UKJENT_FORMAT)],
    "mangler_kolonne.xlsx": [Feil(None, "Fila mangler kolonnen «Voksne hunnlus».")],
    "ingen_rader.xlsx": [Feil(None, INGEN_RADER)],
    "ar_utenfor.xlsx": [Feil(4, "Rad 4: året 1999 er utenfor 2000–2026.")],
    "uke_utenfor.xlsx": [Feil(5, "Rad 5: uke 54 finnes ikke. Uke må være 1–53.")],
    "uke_53.xlsx": [Feil(5, "Rad 5: 2025 har ikke uke 53.")],
    "ikke_tall.xlsx": [Feil(7, "Rad 7: lusetallet «abc» er ikke et tall.")],
    "negativt_lusetall.xlsx": [Feil(7, "Rad 7: lusetallet «-0,2» er negativt.")],
    "duplikat.xlsx": [Feil(9, "Rad 9: uke 34, 2026 finnes allerede i rad 6.")],
}
"""Én fil per feiltype og meldingen den skal gi (FR24, EXPERIENCE.md)."""

GYLDIG = "gyldig_tre_anlegg.xlsx"


# Testmappa (NFR10)


def test_testmappa_har_en_fil_per_feiltype_og_en_gyldig_fil():
    assert {fil.name for fil in MAPPE.iterdir()} == set(FASIT) | {GYLDIG}


@pytest.mark.parametrize("filnavn", sorted(FASIT))
def test_hver_feilfil_gir_meldingen_sin_og_ingen_anlegg(filnavn):
    assert les((MAPPE / filnavn).read_bytes(), AR) == ([], FASIT[filnavn])


def test_den_gyldige_fila_gir_tre_anlegg_uten_feil():
    anlegg, feil = les((MAPPE / GYLDIG).read_bytes(), AR)
    assert feil == []
    assert [info.lokalitetsnr for info, _ in anlegg] == [10001, 10002, 10003]


# Størrelse


def test_fil_over_4_mb_gir_feil_uten_rad_og_leses_ikke(monkeypatch):
    def leses_ikke(*args, **kwargs):
        raise AssertionError("fila skal ikke leses")

    monkeypatch.setattr(barentswatch, "les", leses_ikke)
    assert les(b"x" * (MAKS_STORRELSE + 1), AR) == ([], [Feil(None, FOR_STOR)])


def test_fil_paa_akkurat_4_mb_leses():
    # Bytene er ikke xlsx, så fila gir formatfeilen og ikke størrelsesfeilen.
    assert les(b"x" * MAKS_STORRELSE, AR) == ([], [Feil(None, UKJENT_FORMAT)])


def test_4_mb_er_4_ganger_1024_ganger_1024_byte():
    assert MAKS_STORRELSE == 4_194_304
    assert FOR_STOR == "Fila er større enn 4 MB. Last ned bare ditt eget anlegg fra BarentsWatch og prøv igjen."


# Ukjent format og tomme filer


@pytest.mark.parametrize("innhold", [b"", b"ikke en xlsx-fil", b"PK\x03\x04 odelagt zip"])
def test_fil_som_ikke_er_xlsx_gir_meldingen_for_ukjent_format(innhold):
    assert les(innhold, AR) == ([], [Feil(None, UKJENT_FORMAT)])


def test_meldingen_for_ukjent_format_nevner_bare_excel():
    assert UKJENT_FORMAT == "Marin kjenner ikke igjen formatet. Marin godtar Excel-uttrekk fra BarentsWatch."
    assert "CSV" not in UKJENT_FORMAT


def test_bare_tomme_rader_gir_ingen_rader():
    tomme = {kolonne: "  " for kolonne in KOLONNER}
    assert les(lag_xlsx([tomme, None, tomme]), AR) == ([], [Feil(None, INGEN_RADER)])


def test_andre_feil_uten_rad_byttes_ikke_ut():
    kolonner = [k for k in KOLONNER if k != "Uke"]
    assert les(lag_xlsx([rad(lus=0.1)], kolonner=kolonner), AR) == ([], [Feil(None, "Fila mangler kolonnen «Uke».")])


# Regler for opplasting


def test_en_feil_gir_ingen_anlegg_selv_om_andre_rader_er_gyldige():
    innhold = lag_xlsx([rad(nr=1, uke=1, lus=0.1), rad(nr=2, uke=1, lus="abc")])
    assert les(innhold, AR) == ([], [Feil(3, "Rad 3: lusetallet «abc» er ikke et tall.")])


def test_ingen_kutt_ved_siste_uke():
    anlegg, feil = les(lag_xlsx([rad(ar=2026, uke=42, lus=0.1), rad(ar=2026, uke=50, lus=0.2)]), AR)
    assert feil == []
    assert [t.uke for t in anlegg[0][1].tellinger] == [Uke(2026, 42), Uke(2026, 50)]


def test_aarsgrensen_kommer_fra_inneverende_aar():
    innhold = lag_xlsx([rad(ar=2027, uke=1, lus=0.1)])
    assert les(innhold, 2026) == ([], [Feil(2, "Rad 2: året 2027 er utenfor 2000–2026.")])
    assert les(innhold, 2027)[1] == []


# Argumenter


@pytest.mark.parametrize("innhold", ["tekst", bytearray(b"x"), None])
def test_innhold_maa_vaere_bytes(innhold):
    with pytest.raises(TypeError):
        les(innhold, AR)


@pytest.mark.parametrize("ar", [None, "2026", 2026.0, True])
def test_inneverende_aar_maa_vaere_heltall(ar):
    with pytest.raises(TypeError):
        opplasting.les(lag_xlsx([rad(lus=0.1)]), ar)
