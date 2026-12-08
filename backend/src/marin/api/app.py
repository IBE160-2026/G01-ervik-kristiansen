"""FastAPI-appen med rutene i kjerneflyten (AD-3, AD-9, AD-10).

Startes med `uv run uvicorn marin.api.app:app` i backend/ (port 8000), med `--reload` i
utvikling. Rutene er søket, anlegget med de valgbare analyseukene, og prognosen for et
anlegg og en analyseuke. Rutene regner ikke selv: prognosen settes sammen i
`marin.api.detaljsvar` av det kjernen lager. `POST /api/opplasting` leser en opplastet fil, og
svaret settes sammen i `marin.api.opplasting`. `POST /api/prognose` svarer 501 til Story 3.4
bygger den (Epic 3).

Ved oppstart leses datasett.json og backtest.json én gang og holdes i minnet. Rutene får dem
gjennom avhengighetene `hent_datasett` og `hent_backtest`. Uten en gyldig backtest.json
starter appen likevel, og usikkerhetsteksten er da uten tall (FR19). Et ukjent
lokalitetsnummer gir 404 med `{"detail": …}`, også når uka er ugyldig. En uke som ikke kan
velges, gir 422 i samme form som FastAPIs egne valideringsfeil, så 422 har én form i
kontrakten.

Finnes frontend-bygget (`frontend/out/` etter `npm run build`), serverer appen det på `/`
etter alle `/api`-rutene, så Marin kan kjøres lokalt som én prosess (NFR1). På Vercel er
roten til backend `backend/`, så mappa finnes ikke der, og Vercel sender bare `/api/…` hit.
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
from typing import Annotated, Any, Final

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from marin.api.detaljsvar import bygg_detaljsvar, til_anlegginfo
from marin.api.modeller import (
    AnleggInfo,
    Anleggsvar,
    Detaljsvar,
    Feilsvar,
    Opplastingssvar,
    Prognoseforesporsel,
    Uke,
)
from marin.api.opplasting import bygg_opplastingssvar
from marin.api.sok import sok
from marin.kilder import backtestfil
from marin.kilder.datasett import Datasett, last
from marin.kjerne import modeller as kjerne
from marin.kjerne.konstanter import FORSTE_UKE, SISTE_UKE
from marin.kjerne.omrade import omrade_fra_fylke
from marin.kjerne.tekster import usikkerhetstekst
from marin.kjerne.treffsikkerhet import Backtestresultat
from marin.kjerne.uker import alle_uker

UTVIKLINGSOPPHAV: Final = "http://localhost:3000"
"""Next.js i utvikling (`npm run dev`). Det eneste opphavet CORS tillater (AD-9)."""

ANALYSEUKER: Final = tuple(reversed(alle_uker(FORSTE_UKE, SISTE_UKE)))
"""De valgbare analyseukene for de innebygde dataene, nyeste først (AD-14)."""

FANT_IKKE_ANLEGGET: Final = "Fant ikke anlegget."
"""Meldingen ved 404 for et ukjent lokalitetsnummer."""

_UKJENT_ANLEGG: Final[dict[int | str, dict[str, Any]]] = {
    404: {"model": Feilsvar, "description": FANT_IKKE_ANLEGGET}
}
"""404 i skjemaet, for rutene som tar et lokalitetsnummer."""


def _frontend_bygg() -> Path | None:
    """`frontend/out/` i repoet, regnet ut fra plasseringen til denne fila.

    Fila ligger i backend/src/marin/api/, så rotmappa i repoet er fire nivåer opp. Er
    pakken installert et annet sted, peker stien på en mappe som ikke finnes, og da
    monteres ingenting.
    """
    foreldre = Path(__file__).resolve().parents
    return foreldre[4] / "frontend" / "out" if len(foreldre) > 4 else None


FRONTEND_BYGG: Final = _frontend_bygg()
"""Det statiske bygget fra `npm run build` i frontend/. Monteres bare når mappa finnes."""


@asynccontextmanager
async def levetid(app: FastAPI) -> AsyncIterator[None]:
    """Leser datasett.json og backtest.json én gang ved oppstart og holder dem i minnet (AD-10)."""
    app.state.datasett = last()
    app.state.backtest = backtestfil.last()
    yield


def hent_datasett(request: Request) -> Datasett:
    """Avhengigheten som gir rutene datasettet som ble lest ved oppstart."""
    return request.app.state.datasett


DatasettAvhengighet = Annotated[Datasett, Depends(hent_datasett)]


def hent_backtest(request: Request) -> Backtestresultat | None:
    """Avhengigheten som gir rutene backtesten som ble lest ved oppstart.

    None når backtest.json mangler eller ikke er gyldig.
    """
    return request.app.state.backtest


BacktestAvhengighet = Annotated[Backtestresultat | None, Depends(hent_backtest)]


def hent_inneverende_ar() -> int:
    """Avhengigheten som gir inneværende år, den øvre grensen for årene i en opplastet fil (FR24).

    Året er ISO-året til dagens dato, fordi «År» i fila er ISO-året til uka. 30.12.2025 var
    uke 1, 2026, og da er inneværende år 2026 (avgjort 2026-12-08). Kjernen og kildene leser
    aldri klokka, så året hentes her og sendes inn (AD-5), og testene overstyrer avhengigheten.
    Klokka er UTC på Vercel, så rundt midnatt ved årsskiftet kan grensen være én time sent.
    Norsk tid krever pakken tzdata på Windows.
    """
    return date.today().isocalendar().year


InneverendeArAvhengighet = Annotated[int, Depends(hent_inneverende_ar)]

ruter = APIRouter()
"""API-rutene. `lag_app` tar dem med før frontend-bygget, så de alltid kommer først."""


def finn_anlegg(lokalitetsnr: int, datasett: DatasettAvhengighet) -> tuple[kjerne.AnleggInfo, kjerne.Serie]:
    """Avhengigheten som gir rutene anlegget og serien, eller 404 når nummeret er ukjent.

    FastAPI kjører avhengighetene før den sjekker rutens egne parametere. Et ukjent nummer
    gir derfor 404 også når `ar` eller `uke` mangler eller ikke er et tall.
    """
    for info, serie in datasett.anlegg:
        if info.lokalitetsnr == lokalitetsnr:
            return info, serie
    raise HTTPException(status_code=404, detail=FANT_IKKE_ANLEGGET)


AnleggAvhengighet = Annotated[tuple[kjerne.AnleggInfo, kjerne.Serie], Depends(finn_anlegg)]


def _valgt_analyseuke(ar: int, uke: int) -> kjerne.Uke:
    # Tallene sammenlignes før det lages en Uke, fordi for eksempel Uke(2025, 53) gir
    # ValueError og ville blitt til 500.
    for analyseuke in ANALYSEUKER:
        if (analyseuke.ar, analyseuke.uke) == (ar, uke):
            return analyseuke
    raise RequestValidationError(
        [
            {
                "type": "value_error",
                "loc": ("query", "uke"),
                "msg": f"Uke {uke}, {ar} er ikke en valgbar analyseuke.",
                "input": uke,
            }
        ]
    )


@ruter.get("/api/anlegg", summary="Søk etter anlegg")
def sok_anlegg(q: str, datasett: DatasettAvhengighet) -> list[AnleggInfo]:
    """Anleggene som passer søket, sortert alfabetisk på navn (FR4–FR6)."""
    return [til_anlegginfo(info) for info in sok((info for info, _ in datasett.anlegg), q)]


@ruter.get("/api/anlegg/{lokalitetsnr}", summary="Hent anlegget", responses=_UKJENT_ANLEGG)
def hent_anlegg(anlegg: AnleggAvhengighet) -> Anleggsvar:
    """Anlegget med de valgbare analyseukene og standarduka (FR6b, FR7)."""
    info, _ = anlegg
    return Anleggsvar(
        anlegg=til_anlegginfo(info),
        analyseuker=[Uke.model_validate(analyseuke) for analyseuke in ANALYSEUKER],
        standard_analyseuke=Uke.model_validate(SISTE_UKE),
    )


@ruter.get("/api/anlegg/{lokalitetsnr}/prognose", summary="Hent prognosen", responses=_UKJENT_ANLEGG)
def hent_prognose(anlegg: AnleggAvhengighet, backtest: BacktestAvhengighet, ar: int, uke: int) -> Detaljsvar:
    """Prognosen for anlegget med analyseuka `ar` og `uke` (FR7–FR20a)."""
    info, serie = anlegg
    analyseuke = _valgt_analyseuke(ar, uke)
    return bygg_detaljsvar(
        info,
        serie,
        omrade_fra_fylke(info.fylke),
        analyseuke,
        "innebygd",
        usikkerhetstekst=usikkerhetstekst(backtest),
    )


_RA_FIL: Final[dict[str, Any]] = {
    "requestBody": {
        "required": True,
        "content": {"application/octet-stream": {"schema": {"type": "string", "format": "binary"}}},
    }
}
"""Bodyen i `POST /api/opplasting` i skjemaet: fila som rå bytes.

Ruta tar `Request` og leser bodyen selv med `await request.body()`, aldri som multipart, så
ingenting skrives til disk (AD-4). FastAPI ser da ingen body, så den beskrives her.
"""


@ruter.post("/api/opplasting", summary="Last opp en fil", openapi_extra=_RA_FIL)
async def last_opp(
    filnavn: Annotated[str, Query(min_length=1)], request: Request, inneverende_ar: InneverendeArAvhengighet
) -> Opplastingssvar:
    """Leser fila i bodyen og gir anleggene i den, eller feilene i fila (FR21–FR24, AD-13).

    Svaret er alltid HTTP 200 med `Opplastingssvar`. Har fila minst én feil, er `anlegg` tom.
    """
    # Hele bodyen leses i minnet. Den skrives aldri til disk og holdes ikke etter svaret (AD-4).
    innhold = await request.body()
    # Lesingen av xlsx er CPU-arbeid. I en egen tråd stopper den ikke andre forespørsler.
    return await run_in_threadpool(bygg_opplastingssvar, filnavn, innhold, inneverende_ar)


@ruter.post("/api/prognose", summary="Hent prognosen for opplastede data")
def prognose_for_opplastet(foresporsel: Prognoseforesporsel) -> Detaljsvar:
    """Prognosen for et anlegg fra en opplastet fil, med området og analyseuka i bodyen (FR25, FR25a).

    `omrade` er `sor` eller `nord`, og serveren utleder ikke området på nytt. Et annet område,
    som `ukjent`, gir 422 (AD-13).
    """
    # Bygges i Story 3.4. Til da svarer ruta 501, etter at FastAPI har validert bodyen.
    raise HTTPException(status_code=501, detail="Prognose for opplastede data er ikke bygd ennå (Story 3.4).")


def _ukjent_api_sti(sti: str) -> None:
    """Gir FastAPIs JSON 404 for en ukjent sti under /api/, ikke 404.html fra bygget."""
    raise HTTPException(status_code=404)


def lag_app(frontend_bygg: Path | None = FRONTEND_BYGG) -> FastAPI:
    """Lager appen. Testene kan gi en midlertidig mappe i stedet for det ekte bygget.

    Finnes `frontend_bygg`, monteres den på `/` etter alle `/api`-rutene. `html=True` gir
    `index.html` for mapper, omdirigerer `/anlegg` til `/anlegg/` med spørringen og gir
    `404.html` med status 404 for filer som ikke finnes. Uten mappa starter appen som før.
    """
    # operationId i skjemaet er navnet på rutefunksjonen, ikke et navn FastAPI lager fra stien.
    app = FastAPI(title="Marin", lifespan=levetid, generate_unique_id_function=lambda rute: rute.name)

    # Lokalt og på Vercel kommer frontenden fra samme opphav, så regelen brukes bare i
    # utvikling. Uten miljøvariabler kan appen ikke vite hvor den kjører, så den er alltid
    # på. Opplastingsrutene (Epic 3) bruker POST med `Content-Type` (rå fil eller JSON), og
    # da spør nettleseren først med en forhåndsforespørsel.
    app.add_middleware(
        CORSMiddleware, allow_origins=[UTVIKLINGSOPPHAV], allow_methods=["GET", "POST"], allow_headers=["Content-Type"]
    )

    app.include_router(ruter)

    if frontend_bygg is not None and frontend_bygg.is_dir():
        # Monteringen på `/` ville også tatt ukjente stier under /api/. Den skjulte ruten
        # kommer etter API-rutene og før monteringen. Den gjelder bare GET og HEAD, så andre
        # metoder på en kjent rute, som POST /api/anlegg, fortsatt gir 405. HEAD på en kjent
        # GET-rute, som HEAD /api/anlegg, gir derimot 404 når bygget er montert.
        app.add_api_route("/api/{sti:path}", _ukjent_api_sti, methods=["GET", "HEAD"], include_in_schema=False)
        app.mount("/", StaticFiles(directory=frontend_bygg, html=True), name="frontend")

    return app


app = lag_app()
