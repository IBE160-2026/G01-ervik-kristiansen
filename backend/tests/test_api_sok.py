"""Tester for søket etter anlegg (FR4–FR6, Story 2.4).

Radene i matrisen testes både gjennom `sok` med de innebygde dataene og gjennom ruten
`GET /api/anlegg?q=` med TestClient. Sorteringen testes også med egne anlegg, fordi
datasettet ikke har alle tilfellene, som like navn med og uten nummer.
"""

import unicodedata

import pytest
from fastapi.testclient import TestClient

from marin.api.app import app
from marin.api.detaljsvar import til_anlegginfo
from marin.api.sok import sok, sorteringsnokkel
from marin.kilder.datasett import last
from marin.kjerne.modeller import AnleggInfo


@pytest.fixture(scope="module")
def anlegg() -> list[AnleggInfo]:
    """Anleggsinfo for alle anleggene i datasett.json."""
    return [info for info, _ in last().anlegg]


@pytest.fixture(scope="module")
def klient():
    with TestClient(app) as klient:
        yield klient


def numre(treff) -> list[int | None]:
    return [info.lokalitetsnr for info in treff]


def hent(klient, q: str):
    svar = klient.get("/api/anlegg", params={"q": q})
    assert svar.status_code == 200, svar.text
    assert svar.headers["content-type"] == "application/json"
    return svar.json()


# Matrisen gjennom funksjonen


@pytest.mark.parametrize("q", ["langholm", "LANGHOLMEN", " langholm "])
def test_delvis_treff_pa_navn_uten_hensyn_til_store_bokstaver_og_mellomrom(anlegg, q):
    assert numre(sok(anlegg, q)) == [11116, 34637]


def test_helt_nummer_gir_treff(anlegg):
    assert 11116 in numre(sok(anlegg, "11116"))


def test_del_av_et_nummer_gir_ikke_nummertreff(anlegg):
    treff = sok(anlegg, "1111")
    assert 11116 not in numre(treff)
    assert all(info.navn is not None and "1111" in info.navn for info in treff)
    # Med egne anlegg: bare navnet som inneholder «1111», ikke nummeret som starter med det.
    egne = [AnleggInfo(11116, "Langholmen"), AnleggInfo(5, "Vik 1111"), AnleggInfo(111, "Holmen")]
    assert numre(sok(egne, "1111")) == [5]


def test_siffer_gir_treff_i_navn_og_pa_nummer(anlegg):
    treff = sok(anlegg, "1")
    navn = [info.navn for info in treff]
    assert {"Vikane 1", "Andholmen 1"} <= set(navn)
    assert all((info.navn is not None and "1" in info.navn) or info.lokalitetsnr == 1 for info in treff)
    # Nr. 1 er treff på nummer, «Vikane 1» på navn, og nr. 10 er ikke treff.
    egne = [AnleggInfo(1, "Uten siffer"), AnleggInfo(2, "Vikane 1"), AnleggInfo(10, "Holmen")]
    assert numre(sok(egne, "1")) == [1, 2]


def test_ae_o_og_a_gir_treff_uten_hensyn_til_store_bokstaver(anlegg):
    assert "Ådnøy Sø" in [info.navn for info in sok(anlegg, "ÅDNØY")]
    assert "Ådnøy Sø" in [info.navn for info in sok(anlegg, "ådnøy sø")]


def test_soketekst_i_nfd_gir_treff_pa_navn_i_nfc(anlegg):
    # «å» og «ø» som grunnbokstav pluss kombinerende tegn, som noen tastaturer og kopier gir.
    nfd = unicodedata.normalize("NFD", "ådnøy")
    assert nfd != "ådnøy"
    assert "Ådnøy Sø" in [info.navn for info in sok(anlegg, nfd)]


@pytest.mark.parametrize("q", ["langholmen  n", "langholmen n", " langholmen \t n "], ids=["dobbelt", "hardt", "blandet"])
def test_mellomrom_inne_i_soketeksten_blir_ett_mellomrom(anlegg, q):
    assert numre(sok(anlegg, q)) == [34637]


def test_ingen_treff_gir_tom_liste(anlegg):
    assert sok(anlegg, "langvik") == []


@pytest.mark.parametrize("q", ["", "  ", "\t", "\n "])
def test_tom_eller_blank_soketekst_gir_ingen_treff(anlegg, q):
    assert sok(anlegg, q) == []


@pytest.mark.parametrize("q", ["²", "١١١١٦", "１１１１６", "1.0", "-1", "+1"])
def test_andre_sifre_gir_ikke_nummertreff(q):
    # «١١١١٦» (arabisk-indisk) og «１１１１６» (fullbredde) er sifre for isdecimal og int,
    # men ikke ASCII. «-1» og «+1» ville int godtatt.
    egne = [AnleggInfo(11116, "Langholmen"), AnleggInfo(1, "Holmen"), AnleggInfo(2, None)]
    assert sok(egne, q) == []


def test_andre_sifre_gir_ingen_treff_i_datasettet(anlegg):
    assert sok(anlegg, "²") == []


@pytest.mark.parametrize("q", ["011116", "000000000000011116"], ids=["en null", "18 tegn"])
def test_ledende_null_gir_nummertreff(q):
    # int("011116") er 11116, som specen sier. Grensen på 18 tegn gir plass til nullene.
    assert numre(sok([AnleggInfo(11116, "Langholmen")], q)) == [11116]


def test_svaert_langt_tall_gir_ingen_treff_og_ingen_feil(anlegg):
    # int() godtar høyst 4300 sifre. Lengre tekst skal ikke gjøres om til et tall.
    assert sok(anlegg, "1" * 4301) == []
    assert sok([AnleggInfo(1, "Holmen")], "1" * 19) == []


def test_anlegg_uten_navn_gir_treff_pa_nummer(anlegg):
    assert sok(anlegg, "3877") == [AnleggInfo(3877, None, None, None)]


def test_anlegg_uten_navn_gir_ikke_treff_pa_tekst(anlegg):
    assert all(info.navn is not None for info in sok(anlegg, "a"))


def test_svaret_har_ikke_tak_pa_antall(anlegg):
    forventet = sum(1 for info in anlegg if info.navn is not None and "a" in info.navn.casefold())
    assert forventet > 500
    assert len(sok(anlegg, "a")) == forventet


# Sorteringen


def test_sortering_har_ae_o_og_a_etter_z_og_like_navn_etter_nummer():
    egne = [
        AnleggInfo(7, None),
        AnleggInfo(30, "Avik 7"),
        AnleggInfo(1, "Åvik 7"),
        AnleggInfo(2, "Øvik 7"),
        AnleggInfo(3, "Ævik 7"),
        AnleggInfo(4, "Zvik 7"),
        AnleggInfo(20, "avik 7"),
        AnleggInfo(5, "bvik 7"),
    ]
    treff = sok(egne, "7")
    assert [(info.navn, info.lokalitetsnr) for info in treff] == [
        ("avik 7", 20),
        ("Avik 7", 30),
        ("bvik 7", 5),
        ("Zvik 7", 4),
        ("Ævik 7", 3),
        ("Øvik 7", 2),
        ("Åvik 7", 1),
        (None, 7),
    ]


def test_sortering_innen_ord_folger_norsk_rekkefolge():
    navn = ["Langøy", "Langneset", "Langholmen", "Langåsen", "Langæra", "Langzet"]
    treff = sok([AnleggInfo(nr, n) for nr, n in enumerate(navn)], "lang")
    assert [info.navn for info in treff] == ["Langholmen", "Langneset", "Langzet", "Langæra", "Langøy", "Langåsen"]


def test_anlegg_uten_navn_og_nummer_kommer_sist():
    egne = [AnleggInfo(None, None), AnleggInfo(9, None), AnleggInfo(None, "Holmen"), AnleggInfo(1, "Holmen")]
    assert sorted(egne, key=sorteringsnokkel) == [
        AnleggInfo(1, "Holmen"),
        AnleggInfo(None, "Holmen"),
        AnleggInfo(9, None),
        AnleggInfo(None, None),
    ]


def test_like_navn_i_datasettet_sorteres_pa_nummer(anlegg):
    assert [(info.navn, info.lokalitetsnr) for info in sok(anlegg, "djupevik")] == [
        ("Djupevik", 10110),
        ("Djupevik", 10338),
        *[(info.navn, info.lokalitetsnr) for info in sok(anlegg, "djupevika")],
    ]


def test_alle_treffene_i_datasettet_er_sortert_med_nokkelen(anlegg):
    treff = sok(anlegg, "e")
    nokler = [sorteringsnokkel(info) for info in treff]
    assert nokler == sorted(nokler)
    # Datasettet har ingen navn på z, så navn på y står foran navnene på æ, ø og å.
    forste = [info.navn.casefold()[0] for info in treff]
    siste_y = max(i for i, tegn in enumerate(forste) if tegn == "y")
    forste_aeoa = min(i for i, tegn in enumerate(forste) if tegn in "æøå")
    assert siste_y < forste_aeoa
    assert forste[forste_aeoa:] == sorted(forste[forste_aeoa:], key="æøå".index)


# Matrisen gjennom ruten


@pytest.mark.parametrize("q", ["langholm", "LANGHOLMEN", " langholm "])
def test_ruten_gir_delvise_treff_med_kommunen_i_vanlig_skrivemate(klient, q):
    assert hent(klient, q) == [
        {"lokalitetsnr": 11116, "navn": "Langholmen", "kommune": "Gildeskål", "fylke": "Nordland"},
        {"lokalitetsnr": 34637, "navn": "Langholmen N", "kommune": "Hadsel", "fylke": "Nordland"},
    ]


def test_ruten_gir_nummertreff(klient):
    assert 11116 in [anlegg["lokalitetsnr"] for anlegg in hent(klient, "11116")]


def test_ruten_gir_ikke_nummertreff_for_del_av_et_nummer(klient):
    assert 11116 not in [anlegg["lokalitetsnr"] for anlegg in hent(klient, "1111")]


def test_ruten_gir_treff_pa_siffer_i_navn(klient):
    assert {"Vikane 1", "Andholmen 1"} <= {anlegg["navn"] for anlegg in hent(klient, "1")}


def test_ruten_gir_treff_med_ae_o_og_a(klient):
    assert "Ådnøy Sø" in [anlegg["navn"] for anlegg in hent(klient, "ÅDNØY")]


@pytest.mark.parametrize("q", ["langvik", "", "  ", "²", "1" * 4301])
def test_ruten_gir_tom_liste_og_200_uten_treff(klient, q):
    assert hent(klient, q) == []


@pytest.mark.parametrize("adresse", ["/api/anlegg?q=", "/api/anlegg?q=%20%20", "/api/anlegg?q=%C2%B2"])
def test_ruten_gir_tom_liste_for_blank_tekst_og_andre_sifre_kodet_i_adressen(klient, adresse):
    svar = klient.get(adresse)
    assert (svar.status_code, svar.json()) == (200, [])


def test_ruten_gir_anlegg_uten_navn_med_null(klient):
    assert hent(klient, "3877") == [{"lokalitetsnr": 3877, "navn": None, "kommune": None, "fylke": None}]


def test_ruten_uten_soketekst_gir_422(klient):
    assert klient.get("/api/anlegg").status_code == 422


def test_ruten_gir_samme_rekkefolge_som_funksjonen(klient, anlegg):
    assert [a["lokalitetsnr"] for a in hent(klient, "vik")] == numre(sok(anlegg, "vik"))


# Omgjøringen til API-modellen (brukes av alle rutene)


@pytest.mark.parametrize(
    ("kommune", "tekst"),
    [("BØ I NORDLAND", "Bø i Nordland"), ("SØR-VARANGER", "Sør-Varanger"), (None, None)],
)
def test_til_anlegginfo_gjor_om_kommunen_og_beholder_resten(kommune, tekst):
    info = til_anlegginfo(AnleggInfo(12345, "Holmen", kommune, "Nordland"))
    assert info.model_dump() == {"lokalitetsnr": 12345, "navn": "Holmen", "kommune": tekst, "fylke": "Nordland"}
