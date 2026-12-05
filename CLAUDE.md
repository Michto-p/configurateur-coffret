# Configurateur de coffret — notes pour Claude Code

Appli web en un seul fichier HTML : on place ses composants (Wemos, relais, Wago, rail DIN, prises…) sur un plan,
le coffret imprimé en 3D (base + couvercle) se calcule autour, export ZIP avec les STL.
Utilisateur : Michel (formateur électricité, maker). Réponses en français, tutoiement, concises et honnêtes.

## Construire
```
python3 build.py        # template.html + engine.js + project.js + ui.js -> index.html
```
`index.html` est le seul livrable. Publié à deux endroits, à garder synchrones à chaque modification :
- GitHub Pages : dépôt https://github.com/Michto-p/configurateur-coffret (branche main, racine) → https://michto-p.github.io/configurateur-coffret/
- artifact claude.ai, slug 11d9f68d-d9a0-474f-b49c-7979bb8b67a7.
Toujours committer index.html reconstruit avec les sources, puis `git push`.
Ne jamais éditer index.html à la main.

## Fichiers
| Fichier | Rôle |
|---|---|
| engine.js | Modèle et géométrie : catalogue, TYPES/FIELDS, computeModel (layout), CSG boîtes `Solid`, buildBase/buildLid, previewBoxes, STL, optimiseur, ZIP. Exporté aussi en module Node pour les tests. Seule la partie entre `// ==ENGINE-START==` et `// ==ENGINE-END==` est injectée. |
| project.js | Liste du matériel, schéma de câblage SVG, prompt Claude. |
| ui.js | Interface : assistant 4 étapes, plan 2D (canvas), sélection multiple/groupes/menus contextuels, vue 3D WebGL, export. |
| template.html | HTML + CSS. |
| tests/ | Tests Node (`node tests/test6.js` etc.) et Playwright (`python3 tests/f4.py`, Chrome en `--use-gl=swiftshader`). |
| SUIVI.md | Journal des décisions, état, à valider. |
| backups/ | Anciennes versions (à ignorer). |

## Règles de conception (validées avec Michel)
1. **Le couvercle ne tient aucun élément.** Il se retire et tout reste dans la base. Le couvercle n'a que : rebord, plots de vis, découpes, gravures.
2. Couvercle : 4 vis aux vrais coins par défaut, trous en pré-perçage (membrane) ; base : avant-trou ou insert à chaud.
3. Fixation des composants au fond, adaptée à chacun : avant-trou / insert / clips à ergots.
4. Impression sans supports : base posée sur le fond, couvercle face visible sur le plateau. Préférer la gravure au relief sur couvercle et dessous.
5. Toujours vérifier : maillage étanche (« odd edges 0 » dans les tests), aucune erreur JS.
6. Les cotes estimées sur photo sont paramétrables et signalées à Michel comme « à mesurer ».

## Géométrie
- Repère : x,y intérieur du coffret (0..Lin, 0..Win), z = 0 sur le dessus du fond, H = hauteur intérieure, couvercle de H à H+lid.
- `lbox(it, q, u0, v0, u1, v1, z0, z1)` : boîte en coordonnées locales d'un élément (gère la rotation).
- Ergots de clip : marches de 0,3 / 0,55-0,65 / 0,8-1 mm (imprimables sans support).
