"""Tester for lesingen av en opplastet fil i marin.kilder.opplasting (Story 3.2 og 3.5, FR21, FR22, FR24).

Testfilene i tests/data/opplasting/ lages av lag_opplastingsfiler.py. Fasiten for hva hver
fil skal gi, står her og ikke i skriptet. Radnumrene er radnumrene i regnearket, der
overskriften er rad 1. Reglene for CSV testes i test_csv.py.
"""

from decimal import Decimal
from pathlib import Path

import pytest
from hjelp_xlsx import KOLONNER, lag_xlsx, rad
from lag_opplastingsfiler import FILER

from marin.kilder import barentswatch, csv, opplasting
from marin.kilder.feil import Feil
from marin.kilder.opplasting import FOR_STOR, INGEN_RADER, MAKS_STORRELSE, UKJENT_FORMAT, les
from marin.kjerne.modeller import AnleggInfo, Uke

MAPPE = Path(__file__).parent / "data" / "opplasting"
AR = 2026

DESIMALKOMMA = Feil(7, "Rad 7: «0,3» – fila bruker komma som skilletegn, så tallet må ha desimalpunktum (0.3).")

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
    # CSV med komma (Story 3.5). Samme regler og ordlyd, men lusetallet står som i fila.
    "tom.csv": [Feil(None, UKJENT_FORMAT)],
    "semikolon.csv": [Feil(None, UKJENT_FORMAT)],
    "mangler_kolonne.csv": [
        Feil(None, "Fila mangler kolonnen «voksne_hunnlus». Kolonnene må hete år, uke og voksne_hunnlus.")
    ],
    # Bare de tre kolonnene er lov, og ved feil i overskriften leses ingen rader (avgjort 2026-12-11).
    "annen_kolonne.csv": [Feil(None, "Fila har kolonnen «merknad». Kolonnene må hete år, uke og voksne_hunnlus.")],
    "kolonne_uten_navn.csv": [
        Feil(None, "Fila har en kolonne uten navn. Kolonnene må hete år, uke og voksne_hunnlus.")
    ],
    "kolonne_flere_ganger.csv": [
        Feil(None, "Fila har kolonnen «uke» flere ganger. Kolonnene må hete år, uke og voksne_hunnlus.")
    ],
    "ingen_rader.csv": [Feil(None, INGEN_RADER)],
    "ar_utenfor.csv": [Feil(4, "Rad 4: året 1999 er utenfor 2000–2026.")],
    "uke_utenfor.csv": [Feil(5, "Rad 5: uke 54 finnes ikke. Uke må være 1–53.")],
    "uke_53.csv": [Feil(5, "Rad 5: 2025 har ikke uke 53.")],
    "ikke_tall.csv": [Feil(7, "Rad 7: lusetallet «abc» er ikke et tall.")],
    "negativt_lusetall.csv": [Feil(7, "Rad 7: lusetallet «-0.2» er negativt.")],
    "desimalkomma.csv": [DESIMALKOMMA],
    "desimalkomma_anforselstegn.csv": [DESIMALKOMMA],
    "for_mange_verdier.csv": [Feil(5, "Rad 5: raden har 4 verdier, men overskriften har 3 kolonner.")],
    "duplikat.csv": [Feil(9, "Rad 9: uke 34, 2026 finnes allerede i rad 6.")],
}
"""Én fil per feiltype og meldingen den skal gi (FR24, EXPERIENCE.md)."""

GYLDIG = "gyldig_tre_anlegg.xlsx"

GYLDIGE_CSV = ("gyldig_utf8.csv", "gyldig_utf8_bom_crlf.csv", "gyldig_windows_1252.csv")
"""PRD-eksempelet i hver godkjent variant av CSV med komma. Alle gir samme serie."""

PRD_SERIE = [
    (Uke(2026, 30), Decimal("0.06")),
    (Uke(2026, 31), Decimal("0.12")),
    (Uke(2026, 32), None),
    (Uke(2026, 33), Decimal("0.24")),
]
"""CSV-eksempelet i PRD kap. 7: 0,06, 0,12, ikke telt og 0,24 i uke 30–33, 2026."""


# Testmappa (NFR10)


def test_testmappa_har_en_fil_per_feiltype_og_per_godkjent_variant():
    assert {fil.name for fil in MAPPE.iterdir()} == set(FASIT) | {GYLDIG, *GYLDIGE_CSV}


@pytest.mark.parametrize("filnavn", sorted(navn for navn in FILER if navn.endswith(".csv")))
def test_csv_filene_er_byte_for_byte_det_skriptet_lager(filnavn):
    # Fanger at git har byttet linjeskift eller tegnkode i testfilene.
    assert (MAPPE / filnavn).read_bytes() == FILER[filnavn]


@pytest.mark.parametrize("filnavn", sorted(FASIT))
def test_hver_feilfil_gir_meldingen_sin_og_ingen_anlegg(filnavn):
    assert les((MAPPE / filnavn).read_bytes(), AR) == ([], FASIT[filnavn])


def test_den_gyldige_fila_gir_tre_anlegg_uten_feil():
    anlegg, feil = les((MAPPE / GYLDIG).read_bytes(), AR)
    assert feil == []
    assert [info.lokalitetsnr for info, _ in anlegg] == [10001, 10002, 10003]


@pytest.mark.parametrize("filnavn", GYLDIGE_CSV)
def test_hver_gyldige_csv_fil_gir_ett_anlegg_uten_info_med_prd_serien(filnavn):
    anlegg, feil = les((MAPPE / filnavn).read_bytes(), AR)
    assert feil == []
    assert [info for info, _ in anlegg] == [AnleggInfo()]
    assert [(t.uke, t.verdi) for t in anlegg[0][1].tellinger] == PRD_SERIE


def test_variantene_er_det_de_sier_de_er():
    assert (MAPPE / "gyldig_utf8_bom_crlf.csv").read_bytes().startswith("\ufeffÅR,Uke,Voksne_Hunnlus\r\n".encode())
    assert (MAPPE / "gyldig_windows_1252.csv").read_bytes().startswith(b"\xe5r,uke,voksne_hunnlus\n")
    assert b"\r" not in (MAPPE / "gyldig_utf8.csv").read_bytes()


# Størrelse


@pytest.mark.parametrize("start", [b"PK\x03\x04", "år,uke,voksne_hunnlus\n".encode()])
def test_fil_over_4_mb_gir_feil_uten_rad_og_leses_ikke(monkeypatch, start):
    def leses_ikke(*args, **kwargs):
        raise AssertionError("fila skal ikke leses")

    monkeypatch.setattr(barentswatch, "les", leses_ikke)
    monkeypatch.setattr(csv, "les", leses_ikke)
    assert les(start + b"x" * MAKS_STORRELSE, AR) == ([], [Feil(None, FOR_STOR)])


def test_fil_paa_akkurat_4_mb_leses():
    # Bytene er ikke xlsx, så fila gir formatfeilen og ikke størrelsesfeilen.
    assert les(b"x" * MAKS_STORRELSE, AR) == ([], [Feil(None, UKJENT_FORMAT)])


def test_4_mb_er_4_ganger_1024_ganger_1024_byte():
    assert MAKS_STORRELSE == 4_194_304
    assert FOR_STOR == "Fila er større enn 4 MB. Last ned bare ditt eget anlegg fra BarentsWatch og prøv igjen."


# Ukjent format og tomme filer


@pytest.mark.parametrize(
    "innhold",
    [
        b"",
        b"ikke en xlsx-fil",
        b"PK\x03\x04 odelagt zip",
        # Semikolon er norsk CSV (Story 3.6), som ikke er bygd.
        "år;uke;voksne_hunnlus\n2026;30;0,3\n".encode(),
        # En gammel Excel-fil (xls) er ikke zip og har NUL.
        b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1\x00\x00,",
    ],
)
def test_fil_som_ikke_er_xlsx_eller_csv_med_komma_gir_meldingen_for_ukjent_format(innhold):
    assert les(innhold, AR) == ([], [Feil(None, UKJENT_FORMAT)])


def test_meldingen_for_ukjent_format_nevner_csv_med_komma_og_excel_men_ikke_semikolon():
    assert UKJENT_FORMAT == (
        "Marin kjenner ikke igjen formatet. Marin godtar CSV med komma som skilletegn og punktum som "
        "desimaltegn, og Excel-uttrekk fra BarentsWatch."
    )
    assert "semikolon" not in UKJENT_FORMAT


# Valg av leser


def test_zip_leses_som_excel_og_alt_annet_som_csv(monkeypatch):
    lest: list[str] = []
    monkeypatch.setattr(barentswatch, "les", lambda innhold, **_: lest.append("excel") or ([], []))
    monkeypatch.setattr(csv, "les", lambda innhold, ar: lest.append("csv") or ([], []))
    les(b"PK\x03\x04" + "år,uke,voksne_hunnlus".encode(), AR)
    les(b"PK\x05\x06", AR)
    les("år,uke,voksne_hunnlus\n".encode(), AR)
    assert lest == ["excel", "csv", "csv"]


def test_formatfeilen_fra_csv_leseren_blir_meldingen_for_ukjent_format():
    assert csv.les(b"ingen komma", AR) == ([], [Feil(None, csv.FEIL_FORMAT)])
    assert les(b"ingen komma", AR) == ([], [Feil(None, UKJENT_FORMAT)])


def test_csv_uten_rader_gir_ingen_rader():
    assert les("år,uke,voksne_hunnlus\n\n,,\n".encode(), AR) == ([], [Feil(None, INGEN_RADER)])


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
