# What Went Right — Le musée des réussites de l'Humanité, 2006 → 2046

> *« Je reviens de 2046. »* Un musée commenté par un voyageur du temps : six salles, 44 souvenirs (un pour chaque année de 2006 à 2046) de ce que nous avons réussi,
> des visites guidées, un mur de lettres — **ouvert à toutes et tous** — et un **serveur MCP** pour qu'une IA le visite avec vous.
>
> *EN: a museum of humanity's successes curated by someone just back from 2046. Accessible by design, with an MCP server so an AI assistant can use the site like a real visitor.*

Projet de la Nuit de l'Info 2026 — sujet national « Musée des réussites » + défi Cyberg « IA qu'à demander » (MCP).

## Le site
- **Voyager dans le temps en défilant** : la page est une frise de 2006 à 2046 ; une frise verticale fixée à gauche montre l'année en cours et permet de sauter à n'importe quel souvenir.
- **Accessibilité d'abord** : vrai curseur natif (clavier, lecteurs d'écran), texte **en langage simple**, **lecture à voix haute**, descriptions d'images visibles,
  contraste élevé, taille du texte, **mouvement réduit** (suit aussi `prefers-reduced-motion`), lien d'évitement, formulaires étiquetés.
- **Français / English** : bouton FR/EN dès l'écran d'entrée (et dans Réglages) ; tout le contenu est traduit.
- **Préparer ma visite** : temps, centre d'intérêt et besoins → parcours + visites guidées compatibles (même moteur que l'outil MCP `plan_visit`).
- **Visites guidées** qui déclarent précisément leur accessibilité (fauteuil, audiodescription, LSF, langage simple, calme) ; la réservation refuse une visite incompatible.
- **Mur des espoirs** : chacun épingle une lettre à 2046.
- Les souvenirs marqués « Fait historique » sont de vrais événements documentés (2006–2023) ; les autres sont des souvenirs imaginés par le conservateur, et tout ce qui suit 2026 vient du futur.

## Le serveur MCP — le Conservateur
14 outils, 6 ressources, 4 prompts, **servi en ligne par le même serveur que le site** (`/mcp`, transport HTTP) :
planification de visite selon les besoins d'accessibilité, réservation et annulation confirmées, lettres, et `show_on_screen` qui **pilote le navigateur du visiteur**.
Sécurité : confirmation humaine avant toute écriture, protection contre l'injection de prompt, validation des entrées, limites de débit, jeton optionnel.
➜ **Brancher un client MCP + détail des outils et de la sécurité : [mcp-server/README.md](mcp-server/README.md)**

## Lancer en local
```bash
pip install -r backend/requirements.txt
cd frontend && npm install && npm run build && cd ..      # le backend sert le site construit
cd backend && uvicorn main:app                            # première exécution : la base se remplit toute seule
# site  http://127.0.0.1:8000      API  /docs      MCP  /mcp
```
Développement avec rechargement : `npm run dev` dans `frontend/` (proxy vers :8000).
Tests : `cd backend && python -m pytest -q` (API, sécurité) · `python mcp-server/test_client.py http://127.0.0.1:8000/mcp` (MCP).

## Déployer sur Railway
Une seule image Docker contient le site, l'API et le MCP (`Dockerfile` + `railway.json`).

**Depuis GitHub (le plus simple)**
1. Pousser le dépôt sur GitHub.
2. [railway.com](https://railway.com) → *New Project → Deploy from GitHub repo* → choisir le dépôt. Railway détecte le `Dockerfile` et construit tout seul.
3. Service → *Settings → Networking → Generate Domain* : vous obtenez `https://<nom>.up.railway.app` (site, `/docs`, `/mcp`).

**Ou en ligne de commande**
```bash
npm i -g @railway/cli
railway login
railway init            # nouveau projet
railway up              # construit et déploie le dossier courant
railway domain          # génère l'URL publique
```
- Variables (onglet *Variables*) : `MCP_TOKEN` (jeton Bearer pour `/mcp`, optionnel), `CORS_ORIGINS` (défaut `*`). `PORT` est fourni par Railway.
- La base SQLite est dans le conteneur et **se re-remplit à chaque démarrage** : parfait pour une démo. Pour la conserver, ajouter un *Volume* monté sur `/data` et la variable `RAILWAY_RUN_UID=0`.
- Vérifier : `https://<nom>.up.railway.app/health` doit répondre `{"ok":true,...}`, puis `python mcp-server/test_client.py https://<nom>.up.railway.app/mcp`.

**Nom de domaine** : l'URL `*.up.railway.app` suffit. Un domaine perso se branche dans *Settings → Networking → Custom Domain*.

## Structure
```
backend/      FastAPI + SQLite : models.py, main.py (API, sécurité, montage MCP), seed.py, tests/
frontend/     React + Vite + GSAP (le site)
mcp-server/   server.py (le Conservateur), test_client.py, README
Dockerfile, railway.json, .dockerignore, .gitignore
prototype-plain/   premier prototype HTML (archive)
```

## API (chaque opération a un `operation_id` clair = nom de l'outil MCP)
`list_rooms` · `get_room` · `search_exhibits` · `get_exhibit` · `travel_to_year` · `plan_visit` · `find_tours` · `get_tour` ·
`book_tour` · `get_booking` · `cancel_booking` · `read_letters` · `write_letter` · `show_on_screen` — documentation interactive sur `/docs`.

## Limites assumées (une nuit)
Pas de comptes (le code de réservation est le seul identifiant), messages d'erreur du serveur en anglais,
planches gravées (illustrations vectorielles) plutôt que des photos, pas de paiement.
