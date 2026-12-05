# Configurateur de coffret

Application web (un seul fichier HTML) pour concevoir un coffret électrique imprimé en 3D :
on pose ses composants sur un plan (Wemos D1 mini, cartes relais, Wago 221, rail DIN, prises modulables,
embase secteur, micro-switch…), le boîtier se calcule autour et on télécharge les STL (base, couvercle, capuchons).

**Utiliser l'appli : https://michto-p.github.io/configurateur-coffret/**

## Fonctions
- Assistant en 4 étapes : composants → placement → boîtier → personnalisation, avec préréglages.
- Plan : sélection multiple, groupes, copier/coller, alignement, menus contextuels, annuler/rétablir.
- Boîtier : taille automatique ou imposée, formes rectangle / L / U / cœur / étoile / rond, optimiseur de place.
- Fixations au fond (le couvercle ne tient rien) : avant-trous, inserts à chaud, clips à ergots.
- Couvercle vissé aux 4 coins, trous pré-percés, textes et symboles gravés.
- Export : STL, liste du matériel, schéma de câblage, prompt pour Claude ; bouton « Vers Cura » (une pièce à la fois).
- Contrôle de la taille du plateau d'impression.

## Impression
PETG conseillé, sans supports : base posée sur le fond, couvercle face visible sur le plateau.
Les cotes des composants sont paramétrables : vérifie-les au pied à coulisse avant d'imprimer.

## Développement
```
python3 build.py   # template.html + engine.js + project.js + ui.js -> index.html
node tests/test6.js
```
Voir `CLAUDE.md` (notes techniques) et `SUIVI.md` (état, décisions, à valider).

## Avertissement
Les coffrets générés ne sont pas des enveloppes certifiées. Pour du 230 V : matériau adapté, protection en amont
(disjoncteur / fusible), raccordements conformes à la NF C 15-100, et intervention hors tension.

## Licence
MIT — voir `LICENSE`.
