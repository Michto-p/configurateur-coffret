// ==UI-START==
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const KEY = 'coffret-cfg-v1';

  // ---------- état ----------
  // ---------- projets (plusieurs, enregistrés dans le navigateur) ----------
  const PKEY = 'coffret-projets-v1', CKEY = 'coffret-courant';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let projects = [];
  try { projects = JSON.parse(localStorage.getItem(PKEY)) || []; } catch (e) { projects = []; }
  if (!projects.length) { try { const old = JSON.parse(localStorage.getItem(KEY)); if (old && Array.isArray(old.items)) projects.push({ id: uid(), name: 'Mon coffret', updated: Date.now(), cfg: old }); } catch (e) { /* rien */ } }
  let curId = null; try { curId = localStorage.getItem(CKEY); } catch (e) { curId = null; }
  if (!projects.some(p => p.id === curId)) curId = projects.length ? projects[0].id : null;
  const curProj = () => projects.find(p => p.id === curId);
  function saveProjects() { try { localStorage.setItem(PKEY, JSON.stringify(projects)); if (curId) localStorage.setItem(CKEY, curId); } catch (e) { /* stockage indisponible */ } }
  let cfg = (() => { const p = curProj(); try { return p ? cfgFromJSON(p.cfg, true) : defaultCfg(); } catch (e) { return defaultCfg(); } })();
  let model = null, sel = null, drag = null, pan = null, msel = new Set(), clip = [], pasteN = 0, marq = null, selMode = false;
  const isSel = id => sel === id || msel.has(id);
  let view = { s: 3, ox: 20, oy: 300, fit: true };
  let meshes = null, meshTimer = null, glw = null, cam = { yaw: -0.9, pitch: 0.62, dist: 300, fit: true };
  let mode3d = 'explode', showComps = true;

  function cfgFromJSON(c, keepIds) {
    if (!c || !Array.isArray(c.items)) throw new Error('Fichier de configuration invalide.');
    const items = c.items.filter(i => TYPES[i.type]).map(i => {
      const it = makeItem(i.type, String(i.name || '').slice(0, 60), i.p, +i.cx || 0, +i.cy || 0, ((+i.rot || 0) % 360 + 360) % 360);
      if (keepIds && i.id) it.id = i.id; if (i.g) it.g = String(i.g).slice(0, 24); return it;
    });
    return { v: 1, p: Object.assign(defaultParams(), c.p), items, need: typeof c.need === 'string' ? c.need : undefined };
  }
  function loadCfg() { try { const c = JSON.parse(localStorage.getItem(KEY)); return c ? cfgFromJSON(c, true) : null; } catch (e) { return null; } }
  const sanitizeImport = c => cfgFromJSON(c, false);
  let building = false;
  function persist() { const p = curProj(); if (!p || building) return; p.cfg = JSON.parse(JSON.stringify(cfg)); p.updated = Date.now(); saveProjects(); }

  // ---------- utilitaires ----------
  let toastT;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }
  const fmt = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
  const itemById = id => cfg.items.find(i => i.id === id);
  const isWallItem = it => it.type === 'port' || isWallDeco(it);
  let faceView = 'tout';
  const faceOf = it => it.type === 'port' ? 'mur' : it.p.face;
  const faceShown = f => faceView === 'tout' || faceView === f;
  function defaultWallPos(it) { const side = it.p.side || 'haut'; return model ? Math.round((side === 'haut' || side === 'bas' ? model.bx0 + model.Lin / 2 : model.by0 + model.Win / 2)) : 0; }

  // ---------- navigation mobile ----------
  const mq = window.matchMedia('(max-width: 800px)');
  function setTab(t) {
    document.body.dataset.tab = t;
    document.querySelectorAll('#tabs button').forEach(b => { if (b.dataset.tab === t) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    window.scrollTo(0, 0);
    requestAnimationFrame(() => { drawPlan(); draw3d(); });
  }
  function setSub(s) {
    document.body.dataset.sub = s;
    document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.sub === s ? 'true' : 'false'));
    if (s === 'box') { const d = $('#boxset'); if (d) d.open = true; }
  }
  function renderQuick() {
    const q = $('#quick'), it = itemById(sel); if (!q) return;
    const n = selItems().length; q.hidden = !n; if (!n) return;
    $('#qName').textContent = n > 1 ? n + ' éléments' : (it.name || TYPES[it.type].label); $('#qRot').hidden = n === 1 ? isWallItem(it) : false;
  }
  document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
  document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => setSub(b.dataset.sub)));
  $('#status').addEventListener('click', () => { if (mq.matches) setTab('proj'); });
  $('#status').addEventListener('keydown', e => { if (e.key === 'Enter' && mq.matches) setTab('proj'); });
  $('#qRot').addEventListener('click', () => rotateSel());
  $('#qDup').addEventListener('click', () => dupSel());
  $('#qDel').addEventListener('click', () => deleteSel());
  $('#qSet').addEventListener('click', () => { if (step !== 4) setStep(2); setTab('items'); });

  // ---------- assistant en 4 étapes ----------
  let step = 1;
  const SUB_OF = { 1: 'add', 2: 'sel', 3: 'box', 4: 'perso' };
  function setStep(n) {
    step = Math.max(1, Math.min(4, n));
    document.body.dataset.step = step;
    document.querySelectorAll('#steps button').forEach(b => { const k = +b.dataset.step; b.classList.toggle('done', k < step); if (k === step) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    setSub(SUB_OF[step]);
    if (step !== 4 && faceView !== 'tout') setFaceView('tout', true);
    $('#stPrev').disabled = step === 1; $('#stNext').textContent = step === 4 ? 'Terminer ✓' : 'Suivant →';
    const H = { 1: ['Étape 1 sur 4 · Composants', 'Touche ce qui va dans ton coffret pour l’ajouter. Tu pourras en rajouter plus tard.'], 2: ['Étape 2 sur 4 · Placement', 'Glisse les éléments sur le plan. Clic droit ou appui long : copier, grouper, aligner…'], 3: ['Étape 3 sur 4 · Boîtier', 'Taille, forme, épaisseurs et fermeture. Les préréglages font le gros du travail.'], 4: ['Étape 4 sur 4 · Finitions', 'Perçages, boutons, textes et symboles sur le couvercle, le dessous et les parois.'] }[step];
    const sh = $('#stepHint'); if (sh) { sh.textContent = ''; sh.append(el('b', null, H[0]), document.createTextNode(H[1])); }
    if (mq.matches) setTab(step === 2 ? 'plan' : 'items');
    renderSuggest(); drawPlan();
    const sd = document.querySelector('.side'); if (sd) sd.scrollTop = 0;
  }
  $('#stPrev').addEventListener('click', () => setStep(step - 1));
  $('#stNext').addEventListener('click', () => { if (step === 4) openFinish(); else setStep(step + 1); });
  document.querySelectorAll('#steps button').forEach(b => b.addEventListener('click', () => setStep(+b.dataset.step)));

  const catEntry = label => { for (const g of CATALOG) for (const en of g.entries) if (en.label === label) return en; return null; };
  const hasItem = f => cfg.items.some(f);
  function addPreset(list) {
    for (const [label, over] of list) { const en = catEntry(label); if (en) addFromCatalog(over ? { ...en, p: { ...en.p, ...over } } : en); }
  }
  function suggBox(host, title, rows, empty) {
    host.textContent = '';
    const box = el('div', 'sugg'); box.append(el('h3', null, title));
    if (!rows.length) box.append(el('p', 'why', empty));
    for (const r of rows) {
      if (r.text) { box.append(el('p', 'why', r.text)); continue; }
      const row = el('div', 'row'); const b = el('button', 'chip' + (r.rec ? ' rec' : ''), r.label); b.type = 'button';
      b.style.setProperty('--c', r.color || '#ee8f1f'); b.addEventListener('click', r.apply); row.append(b);
      box.append(row); if (r.why) box.append(el('p', 'why', r.why));
    }
    host.append(box);
  }
  const PRESETS = [
    { id: 'std', label: 'Standard', p: { shape: 'rect', screws: 'corners', wall: 2.4, floor: 2.4, lid: 2.4, fix: 'screw', margin: 0.5 }, why: 'Rectangle, une vis par coin, parois de 2,4 mm : le bon compromis.' },
    { id: 'compact', label: 'Compact', p: { shape: 'rect', screws: 'compact', wall: 2, floor: 2, lid: 2, margin: 0.3 }, why: 'Le plus petit possible : 4 vis réparties, parois de 2 mm.' },
    { id: 'robuste', label: 'Robuste (230 V)', p: { shape: 'rect', screws: 'corners', wall: 3.2, floor: 3, lid: 3, fix: 'insert', compFix: 'insert', margin: 0.6 }, why: 'Parois épaisses et inserts laiton : plus rigide, supporte les ouvertures répétées. Conseillé dès qu’il y a du secteur.' },
    { id: 'lu', label: 'Adapté aux éléments (L / U)', p: { shape: 'auto' }, why: 'Découpe un coin ou un creux vide quand les éléments laissent de la place.' },
    { id: 'rond', label: 'Rond / ovale', p: { shape: 'circle' }, why: 'Forme décorative, optimisée à l’étape 2.' },
    { id: 'coeur', label: 'Cœur', p: { shape: 'heart' }, why: 'Forme décorative : lance « Optimiser la place » à l’étape 2 pour le serrer.' },
    { id: 'etoile', label: 'Étoile', p: { shape: 'star' }, why: 'Forme décorative : lance « Optimiser la place » à l’étape 2 pour le serrer.' }
  ];
  function applyPreset(pr) {
    Object.assign(cfg.p, pr.p); buildParams(); update();
    toast('Préréglage « ' + pr.label + ' » appliqué. ' + pr.why);
  }
  function sizeCard() {
    const P = cfg.p, c = el('div', 'sugg'), poly = ['heart', 'star', 'circle'].includes(P.shape), fixed = P.fixL > 0 || P.fixW > 0;
    c.append(el('h3', null, 'Taille du boîtier'));
    if (poly) { c.append(el('p', 'why', 'Pour cette forme, la taille est calculée autour des éléments (pas réglable à la main).')); return c; }
    const row = el('div', 'row');
    const mk = (label, on, fn) => { const b = el('button', 'chip' + (on ? ' rec' : ''), label); b.type = 'button'; b.addEventListener('click', fn); row.append(b); return b; };
    mk('Automatique', !fixed, () => { P.fixL = 0; P.fixW = 0; delete P.boxX; delete P.boxY; buildParams(); update(); });
    mk('Taille fixe', fixed, () => { if (!model || fixed) return; P.fixL = Math.round(model.Lin); P.fixW = Math.round(model.Win); P.boxX = model.bx0; P.boxY = model.by0; buildParams(); update(); });
    c.append(row);
    if (!fixed || !model) { c.append(el('p', 'why', model ? `Taille actuelle : ${model.Lin} × ${model.Win} mm (calculée autour des éléments). Choisis « Taille fixe » pour la régler.` : '')); return c; }
    const setDim = (k, v) => {
      v = Math.max(20, Math.min(600, Math.round(v))); P[k] = v;
      if (k === 'fixL' && typeof P.boxX !== 'number') P.boxX = model.bx0;
      if (k === 'fixW' && typeof P.boxY !== 'number') P.boxY = model.by0;
      buildParams(); update();
    };
    for (const [k, lab] of [['fixL', 'Largeur'], ['fixW', 'Profondeur']]) {
      const r = el('div', 'row'); r.style.alignItems = 'center'; r.style.flexWrap = 'nowrap';
      const l = el('span', 'why', lab); l.style.minWidth = '70px'; l.style.margin = '0';
      const inp = el('input'); inp.type = 'number'; inp.min = 20; inp.max = 600; inp.step = 1; inp.value = P[k] || Math.round(k === 'fixL' ? model.Lin : model.Win); inp.style.width = '70px'; inp.style.minWidth = '0';
      inp.addEventListener('change', () => setDim(k, +inp.value));
      const mm = el('button', 'chip', '−5'), pp = el('button', 'chip', '+5'); mm.type = pp.type = 'button';
      mm.addEventListener('click', () => setDim(k, (+inp.value || 0) - 5)); pp.addEventListener('click', () => setDim(k, (+inp.value || 0) + 5));
      r.append(l, mm, inp, pp); c.append(r);
    }
    const nd = model.need;
    if (nd) c.append(el('p', 'why', `Minimum pour les éléments : ${nd.L} × ${nd.W} mm. Actuel : ${model.Lin} × ${model.Win} mm (intérieur).`));
    const r2 = el('div', 'row'), cen = el('button', 'chip', 'Centrer les éléments dans la boîte'); cen.type = 'button';
    cen.addEventListener('click', () => { if (!model.need) return; const n = model.need; if (P.fixL > 0) P.boxX = Math.round(((n.minX + n.maxX) - model.Lin) / 2 * 2) / 2; if (P.fixW > 0) P.boxY = Math.round(((n.minY + n.maxY) - model.Win) / 2 * 2) / 2; update(); });
    r2.append(cen); c.append(r2);
    return c;
  }
  function renderSuggest() {
    if (!cfg || !$('#sugg1')) return;
    const its = cfg.items, n = t => its.filter(i => i.type === t).length;
    const relays = its.filter(i => i.type === 'relay').reduce((s, i) => s + (i.p.n || 1), 0);
    const wemos = n('wemos'), nameHas = re => its.some(i => re.test(i.name || ''));
    const mains = its.some(i => ['relay', 'din', 'socket'].includes(i.type)) || nameHas(/secteur|alim/i);
    const btn = its.filter(i => /bouton|poussoir/i.test(i.name || '')).length;
    const chip = (label, why, color) => { const en = catEntry(label); return en ? { label: '+ ' + label, why, color: TYPES[en.type].color, apply: () => addFromCatalog(en) } : null; };
    // 1 : composants
    const r1 = [];
    if (wemos) {
      const free = 5 - relays;
      r1.push({ text: `Wemos : 5 sorties sûres (D1, D2, D5, D6, D7). Tu en utilises ${relays}` + (free >= 0 ? ` → il en reste ${free}.` : ` → il en manque ${-free} : ajoute un MCP23017 (I²C) ou utilise D0/D3/D4/D8 avec précautions.`) + ` Entrées pour boutons locaux : D3, D0, D4, D8 et A0 (${btn} bouton${btn > 1 ? 's' : ''} prévu${btn > 1 ? 's' : ''}).` });
    }
    if (relays && !wemos) r1.push(chip('Wemos D1 mini', 'Pour piloter les relais en Wi-Fi.'));
    if (wemos && !relays) r1.push(chip('Carte 4 relais', 'Pour commander des charges depuis le Wemos.'));
    if ((relays || wemos) && !nameHas(/HLK|alim/i)) r1.push(chip('Alim 5 V HLK-PM01', 'Alimente le Wemos et les relais depuis le secteur.'));
    if ((relays || nameHas(/HLK/i)) && !nameHas(/secteur|prise|rail/i)) r1.push(chip('Entrée secteur C14', 'Arrivée 230 V propre sur le coffret.'));
    if (relays && !nameHas(/wago|bornier/i)) r1.push(chip('Bornier Wago 5 pôles', 'Regroupe neutre et terre vers les charges.'));
    if (wemos && !btn) { r1.push(chip('Bouton poussoir imprimé Ø16 (+ capuchon)', 'Bouton ON/OFF local sur le couvercle : trou + capuchon imprimé (boutons.stl), micro-switch dessous.')); r1.push(chip('Bouton Ø 16', 'Variante : bouton du commerce sur une paroi.')); }
    if (wemos && !nameHas(/usb/i)) r1.push(chip('Passage USB 12×7', 'Reprogrammer le Wemos sans ouvrir le coffret.'));
    if (n('din') && !n('rail')) r1.push(chip('Rail DIN 35 (8 modules)', 'Les appareils modulaires se clipsent sur un rail.'));
    suggBox($('#sugg1'), 'Suggestions pour ton projet', r1.filter(Boolean), 'Rien à ajouter. Passe à l’étape 2 pour placer les éléments.');
    // 2 : placement
    const w = model ? model.warns.length : 0;
    const r2 = [{ text: model ? (w ? `${w} point(s) à régler (voir le plan). Colle les éléments à ouvertures au bord concerné.` : 'Aucun conflit. Tu peux resserrer avec l’optimisation.') : 'Ajoute d’abord des éléments (étape 1).' },
      { label: 'Rangement compact automatique', why: 'Cherche le placement qui prend le moins de place.', rec: true, apply: () => $('#btnOpt').click() },
      { label: 'Boîtier en L / U adapté', why: 'Laisse un coin ou un creux vide, découpé dans le coffret.', apply: () => $('#btnOptLU').click() }];
    suggBox($('#sugg2'), 'Aides au placement', r2, '');
    // 3 : boîtier
    const rec = mains ? 'robuste' : (model && model.shape.area > 20000 ? 'lu' : 'std');
    const r3 = PRESETS.map(pr => ({ label: pr.label + (pr.id === rec ? ' (conseillé)' : ''), rec: pr.id === rec, why: pr.id === rec ? pr.why : '', color: '#8f9bab', apply: () => applyPreset(pr) }));
    r3.unshift({ text: mains ? 'Présence de secteur / modulaire : parois épaisses et inserts conseillés.' : 'Pas de secteur : un boîtier standard suffit.' });
    suggBox($('#sugg3'), 'Préréglages du boîtier', r3, '');
    $('#sugg3').prepend(sizeCard());
    // 4 : intérieur / extérieur
    const curved = model && model.shape.curved, r4 = [];
    const hasEclair = its.some(i => i.type === 'symbol' && i.p.kind === 'eclair');
    if (mains && !hasEclair) r4.push({ label: '+ Éclair et « 230 V » sur le couvercle', why: 'Repère de danger visible à l’ouverture.', color: '#d9c07a', apply: () => { addPreset([['⚡ Éclair (danger)', { face: 'couvercle' }], ['Texte', { text: '230 V', face: 'couvercle', size: 6 }]]); } });
    if (!curved && mains && !nameHas(/230 V/)) r4.push({ label: '+ Étiquettes de tension sur la paroi', why: 'Textes « 230 V » et « 5 V » à glisser près des bornes concernées.', color: '#d9c07a', apply: () => addPreset([['Texte « 230 V » sur paroi'], ['Texte', { text: '5 V', face: 'mur', size: 5, z: 10 }]]) });
    if (!curved && btn && !nameHas(/ON\/OFF/i)) r4.push({ label: '+ Étiquette « ON/OFF » du bouton', why: 'À glisser à côté du bouton local.', color: '#d9c07a', apply: () => addPreset([['Texte', { text: 'ON/OFF', face: 'mur', size: 5, z: 10 }]]) });
    if (relays && !cfg.p.digits) r4.push({ label: '+ Numéros de voies sous les fenêtres', why: 'Grave 1, 2, 3… devant chaque relais.', color: '#d9c07a', apply: () => { cfg.p.digits = true; buildParams(); update(); } });
    if (!its.some(i => i.type === 'label' && i.p.face !== 'mur')) r4.push({ label: '+ Nom du coffret sur le couvercle', why: 'Remplace le texte par le nom de ton projet.', color: '#e8d27a', apply: () => addPreset([['Texte', { text: 'MON COFFRET', face: 'couvercle', size: 7 }]]) });
    if (!its.some(i => i.type === 'hole' || (i.type === 'port' && i.p.open === 'knock'))) r4.push({ label: '+ Presse-étoupe PG9 prépercé', why: 'Une membrane à percer plus tard si tu dois passer un câble.', color: '#ee8f1f', apply: () => addPreset([['PG9 prépercé sur paroi']]) });
    if (curved) r4.unshift({ text: 'Forme courbe : les textes sur les parois ne sont pas disponibles, utilise le couvercle et le dessous.' });
    suggBox($('#sugg4'), 'Suggestions selon tes éléments', r4, 'Tout est déjà prévu. Tu peux ajouter des textes et symboles ci-dessous.');
  }

  // ---------- historique ----------
  let hist = [], hpos = -1, hTimer = null;
  function syncUndo() { const a = $('#btnUndo'), b = $('#btnRedo'); if (a) a.disabled = hpos <= 0; if (b) b.disabled = hpos >= hist.length - 1; }
  function commitHist() { const s = JSON.stringify(cfg); if (hist[hpos] === s) return; hist = hist.slice(0, hpos + 1); hist.push(s); if (hist.length > 80) hist.shift(); hpos = hist.length - 1; syncUndo(); }
  function goHist(d) {
    clearTimeout(hTimer); commitHist(); const n = hpos + d; if (n < 0 || n >= hist.length) return;
    hpos = n; cfg = cfgFromJSON(JSON.parse(hist[hpos]), true); if (!itemById(sel)) sel = null; msel = new Set([...msel].filter(i => itemById(i)));
    buildParams(); renderProps(); syncUndo(); update({ noHist: true });
  }

  // ---------- texte et images : conversion en rectangles ----------
  const imgDec = new Map();
  function setHidden(o, k, v) { Object.defineProperty(o, k, { value: v, writable: true, enumerable: false, configurable: true }); }
  function maskToRects(m, w, h, s) {
    const open = new Map(), out = [];
    for (let r = 0; r <= h; r++) {
      const runs = [];
      if (r < h) { let c = 0; while (c < w) { if (m[r * w + c]) { let c1 = c; while (c1 < w && m[r * w + c1]) c1++; runs.push([c, c1]); c = c1; } else c++; } }
      const keys = new Set(runs.map(x => x[0] + ',' + x[1]));
      for (const [k, o] of open) if (!keys.has(k)) { out.push([o.c0 * s, (h - r) * s, o.c1 * s, (h - o.r0) * s]); open.delete(k); }
      for (const [c0, c1] of runs) { const k = c0 + ',' + c1; if (!open.has(k)) open.set(k, { c0, c1, r0: r }); }
    }
    return out;
  }
  function textMask(p) {
    const lines = String(p.text || '').slice(0, 80).split('\n').slice(0, 4), s = Math.max(0.4, p.size / 25), fs = p.size / 0.72 / s, lh = fs * 1.2;
    const c = document.createElement('canvas'), x = c.getContext('2d'), font = (p.bold ? '700 ' : '400 ') + fs + 'px "IBM Plex Sans", system-ui, sans-serif';
    x.font = font;
    const w = Math.ceil(Math.max(1, ...lines.map(l => x.measureText(l).width))) + 2, h = Math.ceil(lh * lines.length) + 2;
    c.width = w; c.height = h; x.font = font; x.textBaseline = 'middle'; x.fillStyle = '#000';
    lines.forEach((l, i) => x.fillText(l, 1, 1 + lh * (i + 0.5)));
    const d = x.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h); let any = false;
    for (let i = 0; i < m.length; i++) { if (d[i * 4 + 3] > 110) { m[i] = 1; any = true; } }
    return any ? { m, w, h, s } : null;
  }
  function symbolMask(p) {
    const w = Math.max(2, p.w), h = Math.max(1, p.h), th = Math.min(p.thick, Math.min(w, h) / 2), res = Math.max(0.12, Math.max(w, h) / 420);
    const pw = Math.max(4, Math.ceil(w / res)), ph = Math.max(3, Math.ceil(h / res)), s = res;
    const c = document.createElement('canvas'); c.width = pw; c.height = ph; const x = c.getContext('2d');
    x.scale(pw / w, ph / h); x.fillStyle = '#000'; x.strokeStyle = '#000'; x.lineJoin = 'round'; x.lineCap = 'butt'; x.lineWidth = th;
    const poly = pts => { x.beginPath(); pts.forEach((q, i) => i ? x.lineTo(q[0] * w, q[1] * h) : x.moveTo(q[0] * w, q[1] * h)); x.closePath(); };
    switch (p.kind) {
      case 'rect': x.fillRect(0, 0, w, h); break;
      case 'cadre': x.strokeRect(th / 2, th / 2, w - th, h - th); break;
      case 'cercle': x.beginPath(); x.ellipse(w / 2, h / 2, (w - th) / 2, (h - th) / 2, 0, 0, 6.2832); x.stroke(); break;
      case 'disque': x.beginPath(); x.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 6.2832); x.fill(); break;
      case 'ligne': if (w >= h) x.fillRect(0, (h - th) / 2, w, th); else x.fillRect((w - th) / 2, 0, th, h); break;
      case 'plus': x.fillRect(0, (h - th) / 2, w, th); x.fillRect((w - th) / 2, 0, th, h); break;
      case 'moins': x.fillRect(0, (h - th) / 2, w, th); break;
      case 'fleche': { const hh = Math.min(h, w * 0.6), hl = Math.min(w * 0.45, hh); x.fillRect(0, (h - th) / 2, w - hl + 0.3, th); x.beginPath(); x.moveTo(w, h / 2); x.lineTo(w - hl, (h - hh) / 2); x.lineTo(w - hl, (h + hh) / 2); x.closePath(); x.fill(); break; }
      case 'triangle': {
        x.save(); x.lineWidth = th; x.beginPath(); x.moveTo(w / 2, th * 0.9); x.lineTo(w - th * 0.9, h - th * 0.7); x.lineTo(th * 0.9, h - th * 0.7); x.closePath(); x.stroke(); x.restore();
        const bw = Math.max(th, w * 0.09); x.fillRect(w / 2 - bw / 2, h * 0.36, bw, h * 0.28); x.beginPath(); x.ellipse(w / 2, h * 0.76, bw * 0.62, bw * 0.62, 0, 0, 6.2832); x.fill(); break;
      }
      case 'terre': {
        x.fillRect(w / 2 - th / 2, 0, th, h * 0.42);
        [[1, 0.46], [0.66, 0.66], [0.32, 0.86]].forEach(([k, y]) => x.fillRect(w * (1 - k) / 2, h * y - th / 2 + th / 2, w * k, th));
        break;
      }
      default: poly([[0.35, 0], [0.8, 0], [0.58, 0.4], [0.92, 0.4], [0.25, 1], [0.4, 0.58], [0.1, 0.58]]); x.fill();
    }
    const d = x.getImageData(0, 0, pw, ph).data, m = new Uint8Array(pw * ph); let any = false;
    for (let i = 0; i < m.length; i++) if (d[i * 4 + 3] > 110) { m[i] = 1; any = true; }
    return any ? { m, w: pw, h: ph, s } : null;
  }
  function imageMask(p, dec) {
    const pxW = Math.max(8, Math.min(180, Math.round(p.w / 0.4))), s = p.w / pxW, ar = dec.height / dec.width, pxH = Math.max(1, Math.round(pxW * ar));
    const c = document.createElement('canvas'); c.width = pxW; c.height = pxH; const x = c.getContext('2d'); x.drawImage(dec, 0, 0, pxW, pxH);
    const d = x.getImageData(0, 0, pxW, pxH).data, m = new Uint8Array(pxW * pxH);
    for (let i = 0; i < m.length; i++) { if (d[i * 4 + 3] < 128) continue; const lum = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; m[i] = ((lum < p.thr) !== !!p.invert) ? 1 : 0; }
    p.aspect = ar; return { m, w: pxW, h: pxH, s };
  }
  function loadImg(src) {
    if (!src || imgDec.has(src)) return; imgDec.set(src, 'loading');
    const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); imgDec.set(src, c); update(); };
    im.onerror = () => { imgDec.set(src, null); toast('Image illisible.'); };
    im.src = src;
  }
  function ensureRaster(it) {
    const p = it.p; let key;
    if (it.type === 'label') key = ['L', p.text, p.size, p.bold].join('|');
    else if (it.type === 'symbol') key = ['S', p.kind, p.w, p.h, p.thick].join('|');
    else { loadImg(p.img); const dec = imgDec.get(p.img); key = ['I', p.img ? p.img.length + p.img.slice(-30) : '', p.w, p.invert, p.thr, dec instanceof HTMLCanvasElement ? 1 : 0].join('|'); }
    if (it._rk === key) return;
    let r = null;
    if (it.type === 'label') r = textMask(p); else if (it.type === 'symbol') r = symbolMask(p); else { const dec = imgDec.get(p.img); if (dec instanceof HTMLCanvasElement) r = imageMask(p, dec); }
    setHidden(it, '_rk', key);
    if (!r) { setHidden(it, 'rects', []); setHidden(it, '_cv', null); if (it.type === 'image') { p.bw = p.w; p.bh = Math.round(p.w * (p.aspect || 1) * 10) / 10; } return; }
    setHidden(it, 'rects', maskToRects(r.m, r.w, r.h, r.s));
    p.bw = Math.round(r.w * r.s * 100) / 100; p.bh = Math.round(r.h * r.s * 100) / 100;
    const cv = document.createElement('canvas'); cv.width = r.w; cv.height = r.h;
    const x = cv.getContext('2d'), id = x.createImageData(r.w, r.h);
    for (let i = 0; i < r.m.length; i++) if (r.m[i]) { id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = 255; id.data[i * 4 + 3] = 255; }
    x.putImageData(id, 0, 0); setHidden(it, '_cv', cv);
  }
  function pickImage(it) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return; const rd = new FileReader();
      rd.onload = () => {
        const im = new Image();
        im.onload = () => {
          const k = Math.min(1, 220 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          it.p.img = c.toDataURL('image/png'); it.p.aspect = c.height / c.width; renderProps(); update();
        };
        im.onerror = () => toast('Image illisible.'); im.src = String(rd.result);
      };
      rd.readAsDataURL(f);
    };
    inp.click();
  }

  // ---------- mise à jour ----------
  function update(o) {
    o = o || {};
    for (const it of cfg.items) if (it.type === 'label' || it.type === 'image' || it.type === 'symbol') ensureRaster(it);
    if (!o.noHist) { clearTimeout(hTimer); hTimer = setTimeout(commitHist, 400); }
    if (sel && !itemById(sel)) sel = null; if (msel.size) msel = new Set([...msel].filter(i => itemById(i)));
    try { model = computeModel(cfg); } catch (e) { console.error(e); model = null; }
    persist();
    drawPlan();
    renderInfo(); renderSuggest();
    schedProject();
    if (!o.no3d) schedule3d();
  }

  // ---------- catalogue ----------
  const PERSO_GROUP = g => /^Pré-perçages|^Texte, symboles|^Boutons, voyants/.test(g.group);
  const SHOW1 = g => !PERSO_GROUP(g) || /^Boutons, voyants/.test(g.group);
  function buildCatalog() {
    for (const [sel0, test] of [['#catalog', SHOW1], ['#catalogPerso', g => PERSO_GROUP(g) || /^Boutons, voyants/.test(g.group)]]) {
      const host = $(sel0); host.textContent = '';
      for (const g of CATALOG.filter(test)) {
        const box = el('div', 'cat-group'); box.append(el('h3', null, g.group));
        const row = el('div', 'cat-list');
        for (const en of g.entries) {
          const b = el('button', 'chip', en.label); b.type = 'button';
          b.style.setProperty('--c', TYPES[en.type].color);
          b.addEventListener('click', () => addFromCatalog(en));
          row.append(b);
        }
        box.append(row); host.append(box);
      }
    }
  }
  function viewCenter() { const cv = $('#plan'); const r = cv.getBoundingClientRect(); return [(r.width / 2 - view.ox) / view.s, (view.oy - r.height / 2) / view.s]; }
  function uniqueName(base) {
    const names = new Set(cfg.items.map(i => i.name)); if (!names.has(base)) return base;
    let n = 2; while (names.has(base + ' ' + n)) n++; return base + ' ' + n;
  }
  function addFromCatalog(en) {
    let [cx, cy] = viewCenter();
    const it = makeItem(en.type, uniqueName(en.label), en.p, Math.round(cx), Math.round(cy), 0);
    if (en.type === 'label' || en.type === 'image' || en.type === 'symbol' || en.type === 'hole') { if (model) { const n = cfg.items.filter(o => ['label', 'image', 'symbol', 'hole'].includes(o.type)).length; it.cx = Math.round(model.bx0 + model.Lin / 2 + ((n % 5) - 2) * 14); it.cy = Math.round(model.by0 + model.Win / 2 + (((n / 5) | 0) % 3 - 1) * 14); } }
    else if (en.type !== 'port') { const f = freeSpot(it); it.cx = f[0]; it.cy = f[1]; }
    if (['label', 'image', 'symbol', 'hole'].includes(en.type) && !(en.p && en.p.face)) {
      if (faceView === 'couvercle' || faceView === 'dessous') it.p.face = faceView;
      else if (faceView === 'mur' && en.type !== 'hole') it.p.face = 'mur';
    }
    if (isWallItem(it)) {
      const k = cfg.items.filter(o => isWallItem(o)).length;
      it.p.side = 'haut';
      it.p.pos = model ? Math.round(model.bx0 + model.Lin / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 28) : 0;
    }
    if (en.type === 'din') {
      const rail = cfg.items.find(r => r.type === 'rail');
      if (rail) {
        const taken = cfg.items.filter(o => o.type === 'din');
        for (let k = 0; k <= rail.p.mods - it.p.n; k += 0.5) {
          it.cx = rail.cx; it.cy = rail.cy; it.rot = rail.rot;
          const a = railSlot(rail, it, k);
          it.cx = a[0]; it.cy = a[1];
          if (!taken.some(o => Math.hypot(o.cx - it.cx, o.cy - it.cy) < 4)) break;
        }
      }
    }
    cfg.items.push(it); select(it.id); update(); if (mq.matches && step !== 1) setTab('plan');
    toast('« ' + it.name + ' » ajouté. Glisse-le sur le plan.');
  }
  function freeSpot(it) {
    const d = dims(it), G = 3, others = cfg.items.filter(o => !FLOATING.includes(o.type));
    if (!others.length) return [0, 0];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const o of others) { const od = dims(o); x0 = Math.min(x0, o.cx - od.W / 2); x1 = Math.max(x1, o.cx + od.W / 2); y0 = Math.min(y0, o.cy - od.H / 2); y1 = Math.max(y1, o.cy + od.H / 2); }
    const free = (cx, cy) => others.every(o => { const od = dims(o); return Math.abs(cx - o.cx) >= (d.W + od.W) / 2 + G || Math.abs(cy - o.cy) >= (d.H + od.H) / 2 + G; });
    for (let y = y1 - d.H / 2; y >= y0 + d.H / 2 - 0.1; y -= 5)
      for (let x = x0 + d.W / 2; x <= x1 - d.W / 2 + 0.1; x += 5) if (free(x, y)) return [Math.round(x), Math.round(y)];
    return [Math.round(x1 + G + d.W / 2), Math.round((y0 + y1) / 2)];
  }
  function railSlot(rail, dev, k) {
    const L = rail.p.mods * DIN_MOD + 10, w = dev.p.n * DIN_MOD;
    if (rail.rot % 180 === 0) return [rail.cx - L / 2 + 5 + k * DIN_MOD + w / 2, rail.cy];
    return [rail.cx, rail.cy - L / 2 + 5 + k * DIN_MOD + w / 2];
  }
  function snapToRail(it, cx, cy) {
    for (const r of cfg.items) {
      if (r.type !== 'rail') continue;
      const d = dims(r), dd = dims(it), alongX = r.rot % 180 === 0;
      const inA = alongX ? (cx > r.cx - d.W / 2 - dd.W / 2 && cx < r.cx + d.W / 2 + dd.W / 2 && Math.abs(cy - r.cy) < 50)
                         : (cy > r.cy - d.H / 2 - dd.H / 2 && cy < r.cy + d.H / 2 + dd.H / 2 && Math.abs(cx - r.cx) < 50);
      if (!inA) continue;
      const w = it.p.n * DIN_MOD, L = r.p.mods * DIN_MOD + 10, maxK = Math.max(0, r.p.mods - it.p.n);
      const start = (alongX ? r.cx : r.cy) - L / 2 + 5, c = alongX ? cx : cy;
      let k = Math.round((c - w / 2 - start) / DIN_MOD * 2) / 2; k = Math.min(maxK, Math.max(0, k));
      it.rot = r.rot;
      return railSlot(r, it, k);
    }
    return null;
  }
  function attached(rail) {
    const d = dims(rail);
    return cfg.items.filter(o => o.type === 'din' && Math.abs(o.cx - rail.cx) <= d.W / 2 + 1 && Math.abs(o.cy - rail.cy) <= d.H / 2 + 1);
  }

  // ---------- sélection et propriétés ----------
  function select(id) { sel = id; msel = new Set(); if (id) { const o = itemById(id); if (o) groupMembers(o).forEach(m => msel.add(m.id)); msel.add(id); } if (id && step === 1 && !mq.matches) setStep(2); renderProps(); renderQuick(); drawPlan(); }
  function setPos(obj, key, v) { if (obj.g && (key === 'cx' || key === 'cy')) { const d = v - obj[key]; for (const o of withAttached(groupMembers(obj).filter(isMovable))) if (o !== obj) o[key] += d; } obj[key] = v; }
  function numInput(obj, key, min, max, step, id) {
    const i = el('input'); i.type = 'number'; i.min = min; i.max = max; i.step = step; i.value = obj[key]; i.id = id; i.inputMode = 'decimal';
    i.addEventListener('input', () => { const v = parseFloat(i.value); if (isFinite(v) && v >= min && v <= max) { setPos(obj, key, v); update(); } });
    i.addEventListener('change', () => { let v = parseFloat(i.value); if (!isFinite(v)) v = obj[key]; v = Math.min(max, Math.max(min, v)); setPos(obj, key, v); i.value = v; update(); });
    return i;
  }
  function boolInput(obj, key, id) {
    const i = el('input'); i.type = 'checkbox'; i.checked = !!obj[key]; i.id = id;
    i.addEventListener('change', () => { obj[key] = i.checked; update(); }); return i;
  }
  function selInput(obj, key, opts, id) {
    const s = el('select'); s.id = id;
    for (const [v, l] of opts) { const o = el('option', null, l); o.value = v; if (obj[key] === v) o.selected = true; s.append(o); }
    s.addEventListener('change', () => {
      obj[key] = s.value;
      if (key === 'face' && s.value === 'mur' && !obj.pos) { obj.pos = defaultWallPos({ p: obj }); }
      update(); renderProps(); if (obj === cfg.p) buildParams();
    }); return s;
  }
  function row(label, input, inline) {
    const l = el('label', 'fld' + (inline ? ' inline' : '')); l.htmlFor = input.id; l.append(el('span', null, label), input); return l;
  }
  function drawField(h, obj, f, pre) {
    if (f.when && !f.when(obj)) return;
    const id = pre + f[0];
    if (f[2] === 'bool') h.append(row(f[1], boolInput(obj, f[0], id), true));
    else if (f[2] === 'select') h.append(row(f[1], selInput(obj, f[0], f[3], id)));
    else if (f[2] === 'text') {
      const t = el('textarea'); t.id = id; t.rows = 2; t.value = obj[f[0]]; t.maxLength = 80; t.style.minHeight = '0';
      t.addEventListener('input', () => { obj[f[0]] = t.value; update(); }); h.append(row(f[1], t));
    } else h.append(row(f[1] + (['n', 'mods', 'thr'].includes(f[0]) ? '' : ' (mm)'), numInput(obj, f[0], f[2], f[3], f[4], id)));
  }
  function fieldsFor(host, obj, spec, pre, ess) {
    const main = [], adv = [];
    for (const f of spec) (!ess || ess.includes(f[0]) ? main : adv).push(f);
    main.forEach(f => drawField(host, obj, f, pre));
    if (adv.length) { const d = el('details'); d.append(el('summary', null, 'Réglages avancés')); adv.forEach(f => drawField(d, obj, f, pre)); host.append(d); }
  }
  function renderProps() {
    const host = $('#props'); host.textContent = '';
    const it = itemById(sel), mi = selItems();
    if (mi.length > 1) { multiPanel(host, mi); return; }
    if (!it) { host.append(el('p', 'hint', 'Clique un élément sur le plan, ou ajoute-en un depuis le catalogue.')); return; }
    const head = el('div', 'prop-head'); const sw = el('span', 'sw'); sw.style.background = TYPES[it.type].color;
    head.append(sw, el('strong', null, TYPES[it.type].label)); host.append(head);
    const nm = el('input'); nm.type = 'text'; nm.id = 'f-name'; nm.value = it.name; nm.maxLength = 60;
    nm.addEventListener('input', () => { it.name = nm.value; update({ no3d: true }); });
    host.append(row('Nom', nm));
    if (!isWallItem(it)) {
      const g = el('div', 'two');
      const px = numInput(it, 'cx', -2000, 2000, 0.5, 'f-cx'), py = numInput(it, 'cy', -2000, 2000, 0.5, 'f-cy');
      g.append(row('Centre X', px), row('Centre Y', py)); host.append(g);
      const rb = el('div', 'btnrow');
      const b1 = el('button', 'btn', 'Pivoter de 90°'); b1.type = 'button'; b1.addEventListener('click', () => rotateItem(it));
      rb.append(b1); host.append(rb);
    }
    if (isWallItem(it)) {
      const horiz = it.p.side === 'haut' || it.p.side === 'bas';
      host.append(row(horiz ? 'Position X (mm)' : 'Position Y (mm)', numInput(it.p, 'pos', -2000, 2000, 0.5, 'f-pos')));
    }
    if (it.type === 'image') {
      const pb = el('div', 'btnrow'), bi = el('button', 'btn primary', it.p.img ? 'Changer d’image…' : 'Choisir une image…'); bi.type = 'button';
      bi.addEventListener('click', () => pickImage(it)); pb.append(bi); host.append(pb);
      if (!it.p.img) host.append(el('p', 'hint', 'Un logo noir sur fond clair donne le meilleur résultat. Les zones foncées sont gravées ou mises en relief.'));
    }
    let spec = FIELDS[it.type];
    if (it.type === 'port' && it.p.shape === 'round') spec = spec.filter(f => f[0] !== 'h').map(f => f[0] === 'w' ? ['w', 'Diamètre', f[2], f[3], f[4]] : f);
    fieldsFor(host, it.p, spec, 'f-', ESS[it.type]);
    if (it.type === 'label' || it.type === 'image' || it.type === 'symbol') host.append(el('p', 'hint', 'Pose-le sur le couvercle, sous le fond ou sur une paroi (face « Côté »). Vise 5 mm de haut de lettres et 0,6 mm de profondeur au minimum pour une impression lisible. Sur une paroi, glisse-le le long du bord du plan.'));
    if (it.type === 'hole') host.append(el('p', 'hint', 'Le pré-perçage laisse une fine membrane de 0,6 mm avec un petit trou de centrage : il suffit de percer au diamètre du presse-étoupe quand tu en as besoin.'));
    if (it.type === 'port' && it.p.open === 'knock') host.append(el('p', 'hint', 'Membrane de 0,6 mm au fond d’une petite cuvette, avec un trou de centrage de 1,2 mm. Perce à la scie cloche ou au foret étagé.'));
    if (it.type === 'port' && it.p.depth > 0) host.append(el('p', 'hint', 'Le bloc orange en 3D montre la place prise derrière l’ouverture. La hauteur du coffret s’ajuste au connecteur.'));
    if (it.type === 'din') host.append(el('p', 'hint', 'La façade de 45 mm traverse le couvercle. Pose l’appareil sur un rail : il s’aligne seul sur les modules de 17,5 mm.'));
    if (it.type === 'socket') host.append(el('p', 'hint', it.p.mod ? 'Les prises se posent dans un berceau au fond et se clipsent par les fenêtres d’assemblage des bouts. La hauteur est calculée pour que la face avant affleure le couvercle. Mesure au pied à coulisse : largeur, profondeur totale et position des fenêtres.' : 'Le support de la prise se visse sur 2 colonnes au fond ; le couvercle n’a qu’une découpe.'));
    if (it.type === 'relay' || it.type === 'wemos') host.append(el('p', 'hint', 'Le triangle sur le plan marque le côté des ouvertures (bornier ou USB). Place ce côté contre une paroi.'));
    const rb2 = el('div', 'btnrow');
    const bd = el('button', 'btn', 'Dupliquer'); bd.type = 'button'; bd.addEventListener('click', () => duplicateItem(it));
    const bx = el('button', 'btn danger', 'Supprimer'); bx.type = 'button'; bx.addEventListener('click', () => deleteItem(it));
    rb2.append(bd, bx); host.append(rb2);
  }
  function rotateItem(it) {
    if (it.type === 'rail') {
      for (const d of attached(it)) { const dx = d.cx - it.cx, dy = d.cy - it.cy; d.cx = it.cx - dy; d.cy = it.cy + dx; d.rot = (d.rot + 90) % 360; }
    }
    it.rot = (it.rot + 90) % 360; update();
  }
  function duplicateItem(it) {
    const c = JSON.parse(JSON.stringify(it)); c.id = newId(); c.name = uniqueName(it.name); c.cx += 8; c.cy -= 8;
    if (isWallItem(c)) c.p.pos += 12;
    cfg.items.push(c); select(c.id); update();
  }
  function deleteItem(it) { cfg.items = cfg.items.filter(i => i !== it); sel = null; msel = new Set(); renderProps(); renderQuick(); update(); }

  function buildParams() {
    const host = $('#params'); host.textContent = '';
    fieldsFor(host, cfg.p, PARAM_FIELDS, 'p-', ESS_PARAM);
  }

  // ---------- informations ----------
  let lastTris = null;
  function renderStatus() {
    const st = $('#status'); if (!st) return;
    if (!model) { st.textContent = 'Plan vide : ajoute un élément (onglet Éléments).'; st.className = 'status'; return; }
    const w = model.warns.length;
    st.textContent = `${fmt(model.Lin)} × ${fmt(model.Win)} × ${fmt(model.H)} mm intérieur — ` + (w ? w + ' problème(s), touche pour voir' : 'aucun conflit');
    st.className = 'status ' + (w ? 'bad' : 'ok');
  }
  function renderInfo() {
    renderStatus();
    const host = $('#info'); host.textContent = '';
    if (!model) { host.append(el('p', 'hint', 'Ajoute au moins un élément (carte, Wemos, rail…).')); return; }
    const w = model.P.wall, ow = model.Lin + 2 * w, od = model.Win + 2 * w, oh = model.H + model.P.floor + model.P.lid;
    const grid = el('dl', 'dims');
    const add = (k, v) => { grid.append(el('dt', null, k), el('dd', null, v)); };
    add('Intérieur', `${fmt(model.Lin)} × ${fmt(model.Win)} × ${fmt(model.H)} mm`);
    add('Extérieur', `${fmt(ow)} × ${fmt(od)} × ${fmt(oh)} mm`);
    const SHN = { rect: 'Rectangle', notch: model.shape.notch ? (model.shape.outline.length > 6 ? 'En U' : 'En L') : 'Rectangle', heart: 'Cœur', star: 'Étoile', circle: 'Rond / ovale' };
    { const f = bedFit(model.P, model.Lin, model.Win); add('Plateau', f.fit === 'ok' ? `OK (${fmt(f.bx)} × ${fmt(f.by)} mm)` : f.fit === 'diag' ? 'tourner de 45°' : 'trop grand'); }
    add('Forme', SHN[model.shape.kind] || 'Rectangle');
    add('Surface au sol', fmt(model.shape.area / 100) + ' cm²');
    add('Fermeture', `${model.bosses.length} × ${model.P.fix === 'insert' ? 'insert M3' : 'vis M3'}`);
    if (model.extra.haut || model.extra.droite || model.extra.bas || model.extra.gauche) add('Marge ajoutée', 'pour loger les vis');
    host.append(grid);
    const ul = el('ul', 'warns');
    if (!model.warns.length) { const li = el('li', 'ok', 'Aucun conflit détecté.'); ul.append(li); }
    for (const m of model.warns) ul.append(el('li', 'bad', m));
    host.append(ul);
    if (lastTris) host.append(el('p', 'hint', `Maillage : base ${lastTris[0].toLocaleString('fr-FR')} triangles, couvercle ${lastTris[1].toLocaleString('fr-FR')}.`));
  }

  // ---------- projet : matériel, schéma, prompt ----------
  let prjT = null, prjCache = null;
  function schedProject() { clearTimeout(prjT); prjT = setTimeout(renderProject, 180); }
  function renderPrompt() { if (prjCache) $('#promptText').value = buildPrompt(cfg, prjCache.M, cfg.need); }
  function renderProject() {
    if (cfg.need === undefined) cfg.need = DEFAULT_NEED;
    const nt = $('#needText'); if (document.activeElement !== nt) nt.value = cfg.need;
    const tb = $('#bom'), sc = $('#schema'); tb.textContent = '';
    if (!model) { prjCache = null; sc.textContent = 'Ajoute des éléments pour obtenir le matériel et le schéma.'; $('#promptText').value = ''; return; }
    const bom = buildBOM(cfg, model), th = el('tr'); ['Désignation', 'Qté'].forEach(h => th.append(el('th', null, h))); tb.append(th);
    for (const r of bom) { const tr = el('tr'), td = el('td'); td.append(el('span', null, r.label)); if (r.note) td.append(el('small', null, r.note)); tr.append(td, el('td', 'qty', String(r.qty))); tb.append(tr); }
    const svg = buildSVG(cfg, model); sc.innerHTML = svg;
    prjCache = { M: model, bom, svg }; renderPrompt();
  }
  $('#needText').addEventListener('input', e => { cfg.need = e.target.value; persist(); renderPrompt(); clearTimeout(hTimer); hTimer = setTimeout(commitHist, 600); });
  $('#btnPrompt').addEventListener('click', async () => {
    renderProject(); const t = $('#promptText'); if (!t.value) { toast('Rien à copier : ajoute des éléments.'); return; }
    try { await navigator.clipboard.writeText(t.value); toast('Prompt copié. Colle-le dans une conversation avec Claude.'); }
    catch (e) { t.focus(); t.select(); toast('Copie refusée : le texte est sélectionné, copie-le avec Ctrl+C.'); }
  });
  $('#btnSvg').addEventListener('click', () => { renderProject(); if (prjCache) saveFile('schema-cablage.svg', new Blob([prjCache.svg], { type: 'image/svg+xml' })); });
  $('#btnCsv').addEventListener('click', () => { renderProject(); if (prjCache) saveFile('materiel.csv', new Blob([bomCSV(prjCache.bom)], { type: 'text/csv' })); });

  // ---------- plan 2D ----------
  const planCv = $('#plan'), pctx = planCv.getContext('2d');
  function sizeCanvas(cv) {
    const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    const w = Math.max(10, Math.round(r.width * d)), h = Math.max(10, Math.round(r.height * d));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return [r.width, r.height, d];
  }
  function fitView() {
    const [cw, ch] = sizeCanvas(planCv);
    let x0 = -10, y0 = -10, x1 = 150, y1 = 100;
    if (model) {
      const w = model.P.wall, ear = model.P.ears ? 14 : 0;
      x0 = model.bx0 - w - ear; y0 = model.by0 - w; x1 = model.bx0 + model.Lin + w + ear; y1 = model.by0 + model.Win + w;
    }
    const pad = 24, s = Math.min((cw - 2 * pad) / (x1 - x0), (ch - 2 * pad) / (y1 - y0));
    view.s = Math.max(0.5, s); view.ox = (cw - (x1 - x0) * view.s) / 2 - x0 * view.s; view.oy = (ch + (y1 - y0) * view.s) / 2 + y0 * view.s;
  }
  const S = (x, y) => [view.ox + x * view.s, view.oy - y * view.s];
  const ORDER = { rail: 0, block: 1, relay: 2, wemos: 3, din: 4, socket: 5 };

  function drawPlan() { drawPlan0(); try { drawOverlay(); } catch (e) { console.error(e); } }
  function drawPlan0() {
    if (!pctx) return;
    const [cw, ch, dpr] = sizeCanvas(planCv);
    if (view.fit) fitView();
    const c = pctx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, cw, ch);
    const css = getComputedStyle(document.documentElement);
    const col = n => css.getPropertyValue(n).trim();
    // grille
    const step = view.s * 10 >= 9 ? 10 : 50;
    c.lineWidth = 1;
    const gx0 = Math.floor((-view.ox / view.s) / step) * step, gx1 = Math.ceil(((cw - view.ox) / view.s) / step) * step;
    const gy0 = Math.floor(((view.oy - ch) / view.s) / step) * step, gy1 = Math.ceil((view.oy / view.s) / step) * step;
    for (let x = gx0; x <= gx1; x += step) { c.strokeStyle = x % 50 === 0 ? col('--grid2') : col('--grid'); const [sx] = S(x, 0); c.beginPath(); c.moveTo(sx, 0); c.lineTo(sx, ch); c.stroke(); }
    for (let y = gy0; y <= gy1; y += step) { c.strokeStyle = y % 50 === 0 ? col('--grid2') : col('--grid'); const [, sy] = S(0, y); c.beginPath(); c.moveTo(0, sy); c.lineTo(cw, sy); c.stroke(); }
    if (!model) { c.fillStyle = col('--mut'); c.font = '14px ' + col('--font'); c.fillText('Le plan est vide. Ajoute un élément depuis le catalogue.', 24, 40); return; }
    const w = model.P.wall, bx = model.bx0, by = model.by0, L = model.Lin, W = model.Win;
    // oreilles
    if (model.P.ears) {
      c.fillStyle = col('--wall'); c.strokeStyle = col('--wall-line');
      for (const ea of earSpots(model)) {
        const x0 = ea.sx < 0 ? ea.xo - 12 : ea.xo - 1.5, [ax, ay] = S(bx + x0, by + ea.yc + 10);
        c.fillRect(ax, ay, 13.5 * view.s, 20 * view.s); c.strokeRect(ax, ay, 13.5 * view.s, 20 * view.s);
        const [hx, hy] = S(bx + (ea.sx < 0 ? ea.xo - 6 : ea.xo + 6), by + ea.yc); c.fillStyle = col('--bg'); c.beginPath(); c.arc(hx, hy, 2.25 * view.s, 0, 6.3); c.fill(); c.fillStyle = col('--wall');
      }
    }
    // parois
    const sh = model.shape;
    if (!sh.curved && !sh.notch) {
      const [ox0, oy0] = S(bx - w, by + W + w), [ox1, oy1] = S(bx + L + w, by - w), [ix0, iy0] = S(bx, by + W), [ix1, iy1] = S(bx + L, by);
      c.fillStyle = col('--wall'); c.fillRect(ox0, oy0, ox1 - ox0, oy1 - oy0);
      c.fillStyle = col('--cavity'); c.fillRect(ix0, iy0, ix1 - ix0, iy1 - iy0);
      c.strokeStyle = col('--wall-line'); c.lineWidth = 1; c.strokeRect(ox0, oy0, ox1 - ox0, oy1 - oy0); c.strokeRect(ix0, iy0, ix1 - ix0, iy1 - iy0);
    } else {
      const sub = () => sh.outline.forEach((p, i) => { const [sx, sy] = S(bx + p[0], by + p[1]); if (i) c.lineTo(sx, sy); else c.moveTo(sx, sy); });
      c.save(); c.beginPath(); c.rect(0, 0, cw, ch); sub(); c.closePath(); c.clip('evenodd');
      c.beginPath(); sub(); c.closePath(); c.lineWidth = 2 * w * view.s; c.lineJoin = 'miter'; c.miterLimit = 3; c.strokeStyle = col('--wall'); c.stroke(); c.restore();
      c.beginPath(); sub(); c.closePath(); c.fillStyle = col('--cavity'); c.fill(); c.strokeStyle = col('--wall-line'); c.lineWidth = 1.2; c.stroke();
    }
    // plots de vis
    c.fillStyle = col('--boss');
    for (const b of model.bosses) { const [sx, sy] = S(bx + b.x, by + b.y + b.s); c.fillRect(sx, sy, b.s * view.s, b.s * view.s); }
    // éléments
    const items = model.placed.slice().sort((a, b) => (ORDER[a.it.type] || 0) - (ORDER[b.it.type] || 0));
    if (faceView !== 'tout') c.globalAlpha = 0.35;
    for (const q of items) drawItem(c, q, col);
    c.globalAlpha = 1;
    for (const dq of (model.decos || [])) if (faceShown(dq.it.p.face)) drawDeco(c, dq, col);
    // fenêtres et passages
    for (const wn of model.wins) {
      if (wn.port && !faceShown('mur')) continue;
      const r = winRect(wn), [sx0, sy0] = S(r[0], r[3]), [sx1, sy1] = S(r[2], r[1]);
      const isS = isSel(wn.id);
      c.fillStyle = wn.port ? col('--port') : col('--win'); c.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
      if (wn.knock) { c.strokeStyle = '#fff'; c.lineWidth = 1; c.setLineDash([3, 2]); c.strokeRect(sx0 + 1, sy0 + 1, sx1 - sx0 - 2, sy1 - sy0 - 2); c.setLineDash([]); }
      if (isS) { c.strokeStyle = col('--accent'); c.lineWidth = 2; c.strokeRect(sx0 - 1, sy0 - 1, sx1 - sx0 + 2, sy1 - sy0 + 2); }
    }
    for (const wd of (model.wallDecos || [])) {
      if (!faceShown('mur')) continue;
      const r = winRect({ wall: wd.side, along: wd.along, w: wd.bw, t0: wd.t, t1: wd.t }), [sx0, sy0] = S(r[0], r[3]), [sx1, sy1] = S(r[2], r[1]);
      const bad = model.warns.some(m => m.includes('« ' + wd.it.name + ' »'));
      c.fillStyle = 'rgba(232,210,122,.75)'; c.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
      c.setLineDash([4, 3]); c.lineWidth = isSel(wd.id) ? 2 : 1; c.strokeStyle = bad ? col('--bad') : isSel(wd.id) ? col('--accent') : '#fff'; c.strokeRect(sx0 - 0.5, sy0 - 0.5, sx1 - sx0 + 1, sy1 - sy0 + 1); c.setLineDash([]);
      c.fillStyle = '#2a2208'; c.font = '600 10px ' + col('--font'); c.textBaseline = 'middle'; c.fillText('T', sx0 + 2, (sy0 + sy1) / 2);
    }
    for (const hq of (model.holes || [])) {
      if (!faceShown(hq.face)) continue;
      const [sx, sy] = S(bx + hq.x, by + hq.y), bad = model.warns.some(m => m.includes('« ' + hq.it.name + ' »'));
      c.save(); c.globalAlpha = 0.85; c.fillStyle = hq.face === 'dessous' ? 'rgba(60,40,10,.55)' : 'rgba(238,143,31,.35)'; c.strokeStyle = bad ? col('--bad') : isSel(hq.id) ? col('--accent') : col('--port'); c.lineWidth = isSel(hq.id) ? 2.5 : 1.8;
      c.beginPath(); if (hq.round) c.arc(sx, sy, hq.w / 2 * view.s, 0, 6.3); else c.rect(sx - hq.w / 2 * view.s, sy - hq.h / 2 * view.s, hq.w * view.s, hq.h * view.s);
      c.fill(); if (hq.knock) c.setLineDash([4, 3]); c.stroke(); c.setLineDash([]);
      if (hq.tact) { c.setLineDash([2, 2]); c.beginPath(); c.rect(sx - 3 * view.s, sy - 3 * view.s, 6 * view.s, 6 * view.s); c.stroke(); if (hq.tact.cap > 0) { c.beginPath(); c.arc(sx, sy, hq.tact.cap / 2 * view.s, 0, 6.3); c.stroke(); } c.setLineDash([]); }
      c.beginPath(); c.moveTo(sx - 4, sy); c.lineTo(sx + 4, sy); c.moveTo(sx, sy - 4); c.lineTo(sx, sy + 4); c.stroke(); c.restore();
    }
    // échelle
    const len = view.s * 50 > 60 ? 50 : 100, [sx, sy] = [16, ch - 18];
    c.strokeStyle = col('--mut'); c.lineWidth = 2; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + len * view.s, sy); c.stroke();
    c.fillStyle = col('--mut'); c.font = '11px ' + col('--mono'); c.fillText(len + ' mm', sx, sy - 6);
  }
  function winRect(wn) {
    const bx = model.bx0, by = model.by0, w = model.P.wall, L = model.Lin, W = model.Win, a0 = wn.along - wn.w / 2, a1 = wn.along + wn.w / 2, t0 = wn.t0 || 0, t1 = wn.t1 || 0;
    if (wn.wall === 'bas') return [bx + a0, by + t0 - w, bx + a1, by + t1];
    if (wn.wall === 'haut') return [bx + a0, by + W - t1, bx + a1, by + W - t0 + w];
    if (wn.wall === 'gauche') return [bx + t0 - w, by + a0, bx + t1, by + a1];
    return [bx + L - t1, by + a0, bx + L - t0 + w, by + a1];
  }
  function drawDeco(c, dq, col) {
    const it = dq.it, bx = model.bx0, by = model.by0, [sx0, sy0] = S(bx + dq.x0, by + dq.y1), pw = (dq.x1 - dq.x0) * view.s, ph = (dq.y1 - dq.y0) * view.s;
    const bad = model.warns.some(w => w.includes('« ' + it.name + ' »'));
    c.fillStyle = 'rgba(8,16,26,.35)'; c.fillRect(sx0, sy0, pw, ph);
    if (it._cv) {
      const d = dims(it), rot = ((it.rot % 360) + 360) % 360;
      c.save(); c.translate(sx0 + pw / 2, sy0 + ph / 2); c.rotate(-rot * Math.PI / 180);
      c.globalAlpha = it.p.mode === 'relief' ? 1 : 0.8; c.drawImage(it._cv, -d.lw * view.s / 2, -d.ld * view.s / 2, d.lw * view.s, d.ld * view.s); c.restore();
    } else { c.fillStyle = col('--mut'); c.font = '11px ' + col('--font'); c.fillText(it.type === 'image' ? 'Choisis une image' : 'Texte vide', sx0 + 6, sy0 + 16); }
    c.lineWidth = isSel(it.id) ? 2 : 1; c.setLineDash([5, 3]);
    c.strokeStyle = bad ? col('--bad') : isSel(it.id) ? col('--accent') : 'rgba(232,210,122,.7)';
    c.strokeRect(sx0 - 0.5, sy0 - 0.5, pw + 1, ph + 1); c.setLineDash([]);
  }
  function drawItem(c, q, col) {
    const it = q.it, p = it.p, bx = model.bx0, by = model.by0, t = TYPES[it.type];
    const [sx0, sy0] = S(bx + q.x0, by + q.y1), pw = (q.x1 - q.x0) * view.s, ph = (q.y1 - q.y0) * view.s;
    const bad = model.coll.has(it.id);
    c.globalAlpha = it.type === 'socket' ? 0.55 : 0.85; c.fillStyle = t.color; c.fillRect(sx0, sy0, pw, ph); c.globalAlpha = 1;
    if (it.type === 'din') {
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1;
      for (let k = 1; k < p.n; k++) {
        if (it.rot % 180 === 0) { const x = sx0 + k * DIN_MOD * view.s; c.beginPath(); c.moveTo(x, sy0); c.lineTo(x, sy0 + ph); c.stroke(); }
        else { const y = sy0 + k * DIN_MOD * view.s; c.beginPath(); c.moveTo(sx0, y); c.lineTo(sx0 + pw, y); c.stroke(); }
      }
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.setLineDash([4, 3]);
      if (it.rot % 180 === 0) { const cy = sy0 + ph / 2, h = DIN_FACE * view.s / 2; c.strokeRect(sx0 + 1, cy - h, pw - 2, 2 * h); }
      else { const cx = sx0 + pw / 2, h = DIN_FACE * view.s / 2; c.strokeRect(cx - h, sy0 + 1, 2 * h, ph - 2); }
      c.setLineDash([]);
    }
    if (it.type === 'rail') {
      c.strokeStyle = 'rgba(0,0,0,.4)'; c.setLineDash([6, 4]); c.beginPath();
      if (it.rot % 180 === 0) { c.moveTo(sx0, sy0 + ph / 2); c.lineTo(sx0 + pw, sy0 + ph / 2); } else { c.moveTo(sx0 + pw / 2, sy0); c.lineTo(sx0 + pw / 2, sy0 + ph); }
      c.stroke(); c.setLineDash([]);
    }
    if (it.type === 'socket') {
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.setLineDash([4, 3]); c.strokeRect(sx0 + 1, sy0 + 1, pw - 2, ph - 2); c.setLineDash([]);
    }
    c.lineWidth = bad ? 3 : 1.5; c.strokeStyle = bad ? col('--bad') : 'rgba(255,255,255,.55)'; c.strokeRect(sx0, sy0, pw, ph);
    if (isSel(it.id)) { c.lineWidth = 2; c.strokeStyle = col('--accent'); c.setLineDash([7, 4]); c.strokeRect(sx0 - 3, sy0 - 3, pw + 6, ph + 6); c.setLineDash([]); }
    // côté des ouvertures
    const side = it.type === 'relay' ? 'front' : it.type === 'wemos' ? 'left' : (it.type === 'block' && it.p.wago) ? 'front' : null;
    if (side) {
      const d = dims(it), n = rotN(SIDE[side], it.rot);
      const mid = side === 'front' ? l2g(it, d.lw / 2, 0) : l2g(it, 0, d.ld / 2);
      const [mx, my] = S(bx + q.x0 + mid[0], by + q.y0 + mid[1]);
      const k = 7, nx = n[0], ny = -n[1];
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(mx + nx * 2, my + ny * 2); c.lineTo(mx + nx * (2 + k) - ny * k * 0.7, my + ny * (2 + k) + nx * k * 0.7); c.lineTo(mx + nx * (2 + k) + ny * k * 0.7, my + ny * (2 + k) - nx * k * 0.7); c.closePath(); c.fill();
    }
    // texte
    c.save(); c.beginPath(); c.rect(sx0 + 2, sy0 + 2, pw - 4, ph - 4); c.clip();
    c.fillStyle = '#fff'; c.font = '600 12px ' + col('--font'); c.textBaseline = 'top';
    const lab = it.type === 'din' ? `${it.name}` : it.name;
    c.fillText(lab, sx0 + 6, sy0 + 5);
    c.font = '11px ' + col('--mono'); c.globalAlpha = 0.85;
    const dd = dims(it); c.fillText(`${fmt(dd.W)} × ${fmt(dd.H)}`, sx0 + 6, sy0 + 20); c.globalAlpha = 1; c.restore();
  }

  // ---------- interactions plan ----------
  function planPt(e) { const r = planCv.getBoundingClientRect(); return [(e.clientX - r.left - view.ox) / view.s, (view.oy - (e.clientY - r.top)) / view.s]; }
  function hitTest(x, y, tm) {
    if (!model) return null;
    const pad = (tm || 0) / view.s;
    const bx = model.bx0, by = model.by0, w = model.P.wall;
    for (const wn of model.wins) if (wn.port && faceShown('mur')) {
      const r = winRect(wn), m = Math.max(3, tm || 0) / view.s;
      if (x >= r[0] - m && x <= r[2] + m && y >= r[1] - m && y <= r[3] + m) return { id: wn.id, port: true };
    }
    for (const wd of (faceShown('mur') ? (model.wallDecos || []) : [])) {
      const r = winRect({ wall: wd.side, along: wd.along, w: wd.bw, t0: wd.t, t1: wd.t }), m = Math.max(3, tm || 0) / view.s;
      if (x >= r[0] - m && x <= r[2] + m && y >= r[1] - m && y <= r[3] + m) return { id: wd.id, port: true };
    }
    for (const hq of (model.holes || [])) { const hr = hq.hitR || 0; if (faceShown(hq.face) && x >= bx + Math.min(hq.x0, hq.x - hr) - pad && x <= bx + Math.max(hq.x1, hq.x + hr) + pad && y >= by + Math.min(hq.y0, hq.y - hr) - pad && y <= by + Math.max(hq.y1, hq.y + hr) + pad) return { id: hq.id }; }
    for (const dq of (model.decos || []).slice().reverse()) if (faceShown(dq.it.p.face) && x >= bx + dq.x0 - pad && x <= bx + dq.x1 + pad && y >= by + dq.y0 - pad && y <= by + dq.y1 + pad) return { id: dq.id };
    const order = model.placed.slice().sort((a, b) => (ORDER[b.it.type] || 0) - (ORDER[a.it.type] || 0));
    for (const q of order) { const px = q.x0 + bx, py = q.y0 + by, px1 = q.x1 + bx, py1 = q.y1 + by; if (x >= px - pad && x <= px1 + pad && y >= py - pad && y <= py1 + pad) return { id: q.id }; }
    return null;
  }
  function snapMove(it, nx, ny, skip) {
    if (it.type === 'din') { const a = snapToRail(it, nx, ny); if (a) return a; }
    let cx = Math.round(nx * 2) / 2, cy = Math.round(ny * 2) / 2;
    const d = dims(it), T = 2.5; let bdx = null, bdy = null;
    const mx = [cx - d.W / 2, cx + d.W / 2], my = [cy - d.H / 2, cy + d.H / 2];
    for (const o of cfg.items) {
      if (o === it || FLOATING.includes(o.type) || skip.includes(o)) continue;
      const od = dims(o), ox = [o.cx - od.W / 2, o.cx + od.W / 2], oy = [o.cy - od.H / 2, o.cy + od.H / 2];
      for (const a of mx) for (const b of ox) { const dd = b - a; if (Math.abs(dd) < T && (bdx === null || Math.abs(dd) < Math.abs(bdx))) bdx = dd; }
      for (const a of my) for (const b of oy) { const dd = b - a; if (Math.abs(dd) < T && (bdy === null || Math.abs(dd) < Math.abs(bdy))) bdy = dd; }
    }
    if (bdx !== null) cx += bdx; if (bdy !== null) cy += bdy;
    return [cx, cy];
  }
  // ---------- sélection multiple, groupes, copier/coller, alignement, menu contextuel ----------
  const isMovable = it => !isWallItem(it);
  const groupMembers = it => it.g ? cfg.items.filter(o => o.g === it.g) : [it];
  const selItems = () => { const s = new Set(msel); if (sel) s.add(sel); return cfg.items.filter(i => s.has(i.id)); };
  const withAttached = its => { const s = new Set(its); for (const it of its) if (it.type === 'rail') for (const d of attached(it)) s.add(d); return [...s]; };
  const shown = o => !FLOATING.includes(o.type) || faceShown(faceOf(o));
  const bboxOf = its => { let l = 1e9, r = -1e9, b = 1e9, t = -1e9; for (const o of its) { const d = dims(o); l = Math.min(l, o.cx - d.W / 2); r = Math.max(r, o.cx + d.W / 2); b = Math.min(b, o.cy - d.H / 2); t = Math.max(t, o.cy + d.H / 2); } return { l, r, b, t }; };
  function commit() { renderProps(); renderQuick(); update(); }
  function setSelection(its, primary) { msel = new Set(its.map(o => o.id)); sel = primary ? primary.id : (its.length ? its[its.length - 1].id : null); renderProps(); renderQuick(); drawPlan(); }
  function toggleSel(it) {
    const mem = groupMembers(it), all = mem.every(m => msel.has(m.id)), cur = selItems();
    if (all) setSelection(cur.filter(o => !mem.includes(o))); else setSelection([...cur.filter(o => !mem.includes(o)), ...mem], it);
  }
  function selectAll() { const its = cfg.items.filter(o => isMovable(o) && shown(o)); setSelection(its); toast(its.length + ' élément(s) sélectionné(s).'); }
  function deleteSel() { const its = selItems(); if (!its.length) return; const s = new Set(its); cfg.items = cfg.items.filter(o => !s.has(o)); sel = null; msel = new Set(); commit(); }
  function rotateSel() {
    const its = selItems().filter(o => o.type !== 'port'); if (!its.length) return;
    if (its.length === 1 && !its[0].g) { rotateItem(its[0]); return; }
    const mv = withAttached(its.filter(isMovable)), bb = bboxOf(mv), cx = (bb.l + bb.r) / 2, cy = (bb.b + bb.t) / 2;
    for (const o of mv) { const dx = o.cx - cx, dy = o.cy - cy; o.cx = cx - dy; o.cy = cy + dx; o.rot = (o.rot + 90) % 360; }
    commit();
  }
  function nudge(dx, dy) { const mv = withAttached(selItems().filter(isMovable)); for (const o of mv) { o.cx += dx; o.cy += dy; } const fx = $('#f-cx'), fy = $('#f-cy'), it = itemById(sel); if (it && fx && fy) { fx.value = it.cx; fy.value = it.cy; } update(); }
  function copySel(quiet) { const its = withAttached(selItems()); if (!its.length) return false; clip = JSON.parse(JSON.stringify(its)); pasteN = 0; if (!quiet) toast(its.length + ' élément(s) copié(s).'); return true; }
  function cutSel() { if (copySel(true)) { pasteN = -1; deleteSel(); toast('Coupé : colle avec Ctrl+V ou le menu.'); } }
  function pasteItems(arr, at, off) {
    if (!arr.length) return; const gmap = {}, made = [], mv = arr.filter(isMovable);
    const bb = mv.length ? bboxOf(mv) : { l: 0, r: 0, b: 0, t: 0 };
    const ox = at ? at[0] - (bb.l + bb.r) / 2 : off, oy = at ? at[1] - (bb.b + bb.t) / 2 : -off;
    for (const o of arr) {
      const c = JSON.parse(JSON.stringify(o)); c.id = newId(); c.name = uniqueName(c.name);
      if (c.g) c.g = gmap[c.g] || (gmap[c.g] = 'g' + newId());
      if (isWallItem(c)) c.p.pos += 12 * Math.max(1, off / 8 | 0 || 1); else { c.cx += ox; c.cy += oy; }
      cfg.items.push(c); made.push(c);
    }
    setSelection(made); update();
  }
  function pasteSel(at) { if (!clip.length) { toast('Rien à coller : copie d’abord.'); return; } pasteN++; pasteItems(clip, at, 8 * Math.max(pasteN, 0)); }
  function dupSel() { const its = withAttached(selItems()); if (its.length) pasteItems(JSON.parse(JSON.stringify(its)), null, 8); }
  function groupSel() { const its = selItems(); if (its.length < 2) return; const g = 'g' + newId(); its.forEach(o => { o.g = g; }); toast('Groupe créé : ils se déplacent ensemble.'); commit(); }
  function ungroupSel() { const its = selItems(); its.forEach(o => { delete o.g; }); toast('Groupe défait.'); commit(); }
  function alignSel(mode) {
    const its = selItems().filter(isMovable); if (its.length < 2) return;
    const bb = its.map(o => { const d = dims(o); return { o, l: o.cx - d.W / 2, r: o.cx + d.W / 2, b: o.cy - d.H / 2, t: o.cy + d.H / 2, w: d.W, h: d.H }; });
    const L = Math.min(...bb.map(x => x.l)), Rr = Math.max(...bb.map(x => x.r)), B = Math.min(...bb.map(x => x.b)), T = Math.max(...bb.map(x => x.t));
    const mv = new Map(), S = new Set(its);
    const put = (x, dx, dy) => { dx = Math.round(dx * 20) / 20; dy = Math.round(dy * 20) / 20; if (!dx && !dy) return; const g = x.o.type === 'rail' ? attached(x.o).filter(d => !S.has(d)) : []; x.o.cx += dx; x.o.cy += dy; g.forEach(d => { d.cx += dx; d.cy += dy; }); };
    if (mode === 'dh' || mode === 'dv') {
      if (its.length < 3) { toast('Il faut au moins 3 éléments pour répartir.'); return; }
      const h = mode === 'dh', a = bb.slice().sort((p, q) => h ? p.l - q.l : p.b - q.b), span = h ? Rr - L : T - B, tot = a.reduce((s, x) => s + (h ? x.w : x.h), 0), gap = (span - tot) / (a.length - 1);
      if (gap < 0) toast('Les éléments se chevauchent : l’espace entre eux sera négatif.');
      let pos = h ? L : B; for (const x of a) { if (h) put(x, pos - x.l, 0); else put(x, 0, pos - x.b); pos += (h ? x.w : x.h) + gap; }
    } else for (const x of bb) {
      if (mode === 'l') put(x, L - x.l, 0); else if (mode === 'cx') put(x, (L + Rr) / 2 - (x.l + x.r) / 2, 0); else if (mode === 'r') put(x, Rr - x.r, 0);
      else if (mode === 't') put(x, 0, T - x.t); else if (mode === 'm') put(x, 0, (B + T) / 2 - (x.b + x.t) / 2); else if (mode === 'b') put(x, 0, B - x.b);
    }
    commit();
  }
  function actionsFor(its) {
    const A = [], n = its.length, mov = its.filter(isMovable), one = n === 1 ? its[0] : null, hasG = its.some(o => o.g);
    A.push({ h: one ? (TYPES[one.type].label + ' · ' + one.name) : n + ' éléments' });
    if (one) {
      A.push({ l: 'Réglages…', fn: () => { if (step !== 4) setStep(2); setTab('items'); } });
      A.push({ l: 'Renommer…', fn: () => { const v = prompt('Nouveau nom', one.name); if (v && v.trim()) { one.name = v.trim().slice(0, 60); commit(); } } });
      if (one.type !== 'port') A.push({ l: 'Pivoter de 90°', k: 'R', fn: rotateSel });
      if (['label', 'image', 'symbol', 'hole'].includes(one.type) && !one.p.btn && !one.p.tactH && (one.p.face === 'couvercle' || one.p.face === 'dessous')) { const to = one.p.face === 'couvercle' ? 'dessous' : 'couvercle'; A.push({ l: 'Passer sur le ' + to, fn: () => { one.p.face = to; commit(); } }); }
    } else if (mov.length) A.push({ l: 'Pivoter l’ensemble', k: 'R', fn: rotateSel });
    A.push({ sep: 1 });
    A.push({ l: 'Dupliquer', k: 'Ctrl+D', fn: dupSel }, { l: 'Copier', k: 'Ctrl+C', fn: () => copySel() }, { l: 'Couper', k: 'Ctrl+X', fn: cutSel }, { l: 'Coller', k: 'Ctrl+V', dis: !clip.length, fn: () => pasteSel(ctxAt) });
    if (n > 1 || hasG) {
      A.push({ sep: 1 });
      if (n > 1 && !(hasG && new Set(its.map(o => o.g)).size === 1 && groupMembers(its[0]).length === n)) A.push({ l: 'Grouper', k: 'Ctrl+G', fn: groupSel });
      if (hasG) A.push({ l: 'Dégrouper', k: 'Ctrl+Maj+G', fn: ungroupSel });
    }
    if (mov.length > 1) {
      A.push({ h: 'Aligner' });
      A.push({ l: 'À gauche', fn: () => alignSel('l') }, { l: 'Centrer horizontalement', fn: () => alignSel('cx') }, { l: 'À droite', fn: () => alignSel('r') },
        { l: 'En haut', fn: () => alignSel('t') }, { l: 'Centrer verticalement', fn: () => alignSel('m') }, { l: 'En bas', fn: () => alignSel('b') });
      if (mov.length > 2) A.push({ l: 'Répartir horizontalement', fn: () => alignSel('dh') }, { l: 'Répartir verticalement', fn: () => alignSel('dv') });
    } else if (one && mov.length) {
      A.push({ h: 'Placer' });
      A.push({ l: 'Centrer ↔ dans la boîte', fn: () => $('#btnCenH').click() }, { l: 'Centrer ↕ dans la boîte', fn: () => $('#btnCenV').click() }, { l: 'Coller au bord le plus proche', fn: () => $('#btnWall').click() });
    }
    A.push({ sep: 1 }, { l: 'Supprimer', k: 'Suppr', danger: 1, fn: deleteSel });
    return A;
  }
  let ctxAt = null;
  const ctx = el('div'); ctx.id = 'ctx'; ctx.hidden = true; document.body.append(ctx);
  const sty = el('style'); sty.textContent = '#ctx{position:fixed;z-index:80;min-width:210px;max-width:280px;max-height:calc(100vh - 16px);overflow:auto;background:var(--panel);border:1px solid var(--line);border-radius:10px;box-shadow:0 12px 34px rgba(0,0,0,.55);padding:4px;font-size:13px}#ctx[hidden]{display:none}#ctx button{display:flex;width:100%;justify-content:space-between;gap:18px;align-items:center;text-align:left;background:none;border:0;color:var(--ink);padding:9px 12px;border-radius:7px;font:inherit;cursor:pointer}#ctx button:hover:not(:disabled){background:rgba(255,255,255,.1)}#ctx button:disabled{opacity:.4;cursor:default}#ctx button.danger{color:var(--bad)}#ctx .h{padding:7px 12px 3px;font-size:11px;color:var(--mut);text-transform:uppercase;letter-spacing:.04em}#ctx kbd{color:var(--mut);font:11px var(--mono)}#ctx hr{border:0;border-top:1px solid var(--line);margin:4px 2px}@media(max-width:800px){#ctx kbd{display:none}#ctx button{padding:12px}}.btn[aria-pressed=true]{background:var(--accent);color:#1a1205;border-color:var(--accent)}'; document.head.append(sty);
  function closeMenu() { ctx.hidden = true; ctx.textContent = ''; }
  function showMenu(A, x, y) {
    ctx.textContent = '';
    for (const a of A) {
      if (a.sep) { ctx.append(el('hr')); continue; }
      if (a.h) { ctx.append(el('div', 'h', a.h)); continue; }
      const b = el('button', a.danger ? 'danger' : null); b.type = 'button'; b.disabled = !!a.dis; b.append(el('span', null, a.l)); if (a.k) b.append(el('kbd', null, a.k));
      b.addEventListener('click', () => { closeMenu(); a.fn(); }); ctx.append(b);
    }
    ctx.hidden = false; const w = ctx.offsetWidth, h = ctx.offsetHeight;
    ctx.style.left = Math.max(6, Math.min(x, innerWidth - w - 6)) + 'px'; ctx.style.top = Math.max(6, Math.min(y, innerHeight - h - 6)) + 'px';
  }
  function openMenuAt(cx, cy, touch) {
    const r = planCv.getBoundingClientRect(), wx = (cx - r.left - view.ox) / view.s, wy = (view.oy - (cy - r.top)) / view.s, h = hitTest(wx, wy, touch ? 12 : 0);
    ctxAt = [wx, wy]; drag = null; pan = null; marq = null;
    if (h && !h.port) { if (!isSel(h.id)) select(h.id); showMenu(actionsFor(selItems()), cx, cy); }
    else if (h && h.port) { select(h.id); showMenu(actionsFor(selItems()), cx, cy); }
    else showMenu([{ h: 'Plan' }, { l: 'Coller ici', k: 'Ctrl+V', dis: !clip.length, fn: () => pasteSel(ctxAt) }, { l: 'Tout sélectionner', k: 'Ctrl+A', fn: selectAll }, { l: 'Désélectionner', k: 'Échap', fn: () => select(null) }, { l: 'Recadrer la vue', fn: () => { view.fit = true; drawPlan(); } }], cx, cy);
  }
  planCv.addEventListener('contextmenu', e => { e.preventDefault(); openMenuAt(e.clientX, e.clientY, e.pointerType === 'touch'); });
  document.addEventListener('pointerdown', e => { if (!ctx.hidden && !ctx.contains(e.target)) closeMenu(); }, true);
  window.addEventListener('resize', closeMenu); window.addEventListener('scroll', closeMenu, true);
  $('#qMore').addEventListener('click', e => { const its = selItems(); if (!its.length) return; const r = e.currentTarget.getBoundingClientRect(); ctxAt = null; showMenu(actionsFor(its), r.left, r.bottom + 4); e.stopPropagation(); });
  const bsel = $('#btnSel'); bsel.addEventListener('click', () => { selMode = !selMode; bsel.setAttribute('aria-pressed', selMode ? 'true' : 'false'); toast(selMode ? 'Sélection multiple : touche les éléments, ou trace un cadre sur le plan.' : 'Sélection multiple désactivée.'); });
  let lpT = null, lpXY = null; const clearLP = () => { clearTimeout(lpT); lpT = null; };
  function multiPanel(host, its) {
    host.append(el('p', 'hint', its.length + ' éléments sélectionnés. Glisse l’un d’eux pour tout déplacer ; clic droit ou appui long pour le menu.'));
    let box = null;
    for (const a of actionsFor(its)) {
      if (a.sep) continue;
      if (a.h) { host.append(el('h3', null, a.h)); box = el('div', 'cat-list'); host.append(box); continue; }
      if (a.dis) continue; const b = el('button', 'chip' + (a.danger ? ' danger' : ''), a.l); b.type = 'button'; b.style.setProperty('--c', a.danger ? '#ef6a5e' : '#93aac0'); b.addEventListener('click', a.fn); (box || host).append(b);
    }
    host.append(el('h3', null, 'Éléments')); const lst = el('div', 'cat-list'); host.append(lst);
    for (const o of its) { const b = el('button', 'chip', o.name + (o.g ? ' ⛓' : '')); b.type = 'button'; b.style.setProperty('--c', TYPES[o.type].color); b.addEventListener('click', () => { msel = new Set([o.id]); sel = o.id; renderProps(); renderQuick(); drawPlan(); }); lst.append(b); }
  }
  function drawOverlay() {
    if (!pctx || !model) return; const c = pctx, r = planCv.getBoundingClientRect(), d = planCv.width / Math.max(1, r.width);
    c.setTransform(d, 0, 0, d, 0, 0);
    const S = (x, y) => [view.ox + x * view.s, view.oy - y * view.s], css = getComputedStyle(document.documentElement), acc = css.getPropertyValue('--accent').trim() || '#f3ae45';
    const gs = {}; for (const o of cfg.items) if (o.g && isMovable(o) && shown(o)) (gs[o.g] = gs[o.g] || []).push(o);
    for (const g of Object.values(gs)) { if (g.length < 2) continue; const b = bboxOf(g), a = S(b.l - 2, b.t + 2), z = S(b.r + 2, b.b - 2), on = g.some(o => isSel(o.id)); c.save(); c.setLineDash([2, 4]); c.lineWidth = on ? 1.6 : 1; c.strokeStyle = on ? acc : 'rgba(255,255,255,.35)'; c.strokeRect(a[0], a[1], z[0] - a[0], z[1] - a[1]); c.setLineDash([]); c.fillStyle = on ? acc : 'rgba(255,255,255,.5)'; c.font = '10px sans-serif'; c.textBaseline = 'bottom'; c.fillText('groupe', a[0] + 2, a[1] - 1); c.restore(); }
    const its = selItems().filter(isMovable);
    if (its.length > 1) { const b = bboxOf(its), a = S(b.l - 4, b.t + 4), z = S(b.r + 4, b.b - 4); c.save(); c.lineWidth = 1.5; c.strokeStyle = acc; c.setLineDash([9, 4]); c.strokeRect(a[0], a[1], z[0] - a[0], z[1] - a[1]); c.restore(); }
    if (marq) { const a = S(marq.x0, marq.y0), z = S(marq.x1, marq.y1); c.save(); c.fillStyle = 'rgba(243,174,69,.12)'; c.strokeStyle = acc; c.lineWidth = 1; c.setLineDash([5, 3]); c.fillRect(a[0], a[1], z[0] - a[0], z[1] - a[1]); c.strokeRect(a[0], a[1], z[0] - a[0], z[1] - a[1]); c.restore(); }
  }
  function endMarquee() {
    const m = marq; marq = null; const x0 = Math.min(m.x0, m.x1), x1 = Math.max(m.x0, m.x1), y0 = Math.min(m.y0, m.y1), y1 = Math.max(m.y0, m.y1);
    if ((x1 - x0) * view.s < 4 && (y1 - y0) * view.s < 4) { if (!m.add) select(null); else drawPlan(); return; }
    const hit = cfg.items.filter(o => { if (!isMovable(o) || !shown(o)) return false; const d = dims(o); return o.cx + d.W / 2 >= x0 && o.cx - d.W / 2 <= x1 && o.cy + d.H / 2 >= y0 && o.cy - d.H / 2 <= y1; });
    const all = new Set(); for (const o of hit) for (const g of groupMembers(o)) all.add(g);
    const base = m.add ? selItems() : []; setSelection([...new Set([...base, ...all])]);
  }
  const ptrs = new Map(); let pinch = null;
  const two = () => { const [a, b] = [...ptrs.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; };
  planCv.addEventListener('pointerdown', e => {
    planCv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) {
      drag = null; pan = null; const t = two(), r = planCv.getBoundingClientRect(); view.fit = false;
      pinch = { d0: t.d, s0: view.s, wx: (t.mx - r.left - view.ox) / view.s, wy: (view.oy - (t.my - r.top)) / view.s }; return;
    }
    if (ptrs.size > 2) return;
    if (e.button === 2) return;
    closeMenu();
    const [x, y] = planPt(e), h = hitTest(x, y, e.pointerType === 'touch' ? 12 : 0), multi = e.shiftKey || e.ctrlKey || e.metaKey || selMode;
    if (e.pointerType === 'touch') { lpXY = [e.clientX, e.clientY]; clearLP(); lpT = setTimeout(() => { lpT = null; if (ptrs.size === 1 && !(drag && drag.moved)) openMenuAt(lpXY[0], lpXY[1], true); }, 550); }
    if (h) {
      const it = itemById(h.id);
      if (multi && !h.port) { toggleSel(it); return; }
      if (e.altKey && !h.port) { msel = new Set([it.id]); sel = it.id; renderProps(); renderQuick(); drawPlan(); } else if (!msel.has(h.id)) select(h.id); else { sel = h.id; renderProps(); renderQuick(); drawPlan(); }
      if (h.port) drag = { id: h.id, port: true };
      else { const mv = isMovable(it) ? withAttached(selItems().filter(isMovable)).filter(o => o !== it) : []; drag = { id: h.id, dx: x - it.cx, dy: y - it.cy, group: mv, moved: false }; }
    } else if (multi) { marq = { x0: x, y0: y, x1: x, y1: y, add: e.shiftKey || e.ctrlKey || e.metaKey }; }
    else { select(null); pan = { x: e.clientX, y: e.clientY, ox: view.ox, oy: view.oy }; view.fit = false; }
  });
  planCv.addEventListener('pointermove', e => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (lpT && lpXY && Math.hypot(e.clientX - lpXY[0], e.clientY - lpXY[1]) > 7) clearLP();
    if (marq) { const p = planPt(e); marq.x1 = p[0]; marq.y1 = p[1]; drawPlan(); return; }
    if (pinch && ptrs.size >= 2) {
      const t = two(), r = planCv.getBoundingClientRect(), ns = Math.min(30, Math.max(0.5, pinch.s0 * t.d / Math.max(pinch.d0, 1)));
      view.s = ns; view.ox = t.mx - r.left - pinch.wx * ns; view.oy = t.my - r.top + pinch.wy * ns; drawPlan(); return;
    }
    if (drag) {
      const it = itemById(drag.id); if (!it) return; const [x, y] = planPt(e);
      if (drag.port) {
        if (!model) return;
        const bx = model.bx0, by = model.by0, d = { bas: Math.abs(y - by), haut: Math.abs(y - (by + model.Win)), gauche: Math.abs(x - bx), droite: Math.abs(x - (bx + model.Lin)) };
        const side = Object.keys(d).sort((a, b) => d[a] - d[b])[0];
        it.p.side = side; it.p.pos = Math.round((side === 'haut' || side === 'bas' ? x : y) * 2) / 2;
        const f = $('#f-pos'); if (f) f.value = it.p.pos; const s = $('#f-side'); if (s) s.value = side;
        update({ no3d: true }); drag.moved = true; return;
      }
      const [cx, cy] = snapMove(it, x - drag.dx, y - drag.dy, drag.group);
      const ddx = cx - it.cx, ddy = cy - it.cy; it.cx = cx; it.cy = cy;
      drag.group.forEach(g => { g.cx += ddx; g.cy += ddy; });
      const fx = $('#f-cx'), fy = $('#f-cy'); if (fx) fx.value = it.cx; if (fy) fy.value = it.cy;
      drag.moved = true; update({ no3d: true });
    } else if (pan) {
      view.ox = pan.ox + (e.clientX - pan.x); view.oy = pan.oy + (e.clientY - pan.y); drawPlan();
    }
  });
  const endDrag = e => {
    clearLP();
    if (e && e.pointerId !== undefined) ptrs.delete(e.pointerId);
    if (marq && e && e.type === 'pointerup') endMarquee(); else if (marq) { marq = null; drawPlan(); }
    if (ptrs.size < 2) pinch = null;
    if (ptrs.size === 0) { const had = drag && drag.moved; drag = null; pan = null; if (had) schedule3d(); }
  };
  planCv.addEventListener('pointerup', endDrag); planCv.addEventListener('pointercancel', endDrag);
  planCv.addEventListener('wheel', e => {
    e.preventDefault(); const r = planCv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const f = Math.exp(-e.deltaY * 0.0015), ns = Math.min(30, Math.max(0.5, view.s * f));
    const wx = (px - view.ox) / view.s, wy = (view.oy - py) / view.s;
    view.s = ns; view.ox = px - wx * ns; view.oy = py + wy * ns; view.fit = false; drawPlan();
  }, { passive: false });
  planCv.addEventListener('dblclick', () => { view.fit = true; drawPlan(); });
  window.addEventListener('keydown', e => {
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z')) { goHist(-1); e.preventDefault(); return; }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y' || (e.shiftKey && (e.key === 'z' || e.key === 'Z')))) { goHist(1); e.preventDefault(); return; }
    const mod = e.ctrlKey || e.metaKey, k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (mod && k === 'a') { selectAll(); e.preventDefault(); return; }
    if (mod && k === 'c') { copySel(); e.preventDefault(); return; }
    if (mod && k === 'x') { cutSel(); e.preventDefault(); return; }
    if (mod && k === 'v') { pasteSel(null); e.preventDefault(); return; }
    if (mod && k === 'd') { dupSel(); e.preventDefault(); return; }
    if (mod && k === 'g') { if (e.shiftKey) ungroupSel(); else groupSel(); e.preventDefault(); return; }
    if (k === 'Escape') { closeMenu(); if (sel || msel.size) select(null); return; }
    const its = selItems(); if (!its.length || mod) return;
    if (k === 'r') { if (its.some(o => o.type !== 'port')) { rotateSel(); e.preventDefault(); } }
    else if (k === 'Delete' || k === 'Backspace') { deleteSel(); e.preventDefault(); }
    else if (k.startsWith('Arrow') && its.some(isMovable)) {
      const st = e.shiftKey ? 5 : 0.5; nudge(k === 'ArrowLeft' ? -st : k === 'ArrowRight' ? st : 0, k === 'ArrowUp' ? st : k === 'ArrowDown' ? -st : 0); e.preventDefault();
    }
  });
  $('#btnFit').addEventListener('click', () => { view.fit = true; drawPlan(); });

  // ---------- 3D (WebGL) ----------
  function m4mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
  function persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; }
  function lookAt(e, c, u) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    const o = new Float32Array(16); o[0] = xx; o[1] = yx; o[2] = zx; o[4] = xy; o[5] = yy; o[6] = zy; o[8] = xz; o[9] = yz; o[10] = zz;
    o[12] = -(xx * e[0] + xy * e[1] + xz * e[2]); o[13] = -(yx * e[0] + yy * e[1] + yz * e[2]); o[14] = -(zx * e[0] + zy * e[1] + zz * e[2]); o[15] = 1; return o;
  }
  function initGL() {
    const cv = $('#gl'); let gl = null;
    try { gl = cv.getContext('webgl', { antialias: true }) || cv.getContext('experimental-webgl'); } catch (e) { gl = null; }
    if (!gl) { $('#glmsg').hidden = false; return; }
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec3 aP; attribute float aN; uniform mat4 uM; uniform vec3 uO; varying float vN; void main(){vN=aN; gl_Position=uM*vec4(aP+uO,1.0);}'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float; varying float vN; uniform vec3 uC; void main(){ vec3 n = vN<0.5?vec3(1.,0.,0.):vN<1.5?vec3(-1.,0.,0.):vN<2.5?vec3(0.,1.,0.):vN<3.5?vec3(0.,-1.,0.):vN<4.5?vec3(0.,0.,1.):vec3(0.,0.,-1.); float l=0.34+0.46*max(dot(n,normalize(vec3(-0.4,-0.7,0.9))),0.0)+0.22*max(dot(n,normalize(vec3(0.8,0.5,0.3))),0.0); gl_FragColor=vec4(uC*l,1.0);}'));
    gl.linkProgram(pr); gl.useProgram(pr);
    glw = { gl, cv, pr, aP: gl.getAttribLocation(pr, 'aP'), aN: gl.getAttribLocation(pr, 'aN'), uM: gl.getUniformLocation(pr, 'uM'), uO: gl.getUniformLocation(pr, 'uO'), uC: gl.getUniformLocation(pr, 'uC'), list: [] };
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
  }
  function hexRGB(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  function upload(mesh, color, kind) {
    const gl = glw.gl, n = mesh.code.length * 3, codes = new Float32Array(n);
    for (let t = 0; t < mesh.code.length; t++) { codes[t * 3] = codes[t * 3 + 1] = codes[t * 3 + 2] = mesh.code[t]; }
    const bp = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, mesh.pos, gl.STATIC_DRAW);
    const bn = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bn); gl.bufferData(gl.ARRAY_BUFFER, codes, gl.STATIC_DRAW);
    return { bp, bn, n, color: hexRGB(color), kind };
  }
  function freeList() { if (!glw) return; for (const m of glw.list) { glw.gl.deleteBuffer(m.bp); glw.gl.deleteBuffer(m.bn); } glw.list = []; }
  function draw3d() {
    if (!glw) return;
    const { gl, cv } = glw, d = window.devicePixelRatio || 1, r = cv.getBoundingClientRect();
    const w = Math.max(10, Math.round(r.width * d)), h = Math.max(10, Math.round(r.height * d));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    const bg = hexRGB(getComputedStyle(document.documentElement).getPropertyValue('--view').trim() || '#0b1722');
    gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!model) return;
    const tgt = [model.Lin / 2, model.Win / 2, model.H / 3];
    if (cam.fit) cam.dist = Math.hypot(model.Lin, model.Win, model.H) * 1.35;
    const e = [tgt[0] + cam.dist * Math.cos(cam.pitch) * Math.cos(cam.yaw), tgt[1] + cam.dist * Math.cos(cam.pitch) * Math.sin(cam.yaw), tgt[2] + cam.dist * Math.sin(cam.pitch)];
    const M = m4mul(persp(0.62, w / h, cam.dist * 0.05, cam.dist * 6), lookAt(e, tgt, [0, 0, 1]));
    gl.uniformMatrix4fv(glw.uM, false, M);
    gl.enableVertexAttribArray(glw.aP); gl.enableVertexAttribArray(glw.aN);
    for (const m of glw.list) {
      if (m.kind === 'lid' && mode3d === 'none') continue;
      if (m.kind === 'comp' && !showComps) continue;
      const off = m.kind === 'lid' ? (mode3d === 'explode' ? [0, 0, model.H * 0.9 + 25] : [0, 0, 0]) : [0, 0, 0];
      gl.uniform3fv(glw.uO, off); gl.uniform3fv(glw.uC, m.color);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.bp); gl.vertexAttribPointer(glw.aP, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.bn); gl.vertexAttribPointer(glw.aN, 1, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
  }
  function schedule3d() { clearTimeout(meshTimer); $('#busy').hidden = false; meshTimer = setTimeout(rebuild3d, 160); }
  function rebuild3d() {
    $('#busy').hidden = true;
    if (!model) { freeList(); draw3d(); return; }
    try {
      const t = performance.now();
      const bm = buildBase(model).mesh(), lm = buildLid(model).mesh();
      meshes = { base: bm, lid: lm, M: model };
      lastTris = [bm.code.length, lm.code.length];
      if (glw) {
        freeList();
        glw.list.push(upload(bm, css('--base'), 'base'));
        for (const b of previewBoxes(model)) glw.list.push(upload(boxMesh(b.b), b.color, 'comp'));
        glw.list.push(upload(lm, css('--lid'), 'lid'));
        draw3d();
      }
      renderInfo();
    } catch (e) { console.error(e); toast('Erreur de génération : ' + e.message); }
  }
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  (function orbit() {
    const cv = $('#gl'), pt = new Map(); let d = null, pin = null;
    const dist = () => { const [a, b] = [...pt.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]);
      if (pt.size === 2) { pin = { d0: dist(), dist0: cam.dist }; d = null; }
      else if (pt.size === 1) d = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch };
    });
    cv.addEventListener('pointermove', e => {
      if (pt.has(e.pointerId)) pt.set(e.pointerId, [e.clientX, e.clientY]);
      if (pin && pt.size >= 2) { cam.fit = false; cam.dist = Math.max(30, Math.min(2000, pin.dist0 * pin.d0 / Math.max(dist(), 1))); draw3d(); return; }
      if (!d) return; cam.yaw = d.yaw - (e.clientX - d.x) * 0.008; cam.pitch = Math.max(-0.2, Math.min(1.5, d.pitch + (e.clientY - d.y) * 0.008)); draw3d();
    });
    const up = e => { pt.delete(e.pointerId); if (pt.size < 2) pin = null; if (pt.size === 0) d = null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); cam.fit = false; cam.dist = Math.max(30, Math.min(2000, cam.dist * Math.exp(e.deltaY * 0.0012))); draw3d(); }, { passive: false });
    cv.addEventListener('dblclick', () => { cam.fit = true; cam.yaw = -0.9; cam.pitch = 0.62; draw3d(); });
  })();
  document.querySelectorAll('input[name="m3d"]').forEach(r => r.addEventListener('change', () => { mode3d = r.value; draw3d(); }));
  $('#showComps').addEventListener('change', e => { showComps = e.target.checked; draw3d(); });

  // ---------- export ----------
  async function saveFile(name, data) {
    let dl = null;
    try { if (typeof claude !== 'undefined' && claude && claude.use) dl = await claude.use('downloads'); } catch (e) { dl = null; }
    if (dl) {
      try { await dl.save({ filename: name, data }); toast('Fichier prêt : ' + name); }
      catch (e) { toast(e && e.code === 'declined' ? 'Enregistrement annulé.' : 'Enregistrement impossible : ' + ((e && e.message) || 'erreur')); }
      return;
    }
    const blob = data instanceof Blob ? data : new Blob([data]), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Téléchargement lancé : ' + name);
  }
  function readme(M) {
    const w = M.P.wall;
    return [
      'Coffret généré par le configurateur',
      '',
      `Intérieur : ${fmt(M.Lin)} x ${fmt(M.Win)} x ${fmt(M.H)} mm`,
      `Extérieur : ${fmt(M.Lin + 2 * w)} x ${fmt(M.Win + 2 * w)} x ${fmt(M.H + M.P.floor + M.P.lid)} mm`,
      '',
      'Fichiers : base.stl (fond + parois), couvercle.stl (déjà retourné, face visible sur le plateau), boutons.stl (capuchons des boutons poussoirs, à imprimer collerette sur le plateau), VERIF-composants-NE-PAS-IMPRIMER.stl (cartes et connecteurs aux bonnes positions, seulement pour vérifier l’ajustement : ne pas l’ouvrir dans Cura avec les autres, sinon Cura ne trouve pas de place), config.json (réglages), materiel.csv (liste du matériel), schema-cablage.svg (schéma de principe), prompt-claude.txt (à coller dans Claude pour générer le code).',
      'Impression : PETG ou ASA (le PLA ramollit vers 55 °C), 3 périmètres, hauteur de couche 0,2 mm, sans supports. Ouvre base.stl et couvercle.stl un par un dans Cura (une pièce par plateau si elles sont grandes).',
      (() => { const f = bedFit(M.P, M.Lin, M.Win); return f.fit === 'ok' ? '' : f.fit === 'diag' ? 'Plateau : tourne la base de 45° dans Cura pour qu’elle rentre.' : 'Plateau : la base est plus grande que ton plateau, elle ne peut pas s’imprimer en un morceau.'; })(),
      M.P.fix === 'insert' ? `Fermeture : ${M.bosses.length} inserts à chaud M3 (trou de ${M.P.insertD} mm, longueur ${M.P.insertL} mm) dans la base, vis M3 par le couvercle.` : `Fermeture : ${M.bosses.length} vis M3 autotaraudeuses (avant-trou ${M.P.pilot} mm dans la base).`,
      (M.decos || []).length ? 'Textes et images : préfère « Gravé » sur le couvercle et le dessous (face posée sur le plateau, sans supports). Un relief sur ces faces demande des supports.' : '',
      M.shape.kind !== 'rect' ? 'Forme du coffret : ' + ({ notch: 'en L ou en U', heart: 'cœur', star: 'étoile', circle: 'rond / ovale' }[M.shape.kind] || M.shape.kind) + '. Les contours courbes sont faits de marches de 0,5 mm : poncer légèrement si besoin.' : '',
      (M.holes || []).some(h => h.knock) || M.wins.some(w => w.knock) ? 'Pré-perçages : une fine membrane de 0,6 mm bouche le trou, avec un petit trou de centrage de 1,2 mm. Perce au diamètre voulu (scie cloche ou foret étagé) au moment de monter le presse-étoupe.' : '',
      M.P.railMode === 'screw' ? 'Rail DIN : rail métallique à visser sur le fond (trous carrés de 4,5 mm, ils servent aussi à fixer le coffret au mur).' : 'Rail DIN : profil TS35 imprimé dans le fond, vérifie que les appareils s’y clipsent avant de lancer toute la série.',
      'Les ouvertures sont rectangulaires. Vérifie les dimensions de tes composants au pied à coulisse avant d’imprimer.'
    ].join('\r\n');
  }
  async function downloadZip() {
    if (!model) { toast('Ajoute au moins un élément.'); return; }
    const btn = $('#btnZip'), btnHtml = btn.innerHTML; btn.disabled = true; btn.textContent = 'Génération…';
    await new Promise(r => setTimeout(r, 30));
    try {
      const M = model, bm = buildBase(M).mesh(), lm = buildLid(M).mesh(), enc = new TextEncoder();
      const zip = makeZip([
        { name: 'base.stl', data: new Uint8Array(stlBase(M, bm)) },
        { name: 'couvercle.stl', data: new Uint8Array(stlLid(M, lm)) },
        { name: 'VERIF-composants-NE-PAS-IMPRIMER.stl', data: new Uint8Array(stlComponents(M)) },
        ...(buttonCaps(M).length ? [{ name: 'boutons.stl', data: new Uint8Array(stlButtons(M)) }] : []),
        { name: 'config.json', data: enc.encode(JSON.stringify(cfg, null, 1)) },
        { name: 'LISEZMOI.txt', data: enc.encode(readme(M)) },
        { name: 'materiel.csv', data: enc.encode(bomCSV(buildBOM(cfg, M))) },
        { name: 'schema-cablage.svg', data: enc.encode(buildSVG(cfg, M)) },
        { name: 'prompt-claude.txt', data: enc.encode(buildPrompt(cfg, M, cfg.need)) }
      ]);
      await saveFile('coffret-stl.zip', new Blob([zip], { type: 'application/zip' }));
    } catch (e) { console.error(e); toast('Erreur de génération : ' + e.message); }
    btn.disabled = false; btn.innerHTML = btnHtml;
  }
  $('#btnZip').addEventListener('click', downloadZip);
  async function sendOne(kind) {
    if (!model) { toast('Ajoute au moins un élément.'); return; }
    const M = model, name = 'coffret-' + kind + '.stl';
    let data;
    try { data = kind === 'base' ? stlBase(M, buildBase(M).mesh()) : kind === 'couvercle' ? stlLid(M, buildLid(M).mesh()) : stlButtons(M); }
    catch (e) { console.error(e); toast('Erreur : ' + e.message); return; }
    let dl = null;
    try { if (typeof claude !== 'undefined' && claude && claude.use) dl = await claude.use('downloads'); } catch (e) { dl = null; }
    if (!dl) {   // page ouverte hors de claude.ai (fichier local, GitHub Pages…) : vrai .stl
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'model/stl' })); a.download = name;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast(name + ' téléchargé : clique-le pour l’ouvrir dans Cura.'); return;
    }
    // dans claude.ai, le .stl seul n'est pas autorisé au téléchargement : petit zip avec la seule pièce
    try {
      await dl.save({ filename: 'coffret-' + kind + '.zip', data: new Blob([makeZip([{ name, data: new Uint8Array(data) }])]) });
      toast('Ici, seuls les .zip sont autorisés : ouvre le zip et glisse ' + name + ' dans Cura.');
    } catch (e) { toast(e && e.code === 'declined' ? 'Enregistrement annulé.' : 'Enregistrement impossible : ' + ((e && e.message) || 'erreur')); }
  }
  $('#btnCura').addEventListener('click', e => {
    const r = e.currentTarget.getBoundingClientRect(), A = [{ h: 'Une pièce à la fois (STL)' }, { l: 'Base', fn: () => sendOne('base') }, { l: 'Couvercle', fn: () => sendOne('couvercle') }];
    if (model && buttonCaps(model).length) A.push({ l: 'Capuchons des boutons', fn: () => sendOne('boutons') });
    A.push({ sep: 1 }, { l: 'Ouverture automatique dans Cura ?', fn: () => alert('Dans claude.ai, le site n’autorise que les .zip : la pièce arrive seule dans un petit zip. Pour un vrai .stl qui s’ouvre tout seul, utilise la page hors de claude.ai (index.html en local ou sur GitHub Pages).\n\nPuis, une seule fois :\n1. Clique-droit sur un .stl dans l’Explorateur Windows → Ouvrir avec → UltiMaker Cura → « Toujours ».\n2. Dans Chrome, après un téléchargement de .stl : flèche du fichier dans la barre de téléchargements → « Toujours ouvrir les fichiers de ce type ».\nEnsuite chaque clic ici ouvre directement la pièce dans Cura.') });
    showMenu(A, Math.max(6, r.right - 240), r.bottom + 4); e.stopPropagation();
  });

  // ---------- configuration (JSON) ----------
  const modal = $('#modal'), ta = $('#cfgText');
  function openModal() { ta.value = JSON.stringify(cfg, null, 1); modal.hidden = false; ta.focus(); }
  $('#btnCfg').addEventListener('click', openModal);
  $('#mClose').addEventListener('click', () => { modal.hidden = true; });
  $('#mCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(ta.value); toast('Configuration copiée.'); } catch (e) { ta.select(); toast('Copie refusée : sélectionne le texte et copie-le à la main.'); } });
  $('#mSave').addEventListener('click', () => saveFile('coffret-config.json', ta.value));
  $('#mApply').addEventListener('click', () => {
    try { cfg = sanitizeImport(JSON.parse(ta.value)); sel = null; buildParams(); renderProps(); view.fit = true; update(); modal.hidden = true; toast('Configuration appliquée.'); }
    catch (e) { toast(e.message || 'JSON invalide.'); }
  });
  $('#mFile').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { ta.value = String(rd.result); toast('Fichier chargé : clique sur « Appliquer ».'); }; rd.readAsText(f); e.target.value = ''; });
  // ---------- outils ----------
  function moveBy(it, dx, dy) { const grp = isMovable(it) ? withAttached(groupMembers(it).filter(isMovable)) : withAttached([it]); grp.forEach(g => { g.cx += dx; g.cy += dy; }); if (!grp.includes(it)) { it.cx += dx; it.cy += dy; } }
  function selBox() { if (!model || !sel) return null; return model.placed.find(q => q.id === sel) || (model.decos || []).find(q => q.id === sel) || null; }
  $('#btnUndo').addEventListener('click', () => goHist(-1));
  $('#btnRedo').addEventListener('click', () => goHist(1));
  function setFaceView(v, quiet) {
    faceView = v;
    document.querySelectorAll('#faceTabs [data-fv]').forEach(o => o.classList.toggle('primary', o.dataset.fv === v));
    const cur = cfg.items.find(o => o.id === sel);
    if (cur && FLOATING.includes(cur.type) && faceView !== 'tout' && faceOf(cur) !== faceView) select(null);
    drawPlan();
    if (!quiet) toast(v === 'tout' ? 'Toutes les faces.' : 'Face « ' + ({ couvercle: 'Couvercle', dessous: 'Dessous', mur: 'Parois' }[v]) + ' » : seuls ses éléments sont modifiables, le reste est estompé.');
  }
  document.querySelectorAll('#faceTabs [data-fv]').forEach(b => b.addEventListener('click', () => setFaceView(b.dataset.fv)));
  $('#btnWall').addEventListener('click', () => {
    const q = selBox(); if (!q) { toast('Sélectionne d’abord un élément.'); return; }
    const m = model.P.margin, d = { gauche: q.x0, droite: model.Lin - q.x1, bas: q.y0, haut: model.Win - q.y1 };
    const side = Object.keys(d).sort((a, b) => d[a] - d[b])[0], it = q.it;
    if (side === 'gauche') moveBy(it, m - q.x0, 0); else if (side === 'droite') moveBy(it, model.Lin - m - q.x1, 0);
    else if (side === 'bas') moveBy(it, 0, m - q.y0); else moveBy(it, 0, model.Win - m - q.y1);
    renderProps(); update();
  });
  $('#btnCenH').addEventListener('click', () => { const q = selBox(); if (!q) { toast('Sélectionne d’abord un élément.'); return; } moveBy(q.it, model.Lin / 2 - (q.x0 + q.x1) / 2, 0); renderProps(); update(); });
  $('#btnCenV').addEventListener('click', () => { const q = selBox(); if (!q) { toast('Sélectionne d’abord un élément.'); return; } moveBy(q.it, 0, model.Win / 2 - (q.y0 + q.y1) / 2); renderProps(); update(); });
  let optRun = false;
  function runOpt(btnId, forceShape) {
    if (optRun || !model) { if (!model) toast('Ajoute des éléments avant d’optimiser.'); return; }
    const curved = ['heart', 'star', 'circle'].includes(cfg.p.shape);
    if (forceShape === 'auto') cfg.p.shape = 'auto';
    else if (!curved && cfg.p.shape !== 'rect') cfg.p.shape = 'rect';
    buildParams(); update({ noHist: true });
    optRun = true; const btn = $(btnId), old = btn.textContent, o = makeOptimizer(cfg, ['heart', 'star', 'circle'].includes(cfg.p.shape) ? 700 : 2000), a0 = model.shape.area, w0 = model.warns.length;
    (function loop() {
      const done = o.step(40); btn.textContent = 'Optimisation ' + Math.round(o.i / o.tries * 100) + ' %';
      if (!done) { setTimeout(loop, 0); return; }
      optRun = false; btn.textContent = old;
      if (o.best && o.apply()) {
        view.fit = true; renderProps(); update();
        const a1 = model.shape.area, g = Math.round((1 - a1 / a0) * 100);
        toast(model.warns.length < w0 ? 'Placement trouvé : ' + (w0 - model.warns.length) + ' problème(s) en moins.' : 'Surface : ' + fmt(a0 / 100) + ' → ' + fmt(a1 / 100) + ' cm² (' + (g > 0 ? '−' + g : '+' + (-g)) + ' %). Annuler le ramène avant.');
      } else { update(); toast('Le placement actuel est déjà le meilleur trouvé.'); }
    })();
  }
  $('#btnOpt').addEventListener('click', () => runOpt('#btnOpt'));
  $('#btnOptLU').addEventListener('click', () => runOpt('#btnOptLU', 'auto'));
  // ---------- modèles ----------
  function tplModular() {
    const rail = makeItem('rail', 'Rail DIN', { mods: 6 }, 70, 50, 0), items = [rail]; let k = 0;
    for (const [nm, n] of [['Différentiel 2P', 2], ['Disjoncteur 1', 1], ['Disjoncteur 2', 1], ['Disjoncteur 3', 1], ['Contacteur', 1]]) {
      const d = makeItem('din', nm, { n }, 0, 0, 0), a = railSlot(rail, d, k); d.cx = a[0]; d.cy = a[1]; k += n; items.push(d);
    }
    items.push(makeItem('socket', 'Prise 1', {}, 153, 26, 0), makeItem('socket', 'Prise 2', {}, 153, 74, 0),
      makeItem('port', 'Arrivée câble', { side: 'haut', pos: 60 }, 0, 0, 0), makeItem('port', 'Départ câble', { side: 'bas', pos: 60 }, 0, 0, 0));
    return { v: 1, p: defaultParams(), items };
  }
  function tplPower() {
    const conn = (lab, side, pos) => { for (const g of CATALOG) for (const e of g.entries) if (e.label.startsWith(lab)) { const it = makeItem('port', e.label, e.p, 0, 0, 0); it.p.side = side; it.p.pos = pos; return it; } };
    return { v: 1, p: defaultParams(), items: [
      makeItem('block', 'Alim 5 V HLK-PM01', { w: 34, d: 20, h: 15 }, 60, 22, 0), makeItem('wemos', 'Wemos D1 mini', {}, 18, 60, 0),
      conn('Entrée secteur', 'bas', 18), conn('Jack DC 5', 'haut', 60)] };
  }
  const TPL = [['Déco Noël', defaultCfg], ['Coffret modulaire', tplModular], ['Alim + connecteurs', tplPower], ['Vide', () => ({ v: 1, p: defaultParams(), items: [] })]];
  (function buildTpl() {
    const host = $('#tpls');
    for (const [lab, fn] of TPL) { const b = el('button', 'chip', lab); b.type = 'button'; b.style.setProperty('--c', '#f3ae45'); b.addEventListener('click', () => { cfg = fn(); sel = null; buildParams(); renderProps(); view.fit = true; update(); toast('Modèle « ' + lab + ' » chargé. Annuler te ramène avant.'); }); host.append(b); }
  })();


  // ---------- accueil ----------
  function tplFromLabels(list) {
    return () => { const save = cfg, ss = sel; building = true; cfg = { v: 1, p: defaultParams(), items: [] }; for (const [lab, n] of list) for (let k = 0; k < (n || 1); k++) { const en = catEntry(lab); if (en) addFromCatalog(en); } try { const o = makeOptimizer(cfg, 400); let g = 0; while (!o.step(80) && g++ < 400); o.apply(); } catch (e) { console.error(e); }
      const out = cfg; cfg = save; sel = ss; building = false; return out; };
  }
  const HOME_TPL = [
    ['🎄', 'Déco de Noël', 'Wemos D1 mini, relais, alim 5 V : piloter guirlandes et illuminations.', defaultCfg],
    ['🔌', 'Prises pilotées', 'Wemos, 3 relais, bloc de 3 prises à fleur, embase secteur avec fusible, Wago.', tplFromLabels([['Wemos D1 mini'], ['Relais CW-019', 3], ['Alim 5 V HLK-PM01'], ['Bloc de prises modulables (3 prises)'], ['Embase secteur C14 + fusible + interrupteur (AC-01A)'], ['Wago 221 – 5 pôles', 2]])],
    ['🔘', 'Boîtier de commande', 'Wemos et micro-switch avec capuchons imprimés, presse-étoupe.', tplFromLabels([['Wemos D1 mini'], ['Micro-switch 6×6×9,5 + capuchon captif', 3], ['Presse-étoupe PG7']])],
    ['🗄️', 'Coffret modulaire', 'Rail DIN avec appareils modulaires.', tplModular],
    ['⚡', 'Alim + connecteurs', 'Alimentation 5 V, entrée secteur et sorties.', tplPower]
  ];
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'à l’instant' : m < 60 ? 'il y a ' + m + ' min' : m < 1440 ? 'il y a ' + Math.round(m / 60) + ' h' : new Date(t).toLocaleDateString('fr-FR'); };
  function openProject(id, st) {
    const p = projects.find(x => x.id === id); if (!p) return;
    curId = id; saveProjects();
    try { cfg = cfgFromJSON(p.cfg, true); } catch (e) { cfg = defaultCfg(); }
    sel = null; msel = new Set(); hist = []; hpos = -1;
    buildParams(); renderProps(); renderQuick(); view.fit = true; cam.fit = true; update(); commitHist();
    $('#home').hidden = true; setStep(st || 1); setTab(st === 1 ? 'items' : 'plan'); showName();
  }
  function newProject(name, c, st) {
    const p = { id: uid(), name: name, updated: Date.now(), cfg: JSON.parse(JSON.stringify(c)) };
    projects.unshift(p); saveProjects(); openProject(p.id, st || 1);
  }
  const uniqueProjName = n => { let k = 1, s = n; while (projects.some(p => p.name === s)) s = n + ' (' + (++k) + ')'; return s; };
  function showName() { const p = curProj(); $('#projName').textContent = p ? p.name : 'Sans titre'; }
  function renameProj(p) { const v = prompt('Nom du projet', p.name); if (v && v.trim()) { p.name = v.trim().slice(0, 60); saveProjects(); showName(); } }
  function renderHome() {
    const h = $('#home'); h.textContent = ''; const w = el('div', 'wrap'); h.append(w);
    w.append(el('h1', null, 'Configurateur de coffret'), el('p', 'lead', 'Choisis tes composants, place-les, le boîtier imprimé en 3D se calcule autour. Tes projets sont enregistrés dans ce navigateur.'));
    const g = el('div', 'hgrid'); w.append(g);
    const card = (ic, t, d, fn, main) => { const b = el('button', 'hcard' + (main ? ' main' : '')); b.type = 'button'; b.append(el('div', 'ic', ic), el('b', null, t), el('span', null, d)); b.addEventListener('click', fn); g.append(b); };
    const cur = curProj();
    if (cur) card('▶', 'Continuer « ' + cur.name + ' »', 'Modifié ' + ago(cur.updated) + ' · ' + ((cur.cfg && cur.cfg.items) || []).length + ' éléments', () => openProject(cur.id, 2), true);
    card('＋', 'Nouveau projet', 'Un coffret vide : tu choisis tes composants pas à pas.', () => { const n = prompt('Nom du nouveau projet', uniqueProjName('Nouveau coffret')); if (n === null) return; newProject(n.trim() || 'Nouveau coffret', { v: 1, p: defaultParams(), items: [] }, 1); }, !cur);
    card('📂', 'Ouvrir un fichier', 'Un projet enregistré (.json) ou le config.json d’un export.', () => fi.click());
    const fi = el('input'); fi.type = 'file'; fi.accept = '.json,application/json'; fi.hidden = true; w.append(fi);
    fi.addEventListener('change', () => { const f = fi.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const c = sanitizeImport(JSON.parse(r.result)); newProject(uniqueProjName(f.name.replace(/\.json$/i, '')), c, 2); toast('Projet ouvert.'); } catch (e) { toast('Fichier illisible : ' + e.message); } }; r.readAsText(f); fi.value = ''; });
    w.append(el('h2', null, 'Partir d’un modèle'));
    const g2 = el('div', 'hgrid'); w.append(g2);
    for (const [ic, t, d, fn] of HOME_TPL) { const b = el('button', 'hcard'); b.type = 'button'; b.append(el('div', 'ic', ic), el('b', null, t), el('span', null, d)); b.addEventListener('click', () => { newProject(uniqueProjName(t), fn(), 2); toast('Modèle chargé : ajuste les éléments puis passe au boîtier.'); }); g2.append(b); }
    if (projects.length) {
      w.append(el('h2', null, 'Mes projets'));
      const l = el('div', 'plist'); w.append(l);
      for (const p of projects.slice().sort((a, b) => b.updated - a.updated)) {
        const r = el('div', 'prow'), nm = el('div', 'nm'); nm.append(el('b', null, p.name), el('span', null, ago(p.updated) + ' · ' + ((p.cfg && p.cfg.items) || []).length + ' éléments'));
        nm.addEventListener('click', () => openProject(p.id, 2));
        const bt = (t, fn, cls) => { const b = el('button', 'btn' + (cls ? ' ' + cls : ''), t); b.type = 'button'; b.addEventListener('click', fn); return b; };
        r.append(nm, bt('Ouvrir', () => openProject(p.id, 2)), bt('Renommer', () => { renameProj(p); renderHome(); }), bt('Dupliquer', () => { projects.unshift({ id: uid(), name: uniqueProjName(p.name + ' copie'), updated: Date.now(), cfg: JSON.parse(JSON.stringify(p.cfg)) }); saveProjects(); renderHome(); }),
          bt('Exporter', () => saveFile(p.name.replace(/[^\p{L}\p{N} ._-]/gu, '') + '.json', JSON.stringify(p.cfg, null, 1))),
          bt('Supprimer', () => { if (!confirm('Supprimer « ' + p.name + ' » ? C’est définitif.')) return; projects = projects.filter(x => x !== p); if (curId === p.id) curId = projects.length ? projects[0].id : null; saveProjects(); renderHome(); }, 'danger'));
        l.append(r);
      }
    }
  }
  function showHome() { persist(); renderHome(); $('#home').hidden = false; $('#home').scrollTop = 0; }
  $('#btnHome').addEventListener('click', showHome);
  $('#projName').addEventListener('click', () => { const p = curProj(); if (p) renameProj(p); });
  $('#projName').addEventListener('keydown', e => { if (e.key === 'Enter') { const p = curProj(); if (p) renameProj(p); } });

  // ---------- fin : téléchargements ----------
  function openFinish() {
    const f = $('#finish'), d = f.querySelector('.dialog'); d.textContent = '';
    d.append(el('h2', null, 'Ton coffret est prêt'));
    if (!model) { d.append(el('p', 'hint', 'Ajoute au moins un élément.')); }
    else {
      const M = model, w = M.P.wall, kv = el('div', 'kv'), bf = bedFit(M.P, M.Lin, M.Win);
      const add = (k, v) => kv.append(el('span', null, k), el('span', null, v));
      add('Extérieur', fmt(M.Lin + 2 * w) + ' × ' + fmt(M.Win + 2 * w) + ' × ' + fmt(M.H + M.P.floor + M.P.lid) + ' mm');
      add('Éléments', String(cfg.items.length)); add('Fermeture', M.bosses.length + ' vis M3');
      add('Plateau', bf.fit === 'ok' ? 'rentre sur ' + M.P.bedX + ' × ' + M.P.bedY : bf.fit === 'diag' ? 'tourner de 45°' : 'trop grand');
      d.append(kv);
      if (M.warns.length) { d.append(el('p', 'hint', 'À vérifier avant d’imprimer :')); const ul = el('ul'); for (const x of M.warns.slice(0, 8)) ul.append(el('li', null, x)); d.append(ul); }
      const dl = el('div', 'dl'), bt = (t, fn, cls) => { const b = el('button', 'btn' + (cls ? ' ' + cls : ''), t); b.type = 'button'; b.addEventListener('click', fn); dl.append(b); };
      bt('Tout (STL + matériel + câblage)', downloadZip, 'primary'); bt('Base seule', () => sendOne('base')); bt('Couvercle seul', () => sendOne('couvercle'));
      if (buttonCaps(M).length) bt('Capuchons des boutons', () => sendOne('boutons'));
      bt('Projet (.json)', () => { const p = curProj(); saveFile(((p && p.name) || 'coffret').replace(/[^\p{L}\p{N} ._-]/gu, '') + '.json', JSON.stringify(cfg, null, 1)); });
      d.append(dl, el('p', 'hint', 'Impression : PETG, sans supports. Base posée sur le fond, couvercle face visible sur le plateau.'));
    }
    const row = el('div', 'btnrow'), back = el('button', 'btn', 'Revenir aux réglages'), home = el('button', 'btn', 'Accueil');
    back.type = home.type = 'button'; back.addEventListener('click', () => { f.hidden = true; }); home.addEventListener('click', () => { f.hidden = true; showHome(); });
    row.append(back, home); d.append(row); f.hidden = false;
  }
  $('#finish').addEventListener('click', e => { if (e.target.id === 'finish') e.currentTarget.hidden = true; });

  // ---------- démarrage ----------
  buildCatalog(); buildParams(); renderProps(); renderQuick(); initGL(); setStep(1); setTab('plan');
  new ResizeObserver(() => { drawPlan(); draw3d(); }).observe(planCv);
  new ResizeObserver(() => draw3d()).observe($('#gl'));
  update();
  commitHist();
  showName(); renderHome(); $('#home').hidden = false;
  window.__coffret = { get cfg() { return cfg; }, get model() { return model; }, update, addFromCatalog, openProject, showHome, get projects() { return projects; } };
})();
// ==UI-END==
