// ==ENGINE-START==
// Moteur du configurateur : géométrie 100 % axe-aligné, maillage par grille compressée.
// Repère : X vers la droite, Y vers le haut du plan, Z vers le haut. Unités : mm.
const R = v => Math.round(v * 100) / 100;
const DIN_MOD = 17.5, RAIL_H = 7.5, RAIL_W = 35, DIN_FACE = 45.4, DIN_H = 90;
const SIDE = { front: [0, -1], back: [0, 1], left: [-1, 0], right: [1, 0] };

const TYPES = {
  relay:  { label: 'Carte relais',        color: '#4a90d9', def: { w: 138, d: 56, z0: 3.5, pcb: 1.6, h: 16, n: 8, winW: 14, rev: false, hold: true, mx: 3.5, my: 3.5 } },
  wemos:  { label: 'Wemos D1 mini',       color: '#2fa592', def: { w: 34.5, d: 25.8, z0: 3.8, pcb: 1.2, h: 3.4, usbW: 15, usbH: 8 } },
  block:  { label: 'Bloc',                color: '#c9973f', def: { w: 40, d: 25, h: 20, z0: 0 } },
  rail:   { label: 'Rail DIN 35',         color: '#8f9bab', def: { mods: 8 } },
  din:    { label: 'Appareil modulaire',  color: '#d9594a', def: { n: 2, depth: 60, nose: 8 } },
  socket: { label: 'Prise 45×45',         color: '#8a6fd6', def: { w: 45, d: 45, depth: 40, tol: 0.4, entr: 60, sup: 1.2 } },
  port:   { label: 'Passage de câble',    color: '#ee8f1f', def: { side: 'haut', pos: 0, w: 12, h: 9, z: 3, shape: 'rect', depth: 0, open: 'open' } },
  label:  { label: 'Texte',               color: '#e8d27a', def: { text: 'Déco Noël', size: 7, bold: true, mode: 'grave', depth: 0.8, face: 'couvercle', side: 'haut', pos: 0, z: 10, bw: 30, bh: 9 } },
  image:  { label: 'Image',               color: '#e0a3d9', def: { img: '', aspect: 1, w: 30, mode: 'grave', depth: 0.8, face: 'couvercle', side: 'haut', pos: 0, z: 10, invert: false, thr: 128, bw: 30, bh: 30 } },
  symbol: { label: 'Symbole / forme',   color: '#d9c07a', def: { kind: 'eclair', w: 12, h: 12, thick: 1.2, mode: 'grave', depth: 0.8, face: 'couvercle', side: 'haut', pos: 0, z: 10, bw: 12, bh: 12 } },
  hole:   { label: 'Pré-perçage / bouton', color: '#ee8f1f', def: { shape: 'round', w: 12.5, h: 9, face: 'couvercle', open: 'knock', cap: 12, stroke: 1.5 } }
};
const FLOATING = ['port', 'label', 'image', 'symbol', 'hole'];
const isWallDeco = it => (it.type === 'label' || it.type === 'image' || it.type === 'symbol') && it.p.face === 'mur';

const CATALOG = [
  { group: 'Cartes et modules', entries: [
    { label: 'Carte 8 relais', type: 'relay', p: {} },
    { label: 'Carte 4 relais', type: 'relay', p: { w: 75, d: 55, n: 4, hold: false } },
    { label: 'Relais CW-019', type: 'relay', p: { w: 35, d: 30, n: 1, h: 16.5, z0: 3, winW: 16, hold: false } },
    { label: 'Wemos D1 mini', type: 'wemos', p: {} },
    { label: 'Bornier Wago 5 pôles', type: 'block', p: { w: 52, d: 20, h: 18 } },
    ...[2, 3, 4, 5, 8].map(n => ({ label: 'Wago 221 – ' + n + ' pôles', type: 'block', p: { w: Math.round((4.9 * n + 4.6) * 2) / 2, d: 18, h: 11.5, wago: n, wagoFix: 'clip' } })),
    { label: 'Alim 5 V HLK-PM01', type: 'block', p: { w: 34, d: 20, h: 15 } },
    { label: 'Bloc personnalisé', type: 'block', p: { w: 40, d: 25, h: 20 } }
  ] },
  { group: 'Rail DIN et modulaire', entries: [
    { label: 'Rail DIN 35 (8 modules)', type: 'rail', p: { mods: 8 } },
    { label: 'Demi-module (½ mod. = 8,75 mm)', type: 'din', p: { n: 0.5 } },
    { label: 'Disjoncteur / contacteur (1 mod. = 17,5 mm)', type: 'din', p: { n: 1 } },
    { label: 'Module 1½ (26,25 mm)', type: 'din', p: { n: 1.5 } },
    { label: 'Interrupteur différentiel (2 mod. = 35 mm)', type: 'din', p: { n: 2 } },
    { label: 'Alimentation rail DIN (2 mod.)', type: 'din', p: { n: 2, depth: 55 } },
    { label: 'Appareil modulaire (4 mod.)', type: 'din', p: { n: 4 } }
  ] },
  { group: 'Façade et ouvertures', entries: [
    { label: 'Bloc de prises modulables (3 prises)', type: 'socket', p: { mod: true, n: 3, w: 50, d: 50, depth: 48, tol: 0.3, winZ: 14, winE: 14, winW: 6, winH: 2 } },
    { label: 'Prise 45×45 encastrée', type: 'socket', p: {} },
    { label: 'Module 22,5×45', type: 'socket', p: { w: 22.5, d: 45 } },
    { label: 'Passage de câble', type: 'port', p: {} }
  ] },
  { group: 'Alimentation et connecteurs', entries: [
    { label: 'Embase secteur C14 + fusible + interrupteur (AC-01A)', type: 'port', p: { w: 47.5, h: 27.5, shape: 'rect', depth: 30, z: 4, entr: 40, screwD: 3.2, vert: false } },
    { label: 'Entrée secteur C14', type: 'port', p: { w: 27.7, h: 19.7, shape: 'rect', depth: 30, z: 3 } },
    { label: 'Jack DC 5,5×2,1 (clip)', type: 'port', p: { w: 11.2, shape: 'round', depth: 18, z: 3 } },
    { label: 'Jack DC à écrou 12 mm', type: 'port', p: { w: 12.4, shape: 'round', depth: 16, z: 3 } },
    { label: 'Passage USB 12×7', type: 'port', p: { w: 12.4, h: 7, shape: 'rect', depth: 12, z: 3 } },
    { label: 'Interrupteur à bascule', type: 'port', p: { w: 21, h: 15, shape: 'rect', depth: 25, z: 3 } },
    { label: 'Bouton Ø 16', type: 'port', p: { w: 16.2, shape: 'round', depth: 25, z: 3 } },
    { label: 'Presse-étoupe PG7', type: 'port', p: { w: 12.6, shape: 'round', depth: 15, z: 3 } },
    { label: 'Presse-étoupe PG9', type: 'port', p: { w: 15.4, shape: 'round', depth: 15, z: 3 } }
  ] },
  { group: 'Pré-perçages (à percer plus tard)', entries: [
    { label: 'PG7 sur couvercle (Ø 12,5)', type: 'hole', p: { w: 12.5, face: 'couvercle' } },
    { label: 'PG9 sur couvercle (Ø 15,2)', type: 'hole', p: { w: 15.2, face: 'couvercle' } },
    { label: 'PG11 sur couvercle (Ø 18,6)', type: 'hole', p: { w: 18.6, face: 'couvercle' } },
    { label: 'PG13,5 sur couvercle (Ø 20,4)', type: 'hole', p: { w: 20.4, face: 'couvercle' } },
    { label: 'PG9 sous le fond (Ø 15,2)', type: 'hole', p: { w: 15.2, face: 'dessous' } },
    { label: 'M20 sur couvercle (Ø 20,2)', type: 'hole', p: { w: 20.2, face: 'couvercle' } },
    { label: 'Bouton poussoir imprimé Ø12 (+ capuchon)', type: 'hole', p: { btn: true, cap: 12, face: 'couvercle', open: 'open', w: 12.5 } },
    { label: 'Bouton poussoir imprimé Ø16 (+ capuchon)', type: 'hole', p: { btn: true, cap: 16, face: 'couvercle', open: 'open', w: 16.5 } },
    { label: 'Bouton poussoir imprimé Ø20 (+ capuchon)', type: 'hole', p: { btn: true, cap: 20, face: 'couvercle', open: 'open', w: 20.5 } },
    { label: 'Bouton poussoir Ø16 (couvercle)', type: 'hole', p: { w: 16.2, face: 'couvercle' } },
    { label: 'Voyant LED Ø8 (couvercle)', type: 'hole', p: { w: 8.2, face: 'couvercle' } },
    { label: 'LED Ø5 (couvercle)', type: 'hole', p: { w: 5.2, face: 'couvercle' } },
    { label: 'Interrupteur à bascule Ø12 (couvercle)', type: 'hole', p: { w: 12.2, face: 'couvercle' } },
    { label: 'Arrêt d’urgence Ø22 (couvercle)', type: 'hole', p: { w: 22.3, face: 'couvercle' } },
    { label: 'Trou rectangulaire', type: 'hole', p: { shape: 'rect', w: 20, h: 12, face: 'couvercle', open: 'open' } },
    { label: 'PG7 prépercé sur paroi', type: 'port', p: { w: 12.5, shape: 'round', depth: 15, z: 3, open: 'knock' } },
    { label: 'PG9 prépercé sur paroi', type: 'port', p: { w: 15.2, shape: 'round', depth: 15, z: 3, open: 'knock' } },
    { label: 'PG11 prépercé sur paroi', type: 'port', p: { w: 18.6, shape: 'round', depth: 15, z: 3, open: 'knock' } }
  ] },
  { group: 'Texte, symboles et images', entries: [
    { label: 'Texte', type: 'label', p: {} },
    { label: 'Texte « 230 V » sur paroi', type: 'label', p: { text: '230 V', face: 'mur', size: 5, z: 10 } },
    { label: 'Image / logo', type: 'image', p: {} },
    { label: '⚡ Éclair (danger)', type: 'symbol', p: { kind: 'eclair', w: 10, h: 12 } },
    { label: '⚠ Triangle d’avertissement', type: 'symbol', p: { kind: 'triangle', w: 14, h: 12 } },
    { label: '⏚ Terre', type: 'symbol', p: { kind: 'terre', w: 10, h: 10 } },
    { label: '+ Positif', type: 'symbol', p: { kind: 'plus', w: 6, h: 6 } },
    { label: '− Négatif', type: 'symbol', p: { kind: 'moins', w: 6, h: 6 } },
    { label: '→ Flèche', type: 'symbol', p: { kind: 'fleche', w: 14, h: 6 } },
    { label: '▭ Cadre', type: 'symbol', p: { kind: 'cadre', w: 30, h: 20 } },
    { label: '— Ligne', type: 'symbol', p: { kind: 'ligne', w: 30, h: 1.2 } },
    { label: '◯ Cercle', type: 'symbol', p: { kind: 'cercle', w: 10, h: 10 } },
    { label: '● Disque', type: 'symbol', p: { kind: 'disque', w: 8, h: 8 } },
    { label: '■ Rectangle plein', type: 'symbol', p: { kind: 'rect', w: 12, h: 6 } }
  ] }
];

// boutons, voyants et commandes : groupe à part, visible dès l'étape 1
(() => {
  const pg = CATALOG.find(g => g.group.startsWith('Pré-perçages')), re = /^(Bouton poussoir|Voyant|LED|Interrupteur à bascule Ø|Arrêt d)/;
  const mv = pg.entries.filter(x => re.test(x.label));
  pg.entries = pg.entries.filter(x => !re.test(x.label));
  const sw = ['4.3', '5', '6', '7', '8', '9.5', '11', '12', '13'].map(h => ({ label: 'Micro-switch 6×6×' + h.replace('.', ',') + (+h >= 6 ? ' + capuchon captif' : ' (poussoir nu)'), type: 'hole', p: { tactH: h, tactMount: 'floor', cap: +h >= 6 ? 12 : 0, face: 'couvercle', open: 'open', w: 4.1 } }));
  for (const x of mv) if (x.p.btn) { x.label = x.label.replace('Bouton poussoir imprimé', 'Gros bouton imprimé').replace(' (+ capuchon)', ' sur micro-switch 6×6×9,5'); x.p = { tactH: '9.5', tactMount: 'floor', cap: x.p.cap, face: 'couvercle', open: 'open', w: 4.1 }; }
  CATALOG.splice(CATALOG.indexOf(pg), 0, { group: 'Micro-switch 6×6 (assortiment) : clip + capuchon', entries: sw }, { group: 'Boutons, voyants et commandes (sur le couvercle)', entries: mv });
})();

const whenWall = f => { f.when = o => o.face === 'mur'; return f; };
const FACE = ['face', 'Face', 'select', [['couvercle', 'Dessus (couvercle)'], ['dessous', 'Dessous (fond)'], ['mur', 'Côté (paroi)']]];
const WSIDE = whenWall(['side', 'Paroi', 'select', [['haut', 'Haut'], ['bas', 'Bas'], ['gauche', 'Gauche'], ['droite', 'Droite']]]);
const WZ = whenWall(['z', 'Hauteur du centre (depuis le fond)', 1, 80, 0.5]);
const FIELDS = {
  relay: [['w', 'Longueur de la carte', 20, 320, 0.5], ['d', 'Largeur de la carte', 15, 150, 0.5], ['n', 'Nombre de voies', 1, 16, 1],
          ['h', 'Hauteur des relais', 5, 40, 0.5], ['z0', 'Garde sous la carte', 1, 10, 0.5], ['winW', 'Largeur des fenêtres', 6, 30, 0.5],
          ['rev', 'Numéroter depuis l’autre bout', 'bool'],
          ['mx', 'Trous de fixation : retrait / bord long', 2, 15, 0.5], ['my', 'Trous de fixation : retrait / bord court', 2, 15, 0.5]],
  wemos: [['w', 'Longueur', 20, 60, 0.1], ['d', 'Largeur', 15, 40, 0.1], ['z0', 'Garde sous le Wemos', 1, 10, 0.5],
          ['usbW', 'Fenêtre USB, largeur', 8, 30, 0.5], ['usbH', 'Fenêtre USB, hauteur', 4, 20, 0.5]],
  block: [['w', 'Longueur', 5, 200, 0.5], ['d', 'Largeur', 5, 200, 0.5], ['h', 'Hauteur', 2, 80, 0.5], ['z0', 'Surélévation', 0, 20, 0.5]],
  rail: [['mods', 'Longueur (modules de 17,5 mm)', 2, 24, 1]],
  din: [['n', 'Largeur (modules, par ½)', 0.5, 12, 0.5], ['depth', 'Profondeur depuis le rail', 40, 90, 0.5], ['nose', 'Saillie de la façade', 3, 15, 0.5]],
  socket: [['w', 'Largeur', 15, 100, 0.5], ['d', 'Hauteur', 15, 100, 0.5], ['depth', 'Profondeur derrière le plastron', 15, 80, 1], ['tol', 'Jeu de la découpe', 0, 2, 0.1], ['n', 'Nombre de prises', 1, 8, 1], ['winZ', 'Fenêtres d’assemblage : hauteur du centre depuis l’arrière', 3, 60, 0.5], ['winE', 'Fenêtres : entraxe', 0, 40, 0.5], ['winW', 'Fenêtres : largeur', 2, 15, 0.1], ['winH', 'Fenêtres : hauteur', 1, 6, 0.1], ['entr', 'Entraxe des vis du support', 40, 90, 0.5], ['sup', 'Épaisseur du support (sous le couvercle)', 0, 5, 0.1]],
  port: [['side', 'Paroi', 'select', [['haut', 'Haut'], ['bas', 'Bas'], ['gauche', 'Gauche'], ['droite', 'Droite']]],
         ['shape', 'Forme', 'select', [['rect', 'Rectangulaire'], ['round', 'Ronde']]],
         ['w', 'Largeur', 4, 60, 0.1], ['h', 'Hauteur', 3, 40, 0.1], ['z', 'Hauteur depuis le fond', 0, 60, 0.5],
         ['depth', 'Encombrement derrière (vérif. collisions)', 0, 80, 1],
         ['entr', 'Vis de fixation : entraxe (0 = aucune)', 0, 90, 0.5], ['screwD', 'Vis de fixation : Ø du trou', 2, 5, 0.1], ['vert', 'Vis de part et d’autre en longueur (embase debout)', 'bool'],
         ['open', 'Ouverture', 'select', [['open', 'Ouverte'], ['knock', 'Pré-perçage (fine membrane à percer)']]]],
  label: [['text', 'Texte', 'text'], ['size', 'Hauteur des lettres', 3, 40, 0.5], ['mode', 'Rendu', 'select', [['grave', 'Gravé (en creux)'], ['relief', 'En relief']]],
          FACE, WSIDE, WZ, ['depth', 'Profondeur / hauteur', 0.2, 2, 0.1], ['bold', 'Gras', 'bool']],
  image: [['w', 'Largeur', 8, 150, 0.5], ['mode', 'Rendu', 'select', [['grave', 'Gravé (en creux)'], ['relief', 'En relief']]],
          FACE, WSIDE, WZ, ['depth', 'Profondeur / hauteur', 0.2, 2, 0.1],
          ['invert', 'Inverser clair / foncé', 'bool'], ['thr', 'Seuil de contraste', 20, 235, 5]],
  symbol: [['kind', 'Symbole', 'select', [['eclair', '⚡ Éclair (danger)'], ['triangle', '⚠ Triangle d’avertissement'], ['terre', '⏚ Terre'], ['plus', '+ Positif'], ['moins', '− Négatif'],
                                         ['fleche', '→ Flèche'], ['cadre', '▭ Cadre'], ['rect', '■ Rectangle plein'], ['cercle', '◯ Cercle'], ['disque', '● Disque'], ['ligne', '— Ligne']]],
           ['w', 'Largeur', 2, 150, 0.5], ['h', 'Hauteur', 1, 150, 0.5], ['thick', 'Épaisseur du trait', 0.6, 4, 0.1],
           ['mode', 'Rendu', 'select', [['grave', 'Gravé (en creux)'], ['relief', 'En relief']]], FACE, WSIDE, WZ, ['depth', 'Profondeur / hauteur', 0.2, 2, 0.1]],
  hole: [['shape', 'Forme', 'select', [['round', 'Ronde'], ['rect', 'Rectangulaire']]], ['w', 'Diamètre / largeur', 3, 60, 0.1], ['h', 'Hauteur', 3, 60, 0.1],
         ['face', 'Face', 'select', [['couvercle', 'Dessus (couvercle)'], ['dessous', 'Dessous (fond)']]],
         ['open', 'Ouverture', 'select', [['knock', 'Pré-perçage (fine membrane à percer)'], ['open', 'Percé d’emblée']]]]
};
// champs montrés d'emblée ; le reste va dans « Réglages avancés »
const ESS = { relay: ['n'], wemos: [], block: ['w', 'd', 'h', 'wagoFix'], rail: ['mods'], din: ['n'], socket: ['n', 'w', 'd', 'depth'], port: ['side', 'shape', 'w', 'h', 'z', 'open'],
              label: ['text', 'size', 'mode', 'face', 'side', 'z'], image: ['w', 'mode', 'face', 'side', 'z'], symbol: ['kind', 'w', 'h', 'mode', 'face', 'side', 'z'], hole: ['shape', 'w', 'h', 'tactH', 'cap', 'dep', 'stroke', 'face', 'open'] };
FIELDS.hole[2].when = o => o.shape === 'rect' && !o.btn && !o.tactH;
FIELDS.hole[1].when = o => !o.btn && !o.tactH;
FIELDS.hole[0].when = o => !o.btn && !o.tactH;
FIELDS.hole[3].when = o => !o.tactH;
FIELDS.hole[4].when = o => !o.tactH;
FIELDS.hole.push(['tactH', 'Micro-switch 6×6 : hauteur totale', 'select', [['4.3', '6×6×4,3'], ['5', '6×6×5'], ['6', '6×6×6'], ['7', '6×6×7'], ['8', '6×6×8'], ['9.5', '6×6×9,5'], ['11', '6×6×11'], ['12', '6×6×12'], ['13', '6×6×13']]]); FIELDS.hole[FIELDS.hole.length - 1].when = o => !!o.tactH;
FIELDS.hole.push(['dep', 'Dépassement du bouton au-dessus du couvercle (mm)', 0, 6, 0.5]); FIELDS.hole[FIELDS.hole.length - 1].when = o => !!o.tactH && o.cap > 0;
FIELDS.hole.push(['cap', 'Ø du capuchon imprimé (0 = sans)', 0, 30, 0.5]); FIELDS.hole[FIELDS.hole.length - 1].when = o => !!o.btn || !!o.tactH;
FIELDS.hole.push(['stroke', 'Hauteur dépassant du couvercle', 0.8, 4, 0.1]); FIELDS.hole[FIELDS.hole.length - 1].when = o => !!o.btn;
FIELDS.block.push(['wagoFix', 'Fixation du connecteur', 'select', [['clip', 'Clips à ergots (encliquetable)'], ['adhesif', 'Berceau bas (ruban adhésif ou colle)']]]); FIELDS.block[FIELDS.block.length - 1].when = o => !!o.wago;
for (const f of FIELDS.socket) { if (['n', 'winZ', 'winE', 'winW', 'winH'].includes(f[0])) f.when = o => !!o.mod; if (['entr', 'sup'].includes(f[0])) f.when = o => !o.mod; if (f[0] === 'w') f[1] = 'Largeur (d’une prise)'; if (f[0] === 'depth') f[1] = 'Profondeur totale (face avant → arrière)'; }
const ESS_PARAM = ['fix', 'lidHoles', 'compFix', 'wall', 'ears', 'digits', 'shape', 'screws'];

const notchW = f => { f.when = o => o.shape === 'notch'; return f; };
const PARAM_FIELDS = [
  ['shape', 'Forme du coffret', 'select', [['rect', 'Rectangle'], ['auto', 'L / U automatique (optimisé)'], ['notch', 'L / U manuel'], ['heart', 'Cœur'], ['star', 'Étoile'], ['circle', 'Rond / ovale']]],
  notchW(['nSide', 'Encoche', 'select', [['bg', 'Coin bas-gauche (L)'], ['bd', 'Coin bas-droit (L)'], ['hg', 'Coin haut-gauche (L)'], ['hd', 'Coin haut-droit (L)'],
                                         ['b', 'Milieu du bas (U)'], ['h', 'Milieu du haut (U)'], ['g', 'Milieu de la gauche (U)'], ['d', 'Milieu de la droite (U)']]]),
  notchW(['nW', 'Encoche : largeur', 5, 300, 1]), notchW(['nH', 'Encoche : hauteur', 5, 300, 1]), notchW(['nOff', 'Encoche : décalage (U)', -200, 200, 1]),
  Object.assign(['fixL', 'Largeur intérieure imposée (0 = auto)', 0, 600, 1], { when: o => !['heart', 'star', 'circle'].includes(o.shape) }),
  Object.assign(['fixW', 'Profondeur intérieure imposée (0 = auto)', 0, 600, 1], { when: o => !['heart', 'star', 'circle'].includes(o.shape) }),
  ['screws', 'Vis de fermeture', 'select', [['corners', '1 par coin (ajoute de la marge si besoin)'], ['compact', '4 vis réparties (boîte la plus compacte)'], ['more', '1 par coin + intermédiaires si grand']]],
  ['fix', 'Fermeture du couvercle', 'select', [['screw', 'Vis M3 autotaraudeuses'], ['insert', 'Inserts à chaud M3 (laiton)']]],
  ['lidHoles', 'Trous de vis du couvercle', 'select', [['knock', 'Pré-perçage (membrane 0,6 mm + point de centrage)'], ['open', 'Trous traversants (Ø 3,4)']]],
  ['compFix', 'Fixation des composants à vis', 'select', [['pilot', 'Plots avec avant-trou (vis autotaraudeuses)'], ['insert', 'Plots avec inserts à chaud M3'], ['clips', 'Sans vis (clips à ergots)']]],
  ['insertD', 'Trou pour insert', 3.5, 5.5, 0.1], ['insertL', 'Longueur de l’insert', 3, 10, 0.5],
  ['wall', 'Épaisseur des parois', 1.2, 6, 0.1], ['floor', 'Épaisseur du fond', 1.2, 6, 0.1], ['lid', 'Épaisseur du couvercle', 1.2, 6, 0.1],
  ['margin', 'Jeu autour des éléments', 0, 5, 0.1], ['topClr', 'Jeu au-dessus des composants', 0.5, 6, 0.1],
  ['boss', 'Plots de vis (côté)', 6, 12, 0.5], ['pilot', 'Avant-trou des vis', 2, 3.5, 0.1],
  ['reach', 'Distance max. élément ↔ paroi pour une fenêtre', 3, 30, 1],
  ['bedX', 'Plateau d’impression : largeur', 100, 600, 1], ['bedY', 'Plateau d’impression : profondeur', 100, 600, 1],
  ['ears', 'Oreilles de fixation murale', 'bool'], ['digits', 'Numéros gravés sous les fenêtres', 'bool'],
  ['railMode', 'Rail DIN', 'select', [['screw', 'Rail métallique vissé'], ['printed', 'Rail imprimé dans le fond']]]
];

let _uid = 0;
const newId = () => 'e' + (++_uid) + Math.floor(Math.random() * 1000);

function defaultParams() {
  return { bedX: 235, bedY: 235, wall: 2.4, floor: 2.4, lid: 2.4, margin: 0.5, topClr: 1.5, boss: 7, pilot: 2.6, reach: 12, ears: true, digits: true, railMode: 'screw', fix: 'screw', fixL: 0, fixW: 0, lidHoles: 'knock', compFix: 'pilot', insertD: 4.2, insertL: 5.7, shape: 'rect', nSide: 'hd', nW: 40, nH: 30, nOff: 0, screws: 'corners' };
}

function makeItem(type, name, p, cx, cy, rot) {
  return { id: newId(), type, name: name || TYPES[type].label, cx: cx || 0, cy: cy || 0, rot: rot || 0, p: Object.assign({}, TYPES[type].def, p || {}) };
}

function defaultCfg() {
  const items = [
    makeItem('relay', 'Carte 8 relais', {}, 70, 28, 0),
    makeItem('wemos', 'Wemos D1 mini', {}, 18.25, 79.9, 0),
    makeItem('block', 'Bornier Wago 5 pôles', { w: 52, d: 20, h: 18 }, 70, 79.9, 0),
    makeItem('block', 'Alim 5 V HLK-PM01', { w: 34, d: 20, h: 15 }, 114, 79.9, 0),
    makeItem('port', 'Entrée câble 1', { side: 'haut', pos: 60 }, 0, 0, 0),
    makeItem('port', 'Entrée câble 2', { side: 'haut', pos: 112 }, 0, 0, 0)
  ];
  return { v: 1, p: defaultParams(), items };
}

// ---------- géométrie des éléments ----------
function dims(it) {
  const p = it.p; let lw, ld;
  switch (it.type) {
    case 'rail': lw = p.mods * DIN_MOD + 10; ld = RAIL_W; break;
    case 'din': lw = p.n * DIN_MOD; ld = DIN_H; break;
    case 'port': return { W: 0, H: 0, lw: 0, ld: 0 };
    case 'label': case 'image': case 'symbol': lw = p.bw; ld = p.bh; break;
    case 'hole': if (p.tactH) { lw = ld = p.cap > 0 ? p.cap + 0.5 : 4.1; break; } if (p.btn) { lw = ld = p.cap + 0.5; break; } lw = p.w; ld = p.shape === 'rect' ? p.h : p.w; break;
    case 'socket': lw = p.mod ? p.w * Math.max(1, Math.round(p.n || 1)) : p.w; ld = p.d; break;
    default: lw = p.w; ld = p.d;
  }
  return it.rot % 180 ? { W: ld, H: lw, lw, ld } : { W: lw, H: ld, lw, ld };
}

// support des connecteurs WAGO 221 : berceau, clips à ergots (mode « clip »), muret bas côté fils
function wagoParts(it, q) {
  const p = it.p, { lw, ld } = dims(it), t = 1.4, tol = 0.3, z0 = p.z0 || 0, top = z0 + p.h, mode = p.wagoFix === 'adhesif' ? 'adhesif' : 'clip', hw = Math.min(6.5, p.h * 0.55);
  const B = (u0, v0, u1, v1, za, zb) => lbox(it, q, u0, v0, u1, v1, za, zb), out = [], lowH = mode === 'adhesif' ? 1.6 : hw;
  out.push(B(-tol - t, -tol - t, lw + tol + t, -tol, -0.2, z0 + 2));
  out.push(B(-tol - t, -tol, -tol, ld + tol, -0.2, z0 + lowH), B(lw + tol, -tol, lw + tol + t, ld + tol, -0.2, z0 + lowH));
  if (mode === 'clip') {
    const zones = [[-0.35, 2.65], [lw - 2.65, lw + 0.35]], tg = [[0.15, 2.15], [lw - 2.15, lw - 0.15]];
    for (const [a, b] of [[-tol - t, zones[0][0]], [zones[0][1], zones[1][0]], [zones[1][1], lw + tol + t]]) if (b - a > 0.2) out.push(B(a, ld + tol, b, ld + tol + t, -0.2, z0 + lowH));
    for (const z of zones) out.push(B(z[0], ld + tol, z[1], ld + tol + t, -0.2, z0 + 1));
    const st = [[0.8, top + 0.15, top + 0.45], [0.55, top + 0.45, top + 0.7], [0.3, top + 0.7, top + 0.95]];
    for (const [u0, u1] of tg) {
      out.push(B(u0, -tol - t, u1, -tol, z0 + 1.99, top + 0.95), B(u0, ld + tol, u1, ld + tol + t, z0 + 0.99, top + 0.95));
      for (const [ov, za, zb] of st) out.push(B(u0, -tol, u1, -tol + ov, za, zb), B(u0, ld + tol - ov, u1, ld + tol, za, zb));
    }
  } else out.push(B(-tol - t, ld + tol, lw + tol + t, ld + tol + t, -0.2, z0 + lowH));
  return out;
}
// clips à ergots pour carte relais (mode « Sans vis ») : appuis aux coins + 2 languettes par côté court
function relayClips(it, q) {
  const p = it.p, { lw, ld } = dims(it), t = 1.4, tol = 0.3, zt = p.z0, top = zt + p.pcb, out = [], B = (u0, v0, u1, v1, za, zb) => lbox(it, q, u0, v0, u1, v1, za, zb);
  for (const [u, v] of [[0, 0], [lw - 4.5, 0], [0, ld - 4.5], [lw - 4.5, ld - 4.5]]) out.push(B(u, v, u + 4.5, v + 4.5, -0.2, zt));
  const st = [[0.8, top + 0.15, top + 0.45], [0.55, top + 0.45, top + 0.7], [0.3, top + 0.7, top + 0.95]];
  for (const vc of [ld * 0.3, ld * 0.7]) {
    const v0 = vc - 2, v1 = vc + 2;
    out.push(B(-tol - t, v0, -tol, v1, -0.2, top + 0.95), B(lw + tol, v0, lw + tol + t, v1, -0.2, top + 0.95));
    for (const [ov, za, zb] of st) out.push(B(-tol, v0, -tol + ov, v1, za, zb), B(lw + tol - ov, v0, lw + tol, v1, za, zb));
  }
  return out;
}
// support de prise 45×45 au fond : 2 colonnes à l'entraxe des vis (60 mm), le support métallique se visse dessus, juste sous le couvercle
function socketCols(M, q) {
  if (q.it.p.mod) return [];
  const p = q.it.p, cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2, e2 = (p.entr || 60) / 2, vert = q.it.rot % 180 !== 0, s = 7;
  return [-1, 1].map(k => { const x = vert ? cx : cx + k * e2, y = vert ? cy + k * e2 : cy; return { x, y, x0: x - s / 2, y0: y - s / 2, x1: x + s / 2, y1: y + s / 2, z1: M.H - (p.sup ?? 1.2) }; });
}
// berceau d'un bloc de prises modulables : cadre d'appui sous l'arrière (hauteur calculée pour que la face avant affleure le couvercle),
// murets de guidage et, aux deux bouts, languettes dont l'ergot entre dans les fenêtres d'assemblage des modules (comme un module voisin)
function sockCradle(M, q) {
  // rien sous le milieu du bloc ni le long des grands côtés (bornes et boutons de déverrouillage libres) :
  // tout se passe aux deux bouts : cale sous l'arrière, coins de guidage et languette à ergot dans les fenêtres d'assemblage
  const it = q.it, p = it.p, { lw, ld } = dims(it), t = 1.6, tol = p.tol ?? 0.3, zr = R(M.H + M.P.lid - p.depth), out = [], B = (u0, v0, u1, v1, za, zb) => lbox(it, q, u0, v0, u1, v1, za, zb);
  const pad = 8, gh = Math.max(zr, 0) + Math.min(8, p.depth * 0.25);
  for (const [u0, u1, s] of [[0, pad, -1], [lw - pad, lw, 1]]) {
    if (zr > 0.3) out.push(B(u0, 2, u1, ld - 2, -0.2, zr));
    const ue0 = s < 0 ? -tol - t : lw + tol, ue1 = s < 0 ? -tol : lw + tol + t;
    out.push(B(u0, -tol - t, u1, -tol, -0.2, gh), B(u0, ld + tol, u1, ld + tol + t, -0.2, gh));
    out.push(B(ue0, -tol - t, ue1, 3, -0.2, gh), B(ue0, ld - 3, ue1, ld + tol + t, -0.2, gh));
  }
  const zw0 = zr + p.winZ - p.winH / 2, zw1 = zr + p.winZ + p.winH / 2, ww = p.winW - 0.6;
  const cs = p.winE > 0 ? [ld / 2 - p.winE / 2, ld / 2 + p.winE / 2] : [ld / 2];
  for (const vc of cs) {
    const v0 = vc - ww / 2, v1 = vc + ww / 2, ztop = zw1 + 2;
    out.push(B(-tol - t, v0, -tol, v1, -0.2, ztop), B(lw + tol, v0, lw + tol + t, v1, -0.2, ztop));
    for (const [ov, za, zb] of [[1.0, zw1 - 0.45, zw1 - 0.05], [0.65, zw1 - 0.85, zw1 - 0.45], [0.3, Math.max(zw0, zw1 - 1.25), zw1 - 0.85]]) out.push(B(-tol, v0, ov, v1, za, zb), B(lw - ov, v0, lw + tol, v1, za, zb));
  }
  return out;
}
// boîte globale pour un rectangle local (u,v) d'un élément posé en q
function lbox(it, q, u0, v0, u1, v1, z0, z1) {
  const a = l2g(it, u0, v0), b = l2g(it, u1, v1);
  return [q.x0 + Math.min(a[0], b[0]), q.y0 + Math.min(a[1], b[1]), z0, q.x0 + Math.max(a[0], b[0]), q.y0 + Math.max(a[1], b[1]), z1];
}
function l2g(it, u, v) {
  const { lw, ld } = dims(it), r = ((it.rot % 360) + 360) % 360;
  switch (r) { case 0: return [u, v]; case 90: return [ld - v, u]; case 180: return [lw - u, ld - v]; default: return [v, lw - u]; }
}
function rotN(n, rot) {
  let x = n[0], y = n[1];
  for (let i = 0; i < (((rot % 360) + 360) % 360) / 90; i++) { const t = x; x = -y; y = t; }
  return [x, y];
}
const wallOf = n => n[1] < 0 ? 'bas' : n[1] > 0 ? 'haut' : n[0] < 0 ? 'gauche' : 'droite';

function volTop(it) {
  const p = it.p;
  switch (it.type) {
    case 'relay': case 'wemos': return p.z0 + p.pcb + p.h;
    case 'block': return p.z0 + p.h;
    case 'rail': return RAIL_H;
    case 'din': return RAIL_H + p.depth;
    default: return 0;
  }
}
function volZ(it, H) {
  const p = it.p;
  switch (it.type) {
    case 'relay': case 'wemos': return [p.z0, p.z0 + p.pcb + p.h];
    case 'block': return [p.z0, p.z0 + p.h];
    case 'rail': return [0, RAIL_H];
    case 'din': return [RAIL_H, RAIL_H + p.depth];
    case 'socket': return p.mod ? [H + 2.4 - p.depth, H] : [H - p.depth, H];
    default: return [0, 0];
  }
}
// hauteur sous couvercle exigée par l'élément
function topReq(it, P) {
  if (it.type === 'din') return R(RAIL_H + it.p.depth - it.p.nose + 0.2);
  return R(volTop(it) + P.topClr + (it.p.wago && it.p.wagoFix !== 'adhesif' ? 1.2 : 0));
}

const ov2 = (a, b) => a.x0 < b.x1 - 0.01 && a.x1 > b.x0 + 0.01 && a.y0 < b.y1 - 0.01 && a.y1 > b.y0 + 0.01;


// ---------- formes du coffret (rectangle, encoche L/U, cœur, étoile, ovale) ----------
function polyInside(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
function polyDist(pts, x, y) { // distance au bord : positive dedans, négative dehors
  let d2 = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const ax = pts[j][0], ay = pts[j][1], dx = pts[i][0] - ax, dy = pts[i][1] - ay;
    let t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = ax + t * dx - x, ey = ay + t * dy - y, q = ex * ex + ey * ey; if (q < d2) d2 = q;
  }
  const d = Math.sqrt(d2); return polyInside(pts, x, y) ? d : -d;
}
const polyArea = pts => { let a = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1]; return Math.abs(a) / 2; };
const UNIT = {};
function unitShape(kind, asp) {
  const key = kind + ':' + (kind === 'circle' ? asp : 0);
  if (UNIT[key]) return UNIT[key];
  let pts = [];
  if (kind === 'heart') for (let i = 0; i < 100; i++) { const t = i / 100 * 2 * Math.PI; pts.push([16 * Math.pow(Math.sin(t), 3), 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]); }
  else if (kind === 'star') for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + i * 2 * Math.PI / 5, b = a + Math.PI / 5; pts.push([Math.cos(a - 0.06), Math.sin(a - 0.06)], [Math.cos(a + 0.06), Math.sin(a + 0.06)], [0.5 * Math.cos(b), 0.5 * Math.sin(b)]); }
  else for (let i = 0; i < 120; i++) { const t = i / 120 * 2 * Math.PI; pts.push([asp * Math.cos(t), Math.sin(t)]); }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, k = Math.max(x1 - x0, y1 - y0) / 2;
  pts = pts.map(p => [(p[0] - cx) / k, (p[1] - cy) / k]);
  const hw = (x1 - x0) / 2 / k, hh = (y1 - y0) / 2 / k, N = 200, ins = new Uint8Array(N * N), fit = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) ins[j * N + i] = polyInside(pts, -hw + (i + 0.5) * 2 * hw / N, -hh + (j + 0.5) * 2 * hh / N) ? 1 : 0;
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const c = j * N + i; fit[c] = ins[c] && ins[c - 1] && ins[c + 1] && ins[c - N] && ins[c + N] && ins[c - N - 1] && ins[c - N + 1] && ins[c + N - 1] && ins[c + N + 1] ? 1 : 0; }
  return (UNIT[key] = { pts, hw, hh, N, fit });
}
function fitScale(U, pts, cx, cy) {
  const N = U.N;
  const ok = s => { for (const p of pts) { const i = Math.floor(((p[0] - cx) / s + U.hw) / (2 * U.hw) * N), j = Math.floor(((p[1] - cy) / s + U.hh) / (2 * U.hh) * N); if (i < 0 || j < 0 || i >= N || j >= N || !U.fit[j * N + i]) return false; } return true; };
  let lo = 1, hi = 3000; if (!ok(hi)) return Infinity;
  for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; }
  return hi * 1.01;
}
function fitCenter(U, pts, cx0, cy0, span) {
  let best = { s: fitScale(U, pts, cx0, cy0), cx: cx0, cy: cy0 };
  for (let step = span * 0.12, pass = 0; pass < 3; pass++, step /= 2) {
    let moved = true, guard = 0;
    while (moved && guard++ < 6) {
      moved = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const cx = best.cx + dx * step, cy = best.cy + dy * step, s = fitScale(U, pts, cx, cy);
        if (s < best.s - 0.05) { best = { s, cx, cy }; moved = true; }
      }
    }
  }
  return best;
}
function notchPolygon(L, W, n) {
  const [x0, y0, x1, y1] = n, eps = 0.01, tl = x0 <= eps, tr = x1 >= L - eps, tb = y0 <= eps, tt = y1 >= W - eps;
  if (tl && tb && !tr && !tt) return [[x1, 0], [L, 0], [L, W], [0, W], [0, y1], [x1, y1]];
  if (tr && tb && !tl && !tt) return [[0, 0], [x0, 0], [x0, y1], [L, y1], [L, W], [0, W]];
  if (tl && tt && !tr && !tb) return [[0, 0], [L, 0], [L, y0], [x1, y0], [x1, W], [0, W]];
  if (tr && tt && !tl && !tb) return [[0, 0], [L, 0], [L, W], [x0, W], [x0, y0], [0, y0]];
  if (tb && !tt && !tl && !tr) return [[0, 0], [x0, 0], [x0, y1], [x1, y1], [x1, 0], [L, 0], [L, W], [0, W]];
  if (tt && !tb && !tl && !tr) return [[0, 0], [L, 0], [L, W], [x1, W], [x1, y0], [x0, y0], [x0, W], [0, W]];
  if (tl && !tr && !tb && !tt) return [[0, 0], [L, 0], [L, W], [0, W], [0, y1], [x1, y1], [x1, y0], [0, y0]];
  if (tr && !tl && !tb && !tt) return [[0, 0], [L, 0], [L, y0], [x0, y0], [x0, y1], [L, y1], [L, W], [0, W]];
  return [[0, 0], [L, 0], [L, W], [0, W]];
}
// encoche manuelle : rectangle en repère du coffret, collé au bord
function manualNotch(P, L, W) {
  const w = Math.min(P.nW, L - 14), h = Math.min(P.nH, W - 14), o = P.nOff || 0;
  if (w < 5 || h < 5) return null;
  const mx = (L - w) / 2 + o, my = (W - h) / 2 + o;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  switch (P.nSide) {
    case 'bg': return [0, 0, w, h];
    case 'bd': return [L - w, 0, L, h];
    case 'hg': return [0, W - h, w, W];
    case 'hd': return [L - w, W - h, L, W];
    case 'b': { const x = cl(mx, 12, L - w - 12); return [x, 0, x + w, h]; }
    case 'h': { const x = cl(mx, 12, L - w - 12); return [x, W - h, x + w, W]; }
    case 'g': { const y = cl(my, 12, W - h - 12); return [0, y, w, y + h]; }
    case 'd': { const y = cl(my, 12, W - h - 12); return [L - w, y, L, y + h]; }
  }
  return null;
}
// meilleures encoches (rectangles vides collés au bord), triées par surface
function notchCandidates(L, W, rs, minSize) {
  const out = [], eps = 0.05;
  const flipR = (r, fx, fy) => ({ x0: fx ? L - r.x1 : r.x0, x1: fx ? L - r.x0 : r.x1, y0: fy ? W - r.y1 : r.y0, y1: fy ? W - r.y0 : r.y1 });
  const back = (n, fx, fy) => [fx ? L - n[2] : n[0], fy ? W - n[3] : n[1], fx ? L - n[0] : n[2], fy ? W - n[1] : n[3]];
  for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const q = rs.map(r => flipR(r, fx, fy)), xs = [...new Set(q.flatMap(r => [R(r.x0), R(r.x1)]).filter(v => v > minSize && v < L - 8))];
    for (const xe of xs) {
      let ye = W; for (const r of q) if (r.x0 < xe - eps && r.x1 > eps) ye = Math.min(ye, r.y0);
      ye = R(ye); if (ye >= minSize && ye < W - 8) out.push({ a: xe * ye, n: back([0, 0, xe, ye], fx, fy) });
    }
  }
  for (const [sw, fx, fy] of [[0, 0, 0], [0, 0, 1], [1, 0, 0], [1, 0, 1]]) {
    const LL = sw ? W : L, WW = sw ? L : W;
    const q = rs.map(r => { const a = sw ? { x0: r.y0, x1: r.y1, y0: r.x0, y1: r.x1 } : r; return { x0: fx ? LL - a.x1 : a.x0, x1: fx ? LL - a.x0 : a.x1, y0: fy ? WW - a.y1 : a.y0, y1: fy ? WW - a.y0 : a.y1 }; });
    const xs = [...new Set(q.flatMap(r => [R(r.x0), R(r.x1)]))].filter(v => v >= 12 && v <= LL - 12).sort((a, b) => a - b);
    for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) {
      const xa = xs[i], xb = xs[j]; if (xb - xa < minSize) continue;
      let ye = WW; for (const r of q) if (r.x0 < xb - eps && r.x1 > xa + eps) ye = Math.min(ye, r.y0);
      ye = R(ye); if (ye < minSize || ye >= WW - 8) continue;
      let n = [xa, 0, xb, ye]; if (fx) n = [LL - xb, 0, LL - xa, ye]; if (fy) n = [n[0], WW - ye, n[2], WW];
      if (sw) n = [n[1], n[0], n[3], n[2]];
      out.push({ a: (xb - xa) * ye, n });
    }
  }
  out.sort((a, b) => b.a - a.a);
  return out.filter(o => o.a >= Math.max(500, L * W * 0.04)).slice(0, 8).map(o => o.n.map(R));
}
function makeShape(Lin, Win, o) {
  const S = { Lin, Win, notch: o.notch || null, poly: o.poly || null }, n = S.notch;
  S.curved = !!S.poly; S.kind = S.poly ? o.kind : n ? 'notch' : 'rect';
  if (S.poly) {
    S.outline = S.poly; S.inside = (x, y) => polyInside(S.poly, x, y); S.dist = (x, y) => polyDist(S.poly, x, y); S.area = polyArea(S.poly);
    let p = 0; for (let i = 0, j = S.poly.length - 1; i < S.poly.length; j = i++) p += Math.hypot(S.poly[i][0] - S.poly[j][0], S.poly[i][1] - S.poly[j][1]); S.perim = p;
  } else if (n) {
    S.outline = notchPolygon(Lin, Win, n); S.area = Lin * Win - (n[2] - n[0]) * (n[3] - n[1]); S.perim = polyPerim(S.outline);
    S.inside = (x, y) => x >= 0 && y >= 0 && x <= Lin && y <= Win && !(x > n[0] + 1e-6 && x < n[2] - 1e-6 && y > n[1] + 1e-6 && y < n[3] - 1e-6);
    S.dist = (x, y) => {
      const dr = Math.min(x, Lin - x, y, Win - y), dx = Math.max(n[0] - x, 0, x - n[2]), dy = Math.max(n[1] - y, 0, y - n[3]);
      if (dx === 0 && dy === 0) return -Math.min(x - n[0], n[2] - x, y - n[1], n[3] - y);
      return Math.min(dr, Math.hypot(dx, dy));
    };
    const B = 80; // encoche débordante pour les opérations booléennes
    S.notchO = [n[0] <= 0.01 ? -B : n[0], n[1] <= 0.01 ? -B : n[1], n[2] >= Lin - 0.01 ? Lin + B : n[2], n[3] >= Win - 0.01 ? Win + B : n[3]];
  } else {
    S.outline = [[0, 0], [Lin, 0], [Lin, Win], [0, Win]]; S.area = Lin * Win; S.perim = 2 * (Lin + Win);
    S.inside = (x, y) => x >= 0 && y >= 0 && x <= Lin && y <= Win; S.dist = (x, y) => Math.min(x, Lin - x, y, Win - y);
  }
  S.tAt = (wall, a) => {
    if (!S.curved && !S.notch) return 0;
    const mx = wall === 'bas' || wall === 'haut' ? Win : Lin, st = S.curved ? 0.25 : 0.1;
    for (let t = 0; t <= mx; t += st) {
      const x = wall === 'bas' || wall === 'haut' ? a : wall === 'gauche' ? t : Lin - t, y = wall === 'gauche' || wall === 'droite' ? a : wall === 'bas' ? t : Win - t;
      if (S.inside(x, y)) return R(t);
    }
    return Infinity;
  };
  return S;
}
function polyPerim(p) { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]); return s; }
// rectangles (pas de 0,5 mm) de la zone « distance au bord ≥ −d » d'une forme courbe
function shapeRects(S, d) {
  const res = 0.5, pad = 10;
  if (!S._g) {
    const nx = Math.ceil((S.Lin + 2 * pad) / res), ny = Math.ceil((S.Win + 2 * pad) / res), g = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[j * nx + i] = S.dist(-pad + (i + 0.5) * res, -pad + (j + 0.5) * res);
    S._g = { nx, ny, g };
  }
  const { nx, ny, g } = S._g, out = [], open = new Map();
  for (let j = 0; j <= ny; j++) {
    const runs = [];
    if (j < ny) { let i = 0; while (i < nx) { if (g[j * nx + i] >= -d) { let i1 = i; while (i1 < nx && g[j * nx + i1] >= -d) i1++; runs.push([i, i1]); i = i1; } else i++; } }
    const keys = new Set(runs.map(r => r[0] + ',' + r[1]));
    for (const [k, o] of open) if (!keys.has(k)) { out.push([-pad + o.i0 * res, -pad + o.j0 * res, -pad + o.i1 * res, -pad + j * res]); open.delete(k); }
    for (const [i0, i1] of runs) { const k = i0 + ',' + i1; if (!open.has(k)) open.set(k, { i0, i1, j0: j }); }
  }
  return out;
}

// ---------- calcul du modèle ----------
function computeModel(cfg, opt) {
  const P = cfg.p; opt = opt || {};
  const its = cfg.items.filter(i => !FLOATING.includes(i.type));
  const ports = cfg.items.filter(i => i.type === 'port');
  if (!its.length) return null;
  const fp = its.map(it => {
    const d = dims(it), halo = it.type === 'wemos' ? 1.6 : (it.p.wago || (it.type === 'socket' && it.p.mod)) ? 1.8 : 0;
    const hb = it.type === 'relay' && it.p.n === 1 ? 5 : 0, bn = rotN(SIDE.back, it.rot);
    const px0 = it.cx - d.W / 2, py0 = it.cy - d.H / 2, px1 = it.cx + d.W / 2, py1 = it.cy + d.H / 2;
    return { it, px0, py0, px1, py1, halo: Math.max(halo, hb), ex0: px0 - halo - (bn[0] < 0 ? hb : 0), ey0: py0 - halo - (bn[1] < 0 ? hb : 0), ex1: px1 + halo + (bn[0] > 0 ? hb : 0), ey1: py1 + halo + (bn[1] > 0 ? hb : 0) };
  });
  const minX = Math.min(...fp.map(f => f.ex0)), minY = Math.min(...fp.map(f => f.ey0));
  const maxX = Math.max(...fp.map(f => f.ex1)), maxY = Math.max(...fp.map(f => f.ey1));
  const seq = [{}, { haut: 9 }, { haut: 9, droite: 9 }, { haut: 9, droite: 9, bas: 9 }, { haut: 9, droite: 9, bas: 9, gauche: 9 }];
  const kind = P.shape || 'rect', isPoly = kind === 'heart' || kind === 'star' || kind === 'circle';
  let ptsList = null, asp = 1;
  if (isPoly) {
    ptsList = []; const mm = P.margin + 0.6;
    for (const f of fp) {
      const x0 = f.ex0 - mm, y0 = f.ey0 - mm, x1 = f.ex1 + mm, y1 = f.ey1 + mm;
      for (let x = x0; ; x += 3) { const xx = Math.min(x, x1); ptsList.push([xx, y0], [xx, y1]); if (x >= x1) break; }
      for (let y = y0; ; y += 3) { const yy = Math.min(y, y1); ptsList.push([x0, yy], [x1, yy]); if (y >= y1) break; }
    }
    asp = Math.max(0.6, Math.min(1.8, Math.round((maxX - minX) / Math.max(1, maxY - minY) * 10) / 10));
  }
  // marges supplémentaires essayées dans l'ordre de la surface ajoutée (pour loger une vis par coin)
  const EXTRAS = [];
  for (let k = 0; k < 16; k++) {
    const ex = {}; let cost = 0;
    ['haut', 'bas', 'gauche', 'droite'].forEach((s, i) => { if (k >> i & 1) { ex[s] = 9; cost += (i < 2 ? maxX - minX : maxY - minY) * 9; } });
    EXTRAS.push({ ex, cost });
  }
  EXTRAS.sort((a, b) => a.cost - b.cost);
  const score = M => {
    if (isPoly) { const ok = M.bosses.length >= 4; return { sc: ok ? 44 : M.bosses.length * 10, ok }; }
    if (P.screws === 'compact') {
      const q = new Set(M.bosses.map(b => ((b.x + b.s / 2) > M.Lin / 2 ? 1 : 0) + ((b.y + b.s / 2) > M.Win / 2 ? 2 : 0)));
      return { sc: q.size * 10 + Math.min(4, M.bosses.length), ok: q.size >= 4 && M.bosses.length >= 4 };
    }
    const S = M.shape, D = bossSize(P) * 0.9 + 2, corners = [[0, 0], [M.Lin, 0], [0, M.Win], [M.Lin, M.Win]].filter(c => S.inside(c[0], c[1]));
    let cov = 0;
    for (const c of corners) if (M.bosses.some(b => Math.hypot(b.x + b.s / 2 - c[0], b.y + b.s / 2 - c[1]) <= D)) cov++;
    const ok = cov === corners.length && M.bosses.length >= 4;
    return { sc: cov * 10 + Math.min(4, M.bosses.length), ok };
  };
  let M = null, bestScore = -1;
  for (const ex of (isPoly ? [1, 1.04, 1.09, 1.15, 1.22].map(g => ({ g })) : (P.fixL > 0 && P.fixW > 0 ? [{}] : EXTRAS.map(x => x.ex)))) {
    let cands = [undefined];
    if (kind === 'auto') {
      const fr = frame(ex), rs = [], mg = P.margin;
      for (const f of fp) rs.push({ x0: f.ex0 - mg - fr.bx0, y0: f.ey0 - mg - fr.by0, x1: f.ex1 + mg - fr.bx0, y1: f.ey1 + mg - fr.by0 });
      for (const it of ports) {
        const p = it.p, a = p.pos - (p.side === 'haut' || p.side === 'bas' ? fr.bx0 : fr.by0), hw = p.w / 2 + 3, dp = 9;
        rs.push(p.side === 'bas' ? { x0: a - hw, y0: 0, x1: a + hw, y1: dp } : p.side === 'haut' ? { x0: a - hw, y0: fr.Win - dp, x1: a + hw, y1: fr.Win }
          : p.side === 'gauche' ? { x0: 0, y0: a - hw, x1: dp, y1: a + hw } : { x0: fr.Lin - dp, y0: a - hw, x1: fr.Lin, y1: a + hw });
      }
      cands = notchCandidates(fr.Lin, fr.Win, rs, 14).concat([null]);
    }
    let okBest = null;
    for (const c of cands) {
      const m = layout(ex, c);
      if (opt.fast) return m;
      const { sc, ok } = score(m);
      if (sc > bestScore) { bestScore = sc; M = m; }
      if (ok && (!okBest || m.shape.area < okBest.shape.area - 1)) okBest = m;
    }
    if (okBest) return okBest;
  }
  if (M && !isPoly && (P.fixL > 0 || P.fixW > 0) && P.screws !== 'compact' && !score(M).ok) M.warns.push('Taille imposée : une vis ne peut pas être placée dans un coin (un élément en bloque l’accès). Agrandis la boîte ou dégage le coin.');
  return M;

  function frame(e0) {
    const e = Object.assign({ haut: 0, bas: 0, gauche: 0, droite: 0 }, e0), m = P.margin;
    let bx0 = R(minX - m - e.gauche), by0 = R(minY - m - e.bas);
    let Lin = R(maxX + m + e.droite - bx0), Win = R(maxY + m + e.haut - by0);
    const needL = R(maxX - minX + 2 * m), needW = R(maxY - minY + 2 * m);
    if (P.fixL > 0) { if (typeof P.boxX === 'number') { Lin = P.fixL; bx0 = P.boxX; } else { Lin = Math.max(P.fixL, needL); bx0 = R((minX + maxX) / 2 - Lin / 2); } e.gauche = e.droite = 0; }
    if (P.fixW > 0) { if (typeof P.boxY === 'number') { Win = P.fixW; by0 = P.boxY; } else { Win = Math.max(P.fixW, needW); by0 = R((minY + maxY) / 2 - Win / 2); } e.haut = e.bas = 0; }
    return { e, bx0, by0, Lin, Win, needL, needW, minX, maxX, minY, maxY };
  }

  function layout(extra, notchArg) {
    let e, bx0, by0, Lin, Win, S, fixInfo = null;
    if (isPoly) {
      e = { haut: 0, bas: 0, gauche: 0, droite: 0 };
      const U = unitShape(kind, asp), cx0 = (minX + maxX) / 2, cy0 = (minY + maxY) / 2;
      const best = fitCenter(U, ptsList, cx0, cy0, Math.max(maxX - minX, maxY - minY)), s = best.s * (extra.g || 1);
      bx0 = R(best.cx - U.hw * s); by0 = R(best.cy - U.hh * s); Lin = R(2 * U.hw * s); Win = R(2 * U.hh * s);
      S = makeShape(Lin, Win, { kind, poly: U.pts.map(p => [best.cx + p[0] * s - bx0, best.cy + p[1] * s - by0]) });
    } else {
      const fr = frame(extra); e = fr.e; bx0 = fr.bx0; by0 = fr.by0; Lin = fr.Lin; Win = fr.Win; fixInfo = fr;
      S = makeShape(Lin, Win, { notch: kind === 'notch' ? manualNotch(P, Lin, Win) : kind === 'auto' ? notchArg : null });
    }
    const placed = fp.map(f => ({ it: f.it, id: f.it.id, halo: f.halo, x0: R(f.px0 - bx0), y0: R(f.py0 - by0), x1: R(f.px1 - bx0), y1: R(f.py1 - by0) }));
    const warns = [];
    if ((cfg.items || []).some(i => ['label', 'image', 'symbol'].includes(i.type) && i.p.mode === 'relief' && i.p.face === 'couvercle')) warns.push('Impression : un relief sur le couvercle demande des supports (le couvercle s’imprime face visible sur le plateau). Préfère « Gravé ».');
    if ((cfg.items || []).some(i => ['label', 'image', 'symbol'].includes(i.type) && i.p.mode === 'relief' && i.p.face === 'dessous')) warns.push('Impression : un relief sous le fond demande des supports (le fond s’imprime à plat sur le plateau). Préfère « Gravé ».');
    if (fixInfo && P.fixL > 0 && typeof P.boxX === 'number' && (fixInfo.minX - P.margin < bx0 - 0.01 || fixInfo.maxX + P.margin > bx0 + Lin + 0.01)) warns.push('Des éléments dépassent de la boîte en largeur : rentre-les dans le cadre ou agrandis la largeur.');
    if (fixInfo && P.fixW > 0 && typeof P.boxY === 'number' && (fixInfo.minY - P.margin < by0 - 0.01 || fixInfo.maxY + P.margin > by0 + Win + 0.01)) warns.push('Des éléments dépassent de la boîte en profondeur : rentre-les dans le cadre ou agrandis la profondeur.');
    if (fixInfo && P.fixL > 0 && typeof P.boxX !== 'number' && P.fixL < fixInfo.needL) warns.push(`Largeur imposée trop petite : il faut au moins ${fixInfo.needL} mm pour les éléments (taille portée à ${fixInfo.needL} mm).`);
    if (fixInfo && P.fixW > 0 && typeof P.boxY !== 'number' && P.fixW < fixInfo.needW) warns.push(`Profondeur imposée trop petite : il faut au moins ${fixInfo.needW} mm pour les éléments (taille portée à ${fixInfo.needW} mm).`);

    // hauteur intérieure
    let H = 12;
    for (const q of placed) if (q.it.type !== 'socket') H = Math.max(H, topReq(q.it, P));
    for (const q of placed) if (q.it.type === 'socket') {
      const md = q.it.p.mod, dd = md ? q.it.p.depth - P.lid : q.it.p.depth + 2;
      let need = dd;
      for (const o of placed) if (o !== q && o.it.type !== 'socket' && o.it.type !== 'din' && ov2(q, o)) need = Math.max(need, volTop(o.it) + dd + (md ? 1.5 : -1));
      H = Math.max(H, need);
    }
    for (const it of ports) { const hh = it.p.shape === 'round' ? it.p.w : it.p.h; if (it.p.entr > 0 && !it.p.vert) it.p.z = Math.max(it.p.z, R(it.p.entr / 2 + (it.p.screwD || 3.2) / 2 + 1.5 - hh / 2)); H = Math.max(H, it.p.z + hh + 0.5, it.p.entr > 0 && !it.p.vert ? it.p.z + hh / 2 + it.p.entr / 2 + (it.p.screwD || 3.2) / 2 + 1.5 : 0); }
    H = R(H);
    for (const q of placed) if (q.it.p.wago && (q.it.p.z0 || 0) + q.it.p.h + 0.4 > H) warns.push(`« ${q.it.name} » : le connecteur est plus haut que l’intérieur du coffret (${H} mm).`);

    // collisions 3D
    const coll = new Set();
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i], b = placed[j];
      if (!ov2(a, b)) continue;
      const za = volZ(a.it, H), zb = volZ(b.it, H);
      if (za[0] < zb[1] - 0.05 && za[1] > zb[0] + 0.05) {
        coll.add(a.id); coll.add(b.id);
        warns.push(`« ${a.it.name} » et « ${b.it.name} » se chevauchent.`);
      }
    }
    // appareils modulaires hors rail
    for (const q of placed) if (q.it.type === 'din') {
      const ok = placed.some(r => {
        if (r.it.type !== 'rail') return false;
        const ra = r.it.rot % 180 === 0, da = q.it.rot % 180 === 0;
        if (ra !== da) return false;
        const cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2, rx = (r.x0 + r.x1) / 2, ry = (r.y0 + r.y1) / 2;
        return ra ? (q.x0 >= r.x0 - 0.01 && q.x1 <= r.x1 + 0.01 && Math.abs(cy - ry) < 1)
                  : (q.y0 >= r.y0 - 0.01 && q.y1 <= r.y1 + 0.01 && Math.abs(cx - rx) < 1);
      });
      if (!ok) warns.push(`« ${q.it.name} » n’est pas posé sur un rail DIN (rapproche-le du rail).`);
    }

    const tSpan = (wall, along, w) => {
      if (!S.curved && !S.notch) return [0, 0];
      let a = Infinity, b = -Infinity;
      for (let k = 0; k <= 4; k++) { const t = S.tAt(wall, along - w / 2 + w * k / 4); a = Math.min(a, t); b = Math.max(b, t); }
      return [a, b];
    };
    for (const q of placed) if (S.notch && q.x0 < S.notch[2] - 0.01 && q.x1 > S.notch[0] + 0.01 && q.y0 < S.notch[3] - 0.01 && q.y1 > S.notch[1] + 0.01) warns.push(`« ${q.it.name} » est dans l’encoche : agrandis le coffret ou réduis l’encoche.`);
    // fenêtres dans les parois
    const wins = [], seen = new Set();
    for (const q of placed) {
      const it = q.it, p = it.p;
      const add = (side, u, v, w, z0, z1, digit) => {
        const [gx, gy] = l2g(it, u, v), n = rotN(SIDE[side], it.rot), wall = wallOf(n);
        const along = (wall === 'bas' || wall === 'haut') ? q.x0 + gx : q.y0 + gy;
        const [t0, t1] = tSpan(wall, along, w);
        const face = wall === 'bas' ? q.y0 : wall === 'haut' ? Win - q.y1 : wall === 'gauche' ? q.x0 : Lin - q.x1;
        const dist = isFinite(t1) ? face - t0 : 1e6;
        if (dist > P.reach) {
          const k = it.id + wall;
          if (!seen.has(k)) { seen.add(k); warns.push(`« ${it.name} » : l’ouverture est ${dist > 1e5 ? 'hors de la forme du coffret' : 'à ' + Math.round(dist) + ' mm de la paroi'} (${wall}), elle n’est pas percée. Rapproche l’élément du bord.`); }
          return;
        }
        wins.push({ wall, along: R(along), w, z0: R(z0), z1: R(z1), digit, id: it.id, t0, t1 });
      };
      if (it.type === 'relay') {
        const n = Math.max(1, Math.round(p.n)), pitch = p.w / n;
        for (let i = 0; i < n; i++) add('front', (i + 0.5) * pitch, 0, Math.min(p.winW, pitch - 1), p.z0 + p.pcb + 1.5, p.z0 + p.pcb + 10.5, p.rev ? n - i : i + 1);
      }
      if (it.type === 'wemos') add('left', 0, p.d / 2, p.usbW, p.z0 + p.pcb - 1, p.z0 + p.pcb - 1 + p.usbH, null);
    }
    const portsM = [];
    for (const it of ports) {
      const p = it.p, horiz = p.side === 'haut' || p.side === 'bas', L = horiz ? Lin : Win;
      let along = R(p.pos - (horiz ? bx0 : by0));
      along = Math.min(Math.max(along, p.w / 2 + 1), L - p.w / 2 - 1);
      const rnd = p.shape === 'round', hh = rnd ? p.w : p.h;
      if (p.entr > 0 && !p.vert) p.z = Math.max(p.z, R(p.entr / 2 + (p.screwD || 3.2) / 2 + 1.5 - hh / 2));
      const [t0, t1] = tSpan(p.side, along, p.w);
      if (!isFinite(t1)) { warns.push(`« ${it.name} » : pas de paroi à cet endroit de la forme du coffret. Déplace le passage.`); continue; }
      if (p.open === 'knock' && P.wall < 1.8) warns.push(`« ${it.name} » : paroi trop fine (${P.wall} mm) pour un pré-perçage, passe à 1,8 mm ou plus.`);
      wins.push({ wall: p.side, along, w: p.w, z0: p.z, z1: R(p.z + hh), digit: null, id: it.id, port: true, round: rnd, depth: p.depth || 0, t0, t1, knock: p.open === 'knock' });
      if (p.entr > 0) {
        const sd = p.screwD || 3.2, zc = p.z + hh / 2, e2 = p.entr / 2;
        for (const k of [-1, 1]) {
          const a = p.vert ? along + k * e2 : along, zz = p.vert ? zc : zc + k * e2;
          if (zz - sd / 2 < 0.5 || zz + sd / 2 > H - 0.5) warns.push(`« ${it.name} » : un trou de vis tombe hors de la paroi (hauteur ${R(H)} mm). Monte l’élément ou mets l’embase debout.`);
          else wins.push({ wall: p.side, along: R(a), w: sd, z0: R(zz - sd / 2), z1: R(zz + sd / 2), digit: null, id: it.id, port: true, round: true, depth: 0, t0, t1, knock: p.open === 'knock' });
        }
      }
      portsM.push({ id: it.id, wall: p.side, along });
      if (R(p.z + hh) > H + 0.01) warns.push(`« ${it.name} » : l’ouverture dépasse la hauteur du coffret (${R(H)} mm).`);
      if (p.depth > 0) {
        const a0 = along - p.w / 2 - 0.5, a1 = along + p.w / 2 + 0.5, dp = p.depth;
        const rr = p.side === 'bas' ? { x0: a0, y0: t0, x1: a1, y1: t0 + dp } : p.side === 'haut' ? { x0: a0, y0: Win - t0 - dp, x1: a1, y1: Win - t0 }
          : p.side === 'gauche' ? { x0: t0, y0: a0, x1: t0 + dp, y1: a1 } : { x0: Lin - t0 - dp, y0: a0, x1: Lin - t0, y1: a1 };
        for (const q of placed) {
          if (!ov2(rr, q)) continue;
          const zq = volZ(q.it, H);
          if (zq[0] < p.z + hh && zq[1] > p.z) { coll.add(q.id); warns.push(`« ${it.name} » (connecteur) gêne « ${q.it.name} » : éloigne-les ou change la hauteur.`); }
        }
      }
    }

    // ouvertures du couvercle et pions
    const lidWins = [], pillars = [];
    for (const q of placed) {
      const it = q.it, p = it.p, cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2;
      if (it.type === 'din') {
        const even = it.rot % 180 === 0, t = p.n * DIN_MOD + 0.4;
        lidWins.push(even ? [q.x0 - 0.2, cy - DIN_FACE / 2, q.x1 + 0.2, cy + DIN_FACE / 2] : [cx - DIN_FACE / 2, q.y0 - 0.2, cx + DIN_FACE / 2, q.y1 + 0.2]);
      }
      if (it.type === 'socket') lidWins.push([cx - (q.x1 - q.x0 + p.tol) / 2, cy - (q.y1 - q.y0 + p.tol) / 2, cx + (q.x1 - q.x0 + p.tol) / 2, cy + (q.y1 - q.y0 + p.tol) / 2]);
      if (false) {
        const s = 3.4;
        for (const [u0, u1] of [[0, s], [p.w - s, p.w]]) {
          const a = l2g(it, u0, p.d - s), b = l2g(it, u1, p.d);
          pillars.push({ x0: q.x0 + Math.min(a[0], b[0]), y0: q.y0 + Math.min(a[1], b[1]), x1: q.x0 + Math.max(a[0], b[0]), y1: q.y0 + Math.max(a[1], b[1]), z: p.z0 + p.pcb + 0.3 });
        }
      }
    }

    // textes, symboles et images
    const decos = [], wallDecos = [], holes = [];
    for (const it of cfg.items) {
      if (it.type !== 'label' && it.type !== 'image' && it.type !== 'symbol') continue;
      const d = dims(it);
      if (it.p.face === 'mur') {
        const side = it.p.side, horiz = side === 'haut' || side === 'bas', along = R(it.p.pos - (horiz ? bx0 : by0)), bw = it.p.bw, bh = it.p.bh, zc = it.p.z;
        const rs = (it.rects || []).map(r => {
          const u0 = r[0] - bw / 2, u1 = r[2] - bw / 2, v0 = r[1] - bh / 2, v1 = r[3] - bh / 2;
          const a0 = side === 'bas' || side === 'droite' ? along + u0 : along - u1, a1 = side === 'bas' || side === 'droite' ? along + u1 : along - u0;
          return [a0, zc + v0, a1, zc + v1];
        });
        const t0 = S.tAt(side, along - bw / 2), t1 = S.tAt(side, along + bw / 2), len = horiz ? Lin : Win;
        const wd = { it, id: it.id, side, along, zc, bw, bh, rects: rs, t: isFinite(t0) ? t0 : 0 };
        wallDecos.push(wd);
        if (S.curved) warns.push(`« ${it.name} » : le texte sur paroi n’est disponible que pour les formes rectangulaires ou en L/U.`);
        else if (!isFinite(t0) || !isFinite(t1) || Math.abs(t0 - t1) > 0.5 || along - bw / 2 < 0 || along + bw / 2 > len) warns.push(`« ${it.name} » dépasse de la paroi ${side} (ou passe sur l’encoche).`);
        else if (zc - bh / 2 < 0.4 || zc + bh / 2 > H - 0.4) warns.push(`« ${it.name} » dépasse en hauteur de la paroi (hauteur intérieure ${R(H)} mm).`);
        else if (wins.some(wn => wn.wall === side && Math.abs(wn.along - along) < (wn.w + bw) / 2 + 0.5 && wn.z0 < zc + bh / 2 + 0.5 && wn.z1 > zc - bh / 2 - 0.5)) warns.push(`« ${it.name} » passe sur une ouverture de la paroi.`);
        continue;
      }
      const x0 = R(it.cx - d.W / 2 - bx0), y0 = R(it.cy - d.H / 2 - by0);
      const rs = (it.rects || []).map(r => { const a = l2g(it, r[0], r[1]), c = l2g(it, r[2], r[3]); return [x0 + Math.min(a[0], c[0]), y0 + Math.min(a[1], c[1]), x0 + Math.max(a[0], c[0]), y0 + Math.max(a[1], c[1])]; });
      const dq = { it, id: it.id, x0, y0, x1: R(x0 + d.W), y1: R(y0 + d.H), rects: rs };
      decos.push(dq);
      const corners = [[dq.x0, dq.y0], [dq.x1, dq.y0], [dq.x0, dq.y1], [dq.x1, dq.y1], [(dq.x0 + dq.x1) / 2, dq.y0], [(dq.x0 + dq.x1) / 2, dq.y1], [dq.x0, (dq.y0 + dq.y1) / 2], [dq.x1, (dq.y0 + dq.y1) / 2]];
      if (corners.some(c => !S.inside(c[0], c[1]))) warns.push(`« ${it.name} » dépasse du coffret : rentre-le dans le cadre.`);
      else if (it.p.face === 'couvercle' && lidWins.some(w => dq.x0 < w[2] && dq.x1 > w[0] && dq.y0 < w[3] && dq.y1 > w[1])) warns.push(`« ${it.name} » passe sur une ouverture du couvercle (prise ou appareil).`);
    }
    for (const it of cfg.items) {
      if (it.type !== 'hole') continue;
      const p = it.p, d = dims(it), x = R(it.cx - bx0), y = R(it.cy - by0), rnd = p.shape !== 'rect';
      const hq = { it, id: it.id, x, y, w: d.W, h: d.H, round: rnd, face: p.face, knock: p.open === 'knock', x0: R(x - d.W / 2), x1: R(x + d.W / 2), y0: R(y - d.H / 2), y1: R(y + d.H / 2) };
      if (p.tactH) {
        const hT = parseFloat(p.tactH) || 9.5, body = hT >= 5 ? 3.5 : 3.1, Lp = hT - body, prot = Math.min(p.cap > 0 ? 2.6 : 1.5, Lp - 0.8);
        p.tactMount = 'floor'; const capt = p.cap > 0;
        hq.tact = { H: hT, body, L: Lp, prot, capt, d: capt ? R(0.8 - Lp) : R(P.lid + prot - Lp), cap: p.cap || 0 }; hq.hitR = Math.max(p.cap || 0, 7) / 2;
        if (capt) { if (Lp < 1.2) warns.push(`« ${it.name} » : poussoir trop court pour emboîter un capuchon captif. Prends un 6×6×6 ou plus.`); }
        else if (prot < 0.6) warns.push(`« ${it.name} » : le poussoir du micro-switch ${hT} mm est trop court pour traverser le couvercle. Prends au moins un 6×6×5.`);
        else if (p.cap > 0 && prot < 2) warns.push(`« ${it.name} » : poussoir trop court pour emboîter un capuchon. Mets le Ø du capuchon à 0 (poussoir nu) ou prends un 6×6×7 ou plus.`);
        if (p.tactMount === 'floor') {
          const foot = [x - 4.4, y - 4.4, x + 4.4, y + 4.4];
          for (const q of placed) if (foot[0] < q.x1 && foot[2] > q.x0 && foot[1] < q.y1 && foot[3] > q.y0) warns.push(`« ${it.name} » : le plot du micro-switch est posé sur « ${q.it.name} ». Déplace-le dans une zone libre.`);
          if (H + hq.tact.d - body < 0.5) warns.push(`« ${it.name} » : micro-switch trop court pour un plot au fond (hauteur intérieure ${H} mm). Choisis « Clipsé au couvercle ».`);
          if (capt && P.lid < 1.5) warns.push(`« ${it.name} » : couvercle trop fin (${P.lid} mm) pour guider le capuchon.`);
        } else if (hq.tact.d < 0) {
          const bot = H + hq.tact.d - body, foot = [x - 4.4, y - 4.4, x + 4.4, y + 4.4];
          for (const q of placed) {
            const t = q.it.type, pp = q.it.p, top = t === 'relay' ? pp.z0 + pp.pcb + pp.h : t === 'wemos' ? pp.z0 + pp.pcb + pp.h : t === 'block' ? pp.z0 + pp.h : 0;
            if (top > bot - 0.5 && foot[0] < q.x1 && foot[2] > q.x0 && foot[1] < q.y1 && foot[3] > q.y0) warns.push(`« ${it.name} » : le micro-switch descend de ${R(-hq.tact.d + body)} mm sous le couvercle, au-dessus de « ${q.it.name} » (hauteur libre insuffisante). Déplace-le ou prends un switch plus court.`);
          }
        }
      }
      holes.push(hq);
      const pts = rnd ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]].map(k => [x + k[0] * d.W / 2, y + k[1] * d.H / 2]) : [[hq.x0, hq.y0], [hq.x1, hq.y0], [hq.x0, hq.y1], [hq.x1, hq.y1], [x, hq.y0], [x, hq.y1], [hq.x0, y], [hq.x1, y]];
      if (pts.some(c => S.dist(c[0], c[1]) < 1.5)) warns.push(`« ${it.name} » dépasse du coffret ou touche la paroi : rentre-le dans le cadre.`);
      else if (p.face === 'couvercle' && lidWins.some(w => hq.x0 < w[2] && hq.x1 > w[0] && hq.y0 < w[3] && hq.y1 > w[1])) warns.push(`« ${it.name} » passe sur une ouverture du couvercle.`);
      if (p.open === 'knock' && (p.face === 'couvercle' ? P.lid : P.floor) < 1.8) warns.push(`« ${it.name} » : ${p.face === 'couvercle' ? 'couvercle' : 'fond'} trop fin pour un pré-perçage (1,8 mm minimum).`);
    }

    // plots de vis du couvercle
    const b = bossSize(P), obst = [], obstAfter = [];
    for (const q of placed) { const inf = Math.max(0.4, q.halo + 0.4); obst.push([q.x0 - inf, q.y0 - inf, q.x1 + inf, q.y1 + inf]); }
    for (const q of placed) if (q.it.type === 'socket') for (const c of socketCols({ H }, q)) {
      obst.push([c.x0 - 0.5, c.y0 - 0.5, c.x1 + 0.5, c.y1 + 0.5]);
      if (S.dist(c.x, c.y) < 3.5) warns.push(`« ${q.it.name} » : une colonne du support de prise sort du coffret. Éloigne la prise du bord.`);
      for (const o of placed) if (o !== q && o.it.type !== 'socket' && c.x0 < o.x1 && c.x1 > o.x0 && c.y0 < o.y1 && c.y1 > o.y0) warns.push(`« ${q.it.name} » : une colonne du support de prise tombe sur « ${o.it.name} ». Décale l’un des deux.`);
    }
    for (const w of wins) {
      const a0 = w.along - w.w / 2 - 1.5, a1 = w.along + w.w / 2 + 1.5, d = b + 0.5 + (w.t1 || 0);
      obst.push(w.wall === 'bas' ? [a0, 0, a1, d] : w.wall === 'haut' ? [a0, Win - d, a1, Win] : w.wall === 'gauche' ? [0, a0, d, a1] : [Lin - d, a0, Lin, a1]);
    }
    for (const hq of holes) if (hq.face === 'couvercle') { const m = hq.it.p.btn ? 4 : hq.tact ? 6 : 1; obst.push([hq.x0 - m, hq.y0 - m, hq.x1 + m, hq.y1 + m]); }
    const bosses = opt.fast ? [] : placeBosses(S, b, obst, P);
    for (const dq of decos) if (dq.it.p.face === 'couvercle' && bosses.some(bs => dq.x0 < bs.x + bs.s && dq.x1 > bs.x && dq.y0 < bs.y + bs.s && dq.y1 > bs.y)) warns.push(`« ${dq.it.name} » passe sur une vis du couvercle (plots dessinés en orange sur le plan).`);
    return { cfg, P, Lin, Win, H, bx0, by0, shape: S, placed, wins, lidWins, pillars, bosses, decos, wallDecos, holes, ports: portsM, warns: warns.concat(bedWarn(P, Lin, Win)), coll, extra: e, need: fixInfo ? { L: fixInfo.needL, W: fixInfo.needW, minX: fixInfo.minX, maxX: fixInfo.maxX, minY: fixInfo.minY, maxY: fixInfo.maxY } : null };
  }
}

// taille sur le plateau (base avec oreilles) et conseil si ça ne rentre pas
function bedFit(P, Lin, Win) {
  const w = P.wall, bx = Lin + 2 * w + (P.ears ? 24 : 0), by = Win + 2 * w, X = P.bedX || 235, Y = P.bedY || 235, m = 4;
  const ok = (a, b) => a <= X - m && b <= Y - m, diag = (a, b) => (a + b) / Math.SQRT2 <= Math.min(X, Y) - m;
  return { bx: Math.round(bx * 10) / 10, by: Math.round(by * 10) / 10, fit: ok(bx, by) || ok(by, bx) ? 'ok' : diag(bx, by) ? 'diag' : 'non' };
}
function bedWarn(P, Lin, Win) {
  const f = bedFit(P, Lin, Win);
  if (f.fit === 'ok') return [];
  if (f.fit === 'diag') return [`Impression : la base (${f.bx} × ${f.by} mm avec les oreilles) ne rentre sur le plateau ${P.bedX} × ${P.bedY} qu’en la tournant de 45° dans Cura.`];
  return [`Impression : la base (${f.bx} × ${f.by} mm avec les oreilles) ne rentre pas sur le plateau ${P.bedX} × ${P.bedY} mm (4 mm de marge gardés pour la jupe de Cura). Enlève les oreilles, réduis le nombre d’éléments ou règle la taille du plateau (réglages avancés).`];
}
const bossSize = P => P.fix === 'insert' ? Math.max(P.boss, P.insertD + 4) : P.boss;
function placeBosses(S, b, obst, P) {
  const cand = [], seen = new Set(), Lin = S.Lin, Win = S.Win, curved = S.curved, tol = curved ? -1.0 : -0.02;
  const fits = (x, y) => {
    let mn = Infinity;
    for (const p of [[x, y], [x + b, y], [x, y + b], [x + b, y + b], [x + b / 2, y], [x + b / 2, y + b], [x, y + b / 2], [x + b, y + b / 2]]) { const d = S.dist(p[0], p[1]); if (d < tol) return false; mn = Math.min(mn, d); }
    if (S.notch) { const n = S.notch; if (x < n[2] - 0.02 && x + b > n[0] + 0.02 && y < n[3] - 0.02 && y + b > n[1] + 0.02) return false; }
    return mn <= 1.5;
  };
  const push = (x, y) => {
    if (!curved) { x = Math.max(0, Math.min(Lin - b, x)); y = Math.max(0, Math.min(Win - b, y)); }
    x = R(x); y = R(y); const k = x + ',' + y; if (seen.has(k)) return; seen.add(k);
    if (!fits(x, y)) return;
    if (obst.some(o => x < o[2] && x + b > o[0] && y < o[3] && y + b > o[1])) return;
    cand.push([x, y]);
  };
  const ol = S.outline, off = curved ? b / 2 - 0.3 : b / 2;
  for (let i = 0; i < ol.length; i++) {
    const p0 = ol[i], p1 = ol[(i + 1) % ol.length], dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy);
    if (len < 0.01) continue;
    let nx = -dy / len, ny = dx / len;
    if (!S.inside(p0[0] + dx / 2 + nx * 0.6, p0[1] + dy / 2 + ny * 0.6)) { nx = -nx; ny = -ny; }
    const t0 = curved ? 0 : b / 2, t1 = curved ? len : len - b / 2;
    if (t1 < t0) continue;
    const st = curved ? 1.5 : 2.5;
    for (let t = t0; ; t += st) {
      const tt = Math.min(t, t1), cx = p0[0] + dx / len * tt + nx * off, cy = p0[1] + dy / len * tt + ny * off;
      push(cx - b / 2, cy - b / 2);
      if (t >= t1) break;
    }
  }
  const per = S.perim || 2 * (Lin + Win);
  const target = P.screws === 'more' ? Math.max(4, Math.min(8, Math.ceil(per / 170))) : 4;
  const sep = Math.max(22, b * 3), chosen = [], cx = Lin / 2, cy = Win / 2;
  const quad = c => ((c[0] + b / 2) > cx ? 1 : 0) + ((c[1] + b / 2) > cy ? 2 : 0), covered = new Set();
  if (!curved && P.screws !== 'compact') {
    const D = b * 0.9 + 2;
    for (const c of [[0, 0], [Lin, 0], [0, Win], [Lin, Win]]) {
      if (!S.inside(c[0], c[1])) continue;
      let bi = -1, bd = D;
      cand.forEach((q, i) => { const d = Math.hypot(q[0] + b / 2 - c[0], q[1] + b / 2 - c[1]); if (d < bd) { bd = d; bi = i; } });
      if (bi >= 0) { covered.add(quad(cand[bi])); chosen.push(cand[bi]); cand.splice(bi, 1); }
    }
  }
  while (chosen.length < target && cand.length) {
    let best = -1, bi = -1;
    for (const onlyNew of [true, false]) {
      cand.forEach((c, i) => {
        if (onlyNew && covered.has(quad(c))) return;
        const mx = c[0] + b / 2, my = c[1] + b / 2;
        if (chosen.some(s => Math.hypot(s[0] - c[0], s[1] - c[1]) < sep)) return;
        const d = chosen.length ? Math.min(...chosen.map(s => Math.hypot(s[0] - c[0], s[1] - c[1]))) : Math.hypot(mx - cx, my - cy);
        if (d > best) { best = d; bi = i; }
      });
      if (bi >= 0) break;
    }
    if (bi < 0) break;
    covered.add(quad(cand[bi])); chosen.push(cand[bi]); cand.splice(bi, 1);
  }
  return chosen.map(c => ({ x: c[0], y: c[1], s: b }));
}

// ---------- solide : opérations booléennes sur boîtes, maillage par grille compressée ----------
function normBox(b) {
  return [R(Math.min(b[0], b[3])), R(Math.min(b[1], b[4])), R(Math.min(b[2], b[5])), R(Math.max(b[0], b[3])), R(Math.max(b[1], b[4])), R(Math.max(b[2], b[5]))];
}
class Solid {
  constructor(greedy) { this.ops = []; this.greedy = greedy !== false; }
  add(b) { this.ops.push([1].concat(normBox(b))); }
  sub(b) { this.ops.push([0].concat(normBox(b))); }
  mesh() {
    const ops = this.ops, ax = [new Set(), new Set(), new Set()];
    for (const o of ops) { ax[0].add(o[1]); ax[0].add(o[4]); ax[1].add(o[2]); ax[1].add(o[5]); ax[2].add(o[3]); ax[2].add(o[6]); }
    const [xs, ys, zs] = ax.map(s => [...s].sort((a, b) => a - b));
    const [mx, my, mz] = [xs, ys, zs].map(a => new Map(a.map((v, i) => [v, i])));
    const nx = xs.length - 1, ny = ys.length - 1, nz = zs.length - 1;
    const g = new Uint8Array(nx * ny * nz);
    for (const o of ops) {
      const i0 = mx.get(o[1]), i1 = mx.get(o[4]), j0 = my.get(o[2]), j1 = my.get(o[5]), k0 = mz.get(o[3]), k1 = mz.get(o[6]);
      for (let k = k0; k < k1; k++) for (let j = j0; j < j1; j++) { const base = (k * ny + j) * nx; g.fill(o[0], base + i0, base + i1); }
    }
    const pos = [], cod = [];
    if (this.greedy) {
      const dimN = [nx, ny, nz], A = [xs, ys, zs], seen = new Uint8Array(nx * ny * nz);
      const at = (a, b, c) => (c * ny + b) * nx + a;
      const quads = [];
      const qq = (a, b, c, d, code) => { quads.push([a, b, c, d, code]); };
      for (let dir = 0; dir < 6; dir++) {
        const ax = dir >> 1, sg = (dir & 1) ? -1 : 1, u = (ax + 1) % 3, v = (ax + 2) % 3;
        const code = [0, 1, 2, 3, 4, 5][dir === 0 ? 0 : dir === 1 ? 1 : dir === 2 ? 2 : dir === 3 ? 3 : dir === 4 ? 4 : 5];
        const cell = (p, a, b) => { const c = [0, 0, 0]; c[ax] = p; c[u] = a; c[v] = b; return at(c[0], c[1], c[2]); };
        const present = (p, a, b) => {
          const id = cell(p, a, b); if (!g[id]) return false;
          const np = p + sg; if (np < 0 || np >= dimN[ax]) return true;
          return !g[cell(np, a, b)];
        };
        for (let p = 0; p < dimN[ax]; p++) {
          seen.fill(0, 0, 0); const vis = new Uint8Array(dimN[u] * dimN[v]);
          for (let b = 0; b < dimN[v]; b++) for (let a = 0; a < dimN[u]; a++) {
            if (vis[b * dimN[u] + a] || !present(p, a, b)) continue;
            let w = 1; while (a + w < dimN[u] && !vis[b * dimN[u] + a + w] && present(p, a + w, b)) w++;
            let h = 1, ok = true;
            while (b + h < dimN[v] && ok) { for (let k = 0; k < w; k++) if (vis[(b + h) * dimN[u] + a + k] || !present(p, a + k, b + h)) { ok = false; break; } if (ok) h++; }
            for (let hh = 0; hh < h; hh++) for (let k = 0; k < w; k++) vis[(b + hh) * dimN[u] + a + k] = 1;
            const R3 = [[0, 0], [0, 0], [0, 0]]; R3[ax] = [A[ax][p], A[ax][p + 1]]; R3[u] = [A[u][a], A[u][a + w]]; R3[v] = [A[v][b], A[v][b + h]];
            const [x0, x1] = R3[0], [y0, y1] = R3[1], [z0, z1] = R3[2];
            if (dir === 0) qq([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], 0);
            else if (dir === 1) qq([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], 1);
            else if (dir === 2) qq([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], 2);
            else if (dir === 3) qq([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 3);
            else if (dir === 4) qq([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 4);
            else qq([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], 5);
          }
        }
      }
      // raccord des arêtes : chaque rectangle reçoit les sommets des voisins posés sur ses côtés (maillage étanche)
      const lines = [new Map(), new Map(), new Map()], K = (a, b) => a + '|' + b;
      for (const qd of quads) for (let i = 0; i < 4; i++) {
        const p = qd[i];
        const reg = (ax, k, v) => { let s = lines[ax].get(k); if (!s) lines[ax].set(k, s = new Set()); s.add(v); };
        reg(0, K(p[1], p[2]), p[0]); reg(1, K(p[0], p[2]), p[1]); reg(2, K(p[0], p[1]), p[2]);
      }
      const sorted = [lines[0], lines[1], lines[2]].map(m => { const o = new Map(); for (const [k, s] of m) o.set(k, [...s].sort((a, b) => a - b)); return o; });
      const between = (p, r) => {
        const ax = p[0] !== r[0] ? 0 : p[1] !== r[1] ? 1 : 2, k = ax === 0 ? K(p[1], p[2]) : ax === 1 ? K(p[0], p[2]) : K(p[0], p[1]);
        const arr = sorted[ax].get(k), lo = Math.min(p[ax], r[ax]), hi = Math.max(p[ax], r[ax]), out = [];
        for (const v of arr) if (v > lo + 1e-9 && v < hi - 1e-9) { const pt = p.slice(); pt[ax] = v; out.push(pt); }
        if (p[ax] > r[ax]) out.reverse();
        return out;
      };
      const tri = (a, b, c) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); cod.push(0); };
      for (const [a, b, c, d, code] of quads) {
        const ring = [a].concat(between(a, b), [b], between(b, c), [c], between(c, d), [d], between(d, a)), n0 = cod.length;
        if (ring.length === 4) { tri(a, b, c); tri(a, c, d); }
        else { const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2]; for (let i = 0; i < ring.length; i++) tri(m, ring[i], ring[(i + 1) % ring.length]); }
        for (let i = n0; i < cod.length; i++) cod[i] = code;
      }
      return { pos: new Float32Array(pos), code: new Uint8Array(cod) };
    }
    const q = (a, b, c, d, code) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]); cod.push(code, code); };
    const sy = nx, sz = nx * ny;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const id = (k * ny + j) * nx + i;
      if (!g[id]) continue;
      const x0 = xs[i], x1 = xs[i + 1], y0 = ys[j], y1 = ys[j + 1], z0 = zs[k], z1 = zs[k + 1];
      if (i === nx - 1 || !g[id + 1]) q([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], 0);
      if (i === 0 || !g[id - 1]) q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], 1);
      if (j === ny - 1 || !g[id + sy]) q([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], 2);
      if (j === 0 || !g[id - sy]) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 3);
      if (k === nz - 1 || !g[id + sz]) q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 4);
      if (k === 0 || !g[id - sz]) q([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], 5);
    }
    return { pos: new Float32Array(pos), code: new Uint8Array(cod) };
  }
}

// ---------- construction des pièces ----------
function wallCut(M, wall, a0, a1, z0, z1, t0, t1, dF, dT) {
  const L = M.Lin, W = M.Win;
  switch (wall) {
    case 'bas': return [a0, t0 - dT, z0, a1, t1 - dF, z1];
    case 'haut': return [a0, W - t1 + dF, z0, a1, W - t0 + dT, z1];
    case 'gauche': return [t0 - dT, a0, z0, t1 - dF, a1, z1];
    default: return [L - t1 + dF, a0, z0, L - t0 + dT, a1, z1];
  }
}
// découpes d'une fenêtre entre deux profondeurs (mm depuis l'intérieur de la paroi)
function winCuts(M, wn, dF, dT) {
  const out = [];
  if (wn.round) {
    const r = wn.w / 2, zc = (wn.z0 + wn.z1) / 2, st = 0.4;
    for (let a = -r; a < r - 1e-6; a += st) {
      const am = a + st / 2, hh = Math.sqrt(Math.max(0, r * r - am * am));
      if (hh > 0.2) out.push(wallCut(M, wn.wall, wn.along + a, wn.along + Math.min(a + st, r), zc - hh, zc + hh, wn.t0, wn.t1, dF, dT));
    }
  } else out.push(wallCut(M, wn.wall, wn.along - wn.w / 2, wn.along + wn.w / 2, wn.z0, wn.z1, wn.t0, wn.t1, dF, dT));
  return out;
}
// perçage dans le couvercle ou le fond, entre deux altitudes
function holeBoxes(hq, z0, z1) {
  const out = [];
  if (hq.round) {
    const r = hq.w / 2, st = 0.4;
    for (let a = -r; a < r - 1e-6; a += st) { const am = a + st / 2, hh = Math.sqrt(Math.max(0, r * r - am * am)); if (hh > 0.2) out.push([hq.x + a, hq.y - hh, z0, hq.x + Math.min(a + st, r), hq.y + hh, z1]); }
  } else out.push([hq.x0, hq.y0, z0, hq.x1, hq.y1, z1]);
  return out;
}
// anneau : silhouette décalée de dOut sur zo, évidée de la silhouette décalée de dIn sur zi
function ringOps(s, M, dOut, zo, dIn, zi) {
  const S = M.shape, L = M.Lin, W = M.Win;
  if (S.curved) {
    for (const r of shapeRects(S, dOut)) s.add([r[0], r[1], zo[0], r[2], r[3], zo[1]]);
    if (dIn != null) for (const r of shapeRects(S, dIn)) s.sub([r[0], r[1], zi[0], r[2], r[3], zi[1]]);
    return;
  }
  const nb = (d, z) => { const n = S.notchO; return [n[0] + d, n[1] + d, z[0], n[2] - d, n[3] - d, z[1]]; };
  s.add([-dOut, -dOut, zo[0], L + dOut, W + dOut, zo[1]]);
  if (S.notch) s.sub(nb(dOut, zo));
  if (dIn != null) {
    s.sub([-dIn, -dIn, zi[0], L + dIn, W + dIn, zi[1]]);
    if (S.notch) {
      const n = nb(dIn, zi), zt = Math.min(zi[1], zo[1]);
      s.add([Math.max(n[0], -dIn), Math.max(n[1], -dIn), zi[0], Math.min(n[3], L + dIn), Math.min(n[4], W + dIn), zt]);
      s.sub(nb(dOut, zi));
    }
  }
}
function earSpots(M) {
  if (M._ears) return M._ears;
  const S = M.shape, w = M.P.wall, L = M.Lin, W = M.Win, out = [];
  for (const sx of [-1, 1]) {
    let best = null;
    for (const fy of [0.5, 0.35, 0.65, 0.2, 0.8]) {
      const yc = W * fy; if (yc < 12 || yc > W - 12) continue;
      let xo = null;
      if (sx < 0) { for (let x = -w - 6; x <= L; x += 0.25) if (S.dist(x, yc) >= -w - 1e-6) { xo = x; break; } }
      else { for (let x = L + w + 6; x >= 0; x -= 0.25) if (S.dist(x, yc) >= -w - 1e-6) { xo = x; break; } }
      if (xo === null) continue;
      const gap = sx < 0 ? xo + w : L + w - xo;
      if (!best || gap < best.gap - 0.01) best = { xo, yc, gap };
      if (gap < 0.3) break;
    }
    if (best) out.push({ sx, xo: best.xo, yc: best.yc });
  }
  return (M._ears = out);
}
const SEG = { a: [0, 1, 1, 1], d: [0, 0, 1, 0], g: [0, 0.5, 1, 0.5], f: [0, 0.5, 0, 1], b: [1, 0.5, 1, 1], e: [0, 0, 0, 0.5], c: [1, 0, 1, 0.5] };
const DIGITS = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function digitBoxes(M, wall, center, zBase, text, ofs) {
  const dw = 2.6, dh = 4.4, t = 0.7, gap = 1.2, w = M.P.wall, out = [], o = ofs || 0;
  const total = text.length * dw + (text.length - 1) * gap;
  [...text].forEach((ch, ci) => {
    const r0 = -total / 2 + ci * (dw + gap);
    for (const s of DIGITS[ch] || '') {
      const [sx0, sy0, sx1, sy1] = SEG[s];
      let a0 = r0 + sx0 * (dw - t), a1 = r0 + sx1 * (dw - t) + t, u0 = zBase + sy0 * (dh - t), u1 = zBase + sy1 * (dh - t) + t;
      if (sy0 === sy1) { u0 = zBase + sy0 * (dh - t); u1 = u0 + t; }
      if (sx0 === sx1) { a0 = r0 + sx0 * (dw - t); a1 = a0 + t; }
      if (wall === 'bas') out.push([center + a0, o - w - 0.1, u0, center + a1, o - w + 0.6, u1]);
      else if (wall === 'haut') out.push([center - a1, M.Win - o + w - 0.6, u0, center - a0, M.Win - o + w + 0.1, u1]);
      else if (wall === 'gauche') out.push([o - w - 0.1, center - a1, u0, o - w + 0.6, center - a0, u1]);
      else out.push([M.Lin - o + w - 0.6, center + a0, u0, M.Lin - o + w + 0.1, center + a1, u1]);
    }
  });
  return out;
}

function bossTop(M) { return R(M.H - 1.8); }

function buildBase(M) {
  const { P, Lin, Win, H } = M, w = P.wall, f = P.floor, s = new Solid(), subs = [], baseLugs = [];
  ringOps(s, M, w, [-f, H], 0, [0, H + 1]);
  if (P.ears) {
    for (const ea of earSpots(M)) {
      const x0 = ea.sx < 0 ? ea.xo - 12 : ea.xo - 1.5, x1 = ea.sx < 0 ? ea.xo + 1.5 : ea.xo + 12, hx = ea.sx < 0 ? ea.xo - 6 : ea.xo + 6;
      s.add([x0, ea.yc - 10, -f, x1, ea.yc + 10, -f + 3]);
      subs.push([hx - 2.25, ea.yc - 2.25, -f - 0.1, hx + 2.25, ea.yc + 2.25, -f + 3.1]);
    }
  }
  for (const hq of M.holes) if (hq.tact && hq.it.p.tactMount === 'floor') {
    const t = hq.tact, hw = 3.2, cw = hw + 1.2, zb = H + t.d, bot = zb - t.body, top = Math.min(zb + 0.6, H - 0.2), x = hq.x, y = hq.y;
    if (bot < 0.5) continue;
    s.add([x - cw, y - cw, -0.2, x + cw, y + cw, top]);
    subs.push([x - hw, y - hw, bot, x + hw, y + hw, top + 0.1]);
    const zc = Math.max(-f + 0.8, bot - 3); subs.push([x - hw + 0.8, y - hw + 0.8, zc, x + hw - 0.8, y + hw - 0.8, bot + 0.05]);
    if (top >= zb + 0.4) for (const sgn of [-1, 1]) {
      const ya = sgn > 0 ? y + hw - 0.1 : y - cw - 0.1, yb = sgn > 0 ? y + cw + 0.1 : y - hw + 0.1;
      for (const xs of [-2.6, 1.8]) subs.push([x + xs, ya, zb - 3.2, x + xs + 0.8, yb, top + 0.1]);
      baseLugs.push([x - 1.8, sgn > 0 ? y + hw - 0.45 : y - hw, zb, x + 1.8, sgn > 0 ? y + hw : y - hw + 0.45, zb + 0.4]);
    }
  }
  const bt = bossTop(M);
  for (const b of M.bosses) {
    s.add([b.x, b.y, -0.2, b.x + b.s, b.y + b.s, bt]);
    const cx = b.x + b.s / 2, cy = b.y + b.s / 2, ins = P.fix === 'insert', hd = ins ? P.insertD : P.pilot, d = Math.min(ins ? P.insertL + 1.5 : 12, bt - 1);
    subs.push([cx - hd / 2, cy - hd / 2, bt - d, cx + hd / 2, cy + hd / 2, bt + 0.1]);
  }
  for (const q of M.placed) {
    const it = q.it, p = it.p;
    if (it.type === 'relay' && P.compFix !== 'clips') {
      const zt = p.z0, ins = P.compFix === 'insert', hd = ins ? P.insertD : P.pilot, bs = Math.max(7, hd + 3.5), mx = p.mx || 3.5, my = p.my || 3.5;
      const dep = Math.min(ins ? P.insertL + 1 : 9, zt + f - 0.8);
      for (const [u, v] of [[mx, my], [p.w - mx, my], [mx, p.d - my], [p.w - mx, p.d - my]]) {
        const g = l2g(it, u, v), x = q.x0 + g[0], y = q.y0 + g[1];
        s.add([x - bs / 2, y - bs / 2, -0.2, x + bs / 2, y + bs / 2, zt]);
        subs.push([x - hd / 2, y - hd / 2, zt - dep, x + hd / 2, y + hd / 2, zt + 0.1]);
      }
    } else if (it.type === 'relay') {
      for (const bx of relayClips(it, q)) s.add(bx);
    } else if (it.type === 'block' && p.z0 > 0.1) {
      const pad = it.type === 'relay' ? 4.5 : 4, zt = p.z0;
      for (const [x, y] of [[q.x0, q.y0], [q.x1 - pad, q.y0], [q.x0, q.y1 - pad], [q.x1 - pad, q.y1 - pad]]) s.add([x, y, -0.2, x + pad, y + pad, zt]);
    }
    if (it.type === 'wemos') {
      const t = 1.2, leg = 5, tol = 0.3, gh = p.z0 + p.pcb + 2;
      for (const cx of [0, 1]) for (const cy of [0, 1]) {
        const px = cx ? q.x1 : q.x0, py = cy ? q.y1 : q.y0, sx = cx ? 1 : -1, sy = cy ? 1 : -1;
        s.add([px, py, -0.2, px - sx * 4, py - sy * 4, p.z0]);
        s.add([px + sx * (tol + t), py + sy * tol, -0.2, px - sx * leg, py + sy * (tol + t), gh]);
        s.add([px + sx * tol, py + sy * tol, -0.2, px + sx * (tol + t), py - sy * leg, gh]);
      }
    }
    if (it.type === 'block' && p.wago) for (const bx of wagoParts(it, q)) s.add(bx);
    if (it.type === 'socket' && p.mod) for (const bx of sockCradle(M, q)) s.add(bx);
    if (it.type === 'socket') for (const c of socketCols(M, q)) {
      s.add([c.x0, c.y0, -0.2, c.x1, c.y1, c.z1]);
      const ins = P.compFix === 'insert', hd = ins ? P.insertD : P.pilot + 0.4, dep = Math.min(ins ? P.insertL + 1 : 10, c.z1 - 1);
      subs.push([c.x - hd / 2, c.y - hd / 2, c.z1 - dep, c.x + hd / 2, c.y + hd / 2, c.z1 + 0.1]);
    }
    if (it.type === 'block') {
      const W = q.x1 - q.x0, Hh = q.y1 - q.y0, longX = W >= Hh, L = longX ? W : Hh;
      const pts = L > 30 ? [0.25, 0.75] : [0.5];
      for (const t of pts) for (const side of [-1, 1]) {
        const cx = longX ? q.x0 + W * t : (side < 0 ? q.x0 - 2.5 : q.x1 + 2.5);
        const cy = longX ? (side < 0 ? q.y0 - 2.5 : q.y1 + 2.5) : q.y0 + Hh * t;
        if (cx < 2 || cy < 2 || cx > Lin - 2 || cy > Win - 2) continue;
        const sw = longX ? 3.4 : 1.8, sh = longX ? 1.8 : 3.4;
        subs.push([cx - sw / 2, cy - sh / 2, -f - 0.1, cx + sw / 2, cy + sh / 2, 0.1]);
      }
    }
    if (it.type === 'rail') {
      const even = it.rot % 180 === 0, L = even ? q.x1 - q.x0 : q.y1 - q.y0, c = even ? (q.y0 + q.y1) / 2 : (q.x0 + q.x1) / 2, a0 = even ? q.x0 : q.y0;
      const bx = (al0, al1, cr0, cr1, z0, z1) => even ? [al0, cr0, z0, al1, cr1, z1] : [cr0, al0, z0, cr1, al1, z1];
      if (P.railMode === 'printed') {
        for (const sg of [-1, 1]) {
          const wi = sg < 0 ? [c - 13.5, c - 11.9] : [c + 11.9, c + 13.5], li = sg < 0 ? [c - 17.5, c - 11.9] : [c + 11.9, c + 17.5];
          s.add(bx(a0, a0 + L, wi[0], wi[1], -0.2, RAIL_H - 1.5));
          s.add(bx(a0, a0 + L, li[0], li[1], RAIL_H - 1.5, RAIL_H));
        }
      } else {
        const n = Math.max(2, Math.ceil((L - 20) / 100) + 1);
        for (let i = 0; i < n; i++) {
          const a = a0 + 10 + i * (L - 20) / (n - 1);
          subs.push(bx(a - 2.25, a + 2.25, c - 2.25, c + 2.25, -f - 0.1, 0.1));
        }
      }
    }
  }
  for (const dq of M.decos) if (dq.it.p.face === 'dessous') {
    const rel = dq.it.p.mode === 'relief', dp = Math.min(dq.it.p.depth, f - 0.8);
    for (const r of dq.rects) {
      const x0 = Lin - r[2], x1 = Lin - r[0];
      if (rel) s.add([x0, r[1], -f - dq.it.p.depth, x1, r[3], -f + 0.01]); else if (dp > 0.1) subs.push([x0, r[1], -f - 0.1, x1, r[3], -f + dp]);
    }
  }
  const deep = M.shape.curved ? 3.2 * w : w;
  for (const wn of M.wins) {
    if (wn.knock) {
      const sk = 0.6, rc = Math.max(0, Math.min(0.4, w - sk - 1.0)), zc = (wn.z0 + wn.z1) / 2;
      for (const b of winCuts(M, wn, -0.15, w - rc - sk)) subs.push(b);
      if (rc > 0.05) for (const b of winCuts(M, wn, w - rc, deep + 0.15)) subs.push(b);
      subs.push(wallCut(M, wn.wall, wn.along - 0.6, wn.along + 0.6, zc - 0.6, zc + 0.6, wn.t0, wn.t1, w - rc - sk - 0.1, w - rc + 0.1));
      continue;
    }
    for (const b of winCuts(M, wn, -0.15, deep + 0.15)) subs.push(b);
    if (P.digits && wn.digit != null && !wn.round) {
      let zb = wn.z1 + 2;
      if (zb + 4.4 > H - 0.3) zb = wn.z0 - 2 - 4.4;
      if (zb >= 0.5) for (const b of digitBoxes(M, wn.wall, wn.along, zb, String(wn.digit), wn.t0)) subs.push(b);
    }
  }
  for (const wd of M.wallDecos) {
    if (M.shape.curved) continue;
    const rel = wd.it.p.mode === 'relief', dep = wd.it.p.depth, dp = Math.min(dep, w - 0.8);
    for (const r of wd.rects) {
      if (rel) s.add(wallCut(M, wd.side, r[0], r[2], r[1], r[3], wd.t, wd.t, w - 0.01, w + dep));
      else if (dp > 0.1) subs.push(wallCut(M, wd.side, r[0], r[2], r[1], r[3], wd.t, wd.t, w - dp, w + 0.1));
    }
  }
  for (const hq of M.holes) if (hq.face === 'dessous') {
    const sk = 0.6;
    if (hq.knock) {
      for (const b of holeBoxes(hq, -f + sk, 0.1)) subs.push(b);
      subs.push([hq.x - 0.6, hq.y - 0.6, -f - 0.1, hq.x + 0.6, hq.y + 0.6, -f + sk + 0.1]);
    } else for (const b of holeBoxes(hq, -f - 0.1, 0.1)) subs.push(b);
  }
  for (const b of subs) s.sub(b);
  for (const b of baseLugs) s.add(b);
  return s;
}

function buildLid(M) {
  const { P, Lin, Win, H } = M, w = P.wall, lt = P.lid, s = new Solid(), subs = [], lugs = [], bt = bossTop(M);
  ringOps(s, M, -0.3, [H - 1.5, H + 0.01], -1.5, [H - 1.5, H + 0.01]);
  ringOps(s, M, w, [H, H + lt], null);
  for (const b of M.bosses) {
    const cx = b.x + b.s / 2, cy = b.y + b.s / 2;
    const hs = (b.s - 0.5) / 2; s.add([cx - hs, cy - hs, bt, cx + hs, cy + hs, H + 0.01]);
    if (P.lidHoles === 'open') {
      subs.push([cx - 1.7, cy - 1.7, bt - 0.1, cx + 1.7, cy + 1.7, H + lt + 0.1]);
      subs.push([cx - 3.2, cy - 3.2, H + lt - 1.6, cx + 3.2, cy + 3.2, H + lt + 0.1]);
    } else {
      subs.push([cx - 1.7, cy - 1.7, bt - 0.1, cx + 1.7, cy + 1.7, H + lt - 0.6]);
      subs.push([cx - 0.6, cy - 0.6, H + lt - 0.7, cx + 0.6, cy + 0.6, H + lt + 0.1]);
    }
  }
  for (const dq of M.decos) if (dq.it.p.face === 'couvercle') {
    const rel = dq.it.p.mode === 'relief', dp = Math.min(dq.it.p.depth, lt - 0.8);
    for (const r of dq.rects) {
      if (rel) s.add([r[0], r[1], H + lt - 0.01, r[2], r[3], H + lt + dq.it.p.depth]); else if (dp > 0.1) subs.push([r[0], r[1], H + lt - dp, r[2], r[3], H + lt + 0.1]);
    }
  }
  for (const wn of M.lidWins) subs.push([wn[0], wn[1], H - 2.5, wn[2], wn[3], H + lt + 0.1]);
  // aucun élément n'est tenu par le couvercle : seulement des dégagements
  for (const hq of M.holes) if (hq.tact && hq.tact.d > 0.05) subs.push([hq.x - 3.4, hq.y - 3.4, H - 2.5, hq.x + 3.4, hq.y + 3.4, H + hq.tact.d]);
  for (const hq of M.holes) if (hq.face === 'couvercle') {
    const sk = 0.6, top = H + lt;
    if (hq.knock) {
      for (const b of holeBoxes(hq, H - 2.5, top - sk)) subs.push(b);
      subs.push([hq.x - 0.6, hq.y - 0.6, top - sk - 0.1, hq.x + 0.6, hq.y + 0.6, top + 0.1]);
    } else for (const b of holeBoxes(hq, H - 2.5, top + 0.1)) subs.push(b);
  }
  for (const b of subs) s.sub(b);
  for (const b of lugs) s.add(b);
  return s;
}

// aperçu des composants : modèles simplifiés d'après les photos (boîtes colorées)
function previewBoxes(M) {
  const out = [], H = M.H;
  for (const q of M.placed) {
    const it = q.it, p = it.p, col = TYPES[it.type].color;
    const cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2;
    const lb = (u0, v0, u1, v1, z0, z1, color) => { const a = l2g(it, u0, v0), c = l2g(it, u1, v1); out.push({ b: [q.x0 + Math.min(a[0], c[0]), q.y0 + Math.min(a[1], c[1]), z0, q.x0 + Math.max(a[0], c[0]), q.y0 + Math.max(a[1], c[1]), z1], color }); };
    if (it.type === 'relay') {
      const n = Math.max(1, Math.round(p.n)), pitch = p.w / n, zt = p.z0 + p.pcb, one = n === 1;
      out.push({ b: [q.x0, q.y0, p.z0, q.x1, q.y1, zt], color: one ? '#1a1c22' : '#1f3f8f' });
      for (let i = 0; i < n; i++) {
        const u0 = i * pitch, tw = Math.min(15.24, pitch - 0.6), tu = u0 + (pitch - tw) / 2, th = one ? 10.8 : 10, tz = zt + th, mid = u0 + pitch / 2;
        lb(tu, 0.4, tu + tw, 10, zt, tz, '#1f6fd0');
        for (let k = 0; k < 3; k++) {
          const c = tu + tw * (k + 0.5) / 3;
          lb(c - 2, 3, c + 2, 7, tz, tz + 0.5, '#b9c2cc'); lb(c - 2, 4.8, c + 2, 5.2, tz + 0.5, tz + 0.6, '#4a525c'); lb(c - 1.6, 0.1, c + 1.6, 0.5, zt + 2, zt + 6, '#10151b');
        }
        const rw = Math.min(15.5, pitch - 1.2), ru = u0 + (pitch - rw) / 2, rv1 = Math.min(p.d - 1.2, 11 + 19);
        lb(ru, 11, ru + rw, rv1, zt, zt + p.h, '#2d6cb5');
        lb(ru + 1.5, 13, ru + rw - 1.5, 15.5, zt + p.h, zt + p.h + 0.1, '#e9eef5');
        if (!one) {
          lb(mid - 2.3, p.d - 15, mid + 2.3, p.d - 8.5, zt, zt + 3.5, '#121316');
          lb(mid - 3.5, p.d - 6.5, mid - 0.5, p.d - 4.9, zt, zt + 0.9, '#6fd16f'); lb(mid + 0.5, p.d - 6.5, mid + 3.5, p.d - 4.9, zt, zt + 0.9, '#e05a5a');
        }
      }
      if (one) {
        lb(3.7, p.d - 4, 11.8, p.d - 1, zt, zt + 2.5, '#111');
        for (let k = 0; k < 3; k++) { const u = 5.2 + k * 2.54; lb(u - 0.32, p.d - 3, u + 0.32, p.d + 5, zt + 1.5, zt + 2.14, '#c9a227'); }
      } else {
        lb(1, p.d - 7, 3.6, p.d - 1, zt, zt + 2.5, '#111'); lb(1, p.d - 5.5, 3.6, p.d - 2.5, zt + 2.5, zt + 5, '#222');
        lb(p.w - 27.5, p.d - 4.5, p.w - 2, p.d - 2, zt, zt + 2.5, '#111');
        for (let k = 0; k < 10; k++) { const u = p.w - 26.5 + k * 2.54; lb(u - 0.32, p.d - 3.57, u + 0.32, p.d - 2.93, zt + 2.5, zt + 9, '#c9a227'); }
        for (const [u, v] of [[3.5, 3.5], [p.w - 3.5, 3.5], [3.5, p.d - 3.5], [p.w - 3.5, p.d - 3.5]]) lb(u - 2, v - 2, u + 2, v + 2, zt, zt + 1.6, '#c0c6cc');
      }
    } else if (it.type === 'wemos') {
      const zt = p.z0 + p.pcb;
      out.push({ b: [q.x0, q.y0, p.z0, q.x1, q.y1, zt], color: '#1d4fa0' });
      lb(11, 4, 29.5, p.d - 4, p.z0 - 3.3, p.z0, '#9aa4ae');
      lb(-1, p.d / 2 - 3.75, 4.8, p.d / 2 + 3.75, zt, zt + 2.7, '#d3d8de');
      lb(13.5, 6, 18, p.d - 6, zt, zt + 1.6, '#16181c');
      lb(2, p.d - 7.5, 5.4, p.d - 4.5, zt, zt + 1.8, '#d3d8de');
      for (let k = 0; k < 8; k++) { lb(0.3, 1.2 + k * 2.54, 1.6, 1.9 + k * 2.54, zt, zt + 0.5, '#c9a227'); lb(p.w - 1.6, 1.2 + k * 2.54, p.w - 0.3, 1.9 + k * 2.54, zt, zt + 0.5, '#c9a227'); }
    } else if (it.type === 'din') {
      const sh = RAIL_H + p.depth - p.nose, even = it.rot % 180 === 0, top = sh + p.nose;
      out.push({ b: [q.x0, q.y0, RAIL_H, q.x1, q.y1, sh], color: col });
      out.push({ b: even ? [q.x0 + 0.5, cy - 22.7, sh, q.x1 - 0.5, cy + 22.7, top] : [cx - 22.7, q.y0 + 0.5, sh, cx + 22.7, q.y1 - 0.5, top], color: '#f08a7e' });
      for (let m = 0; m < Math.ceil(p.n); m++) {
        const c = (even ? q.x0 : q.y0) + (m + 0.5) * DIN_MOD;
        if (p.n < 1) { /* demi-module : manette centrée */ }
        out.push({ b: even ? [c - 3.2, cy - 8, top, c + 3.2, cy + 8, top + 3.5] : [cx - 8, c - 3.2, top, cx + 8, c + 3.2, top + 3.5], color: '#1d1f24' });
      }
    } else if (it.type === 'socket') {
      for (const c of socketCols(M, q)) out.push({ b: [c.x0, c.y0, 0, c.x1, c.y1, c.z1], color: '#9aa3ad' });
      if (p.mod) {
        const zr = H + M.P.lid - p.depth, n = Math.max(1, Math.round(p.n || 1)), { ld } = dims(it);
        for (const bx of sockCradle(M, q)) out.push({ b: [bx[0], bx[1], Math.max(0, bx[2]), bx[3], bx[4], bx[5]], color: '#9aa3ad' });
        for (let k = 0; k < n; k++) { const u0 = k * p.w + 0.3, u1 = (k + 1) * p.w - 0.3; lb(u0, 0, u1, ld, zr, zr + p.depth * 0.45, '#3d4650'); lb(u0, 0, u1, ld, zr + p.depth * 0.45, H + M.P.lid, '#f2f2ee'); lb(u0 + p.w * 0.12, ld * 0.12, u1 - p.w * 0.12, ld * 0.88, H + M.P.lid, H + M.P.lid + 0.05, '#dcdcd6'); }
      } else out.push({ b: [q.x0, q.y0, H - p.depth, q.x1, q.y1, H], color: col });
    } else if (it.type === 'rail') {
      out.push({ b: [q.x0, q.y0, 0, q.x1, q.y1, RAIL_H], color: col });
    } else if (it.type === 'block' && p.wago) {
      const { lw, ld } = dims(it), n = p.wago, z0 = p.z0 || 0, pitch = (lw - 4.6) / n, t = 1.4, tol = 0.3, hw = Math.min(6.5, p.h * 0.55), low = p.wagoFix === 'adhesif' ? 1.6 : hw;
      out.push({ b: lbox(it, q, 0, 0, lw, ld, z0, z0 + p.h - 0.9), color: '#cfe3ee' });
      for (let k = 0; k < n; k++) out.push({ b: lbox(it, q, 2.3 + k * pitch + 0.5, 4.2, 2.3 + (k + 1) * pitch - 0.5, ld - 0.4, z0 + p.h - 0.9, z0 + p.h), color: '#f08a1c' });
      out.push({ b: lbox(it, q, 0, 0, lw, 4.2, z0 + p.h - 0.9, z0 + p.h), color: '#cfe3ee' });
      for (const w of wagoParts(it, q)) out.push({ b: [w[0], w[1], Math.max(0, w[2]), w[3], w[4], w[5]], color: '#9aa3ad' });
    } else if (it.type === 'block' && /wago/i.test(it.name)) {
      out.push({ b: [q.x0, q.y0, p.z0, q.x1, q.y1, p.z0 + p.h], color: '#d7e0ea' });
      const n = 5, W = q.x1 - q.x0 >= q.y1 - q.y0, L = W ? q.x1 - q.x0 : q.y1 - q.y0;
      for (let k = 0; k < n; k++) { const c = (k + 0.5) * L / n, a = (W ? q.x0 : q.y0) + c; out.push({ b: W ? [a - 3.5, q.y0 + 2, p.z0 + p.h, a + 3.5, q.y1 - 2, p.z0 + p.h + 1.2] : [q.x0 + 2, a - 3.5, p.z0 + p.h, q.x1 - 2, a + 3.5, p.z0 + p.h + 1.2], color: '#f2a1a1' }); }
    } else if (it.type === 'block' && /hlk|alim/i.test(it.name)) {
      out.push({ b: [q.x0, q.y0, p.z0, q.x1, q.y1, p.z0 + p.h], color: '#e6e1d3' });
      out.push({ b: [q.x0 + 4, q.y0 + 3, p.z0 + p.h, q.x1 - 4, q.y1 - 3, p.z0 + p.h + 0.1], color: '#2c3e50' });
    } else {
      out.push({ b: [q.x0, q.y0, p.z0, q.x1, q.y1, p.z0 + p.h], color: col });
    }
  }
  for (const wn of M.wins) if (wn.port && wn.depth > 0) {
    const a0 = wn.along - wn.w / 2, a1 = wn.along + wn.w / 2, d = wn.depth, L = M.Lin, W = M.Win;
    const t = wn.t0 || 0;
    const bb = wn.wall === 'bas' ? [a0, t, wn.z0, a1, t + d, wn.z1] : wn.wall === 'haut' ? [a0, W - t - d, wn.z0, a1, W - t, wn.z1] : wn.wall === 'gauche' ? [t, a0, wn.z0, t + d, a1, wn.z1] : [L - t - d, a0, wn.z0, L - t, a1, wn.z1];
    out.push({ b: bb, color: '#ee8f1f' });
  }
  const cyl = (x, y, r, z0, z1, color) => { const st = 0.5; for (let a = -r; a < r - 1e-6; a += st) { const am = a + st / 2, hh = Math.sqrt(Math.max(0, r * r - am * am)); if (hh > 0.2) out.push({ b: [x + a, y - hh, z0, x + Math.min(a + st, r), y + hh, z1], color }); } };
  for (const hq of M.holes) if (hq.tact) {
    const t = hq.tact, zb = H + t.d, lt = M.P.lid;
    out.push({ b: [hq.x - 3, hq.y - 3, zb - t.body, hq.x + 3, hq.y + 3, zb], color: '#222' });
    out.push({ b: [hq.x - 1.75, hq.y - 1.75, zb, hq.x + 1.75, hq.y + 1.75, zb + t.L], color: '#333' });
    if (t.capt) { const r = t.cap / 2; cyl(hq.x, hq.y, r + 2.5, H - 1.2, H, '#ee8f1f'); cyl(hq.x, hq.y, r, H, H + lt + (hq.it.p.dep ?? 1.5), '#ffb347'); }
    else if (t.cap > 0) cyl(hq.x, hq.y, t.cap / 2, H + lt + 0.6, H + lt + t.prot + 1.4, '#ffb347');
  }
  for (const hq of M.holes) if (hq.it.p.btn && hq.face === 'couvercle') { const r = hq.it.p.cap / 2; cyl(hq.x, hq.y, r + 2.5, H - 1.2, H, '#ee8f1f'); cyl(hq.x, hq.y, r, H, H + M.P.lid + (hq.it.p.stroke || 1.5), '#ffb347'); }
  return out;
}
function boxMesh(b) {
  const s = new Solid(); s.add(b); return s.mesh();
}

// ---------- optimiseur de placement ----------
function makeOptimizer(cfg, tries) {
  const fixed = cfg.items.filter(i => FLOATING.includes(i.type));
  const body = cfg.items.filter(i => !FLOATING.includes(i.type));
  const base = computeModel(cfg);
  const cost = M => { if (!M) return Infinity; const asp = Math.max(M.Lin, M.Win) / Math.min(M.Lin, M.Win); return M.warns.length * 1e5 + M.shape.area * (M.shape.curved ? 1 : 1 + Math.max(0, asp - 2) * 0.25) + M.H * 5; };
  const used = new Set(), groups = [];
  const ug = {}; for (const i of cfg.items) if (i.g) (ug[i.g] = ug[i.g] || []).push(i);
  const wallLike = it => it.type === 'port' || isWallDeco(it);
  for (const all of Object.values(ug)) {
    let mem = all.filter(i => !FLOATING.includes(i.type));
    for (const r of mem.filter(i => i.type === 'rail')) { const d = dims(r); for (const o of body) if (o.type === 'din' && !mem.includes(o) && Math.abs(o.cx - r.cx) <= d.W / 2 + 1 && Math.abs(o.cy - r.cy) <= d.H / 2 + 1) mem.push(o); }
    mem = mem.filter(m => !used.has(m.id)); if (!mem.length) continue;
    const pv = mem.find(i => i.type === 'rail') || mem[0];
    mem.forEach(m => used.add(m.id));
    groups.push({ pivot: pv, members: [pv].concat(mem.filter(m => m !== pv)), p0: { cx: pv.cx, cy: pv.cy, rot: pv.rot }, floats: all.filter(i => FLOATING.includes(i.type) && !wallLike(i)).map(i => ({ id: i.id, cx: i.cx, cy: i.cy, rot: i.rot })) });
  }
  for (const r of body.filter(i => i.type === 'rail' && !used.has(i.id))) {
    const d = dims(r);
    const mem = body.filter(o => o.type === 'din' && !used.has(o.id) && Math.abs(o.cx - r.cx) <= d.W / 2 + 1 && Math.abs(o.cy - r.cy) <= d.H / 2 + 1);
    used.add(r.id); mem.forEach(m => used.add(m.id));
    groups.push({ pivot: r, members: [r].concat(mem) });
  }
  for (const it of body) if (!used.has(it.id)) groups.push({ pivot: it, members: [it] });
  const rot90 = (x, y, k) => { for (let i = 0; i < k; i++) { const t = x; x = -y; y = t; } return [x, y]; };
  const shape = groups.map(g => [0, 1, 2, 3].map(k => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const ms = g.members.map(m => {
      const [dx, dy] = rot90(m.cx - g.pivot.cx, m.cy - g.pivot.cy, k), rot = (m.rot + 90 * k) % 360;
      const dd = dims(Object.assign({}, m, { rot })), h = m.type === 'wemos' ? 1.6 : 0;
      x0 = Math.min(x0, dx - dd.W / 2 - h); x1 = Math.max(x1, dx + dd.W / 2 + h); y0 = Math.min(y0, dy - dd.H / 2 - h); y1 = Math.max(y1, dy + dd.H / 2 + h);
      return { m, dx, dy, rot };
    });
    return { x0, y0, x1, y1, ms };
  }));
  let seed = 12345;
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const GAP = 2;
  const ox = base ? base.bx0 : 0, oy = base ? base.by0 : 0;
  function attempt(order, rots) {
    const rects = []; let cw = 0, ch = 0; const pos = [];
    for (const gi of order) {
      const sh = shape[gi][rots[gi]], w = sh.x1 - sh.x0, h = sh.y1 - sh.y0;
      const cand = [[0, 0]];
      for (const r of rects) { cand.push([r.x1 + GAP, r.y0], [r.x0, r.y1 + GAP], [r.x1 + GAP, 0], [0, r.y1 + GAP]); }
      let best = null;
      for (const [x, y] of cand) {
        if (rects.some(r => x < r.x1 + GAP && x + w + GAP > r.x0 && y < r.y1 + GAP && y + h + GAP > r.y0)) continue;
        const area = Math.max(cw, x + w) * Math.max(ch, y + h), key = area + (y + x) * 0.001;
        if (!best || key < best.key) best = { x, y, key };
      }
      rects.push({ x0: best.x, y0: best.y, x1: best.x + w, y1: best.y + h });
      cw = Math.max(cw, best.x + w); ch = Math.max(ch, best.y + h);
      pos.push([gi, best.x - sh.x0, best.y - sh.y0]);
    }
    const items = [];
    for (const [gi, px, py] of pos) for (const o of shape[gi][rots[gi]].ms) items.push({ it: o.m, cx: R(px + o.dx + ox), cy: R(py + o.dy + oy), rot: o.rot });
    return items;
  }
  const evalItems = (items, fast) => computeModel({ v: 1, p: cfg.p, items: items.map(o => Object.assign({}, o.it, { cx: o.cx, cy: o.cy, rot: o.rot })).concat(fixed) }, { fast });
  const areaOrder = groups.map((g, i) => i).sort((a, b) => { const sa = shape[a][0], sb = shape[b][0]; return (sb.x1 - sb.x0) * (sb.y1 - sb.y0) - (sa.x1 - sa.x0) * (sa.y1 - sa.y0); });
  const baseCost = cost(base);
  const o = { i: 0, tries, baseCost, bestCost: baseCost, best: null, baseM: base }, pool = [], POOL = 10;
  o.step = function (n) {
    for (let k = 0; k < n && o.i < tries; k++, o.i++) {
      let order = areaOrder.slice(), rots = groups.map(() => 0);
      if (o.i > 0) {
        if (o.i % 3) for (let a = order.length - 1; a > 0; a--) { const b = Math.floor(rnd() * (a + 1)); [order[a], order[b]] = [order[b], order[a]]; }
        rots = groups.map(() => Math.floor(rnd() * 4));
      }
      const items = attempt(order, rots), M = evalItems(items, true), c = cost(M);
      if (pool.length < POOL || c < pool[pool.length - 1].c) { pool.push({ c, items }); pool.sort((a, b) => a.c - b.c); if (pool.length > POOL) pool.pop(); }
    }
    if (o.i >= tries && !o.refined) {
      o.refined = true;
      for (const p of pool) { const M = evalItems(p.items, false), c = cost(M); if (c < o.bestCost - 0.01) { o.bestCost = c; o.best = p.items; o.bestM = M; } }
    }
    return o.i >= tries;
  };
  o.apply = function () {
    if (!o.best) return false;
    for (const r of o.best) { const t = cfg.items.find(i => i.id === r.it.id); t.cx = r.cx; t.cy = r.cy; t.rot = r.rot; }
    for (const g of groups) if (g.floats && g.floats.length) {
      const np = cfg.items.find(i => i.id === g.pivot.id), k = ((Math.round((np.rot - g.p0.rot) / 90) % 4) + 4) % 4;
      for (const f of g.floats) { const t = cfg.items.find(i => i.id === f.id); const [dx, dy] = rot90(f.cx - g.p0.cx, f.cy - g.p0.cy, k); t.cx = R(np.cx + dx); t.cy = R(np.cy + dy); t.rot = (f.rot + 90 * k) % 360; }
    }
    return true;
  };
  return o;
}

// ---------- export ----------
function toSTL(mesh, xf) {
  const n = mesh.code.length, buf = new ArrayBuffer(84 + 50 * n), dv = new DataView(buf);
  const hdr = 'Configurateur de coffret'; for (let i = 0; i < hdr.length; i++) dv.setUint8(i, hdr.charCodeAt(i));
  dv.setUint32(80, n, true);
  let o = 84;
  for (let t = 0; t < n; t++) {
    const v = [];
    for (let k = 0; k < 3; k++) { const i = t * 9 + k * 3; v.push(xf(mesh.pos[i], mesh.pos[i + 1], mesh.pos[i + 2])); }
    const ux = v[1][0] - v[0][0], uy = v[1][1] - v[0][1], uz = v[1][2] - v[0][2], wx = v[2][0] - v[0][0], wy = v[2][1] - v[0][1], wz = v[2][2] - v[0][2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1;
    dv.setFloat32(o, nx / l, true); dv.setFloat32(o + 4, ny / l, true); dv.setFloat32(o + 8, nz / l, true); o += 12;
    for (let k = 0; k < 3; k++) { dv.setFloat32(o, v[k][0], true); dv.setFloat32(o + 4, v[k][1], true); dv.setFloat32(o + 8, v[k][2], true); o += 12; }
    dv.setUint16(o, 0, true); o += 2;
  }
  return buf;
}
function reliefMax(M, face) { let m = 0; for (const d of M.decos || []) if (d.it.p.face === face && d.it.p.mode === 'relief') m = Math.max(m, d.it.p.depth); return m; }
function stlBase(M, mesh) { const f = M.P.floor + reliefMax(M, 'dessous'); return toSTL(mesh, (x, y, z) => [x, y, z + f]); }
function buttonCaps(M) {
  const out = [];
  for (const hq of M.holes) if (hq.it.p.btn && hq.face === 'couvercle') out.push({ name: hq.it.name, cap: hq.it.p.cap, stroke: hq.it.p.stroke || 1.5 });
  for (const hq of M.holes) if (hq.tact && hq.tact.cap > 0) out.push({ name: hq.it.name, cap: hq.tact.cap, tact: !hq.tact.capt, capt: hq.tact.capt, stroke: hq.it.p.dep ?? 1.5, sd: hq.tact.capt ? 2 : hq.tact.prot - 0.6 });
  return out;
}
// capuchons de boutons poussoirs : solide de révolution (collerette sous le couvercle, tige dans le trou), imprimés collerette sur le plateau
function stlButtons(M) {
  const caps = buttonCaps(M); if (!caps.length) return null;
  const pos = [], code = [], tf = 1.2, N = 48; let x0 = 0;
  for (const c of caps) {
    const Rs = c.cap / 2, Rf = c.tact ? Rs : Rs + 2.5, zt = tf + M.P.lid + (c.stroke || 0), ch = Math.min(0.8, c.stroke || 0.8);
    const rs = 1.8, tc = c.tact ? c.sd + 1.6 : 0, cc = 0.8;
    const prof = c.capt ? [[0, c.sd], [1.95, c.sd], [1.95, 0], [Rf, 0], [Rf, tf], [Rs, tf], [Rs, zt - ch], [Rs - ch, zt], [0, zt]] : c.tact ? [[0, c.sd], [rs, c.sd], [rs, 0], [Rf, 0], [Rf, tc - cc], [Rf - cc, tc], [0, tc]] : [[0, 0], [Rf, 0], [Rf, tf], [Rs, tf], [Rs, zt - ch], [Rs - ch, zt], [0, zt]], cx = x0 + Rf;
    const tris = [];
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, z0] = prof[i], [r1, z1] = prof[i + 1];
      for (let k = 0; k < N; k++) {
        const a = k / N * 2 * Math.PI, b = (k + 1) / N * 2 * Math.PI;
        const A0 = [cx + r0 * Math.cos(a), r0 * Math.sin(a), z0], A1 = [cx + r0 * Math.cos(b), r0 * Math.sin(b), z0], B0 = [cx + r1 * Math.cos(a), r1 * Math.sin(a), z1], B1 = [cx + r1 * Math.cos(b), r1 * Math.sin(b), z1];
        if (r0 > 0) tris.push([A0, B0, A1]);
        if (r1 > 0) tris.push([A1, B0, B1]);
      }
    }
    let vol = 0; for (const t of tris) vol += (t[0][0] * (t[1][1] * t[2][2] - t[1][2] * t[2][1]) - t[0][1] * (t[1][0] * t[2][2] - t[1][2] * t[2][0]) + t[0][2] * (t[1][0] * t[2][1] - t[1][1] * t[2][0])) / 6;
    for (const t of tris) { const v = vol < 0 ? [t[0], t[2], t[1]] : t; for (const q of v) pos.push(q[0], q[1], q[2]); code.push(0); }
    x0 += 2 * Rf + 4;
  }
  return toSTL({ pos: new Float32Array(pos), code: new Uint8Array(code) }, (x, y, z) => [x, y, z]);
}
function stlComponents(M) {
  const parts = previewBoxes(M).map(x => boxMesh(x.b)); let n = 0; for (const m of parts) n += m.code.length;
  const pos = new Float32Array(n * 9), code = new Uint8Array(n); let o = 0, c = 0;
  for (const m of parts) { pos.set(m.pos, o); o += m.pos.length; code.set(m.code, c); c += m.code.length; }
  return toSTL({ pos, code }, (x, y, z) => [x, y, z + M.P.floor + reliefMax(M, 'dessous')]);
}
function stlLid(M, mesh) { const top = M.H + M.P.lid + reliefMax(M, 'couvercle'), W = M.Win + M.P.wall; return toSTL(mesh, (x, y, z) => [x, W - y, top - z]); }

const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function makeZip(files) {
  const enc = new TextEncoder(), chunks = [], central = []; let off = 0;
  for (const f of files) {
    const nb = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, 0, true); lh.setUint16(12, 0x5A21, true); lh.setUint32(14, crc, true); lh.setUint32(18, sz, true); lh.setUint32(22, sz, true);
    lh.setUint16(26, nb.length, true); lh.setUint16(28, 0, true);
    chunks.push(new Uint8Array(lh.buffer), nb, f.data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
    ch.setUint16(12, 0, true); ch.setUint16(14, 0x5A21, true); ch.setUint32(16, crc, true); ch.setUint32(20, sz, true); ch.setUint32(24, sz, true);
    ch.setUint16(28, nb.length, true); ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), nb);
    off += 30 + nb.length + sz;
  }
  let cs = 0; for (const c of central) cs += c.length;
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
  const all = chunks.concat(central, [new Uint8Array(end.buffer)]);
  let total = 0; for (const a of all) total += a.length;
  const out = new Uint8Array(total); let p = 0; for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}
// ==ENGINE-END==
if (typeof module !== 'undefined') module.exports = { bedFit, stlButtons, buttonCaps, stlComponents, makeOptimizer, bossSize, reliefMax, ESS, ESS_PARAM, FLOATING, R, TYPES, CATALOG, FIELDS, PARAM_FIELDS, defaultCfg, makeItem, computeModel, buildBase, buildLid, previewBoxes, boxMesh, stlBase, stlLid, makeZip, dims, l2g, rotN, DIN_MOD, RAIL_H, RAIL_W, Solid, crc32 };
