"""Tester for lesingen av backtest.json i marin.kilder.backtestfil (Story 2.6, FR19, AD-10).

Fila i pakken er den committede, og den skal leses uten advarsel. De andre testene bytter
`files` med en midlertidig mappe, så en fil som mangler eller er ugyldig, kan testes uten at
pakken endres. Hvilke innhold som er ugyldige, testes i test_treffsikkerhet.py.
"""

import dataclasses
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import marin.api.app as appmodul
from marin.api.app import lag_app
from marin.kilder import backtestfil
from marin.kilder.datasett import Datasett
from marin.kjerne.tekster import usikkerhetstekst
from marin.kjerne.treffsikkerhet import Backtestresultat

DATASETT = Path(__file__).parent / "data" / "api_t5_t12.json"
GRUNNTEKST = "Prognosen er en enkel trendberegning, ikke en garanti."
PROGNOSE = "/api/anlegg/5/prognose?ar=2026&uke=34"

RESULTAT = Backtestresultat(
    antall_kryssinger=8,
    antall_treff=3,
    antall_varsler=4,
    antall_varsler_med_brudd=1,
    utelatt_kryssinger=0,
    utelatt_varsler=0,
)
TEKST = (
    f"{GRUNNTEKST} I en test på data fra 2025–2026 varslet Marin rødt 2–4 uker før 38 % av bruddene. "
    "Av alle røde varsler ble 25 % fulgt av brudd innen 4 uker."
)


@pytest.fixture
def fil(monkeypatch, tmp_path) -> Path:
    """backtest.json som `last` leser i stedet for fila i pakken. Den finnes ikke ennå."""
    (tmp_path / "data").mkdir()
    monkeypatch.setattr(backtestfil, "files", {"marin": tmp_path}.__getitem__)
    return tmp_path / "data" / "backtest.json"


@pytest.fixture
def lite_datasett(monkeypatch):
    """Appen starter med T5–T12 i stedet for datasett.json, som er raskere."""
    monkeypatch.setattr(appmodul, "last", lambda: Datasett.fra_json(DATASETT.read_text(encoding="utf-8")))


def _uendret(fil: Path) -> None:
    pass


def _skriv(innhold: bytes):
    return lambda fil: fil.write_bytes(innhold)


def _med(**felt):
    return _skriv(json.dumps(json.loads(RESULTAT.til_json()) | felt).encode("utf-8"))


UGYLDIGE = {
    "fila mangler": _uendret,
    "en mappe": lambda fil: fil.mkdir(),
    "tom": _skriv(b""),
    "ikke JSON": _skriv(b"ikke json"),
    "ikke UTF-8": _skriv(b"\xff\xfe{}"),
    "ikke et objekt": _skriv(b"[]"),
    "feil felt": _skriv(b'{"treff": 3}'),
    "feil type": _med(antall_treff="3"),
    "andre parametere": _med(parametere={"vindu": 6, "minste_tellinger": 3, "horisont": 6, "maks_uker_rod": 3}),
    "andelen stemmer ikke": _med(treffandel=0.4),
}


@pytest.fixture(params=UGYLDIGE.values(), ids=UGYLDIGE.keys())
def ugyldig_fil(request, fil) -> Path:
    request.param(fil)
    return fil


def test_den_committede_fila_leses_uten_advarsel(capsys):
    resultat = backtestfil.last()
    assert isinstance(resultat, Backtestresultat)
    assert resultat.til_json().splitlines() == (
        Path(backtestfil.files("marin").joinpath("data", "backtest.json")).read_text(encoding="utf-8").splitlines()
    )
    assert capsys.readouterr() == ("", "")


def test_en_gyldig_fil_gir_resultatet_uten_advarsel(fil, capsys):
    fil.write_text(RESULTAT.til_json(), encoding="utf-8")
    assert backtestfil.last() == RESULTAT
    assert capsys.readouterr() == ("", "")


def test_ugyldig_fil_gir_none_og_en_advarsel(ugyldig_fil, capsys):
    assert backtestfil.last() is None
    ut, feil = capsys.readouterr()
    assert ut == ""
    assert len(feil.splitlines()) == 1
    assert feil.startswith("Advarsel: ")
    assert "backtest.json" in feil


# Appen


def test_appen_starter_uten_gyldig_fil_med_en_advarsel_og_bare_grunnteksten(ugyldig_fil, lite_datasett, capsys):
    with TestClient(lag_app(None)) as klient:
        svar = [klient.get(PROGNOSE) for _ in range(2)]
    assert [(s.status_code, s.json()["usikkerhetstekst"]) for s in svar] == [(200, GRUNNTEKST)] * 2
    feil = capsys.readouterr().err
    assert feil.count("Advarsel") == len(feil.splitlines()) == 1


def test_appen_starter_uten_advarsel_med_den_committede_fila(lite_datasett, capsys):
    with TestClient(lag_app(None)) as klient:
        svar = klient.get(PROGNOSE).json()
    assert svar["usikkerhetstekst"] == usikkerhetstekst(backtestfil.last())
    assert " % av bruddene" in svar["usikkerhetstekst"]
    assert capsys.readouterr().err == ""


def test_teksten_folger_fila_neste_gang_appen_startes(fil, lite_datasett):
    fil.write_text(RESULTAT.til_json(), encoding="utf-8")
    app = lag_app(None)
    with TestClient(app) as klient:
        assert klient.get(PROGNOSE).json()["usikkerhetstekst"] == TEKST
        # En endret fil leses ikke før neste oppstart.
        fil.write_text(dataclasses.replace(RESULTAT, antall_treff=8).til_json(), encoding="utf-8")
        assert klient.get(PROGNOSE).json()["usikkerhetstekst"] == TEKST
    with TestClient(app) as klient:
        assert klient.get(PROGNOSE).json()["usikkerhetstekst"] == TEKST.replace("38 %", "100 %")


def test_fila_leses_en_gang_ved_oppstart(lite_datasett, monkeypatch):
    lesinger = []

    def tellende_last():
        lesinger.append(RESULTAT)
        return RESULTAT

    monkeypatch.setattr(backtestfil, "last", tellende_last)
    with TestClient(lag_app(None)) as klient:
        assert len(lesinger) == 1
        for uke in (30, 34, 42):
            svar = klient.get(f"/api/anlegg/5/prognose?ar=2026&uke={uke}")
            assert svar.status_code == 200
            assert svar.json()["usikkerhetstekst"] == usikkerhetstekst(RESULTAT)
    assert len(lesinger) == 1
