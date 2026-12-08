"""Lager testfilene for opplasting i tests/data/opplasting/ (NFR10, Story 3.2).

Kjøres med `uv run python tests/lag_opplastingsfiler.py` i backend/. Filene committes, så
testmappa har én fil per feiltype og én gyldig fil med flere anlegg. Innholdet står her i
kode. En ny kjøring gir samme innhold, men andre bytes, fordi xlsx har tidsstempel.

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
