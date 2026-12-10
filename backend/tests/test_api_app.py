"""Tester for FastAPI-appen i marin.api.app og den committede openapi.json (AD-3, AD-9, AD-10).

Appen startes én gang for hele modulen med TestClient, som kjører oppstarten. Testen av
openapi.json feiler når en modell eller rute er endret uten at
`uv run python -m marin.api.openapi` er kjørt på nytt.
"""

import io
import json

import pytest
from fastapi import Request
from fastapi.testclient import TestClient

import marin.api.app as appmodul
from marin.api.app import app, hent_datasett
from marin.api.openapi import kjor, openapifil
from marin.kilder.datasett import last
from marin.kilder.opplasting import UKJENT_FORMAT

TILLATT = "http://localhost:3000"
SOK = "/api/anlegg?q=hitra"
ANLEGG = "/api/anlegg/10560"
PROGNOSE = "/api/anlegg/10560/prognose?ar=2026&uke=42"
OPPLASTING = "/api/opplasting?filnavn=lus.xlsx"
PROGNOSE_OPPLASTET = "/api/prognose"
BODY = {
    "info": {"lokalitetsnr": None, "navn": None, "kommune": None, "fylke": None},
    "serie": {"tellinger": [{"uke": {"ar": 2026, "uke": 42}, "verdi": 0.28}]},
    "omrade": "sor",
    "analyseuke": {"ar": 2026, "uke": 42},
}


@pytest.fixture(scope="module")
def oppstart():
    """Starter appen én gang og teller hvor mange ganger datasett.json leses."""
    lesinger = []

    def tellende_last():
        lesinger.append(last())
        return lesinger[-1]

    with pytest.MonkeyPatch.context() as mp:
        mp.setattr(appmodul, "last", tellende_last)
        with TestClient(app) as klient:
            yield klient, lesinger


@pytest.fixture
def klient(oppstart):
    return oppstart[0]


# Rutene


@pytest.mark.parametrize(
    "sti",
    [
        "/api/anlegg/abc",
        "/api/anlegg/10560.5",
        "/api/anlegg/abc/prognose?ar=2026&uke=42",
        "/api/anlegg/10560/prognose?uke=42",
        "/api/anlegg/10560/prognose?ar=2026",
        "/api/anlegg/10560/prognose?ar=2026&uke=uke42",
    ],
)
def test_ugyldig_parameter_gir_422(klient, sti):
    assert klient.get(sti).status_code == 422


# Rutene for opplasting (Epic 3, AD-13)


RA_FIL = {"content": b"PK\x03\x04", "headers": {"Content-Type": "application/octet-stream"}}


def test_opplasting_svarer_200_med_opplastingssvar(klient):
    svar = klient.post(OPPLASTING, **RA_FIL)
    assert svar.status_code == 200
    assert svar.json() == {
        "filnavn": "lus.xlsx",
        "anlegg": [],
        "feil": [{"rad": None, "melding": UKJENT_FORMAT}],
        "antall_feil": 1,
    }


@pytest.mark.parametrize("sti", ["/api/opplasting", "/api/opplasting?filnavn="])
def test_opplasting_uten_filnavn_gir_422(klient, sti):
    svar = klient.post(sti, **RA_FIL)
    assert svar.status_code == 422
    assert [feil["loc"] for feil in svar.json()["detail"]] == [["query", "filnavn"]]


def test_prognose_for_opplastede_data_svarer_200_med_detaljsvar(klient):
    # Svaret og de ugyldige bodyene testes i test_api_prognose_opplastet.py.
    svar = klient.post(PROGNOSE_OPPLASTET, json=BODY)
    assert svar.status_code == 200
    assert (svar.json()["kilde"], svar.json()["analyseuke"]) == ("opplastet", {"ar": 2026, "uke": 42})


@pytest.mark.parametrize("omrade", ["ukjent", "Sor"])
def test_prognose_med_ukjent_omrade_gir_422(klient, omrade):
    svar = klient.post(PROGNOSE_OPPLASTET, json=BODY | {"omrade": omrade})
    assert svar.status_code == 422
    assert [feil["loc"] for feil in svar.json()["detail"]] == [["body", "omrade"]]


# CORS (AD-9)


def forhandsforesporsel(klient, opphav, sti=PROGNOSE, metode="GET"):
    hoder = {"Origin": opphav, "Access-Control-Request-Method": metode}
    if metode == "POST":
        hoder["Access-Control-Request-Headers"] = "content-type"
    return klient.options(sti, headers=hoder)


def test_cors_tillater_localhost_3000(klient):
    for sti in (SOK, ANLEGG, PROGNOSE):
        assert klient.get(sti, headers={"Origin": TILLATT}).headers["access-control-allow-origin"] == TILLATT
    svar = forhandsforesporsel(klient, TILLATT)
    assert svar.status_code == 200
    assert svar.headers["access-control-allow-origin"] == TILLATT


@pytest.mark.parametrize("sti", [OPPLASTING, PROGNOSE_OPPLASTET])
def test_cors_tillater_post_med_content_type_fra_localhost_3000(klient, sti):
    svar = forhandsforesporsel(klient, TILLATT, sti, "POST")
    assert svar.status_code == 200
    assert svar.headers["access-control-allow-origin"] == TILLATT
    assert "POST" in svar.headers["access-control-allow-methods"]
    assert "content-type" in svar.headers["access-control-allow-headers"].lower()
    innhold = {"content": RA_FIL["content"]} if sti == OPPLASTING else {"json": BODY}
    post = klient.post(sti, **innhold, headers={"Origin": TILLATT})
    assert post.headers["access-control-allow-origin"] == TILLATT


@pytest.mark.parametrize(
    "opphav", ["http://127.0.0.1:3000", "http://localhost:3001", "https://localhost:3000", "http://localhost"]
)
def test_cors_tillater_ikke_andre_opphav(klient, opphav):
    assert "access-control-allow-origin" not in klient.get(ANLEGG, headers={"Origin": opphav}).headers
    assert "access-control-allow-origin" not in forhandsforesporsel(klient, opphav).headers
    assert "access-control-allow-origin" not in forhandsforesporsel(klient, opphav, OPPLASTING, "POST").headers
    post = klient.post(PROGNOSE_OPPLASTET, json=BODY, headers={"Origin": opphav})
    assert "access-control-allow-origin" not in post.headers


# Skjemaet (AD-3)


def test_openapi_json_er_lik_skjemaet_appen_lager(tmp_path):
    utfil = tmp_path / "openapi.json"
    assert kjor(utfil, ut=io.StringIO()) == 0
    # Kommandoen skriver LF. CRLF gjøres om til LF i den committede fila, så testen tåler
    # core.autocrlf på Windows.
    committet = openapifil().read_bytes().replace(b"\r\n", b"\n")
    assert utfil.read_bytes() == committet, "openapi.json er utdatert: kjør uv run python -m marin.api.openapi i backend/"


def test_kommandoen_skriver_samme_utf8_med_lf_og_innrykk_2_hver_gang(tmp_path):
    forste, andre = tmp_path / "forste.json", tmp_path / "andre.json"
    kjor(forste, ut=io.StringIO())
    kjor(andre, ut=io.StringIO())
    data = forste.read_bytes()
    assert data == andre.read_bytes()
    assert b"\r" not in data
    tekst = data.decode("utf-8")
    assert tekst == json.dumps(json.loads(tekst), ensure_ascii=False, indent=2) + "\n"
    assert "\\u00" not in tekst, "æ, ø og å skal stå som tegn"


def test_openapi_json_ligger_i_backend():
    assert openapifil().name == "openapi.json"
    assert (openapifil().parent / "pyproject.toml").is_file()


def test_skjemaet_har_de_fem_rutene():
    assert {sti: set(metoder) for sti, metoder in app.openapi()["paths"].items()} == {
        "/api/anlegg": {"get"},
        "/api/anlegg/{lokalitetsnr}": {"get"},
        "/api/anlegg/{lokalitetsnr}/prognose": {"get"},
        "/api/opplasting": {"post"},
        "/api/prognose": {"post"},
    }


def test_skjemaet_har_get_rutene_med_parametere_og_svarmodell():
    stier = app.openapi()["paths"]

    def parametere(sti):
        return {p["name"]: (p["in"], p["required"], p["schema"]["type"]) for p in stier[sti]["get"]["parameters"]}

    def svarmodell(sti):
        return stier[sti]["get"]["responses"]["200"]["content"]["application/json"]["schema"]

    assert parametere("/api/anlegg") == {"q": ("query", True, "string")}
    assert parametere("/api/anlegg/{lokalitetsnr}") == {"lokalitetsnr": ("path", True, "integer")}
    assert parametere("/api/anlegg/{lokalitetsnr}/prognose") == {
        "lokalitetsnr": ("path", True, "integer"),
        "ar": ("query", True, "integer"),
        "uke": ("query", True, "integer"),
    }
    sok = svarmodell("/api/anlegg")
    assert (sok["type"], sok["items"]) == ("array", {"$ref": "#/components/schemas/AnleggInfo"})
    assert svarmodell("/api/anlegg/{lokalitetsnr}") == {"$ref": "#/components/schemas/Anleggsvar"}
    assert svarmodell("/api/anlegg/{lokalitetsnr}/prognose") == {"$ref": "#/components/schemas/Detaljsvar"}


@pytest.mark.parametrize("sti", ["/api/anlegg/{lokalitetsnr}", "/api/anlegg/{lokalitetsnr}/prognose"])
def test_skjemaet_har_404_for_et_ukjent_anlegg(sti):
    skjema = app.openapi()
    svar = skjema["paths"][sti]["get"]["responses"]
    assert set(svar) == {"200", "404", "422"}
    assert svar["404"] == {
        "description": "Fant ikke anlegget.",
        "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Feilsvar"}}},
    }
    # 422 har fortsatt bare FastAPIs egen form.
    assert svar["422"]["content"]["application/json"]["schema"] == {"$ref": "#/components/schemas/HTTPValidationError"}
    feilsvar = skjema["components"]["schemas"]["Feilsvar"]
    assert (feilsvar["properties"]["detail"]["type"], feilsvar["required"]) == ("string", ["detail"])


def test_skjemaet_har_opplastingen_med_raa_fil_og_svarmodell():
    rute = app.openapi()["paths"]["/api/opplasting"]["post"]
    assert [(p["name"], p["in"], p["required"], p["schema"]["type"]) for p in rute["parameters"]] == [
        ("filnavn", "query", True, "string")
    ]
    assert rute["requestBody"] == {
        "required": True,
        "content": {"application/octet-stream": {"schema": {"type": "string", "format": "binary"}}},
    }
    assert rute["responses"]["200"]["content"]["application/json"]["schema"] == {
        "$ref": "#/components/schemas/Opplastingssvar"
    }
    # 501 er midlertidig og står ikke i skjemaet.
    assert set(rute["responses"]) == {"200", "422"}


def test_skjemaet_har_prognosen_for_opplastede_data_med_body_og_svarmodell():
    rute = app.openapi()["paths"]["/api/prognose"]["post"]
    assert "parameters" not in rute
    assert rute["requestBody"]["required"] is True
    assert rute["requestBody"]["content"] == {
        "application/json": {"schema": {"$ref": "#/components/schemas/Prognoseforesporsel"}}
    }
    svarmodell = rute["responses"]["200"]["content"]["application/json"]["schema"]
    assert svarmodell == {"$ref": "#/components/schemas/Detaljsvar"}
    assert set(rute["responses"]) == {"200", "422"}


def test_soket_har_ikke_404_i_skjemaet():
    assert set(app.openapi()["paths"]["/api/anlegg"]["get"]["responses"]) == {"200", "422"}


def test_lusetall_er_number_i_skjemaet_til_appen():
    skjemaer = app.openapi()["components"]["schemas"]
    for modell, felt in [
        ("Tabellrad", "verdi"),
        ("Grafpunkt", "malt"),
        ("Grafpunkt", "trend"),
        ("Grafpunkt", "grense"),
        ("Telling", "verdi"),
    ]:
        assert skjemaer[modell]["properties"][felt]["anyOf"] == [{"type": "number"}, {"type": "null"}]


def test_hver_modell_har_ett_skjema_ogsaa_i_body():
    # Uten ett skjema for lusetall ville FastAPI laget Telling-Input og Telling-Output, og
    # verdi ville blitt number | string i frontend-typene.
    skjemaer = app.openapi()["components"]["schemas"]
    assert not [navn for navn in skjemaer if navn.endswith(("-Input", "-Output"))]


def test_alle_feltene_er_paakrevd_ogsaa_de_som_kan_vaere_null():
    # Et felt med standardverdi (= None) ville blitt valgfritt i frontend-typene.
    skjemaer = app.openapi()["components"]["schemas"]
    utenom = {"HTTPValidationError", "ValidationError", "Farge", "Arsak"}
    for navn, skjema in skjemaer.items():
        if navn not in utenom:
            assert set(skjema["required"]) == set(skjema["properties"]), navn


def test_docs_og_skjemaet_vises_av_appen(klient):
    assert klient.get("/docs").status_code == 200
    assert klient.get("/openapi.json").json() == app.openapi()


# Oppstart (AD-10)


def test_datasettet_leses_en_gang_ved_oppstart(oppstart):
    klient, lesinger = oppstart
    for _ in range(3):
        for sti in (SOK, ANLEGG, PROGNOSE):
            klient.get(sti)
    assert len(lesinger) == 1
    assert len(lesinger[0].anlegg) == 1092
    assert app.state.datasett is lesinger[0]


def test_rutene_far_datasettet_fra_avhengigheten(oppstart):
    klient, lesinger = oppstart
    gitt = []

    def registrer(request: Request):
        gitt.append(hent_datasett(request))
        return gitt[-1]

    app.dependency_overrides[hent_datasett] = registrer
    try:
        for sti in (SOK, ANLEGG, PROGNOSE):
            klient.get(sti)
    finally:
        app.dependency_overrides.pop(hent_datasett)
    assert len(gitt) == 3
    assert all(datasett is lesinger[0] for datasett in gitt)
