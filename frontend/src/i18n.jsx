import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { FR_EXHIBITS, FR_ROOMS, TOUR_TITLES } from "./content-fr";
import { AR_EXHIBITS, AR_ROOMS, AR_TOURS } from "./content-ar";
import { AR } from "./i18n-ar";

export const LANGS = [["en", "English", "EN"], ["fr", "Français", "FR"], ["ar", "العربية", "ع"]];

export const NEEDS = ["wheelchair", "audio_described", "sign_language", "easy_read", "quiet"];

const D = {
  en: {
    skip: "Skip to the rooms and the full list of memories",
    "intro.kicker": "Museum of Humanity · 2006 → 2046",
    "intro.l1": "I have just come back", "intro.l2": "from",
    "intro.p": "Steer with your cursor, your arrow keys or your finger. I'll show you what we did, and what we will do.",
    "intro.enter": "Enter the time machine",
    "title.1": "What Went", "title.2": "Right",
    "hero.curated": "Curated by someone who just got back from 2046.",
    "hero.mouse": "Move your cursor to the right edge of the screen to go forward in time, to the left edge to go back.",
    "hero.touch": "Drag the dial to travel through time.",
    "hero.keys": "Keyboard: arrow keys on the dial.",
    "era.past": "The past. What we remember.", "era.now": "Now. Where it all turns.",
    "era.future": "A souvenir from the future. I brought this back for you.",
    "panel.prev": "previous memory", "panel.next": "next memory",
    "panel.closed": "The museum is closed right now: {e}",
    "ex.no": "No.", "ex.future": "from the future", "ex.imgdesc": "Image description:",
    "ex.read": "Read aloud", "ex.stop": "Stop reading",
    "static.title": "Static on the line…", "static.body": "Nothing was filed for {y}. The signal is quiet, but there are memories close by.",
    "dial.label": "Travel to a year. Left and right arrow keys move one year, Page Up and Page Down five. Home and End jump to 2006 and 2046.",
    "dial.now": "2026 · now", "dial.some": "{y}: {titles}", "dial.none": "{y}: nothing filed",
    "status.some": "{y}. {titles}.", "status.none": "{y}. Nothing filed this year.",
    surprise: "✦ Surprise me",
    "tools.toggle": "Settings", "tools.smaller": "Smaller text", "tools.larger": "Larger text",
    "tools.hc": "High contrast", "tools.plain": "Plain language", "tools.calm": "Calm motion",
    "tools.pair": "Pair an AI guide", "tools.lang": "Language",
    "pair.help": "Tell your AI assistant: “my museum code is {c}”, then ask it to take you to a year.",
    "pair.aria": "Your pairing code is {c}",
    "note.aria": "A note from the curator", "note.text": "Everything in these rooms is true where I come from. Medicine that reached the last village. Rivers that came back. A Moon shared by everyone. Take your time. Go through it at your own speed.",
    "tl.nav": "Timeline, 2006 to 2046", "tl.now": "now", "tl.scroll": "Scroll to travel through time",
    "tl.leaving": "You are leaving 2026.", "tl.leavingBody": "Everything below has not happened yet. These are souvenirs I brought back from the future.",
    "tl.end": "2046. This is where I came from. Now it is your turn.",
    "tl.decade": "The {d}s", "stamp.past": "Archive", "stamp.now": "Present day", "stamp.future": "Souvenir from the future",
    "badge.real": "Documented event", "badge.fic": "From the curator's memory",
    "rooms.title": "The rooms", "rooms.temp": "Temporary exhibition · until {d}", "rooms.perm": "Permanent collection",
    "rooms.show": "Show on the timeline",
    "need.wheelchair": "Wheelchair access", "need.audio_described": "Audio description", "need.sign_language": "Sign language",
    "need.easy_read": "Easy-read", "need.quiet": "Quiet visit",
    "tours.kicker": "Guided visits", "tours.title": "Come with a guide.",
    "tours.lead": "Every tour says exactly what it offers. Tell us what you need and we only show the tours that fit.",
    "tours.legend": "I need…", "tours.all": "All upcoming tours",
    "tours.none": "No upcoming tour offers all of that at once. Try removing one need, or ask us.",
    "tours.error": "Could not load tours: {e}", "tours.accessibility": "Accessibility offered",
    "tours.seats": "{n} seats left", "tours.seat1": "1 seat left", "tours.full": "Fully booked",
    "tours.book": "Book a seat", "tours.min": "{n} min",
    "plan.title": "Plan my visit", "plan.lead": "Tell us your time and what interests you. We build a route and find the tours that fit the needs ticked below.",
    "plan.minutes": "How much time do you have?", "plan.interest": "What interests you?",
    "plan.any": "A bit of everything", "plan.go": "Plan my visit", "plan.loading": "Planning…",
    "plan.guided": "Guided tours that fit you", "plan.noGuided": "No guided tour fits all of that. Here is a route you can follow on your own.",
    "plan.route": "Your own route", "plan.summary": "{n} memories · about {m} minutes",
    "theme.health": "Health", "theme.climate": "Climate", "theme.space": "Space", "theme.digital": "Digital", "theme.unusual": "Small wonders", "theme.society": "The common good",
    "advice.wheelchair": "Every room is step-free. Tours marked wheelchair access follow the lift route.",
    "advice.audio_described": "Each memory has an image description, and “Read aloud” speaks it.",
    "advice.sign_language": "Sign-language tours are led in LSF. A guided tour is the best fit.",
    "advice.easy_read": "Plain-language text is included with every stop.",
    "advice.quiet": "Quiet visits keep groups small. The route allows extra time at each memory.",
    "book.title": "Book a seat", "book.done": "You're booked.", "book.code": "Your booking code is",
    "book.recap": "{n} for {name} on “{tour}”. Keep this code: it is your ticket.",
    "book.name": "Your name", "book.party": "How many people?", "book.needs": "Needs for this visit",
    "book.cancel": "Cancel", "book.confirm": "Confirm booking", "book.busy": "Booking…", "book.close": "Close",
    "book.seat1": "1 seat", "book.seatN": "{n} seats",
    "letters.kicker": "The wall of hopes", "letters.title": "Write to 2046.",
    "letters.lead": "What do you hope we get right? Leave a short letter. It stays on the wall for the next visitor.",
    "letters.label": "Your letter", "letters.help": "10 to 280 characters. No links.", "letters.author": "Your first name (optional)",
    "letters.go": "Pin my letter", "letters.busy": "Pinning…", "letters.ok": "Your letter is pinned to the wall. Thank you.",
    "letters.list": "Letters left by visitors", "letters.empty": "The wall is empty. Be the first.", "letters.anon": "A visitor",
    "toast.travel": "Your AI guide took you to {y}.", "toast.booked1": "Your AI guide booked 1 seat on “{t}”. Code {c}.",
    "toast.bookedN": "Your AI guide booked {n} seats on “{t}”. Code {c}.", "toast.cancelled": "Your AI guide cancelled booking {c}.",
    "toast.letter": "Your AI guide pinned a letter to the wall.",
    "foot.text": "Everything here was brought back from 2046. Memories after 2026 are souvenirs from the future.",
    "foot.top": "↑ Return to 2026",
    "photo.credit": "Photo",
  },
  fr: {
    skip: "Aller aux salles et à la liste complète des souvenirs",
    "intro.kicker": "Musée de l'Humanité · 2006 → 2046",
    "intro.l1": "Je reviens", "intro.l2": "de",
    "intro.p": "Pilotez avec le curseur, les flèches du clavier ou le doigt. Je vous montre ce que nous avons fait, et ce que nous ferons.",
    "intro.enter": "Entrer dans la machine à remonter le temps",
    "title.1": "Ce qui a", "title.2": "réussi",
    "hero.curated": "Commenté par quelqu'un qui revient de 2046.",
    "hero.mouse": "Amenez le curseur au bord droit de l'écran pour avancer dans le temps, au bord gauche pour reculer.",
    "hero.touch": "Faites glisser le cadran pour voyager dans le temps.",
    "hero.keys": "Clavier : flèches sur le cadran.",
    "era.past": "Le passé. Ce dont on se souvient.", "era.now": "Maintenant. Là où tout bascule.",
    "era.future": "Un souvenir du futur. Je l'ai rapporté pour vous.",
    "panel.prev": "souvenir précédent", "panel.next": "souvenir suivant",
    "panel.closed": "Le musée est fermé pour le moment : {e}",
    "ex.no": "N°", "ex.future": "venu du futur", "ex.imgdesc": "Description de l'image :",
    "ex.read": "Écouter", "ex.stop": "Arrêter la lecture",
    "static.title": "Friture sur la ligne…", "static.body": "Rien n'a été rangé pour {y}. Le signal est faible, mais il y a des souvenirs tout près.",
    "dial.label": "Voyager vers une année. Flèches gauche et droite : une année ; Page haut et Page bas : cinq ; Début et Fin : 2006 et 2046.",
    "dial.now": "2026 · maintenant", "dial.some": "{y} : {titles}", "dial.none": "{y} : rien",
    "status.some": "{y}. {titles}.", "status.none": "{y}. Rien cette année-là.",
    surprise: "✦ Surprenez-moi",
    "tools.toggle": "Réglages", "tools.smaller": "Texte plus petit", "tools.larger": "Texte plus grand",
    "tools.hc": "Contraste élevé", "tools.plain": "Langage simple", "tools.calm": "Animations réduites",
    "tools.pair": "Appairer un guide IA", "tools.lang": "Langue",
    "pair.help": "Dites à votre assistant IA : « mon code du musée est {c} », puis demandez-lui de vous emmener à une année.",
    "pair.aria": "Votre code d'appairage est {c}",
    "note.aria": "Un mot du conservateur", "note.text": "Tout ce qui se trouve dans ces salles est vrai là d'où je viens. Des soins qui ont atteint le dernier village. Des rivières revenues à la vie. Une Lune partagée par tous. Prenez votre temps. Avancez à votre rythme.",
    "tl.nav": "Frise chronologique, de 2006 à 2046", "tl.now": "maintenant", "tl.scroll": "Faites défiler pour voyager dans le temps",
    "tl.leaving": "Vous quittez 2026.", "tl.leavingBody": "Tout ce qui suit n'est pas encore arrivé. Ce sont des souvenirs que j'ai rapportés du futur.",
    "tl.end": "2046. C'est de là que je viens. À vous de jouer.",
    "tl.decade": "Les années {d}", "stamp.past": "Archive", "stamp.now": "Aujourd'hui", "stamp.future": "Souvenir du futur",
    "badge.real": "Fait historique", "badge.fic": "Souvenir du conservateur",
    "rooms.title": "Les salles", "rooms.temp": "Exposition temporaire · jusqu'au {d}", "rooms.perm": "Collection permanente",
    "rooms.show": "Voir sur la frise",
    "need.wheelchair": "Accès fauteuil roulant", "need.audio_described": "Audiodescription", "need.sign_language": "Langue des signes",
    "need.easy_read": "Facile à lire", "need.quiet": "Visite calme",
    "tours.kicker": "Visites guidées", "tours.title": "Venez avec un guide.",
    "tours.lead": "Chaque visite dit précisément ce qu'elle propose. Dites-nous ce dont vous avez besoin : nous ne montrons que les visites adaptées.",
    "tours.legend": "J'ai besoin de…", "tours.all": "Toutes les prochaines visites",
    "tours.none": "Aucune visite à venir ne propose tout cela à la fois. Retirez un besoin, ou contactez-nous.",
    "tours.error": "Impossible de charger les visites : {e}", "tours.accessibility": "Accessibilité proposée",
    "tours.seats": "{n} places restantes", "tours.seat1": "1 place restante", "tours.full": "Complet",
    "tours.book": "Réserver", "tours.min": "{n} min",
    "plan.title": "Préparer ma visite", "plan.lead": "Dites-nous votre temps et ce qui vous intéresse. Nous composons un parcours et trouvons les visites adaptées aux besoins cochés ci-dessous.",
    "plan.minutes": "De combien de temps disposez-vous ?", "plan.interest": "Qu'est-ce qui vous intéresse ?",
    "plan.any": "Un peu de tout", "plan.go": "Composer ma visite", "plan.loading": "Composition…",
    "plan.guided": "Visites guidées adaptées", "plan.noGuided": "Aucune visite guidée ne convient à tout cela. Voici un parcours à faire par vous-même.",
    "plan.route": "Votre parcours", "plan.summary": "{n} souvenirs · environ {m} minutes",
    "theme.health": "Santé", "theme.climate": "Climat", "theme.space": "Espace", "theme.digital": "Numérique", "theme.unusual": "Petites merveilles", "theme.society": "Le bien commun",
    "advice.wheelchair": "Toutes les salles sont de plain-pied. Les visites « accès fauteuil » suivent le parcours avec ascenseur.",
    "advice.audio_described": "Chaque souvenir a une description d'image, que « Écouter » lit à voix haute.",
    "advice.sign_language": "Les visites en langue des signes sont menées en LSF. Une visite guidée est le meilleur choix.",
    "advice.easy_read": "Un texte en langage simple accompagne chaque étape.",
    "advice.quiet": "Les visites calmes gardent de petits groupes. Le parcours laisse plus de temps à chaque souvenir.",
    "book.title": "Réserver", "book.done": "C'est réservé.", "book.code": "Votre code de réservation est",
    "book.recap": "{n} pour {name} sur « {tour} ». Gardez ce code : c'est votre billet.",
    "book.name": "Votre nom", "book.party": "Combien de personnes ?", "book.needs": "Besoins pour cette visite",
    "book.cancel": "Annuler", "book.confirm": "Confirmer la réservation", "book.busy": "Réservation…", "book.close": "Fermer",
    "book.seat1": "1 place", "book.seatN": "{n} places",
    "letters.kicker": "Le mur des espoirs", "letters.title": "Écrire à 2046.",
    "letters.lead": "Qu'espérez-vous que nous réussissions ? Laissez une courte lettre. Elle restera sur le mur pour le prochain visiteur.",
    "letters.label": "Votre lettre", "letters.help": "10 à 280 caractères. Pas de liens.", "letters.author": "Votre prénom (facultatif)",
    "letters.go": "Épingler ma lettre", "letters.busy": "Épinglage…", "letters.ok": "Votre lettre est épinglée au mur. Merci.",
    "letters.list": "Lettres laissées par les visiteurs", "letters.empty": "Le mur est vide. Soyez le premier.", "letters.anon": "Un visiteur",
    "toast.travel": "Votre guide IA vous a emmené en {y}.", "toast.booked1": "Votre guide IA a réservé 1 place sur « {t} ». Code {c}.",
    "toast.bookedN": "Votre guide IA a réservé {n} places sur « {t} ». Code {c}.", "toast.cancelled": "Votre guide IA a annulé la réservation {c}.",
    "toast.letter": "Votre guide IA a épinglé une lettre au mur.",
    "foot.text": "Tout ceci a été rapporté de 2046. Les souvenirs après 2026 sont des souvenirs du futur.",
    "foot.top": "↑ Retour en 2026",
    "photo.credit": "Photo",
  },
  ar: AR,
};

const Ctx = createContext(null);
const initial = () => {
  try { const v = localStorage.getItem("lang"); if (["en", "fr", "ar"].includes(v)) return v; } catch { /* blocked */ }
  const nav = (navigator.language || "en").toLowerCase();
  return nav.startsWith("fr") ? "fr" : nav.startsWith("ar") ? "ar" : "en";
};

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(initial);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === "ar" ? "rtl" : "ltr"; }, [lang]);
  const setLang = useCallback((l) => { setLangState(l); try { localStorage.setItem("lang", l); } catch { /* ignore */ } }, []);

  const value = useMemo(() => {
    const t = (key, vars = {}) => (D[lang][key] ?? D.en[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
    const loc = {
      exhibit: (e) => {
        const f = (lang === "fr" && FR_EXHIBITS[e.title]) || (lang === "ar" && AR_EXHIBITS[e.title]);
        return f ? { ...e, title: f[0], summary: f[1], easy_read: e.easy_read ? f[2] : e.easy_read, image_alt: f[3] } : e;
      },
      room: (r) => {
        const f = (lang === "fr" && FR_ROOMS[r.name]) || (lang === "ar" && AR_ROOMS[r.name]);
        return f ? { ...r, name: f[0], description: f[1] } : r;
      },
      tour: (title) => (lang === "ar" ? AR_TOURS[title] : TOUR_TITLES[lang]?.[title]) ?? title,
    };
    const locale = lang === "fr" ? "fr-FR" : lang === "ar" ? "ar" : "en-GB";
    return { lang, setLang, t, loc, locale };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
