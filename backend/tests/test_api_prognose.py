"""Tester for rutene for anlegget og prognosen, og `bygg_detaljsvar` (Story 2.5, FR7–FR20a).

Radene i I/O-matrisen i spec-2-5 testes gjennom rutene med testdatasettet
tests/data/api_t5_t12.json, som har anleggene fra T5–T12. Til slutt sjekkes formen på svaret
for alle anleggene i de ekte dataene.
"""

import json
from decimal import Decimal
from pathlib import Path

import hjelp_serie
import pytest
from fastapi.testclient import TestClient

import marin.api.detaljsvar as detaljsvarmodul
from marin.api.app import hent_datasett, lag_app
from marin.api.detaljsvar import bygg_detaljsvar
from marin.kilder.datasett import Datasett
from marin.kjerne.modeller import AnleggInfo, Uke
from marin.kjerne.omrade import Omrade, omrade_fra_fylke
from marin.kjerne.status import Arsak, vurder
from marin.kjerne.uker import alle_uker, pluss

FIL = Path(__file__).parent / "data" / "api_t5_t12.json"
T5, T6, T7, T8, T9, T10, T11, T12 = range(5, 13)
T5_MED_UKE_36 = 13
GRONT = 14
T6_I_NORD = 15
UKJENT_NR = 1


@pytest.fixture(scope="module")
def datasett() -> Datasett:
    return Datasett.fra_json(FIL.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def klient(datasett):
    """Appen med testdatasettet. Oppstarten kjøres ikke, så de ekte dataene er ikke lest."""
    app = lag_app(None)
    app.dependency_overrides[hent_datasett] = lambda: datasett
    return TestClient(app)


def hent(klient, nr: int, uke: int, ar: int = 2026) -> dict:
    svar = klient.get(f"/api/anlegg/{nr}/prognose", params={"ar": ar, "uke": uke})
    assert svar.status_code == 200, svar.text
    assert svar.headers["content-type"] == "application/json"
    return svar.json()


def status(svar: dict) -> str:
    """Statusen slik den vises: symbol, mellomrom og tekst (R4)."""
    return f"{svar['status']['symbol']} {svar['status']['tekst']}"


def uker(rader: list[dict]) -> list[tuple[int, int]]:
    return [(rad["uke"]["ar"], rad["uke"]["uke"]) for rad in rader]


def i_2026(*numre: int) -> list[tuple[int, int]]:
    return [(2026, nummer) for nummer in numre]


def verdier(svar: dict) -> list[float | None]:
    return [rad["verdi"] for rad in svar["tabell"]]


def siste(svar: dict) -> list[tuple[int, int]]:
    return uker([rad for rad in svar["tabell"] if rad["siste_telling"]])


def kolonne(svar: dict, felt: str) -> list[float | None]:
    return [punkt[felt] for punkt in svar["graf"]["punkter"]]


def malt(svar: dict) -> dict[int, float]:
    """De målte verdiene i grafen som finnes, per ukenummer."""
    return {p["uke"]["uke"]: p["malt"] for p in svar["graf"]["punkter"] if p["malt"] is not None}


def uten_prognose(svar: dict) -> bool:
    """Sann når svaret verken har estimert uke, uketekst, trend eller kryssing."""
    return (
        svar["estimert_uke"] is None
        and svar["status"]["uke_tekst"] is None
        and svar["graf"]["kryssing"] is None
        and set(kolonne(svar, "trend")) == {None}
    )


# Testdatasettet


def test_testdatasettet_har_formatet_til_datasett_json(datasett):
    assert datasett.til_json() == FIL.read_text(encoding="utf-8")


def test_testdatasettet_har_de_samme_tellingene_som_fasiten(datasett):
    fasit = {
        T5: hjelp_serie.T5,
        T6: hjelp_serie.T6,
        T7: hjelp_serie.T5,
        T8: hjelp_serie.T8,
        T9: hjelp_serie.T9,
        T10: hjelp_serie.T10,
        T11: hjelp_serie.T11,
        T12: hjelp_serie.T12,
        T5_MED_UKE_36: hjelp_serie.T5_MED_UKE_36,
        GRONT: hjelp_serie.FALLENDE,
        T6_I_NORD: hjelp_serie.T6,
    }
    serier = {info.lokalitetsnr: serie for info, serie in datasett.anlegg}
    assert serier == {nr: hjelp_serie.lag_serie(par) for nr, par in fasit.items()}
    # T10 har T8-tellingene, og ellers bare rader uten verdi.
    telt = [telling for telling in serier[T10].tellinger if telling.verdi is not None]
    assert telt == list(serier[T8].tellinger)


def test_alle_anleggene_er_i_sor_unntatt_t7_og_t6_i_nord(datasett):
    omrader = {info.lokalitetsnr: omrade_fra_fylke(info.fylke) for info, _ in datasett.anlegg}
    assert omrader.pop(T7) is Omrade.UKJENT
    assert omrader.pop(T6_I_NORD) is Omrade.NORD
    assert set(omrader.values()) == {Omrade.SOR}


# Anlegget


def test_anlegget_har_94_analyseuker_med_nyeste_forst(klient):
    svar = klient.get(f"/api/anlegg/{T5}")
    assert svar.status_code == 200
    data = svar.json()
    assert list(data) == ["anlegg", "analyseuker", "standard_analyseuke"]
    assert data["anlegg"] == {"lokalitetsnr": 5, "navn": "T5", "kommune": "Hitra", "fylke": "Trøndelag"}
    ukene = [(u["ar"], u["uke"]) for u in data["analyseuker"]]
    assert ukene == [(2026, u) for u in range(42, 0, -1)] + [(2025, u) for u in range(52, 0, -1)]
    assert len(ukene) == 94
    assert not {(2026, 43), (2024, 52), (2025, 53)} & set(ukene)
    assert data["standard_analyseuke"] == {"ar": 2026, "uke": 42}


def test_anlegget_uten_sted_har_null(klient):
    anlegg = {"lokalitetsnr": 7, "navn": "T7 (uten fylke)", "kommune": None, "fylke": None}
    assert klient.get(f"/api/anlegg/{T7}").json()["anlegg"] == anlegg
    assert hent(klient, T7, 34)["anlegg"] == anlegg


@pytest.mark.parametrize(
    "sti",
    [
        f"/api/anlegg/{UKJENT_NR}",
        f"/api/anlegg/{'9' * 30}",
        "/api/anlegg/-5",
        f"/api/anlegg/{UKJENT_NR}/prognose?ar=2026&uke=42",
        # 404 går foran en ugyldig uke
        f"/api/anlegg/{UKJENT_NR}/prognose?ar=2026&uke=99",
        f"/api/anlegg/{UKJENT_NR}/prognose?ar=2025&uke=53",
        f"/api/anlegg/{UKJENT_NR}/prognose?ar=2026&uke=abc",
        f"/api/anlegg/{UKJENT_NR}/prognose",
    ],
)
def test_ukjent_nummer_gir_404(klient, sti):
    svar = klient.get(sti)
    assert (svar.status_code, svar.json()) == (404, {"detail": "Fant ikke anlegget."})


# Ugyldig uke


@pytest.mark.parametrize(
    ("ar", "uke"),
    [(2026, 43), (2024, 52), (2025, 53), (2026, 0), (2026, 99), (2026, -1), (0, 0), (10**30, 42), (2026, 10**30)],
)
def test_uke_utenfor_lista_gir_422_i_samme_form_som_fastapi(klient, ar, uke):
    sti = f"/api/anlegg/{T5}/prognose"
    svar = klient.get(sti, params={"ar": ar, "uke": uke})
    assert svar.status_code == 422
    assert list(svar.json()) == ["detail"]
    [feil] = svar.json()["detail"]
    # Samme felt som FastAPIs egen feil, og det skjemaet lover for 422.
    [fra_fastapi] = klient.get(sti, params={"ar": 2026, "uke": "uke42"}).json()["detail"]
    assert set(feil) == set(fra_fastapi) == {"type", "loc", "msg", "input"}
    assert feil["loc"] == fra_fastapi["loc"] == ["query", "uke"]
    assert feil["msg"] == f"Uke {uke}, {ar} er ikke en valgbar analyseuke."
    skjema = klient.app.openapi()["components"]["schemas"]["ValidationError"]
    assert set(skjema["required"]) <= set(feil) <= set(skjema["properties"])


@pytest.mark.parametrize(("ar", "uke"), [(2025, 1), (2025, 52), (2026, 1), (2026, 42)])
def test_forste_og_siste_uke_i_lista_gir_200(klient, ar, uke):
    assert hent(klient, T5, uke, ar)["analyseuke"] == {"ar": ar, "uke": uke}


# Matrisen: fasittellingene


def test_t5_folg_med(klient):
    svar = hent(klient, T5, 34)
    assert status(svar) == "! Følg med: grensen kan nås om 4 uker"
    assert svar["status"]["uke_tekst"] == "(uke 38)"
    assert svar["estimert_uke"] == {"uke": {"ar": 2026, "uke": 38}, "uker_til": 4}
    assert uker(svar["tabell"]) == i_2026(30, 31, 32, 33, 34)
    assert verdier(svar) == [0.06, 0.12, 0.18, 0.24, 0.3]
    assert siste(svar) == i_2026(34)
    assert uker(svar["graf"]["punkter"]) == i_2026(*range(30, 41))
    assert malt(svar) == {30: 0.06, 31: 0.12, 32: 0.18, 33: 0.24, 34: 0.3}
    assert kolonne(svar, "trend") == [0.06, 0.12, 0.18, 0.24, 0.3, 0.36, 0.42, 0.48, 0.54, 0.6, 0.66]
    assert kolonne(svar, "grense") == [0.5] * 11
    assert svar["graf"]["kryssing"] == {"uke": {"ar": 2026, "uke": 38}, "tekst": "! Følg med uke 38"}


def test_t6_vargrensen(klient):
    svar = hent(klient, T6, 14)
    assert status(svar) == "✕ Varsel: grensen nås om 2 uker"
    assert svar["estimert_uke"] == {"uke": {"ar": 2026, "uke": 16}, "uker_til": 2}
    assert uker(svar["graf"]["punkter"]) == i_2026(*range(10, 21))
    assert kolonne(svar, "grense") == [0.5] * 6 + [0.2] * 5
    assert svar["graf"]["kryssing"] == {"uke": {"ar": 2026, "uke": 16}, "tekst": "✕ Varsel uke 16"}


def test_t6_i_nord_har_ikke_vargrensen_i_uke_16_til_20(klient):
    svar = hent(klient, T6_I_NORD, 14)
    assert status(svar) == "✓ Ingen kryssing ventet innen 6 uker"
    assert kolonne(svar, "grense") == [0.5] * 11
    assert svar["graf"]["kryssing"] is None


def test_t7_ukjent_omrade(klient):
    svar = hent(klient, T7, 34)
    assert status(svar) == "? Ukjent område: grensen kan ikke bestemmes"
    assert uker(svar["tabell"]) == i_2026(30, 31, 32, 33, 34)
    assert malt(svar) == {30: 0.06, 31: 0.12, 32: 0.18, 33: 0.24, 34: 0.3}
    assert kolonne(svar, "grense") == [None] * 11
    assert uten_prognose(svar)


def test_t8_hull_i_serien(klient):
    svar = hent(klient, T8, 40)
    assert uker(svar["tabell"]) == i_2026(36, 37, 38, 39, 40)
    assert verdier(svar) == [0.2, None, 0.28, None, 0.36]
    assert siste(svar) == i_2026(40)
    assert kolonne(svar, "malt")[:5] == [0.2, None, 0.28, None, 0.36]
    assert svar["estimert_uke"] == {"uke": {"ar": 2026, "uke": 44}, "uker_til": 4}


def test_t9_for_lite_data(klient):
    svar = hent(klient, T9, 40)
    assert status(svar) == "– For lite data"
    assert uker(svar["tabell"]) == i_2026(36, 37, 38, 39, 40)
    assert verdier(svar) == [None, None, 0.2, None, 0.3]
    assert kolonne(svar, "grense") == [0.5] * 11
    assert uten_prognose(svar)


def test_t10_telling_i_uka_for(klient):
    svar = hent(klient, T10, 41)
    assert status(svar) == "✕ Varsel: grensen nås om 3 uker"
    assert svar["estimert_uke"] == {"uke": {"ar": 2026, "uke": 44}, "uker_til": 3}
    assert uker(svar["tabell"]) == i_2026(36, 37, 38, 39, 40)
    assert siste(svar) == i_2026(40)
    assert uker(svar["graf"]["punkter"]) == i_2026(*range(36, 48))
    assert svar["graf"]["kryssing"] == {"uke": {"ar": 2026, "uke": 44}, "tekst": "✕ Varsel uke 44"}


def test_t10_ingen_ny_telling(klient):
    svar = hent(klient, T10, 42)
    assert status(svar) == "– Ingen ny telling siden uke 40"
    assert uker(svar["tabell"]) == i_2026(37, 38, 39, 40, 41)
    assert verdier(svar) == [None, 0.28, None, 0.36, None]
    assert siste(svar) == i_2026(40)
    assert uker(svar["graf"]["punkter"]) == i_2026(*range(37, 49))
    assert malt(svar) == {38: 0.28, 40: 0.36}
    assert kolonne(svar, "grense") == [0.5] * 12
    assert uten_prognose(svar)


def test_t11_brudd_na(klient):
    svar = hent(klient, T11, 30)
    assert status(svar) == "✕ Brudd nå"
    assert malt(svar) == {29: 0.3, 30: 0.6}
    assert kolonne(svar, "grense") == [0.5] * 11
    assert uten_prognose(svar)


def test_t12_arsskiftet(klient):
    svar = hent(klient, T12, 2)
    assert status(svar) == "✕ Varsel: grensen nås om 1 uke"
    assert uker(svar["tabell"]) == [(2025, 50), (2025, 51), (2025, 52), (2026, 1), (2026, 2)]
    assert uker(svar["graf"]["punkter"]) == [(2025, 50), (2025, 51), (2025, 52), *i_2026(*range(1, 9))]
    assert svar["estimert_uke"] == {"uke": {"ar": 2026, "uke": 3}, "uker_til": 1}
    assert svar["graf"]["kryssing"] == {"uke": {"ar": 2026, "uke": 3}, "tekst": "✕ Varsel uke 3"}


def test_t12_estimert_uke_i_neste_ar_har_ar_i_tekstene(klient):
    svar = hent(klient, T12, 52, ar=2025)
    assert status(svar) == "✕ Varsel: grensen nås om 3 uker"
    assert svar["status"]["uke_tekst"] == "(uke 3, 2026)"
    assert svar["graf"]["kryssing"] == {"uke": {"ar": 2026, "uke": 3}, "tekst": "✕ Varsel uke 3, 2026"}


# Resten av matrisen


def test_verdier_etter_analyseuka_er_aldri_med_fr8(klient):
    uten, med = hent(klient, T5, 34), hent(klient, T5_MED_UKE_36, 34)
    assert uten.pop("anlegg") != med.pop("anlegg")
    assert med == uten
    svar = hent(klient, T5_MED_UKE_36, 36)
    assert status(svar) == "✕ Brudd nå"
    assert verdier(svar) == [0.18, 0.24, 0.3, None, 0.9]
    assert malt(svar) == {32: 0.18, 33: 0.24, 34: 0.3, 36: 0.9}
    assert uten_prognose(svar)


def test_gammel_telling(klient):
    svar = hent(klient, T5, 42)
    assert status(svar) == "– Ingen ny telling siden uke 34"
    assert uker(svar["tabell"]) == i_2026(37, 38, 39, 40, 41)
    assert verdier(svar) == [None] * 5
    assert siste(svar) == []
    assert uker(svar["graf"]["punkter"]) == i_2026(*range(37, 49))
    assert malt(svar) == {}
    assert uten_prognose(svar)


def test_gammel_telling_ved_ukjent_omrade(klient):
    svar = hent(klient, T7, 42)
    assert status(svar) == "? Ukjent område: grensen kan ikke bestemmes"
    assert uker(svar["tabell"]) == i_2026(38, 39, 40, 41, 42)
    assert verdier(svar) == [None] * 5
    assert siste(svar) == []
    assert uker(svar["graf"]["punkter"]) == i_2026(*range(38, 49))


def test_ingen_telling(klient):
    svar = hent(klient, T5, 29)
    assert status(svar) == "– For lite data"
    assert uker(svar["tabell"]) == i_2026(25, 26, 27, 28, 29)
    assert verdier(svar) == [None] * 5
    assert siste(svar) == []
    assert malt(svar) == {}
    assert uten_prognose(svar)


def test_kort_serie(klient):
    svar = hent(klient, T5, 1, ar=2025)
    assert uker(svar["tabell"]) == [(2024, 49), (2024, 50), (2024, 51), (2024, 52), (2025, 1)]
    assert verdier(svar) == [None] * 5


def test_fallende_trend_gir_0_og_ingen_estimert_uke(klient):
    svar = hent(klient, GRONT, 40)
    assert status(svar) == "✓ Ingen kryssing ventet innen 6 uker"
    assert kolonne(svar, "trend") == [0.4, 0.3, 0.2, 0.1, 0, 0, 0, 0, 0, 0, 0]
    assert verdier(svar) == [0.4, 0.3, 0.2, 0.1, 0]
    assert siste(svar) == i_2026(40)
    assert (svar["estimert_uke"], svar["status"]["uke_tekst"], svar["graf"]["kryssing"]) == (None, None, None)


# Formen på svaret


def test_svaret_har_feltene_i_kontrakten_og_tomme_forklarende_tekster(klient):
    svar = hent(klient, T5, 34)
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
    assert svar["kilde"] == "innebygd"
    assert svar["anlegg"] == {"lokalitetsnr": 5, "navn": "T5", "kommune": "Hitra", "fylke": "Trøndelag"}
    assert svar["analyseuke"] == {"ar": 2026, "uke": 34}
    assert (svar["status"]["farge"], svar["status"]["arsak"]) == ("gul", "folg_med")
    assert (svar["status"]["forklaring"], svar["tekstoppsummering"], svar["usikkerhetstekst"]) == ("", "", "")


def test_lusetall_er_json_tall(klient):
    tekst = klient.get(f"/api/anlegg/{T8}/prognose?ar=2026&uke=40").text
    data = json.loads(tekst, parse_float=Decimal)
    tallene = [v for v in verdier(data) if v is not None]
    for felt in ("malt", "trend", "grense"):
        tallene += [v for v in kolonne(data, felt) if v is not None]
    assert len(tallene) == 3 + 3 + 11 + 11
    assert all(isinstance(tall, Decimal) and tall == tall.quantize(Decimal("0.01")) for tall in tallene)


@pytest.mark.parametrize("nr", range(5, 16))
@pytest.mark.parametrize(("ar", "uke"), [(2025, 52), (2026, 2), (2026, 14), (2026, 30), (2026, 34), (2026, 40)])
def test_statusen_er_uendret_fra_kjernen(klient, datasett, nr, ar, uke):
    [(info, serie)] = [par for par in datasett.anlegg if par[0].lokalitetsnr == nr]
    vurdering = vurder(serie, omrade_fra_fylke(info.fylke), Uke(ar, uke))
    assert hent(klient, nr, uke, ar)["status"] == {
        "farge": vurdering.farge.value,
        "arsak": vurdering.arsak.value,
        "symbol": vurdering.symbol,
        "tekst": vurdering.tekst,
        "uke_tekst": vurdering.uke_tekst,
        "forklaring": "",
    }


# bygg_detaljsvar (AD-13)


def test_bygg_detaljsvar_kaller_vurder_en_gang_med_hele_serien(monkeypatch):
    kall = []

    def registrer(*argumenter):
        kall.append(argumenter)
        return vurder(*argumenter)

    monkeypatch.setattr(detaljsvarmodul, "vurder", registrer)
    serie = hjelp_serie.lag_serie(hjelp_serie.T5_MED_UKE_36)
    bygg_detaljsvar(AnleggInfo(5), serie, Omrade.SOR, Uke(2026, 34), "innebygd")
    assert kall == [(serie, Omrade.SOR, Uke(2026, 34))]


@pytest.mark.parametrize(
    ("omrade", "arsak", "grenser", "etikett"),
    [
        ("sor", Arsak.VARSEL, ["0.5"] * 6 + ["0.2"] * 5, "✕ Varsel uke 16"),
        ("nord", Arsak.INGEN_KRYSSING, ["0.5"] * 11, None),
    ],
)
def test_bygg_detaljsvar_bruker_omradet_og_kilden_den_far(omrade, arsak, grenser, etikett):
    # Opplastede data har ikke alltid navn og sted, og området kommer fra forespørselen.
    serie = hjelp_serie.lag_serie(hjelp_serie.T6)
    svar = bygg_detaljsvar(AnleggInfo(fylke="Finnmark"), serie, omrade, Uke(2026, 14), "opplastet")
    assert svar.kilde == "opplastet"
    assert svar.status.arsak is arsak
    assert [punkt.grense for punkt in svar.graf.punkter] == [Decimal(grense) for grense in grenser]
    kryssing = svar.graf.kryssing
    assert (None if kryssing is None else (kryssing.uke.ar, kryssing.uke.uke, kryssing.tekst)) == (
        None if etikett is None else (2026, 16, etikett)
    )
    assert (svar.anlegg.lokalitetsnr, svar.anlegg.navn, svar.anlegg.kommune) == (None, None, None)


# De ekte dataene


@pytest.fixture(scope="module")
def ekte_klient():
    """Appen slik den starter, med datasett.json."""
    with TestClient(lag_app(None)) as klient:
        yield klient


@pytest.fixture(scope="module")
def ekte(ekte_klient) -> Datasett:
    return ekte_klient.app.state.datasett


def test_numrene_i_de_ekte_dataene_er_unike(ekte):
    numre = [info.lokalitetsnr for info, _ in ekte.anlegg]
    assert len(set(numre)) == len(numre) == 1092


@pytest.mark.parametrize("a", [Uke(2026, 42), Uke(2025, 1), Uke(2026, 1)], ids=lambda a: f"{a.ar}-{a.uke}")
def test_alle_anleggene_har_5_rader_og_en_graf_uten_hull_og_uten_senere_verdier(ekte, a):
    # Direkte med `bygg_detaljsvar`, som er raskere enn 1 092 kall til ruten per uke.
    for info, serie in ekte.anlegg:
        bygd = bygg_detaljsvar(info, serie, omrade_fra_fylke(info.fylke), a, "innebygd")
        svar = json.loads(bygd.model_dump_json())
        rader = [Uke(*par) for par in uker(svar["tabell"])]
        assert rader == alle_uker(rader[0], pluss(rader[0], 4)), info
        telt = {t.uke: float(t.verdi) for t in serie.tellinger if t.verdi is not None and t.uke <= a}
        t = max(telt, default=None)
        if t in (a, pluss(a, -1)):
            siste_uke = t
        elif t is not None and omrade_fra_fylke(info.fylke) is not Omrade.UKJENT:
            siste_uke = pluss(a, -1)  # ingen ny telling
        else:
            siste_uke = a
        assert rader[-1] == siste_uke, info
        punkter = [Uke(*par) for par in uker(svar["graf"]["punkter"])]
        assert punkter == alle_uker(rader[0], pluss(a, 6)), info
        assert verdier(svar) == [telt.get(uke) for uke in rader], info
        assert kolonne(svar, "malt") == [telt.get(uke) for uke in punkter], info
        assert siste(svar) == ([(t.ar, t.uke)] if t in rader else []), info
        assert len({verdi is None for verdi in kolonne(svar, "trend")}) == 1, info
        estimert, kryssing = svar["estimert_uke"], svar["graf"]["kryssing"]
        assert (kryssing and kryssing["uke"]) == (estimert and estimert["uke"]), info


@pytest.mark.parametrize("nr", [10560, 3877])
@pytest.mark.parametrize("a", [Uke(2026, 42), Uke(2025, 1), Uke(2026, 1)], ids=lambda a: f"{a.ar}-{a.uke}")
def test_ruten_gir_det_samme_som_bygg_detaljsvar_i_de_ekte_dataene(ekte, ekte_klient, nr, a):
    [(info, serie)] = [par for par in ekte.anlegg if par[0].lokalitetsnr == nr]
    bygd = bygg_detaljsvar(info, serie, omrade_fra_fylke(info.fylke), a, "innebygd")
    assert hent(ekte_klient, nr, a.uke, a.ar) == json.loads(bygd.model_dump_json())


def test_kommunen_har_vanlig_skrivemate_i_de_ekte_dataene(ekte_klient):
    anlegg = {"lokalitetsnr": 10560, "navn": "Kårvik", "kommune": "Tromsø", "fylke": "Troms"}
    assert ekte_klient.get("/api/anlegg/10560").json()["anlegg"] == anlegg
    assert hent(ekte_klient, 10560, 42)["anlegg"] == anlegg
