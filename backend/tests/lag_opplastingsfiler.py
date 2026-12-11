"""Lager testfilene for opplasting i tests/data/opplasting/ (NFR10, Story 3.2 og 3.5).

Kjøres med `uv run python tests/lag_opplastingsfiler.py` i backend/. Filene committes, så
testmappa har én fil per feiltype og per godkjent variant: for Excel én gyldig fil med flere
anlegg, og for CSV PRD-eksempelet i UTF-8, UTF-8 med BOM og CRLF, og Windows-1252. Innholdet
står her i kode. En ny kjøring gir samme innhold, men andre bytes for xlsx, fordi xlsx har
tidsstempel. CSV-filene blir byte for byte like, og `.gitattributes` hindrer git i å bytte
linjeskiftene i dem.

Fila over 4 MB og fila over 1 MB lages i testene, så de ikke ligger i repoet.
"""

import sys
from pathlib import Path

from hjelp_xlsx import KOLONNER, lag_xlsx, rad

MAPPE = Path(__file__).parent / "data" / "opplasting"


def _gyldige(antall: int) -> list[dict]:
    """Gyldige rader for anlegg 10001 fra 2026 uke 1, så feilen kommer i rad antall + 2."""
    return [rad(nr=10001, ar=2026, uke=uke, lus=0.1) for uke in range(1, antall + 1)]


GYLDIG = [
    # Trøndelag (sør). Uke 1, 2026 mangler, og 2025 uke 52 er uten telling.
    rad(nr=10001, ar=2025, uke=50, lus=0.12, navn="Testvik", kommune="HITRA", fylke="Trøndelag"),
    rad(nr=10001, ar=2025, uke=51, lus=0.2, navn="Testvik", kommune="HITRA", fylke="Trøndelag"),
    rad(nr=10001, ar=2025, uke=52, navn="Testvik", kommune="HITRA", fylke="Trøndelag"),
    rad(nr=10001, ar=2026, uke=2, lus=0.31, navn="Testvik", kommune="HITRA", fylke="Trøndelag"),
    # Troms (nord), med radene baklengs.
    rad(nr=10002, ar=2026, uke=42, lus=0.4, navn="Nordvik", kommune="TROMSØ", fylke="Troms"),
    rad(nr=10002, ar=2026, uke=41, lus=0.35, navn="Nordvik", kommune="TROMSØ", fylke="Troms"),
    rad(nr=10002, ar=2026, uke=40, lus=0.3, navn="Nordvik", kommune="TROMSØ", fylke="Troms"),
    # Uten fylke, så brukeren må velge område.
    rad(nr=10003, ar=2026, uke=40, lus=0.05, navn="Ukjentvik"),
    rad(nr=10003, ar=2026, uke=41, lus=0.07, navn="Ukjentvik"),
]

OVERSKRIFT = "år,uke,voksne_hunnlus"


def lag_csv(rader: list[str], overskrift: str = OVERSKRIFT, linjeskift: str = "\n", koding: str = "utf-8") -> bytes:
    """CSV-bytes med overskriften som rad 1 og linjeskift etter hver rad, også den siste."""
    return "".join(f"{linje}{linjeskift}" for linje in [overskrift, *rader]).encode(koding)


def _gyldige_csv(antall: int) -> list[str]:
    """Gyldige rader fra 2026 uke 1, så feilen kommer i rad antall + 2, som for Excel."""
    return [f"2026,{uke},0.1" for uke in range(1, antall + 1)]


PRD = ["2026,30,0.06", "2026,31,0.12", "2026,32,", "2026,33,0.24"]
"""CSV-eksempelet i PRD kap. 7: 0,06, 0,12, ikke telt og 0,24 i uke 30–33, 2026."""

FILER: dict[str, bytes] = {
    "gyldig_tre_anlegg.xlsx": lag_xlsx(GYLDIG),
    "ukjent_format.txt": "Dette er ikke et Excel-uttrekk.\n".encode("utf-8"),
    "uten_ark.xlsx": lag_xlsx(_gyldige(2), ark="Ark1"),
    "mangler_kolonne.xlsx": lag_xlsx(_gyldige(2), kolonner=[k for k in KOLONNER if k != "Voksne hunnlus"]),
    "ingen_rader.xlsx": lag_xlsx([]),
    "ar_utenfor.xlsx": lag_xlsx([*_gyldige(2), rad(nr=10001, ar=1999, uke=10, lus=0.1)]),
    "uke_utenfor.xlsx": lag_xlsx([*_gyldige(3), rad(nr=10001, ar=2026, uke=54, lus=0.1)]),
    "uke_53.xlsx": lag_xlsx([*_gyldige(3), rad(nr=10001, ar=2025, uke=53, lus=0.1)]),
    "ikke_tall.xlsx": lag_xlsx([*_gyldige(5), rad(nr=10001, ar=2026, uke=30, lus="abc")]),
    "negativt_lusetall.xlsx": lag_xlsx([*_gyldige(5), rad(nr=10001, ar=2026, uke=30, lus=-0.2)]),
    "duplikat.xlsx": lag_xlsx(
        [
            *_gyldige(4),
            rad(nr=10001, ar=2026, uke=34, lus=0.1),
            rad(nr=10001, ar=2026, uke=35, lus=0.1),
            rad(nr=10001, ar=2026, uke=36, lus=0.1),
            rad(nr=10001, ar=2026, uke=34, lus=0.2),
        ]
    ),
    # CSV med komma (Story 3.5). De gyldige filene gir samme serie.
    "gyldig_utf8.csv": lag_csv(PRD),
    "gyldig_utf8_bom_crlf.csv": lag_csv(PRD, overskrift="\ufeffÅR,Uke,Voksne_Hunnlus", linjeskift="\r\n"),
    "gyldig_windows_1252.csv": lag_csv(PRD, koding="cp1252"),
    "tom.csv": b"",
    # Bare de tre kolonnene er lov (avgjort 2026-12-11). Med en ekstra kolonne ble 0,3 uten
    # anførselstegn til 0 i voksne_hunnlus og 3 i merknad, uten feil.
    "annen_kolonne.csv": lag_csv(
        [*(f'{linje},"telt av Kari, før kl. 10"' for linje in PRD), "2026,34,0,3"], overskrift=f"{OVERSKRIFT},merknad"
    ),
    "kolonne_uten_navn.csv": lag_csv([f"{linje}," for linje in PRD], overskrift=f"{OVERSKRIFT},"),
    "kolonne_flere_ganger.csv": lag_csv(
        [f"{linje},{linje.split(',')[1]}" for linje in PRD], overskrift=f"{OVERSKRIFT},uke"
    ),
    # Samme fil i norsk format, som i PRD-en. Story 3.6 er ikke bygd, så den er ukjent format.
    "semikolon.csv": lag_csv(
        [linje.replace(",", ";").replace(".", ",") for linje in PRD], overskrift="år;uke;voksne_hunnlus"
    ),
    "mangler_kolonne.csv": lag_csv(["2026,30", "2026,31"], overskrift="år,uke"),
    "ingen_rader.csv": lag_csv([]),
    "ar_utenfor.csv": lag_csv([*_gyldige_csv(2), "1999,10,0.1"]),
    "uke_utenfor.csv": lag_csv([*_gyldige_csv(3), "2026,54,0.1"]),
    "uke_53.csv": lag_csv([*_gyldige_csv(3), "2025,53,0.1"]),
    "ikke_tall.csv": lag_csv([*_gyldige_csv(5), "2026,30,abc"]),
    "negativt_lusetall.csv": lag_csv([*_gyldige_csv(5), "2026,30,-0.2"]),
    "desimalkomma.csv": lag_csv([*_gyldige_csv(5), "2026,30,0,3"]),
    "desimalkomma_anforselstegn.csv": lag_csv([*_gyldige_csv(5), '2026,30,"0,3"']),
    "for_mange_verdier.csv": lag_csv([*_gyldige_csv(3), "2026,30,0.3,ja"]),
    "duplikat.csv": lag_csv([*_gyldige_csv(4), "2026,34,0.1", "2026,35,0.1", "2026,36,0.1", "2026,34,0.2"]),
}
"""Filnavn → innhold. Testene har sin egen fasit for hva hver fil skal gi."""


def main() -> int:
    MAPPE.mkdir(parents=True, exist_ok=True)
    for navn, innhold in FILER.items():
        (MAPPE / navn).write_bytes(innhold)
    print(f"Skrev {len(FILER)} filer i {MAPPE}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
