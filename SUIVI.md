# Suivi du projet — Configurateur de coffret

Lien : https://claude.ai/artifact/3CrVtjtmUA5GN93TPFkdk2
Dernière mise à jour : 4 décembre 2026

## État actuel (fonctionnel, vérifié en calcul, rien d'imprimé)
- Accueil : continuer, nouveau projet, ouvrir un .json, 5 modèles (Déco Noël, Prises pilotées, Boîtier de commande, Coffret modulaire, Alim + connecteurs), liste « Mes projets » (ouvrir, renommer, dupliquer, exporter, supprimer). Projets stockés dans le navigateur (localStorage, par site : claude.ai et GitHub Pages ne partagent pas les projets → passer par Exporter/Ouvrir).
- Bandeau d'aide par étape ; « Terminer ✓ » ouvre l'écran de fin (dimensions, plateau, alertes, téléchargements).
- Assistant 4 étapes : Composants → Placement → Boîtier → Intérieur/extérieur, avec préréglages.
- Plan : sélection multiple (Maj+clic, cadre, bouton « Sélection multiple »), groupes rigides (Ctrl+G), copier/couper/coller/dupliquer, aligner/répartir, menus contextuels (clic droit / appui long), annuler/rétablir.
- Boîtier : taille auto ou fixe (cadre ancré, ±5 mm, centrage), formes rectangle / L / U / cœur / étoile / rond, optimiseur.
- Fixations (toutes au fond, couvercle libre) :
  - Carte relais : plots avant-trou / insert, ou 4 clips à ergots (mode « Sans vis »).
  - Wemos : clips.
  - Wago 221 (2/3/4/5/8 pôles) : 4 clips à ergots, ou berceau bas + adhésif.
  - Micro-switch 6×6 (4,3 à 13 mm) : plot au fond à hauteur calculée, capuchon captif (collerette sous le couvercle), dépassement réglable.
  - Bloc de prises modulables (1 à 8) : berceau aux deux bouts seulement, languettes dans les fenêtres d'assemblage, face avant à fleur du couvercle.
  - Prise 45×45 : support vissé sur 2 colonnes (entraxe 60).
  - Embase C14 + fusible + interrupteur AC-01A : découpe paroi + 2 trous de vis.
- Export ZIP : base.stl, couvercle.stl, boutons.stl, VERIF-composants-NE-PAS-IMPRIMER.stl, config.json, LISEZMOI.txt, materiel.csv, schema-cablage.svg, prompt-claude.txt.
- Bouton « Vers Cura » : une seule pièce. Dans claude.ai, .stl interdit au téléchargement (liste blanche : zip, json, csv…) → zip d’une pièce ; hors claude.ai (local, GitHub Pages) → vrai .stl ; ouverture auto via association .stl → Cura + « Toujours ouvrir » dans Chrome.
- Contrôle plateau : réglage du plateau (400 × 400 par défaut = imprimante de Michel, Z 190, hauteur de portique 25), alerte si la base ne rentre pas (ou seulement tournée de 45°).

## Cotes à mesurer par Michel (valeurs actuelles = estimations)
- [ ] Prises modulables : largeur d'une prise (50), profondeur totale face → arrière (48), fenêtres d'assemblage : hauteur du centre depuis l'arrière (14), entraxe (14), largeur (6), hauteur (2).
- [ ] Embase AC-01A : découpe (47,5 × 27,5), entraxe des vis (40, photo suggère 40–50).
- [ ] Wago 221 : hauteur (11,5).
- [ ] Micro-switch : Ø du poussoir (douille capuchon 3,9) et course.
- [ ] Carte relais : petits côtés libres de composants pour les clips ?

## À valider à l'impression
- [ ] Jeu des clips (0,3 mm) et souplesse des languettes (PETG conseillé).
- [ ] Affleurement des prises (dépend de la profondeur mesurée).
- [ ] Capuchons captifs : coulissement dans le couvercle.

## Problèmes rencontrés
- 04/12 : Cura « Impossible de trouver un emplacement / Impossible de découper » → modèle hors du volume d'impression (zébré jaune/gris).
  Causes : base trop grande pour le plateau 235 × 235 (oreilles comprises) et/ou tous les STL ouverts ensemble (dont composants).
  Cause la plus probable (vu le profil Cura 400×400, portique 25 mm et l'ombre de la tête sur la capture) : séquence d'impression « Un à la fois » → Cura refuse les pièces plus hautes que le portique (25 mm) quand il y en a plusieurs. Solution : « Tout en même temps ».
  Corrigé : alerte plateau, fichier de vérification renommé, conseil d'ouvrir base et couvercle séparément.

## Journal des décisions
- Couvercle sans aucun élément fixé (demande de Michel) : suppression cage micro-switch, nervure Wago, pions relais.
- Groupes = positions relatives figées (aussi pour l'optimiseur).
- Gravure préférée au relief sur couvercle/dessous (impression sans support).

## Idées / suite possible
- Découpe automatique d'une base trop grande en 2 morceaux avec tenons.
- Fixation alternative des prises si pas de fenêtres d'assemblage.
- Code Wemos (déco Noël) à générer à partir du prompt exporté.
