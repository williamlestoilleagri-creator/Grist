/* Chronoscope — voyage dans le temps du territoire : comparaison de millésimes de photographies aériennes (rideau, loupe, fondu, côte à côte),
   inventaire diachronique (haies, bâti, boisements, zones humides) et récits narrés */
(function () {
  'use strict';
  const h = S.h;
  const db = S.db('chronoscope', ['recits', 'inventaire']);
  const W = (layer, fmt = 'image/png', style = 'normal') => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=${encodeURIComponent(style)}&FORMAT=${fmt}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;
  const IGN = '© IGN – Géoplateforme';
  let EPOQUES = Object.assign({
    'etatmajor': { nom: 'Carte d’état-major (1820-1866)', url: W('GEOGRAPHICALGRIDSYSTEMS.ETATMAJOR40', 'image/jpeg'), annee: 1840 },
    '1950': { nom: 'Photos aériennes 1950-1965', url: W('ORTHOIMAGERY.ORTHOPHOTOS.1950-1965', 'image/png', 'BDORTHOHISTORIQUE'), annee: 1958 },
    '1980': { nom: 'Photos aériennes 1980-1995', url: W('ORTHOIMAGERY.ORTHOPHOTOS.1980-1995', 'image/png'), annee: 1988 },
    '2000': { nom: 'Photos aériennes 2000-2005', url: W('ORTHOIMAGERY.ORTHOPHOTOS2000-2005', 'image/jpeg'), annee: 2003 },
    '2006': { nom: 'Photos aériennes 2006-2010', url: W('ORTHOIMAGERY.ORTHOPHOTOS2006-2010', 'image/jpeg'), annee: 2008 },
    '2011': { nom: 'Photos aériennes 2011-2015', url: W('ORTHOIMAGERY.ORTHOPHOTOS2011-2015', 'image/jpeg'), annee: 2013 },
    'actuel': { nom: 'Photos aériennes actuelles', url: W('ORTHOIMAGERY.ORTHOPHOTOS', 'image/jpeg'), annee: new Date().getFullYear() },
    'plan': { nom: 'Plan IGN actuel', url: W('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2'), annee: new Date().getFullYear() },
  }, S.load('chronoscope:epoques', {}));
  const CATS = { haies: ['Haies bocagères', '#18753c', 'ligne'], bati: ['Bâti / surfaces artificialisées', '#e1000f', 'zone'], bois: ['Boisements', '#3b7d23', 'zone'], humides: ['Zones humides / prairies', '#417dc4', 'zone'], chemins: ['Chemins / talus', '#a1673d', 'ligne'] };

  if (!S.load('chronoscope:init')) {
    S.save('chronoscope:init', 1);
    const ch = (titre, texte, lat, lon, z, avant = '1950', apres = 'actuel', mode = 'rideau') => ({ id: S.uid('c'), titre, texte, lat, lon, z, avant, apres, mode });
    db.save('recits', { titre: 'La Bretagne en 70 ans : bocage, villes et littoral', auteur: S.settings().entite, chapitres: [
      ch('Un regard d’oiseau sur 70 ans', 'Ces images aériennes, prises par l’IGN depuis les années 1950, racontent la transformation des paysages bretons. Faites glisser le rideau pour passer d’une époque à l’autre.', 48.15, -2.75, 9),
      ch('Le bocage avant le remembrement', 'Dans les années 1950, un maillage serré de haies et de talus entoure de petites parcelles. Le remembrement agricole va profondément agrandir le parcellaire.', 48.33, -1.25, 15),
      ch('L’étalement urbain autour de Rennes', 'Les communes de la première couronne rennaise se sont fortement urbanisées : lotissements, zones d’activités et rocades occupent d’anciennes terres agricoles.', 48.118, -1.6, 13),
      ch('Le littoral sous pression', 'Sur le littoral, l’urbanisation s’est étendue le long des côtes. La loi Littoral de 1986 encadre depuis l’aménagement de ces espaces.', 47.585, -3.08, 14),
      ch('Une ville reconstruite : Brest', 'Détruite pendant la Seconde Guerre mondiale, Brest est en pleine reconstruction sur les premières images : le nouveau plan en damier de la ville est clairement visible.', 48.39, -4.486, 15),
      ch('Et demain ?', 'Le programme Breizh Bocage et l’objectif de zéro artificialisation nette (ZAN) visent désormais à replanter des haies et à sobrement consommer l’espace. Utilisez l’onglet « Inventaire » pour mesurer vous-même ces évolutions.', 48.2, -2.9, 8, '1950', 'plan', 'fondu'),
    ] }, true);
  }

  document.head.append(h('style', {}, `
#chmap{position:absolute;inset:0;background:#ddd}
.ch-bar{position:absolute;top:0;bottom:0;width:4px;margin-left:-2px;background:#fff;box-shadow:0 0 6px rgba(0,0,0,.6);z-index:650;cursor:ew-resize}
.ch-bar::after{content:"⟷";position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:42px;height:42px;border-radius:50%;background:#000091;color:#fff;display:flex;align-items:center;justify-content:center;font-size:20px;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4)}
.ch-lbl{position:absolute;top:.75rem;z-index:640;background:rgba(0,0,145,.9);color:#fff;padding:.25rem .75rem;font-weight:700;font-size:.875rem;pointer-events:none}
.ch-lbl.l{left:3.5rem}.ch-lbl.r{right:.75rem;background:rgba(22,22,22,.85)}
.ch-loupe{position:absolute;z-index:645;border:4px solid #fff;border-radius:50%;box-shadow:0 0 0 2px #000091,0 6px 18px rgba(0,0,0,.4);pointer-events:none;transform:translate(-50%,-50%)}
.ch-story{position:absolute;left:1rem;bottom:1.5rem;z-index:700;width:min(30rem,calc(100% - 2rem));background:var(--background-default-grey);box-shadow:0 6px 24px rgba(0,0,0,.35);border-left:6px solid #000091;padding:1rem 1.25rem}
.ch-story h2{font-size:1.25rem;margin:0 0 .5rem}
.ch-story .yr{font-size:.75rem;font-weight:700;color:var(--text-action-high-blue-france);text-transform:uppercase;letter-spacing:.05em}
.ch-dual{position:absolute;inset:0;display:grid;grid-template-columns:1fr 1fr;gap:3px;background:#fff}
.ch-dual>div{position:relative}
.ch-inv td,.ch-inv th{font-size:.8rem}
`));
  S.init({ titre: 'Chronoscope', sousTitre: 'Le territoire d’hier à aujourd’hui', full: true, db, nav: [{ id: 'explorer', label: 'Comparer' }, { id: 'recits', label: 'Récits' }, { id: 'inventaire', label: 'Inventaire diachronique' }],
    render(r, p, v) { cleanup(); S.clear(v); if (r === 'recits' && !p[0]) { document.body.classList.remove('s-fullpage'); const c = h('div', { class: 'fr-container fr-py-4w' }); v.append(c); return recits(c); } document.body.classList.add('s-fullpage'); comparer(v, r, p[0]); } });

  let cleanups = [];
  const cleanup = () => { cleanups.forEach((f) => f()); cleanups = []; speechSynthesis?.cancel(); };

  /* ================= Comparateur ================= */
  function comparer(v, route, recitId) {
    const st = Object.assign({ avant: '1950', apres: 'actuel', mode: 'rideau', pos: 0.5, opa: 0.5, lat: 48.33, lon: -1.25, z: 14, cat: 'haies', dessin: false }, S.load('chronoscope:etat', {}));
    const hp = new URLSearchParams(location.hash.split('?')[1] || ''); if (hp.get('lat')) Object.assign(st, { lat: +hp.get('lat'), lon: +hp.get('lon'), z: +hp.get('z') || 15, avant: hp.get('avant') || st.avant, apres: hp.get('apres') || st.apres });
    const sauver = () => S.save('chronoscope:etat', st);
    const side = h('div', { class: 's-side' });
    const mapEl = h('div', { id: 'chmap' });
    const center = h('div', { class: 's-center' }, mapEl);
    v.append(h('div', { class: 's-work' }, side, center));
    const map = L.map(mapEl, { zoomControl: true }).setView([st.lat, st.lon], st.z);
    cleanups.push(() => { try { map.stop(); if (map2) map2.remove(); map.remove(); } catch (e) { /* déjà détruite */ } });
    L.control.scale({ imperial: false }).addTo(map);
    map.createPane('avant'); map.getPane('avant').style.zIndex = 250;
    let lApres, lAvant, map2 = null, syncFn = null;
    const lbl1 = h('div', { class: 'ch-lbl l' }), lbl2 = h('div', { class: 'ch-lbl r' });
    const bar = h('div', { class: 'ch-bar', title: 'Faire glisser', role: 'slider', 'aria-label': 'Position du rideau', tabindex: '0' });
    const loupe = h('div', { class: 'ch-loupe', hidden: true });
    center.append(lbl1, lbl2, bar, loupe);
    const tl = (k, pane) => { const e = EPOQUES[k]; return L.tileLayer(e.url, { attribution: IGN, maxZoom: 20, maxNativeZoom: 18, pane: pane || 'tilePane' }); };
    function couches() {
      if (lApres) map.removeLayer(lApres); if (lAvant) map.removeLayer(lAvant);
      lApres = tl(st.apres).addTo(map); lAvant = tl(st.avant, 'avant').addTo(map);
      lbl1.textContent = EPOQUES[st.avant].nom; lbl2.textContent = EPOQUES[st.apres].nom;
      if (map2) { map2.eachLayer((l) => l instanceof L.TileLayer && map2.removeLayer(l)); tl(st.apres).addTo(map2); }
      clip();
    }
    let souris = null;
    function clip() {
      const pane = map.getPane('avant'); const size = map.getSize();
      const nw = map.containerPointToLayerPoint([0, 0]), se = map.containerPointToLayerPoint(size);
      pane.style.opacity = st.mode === 'fondu' ? st.opa : 1;
      bar.hidden = st.mode !== 'rideau'; loupe.hidden = st.mode !== 'loupe' || !souris;
      lbl2.hidden = st.mode === 'loupe' || st.mode === 'fondu' ? false : false;
      if (st.mode === 'rideau') { const x = map.containerPointToLayerPoint([st.pos * size.x, 0]).x; pane.style.clipPath = `polygon(${nw.x}px ${nw.y}px, ${x}px ${nw.y}px, ${x}px ${se.y}px, ${nw.x}px ${se.y}px)`; bar.style.left = st.pos * 100 + '%'; }
      else if (st.mode === 'loupe') { if (!souris) { pane.style.clipPath = 'circle(0px at 0 0)'; return; } const p = map.containerPointToLayerPoint(souris); pane.style.clipPath = `circle(130px at ${p.x}px ${p.y}px)`; Object.assign(loupe.style, { left: souris.x + 'px', top: souris.y + 'px', width: '268px', height: '268px' }); }
      else pane.style.clipPath = 'none';
      if (st.mode === 'cote') pane.style.clipPath = 'circle(0px at 0 0)';
    }
    map.on('move zoom resize', clip);
    map.on('moveend', () => { const c = map.getCenter(); Object.assign(st, { lat: c.lat, lon: c.lng, z: map.getZoom() }); sauver(); });
    map.on('mousemove', (e) => { if (st.mode === 'loupe') { souris = e.containerPoint; clip(); } });
    map.on('mouseout', () => { if (st.mode === 'loupe') { souris = null; clip(); } });
    // Rideau
    const drag = (e) => { const r = center.getBoundingClientRect(); st.pos = Math.min(0.98, Math.max(0.02, (e.clientX - r.left) / r.width)); clip(); };
    bar.addEventListener('pointerdown', (e) => { e.stopPropagation(); bar.setPointerCapture(e.pointerId); map.dragging.disable(); const up = () => { bar.removeEventListener('pointermove', drag); bar.removeEventListener('pointerup', up); map.dragging.enable(); sauver(); }; bar.addEventListener('pointermove', drag); bar.addEventListener('pointerup', up); });
    bar.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') st.pos = Math.max(0.02, st.pos - 0.05); if (e.key === 'ArrowRight') st.pos = Math.min(0.98, st.pos + 0.05); clip(); });
    // Côte à côte
    function setMode(m) {
      st.mode = m; sauver();
      if (m === 'cote' && !map2) {
        mapEl.style.right = '50%'; const el2 = h('div', { style: 'position:absolute;top:0;bottom:0;right:0;left:calc(50% + 3px)' }); center.append(el2);
        map2 = L.map(el2, { zoomControl: false, attributionControl: false }).setView(map.getCenter(), map.getZoom()); tl(st.apres).addTo(map2);
        let lock = false; const sync = (a, b) => () => { if (lock) return; lock = true; b.setView(a.getCenter(), a.getZoom(), { animate: false }); lock = false; };
        syncFn = sync(map, map2); map.on('move', syncFn); map2.on('move', sync(map2, map));
        map.getPane('avant').style.clipPath = 'none'; lApres.setOpacity(0);
        lbl2.style.right = '.75rem'; setTimeout(() => { map.invalidateSize(); map2.invalidateSize(); }, 50);
      } else if (m !== 'cote' && map2) { map.off('move', syncFn); map2.remove(); map2 = null; center.querySelectorAll('div[style*="calc(50% + 3px)"]').forEach((x) => x.remove()); mapEl.style.right = '0'; lApres.setOpacity(1); setTimeout(() => map.invalidateSize(), 50); }
      clip(); drawSide();
    }

    /* Inventaire : dessin sur l'époque affichée */
    const inv = L.layerGroup().addTo(map);
    let tmp = null, pts = [];
    const drawInv = () => { inv.clearLayers(); db.list('inventaire').forEach((o) => { const [, col, geo] = CATS[o.cat]; const ll = o.coords.map(([a, b]) => [b, a]); const style = { color: col, weight: 4, fillOpacity: 0.25, dashArray: o.epoque === st.avant ? '6 6' : null }; const l = geo === 'ligne' ? L.polyline(ll, style) : L.polygon(ll, style); l.bindTooltip(`${CATS[o.cat][0]} — ${EPOQUES[o.epoque]?.nom || o.epoque}<br>${o.mesure}`); l.on('contextmenu', async () => { if (await S.confirm('Supprimer ce tracé ?')) { db.remove('inventaire', o.id); drawInv(); drawSide(); } }); inv.addLayer(l); }); };
    const longueur = (ll) => ll.reduce((s, p, i) => (i ? s + L.latLng(ll[i - 1]).distanceTo(p) : 0), 0);
    const surface = (ll) => { const R = 6378137, r = Math.PI / 180; let a = 0; for (let i = 0; i < ll.length; i++) { const p1 = ll[i], p2 = ll[(i + 1) % ll.length]; a += (p2[1] - p1[1]) * r * (2 + Math.sin(p1[0] * r) + Math.sin(p2[0] * r)); } return Math.abs((a * R * R) / 2); };
    map.on('click', (e) => { if (!st.dessin) return; pts.push([e.latlng.lat, e.latlng.lng]); if (tmp) map.removeLayer(tmp); tmp = (CATS[st.cat][2] === 'ligne' ? L.polyline(pts, { color: CATS[st.cat][1], dashArray: '4' }) : L.polygon(pts, { color: CATS[st.cat][1], dashArray: '4' })).addTo(map); });
    map.on('dblclick', (e) => {
      if (!st.dessin) return; L.DomEvent.stop(e);
      const P = pts.filter((p, i) => !i || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]); pts = []; if (tmp) { map.removeLayer(tmp); tmp = null; }
      const ligne = CATS[st.cat][2] === 'ligne'; if (P.length < (ligne ? 2 : 3)) return;
      const ep = st.cible === 'avant' ? st.avant : st.apres;
      const val = ligne ? longueur(P) : surface(P);
      db.save('inventaire', { cat: st.cat, epoque: ep, coords: P.map(([a, b]) => [b, a]), valeur: val, mesure: ligne ? (val > 1000 ? (val / 1000).toFixed(2) + ' km' : Math.round(val) + ' m') : (val / 10000).toFixed(2) + ' ha' });
      drawInv(); drawSide();
    });
    const outilDessin = (on) => { st.dessin = on; map.doubleClickZoom[on ? 'disable' : 'enable'](); mapEl.style.cursor = on ? 'crosshair' : ''; drawSide(); };

    /* Panneau */
    function bilan() {
      const o = db.list('inventaire'); const eps = [...new Set(o.map((x) => x.epoque))].sort((a, b) => (EPOQUES[a]?.annee || 0) - (EPOQUES[b]?.annee || 0));
      if (!o.length) return h('p', { class: 's-small s-mention' }, 'Aucun tracé. Choisissez une catégorie et une époque, puis tracez sur la carte (double-clic pour terminer, clic droit sur un tracé pour le supprimer).');
      return h('div', { class: 'fr-table ch-inv' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, ''), eps.map((e) => h('th', {}, EPOQUES[e]?.annee || e)), eps.length > 1 ? h('th', {}, 'Évol.') : null)),
        h('tbody', {}, Object.entries(CATS).filter(([k]) => o.some((x) => x.cat === k)).map(([k, [nom, , geo]]) => { const vals = eps.map((e) => o.filter((x) => x.cat === k && x.epoque === e).reduce((s, x) => s + x.valeur, 0)); const f = (x) => (geo === 'ligne' ? (x / 1000).toFixed(2) + ' km' : (x / 10000).toFixed(2) + ' ha'); const ev = vals.length > 1 && vals[0] ? Math.round(((vals[vals.length - 1] - vals[0]) / vals[0]) * 100) : null; return h('tr', {}, h('th', {}, nom), vals.map((x) => h('td', { class: 'num' }, f(x))), eps.length > 1 ? h('td', { class: 'num', style: ev < 0 ? 'color:var(--text-default-error)' : 'color:var(--text-default-success)' }, ev == null ? '—' : (ev > 0 ? '+' : '') + ev + ' %') : null); }))));
    }
    function drawSide() {
      const opts = Object.entries(EPOQUES).map(([k, e]) => ({ value: k, label: e.nom }));
      S.clear(side);
      S.add(side,
        h('p', { class: 's-sidetitle' }, 'Époques'),
        S.select('Avant (rideau gauche / loupe)', opts, st.avant, (k) => { st.avant = k; sauver(); couches(); drawInv(); }),
        S.select('Après', opts, st.apres, (k) => { st.apres = k; sauver(); couches(); drawInv(); }),
        S.btn('Inverser', () => { [st.avant, st.apres] = [st.apres, st.avant]; sauver(); couches(); drawSide(); }, 'fr-btn--sm fr-btn--tertiary', 'fr-icon-arrow-go-back-line'),
        S.btn('Autres millésimes (catalogue IGN)', catalogue, 'fr-btn--sm fr-btn--tertiary', 'fr-icon-search-line'),
        h('p', { class: 's-sidetitle fr-mt-2w' }, 'Mode de comparaison'),
        h('div', { class: 's-tags' }, [['rideau', 'Rideau'], ['loupe', 'Loupe'], ['fondu', 'Fondu'], ['cote', 'Côte à côte']].map(([k, l]) => h('button', { type: 'button', class: 'fr-tag', 'aria-pressed': String(st.mode === k), onclick: () => setMode(k) }, l))),
        st.mode === 'fondu' ? h('div', { class: 'fr-mt-1w' }, h('label', { class: 'fr-label s-small' }, 'Transparence de l’époque « avant »'), h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: st.opa, style: 'width:100%', oninput: (e) => { st.opa = +e.target.value; clip(); }, onchange: sauver })) : null,
        S.btn('Animation automatique', animer, 'fr-btn--sm fr-btn--secondary fr-mt-1w', 'fr-icon-play-circle-line'),
        h('p', { class: 's-sidetitle fr-mt-2w' }, 'Aller à'),
        (() => { const q = h('input', { class: 'fr-input', type: 'search', placeholder: 'Commune, adresse…' }); const r = h('div'); q.addEventListener('input', S.debounce(async () => { S.clear(r); if (q.value.length < 3) return; try { (await S.geocode(q.value, 5)).forEach((x) => r.append(h('button', { type: 'button', class: 'fr-link fr-link--sm', style: 'display:block;text-align:left', onclick: () => { map.setView([x.lat, x.lon], x.type === 'municipality' ? 14 : 17); S.clear(r); } }, x.label))); } catch (e) { r.textContent = e.message; } }, 300)); return h('div', {}, q, r); })(),
        h('p', { class: 's-sidetitle fr-mt-2w' }, 'Inventaire diachronique'),
        S.select('Je trace', Object.entries(CATS).map(([k, [l]]) => ({ value: k, label: l })), st.cat, (k) => { st.cat = k; sauver(); }),
        S.select('sur l’époque', [{ value: 'avant', label: EPOQUES[st.avant].nom }, { value: 'apres', label: EPOQUES[st.apres].nom }], st.cible || 'avant', (k) => { st.cible = k; sauver(); }),
        S.btn(st.dessin ? 'Terminer le traçage' : 'Tracer', () => outilDessin(!st.dessin), 'fr-btn--sm' + (st.dessin ? '' : ' fr-btn--secondary'), 'fr-icon-pencil-line'),
        bilan(),
        db.list('inventaire').length ? h('div', { class: 'fr-btns-group fr-btns-group--sm' }, S.btn('Exporter (GeoJSON)', () => S.download('inventaire-diachronique.geojson', JSON.stringify({ type: 'FeatureCollection', features: db.list('inventaire').map((o) => ({ type: 'Feature', geometry: { type: CATS[o.cat][2] === 'ligne' ? 'LineString' : 'Polygon', coordinates: CATS[o.cat][2] === 'ligne' ? o.coords : [[...o.coords, o.coords[0]]] }, properties: { categorie: CATS[o.cat][0], epoque: EPOQUES[o.epoque]?.nom, annee: EPOQUES[o.epoque]?.annee, mesure: o.mesure } })) })), 'fr-btn--sm fr-btn--tertiary', 'fr-icon-download-line'), S.btn('Effacer l’inventaire', async () => { if (await S.confirm('Effacer tous les tracés ?')) { db.setAll('inventaire', []); drawInv(); drawSide(); } }, 'fr-btn--sm fr-btn--tertiary', 'fr-icon-delete-line')) : null,
        h('p', { class: 's-sidetitle fr-mt-2w' }, 'Partager'),
        S.btn('Copier le lien de ce point de vue', () => { const c = map.getCenter(); navigator.clipboard?.writeText(location.href.split('#')[0] + `#/explorer?lat=${c.lat.toFixed(5)}&lon=${c.lng.toFixed(5)}&z=${map.getZoom()}&avant=${st.avant}&apres=${st.apres}`); S.toast('Lien copié', 'success'); }, 'fr-btn--sm fr-btn--tertiary', 'fr-icon-links-line'),
        S.btn('Ajouter ce point de vue à un récit', ajouterAuRecit, 'fr-btn--sm fr-btn--tertiary', 'fr-icon-add-line'));
    }
    async function catalogue() {
      const body = h('div', {}, h('p', {}, 'Lecture du catalogue de la Géoplateforme…'));
      const m = S.modal({ titre: 'Millésimes et cartes anciennes disponibles', body, taille: 'wide' });
      try {
        const r = await S.fetch('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetCapabilities', {}, { proxy: false });
        const doc = new DOMParser().parseFromString(await r.text(), 'text/xml');
        const ls = [...doc.getElementsByTagName('Layer')].map((l) => { const g = (t) => [...l.children].find((x) => x.localName === t)?.textContent || ''; const st2 = [...l.getElementsByTagName('*')].find((x) => x.localName === 'Style'); return { id: g('Identifier'), titre: g('Title'), format: g('Format') || 'image/png', style: st2 ? [...st2.children].find((x) => x.localName === 'Identifier')?.textContent || 'normal' : 'normal' }; }).filter((x) => /ORTHO|ETATMAJOR|CASSINI|SCAN|HISTO|1950|19\d\d|20\d\d/i.test(x.id + x.titre));
        S.add(S.clear(body), h('p', { class: 's-small' }, `${ls.length} couche(s) d’imagerie ou de cartes anciennes. Ajoutez celles qui couvrent votre territoire.`), S.table([{ key: 'titre', label: 'Couche', render: (x) => h('div', {}, x.titre, h('div', { class: 's-small s-mention' }, x.id)) }, { key: 'a', label: '', render: (x) => (EPOQUES[x.id] ? S.badge('Ajoutée', 'success') : S.btn('Ajouter', () => { const an = Number((x.id + x.titre).match(/(19|20)\d\d/)?.[0]) || 2000; const perso = S.load('chronoscope:epoques', {}); perso[x.id] = { nom: x.titre, url: W(x.id, x.format, x.style), annee: an }; S.save('chronoscope:epoques', perso); EPOQUES[x.id] = perso[x.id]; drawSide(); S.toast('Époque ajoutée', 'success'); }, 'fr-btn--sm fr-btn--secondary')) }], ls));
      } catch (e) { S.add(S.clear(body), S.alert('Catalogue indisponible', e.message, 'error')); }
      void m;
    }
    function animer() {
      if (st.mode !== 'rideau' && st.mode !== 'fondu') setMode('rideau');
      const t0 = performance.now();
      const step = (t) => { const k = (t - t0) / 4000; if (k > 1 || !document.body.contains(center)) { sauver(); return; } const x = 0.5 - 0.48 * Math.cos(k * Math.PI * 2); if (st.mode === 'rideau') st.pos = x; else st.opa = x; clip(); requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    async function ajouterAuRecit() {
      const rs = db.list('recits');
      const x = await S.formModal('Ajouter au récit', [{ name: 'recit', label: 'Récit', type: 'select', required: true, options: [...rs.map((r) => ({ value: r.id, label: r.titre })), { value: '_new', label: '+ Nouveau récit' }] }, { name: 'titre', label: 'Titre du chapitre', required: true }, { name: 'texte', label: 'Texte (lu à voix haute en présentation)', type: 'textarea', rows: 4 }]);
      if (!x) return;
      const r = x.recit === '_new' ? db.save('recits', { titre: 'Nouveau récit', auteur: S.me(), chapitres: [] }) : db.get('recits', x.recit);
      const c = map.getCenter();
      r.chapitres.push({ id: S.uid('c'), titre: x.titre, texte: x.texte, lat: c.lat, lon: c.lng, z: map.getZoom(), avant: st.avant, apres: st.apres, mode: st.mode === 'cote' ? 'rideau' : st.mode });
      db.save('recits', r); S.toast('Chapitre ajouté au récit « ' + r.titre + ' »', 'success');
    }

    /* Présentation d'un récit */
    if (route === 'presenter') {
      const r = db.get('recits', recitId);
      if (r && r.chapitres.length) {
        side.hidden = true; setTimeout(() => map.invalidateSize(), 50);
        let i = 0, narr = S.load('chronoscope:narration', true);
        const box = h('div', { class: 'ch-story', role: 'region', 'aria-live': 'polite' });
        center.append(box);
        const lire = (t) => { speechSynthesis?.cancel(); if (!narr || !('speechSynthesis' in window)) return; const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR'; u.rate = 1; const vv = speechSynthesis.getVoices().find((x) => x.lang?.startsWith('fr')); if (vv) u.voice = vv; speechSynthesis.speak(u); };
        const show = () => {
          const c = r.chapitres[i];
          Object.assign(st, { avant: c.avant, apres: c.apres, mode: c.mode || 'rideau', pos: 0.5, opa: 0.5 }); couches();
          map.flyTo([c.lat, c.lon], c.z, { duration: 2.5 });
          map.once('moveend', () => { if (st.mode === 'rideau' || st.mode === 'fondu') animer(); });
          S.add(S.clear(box), h('p', { class: 'yr' }, `${r.titre} · ${i + 1}/${r.chapitres.length} · ${EPOQUES[c.avant]?.annee || ''} ↔ ${EPOQUES[c.apres]?.annee || ''}`), h('h2', {}, c.titre), h('p', { class: 'fr-mb-2w' }, c.texte),
            h('div', { class: 'fr-btns-group fr-btns-group--inline-sm' },
              S.iconBtn('Précédent', 'fr-icon-arrow-left-s-line', () => { if (i > 0) { i--; show(); } }, 'fr-btn--secondary'),
              S.btn(i < r.chapitres.length - 1 ? 'Suivant' : 'Terminer', () => { if (i < r.chapitres.length - 1) { i++; show(); } else S.go('recits'); }, 'fr-btn--sm', 'fr-icon-arrow-right-line'),
              S.iconBtn(narr ? 'Couper la narration' : 'Activer la narration', 'fr-icon-volume-up-line', () => { narr = !narr; S.save('chronoscope:narration', narr); if (!narr) speechSynthesis?.cancel(); else lire(c.titre + '. ' + c.texte); }, narr ? 'fr-btn--tertiary' : 'fr-btn--tertiary-no-outline')));
          lire(c.titre + '. ' + c.texte);
        };
        document.addEventListener('keydown', function k(e) { if (!document.body.contains(box)) return document.removeEventListener('keydown', k); if (e.key === 'ArrowRight' && i < r.chapitres.length - 1) { i++; show(); } if (e.key === 'ArrowLeft' && i > 0) { i--; show(); } if (e.key === 'Escape') S.go('recits'); });
        setTimeout(show, 300);
      }
    }
    couches(); drawInv(); drawSide(); setTimeout(() => { map.invalidateSize(); clip(); }, 200);
  }

  /* ================= Récits ================= */
  function recits(c) {
    S.add(c, S.bar('Récits', S.btn('Nouveau récit', () => { const r = db.save('recits', { titre: 'Nouveau récit', auteur: S.me(), chapitres: [] }); editRecit(r); }, '', 'fr-icon-add-line')),
      h('p', {}, 'Un récit enchaîne des points de vue (lieu, époques comparées, texte). En présentation, la carte vole d’un lieu à l’autre, le rideau s’anime et le texte est lu à voix haute : idéal pour une réunion, un comité, une classe ou un stand. Pour ajouter un chapitre, placez-vous sur la carte puis « Ajouter ce point de vue à un récit ».'),
      h('div', { class: 's-grid' }, db.list('recits').map((r) => h('div', { class: 'fr-card' }, h('div', { class: 'fr-card__body' }, h('div', { class: 'fr-card__content' }, h('h2', { class: 'fr-card__title' }, r.titre), h('p', { class: 'fr-card__desc' }, `${r.chapitres.length} chapitre(s) · ${r.auteur || ''}`), h('div', { class: 'fr-card__start' }, h('p', { class: 'fr-card__detail' }, r.chapitres.map((x) => x.titre).join(' → ')))),
        h('div', { class: 'fr-card__footer' }, h('div', { class: 'fr-btns-group fr-btns-group--inline-sm' }, S.btn('Présenter', () => S.go('presenter/' + r.id), 'fr-btn--sm', 'fr-icon-play-circle-line'), S.btn('Modifier', () => editRecit(r), 'fr-btn--sm fr-btn--secondary'), S.btn('Exporter', () => S.download(S.slug(r.titre) + '.json', JSON.stringify(r, null, 2), 'application/json'), 'fr-btn--sm fr-btn--tertiary'))))))),
      S.btn('Importer un récit', async () => { const f = await S.pickFile('.json'); if (!f) return; const r = JSON.parse(await S.readText(f)); delete r.id; db.save('recits', r); S.refresh(); }, 'fr-btn--tertiary fr-mt-2w', 'fr-icon-upload-line'));
  }
  function editRecit(r) {
    const f = S.form([{ name: 'titre', label: 'Titre', required: true }, { name: 'auteur', label: 'Auteur' }], r);
    const list = h('div');
    const draw = () => S.add(S.clear(list), r.chapitres.map((c, i) => h('div', { class: 's-panel s-panel--alt', style: 'padding:.75rem;margin-bottom:.5rem' },
      h('div', { style: 'display:flex;gap:.5rem;align-items:center' }, h('strong', {}, i + 1), h('input', { class: 'fr-input', value: c.titre, 'aria-label': 'Titre du chapitre', oninput: (e) => { c.titre = e.target.value; } }), S.iconBtn('Monter', 'fr-icon-arrow-up-line', () => { if (i) { [r.chapitres[i - 1], r.chapitres[i]] = [c, r.chapitres[i - 1]]; draw(); } }), S.iconBtn('Supprimer', 'fr-icon-delete-line', () => { r.chapitres.splice(i, 1); draw(); })),
      h('textarea', { class: 'fr-input fr-mt-1w', rows: 2, 'aria-label': 'Texte', oninput: (e) => { c.texte = e.target.value; } }, c.texte || ''),
      h('p', { class: 's-small s-mention fr-mb-0' }, `${EPOQUES[c.avant]?.nom || c.avant} ↔ ${EPOQUES[c.apres]?.nom || c.apres} · ${c.mode} · zoom ${c.z}`))));
    draw();
    S.modal({ titre: 'Modifier le récit', taille: 'wide', body: h('div', {}, f.el, h('h2', { class: 'fr-h6' }, 'Chapitres'), list), actions: [{ label: 'Supprimer le récit', onClick: async () => { if (await S.confirm('Supprimer ce récit ?')) { db.remove('recits', r.id); S.refresh(); } } }, { label: 'Enregistrer', primary: true, onClick: () => { Object.assign(r, f.get()); db.save('recits', r); S.refresh(); } }] });
  }
})();
