"""Leser backtest.json, resultatet av backtesten i pakken (FR19, AD-10).

`marin.backtest` skriver fila, og API-et leser den med `last()` ved oppstart. Formatet står
i `marin.kjerne.treffsikkerhet.Backtestresultat`. Mangler fila eller er den ugyldig, skal
appen starte likevel, og usikkerhetsteksten er da uten tall.
"""

import sys
from importlib.resources import files

from marin.kjerne.treffsikkerhet import Backtestresultat


def last() -> Backtestresultat | None:
    """Leser backtest.json fra pakken (backend/src/marin/data/), aldri fra arbeidsmappa.

    Gir None og skriver én advarsel til stderr når fila mangler, ikke kan leses eller ikke
    er gyldig.
    """
    try:
        tekst = files("marin").joinpath("data", "backtest.json").read_text(encoding="utf-8")
        return Backtestresultat.fra_json(tekst)
    except (OSError, ValueError) as feil:
        # ValueError dekker også bytes som ikke er UTF-8, og tekst som ikke er JSON.
        print(
            f"Advarsel: kan ikke bruke backtest.json, så usikkerhetsteksten vises uten tall. {feil}",
            file=sys.stderr,
        )
        return None
