// ==PROJECT-START==
// Matériel, schéma de câblage et prompt à partir de la configuration.
const PRJ_PINS = [['D1', 5], ['D2', 4], ['D5', 14], ['D6', 12], ['D7', 13], ['D0', 16], ['D3', 0], ['D4', 2]];
const PRJ_COL = { L: '#8a5a2b', N: '#2b6fd1', PE: '#2f9a3f', V5: '#d12b2b', G: '#222222', S: '#e08a00' };
const DEFAULT_NEED = 'Piloter chaque sortie depuis une page web (marche/arrêt), nommer les sorties, ajouter des effets de clignotement, grouper des sorties et tout piloter depuis Home Assistant (MQTT).';
const prjEsc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const prjF = v => (Math.round(v * 10) / 10).toString().replace('.', ',');

function prjParts(cfg) {
  const it = cfg.items, by = t => it.filter(i => i.type === t);
  return {
    relays: by('relay'), wemos: by('wemos')[0] || null, blocks: by('block'), rails: by('rail'), dins: by('din'), sockets: by('socket'), ports: by('port'),
    mains: it.find(i => i.type === 'port' && /secteur|c14|230/i.test(i.name)) || null,
    dc: it.find(i => i.type === 'port' && /jack|dc/i.test(i.name) && !/secteur|c14/i.test(i.name)) || null,
    psu: it.find(i => (i.type === 'block' || i.type === 'din') && /alim|hlk|pm01|psu/i.test(i.name)) || null,
    wago: it.find(i => i.type === 'block' && /wago|bornier/i.test(i.name)) || null
  };
}
function prjChannels(P) {
  const ch = [];
  for (const b of P.relays) for (let i = 1; i <= Math.max(1, Math.round(b.p.n)); i++) ch.push({ board: b, i, k: ch.length + 1 });
  return ch;
}

function buildBOM(cfg, M) {
  const rows = new Map(), p = cfg.p, P = prjParts(cfg);
  const add = (label, qty, note) => { const k = label + '|' + (note || ''); const r = rows.get(k); if (r) r.qty += qty; else rows.set(k, { label, qty, note: note || '' }); };
  add('Boîtier imprimé en 3D (base + couvercle)', 1, `PETG ou ASA, ${prjF(M.Lin + 2 * p.wall)} × ${prjF(M.Win + 2 * p.wall)} × ${prjF(M.H + p.floor + p.lid)} mm`);
  if (p.fix === 'insert') { add('Inserts à chaud M3 en laiton', M.bosses.length, `trou ${prjF(p.insertD)} mm, longueur ${prjF(p.insertL)} mm`); add('Vis M3 × 10 (fermeture du couvercle)', M.bosses.length, ''); }
  else add('Vis autotaraudeuses M3 × 10 (fermeture du couvercle)', M.bosses.length, `avant-trou ${prjF(p.pilot)} mm`);
  if (p.lidHoles !== 'open') add('Foret Ø 3,4 mm', 1, 'pour percer les 4 trous du couvercle (point de centrage prévu)');
  if (p.ears) add('Vis + chevilles de fixation murale', 2, 'passage Ø 4,5 mm dans les oreilles');
  for (const it of cfg.items) {
    const q = it.p;
    if (it.type === 'relay' && p.compFix === 'insert') add('Inserts à chaud M3 (fixation de la carte relais)', 4, `trou ${prjF(p.insertD)} mm`);
    if (it.type === 'relay' && p.compFix === 'pilot') add('Vis autotaraudeuses M3 × 6 (fixation de la carte relais)', 4, `avant-trou ${prjF(p.pilot)} mm`);
    if (it.type === 'relay') add(q.n === 1 ? 'Module relais 1 voie 5 V (type CW-019)' : `Carte relais ${q.n} voies 5 V`, 1, `${prjF(q.w)} × ${prjF(q.d)} mm, 10 A / 250 V par voie`);
    else if (it.type === 'wemos') add('Wemos D1 mini (ESP8266)', 1, 'câble USB micro pour la programmation');
    else if (it.type === 'block' && q.wago) add('Connecteur WAGO 221 – ' + q.wago + ' pôles', 1, 'dans un berceau imprimé (flèche = côté entrée des fils)' + (q.wagoFix === 'adhesif' ? ', collé / ruban adhésif' : ', maintenu par 4 clips à ergots (pousser le connecteur de haut en bas)'));
    else if (it.type === 'block') add(it.name, 1, `${prjF(q.w)} × ${prjF(q.d)} × ${prjF(q.h)} mm`);
    else if (it.type === 'rail') {
      const L = q.mods * DIN_MOD + 10;
      if (p.railMode === 'screw') { add(`Rail DIN TS35, longueur ${prjF(L)} mm`, 1, 'à couper à longueur'); add('Vis de fixation du rail Ø 4', Math.max(2, Math.ceil((L - 20) / 100) + 1), 'dans les trous carrés du fond'); }
      else add('Rail DIN imprimé dans le fond', 1, 'rien à acheter');
    } else if (it.type === 'din') add(it.name, 1, `${q.n} module(s) de 17,5 mm`);
    else if (it.type === 'socket' && q.mod) add('Prise de courant 2P+T modulable', Math.max(1, Math.round(q.n || 1)), 'assemblées entre elles, clipsées dans le berceau imprimé (face avant à fleur du couvercle)');
    else if (it.type === 'socket') { add(it.name, 1, `mécanisme + support à vis, découpe couvercle ${prjF(q.w)} × ${prjF(q.d)} mm`); add('Vis de fixation du support de prise', 2, `sur les colonnes du fond, entraxe ${prjF(q.entr || 60)} mm`); }
    else if (it.type === 'port' && q.entr > 0) { add(it.name, 1, `découpe ${prjF(q.w)} × ${prjF(q.h)} mm dans la paroi`); add('Vis + écrous M3 × 10 (fixation de l’embase)', 2, `entraxe ${prjF(q.entr)} mm`); }
    else if (it.type === 'port') add(it.name, 1, q.shape === 'round' ? `trou Ø ${prjF(q.w)} mm` : `découpe ${prjF(q.w)} × ${prjF(q.h)} mm`);
    else if (it.type === 'hole' && q.tactH) { add('Micro-switch tactile 6×6×' + q.tactH + ' mm', 1, '' + 'sur plot imprimé au fond du boîtier' + ', entrée du Wemos (D3, D0, D4, D8 ou A0)'); if (q.cap > 0) add('Capuchon imprimé Ø ' + prjF(q.cap) + ' mm (' + 'emboîté sur le poussoir avant de fermer le couvercle' + ')', 1, 'PETG, boutons.stl'); }
    else if (it.type === 'hole' && q.btn) { add('Capuchon de bouton poussoir imprimé Ø ' + prjF(q.cap) + ' mm', 1, 'PETG, collerette sur le plateau'); add('Micro-switch tactile (à souder sous le capuchon)', 1, 'à fixer sur une platine, entrée du Wemos (D3, D0, D4, D8 ou A0)'); }
    else if (it.type === 'hole') add(it.name, 1, (q.shape === 'round' ? `Ø ${prjF(q.w)} mm` : `${prjF(q.w)} × ${prjF(q.h)} mm`) + (q.open === 'knock' ? ', membrane à percer' : ', déjà percé'));
  }
  if (P.relays.length || P.mains || P.psu) add('Fil souple 0,75 mm² (partie 230 V) + embouts', 1, 'section à adapter à la charge, couleurs normalisées');
  if (P.wemos && P.relays.length) add('Fils Dupont femelle-femelle (signaux)', prjChannels(P).length + 2, 'IN1…INn + 5 V + GND');
  return [...rows.values()];
}
function bomCSV(bom) {
  const q = s => '"' + String(s).replace(/"/g, '""') + '"';
  return '﻿' + ['Désignation;Quantité;Remarque'].concat(bom.map(r => [q(r.label), r.qty, q(r.note)].join(';'))).join('\r\n');
}

function buildSVG(cfg, M) {
  const P = prjParts(cfg), chs = prjChannels(P), parts = [], T = {}, row = 18, head = 34;
  let maxY = 40;
  const box = (id, x, y, w, title, sub, left, right, fill) => {
    const n = Math.max(1, ...left.map(t => t.r + 1), ...right.map(t => t.r + 1)), h = head + n * row + 6;
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill || '#f4f7fb'}" stroke="#34495e" stroke-width="1.4"/>`);
    parts.push(`<text x="${x + 8}" y="${y + 16}" font-size="12.5" font-weight="700" fill="#14212e">${prjEsc(title)}</text>`);
    if (sub) parts.push(`<text x="${x + 8}" y="${y + 29}" font-size="10" fill="#5a6b7b">${prjEsc(sub)}</text>`);
    for (const t of left) { const ty = y + head + t.r * row + 9; T[id + '.' + t.id] = { x, y: ty, dir: -1 }; parts.push(`<circle cx="${x}" cy="${ty}" r="3" fill="#34495e"/><text x="${x + 8}" y="${ty + 3.5}" font-size="10.5" fill="#14212e">${prjEsc(t.l || t.id)}</text>`); }
    for (const t of right) { const ty = y + head + t.r * row + 9; T[id + '.' + t.id] = { x: x + w, y: ty, dir: 1 }; parts.push(`<circle cx="${x + w}" cy="${ty}" r="3" fill="#34495e"/><text x="${x + w - 8}" y="${ty + 3.5}" font-size="10.5" text-anchor="end" fill="#14212e">${prjEsc(t.l || t.id)}</text>`); }
    maxY = Math.max(maxY, y + h); return { x, y, w, h };
  };
  const wire = (a, b, color) => { const p = T[a], q = T[b], mx = (p.x + q.x) / 2; parts.push(`<polyline points="${p.x},${p.y} ${mx},${p.y} ${mx},${q.y} ${q.x},${q.y}" fill="none" stroke="${color}" stroke-width="2"/>`); };
  const tag = (term, label, color) => {
    const p = T[term], x2 = p.x + p.dir * 24;
    parts.push(`<line x1="${p.x}" y1="${p.y}" x2="${x2}" y2="${p.y}" stroke="${color}" stroke-width="2"/><text x="${x2 + p.dir * 3}" y="${p.y + 3.5}" font-size="10.5" font-weight="700" fill="${color}" text-anchor="${p.dir > 0 ? 'start' : 'end'}">${prjEsc(label)}</text>`);
  };
  parts.push(`<text x="0" y="16" font-size="15" font-weight="700" fill="#14212e">Schéma de câblage de principe</text>`);
  const y0 = 44;
  const hasLogic = chs.length > 0 || P.wemos;
  let y1 = y0;
  // colonne 1 : alimentation
  if (P.mains || P.psu || P.relays.length) {
    const b = box('SRC', 20, y1, 190, P.mains ? P.mains.name : 'Secteur 230 V (câble)', 'arrivée de l’alimentation', [], [{ id: 'L', r: 0 }, { id: 'N', r: 1 }, { id: 'PE', r: 2 }]);
    tag('SRC.L', 'L', PRJ_COL.L); tag('SRC.N', 'N', PRJ_COL.N); tag('SRC.PE', 'PE', PRJ_COL.PE); y1 = b.y + b.h + 14;
  }
  if (P.wago) {
    const b = box('WAGO', 20, y1, 190, P.wago.name, 'répartition L / N / PE', [{ id: 'L', r: 0 }, { id: 'N', r: 1 }, { id: 'PE', r: 2 }], [], '#fbf4e6');
    tag('WAGO.L', 'L', PRJ_COL.L); tag('WAGO.N', 'N', PRJ_COL.N); tag('WAGO.PE', 'PE', PRJ_COL.PE); y1 = b.y + b.h + 14;
  }
  if (P.psu && P.psu.type === 'block') {
    const b = box('PSU', 20, y1, 190, P.psu.name, 'alimentation 230 V → 5 V', [{ id: 'L', r: 0 }, { id: 'N', r: 1 }], [{ id: '5', l: '+5 V', r: 0 }, { id: 'G', l: 'GND', r: 1 }], '#fdeeee');
    tag('PSU.L', 'L', PRJ_COL.L); tag('PSU.N', 'N', PRJ_COL.N); tag('PSU.5', '+5V', PRJ_COL.V5); tag('PSU.G', 'GND', PRJ_COL.G); y1 = b.y + b.h + 14;
  } else if (P.dc) {
    const b = box('DC', 20, y1, 190, P.dc.name, 'alimentation continue', [], [{ id: '5', l: '+5 V', r: 0 }, { id: 'G', l: 'GND', r: 1 }], '#fdeeee');
    tag('DC.5', '+5V', PRJ_COL.V5); tag('DC.G', 'GND', PRJ_COL.G); y1 = b.y + b.h + 14;
  } else if (hasLogic) {
    const b = box('EXT', 20, y1, 190, 'Alimentation 5 V à prévoir', 'bloc secteur, USB ou alim externe', [], [{ id: '5', l: '+5 V', r: 0 }, { id: 'G', l: 'GND', r: 1 }], '#fdeeee');
    tag('EXT.5', '+5V', PRJ_COL.V5); tag('EXT.G', 'GND', PRJ_COL.G); y1 = b.y + b.h + 14;
  }
  // colonne 2 : Wemos ; colonne 3 : cartes relais ; colonne 4 : sorties
  const pinFor = k => PRJ_PINS[k - 1] || null;
  if (P.wemos) {
    const pins = chs.map(c => { const pn = pinFor(c.k); return { id: 'p' + c.k, l: pn ? `${pn[0]} (GPIO${pn[1]})` : 'IO manquant', r: 1 + c.k }; });
    box('MCU', 330, y0, 170, P.wemos.name, 'ESP8266', [{ id: '5', l: '5V', r: 0 }, { id: 'G', l: 'G', r: 1 }], pins, '#e9f6f3');
    tag('MCU.5', '+5V', PRJ_COL.V5); tag('MCU.G', 'GND', PRJ_COL.G);
  }
  let by = y0, k0 = 0;
  for (const b of P.relays) {
    const n = Math.max(1, Math.round(b.p.n)), left = [{ id: 'V', l: 'VCC', r: 0 }, { id: 'G', l: 'GND', r: 1 }], right = [];
    for (let i = 1; i <= n; i++) { left.push({ id: 'i' + i, l: 'IN' + i, r: 1 + i }); right.push({ id: 'c' + i, l: 'COM' + i, r: 2 * (i - 1) }, { id: 'n' + i, l: 'NO' + i, r: 2 * (i - 1) + 1 }); }
    const bx = box('R' + b.id, 590, by, 200, b.name, `${n} voie(s), 10 A / 250 V`, left, right, '#eaf1fb');
    tag('R' + b.id + '.V', '+5V', PRJ_COL.V5); tag('R' + b.id + '.G', 'GND', PRJ_COL.G);
    for (let i = 1; i <= n; i++) {
      const k = k0 + i;
      if (P.wemos && pinFor(k)) wire('MCU.p' + k, 'R' + b.id + '.i' + i, PRJ_COL.S);
      tag('R' + b.id + '.c' + i, 'L', PRJ_COL.L);
      const t = T['R' + b.id + '.n' + i];
      parts.push(`<line x1="${t.x}" y1="${t.y}" x2="860" y2="${t.y}" stroke="${PRJ_COL.L}" stroke-width="2"/>`);
      parts.push(`<rect x="860" y="${t.y - 10}" width="120" height="20" rx="4" fill="#fff8ec" stroke="#34495e"/><text x="868" y="${t.y + 4}" font-size="11" fill="#14212e">Sortie ${k}</text>`);
      parts.push(`<line x1="980" y1="${t.y}" x2="1004" y2="${t.y}" stroke="${PRJ_COL.N}" stroke-width="2"/><text x="1007" y="${t.y + 3.5}" font-size="10.5" font-weight="700" fill="${PRJ_COL.N}">N</text>`);
    }
    k0 += n; by = bx.y + bx.h + 16;
  }
  maxY = Math.max(maxY, by, y1);
  // tableau modulaire
  const ds = P.dins.slice().sort((a, b) => (a.rot % 180 === 0 ? a.cx - b.cx : a.cy - b.cy));
  let yy = maxY + 36;
  if (ds.length || P.sockets.length) {
    parts.push(`<text x="0" y="${yy}" font-size="13" font-weight="700" fill="#14212e">Tableau modulaire (ordre du rail)</text>`);
    yy += 12; let x = 20, lastX = null, lastY = null, rowTop = yy;
    const arr = { x: x, y: yy, w: 74, h: 54 };
    parts.push(`<rect x="${arr.x}" y="${arr.y}" width="${arr.w}" height="${arr.h}" rx="6" fill="#fbf4e6" stroke="#34495e" stroke-width="1.4"/><text x="${arr.x + 8}" y="${arr.y + 22}" font-size="11" font-weight="700" fill="#14212e">Arrivée</text><text x="${arr.x + 8}" y="${arr.y + 38}" font-size="10" fill="#5a6b7b">L N PE</text>`);
    lastX = arr.x + arr.w; lastY = arr.y + arr.h / 2; x = arr.x + arr.w + 26;
    for (const d of ds) {
      const w = Math.max(74, d.p.n * 34 + 40);
      if (x + w > 960) { x = 20; yy += 84; rowTop = yy; lastX = null; }
      parts.push(`<rect x="${x}" y="${yy}" width="${w}" height="54" rx="6" fill="#fdeeee" stroke="#34495e" stroke-width="1.4"/><text x="${x + 8}" y="${yy + 22}" font-size="11" font-weight="700" fill="#14212e">${prjEsc(d.name.length > Math.floor(w / 6.2) ? d.name.slice(0, Math.floor(w / 6.2) - 1) + '…' : d.name)}</text><text x="${x + 8}" y="${yy + 38}" font-size="10" fill="#5a6b7b">${d.p.n} mod.</text>`);
      if (lastX !== null) { parts.push(`<line x1="${lastX}" y1="${lastY - 4}" x2="${x}" y2="${yy + 23}" stroke="${PRJ_COL.L}" stroke-width="2"/><line x1="${lastX}" y1="${lastY + 4}" x2="${x}" y2="${yy + 31}" stroke="${PRJ_COL.N}" stroke-width="2"/>`); }
      lastX = x + w; lastY = yy + 27; x += w + 26;
    }
    yy += 54;
    if (P.sockets.length) {
      yy += 30; let sx = 20;
      parts.push(`<text x="0" y="${yy - 8}" font-size="11" fill="#5a6b7b">Prises 45×45 alimentées depuis un départ protégé (disjoncteur adapté) :</text>`);
      for (const s of P.sockets) {
        parts.push(`<rect x="${sx}" y="${yy}" width="120" height="44" rx="6" fill="#f1ecfb" stroke="#34495e" stroke-width="1.4"/><text x="${sx + 8}" y="${yy + 18}" font-size="11" font-weight="700" fill="#14212e">${prjEsc(s.name.slice(0, 18))}</text><text x="${sx + 8}" y="${yy + 33}" font-size="10" fill="#5a6b7b">L N PE</text>`);
        parts.push(`<line x1="${sx}" y1="${yy + 14}" x2="${sx - 12}" y2="${yy + 14}" stroke="${PRJ_COL.L}" stroke-width="2"/><line x1="${sx}" y1="${yy + 22}" x2="${sx - 12}" y2="${yy + 22}" stroke="${PRJ_COL.N}" stroke-width="2"/><line x1="${sx}" y1="${yy + 30}" x2="${sx - 12}" y2="${yy + 30}" stroke="${PRJ_COL.PE}" stroke-width="2"/>`);
        sx += 150;
      }
      yy += 44;
    }
    maxY = yy;
  }
  if (!ds.length && !P.sockets.length && !hasLogic && !P.mains && !P.relays.length) {
    parts.push(`<text x="0" y="60" font-size="12" fill="#5a6b7b">Ajoute une carte relais, un Wemos ou des appareils modulaires pour obtenir un schéma.</text>`); maxY = 80;
  }
  // légende
  let ly = maxY + 30; const leg = [['L', 'Phase (marron / noir)'], ['N', 'Neutre (bleu)'], ['PE', 'Terre (vert-jaune)'], ['V5', '+5 V'], ['G', 'GND'], ['S', 'Signal GPIO']];
  leg.forEach(([k, l], i) => { const lx = 20 + i * 165; parts.push(`<line x1="${lx}" y1="${ly}" x2="${lx + 22}" y2="${ly}" stroke="${PRJ_COL[k]}" stroke-width="3"/><text x="${lx + 28}" y="${ly + 4}" font-size="10.5" fill="#14212e">${prjEsc(l)}</text>`); });
  parts.push(`<text x="0" y="${ly + 28}" font-size="10.5" fill="#8a2b2b">Schéma de principe généré automatiquement. Les repères L, N, PE, +5V et GND portant le même nom sont reliés entre eux.</text>`);
  parts.push(`<text x="0" y="${ly + 42}" font-size="10.5" fill="#8a2b2b">À vérifier avant toute mise sous tension : protection amont (disjoncteur, différentiel 30 mA), sections de fils et bornes adaptées à la charge.</text>`);
  const W = 1060, H = ly + 56;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="IBM Plex Sans, Segoe UI, Arial, sans-serif"><rect width="${W}" height="${H}" fill="#ffffff"/><g transform="translate(40,4)">${parts.join('')}</g></svg>`;
}

function buildPrompt(cfg, M, need) {
  const P = prjParts(cfg), chs = prjChannels(P), bom = buildBOM(cfg, M), L = [];
  L.push('Tu es un développeur embarqué expérimenté. Écris le code complet du projet décrit ci-dessous, prêt à compiler et à téléverser.', '');
  L.push('# Ce que je veux', need && need.trim() ? need.trim() : DEFAULT_NEED, '');
  L.push('# Matériel utilisé');
  for (const r of bom) L.push(`- ${r.qty} × ${r.label}${r.note ? ' (' + r.note + ')' : ''}`);
  L.push('');
  L.push('# Câblage');
  if (P.mains || P.psu) L.push(`- Alimentation : secteur 230 V${P.psu ? ' → ' + P.psu.name + ' → 5 V' : ''} ; le 5 V alimente ${P.wemos ? 'le Wemos' : 'la logique'}${P.relays.length ? ' et la partie commande des relais' : ''}.`);
  else if (P.dc) L.push(`- Alimentation : 5 V continu par « ${P.dc.name} ».`);
  else L.push('- Alimentation 5 V : non précisée (à prévoir par USB ou bloc externe).');
  if (P.relays.length) L.push('- Contacts relais : COM relié à la phase, chaque charge sur NO (partie 230 V câblée à la main, hors programme).');
  if (P.wemos && chs.length) {
    L.push('', '| Sortie | Carte | Broche Wemos | GPIO |', '|---|---|---|---|');
    for (const c of chs) { const pn = PRJ_PINS[c.k - 1]; L.push(`| ${c.k} | ${c.board.name} voie ${c.i} | ${pn ? pn[0] : 'à définir (GPIO insuffisants)'} | ${pn ? pn[1] : '-'} |`); }
    L.push('');
    if (chs.length > PRJ_PINS.length) L.push(`- Il manque ${chs.length - PRJ_PINS.length} broche(s) : propose un PCF8574 (I2C) pour les sorties en plus.`);
  } else if (!P.wemos) L.push('- Aucun microcontrôleur n’est placé dans ce coffret : demande-moi quelle carte utiliser avant d’écrire le code.');
  L.push('');
  L.push('# Contraintes');
  if (P.wemos) {
    L.push('- Cible : Wemos D1 mini (ESP8266), Arduino core ou PlatformIO.');
    L.push('- Les modules relais sont souvent actifs à l’état bas : prévois un réglage de polarité et garde tous les relais ouverts au démarrage.');
    L.push('- D3 (GPIO0), D4 (GPIO2) servent au démarrage et D0 (GPIO16) n’a ni PWM ni interruption : tiens-en compte.');
  }
  L.push('- Commentaires en français, bibliothèques nécessaires listées, instructions de compilation et de test.');
  L.push('- Dis-moi clairement ce que tu as supposé et ce que je dois vérifier avant de brancher le 230 V.');
  L.push('', '# Livrable', 'Le code complet (un seul fichier si possible), puis la marche à suivre pour le téléverser et le tester pas à pas.');
  return L.join('\n');
}
// ==PROJECT-END==
if (typeof module !== 'undefined') module.exports = { buildBOM, bomCSV, buildSVG, buildPrompt, prjParts, prjChannels, DEFAULT_NEED };
