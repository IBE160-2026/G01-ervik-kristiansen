"""Tester for `POST /api/prognose`, prognosen for opplastede data (Story 3.4, FR25, AD-13, AD-14).

Radene i I/O-matrisen i spec-3-4 som gjelder backend: svaret for et anlegg fra en Excel-fil, at
de samme tallene gir det samme svaret som for et anlegg i utdraget, at området i bodyen brukes som
det er, og at hver ugyldig body gir 422 og aldri 500. Appen startes med de ekte dataene, så
usikkerhetsteksten kan sammenlignes med den for anleggene i utdraget.
"""

import builtins
import io
import json
import tempfile
from decimal import Decimal
from pathlib import Path

import hjelp_serie
import pytest
from fastapi.testclient import TestClient

from marin.api.app import hent_inneverende_ar, lag_app
from marin.api.detaljsvar import til_anlegginfo
from marin.api.modeller import Serie
from marin.kjerne.modeller import Uke
from marin.kjerne.omrade import Omrade, omrade_fra_fylke
from marin.kjerne.uker import alle_uker, pluss

GYLDIG = Path(__file__).parent / "data" / "opplasting" / "gyldig_tre_anlegg.xlsx"
RUTE = "/api/prognose"


@pytest.fixture(scope="module")
def klient():
    """Appen med de ekte dataene og inneværende år 2026, så opplastingen ikke avhenger av klokka."""
    app = lag_app(None)
    app.dependency_overrides[hent_inneverende_ar] = lambda: 2026
    with TestClient(app, raise_server_exceptions=False) as klient:
        yield klient


@pytest.fixture(scope="module")
def anleggene(klient) -> list[dict]:
    """De tre anleggene i `gyldig_tre_anlegg.xlsx`, slik `POST /api/opplasting` gir dem."""
    svar = klient.post("/api/opplasting", params={"filnavn": GYLDIG.name}, content=GYLDIG.read_bytes())
    assert svar.status_code == 200
    return svar.json()["anlegg"]


def body(anlegg: dict, omrade: str | None = None, analyseuke: dict | None = None) -> dict:
    """Bodyen frontend sender for et anlegg fra opplastingen: `omrade_utledet` når det finnes."""
    return {
        "info": anlegg["info"],
        "serie": anlegg["serie"],
        "omrade": omrade or anlegg["omrade_utledet"],
        "analyseuke": analyseuke or anlegg["standard_analyseuke"],
    }


def serie(*tellinger: tuple[int, int, float | None]) -> dict:
    return {"tellinger": [{"uke": {"ar": ar, "uke": uke}, "verdi": verdi} for ar, uke, verdi in tellinger]}


UTEN_STED = {"lokalitetsnr": None, "navn": None, "kommune": None, "fylke": None}
TRE_UKER = serie((2026, 40, 0.1), (2026, 41, 0.2), (2026, 42, 0.3))


def foresporsel(tellinger: dict = TRE_UKER, ar: int = 2026, uke: int = 42, omrade: str = "sor") -> dict:
    return {"info": UTEN_STED, "serie": tellinger, "omrade": omrade, "analyseuke": {"ar": ar, "uke": uke}}


def post(klient, innhold: dict) -> dict:
    svar = klient.post(RUTE, json=innhold)
    assert svar.status_code == 200, svar.text
    return svar.json()


# Svaret


def test_excel_med_fylke_gir_detaljsvar_med_kilde_opplastet(klient, anleggene):
    testvik = anleggene[0]
    assert (testvik["info"]["navn"], testvik["omrade_utledet"]) == ("Testvik", "sor")
    svar = post(klient, body(testvik))
    assert list(svar) == [
        "kilde",
        "anlegg",
        "analyseuke",
        "status",
        "estimert_uke",
        "tabell",
        "graf",
        "tekstoppsummering",
        "usikkerhetstekst",
    ]
    assert svar["kilde"] == "opplastet"
    assert svar["anlegg"] == {"lokalitetsnr": 10001, "navn": "Testvik", "kommune": "Hitra", "fylke": "Trøndelag"}
    assert svar["analyseuke"] == {"ar": 2026, "uke": 2}
    assert [(rad["uke"]["ar"], rad["uke"]["uke"], rad["verdi"]) for rad in svar["tabell"]] == [
        (2025, 50, 0.12),
        (2025, 51, 0.2),
        (2025, 52, None),
        (2026, 1, None),
        (2026, 2, 0.31),
    ]


def test_usikkerhetsteksten_er_den_samme_som_for_anleggene_i_utdraget(klient, anleggene):
    innebygd = klient.get("/api/anlegg/10054/prognose", params={"ar": 2026, "uke": 42}).json()
    for anlegg in anleggene:
        svar = post(klient, body(anlegg, omrade=anlegg["omrade_utledet"] or "nord"))
        assert svar["usikkerhetstekst"] == innebygd["usikkerhetstekst"]
        assert "16 %" in svar["usikkerhetstekst"]


def test_valgt_omrade_for_anlegg_uten_fylke(klient, anleggene):
    ukjentvik = anleggene[2]
    assert (ukjentvik["info"]["fylke"], ukjentvik["omrade_utledet"]) == (None, None)
    for omrade in ("sor", "nord"):
        svar = post(klient, body(ukjentvik, omrade=omrade))
        assert svar["kilde"] == "opplastet"
        assert svar["status"]["arsak"] != "ukjent_omrade"
        assert svar["anlegg"]["fylke"] is None


@pytest.mark.parametrize("nr", [0, 1, 2])
def test_alle_analyseukene_fra_opplastingen_kan_velges(klient, anleggene, nr):
    anlegg = anleggene[nr]
    for uke in anlegg["analyseuker"]:
        assert post(klient, body(anlegg, omrade="nord", analyseuke=uke))["analyseuke"] == uke


# Samme tall som for anleggene i utdraget


def test_samme_tall_gir_samme_detaljsvar_som_for_anlegget_i_utdraget(klient):
    datasett = klient.app.state.datasett
    a = Uke(2026, 42)
    kjent = [
        (info, serie)
        for info, serie in datasett.anlegg
        if omrade_fra_fylke(info.fylke) is not Omrade.UKJENT
        and serie.tellinger[0].uke <= a <= serie.tellinger[-1].uke
    ]
    # Hvert 20. anlegg med kjent område og uke 42 i serien, og Tobbeholmane (10054) fra sjekklisten.
    utvalg = kjent[::20] + [par for par in kjent if par[0].lokalitetsnr == 10054]
    assert len(utvalg) > 50
    for info, kjerneserie in utvalg:
        for uke in (a, Uke(2025, 30), Uke(2026, 14)):
            if not kjerneserie.tellinger[0].uke <= uke <= kjerneserie.tellinger[-1].uke:
                continue
            innebygd = klient.get(f"/api/anlegg/{info.lokalitetsnr}/prognose", params={"ar": uke.ar, "uke": uke.uke})
            opplastet = post(
                klient,
                {
                    "info": til_anlegginfo(info).model_dump(mode="json"),
                    "serie": Serie.model_validate(kjerneserie).model_dump(mode="json"),
                    "omrade": omrade_fra_fylke(info.fylke).value,
                    "analyseuke": {"ar": uke.ar, "uke": uke.uke},
                },
            )
            forventet = innebygd.json()
            assert (forventet.pop("kilde"), opplastet.pop("kilde")) == ("innebygd", "opplastet")
            assert opplastet == forventet, (info, uke)


# Området


@pytest.mark.parametrize(
    ("fylke", "omrade", "grenser"),
    [
        # Fylket sier nord, men området i bodyen er sør: vårgrensen gjelder.
        ("Finnmark", "sor", [0.5] * 6 + [0.2] * 5),
        # Fylket sier sør, men området i bodyen er nord: ingen vårgrense.
        ("Trøndelag", "nord", [0.5] * 11),
    ],
)
def test_omradet_i_bodyen_brukes_og_utledes_ikke_paa_nytt(klient, fylke, omrade, grenser):
    t6 = Serie.model_validate(hjelp_serie.lag_serie(hjelp_serie.T6)).model_dump(mode="json")
    innhold = {
        "info": UTEN_STED | {"fylke": fylke},
        "serie": t6,
        "omrade": omrade,
        "analyseuke": {"ar": 2026, "uke": 14},
    }
    svar = post(klient, innhold)
    assert [punkt["grense"] for punkt in svar["graf"]["punkter"]] == grenser
    assert svar["anlegg"]["fylke"] == fylke


# Analyseuka


def test_alle_uker_fra_forste_til_siste_telling_kan_velges_ogsaa_uke_53_og_hull(klient):
    # 2020 har uke 53. Uke 1, 2021 har ingen rad, men kan velges, som i opplastingssvaret.
    tellinger = serie((2020, 51, 0.1), (2020, 52, 0.1), (2020, 53, 0.1), (2021, 2, 0.1))
    ukene = alle_uker(Uke(2020, 51), Uke(2021, 2))
    assert [(u.ar, u.uke) for u in ukene] == [(2020, 51), (2020, 52), (2020, 53), (2021, 1), (2021, 2)]
    for uke in ukene:
        assert post(klient, foresporsel(tellinger, uke.ar, uke.uke))["analyseuke"] == {"ar": uke.ar, "uke": uke.uke}
    for uke in (pluss(ukene[0], -1), pluss(ukene[-1], 1)):
        assert klient.post(RUTE, json=foresporsel(tellinger, uke.ar, uke.uke)).status_code == 422


def test_en_eneste_telling_gir_en_analyseuke(klient):
    svar = post(klient, foresporsel(serie((2026, 42, 0.3))))
    assert svar["status"]["arsak"] == "for_lite_data"


# Ugyldig body


UGYLDIG = {
    "ukjent område": foresporsel(omrade="ukjent"),
    "uke 54 i serien": foresporsel(serie((2026, 41, 0.1), (2026, 54, 0.1))),
    "uke 53 i et år uten uke 53": foresporsel(serie((2025, 53, 0.1), (2026, 1, 0.1)), 2026, 1),
    "uke 0 i serien": foresporsel(serie((2026, 0, 0.1), (2026, 42, 0.1))),
    "år 0 i serien": foresporsel(serie((0, 1, 0.1), (2026, 42, 0.1))),
    "enormt år i serien": foresporsel(serie((10**30, 1, 0.1), (2026, 42, 0.1))),
    "samme uke to ganger": foresporsel(serie((2026, 41, 0.1), (2026, 42, 0.2), (2026, 42, 0.3))),
    "negativt lusetall": foresporsel(serie((2026, 41, 0.1), (2026, 42, -1))),
    "for stort lusetall": foresporsel(serie((2026, 41, 0.1), (2026, 42, 1e300))),
    "lusetall like over grensen for avrundingen": foresporsel(serie((2026, 42, 1e26))),
    "NaN som tekst": foresporsel(serie((2026, 42, "NaN"))),
    "Infinity som tekst": foresporsel(serie((2026, 42, "Infinity"))),
    "tom serie": foresporsel(serie()),
    "analyseuke 54": foresporsel(uke=54),
    "analyseuke 53 i et år uten uke 53": foresporsel(serie((2025, 52, 0.1), (2026, 1, 0.1)), 2025, 53),
    "analyseuke før serien": foresporsel(uke=39),
    "analyseuke etter serien": foresporsel(uke=43),
    "analyseuke med enormt år": foresporsel(ar=10**30),
    "manglende felt": {k: v for k, v in foresporsel().items() if k != "serie"},
}


@pytest.mark.parametrize("innhold", UGYLDIG.values(), ids=UGYLDIG.keys())
def test_ugyldig_body_gir_422_i_samme_form_som_fastapi(klient, innhold):
    svar = klient.post(RUTE, json=innhold)
    assert svar.status_code == 422, svar.text
    assert list(svar.json()) == ["detail"]
    for feil in svar.json()["detail"]:
        assert {"type", "loc", "msg", "input"} <= set(feil)
        assert feil["loc"][0] == "body"


@pytest.mark.parametrize(("verdi", "inndata"), [("NaN", "nan"), ("Infinity", "inf"), ("-Infinity", "-inf"), ("1e400", "inf")])
def test_ikke_endelige_lusetall_i_json_gir_422_og_ikke_500(klient, verdi, inndata):
    # Pythons JSON-leser godtar NaN og Infinity, selv om de ikke er gyldig JSON, og 1e400, som er
    # gyldig JSON, blir uendelig. FastAPIs egen behandler ville gitt 500, fordi JSON ikke kan ha
    # verdien i `input`.
    tekst = json.dumps(foresporsel(serie((2026, 42, 0.1)))).replace("0.1", verdi)
    svar = klient.post(RUTE, content=tekst, headers={"Content-Type": "application/json"})
    assert svar.status_code == 422
    [feil] = svar.json()["detail"]
    assert (feil["loc"], feil["input"]) == (["body", "serie", "tellinger", 0, "verdi"], inndata)


@pytest.mark.parametrize(
    ("innhold", "sted", "melding"),
    [
        (UGYLDIG["uke 54 i serien"], ["body", "serie", "tellinger", 1], "Uke 54, 2026 finnes ikke i ISO-kalenderen."),
        (UGYLDIG["samme uke to ganger"], ["body", "serie", "tellinger"], "Uke 42, 2026 finnes mer enn én gang i serien."),
        (UGYLDIG["negativt lusetall"], ["body", "serie", "tellinger", 1], "Lusetall kan ikke være negativt: -1."),
        (UGYLDIG["for stort lusetall"], ["body", "serie", "tellinger", 1], "Tallet er for stort."),
        (UGYLDIG["tom serie"], ["body", "serie", "tellinger"], "Serien har ingen tellinger."),
        (UGYLDIG["analyseuke 54"], ["body", "analyseuke"], "Uke 54, 2026 finnes ikke i ISO-kalenderen."),
        (UGYLDIG["analyseuke etter serien"], ["body", "analyseuke"], "Uke 43, 2026 er ikke en valgbar analyseuke."),
    ],
)
def test_feilen_fra_kjernen_sier_hvor_og_hva(klient, innhold, sted, melding):
    [feil] = klient.post(RUTE, json=innhold).json()["detail"]
    assert (feil["type"], feil["loc"], feil["msg"]) == ("value_error", sted, melding)


@pytest.mark.parametrize(
    "innhold",
    [
        # Trenden blir større enn avrundingen tåler.
        foresporsel(serie((2026, 40, 9.99e25), (2026, 41, 0), (2026, 42, 0))),
        # Tabellen og grafen trenger uker før år 1 og etter år 9999.
        foresporsel(serie((1, 1, 0.1)), 1, 1),
        foresporsel(serie((9999, 50, 0.1), (9999, 51, 0.1), (9999, 52, 0.2)), 9999, 52),
    ],
    ids=["for stor trend", "år 1", "år 9999"],
)
def test_serie_kjernen_ikke_kan_regne_paa_gir_422_og_ikke_500(klient, innhold):
    svar = klient.post(RUTE, json=innhold)
    assert svar.status_code == 422, svar.text
    [feil] = svar.json()["detail"]
    assert (feil["loc"], feil["msg"]) == (["body"], "Marin kan ikke regne ut prognosen for denne serien.")


def test_store_lusetall_som_kjernen_kan_avrunde_gir_svar(klient):
    svar = post(klient, foresporsel(serie((2026, 40, 450), (2026, 41, 9.99e25), (2026, 42, 0.31))))
    assert [rad["verdi"] for rad in svar["tabell"]][-3:] == [450, float(Decimal("9.99e25")), 0.31]


# Ingen lagring


def test_ruta_lagrer_ingenting(klient, anleggene, monkeypatch):
    for_kallet = dict(vars(klient.app.state)["_state"])

    def feiler(*args, **kwargs):
        raise AssertionError("ruta skal ikke skrive til disk")

    for navn in ("SpooledTemporaryFile", "TemporaryFile", "NamedTemporaryFile", "mkstemp", "mkdtemp"):
        monkeypatch.setattr(tempfile, navn, feiler)
    apne = builtins.open

    def bare_lesing(fil, modus="r", *args, **kwargs):
        if any(tegn in modus for tegn in "wax+"):
            raise AssertionError(f"ruta skal ikke skrive til {fil}")
        return apne(fil, modus, *args, **kwargs)

    monkeypatch.setattr(builtins, "open", bare_lesing)
    monkeypatch.setattr(io, "open", bare_lesing)
    for anlegg in anleggene:
        post(klient, body(anlegg, omrade="sor"))
    etter = dict(vars(klient.app.state)["_state"])
    assert etter.keys() == for_kallet.keys()
    assert all(etter[navn] is for_kallet[navn] for navn in etter)
