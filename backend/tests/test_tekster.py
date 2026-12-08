"""Tester for de forklarende tekstene i marin.kjerne.tekster (Story 2.6 og 2.6b, FR15a, FR19, FR20, UX-DR30).

Radene i I/O-matrisen i spec-2-6 som ikke finnes i API-dataene, testes her direkte mot
kjernen. De andre radene testes gjennom prognoseruten i test_api_prognose.py. Alle
tilfellene er i sør, hvis ikke annet står. F er forklaringen og O tekstoppsummeringen.
"""

import dataclasses
from decimal import Decimal

import pytest
from hjelp_serie import FALLENDE, T5, T6, T8, T9, T10, T11, T12, fortlopende, lag_serie

from marin.kjerne.detalj import graf, tabell
from marin.kjerne.modeller import Uke
from marin.kjerne.omrade import Omrade
from marin.kjerne.status import Arsak, vurder
from marin.kjerne.tekster import forklaring, omradetekst, tekstoppsummering, usikkerhetstekst
from marin.kjerne.treffsikkerhet import Backtestresultat
from marin.kjerne.uker import pluss

SOR, NORD, UKJENT = Omrade.SOR, Omrade.NORD, Omrade.UKJENT

GRUNNTEKST = "Prognosen er en enkel trendberegning, ikke en garanti."
M1C = "Rød status betyr at du bør følge ekstra med, ikke at grensen helt sikkert brytes."


def u(uke: int, ar: int = 2026) -> Uke:
    return Uke(ar, uke)


def f(par, a: Uke, omrade=SOR) -> str:
    """Forklaringen for tellingene, med vurderingen fra `vurder`."""
    serie = lag_serie(par)
    return forklaring(serie, omrade, a, vurder(serie, omrade, a))


def o(par, a: Uke, omrade=SOR) -> str:
    """Tekstoppsummeringen for tellingene, av tabellen og grafen fra Story 2.5."""
    serie = lag_serie(par)
    vurdering = vurder(serie, omrade, a)
    return tekstoppsummering(tabell(serie, a, vurdering), graf(serie, omrade, a, vurdering), a, vurdering)


def arsak(par, a: Uke, omrade=SOR) -> Arsak:
    return vurder(lag_serie(par), omrade, a).arsak


# Alle de 7 årsakene


EN_PER_ARSAK = [
    (Arsak.VARSEL, T6, SOR, u(14)),
    (Arsak.BRUDD_NA, T11, SOR, u(30)),
    (Arsak.FOLG_MED, T5, SOR, u(34)),
    (Arsak.INGEN_KRYSSING, FALLENDE, SOR, u(40)),
    (Arsak.FOR_LITE_DATA, T9, SOR, u(40)),
    (Arsak.INGEN_NY_TELLING, T8, SOR, u(42)),
    (Arsak.UKJENT_OMRADE, T5, UKJENT, u(34)),
]


def test_hver_arsak_har_en_egen_forklaring():
    assert sorted(rad[0] for rad in EN_PER_ARSAK) == sorted(Arsak)
    assert [arsak(par, a, omrade) for _, par, omrade, a in EN_PER_ARSAK] == [rad[0] for rad in EN_PER_ARSAK]
    tekster = [f(par, a, omrade) for _, par, omrade, a in EN_PER_ARSAK]
    assert all(isinstance(tekst, str) and tekst for tekst in tekster)
    assert len(set(tekster)) == 7


@pytest.mark.parametrize(
    ("omrade", "kode"), [(SOR, "sor"), (NORD, "nord"), (UKJENT, "ukjent")], ids=["sør", "nord", "ukjent"]
)
def test_omradet_kan_vaere_kode(omrade, kode):
    assert f(T6, u(14), kode) == f(T6, u(14), omrade)
    assert o(T6, u(14), kode) == o(T6, u(14), omrade)


# Retningsordet følger fortegnet på stigningen, regnet eksakt


@pytest.mark.parametrize(
    ("verdier", "retning"),
    [
        (("0.30", "0.29", "0.28", "0.27", "0.26"), "har falt"),
        (("0.30", "0.30", "0.30", "0.30", "0.30"), "har ligget stabilt"),
        (("0.26", "0.27", "0.28", "0.29", "0.30"), "har steget"),
        # Stigningen er ±0,001 og 0: alle estimatene er 0,30, og endepunktene er like.
        (("0.30", "0.30", "0.30", "0.31", "0.30"), "har steget"),
        (("0.30", "0.31", "0.30", "0.30", "0.30"), "har falt"),
        (("0.30", "0.30", "0.31", "0.30", "0.30"), "har ligget stabilt"),
        # Siste telling er høyere enn den første, men trenden faller.
        (("0.30", "0.40", "0.30", "0.20", "0.31"), "har falt"),
    ],
)
def test_retningsordet_ved_varsel_i_varperioden(verdier, retning):
    par = fortlopende(u(11), *verdier)
    assert arsak(par, u(15)) is Arsak.VARSEL
    # En trend som ikke stiger, når grensen bare fordi den settes ned i uke 16.
    slutt = (
        ". Fortsetter trenden, passerer anlegget grensen på 0,2 i uke 16."
        if retning == "har steget"
        else ", men grensen settes ned til 0,2 i uke 16. Fortsetter trenden, passerer anlegget grensen da."
    )
    assert f(par, u(15)) == f"Lusetallene {retning} de siste ukene{slutt}"


@pytest.mark.parametrize(
    ("verdier", "retning"),
    [
        (("0.40", "0.39", "0.38", "0.37", "0.36"), "har falt"),
        (("0.40", "0.40", "0.40", "0.40", "0.40"), "har ligget stabilt"),
        (("0.36", "0.37", "0.38", "0.39", "0.40"), "har steget"),
    ],
)
def test_retningsordet_ved_folg_med_i_varperioden(verdier, retning):
    par = fortlopende(u(8), *verdier)
    assert arsak(par, u(12)) is Arsak.FOLG_MED
    slutt = (
        ". Fortsetter trenden, kan anlegget passere grensen på 0,2 i uke 16."
        if retning == "har steget"
        else ", men grensen settes ned til 0,2 i uke 16. Fortsetter trenden, kan anlegget passere grensen da."
    )
    assert f(par, u(12)) == f"Lusetallene {retning} de siste ukene{slutt}"


# Fallende eller flat trend som alt er på eller over grensen (2.6b)


@pytest.mark.parametrize(
    ("a", "verdier", "tekst"),
    [
        # Trenden er 0,92 i analyseuka og 0,69 i uka etter.
        (
            35,
            ("0.44", "2.22", "3.63", "0.46", "0.16"),
            "Lusetallene har falt de siste ukene, men trenden ligger fortsatt på eller over grensen på 0,5 i uke 36.",
        ),
        (
            35,
            ("0.40", "0.60", "1.50", "0.60", "0.40"),
            "Lusetallene har ligget stabilt de siste ukene, men trenden ligger fortsatt på eller over "
            "grensen på 0,5 i uke 36.",
        ),
        # Grensen settes opp fra 0,2 til 0,5 i den estimerte uka, og linja er over begge.
        (
            21,
            ("1.00", "2.00", "3.00", "3.00", "0.10"),
            "Lusetallene har falt de siste ukene, men trenden ligger fortsatt på eller over grensen på 0,5 i uke 22.",
        ),
        # Grensen settes ned fra 0,5 til 0,2 i den estimerte uka, men trenden (0,69) er over begge.
        (
            15,
            ("0.44", "2.22", "3.63", "0.46", "0.16"),
            "Lusetallene har falt de siste ukene, men trenden ligger fortsatt på eller over grensen på 0,2 i uke 16.",
        ),
    ],
    ids=["fallende", "flat", "grensen settes opp", "grensen settes ned"],
)
def test_trend_som_ikke_stiger_og_alt_er_over_grensen(a, verdier, tekst):
    par = fortlopende(u(a - 4), *verdier)
    assert arsak(par, u(a)) is Arsak.VARSEL
    assert f(par, u(a)) == tekst
    assert o(par, u(a)).endswith(f" Trenden når grensen i uke {a + 1}.")


def test_fallende_trend_over_grensen_i_analyseuka_kan_na_den_igjen_naar_den_settes_ned():
    # Trenden er 0,50 i analyseuka, 0,47 i uka etter og 0,32 i uke 16, der grensen er 0,2.
    par = fortlopende(u(6), "0.59", "0.60", "0.58", "0.58", "0.45")
    assert arsak(par, u(10)) is Arsak.FOLG_MED
    assert f(par, u(10)) == (
        "Lusetallene har falt de siste ukene, men grensen settes ned til 0,2 i uke 16. "
        "Fortsetter trenden, kan anlegget passere grensen da."
    )
    assert o(par, u(10)).endswith(" 0,5 til og med uke 15 og 0,2 fra uke 16. Trenden når grensen i uke 16.")


def test_grensen_settes_ned_i_nord():
    par = fortlopende(u(16), "0.30", "0.29", "0.28", "0.27", "0.26")
    assert arsak(par, u(20), NORD) is Arsak.VARSEL
    assert f(par, u(20), NORD) == (
        "Lusetallene har falt de siste ukene, men grensen settes ned til 0,2 i uke 21. "
        "Fortsetter trenden, passerer anlegget grensen da."
    )


def test_flat_trend_over_grensen_med_siste_telling_i_uka_for():
    par = fortlopende(u(30), "0.40", "0.60", "1.50", "0.60", "0.40")
    assert arsak(par, u(35)) is Arsak.VARSEL
    assert f(par, u(35)) == (
        "Lusetallene har ligget stabilt de siste ukene, men trenden ligger fortsatt på eller over "
        "grensen på 0,5 i uke 36."
    )


def test_aret_er_med_naar_uka_etter_analyseuka_er_i_et_annet_ar():
    par = fortlopende(u(48, 2025), "0.44", "2.22", "3.63", "0.46", "0.16")
    assert f(par, u(52, 2025)) == (
        "Lusetallene har falt de siste ukene, men trenden ligger fortsatt på eller over grensen på 0,5 i uke 1, 2026."
    )


def test_grensen_i_forklaringen_er_grensen_i_den_estimerte_uka_ogsa_etter_varperioden():
    # I nord er grensen 0,2 i analyseuka (uke 26) og 0,5 i den estimerte uka.
    par = fortlopende(u(24), "0.00", "0.00", "0.19")
    assert arsak(par, u(26), NORD) is Arsak.FOLG_MED
    assert f(par, u(26), NORD) == (
        "Lusetallene har steget de siste ukene. Fortsetter trenden, kan anlegget passere grensen på 0,5 i uke 30."
    )


# Brudd nå


def test_brudd_med_telling_i_uka_for_bruker_grensen_i_analyseuka():
    par = [(u(15), "0.30")]
    assert arsak(par, u(16)) is Arsak.BRUDD_NA
    assert f(par, u(16)) == (
        "Siste telling (uke 15) var 0,30. Det er på eller over grensen på 0,2 som gjelder denne uka."
    )
    assert o(par, u(16)) == (
        "Målte lusetall uke 11–15, 2026: ikke telt, ikke telt, ikke telt, ikke telt og 0,30. "
        "Siste telling 0,30 i uke 15, som er på eller over grensen på 0,2 i uke 16. "
        "Grensen er 0,5 til og med uke 15, 0,2 fra uke 16 til og med uke 21 og 0,5 fra uke 22. Ingen trendlinje."
    )


def test_brudd_har_uka_grensen_gjelder_bare_naar_den_er_en_annen_enn_i_uka_til_siste_telling():
    # Grensen settes opp fra 0,2 til 0,5 i analyseuka.
    assert o([(u(21), "0.60")], u(22)).endswith(
        " Siste telling 0,60 i uke 21, som er på eller over grensen på 0,5 i uke 22. "
        "Grensen er 0,2 til og med uke 21 og 0,5 fra uke 22. Ingen trendlinje."
    )
    # Grensen er den samme i uke 16 og 17, men endres i grafen.
    assert o([(u(16), "0.30")], u(17)).endswith(
        " Siste telling 0,30 i uke 16, som er på eller over grensen på 0,2. "
        "Grensen er 0,5 til og med uke 15, 0,2 fra uke 16 til og med uke 21 og 0,5 fra uke 22. Ingen trendlinje."
    )


@pytest.mark.parametrize(
    ("omrade", "a", "setning"),
    [
        (SOR, 9, ""),  # grafen slutter i uke 15
        (SOR, 10, "Grensen er 0,5 til og med uke 15 og 0,2 fra uke 16. "),
        (SOR, 18, "Grensen er 0,5 til og med uke 15, 0,2 fra uke 16 til og med uke 21 og 0,5 fra uke 22. "),
        (SOR, 25, "Grensen er 0,2 til og med uke 21 og 0,5 fra uke 22. "),
        (SOR, 26, ""),  # grafen begynner i uke 22
        (NORD, 14, ""),
        (NORD, 15, "Grensen er 0,5 til og med uke 20 og 0,2 fra uke 21. "),
    ],
)
def test_brudd_har_grensen_per_uke_bare_naar_den_endres_i_grafen(omrade, a, setning):
    par = [(u(a), "0.90")]
    na = "0,2" if a == 18 else "0,5"
    assert arsak(par, u(a), omrade) is Arsak.BRUDD_NA
    assert o(par, u(a), omrade) == (
        f"Målte lusetall uke {a - 4}–{a}, 2026: ikke telt, ikke telt, ikke telt, ikke telt og 0,90. "
        f"Siste telling 0,90 i uke {a}, som er på eller over grensen på {na}. {setning}Ingen trendlinje."
    )


def test_brudd_med_telling_i_fjor_har_ar():
    par = [(u(52, 2025), "1.20")]
    assert f(par, u(1)) == (
        "Siste telling (uke 52, 2025) var 1,20. Det er på eller over grensen på 0,5 som gjelder denne uka."
    )
    assert o(par, u(1)) == (
        "Målte lusetall uke 48–52, 2025: ikke telt, ikke telt, ikke telt, ikke telt og 1,20. "
        "Siste telling 1,20 i uke 52, 2025, som er på eller over grensen på 0,5. Ingen trendlinje."
    )


# For lite data


INGEN_AV_5 = "Ingen av de siste 5 ukene har telling. Marin trenger minst 3 tellinger for å lage en prognose."


def test_for_lite_data_uten_telling_i_serien():
    assert f([], u(42)) == INGEN_AV_5
    assert o([], u(42)) == (
        "Målte lusetall uke 38–42, 2026: ingen av ukene er telt. Grensen er 0,5 i alle ukene. "
        "Ingen trendlinje: for få tellinger."
    )


@pytest.mark.parametrize("par", [[(u(40), None), (u(41), None)], [(u(43), "0.30"), (u(44), "0.90")]])
def test_for_lite_data_med_bare_tomme_uker_eller_senere_tellinger(par):
    assert f(par, u(42)) == INGEN_AV_5
    assert o(par, u(42)) == o([], u(42))


def test_for_lite_data_med_en_telling():
    par = [(u(30), "0.10"), (u(39), None), (u(40), "0.30")]
    assert f(par, u(41)) == (
        "Bare 1 av de siste 5 ukene har telling. Marin trenger minst 3 tellinger for å lage en prognose."
    )
    # Siste telling er ikke et eget ledd ved for lite data.
    assert o(par, u(41)) == (
        "Målte lusetall uke 36–40, 2026: ikke telt, ikke telt, ikke telt, ikke telt og 0,30. "
        "Grensen er 0,5 i alle ukene. Ingen trendlinje: for få tellinger."
    )


def test_for_lite_data_teller_tellingene_i_vinduet_fra_siste_telling():
    # Vinduet er uke 36–40 (t − 4 til t), ikke uke 37–41, så tellingen i uke 36 er med.
    par = [(u(36), "0.20"), (u(40), "0.30")]
    assert f(par, u(41)) == (
        "Bare 2 av de siste 5 ukene har telling. Marin trenger minst 3 tellinger for å lage en prognose."
    )


# Ingen ny telling


def test_ingen_telling_i_tabellen():
    assert f(T10, u(50)) == (
        "Siste telling er fra uke 40, mer enn én uke før analyseuka. Da lager Marin ingen prognose. "
        "Ingen av de 5 ukene før analyseuka har telling, så grafen viser bare grensen."
    )
    assert o(T10, u(50)) == (
        "Målte lusetall uke 45–49, 2026: ingen av ukene er telt. Siste telling 0,36 i uke 40. "
        "Ingen telling i uke 41–50. Grensen er 0,5 i alle ukene. Ingen trendlinje."
    )


@pytest.mark.parametrize(
    ("a", "slutt"),
    [
        (45, "Grafen og tabellen viser målte tall og grensen."),  # t = a − 5, den eldste raden
        (46, "Ingen av de 5 ukene før analyseuka har telling, så grafen viser bare grensen."),  # t = a − 6
    ],
)
def test_siste_setning_folger_om_tabellen_har_telling(a, slutt):
    assert f(T10, u(a)) == (
        f"Siste telling er fra uke 40, mer enn én uke før analyseuka. Da lager Marin ingen prognose. {slutt}"
    )


def test_ingen_telling_der_siste_telling_er_i_fjor():
    par = T12[:3]  # siste telling i 2025 uke 52
    assert f(par, u(10)) == (
        "Siste telling er fra uke 52, 2025, mer enn én uke før analyseuka. Da lager Marin ingen prognose. "
        "Ingen av de 5 ukene før analyseuka har telling, så grafen viser bare grensen."
    )
    # Grafen går til uke 16, der vårgrensen begynner.
    assert o(par, u(10)) == (
        "Målte lusetall uke 5–9, 2026: ingen av ukene er telt. Siste telling 0,38 i uke 52, 2025. "
        "Ingen telling i uke 1–10. Grensen er 0,5 til og med uke 15 og 0,2 fra uke 16. Ingen trendlinje."
    )


def test_ingen_telling_over_arsskiftet_har_ar_i_den_forste_uka():
    par = T12[:1]  # siste telling i 2025 uke 50
    assert o(par, u(2)) == (
        "Målte lusetall uke 49, 2025 til uke 1, 2026: ikke telt, 0,30, ikke telt, ikke telt og ikke telt. "
        "Siste telling 0,30 i uke 50, 2025. Ingen telling i uke 51, 2025 til uke 2. "
        "Grensen er 0,5 i alle ukene. Ingen trendlinje."
    )


def test_ingen_telling_gjennom_uke_53():
    # 2026 har uke 53, og uka etter den er uke 1 i 2027.
    assert "Ingen telling i uke 53, 2026 til uke 2." in o([(u(52), "0.10")], u(2, 2027))
    assert "Ingen telling i uke 1–3." in o([(u(53), "0.10")], u(3, 2027))


# Ukjent område


def test_ukjent_omrade_uten_telling():
    assert f([], u(42), UKJENT) == (
        "Anlegget mangler fylke i datagrunnlaget. Da vet ikke Marin hvilken lusegrense som gjelder, "
        "og lager ingen prognose."
    )
    assert o([], u(42), UKJENT) == (
        "Målte lusetall uke 38–42, 2026: ingen av ukene er telt. Grensen er ukjent fordi anlegget mangler "
        "fylke, så grafen viser ingen grenselinje. Ingen trendlinje."
    )


def test_ukjent_omrade_med_telling_som_er_eldre_enn_tabellen():
    assert o(T5, u(42), UKJENT) == (
        "Målte lusetall uke 38–42, 2026: ingen av ukene er telt. Siste telling 0,30 i uke 34. "
        "Grensen er ukjent fordi anlegget mangler fylke, så grafen viser ingen grenselinje. Ingen trendlinje."
    )


# Grensen gjelder ukene i grafen, og hvert trinn skrives for seg


LAV = ["0.02"] * 5


@pytest.mark.parametrize(
    ("omrade", "a", "setning"),
    [
        (SOR, 9, "Grensen er 0,5 i alle ukene."),  # grafen slutter i uke 15
        (SOR, 10, "Grensen er 0,5 til og med uke 15 og 0,2 fra uke 16."),
        (SOR, 15, "Grensen er 0,5 til og med uke 15 og 0,2 fra uke 16."),
        (SOR, 16, "Grensen er 0,5 til og med uke 15, 0,2 fra uke 16 til og med uke 21 og 0,5 fra uke 22."),
        (SOR, 19, "Grensen er 0,5 til og med uke 15, 0,2 fra uke 16 til og med uke 21 og 0,5 fra uke 22."),
        (SOR, 20, "Grensen er 0,2 til og med uke 21 og 0,5 fra uke 22."),
        (SOR, 25, "Grensen er 0,2 til og med uke 21 og 0,5 fra uke 22."),
        (SOR, 26, "Grensen er 0,5 i alle ukene."),  # grafen begynner i uke 22
        (NORD, 16, "Grensen er 0,5 til og med uke 20 og 0,2 fra uke 21."),
        (NORD, 22, "Grensen er 0,5 til og med uke 20, 0,2 fra uke 21 til og med uke 26 og 0,5 fra uke 27."),
        (NORD, 25, "Grensen er 0,2 til og med uke 26 og 0,5 fra uke 27."),
    ],
)
def test_trinnene_i_grensen(omrade, a, setning):
    par = fortlopende(u(a - 4), *LAV)
    tekst = o(par, u(a), omrade)
    assert arsak(par, u(a), omrade) is Arsak.INGEN_KRYSSING
    assert tekst.endswith(f" {setning} Trenden når ikke grensen innen uke {a + 6}.")


def test_grensen_er_med_for_grafens_uker_og_ikke_bare_tabellens():
    # Tabellen slutter i uke 15, men grafen går inn i vårperioden.
    par = [(u(13), "0.05"), (u(15), "0.06")]
    assert o(par, u(15)) == (
        "Målte lusetall uke 11–15, 2026: ikke telt, ikke telt, 0,05, ikke telt og 0,06. "
        "Grensen er 0,5 til og med uke 15 og 0,2 fra uke 16. Ingen trendlinje: for få tellinger."
    )


def test_ingen_kryssing_over_arsskiftet_har_ar_i_ukene_neste_ar():
    assert o(fortlopende(u(48, 2025), *LAV), u(52, 2025)) == (
        "Målte lusetall uke 48–52, 2025: 0,02, 0,02, 0,02, 0,02 og 0,02. Siste telling 0,02 i uke 52. "
        "Trenden gir 0,02 i uke 1, 2026, 0,02 i uke 2, 2026, 0,02 i uke 3, 2026, 0,02 i uke 4, 2026, "
        "0,02 i uke 5, 2026 og 0,02 i uke 6, 2026. Grensen er 0,5 i alle ukene. "
        "Trenden når ikke grensen innen uke 6, 2026."
    )


@pytest.mark.parametrize(
    ("a", "verdier", "slutt"),
    [
        # Trenden er nøyaktig på grensen (0,50) i grafens første uke, eller like under (0,49).
        (u(40), ("0.50", "0.40", "0.30", "0.20", "0.10"), "Trenden er under grensen fra uke 37 til uke 46."),
        (u(40), ("0.49", "0.39", "0.29", "0.19", "0.09"), "Trenden når ikke grensen innen uke 46."),
        # 0,67 i uke 38, 0,55 i uke 40 og 0,49 i uke 41
        (u(42), ("0.35", "0.40", "1.70", "0.10", "0.20"), "Trenden er under grensen fra uke 41 til uke 48."),
        # Bare analyseuka er over: 0,46 i uke 12 (grense 0,5) og 0,22 i uke 16 (grense 0,2).
        (u(16), ("0.40", "0.40", "0.40", "0.40", "0.10"), "Trenden er under grensen fra uke 17 til uke 22."),
        # 0,31 i uke 12 er over vårgrensen, men den gjelder ikke da. Trenden er 0,12 i uke 16.
        (u(16), ("0.30", "0.26", "0.22", "0.18", "0.10"), "Trenden når ikke grensen innen uke 22."),
        # Stigende trend som kommer under fordi grensen settes opp: 0,24 i uke 21 og 0,26 i uke 22.
        (u(21), ("0.15", "0.17", "0.30", "0.25", "0.19"), "Trenden er under grensen fra uke 22 til uke 27."),
        # Over årsskiftet
        (
            u(51, 2025),
            ("0.50", "0.40", "0.30", "0.20", "0.10"),
            "Trenden er under grensen fra uke 48 til uke 5, 2026.",
        ),
        (
            u(2),
            ("0.50", "0.40", "0.30", "0.20", "0.10"),
            "Trenden er under grensen fra uke 51, 2025 til uke 8.",
        ),
    ],
)
def test_gronn_sier_fra_naar_linja_i_grafen_har_vaert_pa_eller_over_grensen(a, verdier, slutt):
    par = fortlopende(pluss(a, -4), *verdier)
    assert arsak(par, a) is Arsak.INGEN_KRYSSING
    assert o(par, a).endswith(f". {slutt}")


def test_gronn_med_linja_over_grensen_bare_i_analyseuka_og_siste_telling_i_uka_for():
    # Trenden er 0,46 i uke 11 og 0,26 i uke 15 (grense 0,5), 0,21 i uke 16 og 0,16 i uke 17 (grense 0,2).
    par = fortlopende(u(11), "0.40", "0.45", "0.30", "0.55", "0.10")
    assert arsak(par, u(16)) is Arsak.INGEN_KRYSSING
    assert o(par, u(16)).endswith(". Trenden er under grensen fra uke 17 til uke 22.")


def test_fallende_trend_under_0_skrives_som_0():
    assert "Trenden gir 0,00 i uke 41, 0,00 i uke 42, " in o(FALLENDE, u(40))


# Verdiene hentes fra tabellen og grafen


def test_tekstoppsummeringen_bruker_tabellen_og_grafen_den_far():
    serie, a = lag_serie(T6), u(14)
    vurdering = vurder(serie, SOR, a)
    rader, g = tabell(serie, a, vurdering), graf(serie, SOR, a, vurdering)
    rader = tuple(dataclasses.replace(rad, verdi=Decimal("7.00")) for rad in rader)
    punkter = tuple(
        dataclasses.replace(punkt, trend=Decimal("8.00"), grense=Decimal("0.9")) for punkt in g.punkter
    )
    assert tekstoppsummering(rader, dataclasses.replace(g, punkter=punkter), a, vurdering) == (
        "Målte lusetall uke 10–14, 2026: 7,00, 7,00, 7,00, 7,00 og 7,00. Siste telling 0,18 i uke 14. "
        "Trenden gir 8,00 i uke 15, 8,00 i uke 16, 8,00 i uke 17, 8,00 i uke 18, 8,00 i uke 19 og 8,00 i uke 20. "
        "Grensen er 0,9 i alle ukene. Trenden når grensen i uke 16."
    )


def test_trenden_er_ukene_etter_analyseuka_ogsa_nar_siste_telling_er_i_uka_for():
    # Trenden er 0,59 i analyseuka 35, men den nevnes ikke, og kryssingen er i uke 36.
    par = fortlopende(u(30), "0.10", "0.20", "0.30", "0.40", "0.49")
    assert arsak(par, u(35)) is Arsak.VARSEL
    tekst = o(par, u(35))
    assert " Trenden gir 0,69 i uke 36, " in tekst
    assert " i uke 35" not in tekst
    assert tekst.endswith(" og 1,18 i uke 41. Grensen er 0,5 i alle ukene. Trenden når grensen i uke 36.")


def test_tellinger_etter_analyseuka_er_aldri_med_fr8():
    med = [*T5, (u(36), "0.90")]
    assert (f(med, u(34)), o(med, u(34))) == (f(T5, u(34)), o(T5, u(34)))


# Usikkerhetsteksten (FR19, M1-C)


def resultat(treff: int, kryssinger: int, med_brudd: int, varsler: int) -> Backtestresultat:
    return Backtestresultat(
        antall_kryssinger=kryssinger,
        antall_treff=treff,
        antall_varsler=varsler,
        antall_varsler_med_brudd=med_brudd,
        utelatt_kryssinger=0,
        utelatt_varsler=0,
    )


def tall(x: int, y: int) -> str:
    return (
        f"I en test på data fra 2025–2026 varslet Marin rødt 2–4 uker før {x} % av bruddene. "
        f"Av alle røde varsler ble {y} % fulgt av brudd innen 4 uker."
    )


def test_usikkerhet_med_m1c_for_tallene_fra_a5():
    assert usikkerhetstekst(resultat(127, 778, 687, 5161)) == (
        "Prognosen er en enkel trendberegning, ikke en garanti. Rød status betyr at du bør følge ekstra med, "
        "ikke at grensen helt sikkert brytes. I en test på data fra 2025–2026 varslet Marin rødt 2–4 uker før "
        "16 % av bruddene. Av alle røde varsler ble 13 % fulgt av brudd innen 4 uker."
    )


@pytest.mark.parametrize(
    ("med_brudd", "varsler", "prosent", "m1c"),
    [
        (1, 5, 20, False),  # antallet × 5 er lik antall varsler
        (1000, 5000, 20, False),
        (1000, 5001, 20, True),  # 19,996 %, og den avrundede presisjonen er 0,2000
        (1000, 4999, 20, False),
        (0, 1, 0, True),
        (1, 1, 100, False),
    ],
)
def test_m1c_regnes_eksakt_med_antallene(med_brudd, varsler, prosent, m1c):
    midten = f" {M1C}" if m1c else ""
    tekst = usikkerhetstekst(resultat(1, 2, med_brudd, varsler))
    assert tekst == f"{GRUNNTEKST}{midten} {tall(50, prosent)}"


@pytest.mark.parametrize(
    ("teller", "nevner", "prosent"),
    [(1, 8, 13), (3, 8, 38), (1, 200, 1), (1, 201, 0), (249, 1000, 25), (2, 3, 67), (0, 7, 0), (7, 7, 100)],
)
def test_tallene_er_hele_prosent_med_halvdeler_opp(teller, nevner, prosent):
    # X kommer fra kryssingene og Y fra varslene.
    assert usikkerhetstekst(resultat(teller, nevner, 1, 1)).endswith(tall(prosent, 100))
    assert usikkerhetstekst(resultat(1, 1, teller, nevner)).endswith(tall(100, prosent))


def test_tallene_regnes_fra_antallene_og_ikke_fra_andelene():
    # 0,14499… er 14 %, men den avrundede andelen 0,1450 ville gitt 15 %.
    r = resultat(14499, 99995, 14499, 99995)
    assert (r.treffandel, r.presisjon) == (Decimal("0.1450"), Decimal("0.1450"))
    assert usikkerhetstekst(r).endswith(tall(14, 14))


def test_usikkerhet_uten_fil_er_bare_grunnteksten():
    assert usikkerhetstekst(None) == GRUNNTEKST


# Feil argumenter

_SERIE = lag_serie(T5)
_A = u(34)
_VURDERING = vurder(_SERIE, SOR, _A)
_RADER = tabell(_SERIE, _A, _VURDERING)
_GRAF = graf(_SERIE, SOR, _A, _VURDERING)


@pytest.mark.parametrize(
    "kall",
    [
        lambda: forklaring(list(_SERIE.tellinger), SOR, _A, _VURDERING),
        lambda: forklaring(_SERIE, None, _A, _VURDERING),
        lambda: forklaring(_SERIE, SOR, (2026, 34), _VURDERING),
        lambda: forklaring(_SERIE, SOR, _A, _VURDERING.arsak),
        lambda: tekstoppsummering(_RADER, _GRAF.punkter, _A, _VURDERING),
        lambda: tekstoppsummering(_RADER, _GRAF, 34, _VURDERING),
        lambda: tekstoppsummering(_RADER, _GRAF, _A, None),
        lambda: usikkerhetstekst({"antall_treff": 1}),
    ],
    ids=[
        "forklaring med liste som serie",
        "forklaring uten område",
        "forklaring med tuppel som analyseuke",
        "forklaring med årsak som vurdering",
        "oppsummering med punkter som graf",
        "oppsummering med heltall som analyseuke",
        "oppsummering uten vurdering",
        "usikkerhet med ordbok",
    ],
)
def test_feil_type_gir_typeerror(kall):
    with pytest.raises(TypeError):
        kall()


# Områdeteksten ved opplasting (FR23, Story 3.2)


@pytest.mark.parametrize(
    ("fylke", "omrade", "tekst"),
    [
        ("Trøndelag", SOR, "Område: Trøndelag – grense som for sør"),
        ("Nordland", NORD, "Område: Nordland – grense som for nord"),
        ("Troms og Finnmark", NORD, "Område: Troms og Finnmark – grense som for nord"),
    ],
)
def test_omradeteksten_har_fylket_foerst_og_regelen(fylke, omrade, tekst):
    assert omradetekst(fylke, omrade) == tekst


def test_ukjent_omraade_har_ingen_omradetekst():
    with pytest.raises(ValueError):
        omradetekst("Trøndelag", UKJENT)


@pytest.mark.parametrize(("fylke", "omrade"), [(None, SOR), ("Trøndelag", "sor")])
def test_omradeteksten_krever_tekst_og_omrade(fylke, omrade):
    with pytest.raises(TypeError):
        omradetekst(fylke, omrade)
