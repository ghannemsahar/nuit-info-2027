"""Fill museum.db with demo content.  Run:  python seed.py   (resets the database).

All exhibits are fiction: memories brought back from 2046 by the museum's curator.
"""
from datetime import date, datetime, timedelta

from sqlalchemy import func, select

from models import Base, Exhibit, Letter, Room, SessionLocal, Tour, engine

# (name, theme, kind, open_until_days, description, [exhibits])
# exhibit = (title, year, summary, easy_read, alt, tags)
ROOMS = [
    ("Hall of Healing", "health", "permanent", None,
     "Forty years of medicine, from lab bench to village clinic.", [
        ("The Pocket Lab", 2011, "Credit-card sized diagnostic strips reach rural clinics, turning a two-week lab wait into a ten-minute reading.",
         "Small tests, as big as a bank card, tell a nurse what is wrong in ten minutes.", "A hand holding a small paper diagnostic strip with three coloured lines.", ["medicine", "access"]),
        ("One Shot Against Many", 2024, "A single seasonal injection protects against several widespread infections, cutting winter hospital stays across a whole region.",
         "One injection protects you from many illnesses. Fewer people go to hospital in winter.", "A row of children holding up bandaged arms and smiling.", ["medicine", "vaccines"]),
        ("The Quiet Continent", 2037, "The first continent declares itself free of malaria, ending a disease that shaped history for millennia.",
         "A whole continent has no more malaria. This was a very old problem.", "A map of a continent coloured entirely green.", ["medicine", "milestone"]),
        ("Prosthetics for Everyone", 2043, "Printed, repairable limbs cost less than a smartphone and are fitted in an afternoon in any town.",
         "Artificial arms and legs are cheap and quick to make. Any town can do it.", "A child running with a bright blue printed prosthetic leg.", ["medicine", "design", "access"]),
     ]),
    ("Climate Gallery", "climate", "permanent", None,
     "How we bent the curve: energy, cities and living soil.", [
        ("The Last Coal Shift", 2029, "A final coal plant closes with a ceremony; its workers are already employed building the grid that replaced it.",
         "The last coal power plant closes. The workers have new jobs building clean energy.", "Workers in hard hats waving beside a cooling tower at sunset.", ["energy", "work"]),
        ("Cities with Canopies", 2033, "Rooftop forests and shaded streets lower summer temperatures in dense cities by several degrees.",
         "Cities plant trees on roofs and streets. Summer is less hot.", "A street lined with tall trees and a green rooftop garden above it.", ["cities", "nature"]),
        ("Rivers Run Clear", 2040, "Industrial water recycling becomes the norm, and fish return to rivers that were once declared dead.",
         "Factories clean and reuse their water. Fish come back to the rivers.", "A clear river with a silver fish visible near the surface.", ["water", "nature"]),
        ("The Carbon Ledger", 2046, "Atmospheric carbon begins to fall for the first full year on record, thanks to restored soil and forests.",
         "For the first time, there is less carbon in the air than the year before.", "A line graph that bends downward for the first time.", ["milestone", "data"]),
     ]),
    ("Orbit & Beyond", "space", "permanent", None,
     "From small satellites to a permanent footprint on the Moon.", [
        ("Cubesats in Every Classroom", 2015, "Shoebox-sized satellites built by students orbit the Earth and send back their own data.",
         "Students build tiny satellites. The satellites go to space and send messages.", "A group of students holding a small metallic cube with solar panels.", ["space", "education"]),
        ("Hello, Lunar Base", 2032, "A shared international outpost opens on the Moon, open to scientists from any country.",
         "People from many countries live and work together on the Moon.", "Small white buildings on grey dust under a black sky.", ["space", "cooperation"]),
        ("Debris Sweepers", 2038, "A fleet of robotic sweepers clears dangerous junk from orbit, keeping satellites safe.",
         "Robots clean old broken things out of space.", "A small robot with a net drifting near the Earth's edge.", ["space", "robots"]),
        ("First Footsteps on Mars", 2045, "A six-person crew from four continents takes the first steps on Mars.",
         "Six people from four continents walk on Mars for the first time.", "A single footprint in red dust.", ["space", "milestone"]),
     ]),
    ("Digital Commons", "digital", "permanent", None,
     "Tools and agreements that let everyone take part online.", [
        ("The Open Interpreter", 2019, "Real-time translation in pocket devices lets two strangers talk in languages neither speaks.",
         "A small device translates speech right away, so people with different languages can talk.", "Two people laughing while one holds a phone between them.", ["language", "access"]),
        ("Right to Repair", 2026, "Laws require devices to be repairable for ten years, and an economy of local repair shops grows.",
         "Phones and computers must be easy to fix. Repair shops open in many towns.", "A repair workbench covered with open phones and small tools.", ["law", "work"]),
        ("Everyone Can Read the Web", 2031, "Accessibility becomes the default: every page is readable aloud, in plain language and by touch.",
         "All websites can be read aloud, written simply, and used by touch.", "A hand reading a braille display next to a screen.", ["access", "web"]),
        ("The Town Square Network", 2041, "Community-owned networks bring fast, cheap internet to every village.",
         "Villages build their own internet. It is fast and cheap.", "A small antenna on a village rooftop with a goat in the foreground.", ["network", "cooperation"]),
     ]),
    ("Cabinet of Small Wonders", "unusual", "temporary", 60,
     "A temporary collection of curious objects: the small things that quietly mattered.", [
        ("The Seed Vault Postcard", 2018, "A postcard mailed from a mountain seed vault, with a real seed glued to the card.",
         "A postcard with a real seed. It came from a safe place that keeps seeds.", "A postcard with a small brown seed taped to it.", ["unusual", "nature"]),
        ("The Last Paper Ticket", 2027, "The final printed transit ticket, kept as a curiosity after tap-to-ride took over.",
         "The very last paper bus ticket ever printed.", "A faded paper ticket with a hole punch in the corner.", ["unusual", "transport"]),
        ("Bee Passport", 2035, "A tiny ID chip for a beehive, tracking pollination routes across a valley.",
         "A tiny tag on a beehive that shows where the bees fly.", "A wooden beehive with a small green tag on its door.", ["unusual", "nature", "data"]),
        ("A Jar of 2046 Rain", 2046, "Rain collected on the day the curator returned. It is clean enough to drink, and was labelled as such.",
         "A jar of rain from 2046. The water is clean enough to drink.", "A glass jar of clear water with a handwritten label.", ["unusual", "water"]),
     ]),
]

# (title, language, accessibility, days_from_now, hour, capacity, exhibit titles in order)
TOURS = [
    ("2006 to 2046 in 45 minutes", "en", ["wheelchair", "audio_described", "easy_read"], 1, 10, 12,
     ["The Pocket Lab", "Cities with Canopies", "Hello, Lunar Base", "The Open Interpreter", "The Carbon Ledger"]),
    ("Les grandes victoires de la santé", "fr", ["wheelchair", "quiet"], 1, 14, 8,
     ["The Pocket Lab", "One Shot Against Many", "The Quiet Continent", "Prosthetics for Everyone"]),
    ("Visite en langue des signes : le numérique pour tous", "lsf", ["wheelchair", "sign_language", "easy_read"], 2, 11, 6,
     ["The Open Interpreter", "Everyone Can Read the Web", "The Town Square Network", "Right to Repair"]),
    ("Petites merveilles (visite calme)", "fr", ["wheelchair", "audio_described", "easy_read", "quiet"], 3, 16, 5,
     ["The Seed Vault Postcard", "The Last Paper Ticket", "Bee Passport", "A Jar of 2046 Rain"]),
]


DURATIONS = [45, 40, 60, 40]  # minutes, in the same order as TOURS

LETTERS = [
    ("Amina", "I hope no child I know ever has to choose between a doctor and a meal."),
    ("Lucas", "By 2046 I want the river behind my grandmother's house to be clean enough to swim in."),
    ("A visitor", "Thank you for coming back to tell us it works out. We needed to hear it."),
]


def seed(reset: bool = True) -> None:
    """Fill the database. reset=True wipes everything first; reset=False only fills an empty one."""
    if reset:
        Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    db = SessionLocal()
    ids: dict[str, int] = {}
    for name, theme, kind, days, desc, exhibits in ROOMS:
        room = Room(name=name, theme=theme, kind=kind, description=desc,
                    open_until=date.today() + timedelta(days=days) if days else None)
        db.add(room)
        db.flush()
        for title, year, summary, easy, alt, tags in exhibits:
            ex = Exhibit(room_id=room.id, title=title, year=year, summary=summary,
                         easy_read=easy, image_alt=alt, tags=tags,
                         image_url=f"/static/img/{title.lower().replace(' ', '-')}.jpg")
            db.add(ex)
            db.flush()
            ids[title] = ex.id
    for (title, lang, access, days, hour, cap, stops), mins in zip(TOURS, DURATIONS):
        start = (datetime.now() + timedelta(days=days)).replace(hour=hour, minute=0, second=0, microsecond=0)
        db.add(Tour(title=title, language=lang, accessibility=access, starts_at=start, capacity=cap,
                    duration_min=mins, stops=[ids[s] for s in stops]))
    for author, text in LETTERS:
        db.add(Letter(author=author, text=text))
    db.commit()
    db.close()
    print(f"Seeded {len(ROOMS)} rooms, {len(ids)} exhibits, {len(TOURS)} tours, {len(LETTERS)} letters.")


def ensure_seeded() -> None:
    """Called at server start: fill an empty database (first deploy), leave existing data alone."""
    Base.metadata.create_all(engine)
    db = SessionLocal()
    empty = db.scalar(select(func.count(Room.id))) == 0
    db.close()
    if empty:
        seed(reset=False)


def roll_tours(db) -> None:
    """Tours are weekly: one that has started is moved to its next weekly slot and its old
    bookings are cleared, so a long-running deployment never runs out of upcoming tours."""
    now = datetime.now()
    changed = False
    for t in db.scalars(select(Tour).where(Tour.starts_at < now)):
        weeks = (now - t.starts_at).days // 7 + 1
        t.starts_at = t.starts_at + timedelta(weeks=weeks)
        for b in list(t.bookings):
            db.delete(b)
        changed = True
    if changed:
        db.commit()


if __name__ == "__main__":
    seed(reset=True)
