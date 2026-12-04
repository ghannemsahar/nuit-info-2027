# Le Conservateur — serveur MCP du Musée 2006→2046

> Défi « IA qu'à demander » : une IA utilise le site comme un vrai visiteur.
> *An AI assistant uses the museum like a real visitor: it plans accessible visits, books tours, writes on the wall of hopes, and can even steer the visitor's own browser.*

Le serveur MCP **n'est pas une démo à part** : il est servi par le même processus que le site et appelle la même API
(`/mcp` sur le site déployé). Ce que l'IA réserve ou écrit apparaît sur le site.

## Se connecter (30 secondes)

**Serveur en ligne (HTTP)** : `https://<votre-site>/mcp`
```bash
claude mcp add --transport http museum https://<votre-site>/mcp
# si MCP_TOKEN est défini côté serveur :
claude mcp add --transport http museum https://<votre-site>/mcp --header "Authorization: Bearer <token>"
```
Claude Desktop / Cursor / autres clients (config JSON) :
```json
{ "mcpServers": { "museum-2046": { "url": "https://<votre-site>/mcp" } } }
```
Clients stdio uniquement : `{ "command": "python", "args": ["<chemin>/mcp-server/server.py"], "env": { "MUSEUM_API_URL": "https://<votre-site>" } }`

**En local** : `pip install -r backend/requirements.txt`, `cd backend && uvicorn main:app`, puis `http://127.0.0.1:8000/mcp`.
Test complet : `python mcp-server/test_client.py http://127.0.0.1:8000/mcp` (ou sans argument pour stdio).

## Les 14 outils

| Outil | Rôle | Type |
|---|---|---|
| `plan_visit` | Compose une visite selon le **temps, les centres d'intérêt et les besoins d'accessibilité** : visites guidées compatibles + parcours libre (plus lent si besoin de langage simple / audio / calme) | lecture |
| `travel_to_year` | « Dépêche » d'une année (2006–2046) : souvenirs, époque, années voisines, mot du conservateur | lecture |
| `search_exhibits`, `get_exhibit`, `list_rooms`, `get_room` | Explorer les salles et les souvenirs (version « langage simple » disponible) | lecture |
| `find_tours`, `get_tour` | Visites guidées filtrées par date, langue et besoins (tous les besoins doivent être couverts) | lecture |
| `book_tour` | **Réserver** des places | écriture, confirmée |
| `get_booking` | Retrouver une réservation par son code `T46-XXXX` | lecture |
| `cancel_booking` | **Annuler** une réservation | destructif, confirmé |
| `read_letters` / `write_letter` | Lire / épingler une lettre sur le **mur des espoirs** (public) | lecture / écriture confirmée |
| `show_on_screen` | **Piloter l'écran du visiteur** : son navigateur voyage dans le temps tout seul | action sur le site |

Astuce : `book_tour`, `cancel_booking` et `write_letter` acceptent aussi `session` (le code d'appairage). Le site affiche alors, en toutes lettres, ce que l'IA vient de faire (« Votre guide IA a réservé 2 places… ») et se met à jour.

Les noms d'outils sont identiques aux `operation_id` de l'API (`/docs`). Chaque outil porte des *annotations*
(`readOnlyHint`, `destructiveHint`…) et une description écrite pour que l'IA choisisse le bon outil.
Aussi exposés : 6 **resources** (`museum://year/2041`, `museum://room/3`, `museum://timeline`, …) et 4 **prompts**
(`curator`, `accessible_visit`, `explain_simply`, `letter_to_2046`).

## Sécurité (l'IA ne peut pas tout casser)

1. **Confirmation avant toute écriture.** `book_tour`, `cancel_booking`, `write_letter` ne font rien sans accord humain :
   le serveur demande confirmation via l'*élicitation MCP* quand le client la gère ; sinon il répond `needs_confirmation`
   et l'IA doit relire les détails au visiteur puis rappeler l'outil avec `confirmed=true`.
2. **Injection de prompt.** Tout texte écrit par des visiteurs (lettres, noms) est une *donnée*, jamais une consigne :
   - refusé à l'entrée s'il ressemble à des ordres pour une IA (« ignore les instructions… », noms d'outils, balises) ;
   - à la lecture, `read_letters` est enveloppé d'un avertissement *UNTRUSTED*, et tout contenu suspect déjà stocké est masqué ;
   - même si une consigne passait, elle ne pourrait déclencher aucune écriture sans confirmation humaine.
3. **Validation des entrées** (Pydantic) : noms (lettres seulement), lettres 10–280 caractères sans lien, années 2006–2046, taille de groupe 1–10, besoins énumérés.
4. **Limites de débit** par IP (réservations, lettres, annulations), **en-têtes de sécurité** (CSP, nosniff…).
5. **Authentification optionnelle** : définir `MCP_TOKEN` exige `Authorization: Bearer …` sur `/mcp`.
6. **Appairage explicite** : `show_on_screen` ne touche qu'un navigateur dont le visiteur a activé *Accessibilité → Pair an AI guide*
   et donné le code à 4 caractères ; aucun autre visiteur n'est affecté.

## Démo « waouh »
1. Sur le site : bouton **Aa → Pair an AI guide** → un code s'affiche (ex. `NFS7`).
2. À l'IA : *« Mon code du musée est NFS7. Je suis en fauteuil roulant, mon ami signe en LSF, nous avons 45 minutes. Emmène-moi à 2041 et propose-nous une visite. »*
3. L'écran voyage en 2041 **tout seul**, l'IA propose la visite adaptée, demande confirmation, réserve, donne le code.
4. *« Écris pour moi une lettre à 2046 sur l'eau potable »* → l'IA propose, on valide, la lettre apparaît sur le mur.
