"""Tester for rutene for anlegget og prognosen, og `bygg_detaljsvar` (Story 2.5 og 2.6, FR7–FR20a).

Radene i I/O-matrisene i spec-2-5 og spec-2-6 testes gjennom rutene med testdatasettet
tests/data/api_t5_t12.json, som har anleggene fra T5–T12. Tekstene som ikke kan lages av de
anleggene, testes i test_tekster.py. Til slutt sjekkes formen på svaret og tekstene for alle
anleggene i de ekte dataene.
"""

import json
import re
from decimal import Decimal
from pathlib import Path

import hjelp_serie
import pytest
from fastapi.testclient import TestClient

import marin.api.detaljsvar as detaljsvarmodul
from marin.api.app import hent_backtest, hent_datasett, lag_app
from marin.api.detaljsvar import bygg_detaljsvar
from marin.kilder.datasett import Datasett
from marin.kjerne.modeller import AnleggInfo, Uke
from marin.kjerne.omrade import Omrade, omrade_fra_fylke
from marin.kjerne.status import Arsak, vurder
from marin.kjerne.tekster import forklaring, usikkerhetstekst
from marin.kjerne.treffsikkerhet import Backtestresultat
from marin.kjerne.uker import alle_uker, pluss

FIL = Path(__file__).parent / "data" / "api_t5_t12.json"
T5, T6, T7, T8, T9, T10, T11, T12 = range(5, 13)
T5_MED_UKE_36 = 13
GRONT = 14
T6_I_NORD = 15
UKJENT_NR = 1

BACKTEST = Backtestresultat(
    antall_kryssinger=778,
    antall_treff=127,
    antall_varsler=5161,
    antall_varsler_med_brudd=687,
    utelatt_kryssinger=44,
    utelatt_varsler=281,
)
"""Antallene i den committede backtest.json (A5)."""

GRUNNTEKST = "Prognosen er en enkel trendberegning, ikke en garanti."
USIKKERHET = (
    f"{GRUNNTEKST} Rød status betyr at du bør følge ekstra med, ikke at grensen helt sikkert brytes. "
    "I en test på data fra 2025–2026 varslet Marin rødt 2–4 uker før 16 % av bruddene. "
    "Av alle røde varsler ble 13 % fulgt av brudd innen 4 uker."
)


@pytest.fixture(scope="module")
def datasett() -> Datasett:
    return Datasett.fra_json(FIL.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def klient(datasett):
    """Appen med testdatasettet. Oppstarten kjøres ikke, så de ekte dataene er ikke lest."""
    app = lag_app(None)
    app.dependency_overrides[hent_datasett] = lambda: datasett
    app.dependency_overrides[hent_backtest] = lambda: BACKTEST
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


# Forklaringen og tekstoppsummeringen (Story 2.6)


INGEN_PROGNOSE = "mer enn én uke før analyseuka. Da lager Marin ingen prognose."
UKJENT_OMRADE = (
    "Anlegget mangler fylke i datagrunnlaget. Da vet ikke Marin hvilken lusegrense som gjelder, "
    "og lager ingen prognose."
)
FOR_FA = "Marin trenger minst 3 tellinger for å lage en prognose."
UNDER_GRENSEN = "Fortsetter trenden fra de siste ukene, holder anlegget seg under grensen de neste 6 ukene."

TEKSTER = {
    "følg med": (
        (T5, 2026, 34),
        "Lusetallene har steget de siste ukene. Fortsetter trenden, kan anlegget passere grensen på 0,5 i uke 38.",
        "Målte lusetall uke 30–34, 2026: 0,06, 0,12, 0,18, 0,24 og 0,30. Siste telling 0,30 i uke 34. "
        "Trenden gir 0,36 i uke 35, 0,42 i uke 36, 0,48 i uke 37, 0,54 i uke 38, 0,60 i uke 39 og 0,66 i uke 40. "
        "Grensen er 0,5 i alle ukene. Trenden når grensen i uke 38.",
    ),
    "vårgrense": (
        (T6, 2026, 14),
        "Lusetallene har steget de siste ukene. Fortsetter trenden, passerer anlegget grensen på 0,2 i uke 16.",
        "Målte lusetall uke 10–14, 2026: 0,10, 0,12, 0,14, 0,16 og 0,18. Siste telling 0,18 i uke 14. "
        "Trenden gir 0,20 i uke 15, 0,22 i uke 16, 0,24 i uke 17, 0,26 i uke 18, 0,28 i uke 19 og 0,30 i uke 20. "
        "Grensen er 0,5 til og med uke 15 og 0,2 fra uke 16. Trenden når grensen i uke 16.",
    ),
    "T6 i nord": (
        (T6_I_NORD, 2026, 14),
        UNDER_GRENSEN,
        "Målte lusetall uke 10–14, 2026: 0,10, 0,12, 0,14, 0,16 og 0,18. Siste telling 0,18 i uke 14. "
        "Trenden gir 0,20 i uke 15, 0,22 i uke 16, 0,24 i uke 17, 0,26 i uke 18, 0,28 i uke 19 og 0,30 i uke 20. "
        "Grensen er 0,5 i alle ukene. Trenden når ikke grensen innen uke 20.",
    ),
    "t = a - 1": (
        (T10, 2026, 41),
        "Lusetallene har steget de siste ukene. Fortsetter trenden, passerer anlegget grensen på 0,5 i uke 44.",
        "Målte lusetall uke 36–40, 2026: 0,20, ikke telt, 0,28, ikke telt og 0,36. Siste telling 0,36 i uke 40. "
        "Trenden gir 0,44 i uke 42, 0,48 i uke 43, 0,52 i uke 44, 0,56 i uke 45, 0,60 i uke 46 og 0,64 i uke 47. "
        "Grensen er 0,5 i alle ukene. Trenden når grensen i uke 44.",
    ),
    "ingen ny telling": (
        (T10, 2026, 42),
        f"Siste telling er fra uke 40, {INGEN_PROGNOSE} Grafen og tabellen viser målte tall og grensen.",
        "Målte lusetall uke 37–41, 2026: ikke telt, 0,28, ikke telt, 0,36 og ikke telt. "
        "Siste telling 0,36 i uke 40. Ingen telling i uke 41–42. Grensen er 0,5 i alle ukene. Ingen trendlinje.",
    ),
    "ingen telling i tabellen": (
        (T5, 2026, 42),
        f"Siste telling er fra uke 34, {INGEN_PROGNOSE} "
        "Ingen av de 5 ukene før analyseuka har telling, så grafen viser bare grensen.",
        "Målte lusetall uke 37–41, 2026: ingen av ukene er telt. Siste telling 0,30 i uke 34. "
        "Ingen telling i uke 35–42. Grensen er 0,5 i alle ukene. Ingen trendlinje.",
    ),
    "for lite data": (
        (T9, 2026, 40),
        f"Bare 2 av de siste 5 ukene har telling. {FOR_FA}",
        "Målte lusetall uke 36–40, 2026: ikke telt, ikke telt, 0,20, ikke telt og 0,30. "
        "Grensen er 0,5 i alle ukene. Ingen trendlinje: for få tellinger.",
    ),
    "ingen telling til og med a": (
        (T5, 2026, 29),
        f"Ingen av de siste 5 ukene har telling. {FOR_FA}",
        "Målte lusetall uke 25–29, 2026: ingen av ukene er telt. "
        "Grensen er 0,5 i alle ukene. Ingen trendlinje: for få tellinger.",
    ),
    "brudd nå": (
        (T11, 2026, 30),
        "Siste telling (uke 30) var 0,60. Det er på eller over grensen på 0,5 som gjelder denne uka.",
        "Målte lusetall uke 26–30, 2026: ikke telt, ikke telt, ikke telt, 0,30 og 0,60. "
        "Siste telling 0,60 i uke 30, som er på eller over grensen på 0,5. Ingen trendlinje.",
    ),
    "årsskifte": (
        (T12, 2026, 2),
        "Lusetallene har steget de siste ukene. Fortsetter trenden, passerer anlegget grensen på 0,5 i uke 3.",
        "Målte lusetall uke 50, 2025 til uke 2, 2026: 0,30, 0,34, 0,38, 0,42 og 0,46. Siste telling 0,46 i uke 2. "
        "Trenden gir 0,50 i uke 3, 0,54 i uke 4, 0,58 i uke 5, 0,62 i uke 6, 0,66 i uke 7 og 0,70 i uke 8. "
        "Grensen er 0,5 i alle ukene. Trenden når grensen i uke 3.",
    ),
    "år i setningen": (
        (T12, 2025, 52),
        "Lusetallene har steget de siste ukene. Fortsetter trenden, passerer anlegget grensen på 0,5 i uke 3, 2026.",
        "Målte lusetall uke 48–52, 2025: ikke telt, ikke telt, 0,30, 0,34 og 0,38. Siste telling 0,38 i uke 52. "
        "Trenden gir 0,42 i uke 1, 2026, 0,46 i uke 2, 2026, 0,50 i uke 3, 2026, 0,54 i uke 4, 2026, "
        "0,58 i uke 5, 2026 og 0,62 i uke 6, 2026. Grensen er 0,5 i alle ukene. Trenden når grensen i uke 3, 2026.",
    ),
    "ingen telling over årsskiftet": (
        (T12, 2026, 10),
        f"Siste telling er fra uke 2, {INGEN_PROGNOSE} "
        "Ingen av de 5 ukene før analyseuka har telling, så grafen viser bare grensen.",
        "Målte lusetall uke 5–9, 2026: ingen av ukene er telt. Siste telling 0,46 i uke 2. "
        "Ingen telling i uke 3–10. Grensen er 0,5 til og med uke 15 og 0,2 fra uke 16. Ingen trendlinje.",
    ),
    "ukjent område": (
        (T7, 2026, 34),
        UKJENT_OMRADE,
        "Målte lusetall uke 30–34, 2026: 0,06, 0,12, 0,18, 0,24 og 0,30. Siste telling 0,30 i uke 34. "
        "Grensen er ukjent fordi anlegget mangler fylke, så grafen viser ingen grenselinje. Ingen trendlinje.",
    ),
    "ukjent område uten telling": (
        (T7, 2026, 29),
        UKJENT_OMRADE,
        "Målte lusetall uke 25–29, 2026: ingen av ukene er telt. "
        "Grensen er ukjent fordi anlegget mangler fylke, så grafen viser ingen grenselinje. Ingen trendlinje.",
    ),
    "grønt": (
        (GRONT, 2026, 40),
        UNDER_GRENSEN,
        "Målte lusetall uke 36–40, 2026: 0,40, 0,30, 0,20, 0,10 og 0,00. Siste telling 0,00 i uke 40. "
        "Trenden gir 0,00 i uke 41, 0,00 i uke 42, 0,00 i uke 43, 0,00 i uke 44, 0,00 i uke 45 og 0,00 i uke 46. "
        "Grensen er 0,5 i alle ukene. Trenden når ikke grensen innen uke 46.",
    ),
}
"""Navnet på raden, anlegget og analyseuka, forklaringen og tekstoppsummeringen."""


@pytest.mark.parametrize(("valg", "f", "o"), TEKSTER.values(), ids=TEKSTER.keys())
def test_tekstene_er_tegn_for_tegn_lik_malene(klient, valg, f, o):
    nr, ar, uke = valg
    svar = hent(klient, nr, uke, ar)
    assert svar["status"]["forklaring"] == f
    assert svar["tekstoppsummering"] == o
    assert svar["usikkerhetstekst"] == USIKKERHET


def test_alle_de_7_statusene_har_de_tre_tekstene_og_hver_sin_forklaring(klient):
    forklaringer: dict[str, set[str]] = {}
    for nr, ar, uke in [valg for valg, _, _ in TEKSTER.values()]:
        svar = hent(klient, nr, uke, ar)
        assert svar["status"]["forklaring"] and svar["tekstoppsummering"] and svar["usikkerhetstekst"]
        forklaringer.setdefault(svar["status"]["arsak"], set()).add(svar["status"]["forklaring"])
    assert set(forklaringer) == {arsak.value for arsak in Arsak}
    alle = [tekst for tekster in forklaringer.values() for tekst in tekster]
    assert len(alle) == len(set(alle))


# Usikkerhetsteksten gjennom ruten (FR19)


@pytest.mark.parametrize(
    ("backtest", "tekst"),
    [
        (BACKTEST, USIKKERHET),
        (None, GRUNNTEKST),
        (
            Backtestresultat(
                antall_kryssinger=8,
                antall_treff=1,
                antall_varsler=5,
                antall_varsler_med_brudd=1,
                utelatt_kryssinger=0,
                utelatt_varsler=0,
            ),
            f"{GRUNNTEKST} I en test på data fra 2025–2026 varslet Marin rødt 2–4 uker før 13 % av bruddene. "
            "Av alle røde varsler ble 20 % fulgt av brudd innen 4 uker.",
        ),
    ],
    ids=["M1-C", "uten gyldig fil", "på grensen til M1-C"],
)
def test_usikkerhetsteksten_folger_backtesten_fra_oppstarten(datasett, backtest, tekst):
    app = lag_app(None)
    app.dependency_overrides[hent_datasett] = lambda: datasett
    app.dependency_overrides[hent_backtest] = lambda: backtest
    klient = TestClient(app)
    assert {hent(klient, nr, uke, ar)["usikkerhetstekst"] for (nr, ar, uke), _, _ in TEKSTER.values()} == {tekst}


# Formen på svaret


def test_svaret_har_feltene_i_kontrakten(klient):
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
    omrade = omrade_fra_fylke(info.fylke)
    vurdering = vurder(serie, omrade, Uke(ar, uke))
    assert hent(klient, nr, uke, ar)["status"] == {
        "farge": vurdering.farge.value,
        "arsak": vurdering.arsak.value,
        "symbol": vurdering.symbol,
        "tekst": vurdering.tekst,
        "uke_tekst": vurdering.uke_tekst,
        "forklaring": forklaring(serie, omrade, Uke(ar, uke), vurdering),
    }


# bygg_detaljsvar (AD-13)


def test_bygg_detaljsvar_kaller_vurder_en_gang_med_hele_serien(monkeypatch):
    kall = []

    def registrer(*argumenter):
        kall.append(argumenter)
        return vurder(*argumenter)

    monkeypatch.setattr(detaljsvarmodul, "vurder", registrer)
    serie = hjelp_serie.lag_serie(hjelp_serie.T5_MED_UKE_36)
    bygg_detaljsvar(AnleggInfo(5), serie, Omrade.SOR, Uke(2026, 34), "innebygd", usikkerhetstekst="")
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
    svar = bygg_detaljsvar(
        AnleggInfo(fylke="Finnmark"), serie, omrade, Uke(2026, 14), "opplastet", usikkerhetstekst="Usikkert."
    )
    assert svar.kilde == "opplastet"
    assert svar.usikkerhetstekst == "Usikkert."
    assert svar.tekstoppsummering == TEKSTER["vårgrense" if omrade == "sor" else "T6 i nord"][2]
    assert svar.status.forklaring == TEKSTER["vårgrense" if omrade == "sor" else "T6 i nord"][1]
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
        bygd = bygg_detaljsvar(info, serie, omrade_fra_fylke(info.fylke), a, "innebygd", usikkerhetstekst="")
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
    usikkerhet = usikkerhetstekst(ekte_klient.app.state.backtest)
    bygd = bygg_detaljsvar(
        info, serie, omrade_fra_fylke(info.fylke), a, "innebygd", usikkerhetstekst=usikkerhet
    )
    assert hent(ekte_klient, nr, a.uke, a.ar) == json.loads(bygd.model_dump_json())


def komma(*verdier: Decimal | None) -> list[str]:
    """Lusetallene som er telt, med 2 desimaler og komma."""
    return [f"{verdi:.2f}".replace(".", ",") for verdi in verdier if verdi is not None]


# Uke 18 er i vårperioden i sør, og grafen for uke 18 går inn i vårperioden i nord. De tre siste ukene
# har fallende trend over grensen, fallende trend inn i vårperioden og brudd nå der grensen endres i a.
@pytest.mark.parametrize(
    "a",
    [
        Uke(2026, 42), Uke(2025, 1), Uke(2026, 1), Uke(2026, 18),
        Uke(2025, 35), Uke(2026, 10), Uke(2026, 16),
    ],
    ids=lambda a: f"{a.ar}-{a.uke}",
)
def test_tekstene_for_alle_anleggene_har_tallene_i_svaret(ekte, a):
    for info, serie in ekte.anlegg:
        svar = bygg_detaljsvar(
            info, serie, omrade_fra_fylke(info.fylke), a, "innebygd", usikkerhetstekst=USIKKERHET
        )
        arsak, forklart, oppsummert = svar.status.arsak, svar.status.forklaring, svar.tekstoppsummering
        for tekst in (forklart, oppsummert):
            assert tekst == tekst.strip() and tekst.endswith("."), info
            assert not any(feil in tekst for feil in ("None", "  ", "..", " .", " ,", "Decimal")), (info, tekst)
        # Lusetallene står i samme rekkefølge som i tabellen og grafen, og bare de.
        vurdering = vurder(serie, omrade_fra_fylke(info.fylke), a)
        t = vurdering.siste_telling
        siste_telling = [] if t is None or arsak is Arsak.FOR_LITE_DATA else [t.verdi]
        etter = [punkt.trend for punkt in svar.graf.punkter if (punkt.uke.ar, punkt.uke.uke) > (a.ar, a.uke)]
        assert len(etter) == 6, info
        tallene = komma(*[rad.verdi for rad in svar.tabell], *siste_telling, *etter)
        assert re.findall(r"\d+,\d\d\b", oppsummert) == tallene, (info, oppsummert)
        ikke_telt = sum(rad.verdi is None for rad in svar.tabell)
        assert oppsummert.count("ikke telt") == ikke_telt % 5, (info, oppsummert)
        assert ("ingen av ukene er telt" in oppsummert) == (ikke_telt == 5), (info, oppsummert)
        # Grensen i forklaringen er grensen i grafen, i den estimerte uka eller i analyseuka.
        uka = {Arsak.BRUDD_NA: a}.get(arsak, svar.estimert_uke and svar.estimert_uke.uke)
        i_uka = [p.grense for p in svar.graf.punkter if uka and (p.uke.ar, p.uke.uke) == (uka.ar, uka.uke)]
        assert len(i_uka) == (arsak in (Arsak.VARSEL, Arsak.FOLG_MED, Arsak.BRUDD_NA)), info
        funnet = re.findall(r"(?:grensen på|settes ned til) (\d,\d)\b", forklart)
        assert funnet == [f"{g}".replace(".", ",") for g in i_uka], info
        # En trend som ikke stiger, har en egen forklaring på hvorfor den når grensen.
        stiger_ikke = arsak in (Arsak.VARSEL, Arsak.FOLG_MED) and vurdering.trend.stigning <= 0
        assert (" de siste ukene, men " in forklart) == stiger_ikke, (info, forklart)
        punkt = {(p.uke.ar, p.uke.uke): p for p in svar.graf.punkter}
        settes_ned = stiger_ikke and punkt[uka.ar, uka.uke].trend < punkt[a.ar, a.uke].grense
        assert ("grensen settes ned til" in forklart) == settes_ned, (info, forklart)
        # Grensene i grafen nevnes i rekkefølge, én gang per trinn. Ved brudd nå bare når de er flere.
        grensene = [punkt.grense for punkt in svar.graf.punkter]
        trinn = [g for i, g in enumerate(grensene) if i == 0 or g != grensene[i - 1]]
        if arsak is Arsak.UKJENT_OMRADE or (arsak is Arsak.BRUDD_NA and len(trinn) == 1):
            assert "Grensen er 0," not in oppsummert, (info, oppsummert)
        else:
            [setning] = re.findall(r"Grensen er .*?\.", oppsummert)
            assert re.findall(r"\d,\d", setning) == [f"{g}".replace(".", ",") for g in trinn], (info, setning)
        # Grønn sier hvilken uke linja i grafen kom under grensen.
        gronn = arsak is Arsak.INGEN_KRYSSING
        over = [p.uke for p in svar.graf.punkter if gronn and p.trend >= p.grense]
        fra = [pluss(Uke(uke.ar, uke.uke), 1).uke for uke in over[-1:]]
        funnet = re.findall(r"Trenden er under grensen fra uke (\d+)(?:, \d+)? til uke", oppsummert)
        assert [int(uke) for uke in funnet] == fra, (info, oppsummert)
        assert ("Trenden når ikke grensen" in oppsummert) == (gronn and not over), (info, oppsummert)


def test_tekstene_for_alle_anleggene_dekker_alle_arsakene_i_varperioden(ekte):
    a = Uke(2026, 18)
    arsaker = {vurder(serie, omrade_fra_fylke(info.fylke), a).arsak for info, serie in ekte.anlegg}
    assert arsaker == set(Arsak)


def test_usikkerhetsteksten_i_de_ekte_dataene_er_teksten_etter_m1c(ekte_klient):
    assert hent(ekte_klient, 10560, 42)["usikkerhetstekst"] == USIKKERHET
    assert usikkerhetstekst(ekte_klient.app.state.backtest) == USIKKERHET


def test_kommunen_har_vanlig_skrivemate_i_de_ekte_dataene(ekte_klient):
    anlegg = {"lokalitetsnr": 10560, "navn": "Kårvik", "kommune": "Tromsø", "fylke": "Troms"}
    assert ekte_klient.get("/api/anlegg/10560").json()["anlegg"] == anlegg
    assert hent(ekte_klient, 10560, 42)["anlegg"] == anlegg
