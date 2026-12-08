"""De forklarende tekstene på detaljsiden (FR15a, FR19, FR20, AD-2).

Malene står i EXPERIENCE.md (Voice and Tone), og frontend viser tekstene uendret:

- `forklaring` er teksten under statusen. Den sier hva statusen betyr, eller hvorfor det ikke
  finnes noen prognose. Varsel og følg med har egne setninger når trenden ikke stiger.
- `tekstoppsummering` står under grafen og sier det samme som grafen. Den lages av tabellen
  og grafen i svaret (`marin.kjerne.detalj`), så tallene aldri er andre enn de som vises.
- `usikkerhetstekst` sier hvor sikker prognosen er, med tall fra backtesten.

`omradetekst` står ikke på detaljsiden, men på opplastingssiden, for en Excel-fil med kjent
fylke (FR23).

Lusetall skrives med `format_lus` og grenser med `format_grense`. Uker skrives med
`format_uke_i_tekst`, så året er med bare når det er et annet enn analyseukas. Unntaket er
de målte ukene først i tekstoppsummeringen, der året alltid er med.
"""

from collections.abc import Sequence
from itertools import groupby
from typing import Final

from marin.kjerne.detalj import Graf, Tabellrad, tabell
from marin.kjerne.formatering import format_grense, format_lus, format_uke, format_uke_i_tekst
from marin.kjerne.konstanter import FORSTE_UKE, HORISONT, MINSTE_TELLINGER, SISTE_UKE, VINDU
from marin.kjerne.lusegrense import er_brudd, grense
from marin.kjerne.modeller import Serie, Uke
from marin.kjerne.omrade import Omrade
from marin.kjerne.status import Arsak, Vurdering
from marin.kjerne.treffsikkerhet import Backtestresultat, hele_prosent
from marin.kjerne.trend import Trend, vindu
from marin.kjerne.uker import pluss

_KRYSSING: Final = frozenset({Arsak.VARSEL, Arsak.FOLG_MED})
"""Årsakene med estimert uke."""

_PROGNOSE: Final = _KRYSSING | {Arsak.INGEN_KRYSSING}
"""Årsakene med trendlinje."""

_GRUNNTEKST: Final = "Prognosen er en enkel trendberegning, ikke en garanti."
"""Første setning i usikkerhetsteksten, og hele teksten når det ikke finnes en backtest."""

_TIDLIG_INDIKATOR: Final = (
    "Rød status betyr at du bør følge ekstra med, ikke at grensen helt sikkert brytes."
)
"""Setningen som kommer med når presisjonen er under 20 % (reaksjonen på M1-C i PRD-en)."""


def forklaring(serie: Serie, omrade: Omrade | str, analyseuke: Uke, vurdering: Vurdering) -> str:
    """Teksten under statusen (FR15a, FR20). Retningsordet følger fortegnet på trendlinja.

    `vurdering` skal være `vurder` av den samme serien, det samme området og den samme
    analyseuka. Ved varsel og følg med er grensen i teksten grensen i den estimerte uka, og
    ved brudd nå er den grensen i analyseuka. Når trenden faller eller er flat, sier teksten
    hvorfor den likevel når grensen: linja er alt over den, eller grensen settes ned.
    """
    _sjekk("serie", serie, Serie)
    _sjekk("omrade", omrade, str)
    _sjekk("analyseuke", analyseuke, Uke)
    _sjekk("vurdering", vurdering, Vurdering)

    match vurdering.arsak:
        case Arsak.VARSEL | Arsak.FOLG_MED:
            return _ventet_kryssing(omrade, analyseuke, vurdering)
        case Arsak.INGEN_KRYSSING:
            return (
                "Fortsetter trenden fra de siste ukene, holder anlegget seg under grensen "
                f"de neste {HORISONT} ukene."
            )
        case Arsak.BRUDD_NA:
            siste = vurdering.siste_telling
            return (
                f"Siste telling ({format_uke_i_tekst(siste.uke, analyseuke)}) var {format_lus(siste.verdi)}. "
                f"Det er på eller over grensen på {format_grense(grense(omrade, analyseuke))} som gjelder denne uka."
            )
        case Arsak.FOR_LITE_DATA:
            antall = len(vindu(serie, analyseuke))
            telt = f"Bare {antall}" if antall else "Ingen"
            return (
                f"{telt} av de siste {VINDU} ukene har telling. Marin trenger minst {MINSTE_TELLINGER} "
                "tellinger for å lage en prognose."
            )
        case Arsak.INGEN_NY_TELLING:
            siste_uke = format_uke_i_tekst(vurdering.siste_telling.uke, analyseuke)
            if _ingen_er_telt(tabell(serie, analyseuke, vurdering)):
                vises = f"Ingen av de {VINDU} ukene før analyseuka har telling, så grafen viser bare grensen."
            else:
                vises = "Grafen og tabellen viser målte tall og grensen."
            return (
                f"Siste telling er fra {siste_uke}, mer enn én uke før analyseuka. Da lager Marin ingen "
                f"prognose. {vises}"
            )
        case Arsak.UKJENT_OMRADE:
            return (
                "Anlegget mangler fylke i datagrunnlaget. Da vet ikke Marin hvilken lusegrense som gjelder, "
                "og lager ingen prognose."
            )


def tekstoppsummering(
    rader: Sequence[Tabellrad], graf: Graf, analyseuke: Uke, vurdering: Vurdering
) -> str:
    """Teksten under grafen: det samme som grafen viser, skrevet ut (UX-DR30).

    `rader` og `graf` skal være `tabell` og `graf` av `vurdering`, med den samme analyseuka.
    De målte ukene er ukene i tabellen, grensen gjelder ukene i grafen, og trenden er
    ukene etter analyseuka, også når siste telling er fra uka før. Ved brudd nå er
    grensen per uke med bare når den endres i grafen. Uten kryssing sier teksten hvilken uke
    linja kom under grensen når den har vært på eller over den.
    """
    _sjekk("graf", graf, Graf)
    _sjekk("analyseuke", analyseuke, Uke)
    _sjekk("vurdering", vurdering, Vurdering)

    arsak = vurdering.arsak
    siste = vurdering.siste_telling
    setninger = [_malt(rader)]
    if siste is not None and arsak is not Arsak.FOR_LITE_DATA:
        setning = f"Siste telling {format_lus(siste.verdi)} i {format_uke_i_tekst(siste.uke, analyseuke)}"
        if arsak is Arsak.BRUDD_NA:
            grenser = {punkt.uke: punkt.grense for punkt in graf.punkter}
            setning += f", som er på eller over grensen på {format_grense(grenser[analyseuke])}"
            if grenser[siste.uke] != grenser[analyseuke]:
                setning += f" i {format_uke_i_tekst(analyseuke, analyseuke)}"
        setninger.append(f"{setning}.")
    if arsak is Arsak.INGEN_NY_TELLING:
        setninger.append(f"Ingen telling i {_fra_uke_til_analyseuka(pluss(siste.uke, 1), analyseuke)}.")
    if arsak in _PROGNOSE:
        setninger.append(_trend(graf, analyseuke))
    if arsak is Arsak.UKJENT_OMRADE:
        setninger.append("Grensen er ukjent fordi anlegget mangler fylke, så grafen viser ingen grenselinje.")
    elif arsak is not Arsak.BRUDD_NA or len({punkt.grense for punkt in graf.punkter}) > 1:
        # Ved brudd nå står grensen i analyseuka alt i teksten, så den er med bare når den endres.
        setninger.append(_grense(graf, analyseuke))
    setninger.append(_slutt(graf, analyseuke, vurdering))
    return " ".join(setninger)


def usikkerhetstekst(resultat: Backtestresultat | None) -> str:
    """Hvor sikker prognosen er, lik for alle anlegg og statuser (FR19).

    `resultat` er det som står i backtest.json. None, når fila mangler eller ikke er gyldig,
    gir bare grunnteksten.
    """
    if resultat is None:
        return _GRUNNTEKST
    _sjekk("resultat", resultat, Backtestresultat)
    setninger = [_GRUNNTEKST]
    # Presisjon under 20 %, regnet eksakt med antallene og ikke med den avrundede andelen.
    if resultat.antall_varsler_med_brudd * 5 < resultat.antall_varsler:
        setninger.append(_TIDLIG_INDIKATOR)
    treffandel = hele_prosent(resultat.antall_treff, resultat.antall_kryssinger)
    presisjon = hele_prosent(resultat.antall_varsler_med_brudd, resultat.antall_varsler)
    setninger.append(
        f"I en test på data fra {FORSTE_UKE.ar}–{SISTE_UKE.ar} varslet Marin rødt 2–4 uker før "
        f"{treffandel} % av bruddene. Av alle røde varsler ble {presisjon} % fulgt av brudd innen 4 uker."
    )
    return " ".join(setninger)


def _ventet_kryssing(omrade: Omrade | str, analyseuke: Uke, vurdering: Vurdering) -> str:
    estimert = vurdering.estimert_uke.uke
    uketekst = format_uke_i_tekst(estimert, analyseuke)
    grensen = grense(omrade, estimert)
    passerer = "passerer anlegget" if vurdering.arsak is Arsak.VARSEL else "kan anlegget passere"
    utvikling = f"Lusetallene {_retning(vurdering.trend)} de siste ukene"
    if vurdering.trend.stigning > 0:
        return (
            f"{utvikling}. Fortsetter trenden, {passerer} grensen på {format_grense(grensen)} i {uketekst}."
        )
    # En trend som ikke stiger, når grensen bare fordi den settes ned, eller fordi linja er på eller
    # over den alt i analyseuka. Det første gjelder når linja i den estimerte uka er under grensen
    # som gjelder i analyseuka.
    if not er_brudd(vurdering.trend.estimat(estimert), grense(omrade, analyseuke)):
        return (
            f"{utvikling}, men grensen settes ned til {format_grense(grensen)} i {uketekst}. "
            f"Fortsetter trenden, {passerer} grensen da."
        )
    return (
        f"{utvikling}, men trenden ligger fortsatt på eller over grensen på {format_grense(grensen)} "
        f"i {uketekst}."
    )


def _retning(trend: Trend) -> str:
    # Stigningen er en eksakt brøk, så 0 er helt flat trend og ikke en avrundet verdi.
    if trend.stigning > 0:
        return "har steget"
    if trend.stigning < 0:
        return "har falt"
    return "har ligget stabilt"


def _ingen_er_telt(rader: Sequence[Tabellrad]) -> bool:
    return all(rad.verdi is None for rad in rader)


def _malt(rader: Sequence[Tabellrad]) -> str:
    forste, siste = rader[0].uke, rader[-1].uke
    if forste.ar == siste.ar:
        ukene = f"uke {forste.uke}–{siste.uke}, {siste.ar}"
    else:
        ukene = f"{format_uke(forste)} til {format_uke(siste)}"
    if _ingen_er_telt(rader):
        return f"Målte lusetall {ukene}: ingen av ukene er telt."
    verdier = ["ikke telt" if rad.verdi is None else format_lus(rad.verdi) for rad in rader]
    return f"Målte lusetall {ukene}: {_liste(verdier)}."


def _fra_uke_til_analyseuka(fra: Uke, analyseuke: Uke) -> str:
    if fra.ar == analyseuke.ar:
        return f"uke {fra.uke}–{analyseuke.uke}"
    return f"{format_uke(fra)} til {format_uke_i_tekst(analyseuke, analyseuke)}"


def _trend(graf: Graf, analyseuke: Uke) -> str:
    estimater = [
        f"{format_lus(punkt.trend)} i {format_uke_i_tekst(punkt.uke, analyseuke)}"
        for punkt in graf.punkter
        if punkt.uke > analyseuke
    ]
    return f"Trenden gir {_liste(estimater)}."


def _grense(graf: Graf, analyseuke: Uke) -> str:
    trinn = []
    for verdi, gruppe in groupby(graf.punkter, key=lambda punkt: punkt.grense):
        ukene = [format_uke_i_tekst(punkt.uke, analyseuke) for punkt in gruppe]
        trinn.append((format_grense(verdi), ukene[0], ukene[-1]))
    if len(trinn) == 1:
        return f"Grensen er {trinn[0][0]} i alle ukene."
    # Det første trinnet har ingen startuke, og det siste har ingen sluttuke.
    deler = []
    for nr, (verdi, forste, siste) in enumerate(trinn):
        fra = "" if nr == 0 else f" fra {forste}"
        til = "" if nr == len(trinn) - 1 else f" til og med {siste}"
        deler.append(f"{verdi}{fra}{til}")
    return f"Grensen er {_liste(deler)}."


def _slutt(graf: Graf, analyseuke: Uke, vurdering: Vurdering) -> str:
    if vurdering.arsak in _KRYSSING:
        return f"Trenden når grensen i {format_uke_i_tekst(vurdering.estimert_uke.uke, analyseuke)}."
    if vurdering.arsak is Arsak.INGEN_KRYSSING:
        # Grafen slutter i analyseuka + 6.
        siste_uke = format_uke_i_tekst(graf.punkter[-1].uke, analyseuke)
        # R2 teller fra uka etter analyseuka, men linja i grafen begynner tidligere.
        over = [punkt.uke for punkt in graf.punkter if er_brudd(punkt.trend, punkt.grense)]
        if over:
            fra = format_uke_i_tekst(pluss(over[-1], 1), analyseuke)
            return f"Trenden er under grensen fra {fra} til {siste_uke}."
        return f"Trenden når ikke grensen innen {siste_uke}."
    if vurdering.arsak is Arsak.FOR_LITE_DATA:
        return "Ingen trendlinje: for få tellinger."
    return "Ingen trendlinje."


_OMRADENAVN: Final = {Omrade.SOR: "sør", Omrade.NORD: "nord"}


def omradetekst(fylke: str, omrade: Omrade) -> str:
    """Området for en opplastet Excel-fil, med fylket først og regelen forklart (FR23, UX-4).

    For eksempel «Område: Trøndelag – grense som for sør». Fylket skrives slik det står i
    fila. Ukjent område har ingen tekst, og da velger brukeren område selv (FR23a).
    """
    _sjekk("fylke", fylke, str)
    _sjekk("omrade", omrade, Omrade)
    if omrade not in _OMRADENAVN:
        raise ValueError("ukjent område har ingen områdetekst")
    return f"Område: {fylke} – grense som for {_OMRADENAVN[omrade]}"


def _liste(deler: Sequence[str]) -> str:
    # «a, b og c». Alle listene har minst to deler.
    return f"{', '.join(deler[:-1])} og {deler[-1]}"


def _sjekk(navn: str, verdi: object, type_: type) -> None:
    if not isinstance(verdi, type_):
        raise TypeError(f"{navn} må være {type_.__name__}, ikke {type(verdi).__name__}")
