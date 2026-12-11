"""Tester for `POST /api/opplasting` og svaret i marin.api.opplasting (Story 3.2 og 3.5, AD-4, AD-13).

Appen lages på nytt for modulen med inneværende år satt til 2026, så testene ikke avhenger
av klokka (AD-5). Filene lages i minnet med hjelp_xlsx, eller leses fra tests/data/opplasting/.
"""

import base64
import io
import json
import os
import shutil
import tempfile
from datetime import date
from pathlib import Path

import pytest
import starlette.formparsers
from fastapi.testclient import TestClient
from hjelp_xlsx import KOLONNER, lag_xlsx, rad

import marin.api.app as appmodul
from marin.api import opplasting as api_opplasting
from marin.api.app import hent_inneverende_ar, lag_app
from marin.api.modeller import Serie
from marin.forbered import kjor
from marin.kilder import opplasting
from marin.kilder.datasett import Datasett
from marin.kilder.feil import Feil
from marin.kilder.opplasting import FOR_STOR, MAKS_STORRELSE, UKJENT_FORMAT

MAPPE = Path(__file__).parent / "data" / "opplasting"
GYLDIG = MAPPE / "gyldig_tre_anlegg.xlsx"
RUTE = "/api/opplasting"


def lag_klient(ar: int):
    app = lag_app(frontend_bygg=None)
    app.dependency_overrides[hent_inneverende_ar] = lambda: ar
    return TestClient(app)


@pytest.fixture(scope="module")
def klient():
    with lag_klient(2026) as klient:
        yield klient


def last_opp(klient, innhold: bytes, filnavn: str = "lus.xlsx") -> dict:
    svar = klient.post(
        RUTE, params={"filnavn": filnavn}, content=innhold, headers={"Content-Type": "application/octet-stream"}
    )
    assert svar.status_code == 200
    return svar.json()


def uker(liste) -> list[tuple[int, int]]:
    return [(uke["ar"], uke["uke"]) for uke in liste]


# Gyldig fil


def test_gyldig_fil_gir_ett_opplastet_anlegg_per_anlegg(klient):
    svar = last_opp(klient, GYLDIG.read_bytes(), "mine tall.xlsx")
    assert (svar["filnavn"], svar["feil"], svar["antall_feil"]) == ("mine tall.xlsx", [], 0)
    assert [a["info"]["lokalitetsnr"] for a in svar["anlegg"]] == [10001, 10002, 10003]
    assert svar["anlegg"][0] == {
        "info": {"lokalitetsnr": 10001, "navn": "Testvik", "kommune": "Hitra", "fylke": "Trøndelag"},
        "serie": {
            "tellinger": [
                {"uke": {"ar": 2025, "uke": 50}, "verdi": 0.12},
                {"uke": {"ar": 2025, "uke": 51}, "verdi": 0.2},
                {"uke": {"ar": 2025, "uke": 52}, "verdi": None},
                {"uke": {"ar": 2026, "uke": 2}, "verdi": 0.31},
            ]
        },
        "omrade_utledet": "sor",
        "omrade_tekst": "Område: Trøndelag – grense som for sør",
        # Uke 1, 2026 har ingen rad, men kan velges (FR25).
        "analyseuker": [
            {"ar": 2026, "uke": 2},
            {"ar": 2026, "uke": 1},
            {"ar": 2025, "uke": 52},
            {"ar": 2025, "uke": 51},
            {"ar": 2025, "uke": 50},
        ],
        "standard_analyseuke": {"ar": 2026, "uke": 2},
    }


def test_standarduka_er_den_nyeste_uka_ogsaa_naar_radene_staar_baklengs(klient):
    # Nordvik (10002) har radene for uke 42, 41 og 40 i den rekkefølgen i fila.
    nordvik = last_opp(klient, GYLDIG.read_bytes())["anlegg"][1]
    assert nordvik["info"]["lokalitetsnr"] == 10002
    assert nordvik["standard_analyseuke"] == {"ar": 2026, "uke": 42}
    assert uker(nordvik["analyseuker"]) == [(2026, 42), (2026, 41), (2026, 40)]
    assert uker(t["uke"] for t in nordvik["serie"]["tellinger"]) == [(2026, 40), (2026, 41), (2026, 42)]


@pytest.mark.parametrize("filnavn", ["lus.csv", "lus", "lus.txt"])
def test_filnavnet_avgjor_ikke_formatet_for_gyldig_xlsx(klient, filnavn):
    svar = last_opp(klient, GYLDIG.read_bytes(), filnavn)
    assert (svar["filnavn"], svar["antall_feil"], len(svar["anlegg"])) == (filnavn, 0, 3)


def test_filnavnet_avgjor_ikke_formatet_for_fil_som_ikke_er_xlsx(klient):
    svar = last_opp(klient, (MAPPE / "ukjent_format.txt").read_bytes(), "lus.xlsx")
    assert svar["feil"] == [{"rad": None, "melding": UKJENT_FORMAT}]


# CSV med komma (Story 3.5)


def test_gyldig_csv_gir_ett_anlegg_uten_info_og_uten_utledet_omraade(klient):
    svar = last_opp(klient, (MAPPE / "gyldig_utf8_bom_crlf.csv").read_bytes(), "mine tall.csv")
    assert svar == {
        "filnavn": "mine tall.csv",
        "anlegg": [
            {
                "info": {"lokalitetsnr": None, "navn": None, "kommune": None, "fylke": None},
                "serie": {
                    "tellinger": [
                        {"uke": {"ar": 2026, "uke": 30}, "verdi": 0.06},
                        {"uke": {"ar": 2026, "uke": 31}, "verdi": 0.12},
                        {"uke": {"ar": 2026, "uke": 32}, "verdi": None},
                        {"uke": {"ar": 2026, "uke": 33}, "verdi": 0.24},
                    ]
                },
                # Brukeren velger sør eller nord (FR23a).
                "omrade_utledet": None,
                "omrade_tekst": None,
                "analyseuker": [
                    {"ar": 2026, "uke": 33},
                    {"ar": 2026, "uke": 32},
                    {"ar": 2026, "uke": 31},
                    {"ar": 2026, "uke": 30},
                ],
                "standard_analyseuke": {"ar": 2026, "uke": 33},
            }
        ],
        "feil": [],
        "antall_feil": 0,
    }


def test_csv_med_desimalkomma_gir_feilen_med_rad(klient):
    svar = last_opp(klient, (MAPPE / "desimalkomma.csv").read_bytes(), "lus.csv")
    assert svar == {
        "filnavn": "lus.csv",
        "anlegg": [],
        "feil": [
            {
                "rad": 7,
                "melding": "Rad 7: «0,3» – fila bruker komma som skilletegn, så tallet må ha desimalpunktum (0.3).",
            }
        ],
        "antall_feil": 1,
    }


def test_omraadet_utledes_av_fylket_og_er_null_uten_fylke(klient):
    anlegg = last_opp(klient, GYLDIG.read_bytes())["anlegg"]
    assert [(a["info"]["fylke"], a["omrade_utledet"], a["omrade_tekst"]) for a in anlegg] == [
        ("Trøndelag", "sor", "Område: Trøndelag – grense som for sør"),
        ("Troms", "nord", "Område: Troms – grense som for nord"),
        (None, None, None),
    ]


@pytest.mark.parametrize("fylke", ["Oslo og omegn", "Sverige"])
def test_ukjent_fylke_gir_null_og_fylket_staar_i_info(klient, fylke):
    anlegg = last_opp(klient, lag_xlsx([rad(lus=0.1, fylke=fylke)]))["anlegg"][0]
    assert (anlegg["omrade_utledet"], anlegg["omrade_tekst"], anlegg["info"]["fylke"]) == (None, None, fylke)


def test_nordland_gir_nord_med_fylket_foerst(klient):
    anlegg = last_opp(klient, lag_xlsx([rad(lus=0.1, fylke="Nordland")]))["anlegg"][0]
    assert anlegg["omrade_tekst"] == "Område: Nordland – grense som for nord"


def test_ny_uke_etter_siste_uke_er_med_og_er_standarduka(klient):
    innhold = lag_xlsx([rad(ar=2026, uke=49, lus=0.1), rad(ar=2026, uke=50, lus=0.2)])
    anlegg = last_opp(klient, innhold)["anlegg"][0]
    assert uker(anlegg["analyseuker"]) == [(2026, 50), (2026, 49)]
    assert anlegg["standard_analyseuke"] == {"ar": 2026, "uke": 50}


def test_standarduka_er_siste_rad_ogsaa_uten_telling(klient):
    anlegg = last_opp(klient, lag_xlsx([rad(uke=40, lus=0.1), rad(uke=41)]))["anlegg"][0]
    assert anlegg["standard_analyseuke"] == {"ar": 2026, "uke": 41}
    assert anlegg["serie"]["tellinger"][-1] == {"uke": {"ar": 2026, "uke": 41}, "verdi": None}


def test_analyseukene_gaar_over_aarsskiftet_med_uke_53(klient):
    innhold = lag_xlsx([rad(ar=2020, uke=52, lus=0.1), rad(ar=2021, uke=2, lus=0.1)])
    assert uker(last_opp(klient, innhold)["anlegg"][0]["analyseuker"]) == [
        (2021, 2),
        (2021, 1),
        (2020, 53),
        (2020, 52),
    ]


def test_samme_fil_gir_samme_serie_som_gjennom_forbered(klient, tmp_path):
    kilder = tmp_path / "barentswatch"
    kilder.mkdir()
    shutil.copy(GYLDIG, kilder / GYLDIG.name)
    utfil = tmp_path / "datasett.json"
    assert kjor(kilder, utfil, ut=io.StringIO(), feilut=io.StringIO()) == 0
    forbredt = {
        info.lokalitetsnr: Serie.model_validate(serie).model_dump(mode="json")
        for info, serie in Datasett.fra_json(utfil.read_text(encoding="utf-8")).anlegg
    }
    opplastet = {a["info"]["lokalitetsnr"]: a["serie"] for a in last_opp(klient, GYLDIG.read_bytes())["anlegg"]}
    assert opplastet == forbredt
    assert len(opplastet) == 3


# Feil


def test_feil_gir_tom_anleggsliste_og_alle_feltene(klient):
    svar = last_opp(klient, (MAPPE / "duplikat.xlsx").read_bytes(), "duplikat.xlsx")
    assert svar == {
        "filnavn": "duplikat.xlsx",
        "anlegg": [],
        "feil": [{"rad": 9, "melding": "Rad 9: uke 34, 2026 finnes allerede i rad 6."}],
        "antall_feil": 1,
    }


def test_mange_feil_gir_de_20_forste_og_antallet(klient):
    innhold = lag_xlsx([rad(uke=uke, lus="abc") for uke in range(1, 26)])
    svar = last_opp(klient, innhold)
    assert svar["anlegg"] == []
    assert svar["antall_feil"] == 25
    assert [f["rad"] for f in svar["feil"]] == list(range(2, 22))
    assert svar["feil"][0]["melding"] == "Rad 2: lusetallet «abc» er ikke et tall."


def test_feil_uten_rad_staar_foerst_og_feil_i_samme_rad_beholder_rekkefolgen(monkeypatch):
    feil = [Feil(5, "Rad 5: b"), Feil(None, "hele fila"), Feil(3, "Rad 3: a"), Feil(5, "Rad 5: a")]
    monkeypatch.setattr(opplasting, "les", lambda innhold, ar: ([], feil))
    svar = api_opplasting.bygg_opplastingssvar("f.xlsx", b"", 2026)
    assert [(f.rad, f.melding) for f in svar.feil] == [(None, "hele fila"), (3, "Rad 3: a"), (5, "Rad 5: b"), (5, "Rad 5: a")]
    assert svar.antall_feil == 4


def test_aar_etter_inneverende_aar_gir_feil(klient):
    svar = last_opp(klient, lag_xlsx([rad(ar=2027, uke=1, lus=0.1)]))
    assert svar["feil"] == [{"rad": 2, "melding": "Rad 2: året 2027 er utenfor 2000–2026."}]


def test_ruta_bruker_inneverende_aar_fra_avhengigheten():
    innhold = lag_xlsx([rad(ar=2027, uke=1, lus=0.1)])
    with lag_klient(2030) as klient:
        assert last_opp(klient, innhold)["feil"] == []
    with lag_klient(2024) as klient:
        assert last_opp(klient, lag_xlsx([rad(ar=2025, uke=1, lus=0.1)]))["feil"] == [
            {"rad": 2, "melding": "Rad 2: året 2025 er utenfor 2000–2024."}
        ]


def test_fil_over_4_mb_gir_feilen_uten_rad(klient):
    svar = last_opp(klient, b"x" * (MAKS_STORRELSE + 1))
    assert svar == {"filnavn": "lus.xlsx", "anlegg": [], "feil": [{"rad": None, "melding": FOR_STOR}], "antall_feil": 1}


# Ingenting til disk (AD-4)


def stor_xlsx() -> bytes:
    """En gyldig xlsx over 1 MB. Tilfeldig tekst i en ekstra kolonne gjør at zip ikke kan pakke den."""
    rader = [rad(nr=nr, lus=0.1) | {"Merknad": base64.b64encode(os.urandom(300)).decode()} for nr in range(1, 4001)]
    return lag_xlsx(rader, kolonner=[*KOLONNER, "Merknad"])


def test_fil_over_1_mb_leses_uten_tempfile(klient, monkeypatch):
    innhold = stor_xlsx()
    assert 1024 * 1024 < len(innhold) <= MAKS_STORRELSE

    def feiler(*args, **kwargs):
        raise AssertionError("tempfile skal ikke brukes")

    for navn in ("SpooledTemporaryFile", "TemporaryFile", "NamedTemporaryFile", "mkstemp", "mkdtemp"):
        monkeypatch.setattr(tempfile, navn, feiler)
    # Starlette har sin egen referanse til SpooledTemporaryFile, som multipart bruker over 1 MB.
    monkeypatch.setattr(starlette.formparsers, "SpooledTemporaryFile", feiler)
    svar = last_opp(klient, innhold)
    assert (svar["feil"], svar["antall_feil"], len(svar["anlegg"])) == ([], 0, 4000)


# Inneværende år


@pytest.mark.parametrize(
    ("i_dag", "ar"),
    [
        (date(2026, 12, 8), 2026),
        # 30.12.2025 var uke 1, 2026, så rader for uke 1, 2026 er gyldige den dagen.
        (date(2025, 12, 30), 2026),
        # 1.1.2027 er uke 53, 2026.
        (date(2027, 1, 1), 2026),
    ],
)
def test_inneverende_aar_er_iso_aaret_til_dagens_dato(monkeypatch, i_dag, ar):
    class Dato(date):
        @classmethod
        def today(cls):
            return i_dag

    monkeypatch.setattr(appmodul, "date", Dato)
    assert hent_inneverende_ar() == ar


def test_svaret_er_gyldig_json_med_lusetall_som_tall(klient):
    tekst = klient.post(RUTE, params={"filnavn": "a.xlsx"}, content=GYLDIG.read_bytes()).text
    assert json.loads(tekst)["anlegg"][0]["serie"]["tellinger"][0]["verdi"] == 0.12
