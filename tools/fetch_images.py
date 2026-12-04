"""Download freely licensed photos from Wikimedia Commons for every museum memory.

Only public-domain / CC0 / CC BY / CC BY-SA files are accepted (no NC/ND). For each memory the script saves a
900px-wide copy to frontend/public/img/ and records title, author, licence and source page in
frontend/src/images.json (shown as a credit under each photo) and backend/images.json (used for image_url).

Run:  python tools/fetch_images.py            (skips memories that already have an image)
      python tools/fetch_images.py --redo "The Pocket Lab"   (search again for one memory)
"""
import html
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / "frontend" / "public" / "img"
MANIFESTS = [ROOT / "frontend" / "src" / "images.json", ROOT / "backend" / "images.json"]
UA = {"User-Agent": "MuseumOfHumanity2046/1.0 (open-source student hackathon project)"}
API = "https://commons.wikimedia.org/w/api.php"
OK_LICENSE = re.compile(r"public domain|^pd|cc0|cc[ -]by(?![- ]?nc)(?![- ]?nd)", re.I)

# memory (canonical API title) -> Commons search query (several, tried in order)
QUERIES = {
    "Small Loans, Big Change": ["Muhammad Yunus"],
    "The Internet in Your Pocket": ["iPhone first generation", "smartphone 2007"],
    "The Great Ring Switches On": ["LHC tunnel CERN", "Large Hadron Collider"],
    "A Telescope Hunting Planets": ["Kepler space telescope"],
    "Thirty-Three Come Home": ["Fenix capsule Chile mine rescue", "Copiapó mining accident rescue"],
    "The Pocket Lab": ["rapid diagnostic test", "malaria rapid diagnostic test"],
    "The Missing Particle": ["CMS Higgs event", "Higgs boson event display"],
    "A Burger Grown in a Lab": ["cultured meat", "in vitro meat"],
    "Landing on a Comet": ["Philae lander", "Rosetta Philae comet"],
    "Cubesats in Every Classroom": ["CubeSat", "CubeSat students"],
    "The Paris Agreement": ["COP21 Paris agreement adoption", "COP21 Paris"],
    "Hearing Space Ripple": ["LIGO Livingston", "LIGO Hanford"],
    "Medicine Written in Genes": ["DNA double helix model", "DNA model"],
    "The Seed Vault Postcard": ["Svalbard Global Seed Vault"],
    "The Open Interpreter": ["interpreter conversation", "translation conversation"],
    "The First Picture of a Black Hole": ["M87 black hole Event Horizon Telescope", "Black hole M87"],
    "Vaccines in Record Time": ["COVID-19 vaccine vials", "COVID-19 vaccine"],
    "First Flight on Another Planet": ["Ingenuity helicopter Mars", "Ingenuity Mars helicopter"],
    "The Deepest Look into Space": ["Webb First Deep Field", "SMACS 0723"],
    "A Treaty for the High Seas": ["humpback whale fluke", "whale tail ocean"],
    "One Shot Against Many": ["child vaccination", "vaccination campaign children"],
    "The Library of Things": ["library of things", "tool library"],
    "Right to Repair": ["repair café", "repair cafe"],
    "The Last Paper Ticket": ["paper bus ticket", "tram ticket paper"],
    "The Quiet Bus": ["electric bus charging", "electric bus"],
    "The Last Coal Shift": ["cooling towers power station", "coal power plant cooling tower"],
    "Clean Cooking for All": ["improved cookstove", "clean cookstove"],
    "Everyone Can Read the Web": ["refreshable braille display", "braille display"],
    "Hello, Lunar Base": ["lunar base concept", "Moon base"],
    "Cities with Canopies": ["Bosco Verticale", "green roof city"],
    "Sea Gardens": ["seaweed farm", "seaweed farming"],
    "Bee Passport": ["beehive apiary", "beehive"],
    "The Pocket Doctor": ["community health worker", "health worker village"],
    "The Quiet Continent": ["Africa satellite image", "Africa from space"],
    "Debris Sweepers": ["Canadarm2", "International Space Station robotic arm"],
    "A Year Without Famine": ["wheat harvest", "wheat field harvest"],
    "Rivers Run Clear": ["clear river underwater fish", "clear mountain river"],
    "The Town Square Network": ["village telecommunication tower", "rural radio mast"],
    "Water from the Sun": ["desalination plant", "solar desalination"],
    "Prosthetics for Everyone": ["prosthetic leg athlete", "running prosthesis"],
    "The Language Garden": ["oral history recording", "storytelling elder"],
    "First Footsteps on Mars": ["Mars surface Curiosity rover", "Mars landscape"],
    "The Carbon Ledger": ["reforestation seedlings", "tree planting"],
    "A Jar of 2046 Rain": ["raindrops on glass", "rain drops window"],
}


def fetch(url):
    """GET with polite back-off: Commons answers 429 when asked too fast."""
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 5:
                raise
            wait = int(e.headers.get("Retry-After") or 0) or 15 * (attempt + 1)
            print(f"   rate-limited, waiting {wait}s")
            time.sleep(wait)


def api(params):
    params = {**params, "format": "json"}
    return json.loads(fetch(API + "?" + urllib.parse.urlencode(params)))


def strip(s):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", s or "")).split())


def find(query, taken):
    r = api({"action": "query", "generator": "search", "gsrsearch": f"filetype:bitmap {query}", "gsrnamespace": 6,
             "gsrlimit": 15, "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime", "iiurlwidth": 900})
    pages = sorted(r.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 99))
    for p in pages:
        ii = (p.get("imageinfo") or [{}])[0]
        md = ii.get("extmetadata", {})
        lic = strip(md.get("LicenseShortName", {}).get("value", ""))
        if ii.get("mime") not in ("image/jpeg", "image/png") or ii.get("width", 0) < 600 or p["title"] in taken:
            continue
        if not OK_LICENSE.search(lic) or re.search(r"\bnc\b|\bnd\b", lic, re.I):
            continue
        return {
            "file": p["title"], "thumb": ii["thumburl"], "source": ii["descriptionurl"], "license": lic,
            "license_url": md.get("LicenseUrl", {}).get("value", ""),
            "author": strip(md.get("Artist", {}).get("value", "")) or "Unknown author",
        }
    return None


def save(man):
    for m in MANIFESTS:
        m.write_text(json.dumps(man, indent=1, ensure_ascii=False), encoding="utf-8")


def slug(t):
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")


def main():
    IMG.mkdir(parents=True, exist_ok=True)
    man = json.loads(MANIFESTS[0].read_text(encoding="utf-8")) if MANIFESTS[0].exists() else {}
    redo = sys.argv[sys.argv.index("--redo") + 1] if "--redo" in sys.argv else None
    if redo:
        man.pop(redo, None)
    for title, queries in QUERIES.items():
        if title in man:
            continue
        taken = {v["file"] for v in man.values()}
        hit = None
        for q in queries:
            hit = find(q, taken)
            time.sleep(1.5)
            if hit:
                break
        if not hit:
            print("NONE  ", title)
            continue
        ext = ".png" if hit["thumb"].lower().endswith(".png") else ".jpg"
        name = slug(title) + ext
        (IMG / name).write_bytes(fetch(hit["thumb"]))
        hit["path"] = "/img/" + name
        man[title] = hit
        save(man)  # after every image, so an interruption loses nothing
        print("OK    ", title, "<-", hit["file"], "|", hit["license"])
        time.sleep(2)
    save(man)
    print(len(man), "images in manifest")


if __name__ == "__main__":
    main()
