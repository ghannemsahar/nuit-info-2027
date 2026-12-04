import {
  Accessibility, Anchor, Atom, Beef, Bot, Bus, CookingPot, Dna, Droplets, Factory, Fan, Fish, Footprints, GlassWater,
  HandCoins, Handshake, Hexagon, Languages, Leaf, Library, Map, MessagesSquare, Moon, Orbit, PersonStanding, Pickaxe,
  RadioTower, Satellite, ShieldPlus, Smartphone, Sparkles, Sprout, Stethoscope, Syringe, Telescope, TestTube, Ticket,
  Trees, TrendingDown, Waves, Wheat, Wrench, Aperture, Sun,
} from "lucide-react";
import PHOTOS from "../images.json";

/* The subject engraved on each memory's plate, keyed by the exhibit's canonical (API) title. */
const MOTIF = {
  "Small Loans, Big Change": HandCoins, "The Internet in Your Pocket": Smartphone, "The Great Ring Switches On": Atom,
  "A Telescope Hunting Planets": Telescope, "Thirty-Three Come Home": Pickaxe, "The Pocket Lab": TestTube,
  "The Missing Particle": Orbit, "A Burger Grown in a Lab": Beef, "Landing on a Comet": Satellite,
  "Cubesats in Every Classroom": Satellite, "The Paris Agreement": Handshake, "Hearing Space Ripple": Waves,
  "Medicine Written in Genes": Dna, "The Seed Vault Postcard": Sprout, "The Open Interpreter": MessagesSquare,
  "The First Picture of a Black Hole": Aperture, "Vaccines in Record Time": Syringe, "First Flight on Another Planet": Fan,
  "The Deepest Look into Space": Sparkles, "A Treaty for the High Seas": Anchor, "One Shot Against Many": ShieldPlus,
  "The Library of Things": Library, "Right to Repair": Wrench, "The Last Paper Ticket": Ticket, "The Quiet Bus": Bus,
  "The Last Coal Shift": Factory, "Clean Cooking for All": CookingPot, "Everyone Can Read the Web": Accessibility,
  "Hello, Lunar Base": Moon, "Cities with Canopies": Trees, "Sea Gardens": Leaf, "Bee Passport": Hexagon,
  "The Pocket Doctor": Stethoscope, "The Quiet Continent": Map, "Debris Sweepers": Bot, "A Year Without Famine": Wheat,
  "Rivers Run Clear": Fish, "The Town Square Network": RadioTower, "Water from the Sun": Droplets,
  "Prosthetics for Everyone": PersonStanding, "The Language Garden": Languages, "First Footsteps on Mars": Footprints,
  "The Carbon Ledger": TrendingDown, "A Jar of 2046 Rain": GlassWater,
};

const ROMAN = [[40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
const roman = (n) => ROMAN.reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, "");

/* A memory's picture: a real, freely licensed photograph printed like an archive print (sepia for the past,
   a blue cyanotype for the future), with its credit. Without a photo: an engraved plate. */
export default function Plate({ id, year, canonical, alt, creditLabel = "Photo" }) {
  const photo = PHOTOS[canonical];
  if (photo) {
    return (
      <>
        <img className={"photo" + (year > 2026 ? " future" : "")} src={photo.path} alt={alt} loading="lazy" decoding="async" width="900" height="1125" />
        <figcaption className="credit">
          {creditLabel}: {photo.author.slice(0, 80)} · <a href={photo.license_url || photo.source} target="_blank" rel="noopener noreferrer">{photo.license}</a> · <a href={photo.source} target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>
        </figcaption>
      </>
    );
  }
  return <Engraving id={id} year={year} canonical={canonical} />;
}

function Engraving({ id, year, canonical }) {
  const Icon = MOTIF[canonical] || Sun;
  const future = year > 2026;
  const ink = future ? "#26466a" : "#4a2f1a";
  const wash = future ? "#e4e8e4" : "#f1e3c4";
  const hatch = `hatch-${id}`;
  return (
    <svg viewBox="0 0 160 200" className="plate" aria-hidden="true" focusable="false">
      <defs>
        <pattern id={hatch} width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="3.2" stroke={ink} strokeWidth="0.45" />
        </pattern>
      </defs>
      <rect width="160" height="200" fill={wash} />
      <rect x="9" y="9" width="142" height="152" fill={`url(#${hatch})`} opacity="0.32" />
      <rect x="6" y="6" width="148" height="188" fill="none" stroke={ink} strokeWidth="1.4" />
      <rect x="9" y="9" width="142" height="182" fill="none" stroke={ink} strokeWidth="0.5" />
      <line x1="9" y1="161" x2="151" y2="161" stroke={ink} strokeWidth="0.5" />
      <circle cx="80" cy="85" r="50" fill={wash} stroke={ink} strokeWidth="1.1" />
      <circle cx="80" cy="85" r="45" fill="none" stroke={ink} strokeWidth="0.5" strokeDasharray="1.5 2.2" />
      <Icon x={50} y={55} width={60} height={60} color={ink} strokeWidth={1.15} />
      <text x="80" y="180" textAnchor="middle" fill={ink} fontFamily="'Courier Prime', 'Courier New', monospace" fontSize="10" letterSpacing="1.5">
        PL. {roman(id)} · {year}
      </text>
    </svg>
  );
}
