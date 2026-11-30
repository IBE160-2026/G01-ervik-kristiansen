"""Hjelp til testene: serier av lusetall og tellingene i fasiten T5, T6 og T8–T12.

Tellingene i T5, T6, T8, T10, T11 og T12 er hentet fra den kontrollerte håndregningen i
_bmad-output/planning-artifacts/briefs/brief-Marin-2026-09-17/a4-handkontroll.md. T7 har
T5-tellingene. T9 følger R6 i briefen (telling bare i uke t − 2 og t), med verdier valgt i
testene. Testene av trenden, statusen, tabellen og grafen bruker dem, og
test_api_prognose.py sjekker at tests/data/api_t5_t12.json har de samme, så fasiten står
ett sted.
"""

from decimal import Decimal

from marin.kjerne.modeller import Serie, Telling, Uke
from marin.kjerne.uker import pluss


def lag_serie(par: list[tuple[Uke, str | None]]) -> Serie:
    """En serie av (uke, verdi), der verdien er tekst eller None for en uke uten telling."""
    return Serie(Telling(uke, None if verdi is None else Decimal(verdi)) for uke, verdi in par)


def fortlopende(start: Uke, *verdier: str | None) -> list[tuple[Uke, str | None]]:
    """Verdiene i påfølgende uker fra og med `start`."""
    return [(pluss(start, i), verdi) for i, verdi in enumerate(verdier)]


T5 = fortlopende(Uke(2026, 30), "0.06", "0.12", "0.18", "0.24", "0.30")
T6 = fortlopende(Uke(2026, 10), "0.10", "0.12", "0.14", "0.16", "0.18")
T8 = [(Uke(2026, 36), "0.20"), (Uke(2026, 38), "0.28"), (Uke(2026, 40), "0.36")]
T9 = [(Uke(2026, 38), "0.20"), (Uke(2026, 40), "0.30")]
T10 = fortlopende(Uke(2026, 36), "0.20", None, "0.28", None, "0.36", None, None)
"""T8-tellingene, med ukene uten telling til og med uke 42 som rader uten verdi."""
T11 = [(Uke(2026, 29), "0.30"), (Uke(2026, 30), "0.60")]
T12 = fortlopende(Uke(2025, 50), "0.30", "0.34", "0.38", "0.42", "0.46")

T5_MED_UKE_36 = [*T5, (Uke(2026, 36), "0.90")]
"""T5 med en telling etter analyseuka 34 (FR8)."""
FLAT = fortlopende(Uke(2026, 36), "0.10", "0.10", "0.10", "0.10", "0.10")
FALLENDE = fortlopende(Uke(2026, 36), "0.40", "0.30", "0.20", "0.10", "0.00")
"""Grønn, med stigning −0,10. Estimatet er under 0 fra uke 41."""
