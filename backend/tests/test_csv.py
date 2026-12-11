"""Tester for CSV-leseren i marin.kilder.csv (Story 3.5, FR21, FR23a, FR24).

Filene lages i minnet. Testfilene i tests/data/opplasting/ og meldingene for hele fila etter
opplastingen (ukjent format og ingen rader) testes i test_opplasting.py. Radnumrene er som i
regnearket, der overskriften er rad 1.
"""

import csv as std_csv
import unicodedata
from decimal import Decimal

import pytest

from marin.kilder.csv import FEIL_FORMAT, les
from marin.kilder.feil import Feil
from marin.kjerne.modeller import AnleggInfo, Uke

AR = 2026
OVERSKRIFT = "år,uke,voksne_hunnlus"
PRD = ["2026,30,0.06", "2026,31,0.12", "2026,32,", "2026,33,0.24"]
PRD_SERIE = [
    (Uke(2026, 30), Decimal("0.06")),
    (Uke(2026, 31), Decimal("0.12")),
    (Uke(2026, 32), None),
    (Uke(2026, 33), Decimal("0.24")),
]
"""CSV-eksempelet i PRD kap. 7 og serien det skal gi: 0,06, 0,12, ikke telt og 0,24."""

UKJENT = ([], [Feil(None, FEIL_FORMAT)])


def fil(*rader: str, overskrift: str = OVERSKRIFT, linjeskift: str = "\n", koding: str = "utf-8") -> bytes:
    """CSV-bytes med overskriften som rad 1 og linjeskift etter hver rad."""
    return "".join(f"{linje}{linjeskift}" for linje in [overskrift, *rader]).encode(koding)


def serie(innhold: bytes, ar: int = AR) -> list[tuple[Uke, Decimal | None]]:
    """Serien i fila, som (uke, verdi). Fila skal gi ett anlegg uten info og ingen feil."""
    anlegg, feil = les(innhold, ar)
    assert feil == []
    assert [info for info, _ in anlegg] == [AnleggInfo()]
    return [(telling.uke, telling.verdi) for telling in anlegg[0][1].tellinger]


def feil(innhold: bytes, ar: int = AR) -> list[Feil]:
    return les(innhold, ar)[1]


def kolonnefeil(*meldinger: str) -> list[Feil]:
    """Feilene i overskriften, med setningen om hva kolonnene må hete."""
    return [Feil(None, f"{melding} Kolonnene må hete år, uke og voksne_hunnlus.") for melding in meldinger]


def desimalkomma(rad: int, vist: str = "0,3", riktig: str = "0.3") -> Feil:
    return Feil.i_rad(rad, f"«{vist}» – fila bruker komma som skilletegn, så tallet må ha desimalpunktum ({riktig}).")


# Matrisen i specen


def test_prd_eksempelet_gir_serien():
    assert serie(fil(*PRD)) == PRD_SERIE


def test_store_bokstaver_bom_og_crlf_gir_samme_serie():
    innhold = fil(*PRD, overskrift="\ufeffÅR,Uke,Voksne_Hunnlus", linjeskift="\r\n")
    assert innhold.startswith(b"\xef\xbb\xbf")
    assert serie(innhold) == PRD_SERIE


def test_windows_1252_gir_samme_serie():
    innhold = fil(*PRD, koding="cp1252")
    assert innhold.startswith(b"\xe5r,")
    assert serie(innhold) == PRD_SERIE


def test_ekstra_kolonne_gir_feil_og_ingen_rader_leses():
    rader = [f'{linje},"telt, men sent"' for linje in PRD]
    assert les(fil(*rader, overskrift=f"{OVERSKRIFT},merknad"), AR) == (
        [],
        kolonnefeil("Fila har kolonnen «merknad»."),
    )


def test_desimalkomma_med_en_ekstra_kolonne_gir_ingen_tellinger():
    # Funn G1: 0,3 uten anførselstegn ble 0 i voksne_hunnlus og 3 i merknad, uten feil.
    assert les(fil("2026,30,0,3", overskrift=f"{OVERSKRIFT},merknad"), AR) == (
        [],
        kolonnefeil("Fila har kolonnen «merknad»."),
    )


def test_semikolon_er_ukjent_format():
    assert les(fil("2026;30;0,3", overskrift="år;uke;voksne_hunnlus"), AR) == UKJENT


@pytest.mark.parametrize("rad", ["2026,34,0,3", '2026,34,"0,3"'])
def test_desimalkomma_med_og_uten_anforselstegn_gir_meldingen(rad):
    assert feil(fil(*PRD, rad)) == [desimalkomma(6)]


def test_tom_fil_er_ukjent_format():
    assert les(b"", AR) == UKJENT


def test_bare_overskrift_gir_ingen_anlegg_og_ingen_feil():
    # Opplastingen gjør dette om til «Fila har ingen rader med lusetall.».
    assert les(fil(), AR) == ([], [])


# Format og tegnkode


def test_kolonnene_kan_staa_i_annen_rekkefolge_og_ha_mellomrom_rundt():
    rader = [",".join(reversed(linje.split(","))) for linje in PRD]
    assert serie(fil(*rader, overskrift=" Voksne_hunnlus , UKE , År ")) == PRD_SERIE


def test_aa_skrevet_som_a_med_ring_er_samme_kolonnenavn():
    overskrift = "a\u030ar,uke,voksne_hunnlus"
    assert not unicodedata.is_normalized("NFC", overskrift)
    assert serie(fil(*PRD, overskrift=overskrift)) == PRD_SERIE


def test_gyldig_utf8_leses_som_utf8_og_ikke_som_windows_1252():
    # «år» i UTF-8 er «Ã¥r» i Windows-1252, og da ville kolonnen mangle.
    assert serie(fil(*PRD).replace(b"\n", b"\r\n")) == PRD_SERIE


def test_linjeskift_med_bare_cr_godtas():
    assert serie(fil(*PRD, linjeskift="\r")) == PRD_SERIE


@pytest.mark.parametrize(
    "innhold",
    [
        # 0x81 finnes verken i UTF-8 alene eller i Windows-1252.
        fil(*PRD) + b"\x81",
        fil(*PRD) + b"\x00",
        "år,uke,voksne_hunnlus\n".encode("utf-16"),
    ],
)
def test_bytes_som_ikke_er_tekst_er_ukjent_format(innhold):
    assert les(innhold, AR) == UKJENT


@pytest.mark.parametrize(
    "overskrift",
    ["år", "år uke voksne_hunnlus", "år,uke;voksne_hunnlus", "", "år\tuke\tvoksne_hunnlus"],
)
def test_overskrift_uten_komma_eller_med_semikolon_er_ukjent_format(overskrift):
    assert les(fil(*PRD, overskrift=overskrift), AR) == UKJENT


def test_formatet_finnes_ut_fra_overskriftsraden():
    # Første linje er tom, så overskriftsraden har ikke komma.
    assert les(b"\n" + fil(*PRD), AR) == UKJENT
    # Semikolon i en rad under overskriften gjør ikke fila til norsk CSV.
    assert feil(fil("2026,30,0;3")) == [Feil(2, "Rad 2: lusetallet «0;3» er ikke et tall.")]


def test_anforselstegn_som_ikke_lukkes_er_ukjent_format():
    assert les(fil(*PRD, '2026,34,"0.3'), AR) == UKJENT


def test_verdi_over_feltgrensen_i_csv_er_ukjent_format():
    assert les(fil(f"2026,30,{'1' * (std_csv.field_size_limit() + 1)}"), AR) == UKJENT


# Kolonner


def test_hver_manglende_og_hver_annen_kolonne_gir_sin_feil():
    assert les(fil("x,y", overskrift="merknad,annet"), AR) == (
        [],
        kolonnefeil(
            "Fila mangler kolonnen «år».",
            "Fila mangler kolonnen «uke».",
            "Fila mangler kolonnen «voksne_hunnlus».",
            "Fila har kolonnen «merknad».",
            "Fila har kolonnen «annet».",
        ),
    )


def test_manglende_voksne_hunnlus_gir_meldingen_fra_epicen():
    assert feil(fil("2026,30", overskrift="år,uke")) == [
        Feil(None, "Fila mangler kolonnen «voksne_hunnlus». Kolonnene må hete år, uke og voksne_hunnlus.")
    ]


def test_kolonnenavnet_maa_vaere_helt_likt():
    assert feil(fil("2026,30,0.1", overskrift="aar,uke,voksne hunnlus")) == kolonnefeil(
        "Fila mangler kolonnen «år».",
        "Fila mangler kolonnen «voksne_hunnlus».",
        "Fila har kolonnen «aar».",
        "Fila har kolonnen «voksne hunnlus».",
    )


def test_en_annen_kolonne_staar_med_navnet_fra_fila_uten_mellomrom_rundt():
    assert feil(fil("2026,30,0.1,x", overskrift=f"{OVERSKRIFT}, Merknad ")) == kolonnefeil(
        "Fila har kolonnen «Merknad»."
    )


@pytest.mark.parametrize(
    "overskrift", [f"{OVERSKRIFT},", "år,,uke,voksne_hunnlus", f'{OVERSKRIFT}," "', f"{OVERSKRIFT},,"]
)
def test_kolonne_uten_navn_gir_feil_ogsaa_komma_paa_slutten(overskrift):
    assert les(fil("2026,30,0.1,", overskrift=overskrift), AR) == ([], kolonnefeil("Fila har en kolonne uten navn."))


@pytest.mark.parametrize("overskrift", [f"{OVERSKRIFT},uke", f"{OVERSKRIFT},UKE", "uke,år,uke,voksne_hunnlus"])
def test_kolonne_flere_ganger_gir_feil(overskrift):
    assert les(fil("2026,30,0.1,30", overskrift=overskrift), AR) == (
        [],
        kolonnefeil("Fila har kolonnen «uke» flere ganger."),
    )


def test_manglende_kolonner_foerst_og_saa_resten_i_rekkefolgen_i_overskriften_en_gang_hver():
    overskrift = "merknad,uke,,voksne_hunnlus,uke,,merknad,annet,Uke"
    assert feil(fil("x", overskrift=overskrift)) == kolonnefeil(
        "Fila mangler kolonnen «år».",
        "Fila har kolonnen «merknad».",
        "Fila har en kolonne uten navn.",
        "Fila har kolonnen «uke» flere ganger.",
        "Fila har kolonnen «annet».",
    )


# Rader


def test_tomme_rader_hoppes_over_men_telles():
    innhold = fil("2026,30,0.1", "", ",,", " , , ", "2026,31,abc")
    assert feil(innhold) == [Feil(6, "Rad 6: lusetallet «abc» er ikke et tall.")]
    assert serie(fil("", "2026,30,0.1", ",,")) == [(Uke(2026, 30), Decimal("0.10"))]


def test_en_verdi_over_flere_linjer_er_en_rad():
    rader = ['2026,30,"0.1\n"', "2026,31,abc"]
    assert feil(fil(*rader)) == [Feil(3, "Rad 3: lusetallet «abc» er ikke et tall.")]


def test_manglende_verdier_paa_slutten_er_tomme():
    assert serie(fil("2026,30")) == [(Uke(2026, 30), None)]
    assert feil(fil("2026")) == [Feil(2, "Rad 2: «uke» mangler.")]


def test_tom_voksne_hunnlus_er_uke_uten_telling():
    assert serie(fil("2026,30,", "2026,31,  ")) == [(Uke(2026, 30), None), (Uke(2026, 31), None)]


def test_radene_sorteres_paa_uke():
    assert serie(fil(*reversed(PRD))) == PRD_SERIE


def test_en_rad_med_feil_kommer_ikke_med_og_alle_radene_med_feil_meldes():
    anlegg, funnet = les(fil("2026,30,0.1", "2026,31,abc", "2026,32,0.2", "2026,54,0.1"), AR)
    assert funnet == [
        Feil(3, "Rad 3: lusetallet «abc» er ikke et tall."),
        Feil(5, "Rad 5: uke 54 finnes ikke. Uke må være 1–53."),
    ]
    assert [t.uke for t in anlegg[0][1].tellinger] == [Uke(2026, 30), Uke(2026, 32)]


# År og uke (FR24, samme ordlyd som for Excel)


@pytest.mark.parametrize(
    ("rad", "melding"),
    [
        (",30,0.1", "«år» mangler."),
        ("2026,,0.1", "«uke» mangler."),
        ("2026.0,30,0.1", "«år» må være et heltall, ikke «2026.0»."),
        ("2026,tretti,0.1", "«uke» må være et heltall, ikke «tretti»."),
        ("2026,3 0,0.1", "«uke» må være et heltall, ikke «3 0»."),
        ("1999,30,0.1", "året 1999 er utenfor 2000–2026."),
        ("2027,1,0.1", "året 2027 er utenfor 2000–2026."),
        ("-2026,1,0.1", "året -2026 er utenfor 2000–2026."),
        ("2026,0,0.1", "uke 0 finnes ikke. Uke må være 1–53."),
        ("2026,54,0.1", "uke 54 finnes ikke. Uke må være 1–53."),
        ("2025,53,0.1", "2025 har ikke uke 53."),
    ],
)
def test_feil_i_aar_og_uke(rad, melding):
    assert feil(fil(rad)) == [Feil.i_rad(2, melding)]


def test_aar_og_uke_kan_ha_mellomrom_og_fortegn():
    assert serie(fil(" 2026 ,+30,0.1")) == [(Uke(2026, 30), Decimal("0.10"))]


def test_uke_53_i_et_aar_som_har_den():
    assert serie(fil("2026,53,0.1")) == [(Uke(2026, 53), Decimal("0.10"))]


def test_aar_utenfor_og_uke_utenfor_meldes_sammen():
    assert feil(fil("1999,54,0.1")) == [
        Feil(2, "Rad 2: året 1999 er utenfor 2000–2026."),
        Feil(2, "Rad 2: uke 54 finnes ikke. Uke må være 1–53."),
    ]


def test_aarsgrensen_kommer_fra_inneverende_aar():
    assert feil(fil("2027,1,0.1"), 2026) == [Feil(2, "Rad 2: året 2027 er utenfor 2000–2026.")]
    assert feil(fil("2027,1,0.1"), 2027) == []


def test_aar_med_over_4300_sifre_er_ikke_et_heltall():
    # Python gjør ikke så lang tekst om til int. Raden gir feil i stedet for unntak.
    langt = "9" * 5000
    assert feil(fil(f"{langt},30,0.1")) == [Feil(2, f"Rad 2: «år» må være et heltall, ikke «{langt}».")]


# Lusetall


@pytest.mark.parametrize(
    ("tekst", "verdi"),
    [
        ("0.3", Decimal("0.30")),
        ("3", Decimal("3.00")),
        (".3", Decimal("0.30")),
        ("3.", Decimal("3.00")),
        ("+0.3", Decimal("0.30")),
        (" 0.3 ", Decimal("0.30")),
        ('"0.3"', Decimal("0.30")),
        ("0", Decimal("0.00")),
        ("-0", Decimal("0.00")),
        # Avrundes med halvdeler opp fra teksten, ikke fra et flyttall.
        ("0.145", Decimal("0.15")),
        ("0.125", Decimal("0.13")),
    ],
)
def test_lusetall_med_desimalpunktum(tekst, verdi):
    assert serie(fil(f"2026,30,{tekst}")) == [(Uke(2026, 30), verdi)]


@pytest.mark.parametrize(
    "tekst", ["abc", "NaN", "nan", "inf", "-Infinity", "1e5", "1E-2", "0.3.1", "0x1", "1_000", "½", "٣", "--1"]
)
def test_lusetall_som_ikke_er_et_tall(tekst):
    assert feil(fil(f"2026,30,{tekst}")) == [Feil(2, f"Rad 2: lusetallet «{tekst}» er ikke et tall.")]


def test_negativt_lusetall_staar_som_i_fila():
    assert feil(fil("2026,30,-0.2")) == [Feil(2, "Rad 2: lusetallet «-0.2» er negativt.")]


def test_for_stort_lusetall():
    stort = "1" + "0" * 20
    assert feil(fil(f"2026,30,{stort}")) == [Feil(2, f"Rad 2: lusetallet «{stort}» er for stort.")]
    assert serie(fil(f"2026,30,{'9' * 20}")) == [(Uke(2026, 30), Decimal("9" * 20 + ".00"))]


# Desimalkomma og for mange verdier


@pytest.mark.parametrize(
    ("rad", "vist", "riktig"),
    [
        ("2026,30,0,25", "0,25", "0.25"),
        ('2026,30,"-0,2"', "-0,2", "-0.2"),
        ('2026,30," 1,5 "', "1,5", "1.5"),
        ("2026,30, 0,3 ", "0,3", "0.3"),
    ],
)
def test_desimalkomma_viser_tallet_og_hvordan_det_skal_skrives(rad, vist, riktig):
    assert feil(fil(rad)) == [desimalkomma(2, vist, riktig)]


def test_mellomrom_foer_anforselstegn_gir_meldingen_for_desimalkomma():
    # Funn ECH3: uten skipinitialspace ble « "0,3"» to verdier, «"0» og «3"», med to feil.
    assert feil(fil('2026,30, "0,3"')) == [desimalkomma(2)]
    assert serie(fil('2026, "30", "0.3"')) == [(Uke(2026, 30), Decimal("0.30"))]


def test_desimalkomma_i_anforselstegn_kjennes_igjen_ogsaa_naar_kolonnen_ikke_er_sist():
    overskrift = "voksne_hunnlus,år,uke"
    assert feil(fil('"0,3",2026,30', overskrift=overskrift)) == [desimalkomma(2)]


def test_desimalkomma_uten_anforselstegn_naar_kolonnen_ikke_er_sist_er_for_mange_verdier():
    # Verdiene er forskjøvet, så Marin kan ikke vite at 0,3 var ment som ett tall.
    assert feil(fil("2026,0,3,30", overskrift="år,voksne_hunnlus,uke")) == [
        Feil(2, "Rad 2: raden har 4 verdier, men overskriften har 3 kolonner.")
    ]


def test_for_mange_verdier():
    assert feil(fil("2026,30,0.3,ja")) == [Feil(2, "Rad 2: raden har 4 verdier, men overskriften har 3 kolonner.")]
    assert feil(fil("2026,30,0.3,")) == [Feil(2, "Rad 2: raden har 4 verdier, men overskriften har 3 kolonner.")]
    assert feil(fil("2026,30,0.3,1,2")) == [Feil(2, "Rad 2: raden har 5 verdier, men overskriften har 3 kolonner.")]


def test_desimalkomma_eller_for_mange_verdier_meldes_foerst_og_saa_resten_av_raden():
    assert feil(fil("1999,30,0,3")) == [desimalkomma(2), Feil(2, "Rad 2: året 1999 er utenfor 2000–2026.")]
    assert feil(fil('2026,54,"0,3"')) == [desimalkomma(2), Feil(2, "Rad 2: uke 54 finnes ikke. Uke må være 1–53.")]
    assert feil(fil("2026,54,-0.3,ja")) == [
        Feil(2, "Rad 2: raden har 4 verdier, men overskriften har 3 kolonner."),
        Feil(2, "Rad 2: uke 54 finnes ikke. Uke må være 1–53."),
        Feil(2, "Rad 2: lusetallet «-0.3» er negativt."),
    ]


def test_to_verdier_som_ikke_er_et_desimaltall_er_for_mange_verdier():
    assert feil(fil("2026,30,0,x")) == [Feil(2, "Rad 2: raden har 4 verdier, men overskriften har 3 kolonner.")]
    assert feil(fil("2026,30,,3")) == [Feil(2, "Rad 2: raden har 4 verdier, men overskriften har 3 kolonner.")]
    # 0,3 kjennes bare igjen når raden har nøyaktig én verdi for mye.
    assert feil(fil("2026,30,0,3,5")) == [Feil(2, "Rad 2: raden har 5 verdier, men overskriften har 3 kolonner.")]


# Duplikater


def test_samme_uke_to_ganger_gir_feil_med_den_forste_raden():
    rader = ["2026,33,0.1", "2026,34,0.1", "2026,35,0.1", "2026,34,0.2", "2026,34,0.3"]
    assert feil(fil(*rader)) == [
        Feil(5, "Rad 5: uke 34, 2026 finnes allerede i rad 3."),
        Feil(6, "Rad 6: uke 34, 2026 finnes allerede i rad 3."),
    ]


def test_samme_uke_i_ulike_aar_er_ikke_duplikat():
    assert serie(fil("2025,34,0.1", "2026,34,0.2")) == [
        (Uke(2025, 34), Decimal("0.10")),
        (Uke(2026, 34), Decimal("0.20")),
    ]


def test_duplikat_meldes_ogsaa_naar_den_forste_raden_har_feil_i_lusetallet():
    assert feil(fil("2026,34,abc", "2026,34,0.1")) == [
        Feil(2, "Rad 2: lusetallet «abc» er ikke et tall."),
        Feil(3, "Rad 3: uke 34, 2026 finnes allerede i rad 2."),
    ]


# Argumenter


@pytest.mark.parametrize("innhold", ["tekst", bytearray(b"x"), None])
def test_innhold_maa_vaere_bytes(innhold):
    with pytest.raises(TypeError):
        les(innhold, AR)


@pytest.mark.parametrize("ar", [None, "2026", 2026.0, True])
def test_inneverende_aar_maa_vaere_heltall(ar):
    with pytest.raises(TypeError):
        les(fil(*PRD), ar)
