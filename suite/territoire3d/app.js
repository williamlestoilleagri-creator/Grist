/* Territoire 3D — relief, photos aériennes, bâti 3D (BD TOPO), implantation de projets en volume, profil altimétrique, survols, jeu « Où suis-je ? » */
(function () {
  'use strict';
  const h = S.h;
  const db = S.db('territoire3d', ['projets', 'scores']);
  const GEOPF = (layer, fmt = 'image/png') => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=normal&FORMAT=${fmt}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;
  const DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
  const USAGES = { 'Résidentiel': '#c9cbe8', Agricole: '#b6d99a', Industriel: '#d9a679', Commercial: '#e5b4c8', 'Commercial et services': '#e5b4c8', Religieux: '#f5d76e', Sportif: '#8fd3c9', Annexe: '#d5d5d5', Indifférencié: '#bfbfbf' };
  const LIEUX = [['Pointe du Raz', 48.039, -4.739, 15.2, 60, -70], ['Mont Saint-Michel (baie)', 48.636, -1.511, 14.5, 60, 20], ['Rennes — centre', 48.111, -1.680, 16, 60, 30], ['Roc’h Trévezel (monts d’Arrée)', 48.411, -3.880, 13.5, 70, 160], ['Forêt de Paimpont', 48.020, -2.200, 13, 65, 0], ['Cap Fréhel', 48.684, -2.318, 15, 65, -40], ['Golfe du Morbihan', 47.590, -2.850, 12, 55, 10], ['Brest — rade', 48.380, -4.495, 13.5, 60, -20], ['Saint-Malo intra-muros', 48.649, -2.026, 16.2, 62, 40], ['Côte de granit rose', 48.826, -3.480, 14.5, 60, 200]];
  const COMMUNES = [['Rennes', 48.111, -1.680, '35'], ['Brest', 48.390, -4.486, '29'], ['Quimper', 47.996, -4.102, '29'], ['Lorient', 47.748, -3.370, '56'], ['Vannes', 47.658, -2.760, '56'], ['Saint-Brieuc', 48.514, -2.765, '22'], ['Saint-Malo', 48.649, -2.026, '35'], ['Fougères', 48.352, -1.199, '35'], ['Vitré', 48.124, -1.209, '35'], ['Redon', 47.652, -2.084, '35'], ['Dinan', 48.455, -2.050, '22'], ['Lannion', 48.732, -3.457, '22'], ['Morlaix', 48.578, -3.828, '29'], ['Guingamp', 48.562, -3.150, '22'], ['Pontivy', 48.068, -2.963, '56'], ['Carhaix-Plouguer', 48.276, -3.573, '29'], ['Concarneau', 47.875, -3.919, '29'], ['Douarnenez', 48.093, -4.329, '29'], ['Landerneau', 48.451, -4.249, '29'], ['Quimperlé', 47.873, -3.549, '29'], ['Auray', 47.668, -2.981, '56'], ['Ploërmel', 47.932, -2.397, '56'], ['Loudéac', 48.178, -2.754, '22'], ['Paimpol', 48.778, -3.049, '22'], ['Perros-Guirec', 48.815, -3.443, '22'], ['Carnac', 47.584, -3.078, '56'], ['Quiberon', 47.484, -3.120, '56'], ['Josselin', 47.954, -2.546, '56'], ['Paimpont', 48.019, -2.172, '35'], ['Combourg', 48.410, -1.751, '35'], ['Huelgoat', 48.364, -3.746, '29'], ['Roscoff', 48.726, -3.985, '29'], ['Locronan', 48.098, -4.209, '29'], ['Pont-Aven', 47.855, -3.747, '29'], ['Cancale', 48.676, -1.851, '35'], ['Erquy', 48.632, -2.464, '22'], ['Lamballe', 48.468, -2.517, '22'], ['Bain-de-Bretagne', 47.844, -1.682, '35'], ['Rostrenen', 48.235, -3.317, '22'], ['Le Palais (Belle-Île)', 47.346, -3.155, '56'], ['Crozon', 48.246, -4.490, '29'], ['Saint-Pol-de-Léon', 48.684, -3.985, '29']];
  const DEPTS = { 22: 'Côtes-d’Armor', 29: 'Finistère', 35: 'Ille-et-Vilaine', 56: 'Morbihan' };

  const style = (fond = 'ortho', labels = true) => ({
    version: 8,
    sources: {
      ortho: { type: 'raster', tiles: [GEOPF('ORTHOIMAGERY.ORTHOPHOTOS', 'image/jpeg')], tileSize: 256, maxzoom: 19, attribution: '© IGN – Géoplateforme' },
      plan: { type: 'raster', tiles: [GEOPF('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2')], tileSize: 256, maxzoom: 19, attribution: '© IGN – Géoplateforme' },
      osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19, attribution: '© OpenStreetMap' },
      dem: { type: 'raster-dem', tiles: [DEM], tileSize: 256, maxzoom: 14, encoding: 'terrarium', attribution: 'Relief : Mapzen Terrain Tiles' },
      dem2: { type: 'raster-dem', tiles: [DEM], tileSize: 256, maxzoom: 14, encoding: 'terrarium' },
    },
    layers: [
      { id: 'fond', type: 'raster', source: fond === 'plan' ? 'plan' : fond === 'osm' ? 'osm' : 'ortho' },
      { id: 'ombrage', type: 'hillshade', source: 'dem2', paint: { 'hillshade-exaggeration': 0.35, 'hillshade-shadow-color': '#2a2a40' } },
    ],
    sky: { 'sky-color': '#7fb2e5', 'horizon-color': '#dfeaf5', 'fog-color': '#eef3f8', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.5, 'fog-ground-blend': 0.6 },
    terrain: { source: 'dem', exaggeration: 1.5 },
  });

  document.head.append(h('style', {}, `
#t3d{position:absolute;inset:0}
.t3-panel{position:absolute;z-index:5;background:var(--background-default-grey);box-shadow:0 2px 10px rgba(0,0,18,.3);padding:.75rem 1rem}
.t3-prof{left:1rem;right:1rem;bottom:1rem;height:200px}
.t3-prof svg{width:100%;height:150px}
.t3-game-top{top:1rem;left:50%;transform:translateX(-50%);text-align:center;min-width:18rem}
.t3-mini{position:absolute;right:1rem;bottom:1rem;width:min(420px,45vw);height:min(340px,45vh);z-index:6;border:3px solid #000091;box-shadow:0 4px 18px rgba(0,0,0,.35);transition:all .25s}
.t3-mini:hover,.t3-mini.big{width:min(640px,70vw);height:min(500px,65vh)}
.t3-mini .maplibregl-canvas{cursor:crosshair}
.t3-big{font-size:2.5rem;font-weight:800;color:var(--text-action-high-blue-france);line-height:1}
.maplibregl-popup-content{font-family:Marianne,arial;font-size:.8rem;max-width:260px}
`));
  S.init({ titre: 'Territoire 3D', sousTitre: 'Relief, bâti, projets, jeu', full: true, db, nav: [{ id: 'explorer', label: 'Explorer en 3D' }, { id: 'jeu', label: 'Jeu « Où suis-je ? »' }, { id: 'projets', label: 'Projets en volume' }],
    render(r, p, v) { if (window.__t3map) { window.__t3map.remove(); window.__t3map = null; } if (window.__t3mini) { window.__t3mini.remove(); window.__t3mini = null; } S.clear(v); document.body.classList.toggle('s-fullpage', r !== 'projets'); if (r === 'projets') { const c = h('div', { class: 'fr-container fr-py-4w' }); v.append(c); return projetsListe(c); } (r === 'jeu' ? jeu : explorer)(v); } });

  /* ================= Explorer ================= */
  function explorer(v) {
    const side = h('div', { class: 's-side' });
    const mapEl = h('div', { id: 't3d' });
    const center = h('div', { class: 's-center' }, mapEl);
    v.append(h('div', { class: 's-work' }, side, center));
    const etat = S.load('territoire3d:vue', { lng: -2.9, lat: 48.2, z: 8, pitch: 55, bearing: 0, fond: 'ortho', exa: 1.5, bati: true });
    const map = new maplibregl.Map({ container: mapEl, style: style(etat.fond), center: [etat.lng, etat.lat], zoom: etat.z, pitch: etat.pitch, bearing: etat.bearing, maxPitch: 85, attributionControl: { compact: true } });
    window.__t3map = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    map.on('moveend', () => { const c = map.getCenter(); Object.assign(etat, { lng: c.lng, lat: c.lat, z: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() }); S.save('territoire3d:vue', etat); chargerBati(); });
    map.on('error', (e) => { if (e?.error?.message && !/Failed to fetch|AJAXError|NetworkError/i.test(e.error.message)) console.warn(e.error.message); });
    const status = h('div', { class: 's-small s-mention' });

    function couches() {
      if (!map.getSource('bati')) map.addSource('bati', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      if (!map.getLayer('bati')) map.addLayer({ id: 'bati', type: 'fill-extrusion', source: 'bati', minzoom: 14, paint: { 'fill-extrusion-color': ['coalesce', ['get', '_c'], '#d0d0e0'], 'fill-extrusion-height': ['get', '_h'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.92 } });
      if (!map.getSource('projets')) map.addSource('projets', { type: 'geojson', data: projetsGJ() });
      if (!map.getLayer('projets')) map.addLayer({ id: 'projets', type: 'fill-extrusion', source: 'projets', paint: { 'fill-extrusion-color': ['coalesce', ['get', 'couleur'], '#e1000f'], 'fill-extrusion-height': ['to-number', ['get', 'hauteur']], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.85 } });
      if (!map.getSource('trace')) map.addSource('trace', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      if (!map.getLayer('trace-l')) map.addLayer({ id: 'trace-l', type: 'line', source: 'trace', paint: { 'line-color': '#e1000f', 'line-width': 4 } });
      if (!map.getLayer('trace-p')) map.addLayer({ id: 'trace-p', type: 'circle', source: 'trace', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 5, 'circle-color': '#fff', 'circle-stroke-color': '#e1000f', 'circle-stroke-width': 2 } });
      map.setLayoutProperty('bati', 'visibility', etat.bati ? 'visible' : 'none');
      map.setTerrain({ source: 'dem', exaggeration: etat.exa });
    }
    map.on('load', () => { couches(); chargerBati(); });
    map.on('style.load', () => couches());

    let lastBbox = '';
    async function chargerBati() {
      if (!etat.bati || map.getZoom() < 14.5) { status.textContent = etat.bati ? 'Zoomez davantage pour afficher le bâti 3D (BD TOPO).' : ''; return; }
      const b = map.getBounds(); const key = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map((x) => x.toFixed(3)).join(',');
      if (key === lastBbox) return; lastBbox = key;
      status.textContent = 'Chargement du bâti…';
      const u = `https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:batiment&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326&COUNT=4000&BBOX=${b.getSouth()},${b.getWest()},${b.getNorth()},${b.getEast()},urn:ogc:def:crs:EPSG::4326`;
      try {
        const j = await S.fetchJSON(u, {}, { proxy: false });
        (j.features || []).forEach((f) => { const p = f.properties || {}; p._h = Number(p.hauteur) || (Number(p.nombre_d_etages) ? p.nombre_d_etages * 3 : 6); p._c = USAGES[p.usage_1] || '#d0d0e0'; });
        map.getSource('bati')?.setData(j);
        status.textContent = `${(j.features || []).length} bâtiment(s) — BD TOPO © IGN`;
      } catch (e) { status.textContent = 'Bâti 3D indisponible : ' + e.message; lastBbox = ''; }
    }
    map.on('click', 'bati', (e) => {
      if (mode) return;
      const p = e.features[0].properties;
      new maplibregl.Popup().setLngLat(e.lngLat).setHTML(`<strong>${S.esc(p.usage_1 || 'Bâtiment')}</strong>${p.usage_2 ? ' / ' + S.esc(p.usage_2) : ''}<br>Hauteur : ${p.hauteur ? Math.round(p.hauteur) + ' m' : 'non renseignée'}${p.nombre_d_etages ? '<br>Étages : ' + p.nombre_d_etages : ''}${p.date_d_apparition ? '<br>Apparition : ' + S.esc(p.date_d_apparition) : ''}${p.nature ? '<br>Nature : ' + S.esc(p.nature) : ''}`).addTo(map);
    });
    map.on('click', 'projets', (e) => { if (mode) return; const p = e.features[0].properties; new maplibregl.Popup().setLngLat(e.lngLat).setHTML(`<strong>${S.esc(p.nom)}</strong><br>Hauteur : ${p.hauteur} m<br>Emprise : ${Math.round(p.surface)} m²<br>Volume : ${Math.round(p.surface * p.hauteur)} m³`).addTo(map); });

    /* Outils : altitude, profil, implantation */
    let mode = null, pts = [];
    const alt = (ll) => { const z = map.queryTerrainElevation(ll); return z == null ? null : z / (map.getTerrain()?.exaggeration || 1); };
    const setTrace = () => map.getSource('trace')?.setData({ type: 'FeatureCollection', features: [...pts.map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: p } })), ...(pts.length > 1 ? [{ type: 'Feature', geometry: { type: mode === 'projet' && pts.length > 2 ? 'Polygon' : 'LineString', coordinates: mode === 'projet' && pts.length > 2 ? [[...pts, pts[0]]] : pts } }] : [])] });
    const outil = (m) => { mode = mode === m ? null : m; pts = []; setTrace(); profil.hidden = true; map.getCanvas().style.cursor = mode ? 'crosshair' : ''; map.doubleClickZoom[mode ? 'disable' : 'enable'](); aideOutil.textContent = { alt: 'Cliquez sur la carte pour connaître l’altitude.', profil: 'Cliquez pour tracer, double-clic pour obtenir le profil.', projet: 'Cliquez les angles de l’emprise, double-clic pour terminer.' }[mode] || ''; };
    map.on('click', (e) => {
      if (!mode) return;
      const ll = [e.lngLat.lng, e.lngLat.lat];
      if (mode === 'alt') { const a = alt(ll); new maplibregl.Popup().setLngLat(ll).setHTML(`Altitude ≈ <strong>${a == null ? '?' : Math.round(a) + ' m'}</strong><br>${ll[1].toFixed(5)}, ${ll[0].toFixed(5)}`).addTo(map); return; }
      pts.push(ll); setTrace();
    });
    map.on('dblclick', async (e) => {
      if (!mode || mode === 'alt') return; e.preventDefault();
      const P = pts.filter((p, i) => !i || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
      if (mode === 'profil' && P.length > 1) dessinerProfil(P);
      if (mode === 'projet' && P.length > 2) {
        const x = await S.formModal('Projet en volume', [{ name: 'nom', label: 'Nom', required: true, default: 'Hangar agricole' }, { name: 'hauteur', label: 'Hauteur (m)', type: 'number', required: true, default: 9 }, { name: 'couleur', label: 'Couleur', type: 'color', default: '#e1000f' }, { name: 'notes', label: 'Notes', type: 'textarea', rows: 2 }]);
        if (x) { const ring = [...P, P[0]]; db.save('projets', Object.assign(x, { hauteur: Number(x.hauteur), geometrie: { type: 'Polygon', coordinates: [ring] }, surface: aire(ring), centre: [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length] })); map.getSource('projets').setData(projetsGJ()); S.toast('Projet implanté', 'success'); }
        pts = []; setTrace();
      }
      if (mode === 'profil') mode = 'profil';
    });
    const profil = h('div', { class: 't3-panel t3-prof', hidden: true });
    center.append(profil);
    function dessinerProfil(P) {
      const N = 160; const seg = []; let tot = 0;
      for (let i = 1; i < P.length; i++) { const d = dist(P[i - 1], P[i]); seg.push(d); tot += d; }
      const samples = [];
      for (let k = 0; k <= N; k++) { let t = (k / N) * tot, i = 0; while (i < seg.length - 1 && t > seg[i]) { t -= seg[i]; i++; } const f = seg[i] ? t / seg[i] : 0; const p = [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]; samples.push([(k / N) * tot, alt(p)]); }
      const zs = samples.map((s) => s[1]).filter((z) => z != null);
      if (!zs.length) { S.toast('Altitudes indisponibles (relief non chargé)', 'warning'); return; }
      const zmin = Math.min(...zs), zmax = Math.max(...zs); let dplus = 0, dmoins = 0;
      for (let i = 1; i < samples.length; i++) { const d = (samples[i][1] ?? 0) - (samples[i - 1][1] ?? 0); if (d > 0) dplus += d; else dmoins -= d; }
      const W = 1000, H = 150, y = (z) => H - 10 - ((z - zmin) / Math.max(1, zmax - zmin)) * (H - 25), x = (d) => (d / tot) * W;
      const path = samples.map(([d, z], i) => `${i ? 'L' : 'M'}${x(d).toFixed(1)},${y(z ?? zmin).toFixed(1)}`).join(' ');
      profil.hidden = false;
      profil.innerHTML = `<div style="display:flex;justify-content:space-between;font-size:.8rem"><strong>Profil altimétrique</strong><span>Distance ${tot > 1000 ? (tot / 1000).toFixed(2) + ' km' : Math.round(tot) + ' m'} · Alt. ${Math.round(zmin)}–${Math.round(zmax)} m · D+ ${Math.round(dplus)} m · D− ${Math.round(dmoins)} m · Pente moy. ${((zmax - zmin) / tot * 100).toFixed(1)} %</span><button class="fr-btn fr-btn--sm fr-btn--tertiary-no-outline fr-icon-close-line" title="Fermer">Fermer</button></div><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Profil altimétrique"><path d="${path} L${W},${H} L0,${H} Z" fill="rgba(0,0,145,.15)"/><path d="${path}" fill="none" stroke="#000091" stroke-width="2" vector-effect="non-scaling-stroke"/><text x="4" y="12" font-size="11" fill="#666">${Math.round(zmax)} m</text><text x="4" y="${H - 2}" font-size="11" fill="#666">${Math.round(zmin)} m</text></svg>`;
      profil.querySelector('button').onclick = () => { profil.hidden = true; pts = []; setTrace(); };
    }

    /* Survol */
    let tourne = false;
    const rotation = () => { if (!tourne) return; map.rotateTo((map.getBearing() + 30) % 360, { duration: 6000, easing: (t) => t }); map.once('moveend', rotation); };

    const aideOutil = h('p', { class: 's-small', style: 'color:var(--text-action-high-blue-france)' });
    const q = h('input', { class: 'fr-input', type: 'search', placeholder: 'Adresse, commune, lieu…' });
    const res = h('div');
    q.addEventListener('input', S.debounce(async () => { S.clear(res); if (q.value.length < 3) return; try { (await S.geocode(q.value, 5)).forEach((r) => res.append(h('button', { type: 'button', class: 'fr-link fr-link--sm', style: 'display:block;text-align:left', onclick: () => { S.clear(res); q.value = r.label; map.flyTo({ center: [r.lon, r.lat], zoom: r.type === 'municipality' ? 14 : 17, pitch: 60, duration: 3500, essential: true }); } }, r.label))); } catch (e) { res.textContent = e.message; } }, 300));
    const exa = h('input', { type: 'range', min: 1, max: 4, step: 0.1, value: etat.exa, 'aria-label': 'Exagération du relief', oninput: (e) => { etat.exa = +e.target.value; map.setTerrain({ source: 'dem', exaggeration: etat.exa }); lbl.textContent = '× ' + etat.exa; } });
    const lbl = h('span', { class: 's-small' }, '× ' + etat.exa);
    S.add(side,
      h('p', { class: 's-sidetitle' }, 'Aller à'), q, res,
      h('div', { class: 's-tags fr-mt-1w' }, LIEUX.map(([n, la, lo, z, p, b]) => h('button', { type: 'button', class: 'fr-tag fr-tag--sm', onclick: () => map.flyTo({ center: [lo, la], zoom: z, pitch: p, bearing: b, duration: 5000, essential: true }) }, n))),
      h('p', { class: 's-sidetitle fr-mt-2w' }, 'Affichage'),
      S.select('Fond', [{ value: 'ortho', label: 'Photographies aériennes (IGN)' }, { value: 'plan', label: 'Plan IGN' }, { value: 'osm', label: 'OpenStreetMap' }], etat.fond, (f) => { etat.fond = f; S.save('territoire3d:vue', etat); map.setStyle(style(f)); lastBbox = ''; setTimeout(chargerBati, 800); }),
      h('div', { class: 'fr-mb-1w' }, h('label', { class: 'fr-label' }, 'Exagération du relief '), exa, ' ', lbl),
      h('div', { class: 'fr-toggle' }, h('input', { type: 'checkbox', class: 'fr-toggle__input', id: 'tg-bati', checked: etat.bati, onchange: (e) => { etat.bati = e.target.checked; S.save('territoire3d:vue', etat); map.setLayoutProperty('bati', 'visibility', etat.bati ? 'visible' : 'none'); lastBbox = ''; chargerBati(); } }), h('label', { class: 'fr-toggle__label', for: 'tg-bati' }, 'Bâti 3D (BD TOPO)')),
      status,
      h('div', { class: 's-tags fr-mt-1w' }, Object.entries(USAGES).slice(0, 7).map(([k, c]) => h('span', { class: 's-small fr-mr-1w' }, h('span', { class: 's-dot', style: { background: c } }), k))),
      h('p', { class: 's-sidetitle fr-mt-2w' }, 'Outils'),
      h('div', { class: 'fr-btns-group fr-btns-group--sm fr-btns-group--icon-left' },
        S.btn('Altitude d’un point', () => outil('alt'), 'fr-btn--sm fr-btn--secondary', 'fr-icon-map-pin-2-line'),
        S.btn('Profil altimétrique', () => outil('profil'), 'fr-btn--sm fr-btn--secondary', 'fr-icon-road-map-line'),
        S.btn('Implanter un projet (volume)', () => outil('projet'), 'fr-btn--sm fr-btn--secondary', 'fr-icon-building-line'),
        S.btn('Survol rotatif', () => { tourne = !tourne; if (tourne) { map.easeTo({ pitch: 65, duration: 800 }); setTimeout(rotation, 850); } else map.stop(); }, 'fr-btn--sm fr-btn--secondary', 'fr-icon-refresh-line'),
        S.btn('Vue du dessus', () => map.easeTo({ pitch: 0, bearing: 0, duration: 1000 }), 'fr-btn--sm fr-btn--tertiary', 'fr-icon-focus-3-line'),
        S.btn('Capture d’écran', () => { map.once('render', () => { try { map.getCanvas().toBlob((b) => S.download('territoire-3d.png', b)); } catch (e) { S.toast('Capture impossible', 'warning'); } }); map.triggerRepaint(); }, 'fr-btn--sm fr-btn--tertiary', 'fr-icon-camera-line')),
      aideOutil,
      h('p', { class: 's-small s-mention fr-mt-2w' }, 'Clic droit + glisser (ou Ctrl + glisser) pour incliner et pivoter la vue.'));
    map.getCanvasContainer().addEventListener('keydown', (e) => { if (e.key === 'Escape') outil(null); });
  }
  const dist = (a, b) => { const R = 6371000, r = Math.PI / 180; const dLa = (b[1] - a[1]) * r, dLo = (b[0] - a[0]) * r; const x = Math.sin(dLa / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  const aire = (ring) => { const R = 6378137, r = Math.PI / 180; let a = 0; for (let i = 0; i < ring.length - 1; i++) { const p1 = ring[i], p2 = ring[i + 1]; a += (p2[0] - p1[0]) * r * (2 + Math.sin(p1[1] * r) + Math.sin(p2[1] * r)); } return Math.abs((a * R * R) / 2); };
  const projetsGJ = () => ({ type: 'FeatureCollection', features: db.list('projets').map((p) => ({ type: 'Feature', geometry: p.geometrie, properties: { nom: p.nom, hauteur: p.hauteur, couleur: p.couleur, surface: p.surface } })) });

  function projetsListe(c) {
    S.add(c, S.bar('Projets en volume',
      S.btn('Exporter GeoJSON', () => S.download('projets-3d.geojson', JSON.stringify(projetsGJ()), 'application/geo+json'), 'fr-btn--secondary', 'fr-icon-download-line'),
      S.btn('Importer GeoJSON (emprises + hauteur)', async () => { const f = await S.pickFile('.geojson,.json'); if (!f) return; const j = JSON.parse(await S.readText(f)); let n = 0; (j.features || []).forEach((ft) => { if (ft.geometry?.type !== 'Polygon') return; const ring = ft.geometry.coordinates[0]; db.save('projets', { nom: ft.properties?.nom || ft.properties?.name || 'Projet', hauteur: Number(ft.properties?.hauteur || ft.properties?.height || 8), couleur: ft.properties?.couleur || '#e1000f', geometrie: ft.geometry, surface: aire(ring), centre: ring[0] }, true); n++; }); db.setAll('projets', db.list('projets')); S.toast(n + ' projet(s) importé(s)', 'success'); S.refresh(); }, 'fr-btn--secondary', 'fr-icon-upload-line'),
      S.btn('Envoyer vers Cartographie', () => { const layers = S.load('cartographie:couches', []); layers.push({ id: S.uid(), nom: 'Projets 3D', type: 'geojson-local', visible: true, couleur: '#e1000f', data: projetsGJ() }); S.save('cartographie:couches', layers); S.toast('Couche ajoutée à l’application Cartographie', 'success'); }, 'fr-btn--secondary', 'fr-icon-map-pin-2-line')),
      h('p', {}, 'Implantez des volumes (hangar, serre, méthaniseur, extension…) dans la vue 3D avec l’outil « Implanter un projet » pour apprécier leur insertion dans le paysage.'),
      S.table([{ key: 'nom', label: 'Projet' }, { key: 'hauteur', label: 'Hauteur (m)', class: 'num' }, { key: 'surface', label: 'Emprise (m²)', class: 'num', render: (p) => Math.round(p.surface) }, { key: 'v', label: 'Volume (m³)', class: 'num', render: (p) => Math.round(p.surface * p.hauteur) }, { key: 'notes', label: 'Notes' },
        { key: 'a', label: '', render: (p) => h('div', { class: 's-nowrap' }, S.btn('Voir en 3D', () => { S.save('territoire3d:vue', Object.assign(S.load('territoire3d:vue', {}), { lng: p.centre[0], lat: p.centre[1], z: 17, pitch: 60 })); S.go('explorer'); }, 'fr-btn--sm'), ' ', S.iconBtn('Supprimer', 'fr-icon-delete-line', () => { db.remove('projets', p.id); S.refresh(); })) }], db.list('projets'), { empty: 'Aucun projet.' }));
  }

  /* ================= Jeu « Où suis-je ? » ================= */
  function jeu(v) {
    const mapEl = h('div', { id: 't3d' });
    const miniEl = h('div', { class: 't3-mini' });
    const top = h('div', { class: 't3-panel t3-game-top' });
    const center = h('div', { class: 's-center', style: 'height:100%' }, mapEl, miniEl, top);
    v.append(h('div', { class: 's-work' }, center));
    const R = { manche: 0, total: 0, scores: [], indice: false, diff: S.load('territoire3d:diff', 'normal') };
    const tirages = COMMUNES.slice().sort(() => Math.random() - 0.5).slice(0, 5);
    const map = new maplibregl.Map({ container: mapEl, style: style('ortho'), center: [-2.9, 48.2], zoom: 7, pitch: 60, maxPitch: 80, attributionControl: { compact: true }, interactive: true });
    window.__t3map = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    const mini = new maplibregl.Map({ container: miniEl, style: { version: 8, sources: { p: { type: 'raster', tiles: [GEOPF('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2')], tileSize: 256, attribution: '© IGN' } }, layers: [{ id: 'p', type: 'raster', source: 'p' }] }, center: [-2.85, 48.15], zoom: 6.6, attributionControl: false });
    window.__t3mini = mini;
    map.on('error', () => {}); mini.on('error', () => {});
    let guess = null, guessMk = null, truthMk = null, lineAdded = false, cible = null;
    const markerEl = (c) => { const e = document.createElement('div'); e.style.cssText = `width:18px;height:18px;border-radius:50%;background:${c};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5)`; return e; };
    mini.on('click', (e) => { if (!cible || truthMk) return; guess = [e.lngLat.lng, e.lngLat.lat]; if (guessMk) guessMk.setLngLat(guess); else guessMk = new maplibregl.Marker({ element: markerEl('#000091') }).setLngLat(guess).addTo(mini); ui(); });
    function manche() {
      const [nom, la, lo, dep] = tirages[R.manche];
      const j = R.diff === 'expert' ? 0.03 : 0.012;
      cible = { nom, dep, ll: [lo + (Math.random() - 0.5) * j, la + (Math.random() - 0.5) * j] };
      guess = null; R.indice = false;
      [guessMk, truthMk].forEach((m) => m && m.remove()); guessMk = truthMk = null;
      if (lineAdded) { mini.removeLayer('l'); mini.removeSource('l'); lineAdded = false; }
      mini.jumpTo({ center: [-2.85, 48.15], zoom: 6.6 });
      map.jumpTo({ center: cible.ll, zoom: R.diff === 'facile' ? 14 : 15.5, pitch: 62, bearing: Math.random() * 360 });
      const r = R.diff === 'expert' ? 0.01 : 0.03;
      map.setMaxBounds([[cible.ll[0] - r, cible.ll[1] - r], [cible.ll[0] + r, cible.ll[1] + r]]);
      map.setMinZoom(13);
      ui();
    }
    function valider() {
      const d = dist(guess, cible.ll) / 1000;
      const pts = Math.round(5000 * Math.exp(-d / 25) * (R.indice ? 0.7 : 1));
      R.total += pts; R.scores.push({ nom: cible.nom, d, pts });
      truthMk = new maplibregl.Marker({ element: markerEl('#e1000f') }).setLngLat(cible.ll).addTo(mini);
      mini.addSource('l', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [guess, cible.ll] } } }); mini.addLayer({ id: 'l', type: 'line', source: 'l', paint: { 'line-color': '#e1000f', 'line-width': 3, 'line-dasharray': [2, 2] } }); lineAdded = true;
      mini.fitBounds([guess, cible.ll], { padding: 60, maxZoom: 11, duration: 1200 });
      map.setMaxBounds(null); map.setMinZoom(0);
      map.flyTo({ center: cible.ll, zoom: 13, pitch: 45, duration: 2500 });
      ui(d, pts);
    }
    function ui(d, pts) {
      S.clear(top);
      if (R.manche >= 5) {
        const best = db.list('scores').sort((a, b) => b.total - a.total).slice(0, 5);
        S.add(top, h('p', { class: 's-small fr-mb-0' }, 'Partie terminée'), h('div', { class: 't3-big' }, R.total.toLocaleString('fr-FR') + ' pts'), h('p', { class: 's-small' }, R.scores.map((s) => `${s.nom} : ${s.d.toFixed(1)} km`).join(' · ')),
          h('p', { class: 's-small fr-mb-1w' }, 'Meilleurs scores : ' + best.map((b) => `${b.joueur} ${b.total}`).join(' · ')),
          h('div', { class: 'fr-btns-group fr-btns-group--inline-sm' }, S.btn('Rejouer', () => S.refresh(), 'fr-btn--sm', 'fr-icon-refresh-line'), S.btn('Explorer en 3D', () => S.go('explorer'), 'fr-btn--sm fr-btn--secondary')));
        return;
      }
      S.add(top, h('p', { class: 's-small fr-mb-0' }, `Manche ${R.manche + 1}/5 · ${R.total.toLocaleString('fr-FR')} pts · niveau ${R.diff}`));
      if (d == null) S.add(top, h('p', { class: 'fr-mb-1w' }, h('strong', {}, 'Où suis-je ?'), ' Observez le paysage, puis cliquez sur la petite carte.'),
        h('div', { class: 'fr-btns-group fr-btns-group--inline-sm' },
          S.btn('Valider', valider, 'fr-btn--sm' + (guess ? '' : ' fr-btn--secondary'), 'fr-icon-check-line'),
          S.btn(R.indice ? 'Département : ' + DEPTS[cible.dep] : 'Indice (−30 %)', () => { R.indice = true; ui(); }, 'fr-btn--sm fr-btn--tertiary', 'fr-icon-lightbulb-line')));
      else S.add(top, h('div', { class: 't3-big' }, `+${pts}`), h('p', { class: 'fr-mb-1w' }, `C’était ${cible.nom} (${DEPTS[cible.dep]}) — vous étiez à ${d.toFixed(1)} km.`),
        S.btn(R.manche < 4 ? 'Manche suivante' : 'Voir le résultat', () => { R.manche++; if (R.manche >= 5) { db.save('scores', { joueur: S.me(), total: R.total, date: new Date().toISOString(), diff: R.diff }); ui(); } else manche(); }, 'fr-btn--sm', 'fr-icon-arrow-right-line'));
      if (R.manche === 0 && d == null) S.add(top, h('div', { class: 's-tags fr-mt-1w', style: 'justify-content:center' }, ['facile', 'normal', 'expert'].map((x) => h('button', { type: 'button', class: 'fr-tag fr-tag--sm', 'aria-pressed': String(R.diff === x), onclick: () => { R.diff = x; S.save('territoire3d:diff', x); manche(); } }, x))));
    }
    let pret = false; const go = () => { if (pret) return; pret = true; try { map.setTerrain({ source: 'dem', exaggeration: 1.8 }); } catch (e) { /* relief indisponible */ } manche(); };
    map.once('style.load', go); map.once('load', go); setTimeout(() => map.isStyleLoaded() && go(), 1500);
  }
})();
