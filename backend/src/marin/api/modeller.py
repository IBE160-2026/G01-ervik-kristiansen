"""Pydantic-modellene for svarene fra API-et (AD-3, AD-6, AD-7).

Modellene er fasiten for kontrakten med frontend. backend/openapi.json lages fra dem, og
frontend-typene genereres fra den fila. Modellene speiler kjernens typer: `Uke`,
`AnleggInfo`, `Telling`, `Serie`, `EstimertUke`, `Tabellrad`, `Grafpunkt`, `Kryssing` og
`Graf` har de samme feltene som i kjernen og kan lages direkte fra et kjerneobjekt med
`model_validate`. I svarene lages `AnleggInfo` likevel med `til_anlegginfo` i
`marin.api.detaljsvar`, så kommunen får vanlig skrivemåte. `farge` og `arsak` har kjernens
typer `Farge` og `Arsak`, så kodene finnes bare ett sted (AD-7). Det samme gjelder
områdekodene `sor` og `nord`, som er kjernens `Omrade`.

Lusetall er Decimal i Python og JSON-tall i svaret, aldri tekst (AD-6). Pydantic v2 gjør
Decimal om til tekst i JSON som standard, så `Lusetall` overstyrer det, men bare for
JSON. Lusetallene har høyst 2 desimaler, så tallet i JSON har samme tallverdi som
verdien, men nuller til slutt faller bort (0.28 blir 0.28, 0.50 blir 0.5 og 0 blir 0.0).
Frontend formaterer derfor tallet selv. `None` (`null` i JSON) betyr ikke telt eller mangler.
"""

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, PlainSerializer, WithJsonSchema

from marin.kjerne.omrade import Omrade
from marin.kjerne.status import Arsak, Farge

Lusetall = Annotated[
    Decimal,
    PlainSerializer(float, return_type=float, when_used="json"),
    WithJsonSchema({"type": "number"}),
]
"""Voksne hunnlus per fisk: Decimal i Python, tall i JSON og `number` i skjemaet.

Skjemaet er `number` også når tallet kommer i en forespørsel (`POST /api/prognose`). Uten
`WithJsonSchema` sier skjemaet for input at Decimal kan være tall eller tekst, og FastAPI lager
da egne skjemaer for input og output av hver modell, som `Telling-Input` og
`Telling-Output`. Et tall i JSON, som 0.28, blir `Decimal("0.28")`. Valideringen godtar også
tekst som "0.28", men frontend sender tall, slik skjemaet sier.
"""

Kilde = Literal["innebygd", "opplastet"]
"""Hvor tallene kommer fra: de innebygde dataene eller en opplastet fil (Epic 3)."""

Omradekode = Literal[Omrade.SOR, Omrade.NORD]
"""Et kjent område: `sor` eller `nord`, med kodene fra kjernen. Ukjent område sendes som null
i `omrade_utledet` og godtas ikke i `Prognoseforesporsel` (AD-13)."""


class _Modell(BaseModel):
    # from_attributes lar modellene lages fra kjernens dataclasser, også nestet
    # (EstimertUke med en Uke inni).
    model_config = ConfigDict(from_attributes=True)


class Uke(_Modell):
    """En ISO-uke (AD-6)."""

    ar: int
    uke: int


class AnleggInfo(_Modell):
    """Navn og sted for et anlegg. Alle feltene kan være null, for eksempel ved CSV-opplasting."""

    lokalitetsnr: int | None
    navn: str | None
    kommune: str | None
    fylke: str | None


class Status(_Modell):
    """Statusen etter R4 (AD-2, AD-7).

    `farge` og `arsak` er de faste kodene. `symbol` og `tekst` er R4-teksten delt i to,
    og `uke_tekst` («(uke 44)») finnes bare ved varsel og følg med. `forklaring` er den
    forklarende setningen under statusteksten.
    """

    farge: Farge
    arsak: Arsak
    symbol: str
    tekst: str
    uke_tekst: str | None
    forklaring: str


class EstimertUke(_Modell):
    """Uka der estimatet først når grensen, og antall uker dit fra analyseuka (R2)."""

    uke: Uke
    uker_til: int


class Tabellrad(_Modell):
    """En uke i ukestabellen. `verdi` er null når uka ikke er telt."""

    uke: Uke
    verdi: Lusetall | None
    siste_telling: bool


class Grafpunkt(_Modell):
    """Én uke i grafen: målt verdi, trend og grense. null betyr at verdien ikke finnes for uka.

    Til og med analyseuka betyr `malt` null at uka ikke er telt. I ukene etter analyseuka er
    `malt` alltid null, fordi de ligger fram i tid.
    """

    uke: Uke
    malt: Lusetall | None
    trend: Lusetall | None
    grense: Lusetall | None


class Kryssing(_Modell):
    """Kryssingsuka, med etiketten i grafen, for eksempel «✕ Varsel uke 44».

    `uke` er den første uka fra a + 1 til a + 6 (a er analyseuka) der trenden når grensen,
    altså den samme som i `estimert_uke`. Trenden kan være på eller over grensen også i
    tidligere uker i grafen.
    """

    uke: Uke
    tekst: str


class Graf(_Modell):
    """Alt grafen tegner. `kryssing` er null når det ikke finnes noen `estimert_uke`.

    Det gjelder når trenden ikke når grensen i uke a + 1 til a + 6 (a er analyseuka), og når
    det ikke er prognose.
    """

    punkter: list[Grafpunkt]
    kryssing: Kryssing | None


class Detaljsvar(_Modell):
    """Hele detaljsiden for ett anlegg og én analyseuke (AD-3).

    `estimert_uke` er null utenom varsel og følg med. `tabell` har 5 uker, eldste først.
    """

    kilde: Kilde
    anlegg: AnleggInfo
    analyseuke: Uke
    status: Status
    estimert_uke: EstimertUke | None
    tabell: list[Tabellrad]
    graf: Graf
    tekstoppsummering: str
    usikkerhetstekst: str


class Anleggsvar(_Modell):
    """Et anlegg med de valgbare analyseukene, nyeste først, og standarduka (AD-14)."""

    anlegg: AnleggInfo
    analyseuker: list[Uke]
    standard_analyseuke: Uke


class Feilsvar(_Modell):
    """Svaret ved 404: FastAPIs `{detail}` med en melding, for eksempel «Fant ikke anlegget.»."""

    detail: str


# Opplasting (Epic 3, AD-3, AD-13)


class Telling(_Modell):
    """Én uke i en serie. `verdi` er null når uka står i kilden uten telling."""

    uke: Uke
    verdi: Lusetall | None


class Serie(_Modell):
    """Tellingene for ett anlegg, sortert stigende, med én telling per rad i kilden."""

    tellinger: list[Telling]


class Feil(_Modell):
    """Én feil i en opplastet fil.

    `rad` er radnummeret som i regnearket, der overskriften er rad 1, og null når feilen
    gjelder hele fila. `melding` er hele linja, med «Rad N: » foran når feilen har en rad.
    """

    rad: int | None
    melding: str


class OpplastetAnlegg(_Modell):
    """Et anlegg fra en opplastet fil, med alt frontend trenger for å be om prognosen.

    `omrade_utledet` er null når fila ikke har et kjent fylke, og da velger brukeren område.
    `omrade_tekst` er linja med fylket og området, for eksempel «Område: Trøndelag – grense
    som for sør», og null sammen med `omrade_utledet`. `analyseuker` er alle ukene fra første
    til siste rad i fila, nyeste først, og `standard_analyseuke` er den nyeste.
    """

    info: AnleggInfo
    serie: Serie
    omrade_utledet: Omradekode | None
    omrade_tekst: str | None
    analyseuker: list[Uke]
    standard_analyseuke: Uke


class Opplastingssvar(_Modell):
    """Svaret på en opplastet fil, alltid med HTTP 200 (AD-13).

    Har fila minst én feil, er `anlegg` tom. `feil` har høyst de 20 første feilene, sortert
    på rad, og `antall_feil` er alle.
    """

    filnavn: str
    anlegg: list[OpplastetAnlegg]
    feil: list[Feil]
    antall_feil: int


class Prognoseforesporsel(_Modell):
    """Bodyen i `POST /api/prognose`: et anlegg fra `Opplastingssvar`, området og analyseuka.

    `omrade` er `omrade_utledet` når fila har et kjent fylke, ellers det brukeren valgte.
    Serveren utleder ikke området på nytt (AD-13).
    """

    info: AnleggInfo
    serie: Serie
    omrade: Omradekode
    analyseuke: Uke
