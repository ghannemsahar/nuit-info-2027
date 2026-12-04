"""Museum of Humanity's Successes, 2006-2046 -- FastAPI backend.

Run:  uvicorn main:app --reload      (docs at http://127.0.0.1:8000/docs)
Every endpoint has a stable `operation_id`: these are the MCP tool names (see ../mcp-server).
The same process also serves the built frontend and, when ../mcp-server exists, the MCP server at /mcp.
"""
import importlib.util
import os
import secrets
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Optional

import httpx
from fastapi import Depends, FastAPI, HTTPException, Path as PathParam, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from models import (
    Base, Booking, BookingIn, BookingOut, CancelOut, Exhibit, ExhibitOut, Letter, LetterIn, LetterOut,
    Need, Neighbour, Room, RoomDetail, RoomOut, RouteStop, NoticeIn, ScreenIn, ScreenState, SessionLocal, Tour, TourDetail, TourOut,
    VisitPlan, YearDispatch, engine,
)
from seed import ensure_seeded, roll_tours

mcp_server = None  # filled in below when ../mcp-server is present


@asynccontextmanager
async def lifespan(_: FastAPI):
    ensure_seeded()  # first start on a fresh disk fills the museum
    if mcp_server is not None:
        async with mcp_server.session_manager.run():
            yield
    else:
        yield


app = FastAPI(
    title="Museum of Humanity 2006-2046",
    description="A museum of humanity's successes, curated by someone back from 2046. "
                "Open to everyone: plain-language text, accessibility-aware tours and visit planning.",
    lifespan=lifespan,
)
_origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=_origins, allow_methods=["GET", "POST", "DELETE"], allow_headers=["*"])


class SecurityHeaders:
    """Plain ASGI middleware (does not buffer, so MCP streaming keeps working)."""
    CSP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
           "font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; media-src 'self'; "
           "frame-ancestors 'none'; base-uri 'self'; form-action 'self'")

    def __init__(self, inner):
        self.inner = inner

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.inner(scope, receive, send)
        csp = not scope["path"].startswith(("/docs", "/redoc", "/openapi.json", "/mcp"))

        async def send_with_headers(msg):
            if msg["type"] == "http.response.start":
                h = msg.setdefault("headers", [])
                h += [(b"x-content-type-options", b"nosniff"), (b"referrer-policy", b"no-referrer"),
                      (b"permissions-policy", b"camera=(), microphone=(), geolocation=()")]
                if csp:
                    h.append((b"content-security-policy", self.CSP.encode()))
            await send(msg)

        await self.inner(scope, receive, send_with_headers)


app.add_middleware(SecurityHeaders)


class McpGate:
    """/mcp -> /mcp/ (clients call the bare path) and optional bearer-token auth when MCP_TOKEN is set."""

    def __init__(self, inner):
        self.inner = inner

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http" and (scope["path"] == "/mcp" or scope["path"].startswith("/mcp/")):
            token = os.environ.get("MCP_TOKEN")
            if token:
                got = dict(scope["headers"]).get(b"authorization", b"").decode()
                if not secrets.compare_digest(got, f"Bearer {token}"):
                    body = b'{"error":"This MCP server requires an Authorization: Bearer token."}'
                    await send({"type": "http.response.start", "status": 401, "headers": [
                        (b"content-type", b"application/json"), (b"www-authenticate", b"Bearer"),
                        (b"content-length", str(len(body)).encode())]})
                    return await send({"type": "http.response.body", "body": body})
            if scope["path"] == "/mcp":
                scope = dict(scope, path="/mcp/", raw_path=b"/mcp/")
        await self.inner(scope, receive, send)


app.add_middleware(McpGate)


# ------------------------------------------------------------ rate limiting
class Limiter:
    """Tiny in-memory sliding-window limiter: enough to stop a bored script from flooding the wall."""

    def __init__(self):
        self.hits: dict[str, deque] = defaultdict(deque)

    def allow(self, key: str, limit: int, window: int) -> bool:
        now, q = time.monotonic(), self.hits[key]
        while q and now - q[0] > window:
            q.popleft()
        if len(q) >= limit:
            return False
        q.append(now)
        return True

    def reset(self):
        self.hits.clear()


limiter = Limiter()
LOCAL = {"127.0.0.1", "::1", "internal", "testclient"}  # dev machine and in-process MCP calls: generous


def rate_limit(name: str, limit: int, window: int = 3600):
    def dep(request: Request):
        if os.environ.get("RATE_LIMITS") == "off":
            return
        fwd = request.headers.get("x-forwarded-for")
        key = fwd.split(",")[0].strip() if fwd else (request.client.host if request.client else "internal")
        if not limiter.allow(f"{name}:{key}", limit * (20 if key in LOCAL else 1), window):
            raise HTTPException(429, "Too many requests. Please try again a little later.", headers={"Retry-After": str(window)})
    return Depends(dep)


ERA_TEXT = {
    "past": "The past. What we remember.",
    "now": "Now. Where it all turns.",
    "future": "A souvenir from the future. I brought this back for you.",
}
NOW_YEAR = 2026

CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # no 0/O/1/I/L lookalikes


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def seats_taken(db: Session, tour_id: int) -> int:
    return db.scalar(
        select(func.coalesce(func.sum(Booking.party_size), 0)).where(Booking.tour_id == tour_id)
    )


def tour_out(db: Session, tour: Tour) -> TourOut:
    return TourOut(
        id=tour.id, title=tour.title, language=tour.language, accessibility=tour.accessibility,
        starts_at=tour.starts_at, capacity=tour.capacity, duration_min=tour.duration_min,
        seats_left=tour.capacity - seats_taken(db, tour.id),
    )


def exhibit_out(ex: Exhibit, easy_read: bool = False) -> ExhibitOut:
    out = ExhibitOut.model_validate(ex)
    out.easy_read = ex.easy_read if easy_read else None
    return out


# ------------------------------------------------------------------ Rooms
@app.get("/rooms", response_model=list[RoomOut], operation_id="list_rooms")
def list_rooms(
    theme: Optional[str] = Query(None, description="Filter by theme, e.g. health, climate, space."),
    kind: Optional[str] = Query(None, pattern="^(permanent|temporary)$"),
    db: Session = Depends(get_db),
):
    """List the museum's themed rooms, optionally filtered by theme or by permanent/temporary."""
    q = select(Room).order_by(Room.id)
    if theme:
        q = q.where(Room.theme == theme)
    if kind:
        q = q.where(Room.kind == kind)
    return db.scalars(q).all()


@app.get("/rooms/{room_id}", response_model=RoomDetail, operation_id="get_room")
def get_room(room_id: int, db: Session = Depends(get_db)):
    """Get one room with all of its exhibits, sorted by year."""
    room = db.get(Room, room_id)
    if not room:
        raise HTTPException(404, "Room not found")
    return room


# --------------------------------------------------------------- Exhibits
@app.get("/exhibits", response_model=list[ExhibitOut], operation_id="search_exhibits")
def search_exhibits(
    q: Optional[str] = Query(None, description="Free text searched in title and summary."),
    year_from: int = Query(2006, ge=2006, le=2046),
    year_to: int = Query(2046, ge=2006, le=2046),
    room_id: Optional[int] = None,
    tag: Optional[str] = Query(None, description="Exact tag, e.g. 'medicine'."),
    easy_read: bool = Query(False, description="Include the plain-language text on every exhibit."),
    db: Session = Depends(get_db),
):
    """Search exhibits across the museum by text, year range, room or tag (timeline order)."""
    query = select(Exhibit).where(Exhibit.year.between(year_from, year_to)).order_by(Exhibit.year, Exhibit.id)
    if room_id:
        query = query.where(Exhibit.room_id == room_id)
    if q:
        like = f"%{q}%"
        query = query.where(or_(Exhibit.title.ilike(like), Exhibit.summary.ilike(like)))
    items = db.scalars(query).all()
    if tag:
        items = [e for e in items if tag in e.tags]
    return [exhibit_out(e, easy_read) for e in items]


@app.get("/exhibits/{exhibit_id}", response_model=ExhibitOut, operation_id="get_exhibit")
def get_exhibit(
    exhibit_id: int,
    easy_read: bool = Query(False, description="Include the plain-language version of the text."),
    db: Session = Depends(get_db),
):
    """Get one exhibit. Pass easy_read=true to also receive the plain-language text."""
    ex = db.get(Exhibit, exhibit_id)
    if not ex:
        raise HTTPException(404, "Exhibit not found")
    return exhibit_out(ex, easy_read)


# ------------------------------------------------------------------ Tours
@app.get("/tours", response_model=list[TourOut], operation_id="find_tours")
def find_tours(
    on: Optional[date] = Query(None, alias="date", description="Only tours on this day (YYYY-MM-DD)."),
    language: Optional[str] = Query(None, description="e.g. fr, en, lsf."),
    need: list[Need] = Query([], description="Accessibility needs; tour must support ALL of them."),
    db: Session = Depends(get_db),
):
    """Find upcoming guided tours, with seats left, filtered by date, language and accessibility."""
    roll_tours(db)
    query = select(Tour).where(Tour.starts_at >= datetime.now()).order_by(Tour.starts_at)
    if on:
        start = datetime.combine(on, datetime.min.time())
        query = query.where(Tour.starts_at >= start, Tour.starts_at < start + timedelta(days=1))
    if language:
        query = query.where(Tour.language == language)
    tours = [t for t in db.scalars(query) if set(need) <= set(t.accessibility)]
    return [tour_out(db, t) for t in tours]


@app.get("/tours/{tour_id}", response_model=TourDetail, operation_id="get_tour")
def get_tour(tour_id: int, db: Session = Depends(get_db)):
    """Get one tour with its ordered stops expanded into full exhibits."""
    tour = db.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, "Tour not found")
    by_id = {e.id: e for e in db.scalars(select(Exhibit).where(Exhibit.id.in_(tour.stops)))}
    stops = [exhibit_out(by_id[i]) for i in tour.stops if i in by_id]
    base = tour_out(db, tour)
    return TourDetail(**base.model_dump(), stops=stops)


# --------------------------------------------------------------- Bookings
@app.post("/tours/{tour_id}/bookings", response_model=BookingOut, status_code=201, operation_id="book_tour")
def book_tour(tour_id: int, body: BookingIn, db: Session = Depends(get_db), _rl=rate_limit("book", 10)):
    """Book seats on a guided tour (THE ONLY ENDPOINT THAT CHANGES DATA).

    Fails with 409 if the tour is full and 422 if the tour does not support one of the
    visitor's accessibility needs. Returns a booking code the visitor keeps.
    An AI assistant must confirm name, party size and needs with the user before calling this.
    """
    tour = db.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, "Tour not found")
    if tour.starts_at < datetime.now():
        raise HTTPException(409, "This tour has already started")
    missing = set(body.needs) - set(tour.accessibility)
    if missing:
        raise HTTPException(422, f"Tour does not support: {', '.join(sorted(missing))}")
    left = tour.capacity - seats_taken(db, tour.id)
    if body.party_size > left:
        raise HTTPException(409, f"Not enough seats: {left} left")

    booking = Booking(
        tour_id=tour.id, name=body.name, party_size=body.party_size, needs=list(body.needs),
        code="T46-" + "".join(secrets.choice(CODE_ALPHABET) for _ in range(4)),
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return BookingOut(
        code=booking.code, name=booking.name, party_size=booking.party_size, needs=booking.needs,
        created_at=booking.created_at, tour=tour_out(db, tour),
    )


@app.get("/bookings/{code}", response_model=BookingOut, operation_id="get_booking")
def get_booking(code: str, db: Session = Depends(get_db)):
    """Look up a booking by its code (e.g. T46-X7K2). The code is the visitor's only ID."""
    b = db.scalar(select(Booking).where(Booking.code == code.upper()))
    if not b:
        raise HTTPException(404, "Booking not found")
    return BookingOut(
        code=b.code, name=b.name, party_size=b.party_size, needs=b.needs,
        created_at=b.created_at, tour=tour_out(db, b.tour),
    )


@app.delete("/bookings/{code}", response_model=CancelOut, operation_id="cancel_booking")
def cancel_booking(code: str, db: Session = Depends(get_db), _rl=rate_limit("cancel", 20)):
    """Cancel a booking by its code and release its seats (DESTRUCTIVE, confirm with the visitor first).

    Fails with 404 for an unknown code and 409 if the tour has already started.
    """
    b = db.scalar(select(Booking).where(Booking.code == code.upper()))
    if not b:
        raise HTTPException(404, "Booking not found")
    if b.tour.starts_at < datetime.now():
        raise HTTPException(409, "This tour has already started; it can no longer be cancelled")
    released = b.party_size
    db.delete(b)
    db.commit()
    return CancelOut(code=code.upper(), cancelled=True, seats_released=released,
                     message=f"Booking {code.upper()} cancelled; {released} seat(s) released.")


# ------------------------------------------------------- Time travel & planning
@app.get("/years/{year}", response_model=YearDispatch, operation_id="travel_to_year")
def travel_to_year(
    year: int = PathParam(ge=2006, le=2046, description="A year between 2006 and 2046."),
    easy_read: bool = Query(False, description="Include the plain-language text on every memory."),
    db: Session = Depends(get_db),
):
    """Travel to one year: the memories filed there, plus the nearest years before and after that have any.

    Past years are what we remember, 2026 is now, later years are souvenirs the curator brought back.
    """
    era = "past" if year < NOW_YEAR else "now" if year == NOW_YEAR else "future"
    here = db.scalars(select(Exhibit).where(Exhibit.year == year).order_by(Exhibit.id)).all()

    def near(direction):
        q = select(Exhibit.year).where(Exhibit.year < year if direction < 0 else Exhibit.year > year)
        q = q.order_by(Exhibit.year.desc() if direction < 0 else Exhibit.year).limit(1)
        y = db.scalar(q)
        if y is None:
            return None
        titles = db.scalars(select(Exhibit.title).where(Exhibit.year == y).order_by(Exhibit.id)).all()
        return Neighbour(year=y, titles=list(titles))

    prev, nxt = near(-1), near(1)
    if here:
        note = f"{ERA_TEXT[era]} I kept {len(here)} memor{'y' if len(here) == 1 else 'ies'} from {year}."
    else:
        close = " and ".join(str(n.year) for n in (prev, nxt) if n)
        note = f"Static on the line. Nothing was filed for {year}; the nearest memories are in {close}."
    return YearDispatch(year=year, era=era, curator_note=note, memories=[exhibit_out(e, easy_read) for e in here],
                        previous=prev, next=nxt)


ADVICE = {
    "wheelchair": "Every room is step-free. Tours marked wheelchair access follow the lift route.",
    "audio_described": "Each memory has a written image description, and the website can read it aloud. Audio-described tours narrate the visuals.",
    "sign_language": "Sign-language tours are led in LSF. The self-guided route has no signing, so a guided tour is the better fit.",
    "easy_read": "Plain-language text is included with every stop.",
    "quiet": "Quiet visits keep groups small and the sound low. The self-guided route allows extra time at each memory.",
}


@app.get("/visit-plan", response_model=VisitPlan, operation_id="plan_visit")
def plan_visit(
    minutes: int = Query(45, ge=15, le=180, description="How much time the visitor has."),
    interest: Optional[str] = Query(None, max_length=60, description="A topic: a tag (medicine), a theme (space) or a word."),
    need: list[Need] = Query([], description="Accessibility needs; guided options must support ALL of them."),
    language: Optional[str] = Query(None, description="Preferred tour language, e.g. fr, en, lsf."),
    party_size: int = Query(1, ge=1, le=10),
    db: Session = Depends(get_db),
):
    """Plan a visit that fits the visitor's time, interests and accessibility needs.

    Returns guided tours that fit (needs, seats, duration) AND a self-guided route through the timeline.
    Visitors who need more time per memory (plain language, audio, quiet) get a shorter, slower route.
    """
    roll_tours(db)
    needs = list(dict.fromkeys(need))
    slow = bool(set(needs) & {"easy_read", "audio_described", "quiet"})
    per = 9 if slow else 6

    guided = []
    for t in db.scalars(select(Tour).where(Tour.starts_at >= datetime.now()).order_by(Tour.starts_at)):
        if not set(needs) <= set(t.accessibility) or t.duration_min > minutes:
            continue
        if language and t.language != language:
            continue
        out = tour_out(db, t)
        if out.seats_left >= party_size:
            guided.append(out)

    today = date.today()
    pool = [e for e in db.scalars(select(Exhibit).order_by(Exhibit.year, Exhibit.id))
            if e.room.kind == "permanent" or (e.room.open_until and e.room.open_until >= today)]
    n = max(1, min(len(pool), minutes // per))

    def match(e):
        if not interest:
            return False
        q = interest.lower()
        return q in [t.lower() for t in e.tags] or q == e.room.theme.lower() or q in e.title.lower() or q in e.summary.lower()

    picked = [e for e in pool if match(e)][:n]
    chosen = {e.id for e in picked}
    rest = [e for e in pool if e.id not in chosen]
    if len(picked) < n and rest:  # fill with memories spread across the 40 years
        step = len(rest) / (n - len(picked))
        picked += [rest[min(len(rest) - 1, int(i * step))] for i in range(n - len(picked))]
    picked = sorted({e.id: e for e in picked}.values(), key=lambda e: (e.year, e.id))

    route = [RouteStop(order=i + 1, minutes=per, exhibit=exhibit_out(e, "easy_read" in needs),
                       why=(f"Matches your interest in {interest}." if match(e) else f"A landmark of {e.year} in the {e.room.name}."))
             for i, e in enumerate(picked)]

    advice = [ADVICE[k] for k in needs]
    if needs and not guided:
        advice.append(f"No upcoming tour offers all of that within {minutes} minutes, so I built the self-guided route around you.")
    note = (f"{len(route)} memories in {len(route) * per} minutes"
            + (f", chosen around {interest}" if interest and any(match(e) for e in picked) else ", spread across the forty years")
            + (", at a slower pace." if slow else "."))
    return VisitPlan(minutes=minutes, needs=needs, curator_note=note, advice=advice, guided_options=guided, self_guided_route=route)


# ---------------------------------------------------------- Letters to 2046
@app.get("/letters", response_model=list[LetterOut], operation_id="read_letters")
def read_letters(limit: int = Query(20, ge=1, le=50), db: Session = Depends(get_db)):
    """Read the newest letters visitors left for 2046 on the museum's wall of hopes."""
    return db.scalars(select(Letter).order_by(Letter.id.desc()).limit(limit)).all()


@app.post("/letters", response_model=LetterOut, status_code=201, operation_id="write_letter")
def write_letter(body: LetterIn, db: Session = Depends(get_db), _rl=rate_limit("letter", 3)):
    """Leave a public letter (10-280 characters, no links) on the wall. PUBLIC WRITE: confirm the text with the visitor first."""
    letter = Letter(author=body.author or "A visitor", text=body.text)
    db.add(letter)
    db.commit()
    db.refresh(letter)
    return letter


# ----------------------------------------------- Pair an AI guide with a browser
SCREENS: dict[str, dict] = {}  # code -> {"year", "seq", "at", "seen"}; in memory, expires after an hour
CODE_RE = r"^[A-Za-z0-9]{4,8}$"


def _screen(code: str) -> dict:
    now = time.monotonic()
    for k in [k for k, v in SCREENS.items() if now - max(v["at"], v["seen"]) > 3600]:
        del SCREENS[k]
    if len(SCREENS) > 2000 and code.upper() not in SCREENS:
        raise HTTPException(503, "Too many open screens right now.")
    return SCREENS.setdefault(code.upper(), {"year": None, "seq": 0, "at": 0.0, "seen": 0.0, "notice": None, "nseq": 0})


@app.post("/screens/{code}/travel", response_model=ScreenState, operation_id="show_on_screen")
def show_on_screen(body: ScreenIn, code: str = PathParam(pattern=CODE_RE), _rl=rate_limit("screen", 60)):
    """Move the screen of a visitor who paired their browser: the site travels to this year by itself.

    The visitor's page shows a pairing code (Accessibility menu > Pair an AI guide). Harmless: it only changes
    which year the page displays. `paired` tells whether a browser is actually listening.
    """
    st = _screen(code)
    st.update(year=body.year, seq=st["seq"] + 1, at=time.monotonic())
    return ScreenState(code=code.upper(), year=st["year"], seq=st["seq"], paired=time.monotonic() - st["seen"] < 10)


@app.get("/screens/{code}", response_model=ScreenState, operation_id="get_screen", include_in_schema=False)
def get_screen(code: str = PathParam(pattern=CODE_RE), _rl=rate_limit("screen-poll", 4000)):
    """Polled by the page to learn whether an AI guide asked it to travel."""
    st = _screen(code)
    st["seen"] = time.monotonic()
    return ScreenState(code=code.upper(), year=st["year"], seq=st["seq"], paired=True,
                       notice=st["notice"], notice_seq=st["nseq"])


@app.post("/screens/{code}/notice", response_model=ScreenState, operation_id="announce_on_screen", include_in_schema=False)
def announce_on_screen(body: NoticeIn, code: str = PathParam(pattern=CODE_RE), _rl=rate_limit("notice", 60)):
    """Used by the MCP server after it books, cancels or pins a letter, so the visitor sees what their AI did.
    Ignored unless a browser is listening on this code."""
    st = _screen(code)
    paired = time.monotonic() - st["seen"] < 15
    if paired:
        st["notice"], st["nseq"] = body.model_dump(exclude_none=True), st["nseq"] + 1
    return ScreenState(code=code.upper(), year=st["year"], seq=st["seq"], paired=paired,
                       notice=st["notice"], notice_seq=st["nseq"])


@app.get("/health", operation_id="health", include_in_schema=False)
def health(db: Session = Depends(get_db)):
    return {"ok": True, "rooms": db.scalar(select(func.count(Room.id)))}


# ------------------------------------------------------------------- MCP
def _mount_mcp():
    """Serve the MCP server from this same process at /mcp (the tools call this API in-process)."""
    global mcp_server
    path = Path(__file__).resolve().parent.parent / "mcp-server" / "server.py"
    if not path.is_file() or os.environ.get("MCP_EMBED") == "off":
        return
    spec = importlib.util.spec_from_file_location("museum_mcp", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://museum.internal")
    mcp_server = mod.build_server(client, embedded=True)
    app.mount("/mcp", mcp_server.streamable_http_app())


_mount_mcp()


# ------------------------------------------------------- Frontend (keep LAST)
# Serves the built React app (frontend/dist, from `npm run build`) at "/".
# Mounted after the API routes so they take priority. In dev, use `npm run dev` instead.
DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="frontend")
