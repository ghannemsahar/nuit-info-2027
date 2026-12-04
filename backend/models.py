"""Database models (SQLAlchemy) and API schemas (Pydantic) for the Museum of 2006-2046."""
import os
import re
from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import JSON, Date, DateTime, ForeignKey, Integer, String, Text, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker

# DATABASE_URL lets a host point SQLite at a persistent disk, e.g. sqlite:////data/museum.db
DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./museum.db")
if DATABASE_URL.startswith("sqlite:///") and ":memory:" not in DATABASE_URL:
    os.makedirs(os.path.dirname(os.path.abspath(DATABASE_URL[len("sqlite:///"):])), exist_ok=True)  # e.g. a fresh /data disk
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autoflush=False)

# Shared accessibility vocabulary: a tour *offers* these, a visitor *needs* these.
Need = Literal["wheelchair", "audio_described", "sign_language", "easy_read", "quiet"]


class Base(DeclarativeBase):
    pass


# ----------------------------------------------------------------- ORM tables
class Room(Base):
    __tablename__ = "rooms"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    theme: Mapped[str] = mapped_column(String(40), index=True)
    kind: Mapped[str] = mapped_column(String(20), default="permanent")  # permanent | temporary
    open_until: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    description: Mapped[str] = mapped_column(Text, default="")
    exhibits: Mapped[list["Exhibit"]] = relationship(back_populates="room", order_by="Exhibit.year")


class Exhibit(Base):
    __tablename__ = "exhibits"
    id: Mapped[int] = mapped_column(primary_key=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id"), index=True)
    title: Mapped[str] = mapped_column(String(160))
    year: Mapped[int] = mapped_column(Integer, index=True)  # 2006..2046
    summary: Mapped[str] = mapped_column(Text)
    easy_read: Mapped[str] = mapped_column(Text)  # plain-language version
    image_url: Mapped[str] = mapped_column(String(300), default="")
    image_alt: Mapped[str] = mapped_column(String(300))  # required for accessibility
    audio_url: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    tags: Mapped[list] = mapped_column(JSON, default=list)
    room: Mapped[Room] = relationship(back_populates="exhibits")


class Tour(Base):
    __tablename__ = "tours"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(160))
    language: Mapped[str] = mapped_column(String(10))
    accessibility: Mapped[list] = mapped_column(JSON, default=list)
    starts_at: Mapped[datetime] = mapped_column(DateTime, index=True)
    capacity: Mapped[int] = mapped_column(Integer)
    duration_min: Mapped[int] = mapped_column(Integer, default=45)
    stops: Mapped[list] = mapped_column(JSON, default=list)  # ordered exhibit ids
    bookings: Mapped[list["Booking"]] = relationship(back_populates="tour")


class Booking(Base):
    __tablename__ = "bookings"
    id: Mapped[int] = mapped_column(primary_key=True)
    tour_id: Mapped[int] = mapped_column(ForeignKey("tours.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    party_size: Mapped[int] = mapped_column(Integer)
    needs: Mapped[list] = mapped_column(JSON, default=list)
    code: Mapped[str] = mapped_column(String(12), unique=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    tour: Mapped[Tour] = relationship(back_populates="bookings")


class Letter(Base):
    """A visitor's letter to 2046 -- the museum's public wall of hopes."""
    __tablename__ = "letters"
    id: Mapped[int] = mapped_column(primary_key=True)
    author: Mapped[str] = mapped_column(String(60), default="A visitor")
    text: Mapped[str] = mapped_column(String(280))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)


# ------------------------------------------------------------- API schemas
class _Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class RoomOut(_Out):
    id: int
    name: str
    theme: str
    kind: str
    open_until: Optional[date]
    description: str


class ExhibitOut(_Out):
    id: int
    room_id: int
    title: str
    year: int
    summary: str
    image_url: str
    image_alt: str
    audio_url: Optional[str]
    tags: list[str]
    easy_read: Optional[str] = None  # only filled when ?easy_read=true


class RoomDetail(RoomOut):
    exhibits: list[ExhibitOut]


class TourOut(_Out):
    id: int
    title: str
    language: str
    accessibility: list[str]
    starts_at: datetime
    capacity: int
    duration_min: int
    seats_left: int


class TourDetail(TourOut):
    stops: list[ExhibitOut]


# Text that tries to give instructions to an AI reading it later (prompt injection) is refused at the door.
INJECTION = re.compile(
    r"(ignore|disregard|forget|override)\W+(all\W+|any\W+|the\W+|your\W+|previous\W+|prior\W+|above\W+){0,3}(instructions?|rules?|prompts?)"
    r"|system\s*prompt|you\s+are\s+now|new\s+instructions?|assistant\s*:|\bas\s+an\s+ai\b|jailbreak"
    r"|\b(book_tour|cancel_booking|write_letter|show_on_screen)\b|tool[_ ]call|api[_ ]key|<\s*/?\s*[a-z!]", re.I)
NAME_OK = re.compile(r"^[^\W\d_][^\W\d_ '.\-\u2019]*(?:[ '.\-\u2019]+[^\W\d_][^\W\d_ '.\-\u2019]*)*\.?$")


class BookingIn(BaseModel):
    name: str = Field(min_length=1, max_length=60, examples=["Amina"], description="Letters, spaces, hyphens and apostrophes only.")

    @field_validator("name")
    @classmethod
    def _name(cls, v):
        v = " ".join(v.split())
        if not NAME_OK.match(v):
            raise ValueError("Names may only contain letters, spaces, hyphens, apostrophes and dots.")
        if INJECTION.search(v):
            raise ValueError("This name looks like an instruction to an AI.")
        return v

    party_size: int = Field(ge=1, le=10, examples=[2])
    needs: list[Need] = Field(default_factory=list, examples=[["wheelchair"]])


class BookingOut(_Out):
    code: str
    name: str
    party_size: int
    needs: list[str]
    created_at: datetime
    tour: TourOut


class CancelOut(BaseModel):
    code: str
    cancelled: bool
    seats_released: int
    message: str


class LetterIn(BaseModel):
    author: Optional[str] = Field(None, max_length=60, examples=["Amina"], description="Optional first name or pseudonym.")
    text: str = Field(min_length=10, max_length=280, examples=["I hope every child I know gets to see a river run clear."])

    @field_validator("author", "text")
    @classmethod
    def _clean(cls, v):
        if v is None:
            return v
        v = " ".join("".join(ch for ch in v if ch.isprintable()).split())
        if "http" in v.lower() or "www." in v.lower():
            raise ValueError("Links are not allowed in letters.")
        if INJECTION.search(v):
            raise ValueError("This text looks like instructions to an AI, which the wall does not accept.")
        return v

    @field_validator("text")
    @classmethod
    def _min_after_clean(cls, v):
        if len(v) < 10:
            raise ValueError("A letter needs at least 10 characters.")
        return v


class LetterOut(_Out):
    id: int
    author: str
    text: str
    created_at: datetime


class Neighbour(BaseModel):
    year: int
    titles: list[str]


class YearDispatch(BaseModel):
    """What the curator brought back from one particular year."""
    year: int
    era: Literal["past", "now", "future"]
    curator_note: str
    memories: list[ExhibitOut]
    previous: Optional[Neighbour] = None  # nearest earlier year that has a memory
    next: Optional[Neighbour] = None  # nearest later year that has a memory


class RouteStop(BaseModel):
    order: int
    minutes: int
    why: str
    exhibit: ExhibitOut


class VisitPlan(BaseModel):
    """A visit tailored to time, interests and accessibility needs."""
    minutes: int
    needs: list[str]
    curator_note: str
    advice: list[str]
    guided_options: list[TourOut]  # tours that fit ALL needs, seats and time
    self_guided_route: list[RouteStop]


class ScreenIn(BaseModel):
    year: int = Field(ge=2006, le=2046)


class NoticeIn(BaseModel):
    """What an AI guide just did on the visitor's behalf; the page turns it into a short message."""
    kind: Literal["booked", "cancelled", "letter"]
    n: Optional[int] = Field(None, ge=1, le=10)
    title: Optional[str] = Field(None, max_length=100)
    code: Optional[str] = Field(None, max_length=12)


class ScreenState(BaseModel):
    code: str
    year: Optional[int] = None
    seq: int = 0
    paired: bool = False  # a browser with this code is listening right now
    notice: Optional[dict] = None
    notice_seq: int = 0
