/* Studio graphique — éditeur de visuels (affiches, posts, kakémonos…) aux couleurs de l'État : modèles, textes, formes, pictogrammes DSFR, QR codes, déclinaison automatique des formats */
(function () {
  'use strict';
  const h = S.h;
  const db = S.db('graphisme', ['designs']);
  const FORMATS = {
    affiche: ['Affiche A4 portrait', 1240, 1754], a3: ['Affiche A3 portrait', 1754, 2480], post: ['Post carré (réseaux sociaux)', 1080, 1080], story: ['Story / réel vertical', 1080, 1920],
    linkedin: ['Bannière LinkedIn', 1584, 396], kakemono: ['Kakémono (85×200)', 850, 2000], invitation: ['Invitation A5 paysage', 1748, 1240], carte: ['Carte de visite', 1004, 650], diapo: ['Diapositive 16:9', 1920, 1080], signature: ['Bannière de signature de courriel', 1200, 300],
  };
  const PALETTE = ['#000091', '#e1000f', '#ffffff', '#161616', '#ececfe', '#f6f6f6', '#18753c', '#b8fec9', '#009081', '#c3992a', '#a558a0', '#ce614a', '#417dc4', '#fbe769', '#91ae4f', '#6a6af4'];
  const PICT = '../assets/dsfr/artwork/pictograms/';
  const imgs = {};
  const loadImg = (src) => imgs[src] || (imgs[src] = new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));
  const fidImgs = {};
  const loadFid = async (fid) => { if (fidImgs[fid]) return fidImgs[fid]; const b = await S.files.get(fid); if (!b) return null; fidImgs[fid] = await loadImg(URL.createObjectURL(b)); return fidImgs[fid]; };
  const qrCache = {};
  const qrCanvas = (txt, col) => { const k = txt + col; if (qrCache[k]) return qrCache[k]; const q = qrcode(0, 'M'); q.addData(unescape(encodeURIComponent(txt || ' '))); q.make(); const n = q.getModuleCount(), c = document.createElement('canvas'); c.width = c.height = n * 10; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = col || '#000'; for (let r = 0; r < n; r++) for (let cc = 0; cc < n; cc++) if (q.isDark(r, cc)) x.fillRect(cc * 10, r * 10, 10, 10); return (qrCache[k] = c); };

  /* ---------- Modèles ---------- */
  const T = (o) => Object.assign({ id: S.uid('e'), type: 'texte', police: 'Marianne', graisse: 700, couleur: '#161616', align: 'left', interligne: 1.15, rot: 0, opacite: 1 }, o);
  const R = (o) => Object.assign({ id: S.uid('e'), type: 'rect', couleur: '#000091', rayon: 0, rot: 0, opacite: 1 }, o);
  const MQ = (o) => Object.assign({ id: S.uid('e'), type: 'marque', couleur: '#161616', rot: 0, opacite: 1 }, o);
  const PI = (src, o) => Object.assign({ id: S.uid('e'), type: 'picto', src, rot: 0, opacite: 1 }, o);
  const TRI = (o) => Object.assign({ id: S.uid('e'), type: 'tricolore', rot: 0, opacite: 1 }, o);
  const QR = (o) => Object.assign({ id: S.uid('e'), type: 'qr', url: 'https://www.info.gouv.fr', couleur: '#000091', rot: 0, opacite: 1 }, o);
  const MODELES = {
    'Affiche d’événement': ['affiche', '#ffffff', (W, H) => [R({ x: 0, y: 0, w: W, h: 520, couleur: '#000091' }), MQ({ x: 80, y: 590, w: 380, h: 280 }), PI('environment/leaf.svg', { x: W - 400, y: 560, w: 320, h: 320 }), T({ x: 80, y: 130, w: W - 160, h: 300, texte: 'Journée de l’agriculture durable', taille: 92, graisse: 800, couleur: '#ffffff' }), T({ x: 80, y: 900, w: W - 160, h: 80, texte: 'Samedi 14 mars 2027 · 9 h – 17 h', taille: 58, couleur: '#000091' }), T({ x: 80, y: 1010, w: W - 160, h: 200, texte: 'Lycée agricole — entrée libre\nAteliers, démonstrations, rencontres avec les professionnels', taille: 40, graisse: 400 }), TRI({ x: 80, y: 1300, w: 240, h: 16 }), QR({ x: W - 380, y: H - 400, w: 300, h: 300 }), T({ x: 80, y: H - 260, w: 700, h: 100, texte: 'Programme et inscription en ligne', taille: 36, graisse: 700, couleur: '#000091' })]],
    'Post réseaux sociaux': ['post', '#000091', (W, H) => [TRI({ x: 90, y: 110, w: 180, h: 14 }), T({ x: 90, y: 180, w: W - 180, h: 400, texte: 'Le saviez-vous ?', taille: 54, graisse: 400, couleur: '#ececfe' }), T({ x: 90, y: 280, w: W - 180, h: 400, texte: 'Une haie bocagère abrite des dizaines d’espèces d’oiseaux, d’insectes et de mammifères.', taille: 76, graisse: 800, couleur: '#ffffff' }), PI('environment/tree.svg', { x: W - 330, y: H - 330, w: 240, h: 240 }), R({ x: 90, y: H - 200, w: 520, h: 110, couleur: '#ffffff', rayon: 0 }), MQ({ x: 110, y: H - 190, w: 300, h: 90, couleur: '#161616', petit: true })]],
    'Story / réel': ['story', '#ececfe', (W, H) => [R({ x: 0, y: 0, w: W, h: 760, couleur: '#000091' }), T({ x: 90, y: 260, w: W - 180, h: 300, texte: 'Concours général agricole', taille: 96, graisse: 800, couleur: '#ffffff' }), PI('institutions/money.svg', { x: W / 2 - 200, y: 860, w: 400, h: 400 }), T({ x: 90, y: 1340, w: W - 180, h: 200, texte: 'Inscriptions jusqu’au 31 janvier', taille: 64, align: 'center', couleur: '#000091' }), TRI({ x: W / 2 - 120, y: 1580, w: 240, h: 16 }), MQ({ x: W / 2 - 160, y: H - 300, w: 320, h: 220 })]],
    'Bannière LinkedIn': ['linkedin', '#000091', (W, H) => [T({ x: 520, y: 110, w: W - 600, h: 120, texte: 'Direction régionale de l’alimentation, de l’agriculture et de la forêt', taille: 44, graisse: 800, couleur: '#ffffff' }), T({ x: 520, y: 250, w: W - 600, h: 60, texte: 'Bretagne · Nous recrutons !', taille: 34, graisse: 400, couleur: '#ececfe' }), TRI({ x: 520, y: 80, w: 150, h: 10 }), PI('environment/food.svg', { x: W - 300, y: 60, w: 260, h: 260, opacite: 0.95 })]],
    'Kakémono': ['kakemono', '#ffffff', (W, H) => [MQ({ x: 70, y: 80, w: 340, h: 250 }), R({ x: 0, y: 420, w: W, h: 900, couleur: '#000091' }), T({ x: 70, y: 500, w: W - 140, h: 400, texte: 'Bien manger, c’est l’affaire de tous', taille: 84, graisse: 800, couleur: '#ffffff' }), PI('environment/grocery.svg', { x: W / 2 - 220, y: 880, w: 440, h: 440 }), T({ x: 70, y: 1420, w: W - 140, h: 300, texte: 'Programme national pour l’alimentation\nProjets alimentaires territoriaux', taille: 44, graisse: 700, couleur: '#000091' }), TRI({ x: 70, y: 1740, w: 300, h: 18 }), QR({ x: W - 300, y: H - 300, w: 230, h: 230 })]],
    'Invitation': ['invitation', '#ffffff', (W, H) => [R({ x: 0, y: 0, w: 40, h: H, couleur: '#000091' }), MQ({ x: 130, y: 90, w: 320, h: 230 }), T({ x: 130, y: 400, w: W - 260, h: 100, texte: 'Le directeur régional a le plaisir de vous convier à', taille: 44, graisse: 400, couleur: '#161616' }), T({ x: 130, y: 500, w: W - 260, h: 300, texte: 'la cérémonie des vœux', taille: 110, graisse: 800, couleur: '#000091', police: 'Spectral' }), TRI({ x: 130, y: 760, w: 220, h: 14 }), T({ x: 130, y: 820, w: W - 260, h: 200, texte: 'Jeudi 14 janvier 2027 à 18 h\n15 avenue de Cucillé, Rennes', taille: 46, graisse: 700 }), T({ x: 130, y: H - 140, w: W - 260, h: 60, texte: 'Réponse souhaitée avant le 7 janvier', taille: 30, graisse: 400, couleur: '#666666' })]],
    'Carte de visite': ['carte', '#ffffff', (W, H) => [MQ({ x: 50, y: 50, w: 260, h: 200, petit: true }), T({ x: 380, y: 70, w: W - 420, h: 70, texte: 'Prénom NOM', taille: 54, graisse: 800, couleur: '#000091' }), T({ x: 380, y: 150, w: W - 420, h: 100, texte: 'Chargé·e de mission', taille: 32, graisse: 400 }), R({ x: 380, y: 300, w: 80, h: 6, couleur: '#e1000f' }), T({ x: 380, y: 340, w: W - 420, h: 260, texte: S.settings().entite + '\n' + (S.settings().adresse || '') + '\n02 99 00 00 00\nprenom.nom@agriculture.gouv.fr', taille: 26, graisse: 400, interligne: 1.4 })]],
    'Diapositive': ['diapo', '#ffffff', (W, H) => [R({ x: 0, y: 0, w: W, h: 12, couleur: '#000091' }), MQ({ x: 80, y: 70, w: 260, h: 190, petit: true }), T({ x: 80, y: 340, w: 1100, h: 300, texte: 'Titre de la présentation', taille: 96, graisse: 800, couleur: '#000091' }), T({ x: 80, y: 620, w: 1100, h: 120, texte: 'Sous-titre · date · intervenant', taille: 44, graisse: 400 }), TRI({ x: 80, y: 580, w: 220, h: 14 }), PI('digital/data-visualization.svg', { x: 1300, y: 300, w: 520, h: 520 })]],
    'Signature de courriel': ['signature', '#ffffff', (W, H) => [MQ({ x: 30, y: 40, w: 220, h: 170, petit: true }), R({ x: 290, y: 40, w: 4, h: 220, couleur: '#000091' }), T({ x: 330, y: 50, w: 800, h: 60, texte: 'Semaine de l’agriculture française', taille: 46, graisse: 800, couleur: '#000091' }), T({ x: 330, y: 130, w: 800, h: 100, texte: 'Du 18 au 26 mai · Portes ouvertes dans les exploitations', taille: 30, graisse: 400 })]],
    'Page vierge': ['post', '#ffffff', () => []],
  };
  const creer = (nomModele, fmtKey) => { const [fk, fond, fn] = MODELES[nomModele]; const k = fmtKey || fk; const [, W, H] = FORMATS[k]; return db.save('designs', { nom: nomModele, format: k, w: W, h: H, fond, els: fn(W, H) }); };

  document.head.append(h('style', {}, `
.gr-wrap{position:absolute;inset:0;overflow:auto;background:#d9d9e3;display:flex;align-items:flex-start;justify-content:center;padding:2rem}
.gr-wrap canvas{box-shadow:0 4px 24px rgba(0,0,0,.25);background:#fff;touch-action:none;flex:0 0 auto}
.gr-tabs{display:flex;flex-wrap:wrap;gap:2px;margin-bottom:.75rem}
.gr-tabs button{flex:1 1 auto;font-size:.75rem;padding:.35rem .4rem;border:1px solid var(--border-default-grey);background:var(--background-default-grey);cursor:pointer}
.gr-tabs button[aria-pressed=true]{background:var(--background-action-high-blue-france);color:var(--text-inverted-blue-france)}
.gr-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:.35rem}
.gr-grid button{background:#fff;border:1px solid var(--border-default-grey);padding:.25rem;cursor:pointer;aspect-ratio:1}
.gr-grid img{width:100%;height:100%;object-fit:contain}
.gr-tpl{display:block;width:100%;text-align:left;border:1px solid var(--border-default-grey);background:var(--background-default-grey);padding:.5rem;margin-bottom:.4rem;cursor:pointer;font-size:.8125rem}
.gr-tpl:hover,.gr-grid button:hover{outline:2px solid var(--border-action-high-blue-france)}
.gr-sw{display:flex;flex-wrap:wrap;gap:4px;margin:.25rem 0 .75rem}
.gr-sw button{width:24px;height:24px;border:1px solid #999;cursor:pointer}
.gr-edit{position:absolute;z-index:10;border:2px dashed #000091;background:rgba(255,255,255,.9);resize:none;padding:0;outline:none;overflow:hidden}
`));

  S.init({ titre: 'Studio graphique', sousTitre: 'Visuels aux couleurs de l’État', full: true, db, nav: [{ id: 'designs', label: 'Mes créations' }, { id: 'charte', label: 'Rappels de charte' }],
    render(r, p, v) { document.body.classList.toggle('s-fullpage', r === 'edit'); S.clear(v); if (r === 'edit') return editeur(v, p[0]); const c = h('div', { class: 'fr-container fr-py-4w' }); v.append(c); (r === 'charte' ? charte : liste)(c); } });

  /* ---------- Rendu ---------- */
  function layoutText(ctx, e) {
    ctx.font = `${e.italique ? 'italic ' : ''}${e.graisse || 400} ${e.taille}px ${e.police || 'Marianne'}, Arial`;
    const out = [];
    for (const para of String(e.maj ? (e.texte || '').toUpperCase() : e.texte || '').split('\n')) {
      let cur = '';
      for (const w of para.split(' ')) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > e.w && cur) { out.push(cur); cur = w; } else cur = t; }
      out.push(cur);
    }
    return out;
  }
  async function drawEl(ctx, e) {
    ctx.save();
    ctx.globalAlpha = e.opacite ?? 1;
    ctx.translate(e.x + e.w / 2, e.y + e.h / 2); ctx.rotate(((e.rot || 0) * Math.PI) / 180); ctx.translate(-e.w / 2, -e.h / 2);
    const rr = (x, y, w, hh, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, hh, r) : ctx.rect(x, y, w, hh); };
    switch (e.type) {
      case 'texte': {
        const lines = layoutText(ctx, e); const lh = e.taille * (e.interligne || 1.15);
        e.h = Math.max(lh, lines.length * lh);
        ctx.textBaseline = 'top'; ctx.textAlign = e.align || 'left';
        const x = e.align === 'center' ? e.w / 2 : e.align === 'right' ? e.w : 0;
        lines.forEach((l, i) => {
          if (e.surlignage) { const tw = ctx.measureText(l).width; const sx = e.align === 'center' ? (e.w - tw) / 2 : e.align === 'right' ? e.w - tw : 0; ctx.fillStyle = e.surlignage; ctx.fillRect(sx - e.taille * 0.15, i * lh - e.taille * 0.05, tw + e.taille * 0.3, lh); }
          ctx.fillStyle = e.couleur || '#161616'; ctx.fillText(l, x, i * lh + (lh - e.taille) / 2);
        });
        break;
      }
      case 'rect': rr(0, 0, e.w, e.h, e.rayon || 0); if (e.couleur) { ctx.fillStyle = e.couleur; ctx.fill(); } if (e.bord) { ctx.lineWidth = e.epaisseur || 4; ctx.strokeStyle = e.bord; ctx.stroke(); } break;
      case 'cercle': ctx.beginPath(); ctx.ellipse(e.w / 2, e.h / 2, e.w / 2, e.h / 2, 0, 0, Math.PI * 2); if (e.couleur) { ctx.fillStyle = e.couleur; ctx.fill(); } if (e.bord) { ctx.lineWidth = e.epaisseur || 4; ctx.strokeStyle = e.bord; ctx.stroke(); } break;
      case 'ligne': ctx.fillStyle = e.couleur || '#161616'; ctx.fillRect(0, e.h / 2 - (e.epaisseur || 4) / 2, e.w, e.epaisseur || 4); break;
      case 'tricolore': ctx.fillStyle = '#000091'; ctx.fillRect(0, 0, e.w / 3, e.h); ctx.fillStyle = '#ffffff'; ctx.fillRect(e.w / 3, 0, e.w / 3, e.h); ctx.fillStyle = '#e1000f'; ctx.fillRect((2 * e.w) / 3, 0, e.w / 3, e.h); ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.strokeRect(0, 0, e.w, e.h); break;
      case 'picto': { const im = await loadImg(PICT + e.src); if (im) ctx.drawImage(im, 0, 0, e.w, e.h); break; }
      case 'qr': ctx.imageSmoothingEnabled = false; ctx.drawImage(qrCanvas(e.url, e.couleur), 0, 0, e.w, e.h); ctx.imageSmoothingEnabled = true; break;
      case 'image': {
        const im = await loadFid(e.fid); if (!im) break;
        rr(0, 0, e.w, e.h, e.rayon || 0); ctx.clip();
        const sc = e.ajustement === 'contenir' ? Math.min(e.w / im.width, e.h / im.height) : Math.max(e.w / im.width, e.h / im.height);
        if (e.nb) ctx.filter = 'grayscale(1)';
        ctx.drawImage(im, (e.w - im.width * sc) / 2, (e.h - im.height * sc) / 2, im.width * sc, im.height * sc);
        if (e.voile) { ctx.filter = 'none'; ctx.fillStyle = e.voile; ctx.globalAlpha = 0.45 * (e.opacite ?? 1); ctx.fillRect(0, 0, e.w, e.h); }
        break;
      }
      case 'marque': {
        const s = e.h / 230; const dark = e.couleur === '#ffffff';
        const fw = 78 * s; ctx.fillStyle = '#000091'; ctx.fillRect(0, 0, fw / 3, 28 * s); ctx.fillStyle = '#fff'; ctx.fillRect(fw / 3, 0, fw / 3, 28 * s); ctx.fillStyle = '#e1000f'; ctx.fillRect((2 * fw) / 3, 0, fw / 3, 28 * s); if (!dark) { ctx.strokeStyle = 'rgba(0,0,0,.1)'; ctx.strokeRect(0, 0, fw, 28 * s); }
        ctx.fillStyle = e.couleur || '#161616'; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
        const lignes = S.marqueHTML().split('<br>').map((x) => x.replace(/&#39;/g, '’').toUpperCase());
        const fs = Math.min(34 * s, (e.h - 60 * s) / (lignes.length * 1.08 + 2.3));
        ctx.font = `800 ${fs}px Marianne, Arial`; lignes.forEach((l, i) => ctx.fillText(l, 0, 40 * s + i * fs * 1.08));
        ctx.font = `italic 400 ${fs * 0.62}px Marianne, Arial`; ['Liberté', 'Égalité', 'Fraternité'].forEach((l, i) => ctx.fillText(l, 0, 40 * s + lignes.length * fs * 1.08 + 8 * s + i * fs * 0.7));
        break;
      }
    }
    ctx.restore();
  }
  async function renderDoc(ctx, d) {
    ctx.save(); ctx.fillStyle = d.fond || '#fff'; ctx.fillRect(0, 0, d.w, d.h); ctx.restore();
    for (const e of d.els) if (!e.cache) await drawEl(ctx, e);
  }
  async function vignette(d, max = 320) {
    const c = document.createElement('canvas'); c.width = d.w; c.height = d.h;
    await renderDoc(c.getContext('2d'), d);
    const t = document.createElement('canvas'); const k = max / Math.max(d.w, d.h); t.width = d.w * k; t.height = d.h * k; t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
    return t.toDataURL('image/jpeg', 0.8);
  }

  /* ---------- Liste ---------- */
  function liste(c) {
    const grid = h('div', { class: 's-grid' });
    S.add(c, S.bar('Mes créations', S.btn('Nouvelle création', choisirModele, '', 'fr-icon-add-line')),
      h('h2', { class: 'fr-h6' }, 'Partir d’un modèle'),
      h('div', { class: 's-tags fr-mb-4w' }, Object.keys(MODELES).map((m) => h('button', { type: 'button', class: 'fr-tag', onclick: () => { const d = creer(m); S.go('edit/' + d.id); } }, m))),
      grid);
    db.list('designs').slice().reverse().forEach(async (d) => {
      const img = h('img', { alt: '', style: 'width:100%;height:180px;object-fit:contain;background:#eee' });
      grid.append(h('div', { class: 'fr-card fr-enlarge-link' }, h('div', { class: 'fr-card__body' }, h('div', { class: 'fr-card__content' }, h('h3', { class: 'fr-card__title' }, h('a', { href: '#/edit/' + d.id }, d.nom)), h('p', { class: 'fr-card__desc' }, `${FORMATS[d.format]?.[0] || ''} · ${d.w}×${d.h}`))), h('div', { class: 'fr-card__header' }, h('div', { class: 'fr-card__img' }, img))));
      await document.fonts.load('800 20px Marianne').catch(() => {});
      img.src = await vignette(d);
    });
  }
  function choisirModele() {
    const f = S.form([{ name: 'm', label: 'Modèle', type: 'select', required: true, options: Object.keys(MODELES) }, { name: 'f', label: 'Format (laisser vide = format du modèle)', type: 'select', options: Object.entries(FORMATS).map(([k, [l, w, hh]]) => ({ value: k, label: `${l} — ${w}×${hh}` })) }]);
    S.modal({ titre: 'Nouvelle création', body: f.el, actions: [{ label: 'Annuler' }, { label: 'Créer', primary: true, onClick: () => { const x = f.get(); let d = creer(x.m); if (x.f && x.f !== d.format) d = decliner(d, x.f, true); S.go('edit/' + d.id); } }] });
  }
  function decliner(d, fk, remplacer) {
    const [, W2, H2] = FORMATS[fk]; const sx = W2 / d.w, sy = H2 / d.h, s = Math.min(sx, sy);
    const n = S.clone(d); delete n.id; n.format = fk; n.w = W2; n.h = H2; n.nom = d.nom + ' — ' + FORMATS[fk][0];
    n.els.forEach((e) => {
      e.id = S.uid('e');
      const plein = e.w >= d.w * 0.95, haut = e.h >= d.h * 0.95;
      const cx = (e.x + e.w / 2) * sx, cy = (e.y + e.h / 2) * sy;
      e.w = plein ? W2 : e.w * s; e.h = haut ? H2 : e.type === 'rect' && plein ? e.h * sy : e.h * s;
      e.x = plein ? 0 : Math.max(0, Math.min(W2 - e.w, cx - e.w / 2)); e.y = haut ? 0 : Math.max(0, Math.min(H2 - e.h, cy - e.h / 2));
      if (e.type === 'texte') e.taille = Math.round(e.taille * s);
    });
    if (remplacer) db.remove('designs', d.id);
    return db.save('designs', n);
  }

  /* ---------- Éditeur ---------- */
  function editeur(v, id) {
    const d = db.get('designs', id);
    if (!d) return S.add(v, S.alert('Création introuvable', '', 'error'));
    let sel = null, zoom = 0, hist = [JSON.stringify(d.els)], hi = 0, guides = [], clip = null;
    const save = S.debounce(() => db.save('designs', d, true), 400);
    const commit = () => { const s = JSON.stringify(d.els); if (s !== hist[hi]) { hist = hist.slice(0, hi + 1); hist.push(s); if (hist.length > 80) hist.shift(); hi = hist.length - 1; } save(); };
    const cv = h('canvas', { width: d.w, height: d.h, tabindex: '0', 'aria-label': 'Plan de travail' });
    const ctx = cv.getContext('2d');
    const wrap = h('div', { class: 'gr-wrap' }, cv);
    const side = h('div', { class: 's-side' }), insp = h('div', { class: 's-side s-side--right' });
    const fit = () => { const r = wrap.getBoundingClientRect(); const k = zoom || Math.min((r.width - 64) / d.w, (r.height - 64) / d.h); cv.style.width = d.w * k + 'px'; cv.style.height = d.h * k + 'px'; };
    let drawing = false, again = false;
    async function draw() {
      if (drawing) { again = true; return; } drawing = true;
      await renderDoc(ctx, d);
      const k = d.w / (cv.getBoundingClientRect().width || d.w);
      ctx.save();
      guides.forEach(([x1, y1, x2, y2]) => { ctx.strokeStyle = '#e1000f'; ctx.lineWidth = 2 * k; ctx.setLineDash([8 * k, 6 * k]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); });
      ctx.setLineDash([]);
      const e = cur();
      if (e) {
        ctx.translate(e.x + e.w / 2, e.y + e.h / 2); ctx.rotate(((e.rot || 0) * Math.PI) / 180);
        ctx.strokeStyle = '#0063cb'; ctx.lineWidth = 3 * k; ctx.strokeRect(-e.w / 2, -e.h / 2, e.w, e.h);
        ctx.fillStyle = '#fff'; handles(e).forEach(([hx, hy]) => { ctx.fillRect(hx - e.x - e.w / 2 - 9 * k, hy - e.y - e.h / 2 - 9 * k, 18 * k, 18 * k); ctx.strokeRect(hx - e.x - e.w / 2 - 9 * k, hy - e.y - e.h / 2 - 9 * k, 18 * k, 18 * k); });
      }
      ctx.restore();
      drawing = false; if (again) { again = false; draw(); }
    }
    const cur = () => d.els.find((x) => x.id === sel);
    const handles = (e) => [[e.x, e.y], [e.x + e.w, e.y], [e.x, e.y + e.h], [e.x + e.w, e.y + e.h]];
    const pt = (ev) => { const r = cv.getBoundingClientRect(); return { x: ((ev.clientX - r.left) * d.w) / r.width, y: ((ev.clientY - r.top) * d.h) / r.height, k: d.w / r.width }; };
    const local = (e, p) => { const a = (-(e.rot || 0) * Math.PI) / 180, cx = e.x + e.w / 2, cy = e.y + e.h / 2; const dx = p.x - cx, dy = p.y - cy; return { x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + dx * Math.sin(a) + dy * Math.cos(a) }; };
    const hit = (p) => { for (let i = d.els.length - 1; i >= 0; i--) { const e = d.els[i]; if (e.cache || e.verrou) continue; const q = local(e, p); if (q.x >= e.x && q.x <= e.x + e.w && q.y >= e.y && q.y <= e.y + e.h) return e; } return null; };
    cv.addEventListener('pointerdown', (ev) => {
      const p = pt(ev); const e0 = cur();
      let mode = null, hIdx = -1;
      if (e0) { const q = local(e0, p); hIdx = handles(e0).findIndex(([hx, hy]) => Math.abs(q.x - hx) < 16 * p.k && Math.abs(q.y - hy) < 16 * p.k); if (hIdx >= 0) mode = 'resize'; }
      if (!mode) { const e = hit(p); sel = e ? e.id : null; mode = e ? 'move' : null; drawInsp(); }
      const e = cur(); draw(); if (!e || !mode) return;
      cv.setPointerCapture(ev.pointerId);
      const o = { x: e.x, y: e.y, w: e.w, h: e.h, t: e.taille }, s0 = p;
      const mv = (m) => {
        const q = pt(m); let dx = q.x - s0.x, dy = q.y - s0.y; guides = [];
        if (mode === 'move') {
          e.x = o.x + dx; e.y = o.y + dy;
          const snap = 10 * q.k, cx = e.x + e.w / 2, cy = e.y + e.h / 2;
          if (Math.abs(cx - d.w / 2) < snap) { e.x = d.w / 2 - e.w / 2; guides.push([d.w / 2, 0, d.w / 2, d.h]); }
          if (Math.abs(cy - d.h / 2) < snap) { e.y = d.h / 2 - e.h / 2; guides.push([0, d.h / 2, d.w, d.h / 2]); }
          if (Math.abs(e.x) < snap) e.x = 0; if (Math.abs(e.y) < snap) e.y = 0;
          if (Math.abs(e.x + e.w - d.w) < snap) e.x = d.w - e.w; if (Math.abs(e.y + e.h - d.h) < snap) e.y = d.h - e.h;
          d.els.forEach((z) => { if (z === e) return; if (Math.abs(z.x - e.x) < snap) { e.x = z.x; guides.push([z.x, 0, z.x, d.h]); } if (Math.abs(z.y - e.y) < snap) { e.y = z.y; guides.push([0, z.y, d.w, z.y]); } });
        } else {
          const ratio = ['picto', 'qr', 'marque', 'cercle'].includes(e.type) || (e.type === 'image' && m.shiftKey);
          let nw = hIdx % 2 ? o.w + dx : o.w - dx, nh = hIdx > 1 ? o.h + dy : o.h - dy;
          if (ratio) { const k = Math.max(nw / o.w, nh / o.h); nw = o.w * k; nh = o.h * k; }
          nw = Math.max(10, nw); nh = Math.max(4, nh);
          e.x = hIdx % 2 ? o.x : o.x + o.w - nw; e.y = hIdx > 1 ? o.y : o.y + o.h - nh; e.w = nw; e.h = nh;
          if (e.type === 'texte' && m.shiftKey) e.taille = Math.max(8, o.t * (nw / o.w));
        }
        draw();
      };
      const up = () => { cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', up); guides = []; commit(); draw(); drawInsp(); };
      cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up);
    });
    cv.addEventListener('dblclick', (ev) => { const e = hit(pt(ev)); if (e && e.type === 'texte') editInline(e); });
    function editInline(e) {
      const r = cv.getBoundingClientRect(), wr = wrap.getBoundingClientRect(), k = r.width / d.w;
      const ta = h('textarea', { class: 'gr-edit', style: { left: r.left - wr.left + wrap.scrollLeft + e.x * k + 'px', top: r.top - wr.top + wrap.scrollTop + e.y * k + 'px', width: e.w * k + 'px', height: Math.max(e.h, e.taille * 2) * k + 'px', font: `${e.graisse} ${e.taille * k}px ${e.police}, Arial`, color: e.couleur, textAlign: e.align, lineHeight: e.interligne } });
      ta.value = e.texte; wrap.style.position = 'absolute'; wrap.append(ta); ta.focus();
      const hidden = e.cache; e.cache = true; draw();
      ta.addEventListener('input', () => { e.texte = ta.value; });
      ta.addEventListener('blur', () => { e.cache = hidden; ta.remove(); commit(); draw(); drawInsp(); });
    }
    const add = (e) => { const base = { x: d.w / 2 - (e.w || 300) / 2, y: d.h / 2 - (e.h || 100) / 2 }; const n = Object.assign({ id: S.uid('e'), rot: 0, opacite: 1 }, base, e); d.els.push(n); sel = n.id; commit(); draw(); drawInsp(); return n; };
    const tailleRef = Math.min(d.w, d.h);

    /* Panneau gauche */
    let onglet = 'modeles';
    function drawSide() {
      S.clear(side);
      const tabs = [['modeles', 'Modèles'], ['textes', 'Textes'], ['formes', 'Formes'], ['pictos', 'Pictos'], ['images', 'Images'], ['etat', 'Marque']];
      S.add(side, h('div', { class: 'gr-tabs', role: 'tablist' }, tabs.map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(onglet === k), onclick: () => { onglet = k; drawSide(); } }, l))));
      if (onglet === 'modeles') S.add(side, h('p', { class: 's-small s-mention' }, 'Remplace le contenu actuel (annulable avec Ctrl+Z).'), Object.keys(MODELES).map((m) => h('button', { type: 'button', class: 'gr-tpl', onclick: () => { const [, fond, fn] = MODELES[m]; const tmp = { w: FORMATS[MODELES[m][0]][1], h: FORMATS[MODELES[m][0]][2], els: fn(FORMATS[MODELES[m][0]][1], FORMATS[MODELES[m][0]][2]), fond }; const x = decliner(Object.assign({ nom: m, format: MODELES[m][0] }, tmp), d.format); d.els = x.els; d.fond = fond; db.remove('designs', x.id); commit(); draw(); } }, m)));
      if (onglet === 'textes') S.add(side,
        [['Ajouter un titre', 800, 0.09], ['Ajouter un sous-titre', 700, 0.05], ['Ajouter un paragraphe', 400, 0.032], ['Citation (Spectral)', 400, 0.06, 'Spectral']].map(([l, g, t, pol]) => h('button', { type: 'button', class: 'gr-tpl', style: { fontWeight: g, fontFamily: pol || 'Marianne', fontSize: Math.max(13, t * 260) + 'px' }, onclick: () => add({ type: 'texte', texte: l.replace('Ajouter un ', '').replace(/^./, (c) => c.toUpperCase()), taille: Math.round(tailleRef * t), graisse: g, police: pol || 'Marianne', couleur: '#161616', align: 'left', interligne: 1.15, w: d.w * 0.7, h: tailleRef * t * 1.2 }) }, l)),
        h('p', { class: 's-small s-mention' }, 'Double-cliquez sur un texte pour le modifier directement. Maj + poignée = redimensionner la police.'));
      if (onglet === 'formes') S.add(side, h('div', { class: 'gr-grid' },
        [['Rectangle', { type: 'rect', couleur: '#000091', w: 400, h: 250 }], ['Arrondi', { type: 'rect', couleur: '#ececfe', rayon: 40, w: 400, h: 250 }], ['Cercle', { type: 'cercle', couleur: '#e1000f', w: 300, h: 300 }], ['Cadre', { type: 'rect', couleur: '', bord: '#000091', epaisseur: 8, w: 400, h: 300 }], ['Ligne', { type: 'ligne', couleur: '#161616', epaisseur: 6, w: 500, h: 20 }], ['Bandeau', { type: 'rect', couleur: '#000091', w: d.w, h: d.h * 0.15, x: 0 }]].map(([l, o]) => h('button', { type: 'button', title: l, onclick: () => add(Object.assign({}, o)) }, h('div', { style: { margin: 'auto', width: o.type === 'ligne' ? '80%' : '70%', height: o.type === 'ligne' ? '4px' : o.type === 'cercle' ? '70%' : '50%', background: o.couleur || 'transparent', border: o.bord ? '3px solid ' + o.bord : '', borderRadius: o.type === 'cercle' ? '50%' : o.rayon ? '8px' : 0 } }), h('span', { class: 's-small' }, l)))));
      if (onglet === 'pictos') {
        const q = h('input', { class: 'fr-input fr-mb-1w', type: 'search', placeholder: 'Rechercher (arbre, santé, école…)' });
        const g = h('div', { class: 'gr-grid' });
        const fill = () => { S.clear(g); (window.PICTOS || []).filter((p) => !q.value || S.norm(p).includes(S.norm(q.value))).forEach((p) => g.append(h('button', { type: 'button', title: p.replace('.svg', ''), onclick: () => add({ type: 'picto', src: p, w: tailleRef * 0.3, h: tailleRef * 0.3 }) }, h('img', { src: PICT + p, alt: p, loading: 'lazy' })))); };
        q.addEventListener('input', fill); fill();
        S.add(side, q, g, h('p', { class: 's-small s-mention fr-mt-1w' }, 'Pictogrammes officiels du Système de design de l’État.'));
      }
      if (onglet === 'images') S.add(side, S.btn('Importer des images', async () => { const fs = await S.pickFile('image/*', true); for (const f of fs || []) { const fid = await S.files.put(f); const im = await loadFid(fid); const k = Math.min(1, (d.w * 0.7) / im.width, (d.h * 0.7) / im.height); add({ type: 'image', fid, ajustement: 'couvrir', w: im.width * k, h: im.height * k }); } }, 'fr-btn--sm', 'fr-icon-upload-line'),
        S.btn('Photo en fond plein cadre', async () => { const f = await S.pickFile('image/*'); if (!f) return; const fid = await S.files.put(f); await loadFid(fid); const n = add({ type: 'image', fid, ajustement: 'couvrir', x: 0, y: 0, w: d.w, h: d.h, voile: '#000091' }); d.els.splice(d.els.indexOf(n), 1); d.els.unshift(n); commit(); draw(); }, 'fr-btn--sm fr-btn--secondary fr-mt-1w', 'fr-icon-image-line'),
        h('p', { class: 's-small s-mention fr-mt-1w' }, 'Vérifiez les droits d’utilisation et le consentement des personnes photographiées.'));
      if (onglet === 'etat') S.add(side, h('div', { class: 'fr-btns-group fr-btns-group--sm' },
        S.btn('Bloc-marque', () => add({ type: 'marque', couleur: '#161616', w: tailleRef * 0.3, h: tailleRef * 0.22 }), 'fr-btn--sm'),
        S.btn('Bloc-marque blanc (sur fond sombre)', () => add({ type: 'marque', couleur: '#ffffff', w: tailleRef * 0.3, h: tailleRef * 0.22 }), 'fr-btn--sm fr-btn--secondary'),
        S.btn('Filet tricolore', () => add({ type: 'tricolore', w: tailleRef * 0.2, h: tailleRef * 0.014 }), 'fr-btn--sm fr-btn--secondary'),
        S.btn('QR code', async () => { const u = await S.prompt('Adresse (URL) ou texte du QR code', 'https://'); if (u) add({ type: 'qr', url: u, couleur: '#000091', w: tailleRef * 0.25, h: tailleRef * 0.25 }); }, 'fr-btn--sm fr-btn--secondary')),
        h('p', { class: 's-small s-mention' }, 'Le texte du bloc-marque suit les Paramètres de la suite.'));
    }

    /* Inspecteur */
    function drawInsp() {
      S.clear(insp);
      const e = cur();
      const sw = (cb) => h('div', { class: 'gr-sw' }, PALETTE.map((c) => h('button', { type: 'button', title: c, style: { background: c }, onclick: () => cb(c) })));
      if (!e) {
        const f = S.form([{ name: 'nom', label: 'Nom de la création' }, { name: 'fond', label: 'Couleur de fond', type: 'color' }], d);
        const u = () => { Object.assign(d, f.get()); commit(); draw(); }; f.el.addEventListener('input', u); f.el.addEventListener('change', u);
        S.add(insp, h('h2', { class: 'fr-h6' }, 'Document'), h('p', { class: 's-small' }, `${FORMATS[d.format]?.[0]} — ${d.w}×${d.h} px`), f.el, sw((c) => { d.fond = c; commit(); draw(); drawInsp(); }),
          h('h3', { class: 'fr-h6 fr-mt-2w' }, 'Décliner dans un autre format'), h('p', { class: 's-small s-mention' }, 'Crée une copie redimensionnée automatiquement (positions et tailles adaptées).'),
          h('div', { class: 's-tags' }, Object.entries(FORMATS).filter(([k]) => k !== d.format).map(([k, [l]]) => h('button', { type: 'button', class: 'fr-tag fr-tag--sm', onclick: () => { const n = decliner(d, k); S.toast('Déclinaison créée : ' + n.nom, 'success'); S.go('edit/' + n.id); } }, l))),
          h('h3', { class: 'fr-h6 fr-mt-2w' }, 'Calques'), h('ol', { class: 's-small' }, d.els.slice().reverse().map((x) => h('li', {}, h('button', { class: 'fr-link fr-link--sm', onclick: () => { sel = x.id; draw(); drawInsp(); } }, (x.cache ? '🙈 ' : '') + (x.verrou ? '🔒 ' : '') + (x.type === 'texte' ? '« ' + String(x.texte).slice(0, 24) + ' »' : x.type))))));
        return;
      }
      const common = [{ name: 'x', label: 'X', type: 'number' }, { name: 'y', label: 'Y', type: 'number' }, { name: 'w', label: 'Largeur', type: 'number' }, { name: 'h', label: 'Hauteur', type: 'number' }, { name: 'rot', label: 'Rotation (°)', type: 'number', step: 1 }, { name: 'opacite', label: 'Opacité (0-1)', type: 'number', step: 0.05, min: 0, max: 1 }];
      const spec = {
        texte: [{ name: 'texte', label: 'Texte', type: 'textarea', rows: 3 }, { name: 'taille', label: 'Taille', type: 'number' }, { name: 'police', label: 'Police', type: 'select', required: true, options: ['Marianne', 'Spectral'] }, { name: 'graisse', label: 'Graisse', type: 'select', required: true, options: [{ value: 300, label: 'Light' }, { value: 400, label: 'Regular' }, { value: 500, label: 'Medium' }, { value: 700, label: 'Bold' }, { value: 800, label: 'Extra-bold' }] }, { name: 'align', label: 'Alignement', type: 'select', required: true, options: [{ value: 'left', label: 'Gauche' }, { value: 'center', label: 'Centré' }, { value: 'right', label: 'Droite' }] }, { name: 'interligne', label: 'Interligne', type: 'number', step: 0.05 }, { name: 'couleur', label: 'Couleur', type: 'color' }, { name: 'surlignage', label: 'Surlignage (vide = aucun)' }, { name: 'maj', label: 'Majuscules', type: 'checkbox' }, { name: 'italique', label: 'Italique', type: 'checkbox' }],
        rect: [{ name: 'couleur', label: 'Remplissage', type: 'color' }, { name: 'bord', label: 'Contour (couleur, vide = aucun)' }, { name: 'epaisseur', label: 'Épaisseur du contour', type: 'number' }, { name: 'rayon', label: 'Arrondi', type: 'number' }],
        cercle: [{ name: 'couleur', label: 'Remplissage', type: 'color' }, { name: 'bord', label: 'Contour (vide = aucun)' }, { name: 'epaisseur', label: 'Épaisseur', type: 'number' }],
        ligne: [{ name: 'couleur', label: 'Couleur', type: 'color' }, { name: 'epaisseur', label: 'Épaisseur', type: 'number' }],
        image: [{ name: 'ajustement', label: 'Ajustement', type: 'select', required: true, options: [{ value: 'couvrir', label: 'Remplir le cadre' }, { value: 'contenir', label: 'Image entière' }] }, { name: 'rayon', label: 'Arrondi', type: 'number' }, { name: 'nb', label: 'Noir et blanc', type: 'checkbox' }, { name: 'voile', label: 'Voile de couleur (vide = aucun)', placeholder: '#000091' }],
        marque: [{ name: 'couleur', label: 'Couleur du texte', type: 'select', required: true, options: [{ value: '#161616', label: 'Noir (fond clair)' }, { value: '#ffffff', label: 'Blanc (fond sombre)' }] }],
        qr: [{ name: 'url', label: 'Adresse / texte', full: true }, { name: 'couleur', label: 'Couleur', type: 'color' }],
        picto: [], tricolore: [],
      }[e.type] || [];
      const f = S.form([...spec, { type: 'section', label: 'Position' }, ...common], e);
      const u = () => { const x = f.get(); Object.entries(x).forEach(([k, val]) => { e[k] = ['x', 'y', 'w', 'h', 'rot', 'opacite', 'taille', 'interligne', 'epaisseur', 'rayon', 'graisse'].includes(k) ? Number(val) || 0 : val; }); if (e.opacite === 0 && x.opacite === null) e.opacite = 1; commit(); draw(); };
      f.el.addEventListener('input', u); f.el.addEventListener('change', u);
      const col = e.type === 'texte' || e.type === 'rect' || e.type === 'cercle' || e.type === 'ligne' ? sw((c) => { e.couleur = c; commit(); draw(); drawInsp(); }) : null;
      S.add(insp, h('h2', { class: 'fr-h6' }, { texte: 'Texte', rect: 'Rectangle', cercle: 'Cercle', ligne: 'Ligne', image: 'Image', marque: 'Bloc-marque', qr: 'QR code', picto: 'Pictogramme', tricolore: 'Filet tricolore' }[e.type]), col,
        h('div', { class: 'fr-btns-group fr-btns-group--inline-sm fr-mb-1w' },
          S.iconBtn('Premier plan', 'fr-icon-arrow-up-line', () => { d.els.splice(d.els.indexOf(e), 1); d.els.push(e); commit(); draw(); }),
          S.iconBtn('Arrière-plan', 'fr-icon-arrow-down-line', () => { d.els.splice(d.els.indexOf(e), 1); d.els.unshift(e); commit(); draw(); }),
          S.iconBtn('Centrer horizontalement', 'fr-icon-align-center', () => { e.x = d.w / 2 - e.w / 2; commit(); draw(); drawInsp(); }),
          S.iconBtn('Dupliquer (Ctrl+D)', 'fr-icon-file-add-line', dup),
          S.iconBtn(e.verrou ? 'Déverrouiller' : 'Verrouiller', 'fr-icon-lock-line', () => { e.verrou = !e.verrou; sel = null; commit(); draw(); drawInsp(); }),
          S.iconBtn('Supprimer (Suppr)', 'fr-icon-delete-line', del)),
        f.el);
    }
    const dup = () => { const e = cur(); if (!e) return; const n = S.clone(e); n.id = S.uid('e'); n.x += 30; n.y += 30; d.els.push(n); sel = n.id; commit(); draw(); drawInsp(); };
    const del = () => { const e = cur(); if (!e) return; d.els = d.els.filter((x) => x !== e); sel = null; commit(); draw(); drawInsp(); };
    const undo = (dir) => { const ni = hi + dir; if (ni < 0 || ni >= hist.length) return; hi = ni; d.els = JSON.parse(hist[hi]); if (!cur()) sel = null; save(); draw(); drawInsp(); };
    document.addEventListener('keydown', function kd(ev) {
      if (!document.body.contains(cv)) return document.removeEventListener('keydown', kd);
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.querySelector('dialog[open]')) return;
      const e = cur(), m = ev.ctrlKey || ev.metaKey;
      if (m && ev.key === 'z') { ev.preventDefault(); undo(-1); } else if (m && (ev.key === 'y' || (ev.shiftKey && ev.key === 'Z'))) { ev.preventDefault(); undo(1); }
      else if (m && ev.key === 'd') { ev.preventDefault(); dup(); } else if (m && ev.key === 'c' && e) clip = S.clone(e); else if (m && ev.key === 'v' && clip) { const n = S.clone(clip); n.id = S.uid('e'); n.x += 40; n.y += 40; d.els.push(n); sel = n.id; commit(); draw(); drawInsp(); }
      else if ((ev.key === 'Delete' || ev.key === 'Backspace') && e) { ev.preventDefault(); del(); }
      else if (e && ev.key.startsWith('Arrow')) { ev.preventDefault(); const st = ev.shiftKey ? 20 : 2; if (ev.key === 'ArrowLeft') e.x -= st; if (ev.key === 'ArrowRight') e.x += st; if (ev.key === 'ArrowUp') e.y -= st; if (ev.key === 'ArrowDown') e.y += st; commit(); draw(); }
      else if (ev.key === 'Escape') { sel = null; draw(); drawInsp(); }
    });
    async function exporter(type) {
      const s0 = sel; sel = null; await draw();
      const c = document.createElement('canvas'); c.width = d.w; c.height = d.h; await renderDoc(c.getContext('2d'), d);
      sel = s0; draw();
      if (type === 'pdf') { const u = c.toDataURL('image/jpeg', 0.95); const w = window.open('', '_blank'); if (!w) return S.toast('Autorisez les fenêtres surgissantes', 'warning'); w.document.write(`<html><head><title>${S.esc(d.nom)}</title><style>@page{size:${d.w}px ${d.h}px;margin:0}body{margin:0}img{width:100%;display:block}</style></head><body><img src="${u}"><script>setTimeout(()=>print(),400)<\/script></body></html>`); w.document.close(); return; }
      if (type === 'presse') { c.toBlob(async (b) => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); S.toast('Image copiée : collez-la dans un courriel ou un document', 'success'); } catch (e) { S.toast('Copie impossible dans ce navigateur', 'warning'); } }, 'image/png'); return; }
      c.toBlob((b) => S.download(`${S.slug(d.nom)}.${type === 'jpg' ? 'jpg' : 'png'}`, b), type === 'jpg' ? 'image/jpeg' : 'image/png', 0.92);
    }
    const titre = h('input', { class: 'fr-input', value: d.nom, 'aria-label': 'Nom', style: 'max-width:20rem;margin:0', oninput: (ev) => { d.nom = ev.target.value; save(); } });
    S.add(v,
      h('div', { style: 'display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;padding:.5rem 1rem;border-bottom:1px solid var(--border-default-grey)' },
        h('a', { class: 'fr-btn fr-btn--tertiary-no-outline fr-btn--sm fr-icon-arrow-left-line fr-btn--icon-left', href: '#/designs' }, 'Mes créations'), titre,
        S.iconBtn('Annuler (Ctrl+Z)', 'fr-icon-arrow-go-back-line', () => undo(-1)), S.iconBtn('Rétablir (Ctrl+Y)', 'fr-icon-arrow-go-forward-line', () => undo(1)),
        S.iconBtn('Zoom avant', 'fr-icon-zoom-in-line', () => { zoom = (zoom || cv.getBoundingClientRect().width / d.w) * 1.25; fit(); }), S.iconBtn('Zoom arrière', 'fr-icon-zoom-out-line', () => { zoom = (zoom || cv.getBoundingClientRect().width / d.w) / 1.25; fit(); }), S.iconBtn('Ajuster', 'fr-icon-focus-3-line', () => { zoom = 0; fit(); }),
        h('span', { style: 'flex:1' }),
        S.btn('PNG', () => exporter('png'), 'fr-btn--sm', 'fr-icon-download-line'), S.btn('JPG', () => exporter('jpg'), 'fr-btn--sm fr-btn--secondary'), S.btn('PDF / imprimer', () => exporter('pdf'), 'fr-btn--sm fr-btn--secondary', 'fr-icon-printer-line'), S.btn('Copier', () => exporter('presse'), 'fr-btn--sm fr-btn--tertiary', 'fr-icon-file-text-line')),
      h('div', { class: 's-work' }, side, h('div', { class: 's-center' }, wrap), insp));
    const hd = document.querySelector('.fr-header'); document.documentElement.style.setProperty('--s-head', hd.offsetHeight + 52 + 'px');
    window.addEventListener('resize', fit);
    setTimeout(() => { fit(); draw(); }, 30);
    document.fonts.ready.then(() => Promise.all([document.fonts.load('800 40px Marianne'), document.fonts.load('400 40px Marianne'), document.fonts.load('700 40px Marianne'), document.fonts.load('400 40px Spectral')]).catch(() => {})).then(draw);
    drawSide(); drawInsp();
  }

  function charte(c) {
    S.add(c, h('h1', { class: 'fr-h3' }, 'Rappels de la charte graphique de l’État'),
      h('div', { class: 's-cols' },
        S.callout('Le bloc-marque', h('p', {}, 'Toujours présent, en haut à gauche de préférence, sur fond blanc ou en version blanche sur fond sombre. Ne pas le déformer, le recolorer ou le recadrer. Il porte le nom de l’administration émettrice (ici, d’après les Paramètres de la suite).')),
        S.callout('Typographie', h('p', {}, 'Marianne pour les titres et textes (Light à Extra-bold) ; Spectral, avec parcimonie, pour les citations ou textes longs.'))),
      h('div', { class: 's-cols' },
        S.callout('Couleurs', h('p', {}, 'Bleu France (#000091) et rouge Marianne (#E1000F) en couleurs principales, le blanc pour respirer ; les couleurs illustratives du DSFR (menthe, tournesol, glycine…) pour les thématiques.')),
        S.callout('Accessibilité', h('p', {}, 'Contraste suffisant (texte foncé sur clair ou blanc sur bleu France), tailles lisibles, informations importantes jamais portées par la seule couleur. Sur les réseaux sociaux, rédigez un texte alternatif pour chaque visuel.'))),
      h('div', { class: 's-tags' }, PALETTE.map((p) => h('span', { class: 'fr-tag', style: { background: p, color: ['#ffffff', '#ececfe', '#f6f6f6', '#b8fec9', '#fbe769'].includes(p) ? '#161616' : '#fff' } }, p))));
  }
})();
