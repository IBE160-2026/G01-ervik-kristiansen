"""Tester for ukestabellen og grafen i marin.kjerne.detalj (Story 2.5, FR8, FR16–FR18, FR20a).

Radene i I/O-matrisen i spec-2-5 testes her direkte mot kjernen. De testes også gjennom
API-et i test_api_prognose.py, unntatt «Estimert i neste år» med 2026 uke 52, som ikke er en
valgbar analyseuke. Der testes året i etiketten med T12 og 2025 uke 52. Alle tilfellene er i
sør, hvis ikke annet står.
"""

import dataclasses
from decimal import Decimal

import pytest
from hjelp_serie import FALLENDE, FLAT, T5, T5_MED_UKE_36, T6, T8, T9, T10, T11, T12, fortlopende, lag_serie

from marin.api import modeller as api
from marin.kjerne.detalj import Graf, Grafpunkt, Kryssing, Tabellrad, graf, tabell
from marin.kjerne.modeller import Uke
from marin.kjerne.omrade import Omrade
from marin.kjerne.status import Arsak, vurder
from marin.kjerne.uker import alle_uker, mellom, pluss

SOR, NORD, UKJENT = Omrade.SOR, Omrade.NORD, Omrade.UKJENT
D = Decimal


def bygg(par, a: Uke, omrade=SOR) -> tuple[tuple[Tabellrad, ...], Graf]:
    """Tabellen og grafen for tellingene, med vurderingen fra `vurder`."""
    serie = lag_serie(par)
    vurdering = vurder(serie, omrade, a)
    return tabell(serie, a, vurdering), graf(serie, omrade, a, vurdering)


def uker(rader) -> list[Uke]:
    return [rad.uke for rad in rader]


def i_2026(*numre: int) -> list[Uke]:
    return [Uke(2026, nummer) for nummer in numre]


def verdier(rader) -> list[Decimal | None]:
    return [rad.verdi for rad in rader]


def siste(rader) -> list[Uke]:
    """Ukene som er merket som siste telling."""
    return [rad.uke for rad in rader if rad.siste_telling]


def malt(g: Graf) -> dict[int, Decimal]:
    """De målte verdiene i grafen som finnes, per ukenummer."""
    return {punkt.uke.uke: punkt.malt for punkt in g.punkter if punkt.malt is not None}


def trend(g: Graf) -> list[Decimal | None]:
    return [punkt.trend for punkt in g.punkter]


def grenser(g: Graf) -> list[Decimal | None]:
    return [punkt.grense for punkt in g.punkter]


def tall(*tekster: str | None) -> list[Decimal | None]:
    return [None if tekst is None else D(tekst) for tekst in tekster]


# Matrisen: fasittellingene


def test_t5_folg_med():
    t, g = bygg(T5, Uke(2026, 34))
    assert uker(t) == i_2026(30, 31, 32, 33, 34)
    assert verdier(t) == tall("0.06", "0.12", "0.18", "0.24", "0.30")
    assert siste(t) == [Uke(2026, 34)]
    assert uker(g.punkter) == i_2026(*range(30, 41))
    assert malt(g) == {30: D("0.06"), 31: D("0.12"), 32: D("0.18"), 33: D("0.24"), 34: D("0.30")}
    assert trend(g) == tall(
        "0.06", "0.12", "0.18", "0.24", "0.30", "0.36", "0.42", "0.48", "0.54", "0.60", "0.66"
    )
    assert grenser(g) == [D("0.5")] * 11
    assert g.kryssing == Kryssing(Uke(2026, 38), "! Følg med uke 38")


def test_t6_vargrensen_er_en_trapp_i_grafen():
    t, g = bygg(T6, Uke(2026, 14))
    assert uker(t) == i_2026(10, 11, 12, 13, 14)
    assert uker(g.punkter) == i_2026(*range(10, 21))
    # 0,5 til og med uke 15 og 0,2 i uke 16–20.
    assert grenser(g) == [D("0.5")] * 6 + [D("0.2")] * 5
    assert trend(g) == tall(
        "0.10", "0.12", "0.14", "0.16", "0.18", "0.20", "0.22", "0.24", "0.26", "0.28", "0.30"
    )
    assert g.kryssing == Kryssing(Uke(2026, 16), "✕ Varsel uke 16")


def test_t7_ukjent_omrade_har_malte_verdier_men_ikke_grense_trend_eller_kryssing():
    t, g = bygg(T5, Uke(2026, 34), UKJENT)
    assert uker(t) == i_2026(30, 31, 32, 33, 34)
    assert siste(t) == [Uke(2026, 34)]
    assert uker(g.punkter) == i_2026(*range(30, 41))
    assert malt(g) == {30: D("0.06"), 31: D("0.12"), 32: D("0.18"), 33: D("0.24"), 34: D("0.30")}
    assert trend(g) == [None] * 11
    assert grenser(g) == [None] * 11
    assert g.kryssing is None


def test_t8_hull_i_serien_er_none_og_aldri_0():
    t, g = bygg(T8, Uke(2026, 40))
    assert uker(t) == i_2026(36, 37, 38, 39, 40)
    assert verdier(t) == tall("0.20", None, "0.28", None, "0.36")
    assert siste(t) == [Uke(2026, 40)]
    assert [(p.uke.uke, p.malt) for p in g.punkter[:5]] == [
        (36, D("0.20")),
        (37, None),
        (38, D("0.28")),
        (39, None),
        (40, D("0.36")),
    ]
    assert uker(g.punkter) == i_2026(*range(36, 47))
    # Trenden har verdi også i ukene som ikke er telt.
    assert trend(g)[:5] == tall("0.20", "0.24", "0.28", "0.32", "0.36")
    assert g.kryssing == Kryssing(Uke(2026, 44), "! Følg med uke 44")


def test_t9_for_lite_data():
    t, g = bygg(T9, Uke(2026, 40))
    assert uker(t) == i_2026(36, 37, 38, 39, 40)
    assert verdier(t) == tall(None, None, "0.20", None, "0.30")
    assert siste(t) == [Uke(2026, 40)]
    assert uker(g.punkter) == i_2026(*range(36, 47))
    assert malt(g) == {38: D("0.20"), 40: D("0.30")}
    assert trend(g) == [None] * 11
    assert grenser(g) == [D("0.5")] * 11
    assert g.kryssing is None


@pytest.mark.parametrize("par", [T8, T10], ids=["uten rader", "med tomme rader"])
def test_t10_telling_i_uka_for_gir_vinduet_t_minus_4_til_t(par):
    t, g = bygg(par, Uke(2026, 41))
    assert uker(t) == i_2026(36, 37, 38, 39, 40)
    assert verdier(t) == tall("0.20", None, "0.28", None, "0.36")
    assert siste(t) == [Uke(2026, 40)]
    assert uker(g.punkter) == i_2026(*range(36, 48))
    assert malt(g) == {36: D("0.20"), 38: D("0.28"), 40: D("0.36")}
    assert trend(g)[-1] == D("0.64")
    assert g.kryssing == Kryssing(Uke(2026, 44), "✕ Varsel uke 44")


@pytest.mark.parametrize("par", [T8, T10], ids=["uten rader", "med tomme rader"])
def test_t10_ingen_ny_telling_gir_de_5_ukene_for_analyseuka(par):
    t, g = bygg(par, Uke(2026, 42))
    assert uker(t) == i_2026(37, 38, 39, 40, 41)
    assert verdier(t) == tall(None, "0.28", None, "0.36", None)
    assert siste(t) == [Uke(2026, 40)]
    assert uker(g.punkter) == i_2026(*range(37, 49))
    assert malt(g) == {38: D("0.28"), 40: D("0.36")}
    assert trend(g) == [None] * 12
    assert grenser(g) == [D("0.5")] * 12
    assert g.kryssing is None


def test_t11_brudd_na_har_malt_og_grense_men_ikke_trend_eller_kryssing():
    t, g = bygg(T11, Uke(2026, 30))
    assert uker(t) == i_2026(26, 27, 28, 29, 30)
    assert verdier(t) == tall(None, None, None, "0.30", "0.60")
    assert siste(t) == [Uke(2026, 30)]
    assert uker(g.punkter) == i_2026(*range(26, 37))
    assert malt(g) == {29: D("0.30"), 30: D("0.60")}
    assert trend(g) == [None] * 11
    assert grenser(g) == [D("0.5")] * 11
    assert g.kryssing is None


def test_t12_tabellen_og_grafen_gar_over_arsskiftet():
    t, g = bygg(T12, Uke(2026, 2))
    assert uker(t) == [Uke(2025, 50), Uke(2025, 51), Uke(2025, 52), Uke(2026, 1), Uke(2026, 2)]
    assert verdier(t) == tall("0.30", "0.34", "0.38", "0.42", "0.46")
    assert siste(t) == [Uke(2026, 2)]
    assert uker(g.punkter) == [Uke(2025, 50), Uke(2025, 51), Uke(2025, 52), *i_2026(*range(1, 9))]
    assert trend(g)[5] == D("0.50")  # uke 3
    assert g.kryssing == Kryssing(Uke(2026, 3), "✕ Varsel uke 3")


# Resten av matrisen


def test_estimert_uke_i_neste_ar_far_ar_i_etiketten_over_uke_53():
    par = fortlopende(Uke(2026, 48), "0.26", "0.30", "0.34", "0.38", "0.42")
    t, g = bygg(par, Uke(2026, 52))
    assert uker(t) == i_2026(48, 49, 50, 51, 52)
    assert uker(g.punkter) == [*i_2026(48, 49, 50, 51, 52, 53), *(Uke(2027, uke) for uke in range(1, 6))]
    assert g.kryssing == Kryssing(Uke(2027, 1), "✕ Varsel uke 1, 2027")


def test_verdier_etter_analyseuka_er_aldri_med_fr8():
    assert bygg(T5_MED_UKE_36, Uke(2026, 34)) == bygg(T5, Uke(2026, 34))
    t, g = bygg(T5_MED_UKE_36, Uke(2026, 36))
    assert uker(t) == i_2026(32, 33, 34, 35, 36)
    assert verdier(t) == tall("0.18", "0.24", "0.30", None, "0.90")
    assert siste(t) == [Uke(2026, 36)]
    assert malt(g) == {32: D("0.18"), 33: D("0.24"), 34: D("0.30"), 36: D("0.90")}


@pytest.mark.parametrize("omrade", [SOR, UKJENT])
@pytest.mark.parametrize(
    "par",
    [[], [(Uke(2026, 28), None), (Uke(2026, 29), None)], T5],
    ids=["tom serie", "bare tomme uker", "telling bare etter a"],
)
def test_ingen_telling_gir_a_minus_4_til_a_uten_verdier(par, omrade):
    t, g = bygg(par, Uke(2026, 29), omrade)
    assert uker(t) == i_2026(25, 26, 27, 28, 29)
    assert verdier(t) == [None] * 5
    assert siste(t) == []
    assert uker(g.punkter) == i_2026(*range(25, 36))
    assert malt(g) == {}
    assert trend(g) == [None] * 11


def test_gammel_telling_gir_bare_tomme_rader_og_ingen_malte_punkter():
    # t = 34 er eldre enn a − 5 = 37.
    t, g = bygg(T5, Uke(2026, 42))
    assert uker(t) == i_2026(37, 38, 39, 40, 41)
    assert verdier(t) == [None] * 5
    assert siste(t) == []
    assert uker(g.punkter) == i_2026(*range(37, 49))
    assert malt(g) == {}
    assert grenser(g) == [D("0.5")] * 12
    assert g.kryssing is None


@pytest.mark.parametrize(
    ("a", "forste", "merket"),
    [
        (36, 31, [Uke(2026, 34)]),  # t = a − 2, den første uka med «ingen ny telling»
        (39, 34, [Uke(2026, 34)]),  # t = a − 5, den eldste raden i tabellen
        (40, 35, []),  # t = a − 6, utenfor tabellen
    ],
    ids=["t = a - 2", "t = a - 5", "t = a - 6"],
)
def test_ingen_ny_telling_starter_alltid_i_a_minus_5(a, forste, merket):
    t, g = bygg(T5, Uke(2026, a))
    assert uker(t) == i_2026(*range(forste, forste + 5))
    assert siste(t) == merket
    assert uker(g.punkter) == i_2026(*range(forste, a + 7))


def test_kort_serie_gir_5_rader_tilbake_i_2024():
    t, g = bygg(fortlopende(Uke(2025, 1), "0.10", "0.11"), Uke(2025, 1))
    assert uker(t) == [Uke(2024, 49), Uke(2024, 50), Uke(2024, 51), Uke(2024, 52), Uke(2025, 1)]
    assert verdier(t) == tall(None, None, None, None, "0.10")
    assert siste(t) == [Uke(2025, 1)]
    assert uker(g.punkter) == [*uker(t), *(Uke(2025, uke) for uke in range(2, 8))]
    assert [p.malt for p in g.punkter] == tall(None, None, None, None, "0.10", *[None] * 6)


def test_fallende_trend_blir_0_og_aldri_negativ():
    t, g = bygg(FALLENDE, Uke(2026, 40))
    # En målt verdi på 0 er telt, og er ikke det samme som ikke telt.
    assert verdier(t) == tall("0.40", "0.30", "0.20", "0.10", "0.00")
    assert malt(g)[40] == D("0.00")
    assert siste(t) == [Uke(2026, 40)]
    assert trend(g) == tall("0.40", "0.30", "0.20", "0.10", "0.00", *["0.00"] * 6)
    assert not any(verdi.is_signed() for verdi in trend(g))
    assert g.kryssing is None


# Ukjent område med eldre telling, og andre valg av uker


@pytest.mark.parametrize(
    ("a", "ukene", "merket"),
    [
        (34, range(30, 35), [Uke(2026, 34)]),  # t = a
        (35, range(30, 35), [Uke(2026, 34)]),  # t = a − 1
        (36, range(32, 37), [Uke(2026, 34)]),  # t = a − 2: «De siste 5 ukene»
        (38, range(34, 39), [Uke(2026, 34)]),  # t = a − 4, den eldste raden
        (39, range(35, 40), []),  # t = a − 5
        (42, range(38, 43), []),
    ],
)
def test_ukjent_omrade_viser_de_siste_5_ukene_nar_tellingen_er_eldre(a, ukene, merket):
    t, g = bygg(T5, Uke(2026, a), UKJENT)
    assert uker(t) == i_2026(*ukene)
    assert siste(t) == merket
    assert uker(g.punkter) == i_2026(*range(ukene[0], a + 7))
    assert malt(g) == {rad.uke.uke: rad.verdi for rad in t if rad.verdi is not None}


@pytest.mark.parametrize(
    ("par", "a", "arsak", "forste"),
    [
        (T9, 41, Arsak.FOR_LITE_DATA, 36),
        (T5, 35, Arsak.VARSEL, 30),
        (fortlopende(Uke(2026, 30), "0.05", "0.10", "0.15", "0.20", "0.25"), 35, Arsak.FOLG_MED, 30),
        (FLAT, 41, Arsak.INGEN_KRYSSING, 36),
    ],
    ids=["for lite data", "varsel", "folg med", "ingen kryssing"],
)
def test_telling_i_uka_for_gir_vinduet_t_minus_4_til_t(par, a, arsak, forste):
    analyseuke = Uke(2026, a)
    assert vurder(lag_serie(par), SOR, analyseuke).arsak is arsak
    t, g = bygg(par, analyseuke)
    assert uker(t) == i_2026(*range(forste, forste + 5))
    assert siste(t) == [Uke(2026, a - 1)]
    assert uker(g.punkter) == i_2026(*range(forste, a + 7))


def test_brudd_na_med_telling_i_uka_for():
    t, g = bygg([(Uke(2026, 33), "0.90")], Uke(2026, 34))
    assert uker(t) == i_2026(29, 30, 31, 32, 33)
    assert siste(t) == [Uke(2026, 33)]
    assert uker(g.punkter) == i_2026(*range(29, 41))


def test_trenden_har_verdi_for_forste_telling_i_vinduet():
    # Bare uke 32–34 er telt, men trenden tegnes gjennom hele vinduet (DESIGN.md).
    t, g = bygg(fortlopende(Uke(2026, 32), "0.18", "0.24", "0.30"), Uke(2026, 34))
    assert verdier(t) == tall(None, None, "0.18", "0.24", "0.30")
    assert trend(g)[:5] == tall("0.06", "0.12", "0.18", "0.24", "0.30")


def test_eldre_verdier_enn_tabellen_er_ikke_med_i_grafen():
    _, g = bygg([(Uke(2026, 29), "5.00"), *T5], Uke(2026, 34))
    assert list(malt(g)) == [30, 31, 32, 33, 34]


FLAT_I_VAR = fortlopende(Uke(2026, 16), "0.10", "0.10", "0.10", "0.10", "0.10")


@pytest.mark.parametrize("omrade", [NORD, "nord"])
def test_grensen_folger_omradet(omrade):
    _, g = bygg(FLAT_I_VAR, Uke(2026, 20), omrade)
    # Uke 16–26: vårgrensen gjelder fra uke 21 i nord.
    assert grenser(g) == [D("0.5")] * 5 + [D("0.2")] * 6


# Alle de 7 årsakene


ARSAKER = [
    (Arsak.VARSEL, T6, SOR, Uke(2026, 14), Uke(2026, 10), "✕ Varsel uke 16"),
    (Arsak.BRUDD_NA, T11, SOR, Uke(2026, 30), Uke(2026, 26), None),
    (Arsak.FOLG_MED, T5, SOR, Uke(2026, 34), Uke(2026, 30), "! Følg med uke 38"),
    (Arsak.INGEN_KRYSSING, FLAT, SOR, Uke(2026, 40), Uke(2026, 36), None),
    (Arsak.FOR_LITE_DATA, T9, SOR, Uke(2026, 40), Uke(2026, 36), None),
    (Arsak.INGEN_NY_TELLING, T8, SOR, Uke(2026, 42), Uke(2026, 37), None),
    (Arsak.UKJENT_OMRADE, T5, UKJENT, Uke(2026, 34), Uke(2026, 30), None),
]


@pytest.mark.parametrize(
    ("arsak", "par", "omrade", "a", "forste", "etikett"), ARSAKER, ids=[rad[0].value for rad in ARSAKER]
)
def test_hver_arsak_har_5_rader_og_en_graf_uten_hull(arsak, par, omrade, a, forste, etikett):
    serie = lag_serie(par)
    vurdering = vurder(serie, omrade, a)
    assert vurdering.arsak is arsak
    t = tabell(serie, a, vurdering)
    g = graf(serie, omrade, a, vurdering)
    assert uker(t) == alle_uker(forste, pluss(forste, 4))
    assert uker(g.punkter) == alle_uker(forste, pluss(a, 6))
    assert [p.malt for p in g.punkter[:5]] == verdier(t)
    # Uten trend er alle trendverdiene None. Ellers har alle punktene estimatet.
    assert trend(g) == [
        None if vurdering.trend is None else vurdering.trend.estimat(p.uke) for p in g.punkter
    ]
    assert (vurdering.trend is not None) == (
        arsak in {Arsak.VARSEL, Arsak.FOLG_MED, Arsak.INGEN_KRYSSING}
    )
    assert (None in grenser(g)) == (arsak is Arsak.UKJENT_OMRADE)
    if etikett is None:
        assert g.kryssing is None
    else:
        assert g.kryssing == Kryssing(vurdering.estimert_uke.uke, etikett)
        assert mellom(a, g.kryssing.uke) == vurdering.estimert_uke.uker_til


def test_tabellen_over_dekker_alle_arsakene():
    assert sorted(rad[0] for rad in ARSAKER) == sorted(Arsak)


# Typene (AD-3)


@pytest.mark.parametrize("kjernetype", [Tabellrad, Grafpunkt, Kryssing, Graf])
def test_feltene_er_de_samme_som_i_api_modellen(kjernetype):
    modell = getattr(api, kjernetype.__name__)
    assert [f.name for f in dataclasses.fields(kjernetype)] == list(modell.model_fields)


def test_api_modellene_lages_direkte_fra_kjernens_typer():
    t, g = bygg(T8, Uke(2026, 40))
    rad = api.Tabellrad.model_validate(t[0])
    assert rad == api.Tabellrad(uke=api.Uke(ar=2026, uke=36), verdi=D("0.20"), siste_telling=False)
    modell = api.Graf.model_validate(g)
    assert len(modell.punkter) == 11
    assert modell.punkter[1].malt is None
    assert modell.kryssing == api.Kryssing(uke=api.Uke(ar=2026, uke=44), tekst="! Følg med uke 44")


def test_typene_er_frosne():
    t, g = bygg(T5, Uke(2026, 34))
    for objekt, felt in [(t[0], "verdi"), (g.punkter[0], "malt"), (g.kryssing, "tekst"), (g, "kryssing")]:
        with pytest.raises(dataclasses.FrozenInstanceError):
            setattr(objekt, felt, None)
    assert isinstance(t, tuple) and isinstance(g.punkter, tuple)


# Feil argumenter

_SERIE = lag_serie(T5)
_A = Uke(2026, 34)
_VURDERING = vurder(_SERIE, SOR, _A)


@pytest.mark.parametrize(
    "kall",
    [
        lambda: tabell(list(_SERIE.tellinger), _A, _VURDERING),
        lambda: tabell(_SERIE, (2026, 34), _VURDERING),
        lambda: tabell(_SERIE, _A, None),
        lambda: graf(None, SOR, _A, _VURDERING),
        lambda: graf(_SERIE, None, _A, _VURDERING),
        lambda: graf(_SERIE, SOR, 34, _VURDERING),
        lambda: graf(_SERIE, SOR, _A, _VURDERING.trend),
    ],
    ids=[
        "tabell med liste som serie",
        "tabell med tuppel som analyseuke",
        "tabell uten vurdering",
        "graf uten serie",
        "graf uten område",
        "graf med heltall som analyseuke",
        "graf med trend som vurdering",
    ],
)
def test_feil_type_gir_typeerror(kall):
    with pytest.raises(TypeError):
        kall()


def test_ukjent_omradekode_gir_valueerror():
    with pytest.raises(ValueError, match="vest"):
        graf(_SERIE, "vest", _A, _VURDERING)
