/* Studio vidéo — montage dans le navigateur : clips, images, cartons titres DSFR, musique, sous-titres, habillage, export WebM/MP4 */
(function () {
  'use strict';
  const h = S.h;
  const db = S.db('video', ['projets']);
  const FORMATS = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080], '4:5': [1080, 1350] };
  const STYLES = { bleu: 'Bleu France', blanc: 'Blanc institutionnel', noir: 'Noir', rouge: 'Rouge Marianne' };
  const TR = 0.6; // durée des fondus (s)

  /* ---------- Médias (cache) ---------- */
  const media = {};
  async function getMedia(fid, type) {
    if (media[fid]) return media[fid];
    const blob = await S.files.get(fid);
    if (!blob) throw new Error('Média introuvable dans ce navigateur');
    const url = URL.createObjectURL(blob);
    let el;
    if (type === 'image') { el = new Image(); el.src = url; await el.decode().catch(() => {}); }
    else { el = document.createElement(type === 'audio' ? 'audio' : 'video'); el.src = url; el.preload = 'auto'; el.playsInline = true; el.crossOrigin = 'anonymous'; await new Promise((r) => { el.onloadedmetadata = r; el.onerror = r; }); }
    media[fid] = el;
    return el;
  }

  /* ---------- Projet ---------- */
  const nouveauProjet = (nom = 'Nouvelle vidéo', format = '16:9') => db.save('projets', { nom, format, clips: [{ id: S.uid('c'), type: 'titre', nom: 'Carton titre', duree: 4, titre: nom, sousTitre: S.settings().entite, style: 'bleu', transition: 'fondu' }], audio: [], soustitres: [], habillage: { marque: true, filigrane: '', couleurST: '#ffffff' } });
  if (!db.list('projets').length) nouveauProjet('Ma première vidéo');

  document.head.append(h('style', {}, `
.vd-stage{display:flex;flex-direction:column;align-items:center;justify-content:center;background:#111;padding:.75rem;flex:1 1 auto;min-height:0}
.vd-stage canvas{max-width:100%;max-height:100%;background:#000;box-shadow:0 2px 12px rgba(0,0,0,.5)}
.vd-ctrl{display:flex;align-items:center;gap:.5rem;padding:.4rem .75rem;background:var(--background-default-grey);border-top:1px solid var(--border-default-grey);flex-wrap:wrap}
.vd-ctrl input[type=range]{flex:1;min-width:8rem}
.vd-tl{background:var(--background-alt-grey);border-top:1px solid var(--border-default-grey);padding:.5rem .75rem;overflow-x:auto;position:relative;flex:0 0 auto}
.vd-row{display:flex;align-items:stretch;min-height:3.2rem;margin-bottom:.35rem;position:relative}
.vd-row .lbl{flex:0 0 5.5rem;font-size:.7rem;font-weight:700;text-transform:uppercase;color:var(--text-mention-grey);display:flex;align-items:center}
.vd-blocks{position:relative;flex:1;display:flex;gap:2px}
.vd-blk{flex:0 0 auto;border-radius:3px;padding:.2rem .4rem;font-size:.7rem;color:#fff;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;cursor:pointer;background-size:cover;background-position:center;position:relative}
.vd-blk.sel{outline:3px solid var(--border-action-high-blue-france);outline-offset:1px}
.vd-blk span{background:rgba(0,0,0,.55);padding:0 .25rem}
.vd-abs{position:absolute;top:0;bottom:0;border-radius:3px;font-size:.7rem;color:#fff;padding:.2rem .4rem;overflow:hidden;white-space:nowrap;cursor:pointer}
.vd-head{position:absolute;top:0;bottom:0;width:2px;background:#e1000f;pointer-events:none;z-index:5}
.vd-lib button.vd-m{display:flex;gap:.5rem;align-items:center;width:100%;text-align:left;border:1px solid var(--border-default-grey);background:var(--background-default-grey);padding:.35rem;margin-bottom:.35rem;font-size:.8rem;cursor:pointer}
.vd-lib img,.vd-lib video{width:56px;height:36px;object-fit:cover;background:#000;flex:0 0 auto}
.vd-rec{position:fixed;top:1rem;left:50%;transform:translateX(-50%);z-index:3000;background:#ce0500;color:#fff;padding:.5rem 1rem;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,.4)}
`));

  S.init({ titre: 'Studio vidéo', sousTitre: 'Montage, titres, sous-titres', full: true, db, nav: [{ id: 'projets', label: 'Mes vidéos' }, { id: 'aide', label: 'Mode d’emploi' }],
    render(r, p, v) { document.body.classList.toggle('s-fullpage', r === 'montage'); stop(); S.clear(v); if (r === 'montage') return montage(v, p[0]); const c = h('div', { class: 'fr-container fr-py-4w' }); v.append(c); (r === 'aide' ? aide : projets)(c); } });

  /* ---------- Liste ---------- */
  function projets(c) {
    S.add(c, S.bar('Mes vidéos',
      S.btn('Vidéo express (assistant)', express, '', 'fr-icon-magic-line'),
      S.btn('Nouveau projet', async () => { const x = await S.formModal('Nouveau projet', [{ name: 'nom', label: 'Titre', required: true }, { name: 'format', label: 'Format', type: 'select', required: true, options: [{ value: '16:9', label: '16:9 paysage (site, YouTube, écran)' }, { value: '9:16', label: '9:16 vertical (stories, réels)' }, { value: '1:1', label: '1:1 carré (LinkedIn, Facebook)' }, { value: '4:5', label: '4:5 portrait (Instagram)' }] }]); if (x) { const p = nouveauProjet(x.nom, x.format); S.go('montage/' + p.id); } }, 'fr-btn--secondary', 'fr-icon-add-line')),
      S.callout('Tout se passe dans votre navigateur', h('p', {}, 'Vos rushs ne quittent pas ce poste. L’export produit un fichier vidéo (WebM, ou MP4 selon le navigateur) prêt pour l’intranet, les réseaux sociaux ou Tube-Pédagogie / PeerTube.')),
      h('div', { class: 's-grid' }, db.list('projets').map((p) => { const d = total(p); return h('div', { class: 'fr-card fr-enlarge-link' }, h('div', { class: 'fr-card__body' }, h('div', { class: 'fr-card__content' }, h('h2', { class: 'fr-card__title' }, h('a', { href: '#/montage/' + p.id }, p.nom)), h('p', { class: 'fr-card__desc' }, `${p.format} · ${p.clips.length} plan(s) · ${fmtT(d)}`), h('div', { class: 'fr-card__end' }, h('p', { class: 'fr-card__detail' }, 'Modifié le ' + S.fmtDT(p.majLe)))))); })));
  }
  const total = (p) => p.clips.reduce((s, c) => s + Number(c.duree || 0), 0);
  const fmtT = (t) => `${Math.floor(t / 60)}:${S.pad(Math.floor(t % 60))}`;

  async function express() {
    const x = await S.formModal('Vidéo express', [
      { name: 'titre', label: 'Titre de la vidéo', required: true, placeholder: 'Journée portes ouvertes du lycée agricole' },
      { name: 'format', label: 'Format', type: 'select', required: true, options: Object.keys(FORMATS) },
      { name: 'messages', label: 'Messages clés (un par ligne → un carton chacun)', type: 'textarea', rows: 5, required: true, placeholder: 'Samedi 14 mars, de 9h à 17h\nVisite des ateliers et de l’exploitation\nRencontre avec les enseignants' },
      { name: 'images', label: 'Photos ou vidéos à intercaler (facultatif)', type: 'file' },
      { name: 'fin', label: 'Carton de fin', default: 'Plus d’informations : ' + S.settings().entite },
      { name: 'style', label: 'Style', type: 'select', required: true, options: Object.entries(STYLES).map(([value, label]) => ({ value, label })), default: 'bleu' },
    ], {}, { taille: 'wide', okLabel: 'Générer' });
    if (!x) return;
    const p = nouveauProjet(x.titre, x.format);
    p.clips = [{ id: S.uid('c'), type: 'titre', nom: 'Ouverture', duree: 4, titre: x.titre, sousTitre: S.settings().entite, style: x.style, transition: 'fondu' }];
    const files = [...(x.images || [])];
    const msgs = x.messages.split('\n').map((m) => m.trim()).filter(Boolean);
    for (let i = 0; i < Math.max(msgs.length, files.length); i++) {
      const f = files[i];
      if (f) { const cl = await importer(f); if (cl) p.clips.push(Object.assign(cl, { legende: msgs[i] || '', transition: 'fondu', kenburns: true })); }
      else if (msgs[i]) p.clips.push({ id: S.uid('c'), type: 'titre', nom: 'Message ' + (i + 1), duree: 3.5, titre: msgs[i], sousTitre: '', style: x.style === 'bleu' ? 'blanc' : 'bleu', transition: 'fondu' });
    }
    p.clips.push({ id: S.uid('c'), type: 'titre', nom: 'Fin', duree: 4, titre: x.fin, sousTitre: '', style: x.style, transition: 'fondu', marque: true });
    db.save('projets', p);
    S.go('montage/' + p.id);
  }
  async function importer(f) {
    const type = f.type.startsWith('image') ? 'image' : f.type.startsWith('video') ? 'video' : f.type.startsWith('audio') ? 'audio' : null;
    if (!type) { S.toast('Format non pris en charge : ' + f.name, 'warning'); return null; }
    const fid = await S.files.put(f);
    let duree = 4;
    if (type !== 'image') { const el = await getMedia(fid, type); duree = isFinite(el.duration) ? Math.round(el.duration * 10) / 10 : 5; }
    return { id: S.uid('c'), type, fid, nom: f.name, duree, debutSource: 0, volume: 1, transition: 'aucune' };
  }

  /* ---------- Rendu ---------- */
  let playing = false, raf = 0, audioCtx = null, recDest = null;
  const srcNodes = new WeakMap();
  const stop = () => { playing = false; cancelAnimationFrame(raf); Object.values(media).forEach((m) => m.pause && m.pause()); };
  function wrap(ctx, text, x, y, maxW, lh, align = 'center') {
    const words = String(text || '').split(/\s+/); const lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    const y0 = y - ((lines.length - 1) * lh) / 2;
    ctx.textAlign = align; lines.forEach((l, i) => ctx.fillText(l, x, y0 + i * lh));
    return lines.length;
  }
  function drawMarque(ctx, W, H, x, y, s, dark) {
    const fw = 70 * s;
    ctx.fillStyle = '#000091'; ctx.fillRect(x, y, fw / 3, 24 * s); ctx.fillStyle = '#fff'; ctx.fillRect(x + fw / 3, y, fw / 3, 24 * s); ctx.fillStyle = '#e1000f'; ctx.fillRect(x + (2 * fw) / 3, y, fw / 3, 24 * s);
    ctx.fillStyle = dark ? '#fff' : '#161616'; ctx.font = `700 ${19 * s}px Marianne, Arial`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    S.marqueTexte().toUpperCase().split(/\s(?=DE |DU |ET |BRETAGNE|ALIMENTAIRE|FRANÇAISE)/).slice(0, 4).forEach((l, i) => ctx.fillText(l, x, y + 32 * s + i * 22 * s));
    ctx.font = `italic ${13 * s}px Marianne, Arial`; ['Liberté', 'Égalité', 'Fraternité'].forEach((l, i) => ctx.fillText(l, x, y + 32 * s + 4 * 22 * s + i * 15 * s));
    ctx.textBaseline = 'alphabetic';
  }
  function drawClip(ctx, p, clip, local, W, H) {
    const s = Math.min(W, H) / 1080;
    if (clip.type === 'titre' || clip.type === 'couleur') {
      const st = clip.style || 'bleu';
      const bg = { bleu: '#000091', blanc: '#ffffff', noir: '#111111', rouge: '#e1000f' }[st];
      const fg = st === 'blanc' ? '#000091' : '#ffffff';
      ctx.fillStyle = clip.fond || bg; ctx.fillRect(0, 0, W, H);
      // barre tricolore animée
      const k = Math.min(1, local / 0.8);
      const bw = W * 0.18 * k, bx = W / 2 - bw / 2, by = H * 0.5 - 160 * s;
      ctx.fillStyle = '#000091'; ctx.fillRect(bx, by, bw / 3, 10 * s); ctx.fillStyle = st === 'blanc' ? '#ddd' : '#fff'; ctx.fillRect(bx + bw / 3, by, bw / 3, 10 * s); ctx.fillStyle = '#e1000f'; ctx.fillRect(bx + (2 * bw) / 3, by, bw / 3, 10 * s);
      const a = Math.min(1, local / 0.6);
      ctx.globalAlpha *= a;
      ctx.fillStyle = fg; ctx.textBaseline = 'middle';
      ctx.font = `800 ${(clip.taille || 78) * s}px Marianne, Arial`;
      const n = wrap(ctx, clip.titre, W / 2, H / 2 - (clip.sousTitre ? 30 * s : 0) + (1 - a) * 20 * s, W * 0.8, (clip.taille || 78) * 1.15 * s);
      if (clip.sousTitre) { ctx.font = `400 ${38 * s}px Marianne, Arial`; ctx.globalAlpha *= 0.9; wrap(ctx, clip.sousTitre, W / 2, H / 2 + (n * (clip.taille || 78) * 0.6 + 40) * s, W * 0.8, 46 * s); }
      ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
      if (clip.marque) drawMarque(ctx, W, H, W / 2 - 110 * s, H - 260 * s, 1.6 * s, st !== 'blanc');
      return;
    }
    const el = media[clip.fid];
    if (!el) { ctx.fillStyle = '#222'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fff'; ctx.font = `${30 * s}px Marianne, Arial`; ctx.textAlign = 'center'; ctx.fillText('Chargement…', W / 2, H / 2); return; }
    const iw = el.videoWidth || el.naturalWidth || W, ih = el.videoHeight || el.naturalHeight || H;
    let sc = clip.cadrage === 'contenir' ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih);
    if (clip.kenburns) sc *= 1 + 0.12 * (local / Math.max(0.1, clip.duree));
    const dw = iw * sc, dh = ih * sc;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    try { ctx.drawImage(el, (W - dw) / 2, (H - dh) / 2, dw, dh); } catch (e) { /* frame indisponible */ }
    if (clip.legende) {
      ctx.font = `700 ${46 * s}px Marianne, Arial`; ctx.textBaseline = 'middle';
      const tw = Math.min(W * 0.86, ctx.measureText(clip.legende).width + 60 * s);
      ctx.fillStyle = 'rgba(0,0,145,.92)'; ctx.fillRect(60 * s, H - 230 * s, tw, 90 * s);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(clip.legende, 90 * s, H - 185 * s, tw - 60 * s); ctx.textBaseline = 'alphabetic';
    }
    if (clip.bandeau) {
      const [nom, fonction] = clip.bandeau.split('|');
      ctx.fillStyle = '#fff'; ctx.fillRect(60 * s, H - 330 * s, 14 * s, 110 * s);
      ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fillRect(74 * s, H - 330 * s, 640 * s, 110 * s);
      ctx.fillStyle = '#000091'; ctx.font = `800 ${40 * s}px Marianne, Arial`; ctx.textAlign = 'left'; ctx.fillText(nom || '', 100 * s, H - 280 * s, 590 * s);
      ctx.fillStyle = '#161616'; ctx.font = `400 ${28 * s}px Marianne, Arial`; ctx.fillText(fonction || '', 100 * s, H - 240 * s, 590 * s);
    }
  }
  function segAt(p, t) { let acc = 0; for (let i = 0; i < p.clips.length; i++) { const c = p.clips[i]; if (t < acc + Number(c.duree)) return { i, clip: c, start: acc, local: t - acc }; acc += Number(c.duree); } const c = p.clips[p.clips.length - 1]; return c ? { i: p.clips.length - 1, clip: c, start: acc - c.duree, local: c.duree } : null; }
  function render(ctx, p, t) {
    const [W, H] = FORMATS[p.format] || FORMATS['16:9'];
    ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const sg = segAt(p, t); if (!sg) return;
    drawClip(ctx, p, sg.clip, sg.local, W, H);
    const nx = p.clips[sg.i + 1];
    if (nx && nx.transition === 'fondu' && sg.local > sg.clip.duree - TR) {
      ctx.globalAlpha = (sg.local - (sg.clip.duree - TR)) / TR; drawClip(ctx, p, nx, 0, W, H); ctx.globalAlpha = 1;
    }
    if (sg.i === 0 && sg.local < 0.5) { ctx.fillStyle = `rgba(0,0,0,${1 - sg.local / 0.5})`; ctx.fillRect(0, 0, W, H); }
    const s = Math.min(W, H) / 1080, hb = p.habillage || {};
    if (hb.marque && !(sg.clip.type === 'titre')) { ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(30 * s, 30 * s, 230 * s, 190 * s); drawMarque(ctx, W, H, 45 * s, 45 * s, 1 * s, false); }
    if (hb.filigrane) { ctx.font = `700 ${26 * s}px Marianne, Arial`; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.textAlign = 'right'; ctx.fillText(hb.filigrane, W - 40 * s, 60 * s); }
    const stt = (p.soustitres || []).find((x) => t >= x.debut && t < x.fin);
    if (stt) {
      ctx.font = `700 ${44 * s}px Marianne, Arial`; ctx.textBaseline = 'middle';
      const lines = []; let cur = ''; for (const w of stt.texte.split(/\s+/)) { const tt = cur ? cur + ' ' + w : w; if (ctx.measureText(tt).width > W * 0.8 && cur) { lines.push(cur); cur = w; } else cur = tt; } lines.push(cur);
      lines.forEach((l, i) => { const y = H - 90 * s - (lines.length - 1 - i) * 58 * s; const w = ctx.measureText(l).width; ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(W / 2 - w / 2 - 18 * s, y - 30 * s, w + 36 * s, 60 * s); ctx.fillStyle = hb.couleurST || '#fff'; ctx.textAlign = 'center'; ctx.fillText(l, W / 2, y); });
      ctx.textBaseline = 'alphabetic';
    }
  }

  /* ---------- Montage ---------- */
  function montage(v, id) {
    const p = db.get('projets', id);
    if (!p) return S.add(v, S.alert('Projet introuvable', '', 'error'));
    p.audio = p.audio || []; p.soustitres = p.soustitres || []; p.habillage = p.habillage || { marque: true };
    const save = S.debounce(() => db.save('projets', p, true), 300);
    let t = 0, sel = { kind: 'clip', id: p.clips[0]?.id };
    const [W, H] = FORMATS[p.format];
    const cv = h('canvas', { width: W, height: H, 'aria-label': 'Aperçu de la vidéo' });
    const ctx = cv.getContext('2d');
    const time = h('span', { class: 's-mono' });
    const seek = h('input', { type: 'range', min: 0, step: 0.01, value: 0, 'aria-label': 'Position', oninput: (e) => { setT(+e.target.value); } });
    const playBtn = S.btn('Lecture', () => (playing ? pause() : play()), 'fr-btn--sm', 'fr-icon-play-circle-line');
    const tl = h('div', { class: 'vd-tl' });
    const lib = h('div', { class: 's-side vd-lib' });
    const insp = h('div', { class: 's-side s-side--right' });
    const pps = 40; // pixels par seconde
    const tot = () => total(p);
    const draw = () => { render(ctx, p, t); seek.max = tot(); seek.value = t; time.textContent = `${fmtT(t)} / ${fmtT(tot())}`; const hd = tl.querySelector('.vd-head'); if (hd) hd.style.left = 5.5 * 16 + 12 + t * pps + 'px'; };
    async function prepare() { for (const c of [...p.clips, ...p.audio]) if (c.fid) { try { await getMedia(c.fid, c.type || 'audio'); } catch (e) { c.manquant = true; } } }
    function syncMedia(force) {
      const sg = segAt(p, t);
      const actifs = new Set();
      if (sg && sg.clip.type === 'video') {
        const el = media[sg.clip.fid];
        if (el) { actifs.add(el); el.volume = Math.min(1, Number(sg.clip.volume ?? 1)); el.muted = Number(sg.clip.volume) === 0; const want = Number(sg.clip.debutSource || 0) + sg.local; if (force || Math.abs(el.currentTime - want) > 0.25) el.currentTime = want; if (playing && el.paused) el.play().catch(() => {}); if (!playing) el.pause(); }
        const nx = p.clips[sg.i + 1]; if (nx && nx.type === 'video' && nx.transition === 'fondu' && sg.local > sg.clip.duree - TR) { const e2 = media[nx.fid]; if (e2) { actifs.add(e2); if (playing && e2.paused) { e2.currentTime = nx.debutSource || 0; e2.play().catch(() => {}); } } }
      }
      for (const a of p.audio) {
        const el = media[a.fid]; if (!el) continue;
        const local = t - Number(a.debut || 0);
        if (local >= 0 && local < (el.duration || 1e9)) { actifs.add(el); const fin = tot() - t; el.volume = Math.max(0, Math.min(1, Number(a.volume ?? 0.6) * Math.min(1, local / 1.5, fin / 2))); if (force || Math.abs(el.currentTime - local) > 0.3) el.currentTime = local; if (playing && el.paused) el.play().catch(() => {}); if (!playing) el.pause(); }
      }
      Object.values(media).forEach((m) => { if (m.pause && !actifs.has(m)) m.pause(); });
    }
    const setT = (x) => { t = Math.max(0, Math.min(tot(), x)); syncMedia(true); draw(); setTimeout(draw, 120); };
    function routeAudio() {
      if (!audioCtx) { audioCtx = new AudioContext(); recDest = audioCtx.createMediaStreamDestination(); }
      Object.values(media).forEach((m) => { if (m.tagName && m.tagName !== 'IMG' && !srcNodes.has(m)) { const n = audioCtx.createMediaElementSource(m); n.connect(audioCtx.destination); n.connect(recDest); srcNodes.set(m, n); } });
      if (audioCtx.state === 'suspended') audioCtx.resume();
    }
    function play(onEnd) {
      routeAudio();
      if (t >= tot() - 0.05) t = 0;
      playing = true; playBtn.textContent = 'Pause';
      let last = performance.now();
      syncMedia(true);
      const loop = (now) => {
        if (!playing) return;
        t += (now - last) / 1000; last = now;
        if (t >= tot()) { t = tot(); pause(); draw(); onEnd && onEnd(); return; }
        syncMedia(false); draw();
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }
    function pause() { stop(); playBtn.textContent = 'Lecture'; }

    /* Bibliothèque */
    function drawLib() {
      S.clear(lib);
      S.add(lib, h('p', { class: 's-sidetitle' }, 'Ajouter'),
        h('div', { class: 'fr-btns-group fr-btns-group--sm fr-btns-group--icon-left' },
          S.btn('Vidéos, photos, musique', async () => { const fs = await S.pickFile('video/*,image/*,audio/*', true); for (const f of fs || []) { const c = await importer(f); if (!c) continue; if (c.type === 'audio') p.audio.push({ id: c.id, fid: c.fid, nom: c.nom, debut: 0, volume: 0.5 }); else p.clips.push(c); } save(); await prepare(); drawAll(); }, 'fr-btn--sm', 'fr-icon-upload-line'),
          S.btn('Carton titre', () => { p.clips.push({ id: S.uid('c'), type: 'titre', nom: 'Carton', duree: 3, titre: 'Votre texte', sousTitre: '', style: 'bleu', transition: 'fondu' }); sel = { kind: 'clip', id: p.clips[p.clips.length - 1].id }; save(); drawAll(); }, 'fr-btn--sm fr-btn--secondary', 'fr-icon-edit-line'),
          S.btn('Filmer (webcam)', () => enregistrer('camera'), 'fr-btn--sm fr-btn--secondary', 'fr-icon-camera-line'),
          S.btn('Enregistrer l’écran', () => enregistrer('ecran'), 'fr-btn--sm fr-btn--secondary', 'fr-icon-film-line'),
          S.btn('Voix off (micro)', () => enregistrer('micro'), 'fr-btn--sm fr-btn--secondary', 'fr-icon-mic-line')),
        h('p', { class: 's-sidetitle fr-mt-2w' }, 'Habillage'),
        (() => { const f = S.form([{ name: 'marque', label: 'Bloc-marque en incrustation', type: 'checkbox' }, { name: 'filigrane', label: 'Mention en haut à droite', placeholder: '#Agriculture' }, { name: 'couleurST', label: 'Couleur des sous-titres', type: 'color', default: '#ffffff' }], p.habillage); const u = () => { Object.assign(p.habillage, f.get()); save(); draw(); }; f.el.addEventListener('input', u); f.el.addEventListener('change', u); return f.el; })(),
        h('p', { class: 's-sidetitle fr-mt-2w' }, 'Exporter'),
        S.btn('Exporter la vidéo', exporter, 'fr-btn--sm', 'fr-icon-download-line'),
        S.btn('Exporter une image (vignette)', () => cv.toBlob((b) => S.download(S.slug(p.nom) + '-vignette.png', b), 'image/png'), 'fr-btn--sm fr-btn--tertiary fr-mt-1w', 'fr-icon-image-line'),
        h('p', { class: 's-small s-mention fr-mt-1w' }, 'L’export se fait en temps réel : laissez l’onglet visible pendant la durée de la vidéo.'));
    }
    async function enregistrer(mode) {
      let stream;
      try {
        stream = mode === 'ecran' ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }) : await navigator.mediaDevices.getUserMedia(mode === 'micro' ? { audio: true } : { video: { width: 1280, height: 720 }, audio: true });
      } catch (e) { return S.toast('Accès refusé : ' + e.message, 'error'); }
      const mime = mode === 'micro' ? (MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '') : (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus') ? 'video/webm;codecs=vp9,opus' : 'video/webm');
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : {});
      const chunks = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const bandeau = h('div', { class: 'vd-rec' }, '● Enregistrement en cours — ', h('button', { class: 'fr-btn fr-btn--sm fr-btn--secondary', style: 'background:#fff', onclick: () => rec.stop() }, 'Arrêter'));
      document.body.append(bandeau);
      if (mode === 'micro' && p.clips.length) { t = 0; play(); }
      rec.onstop = async () => {
        bandeau.remove(); stream.getTracks().forEach((x) => x.stop()); pause();
        const blob = new Blob(chunks, { type: rec.mimeType });
        const f = new File([blob], `${{ camera: 'webcam', ecran: 'ecran', micro: 'voix-off' }[mode]}-${S.hm(new Date()).replace(':', 'h')}.webm`, { type: rec.mimeType });
        const c = await importer(f); if (!c) return;
        if (mode === 'micro') p.audio.push({ id: c.id, fid: c.fid, nom: c.nom, debut: 0, volume: 1 }); else p.clips.push(c);
        save(); await prepare(); drawAll(); S.toast('Enregistrement ajouté', 'success');
      };
      rec.start(500);
      stream.getVideoTracks()[0]?.addEventListener('ended', () => rec.state !== 'inactive' && rec.stop());
    }
    async function exporter() {
      await document.fonts.load('800 40px Marianne').catch(() => {});
      routeAudio();
      const types = ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      const mime = types.find((x) => MediaRecorder.isTypeSupported(x)) || '';
      const stream = new MediaStream([...cv.captureStream(30).getVideoTracks(), ...recDest.stream.getAudioTracks()]);
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8e6 });
      const chunks = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const prog = h('progress', { max: tot(), value: 0, style: 'width:100%' });
      const m = S.modal({ titre: 'Export en cours…', taille: 'small', body: h('div', {}, h('p', {}, `Format : ${mime.split(';')[0] || 'navigateur'} — durée ${fmtT(tot())}. Gardez cet onglet visible.`), prog) });
      const iv = setInterval(() => { prog.value = t; }, 250);
      rec.onstop = () => { clearInterval(iv); m.close(); const ext = mime.includes('mp4') ? 'mp4' : 'webm'; S.download(`${S.slug(p.nom)}.${ext}`, new Blob(chunks, { type: mime })); S.toast('Vidéo exportée', 'success'); };
      t = 0; syncMedia(true); draw();
      await S.sleep(300);
      rec.start(250);
      play(() => setTimeout(() => rec.stop(), 300));
    }

    /* Timeline */
    const colors = { titre: '#000091', video: '#3a3a3a', image: '#18753c', couleur: '#a558a0' };
    function drawTL() {
      S.clear(tl);
      const blocks = h('div', { class: 'vd-blocks' });
      p.clips.forEach((c, i) => {
        const b = h('div', { class: 'vd-blk' + (sel.kind === 'clip' && sel.id === c.id ? ' sel' : ''), draggable: 'true', title: `${c.nom} — ${c.duree} s`, style: { width: Math.max(24, c.duree * pps - 2) + 'px', background: colors[c.type] || '#666' },
          onclick: () => { sel = { kind: 'clip', id: c.id }; let acc = 0; for (let k = 0; k < i; k++) acc += Number(p.clips[k].duree); setT(acc + 0.01); drawTL(); drawInsp(); },
          ondragstart: (e) => e.dataTransfer.setData('text/plain', String(i)), ondragover: (e) => e.preventDefault(),
          ondrop: (e) => { e.preventDefault(); const from = +e.dataTransfer.getData('text/plain'); const [m] = p.clips.splice(from, 1); p.clips.splice(i, 0, m); save(); drawAll(); } },
          h('span', {}, (c.transition === 'fondu' && i ? '◢ ' : '') + (c.type === 'titre' ? '𝐓 ' + (c.titre || '') : c.nom)));
        if ((c.type === 'image' || c.type === 'video') && media[c.fid]) { try { const tc = document.createElement('canvas'); tc.width = 96; tc.height = 54; const el = media[c.fid]; tc.getContext('2d').drawImage(el, 0, 0, 96, 54); b.style.backgroundImage = `url(${tc.toDataURL()})`; } catch (e) { /* vignette indisponible */ } }
        blocks.append(b);
      });
      const audioRow = h('div', { class: 'vd-blocks', style: { minHeight: '2rem' } }, p.audio.map((a) => { const d = media[a.fid]?.duration || 10; return h('div', { class: 'vd-abs', style: { left: a.debut * pps + 'px', width: Math.min(d, tot() - a.debut) * pps + 'px', background: '#009081', outline: sel.kind === 'audio' && sel.id === a.id ? '3px solid var(--border-action-high-blue-france)' : '' }, onclick: () => { sel = { kind: 'audio', id: a.id }; drawTL(); drawInsp(); } }, '♪ ' + a.nom); }));
      const stRow = h('div', { class: 'vd-blocks', style: { minHeight: '2rem' } }, p.soustitres.map((x) => h('div', { class: 'vd-abs', title: x.texte, style: { left: x.debut * pps + 'px', width: Math.max(8, (x.fin - x.debut) * pps) + 'px', background: '#c3992a', outline: sel.kind === 'st' && sel.id === x.id ? '3px solid var(--border-action-high-blue-france)' : '' }, onclick: () => { sel = { kind: 'st', id: x.id }; setT(x.debut + 0.01); drawTL(); drawInsp(); } }, x.texte)));
      const ruler = h('div', { class: 'vd-blocks', style: { minHeight: '1rem', cursor: 'pointer' }, onclick: (e) => { const r = e.currentTarget.getBoundingClientRect(); setT((e.clientX - r.left) / pps); } }, [...Array(Math.ceil(tot()) + 1)].map((_, i) => h('span', { style: { position: 'absolute', left: i * pps + 'px', fontSize: '.65rem', color: 'var(--text-mention-grey)' } }, i % 5 === 0 ? fmtT(i) : '·')));
      S.add(tl, h('div', { class: 'vd-head' }),
        h('div', { class: 'vd-row', style: { minHeight: '1rem' } }, h('span', { class: 'lbl' }, 'Temps'), ruler),
        h('div', { class: 'vd-row' }, h('span', { class: 'lbl' }, 'Images'), blocks),
        h('div', { class: 'vd-row', style: { minHeight: '2rem' } }, h('span', { class: 'lbl' }, 'Son'), audioRow),
        h('div', { class: 'vd-row', style: { minHeight: '2rem' } }, h('span', { class: 'lbl' }, 'Sous-titres'), stRow));
      draw();
    }

    /* Inspecteur */
    function drawInsp() {
      S.clear(insp);
      const del = (arr, idd) => { const k = arr.findIndex((x) => x.id === idd); if (k >= 0) arr.splice(k, 1); sel = {}; save(); drawAll(); };
      const bind = (obj, fields) => { const f = S.form(fields, obj); const u = () => { Object.assign(obj, f.get()); ['duree', 'debutSource', 'volume', 'debut', 'fin', 'taille'].forEach((k) => { if (obj[k] != null && obj[k] !== '') obj[k] = Number(obj[k]); }); save(); drawTL(); }; f.el.addEventListener('input', u); f.el.addEventListener('change', u); return f.el; };
      if (sel.kind === 'clip') {
        const c = p.clips.find((x) => x.id === sel.id);
        if (c) {
          const base = [{ name: 'nom', label: 'Nom du plan' }, { name: 'duree', label: 'Durée (s)', type: 'number', step: 0.1, min: 0.5 }, { name: 'transition', label: 'Entrée', type: 'select', required: true, options: [{ value: 'aucune', label: 'Coupe franche' }, { value: 'fondu', label: 'Fondu enchaîné' }] }];
          const spec = c.type === 'titre' ? [{ name: 'titre', label: 'Titre', type: 'textarea', rows: 2 }, { name: 'sousTitre', label: 'Sous-titre' }, { name: 'style', label: 'Style', type: 'select', required: true, options: Object.entries(STYLES).map(([value, label]) => ({ value, label })) }, { name: 'taille', label: 'Taille du titre', type: 'number', default: 78, min: 30, max: 160 }, { name: 'marque', label: 'Afficher le bloc-marque', type: 'checkbox' }]
            : [{ name: 'legende', label: 'Légende (bandeau bleu)' }, { name: 'bandeau', label: 'Synthé « Nom | Fonction »', placeholder: 'Marie Le Goff | Cheffe du service' }, { name: 'cadrage', label: 'Cadrage', type: 'select', required: true, options: [{ value: 'remplir', label: 'Remplir l’écran' }, { value: 'contenir', label: 'Image entière (bandes)' }], default: 'remplir' }, { name: 'kenburns', label: 'Zoom lent (effet Ken Burns)', type: 'checkbox' },
              ...(c.type === 'video' ? [{ name: 'debutSource', label: 'Début dans le rush (s)', type: 'number', step: 0.1, min: 0 }, { name: 'volume', label: 'Volume (0 = muet)', type: 'number', step: 0.1, min: 0, max: 1 }] : [])];
          S.add(insp, h('h2', { class: 'fr-h6' }, { titre: 'Carton titre', video: 'Plan vidéo', image: 'Photo' }[c.type]), bind(c, [...base, ...spec]),
            h('div', { class: 'fr-btns-group fr-btns-group--inline-sm' }, S.btn('Dupliquer', () => { const x = S.clone(c); x.id = S.uid('c'); p.clips.splice(p.clips.indexOf(c) + 1, 0, x); save(); drawAll(); }, 'fr-btn--secondary fr-btn--sm'), S.btn('Couper ici', () => { const sg = segAt(p, t); if (sg?.clip !== c || sg.local < 0.3 || sg.local > c.duree - 0.3) return S.toast('Placez la tête de lecture dans ce plan', 'info'); const x = S.clone(c); x.id = S.uid('c'); x.duree = Math.round((c.duree - sg.local) * 10) / 10; x.debutSource = Number(c.debutSource || 0) + sg.local; x.transition = 'aucune'; c.duree = Math.round(sg.local * 10) / 10; p.clips.splice(p.clips.indexOf(c) + 1, 0, x); save(); drawAll(); }, 'fr-btn--secondary fr-btn--sm'), S.btn('Supprimer', () => del(p.clips, c.id), 'fr-btn--tertiary fr-btn--sm')));
        }
      } else if (sel.kind === 'audio') {
        const a = p.audio.find((x) => x.id === sel.id);
        if (a) S.add(insp, h('h2', { class: 'fr-h6' }, 'Piste son'), h('p', { class: 's-small' }, a.nom), bind(a, [{ name: 'debut', label: 'Démarre à (s)', type: 'number', step: 0.1, min: 0 }, { name: 'volume', label: 'Volume (fondu automatique début/fin)', type: 'number', step: 0.05, min: 0, max: 1 }]), S.btn('Supprimer', () => del(p.audio, a.id), 'fr-btn--tertiary fr-btn--sm'));
      } else if (sel.kind === 'st') {
        const x = p.soustitres.find((z) => z.id === sel.id);
        if (x) S.add(insp, h('h2', { class: 'fr-h6' }, 'Sous-titre'), bind(x, [{ name: 'texte', label: 'Texte', type: 'textarea', rows: 3 }, { name: 'debut', label: 'Début (s)', type: 'number', step: 0.1 }, { name: 'fin', label: 'Fin (s)', type: 'number', step: 0.1 }]), S.btn('Supprimer', () => del(p.soustitres, x.id), 'fr-btn--tertiary fr-btn--sm'));
      }
      S.add(insp, h('hr', { class: 'fr-mt-2w' }), h('h2', { class: 'fr-h6' }, 'Sous-titres (accessibilité)'),
        h('p', { class: 's-small s-mention' }, 'Obligatoires pour l’accessibilité des vidéos publiques (RGAA).'),
        h('div', { class: 'fr-btns-group fr-btns-group--sm fr-btns-group--icon-left' },
          S.btn('Ajouter à la position actuelle', () => { const x = { id: S.uid('s'), debut: Math.round(t * 10) / 10, fin: Math.round(Math.min(tot(), t + 3) * 10) / 10, texte: 'Texte du sous-titre' }; p.soustitres.push(x); p.soustitres.sort((a, b) => a.debut - b.debut); sel = { kind: 'st', id: x.id }; save(); drawAll(); }, 'fr-btn--sm fr-btn--secondary', 'fr-icon-add-line'),
          S.btn('Dicter pendant la lecture', dicter, 'fr-btn--sm fr-btn--secondary', 'fr-icon-mic-line'),
          S.btn('Importer .srt', async () => { const f = await S.pickFile('.srt,.vtt'); if (!f) return; const txt = await S.readText(f); const ts = (s) => { const m = s.trim().replace(',', '.').split(':'); return m.length === 3 ? +m[0] * 3600 + +m[1] * 60 + +m[2] : +m[0] * 60 + +m[1]; }; p.soustitres = txt.replace(/\r/g, '').split(/\n\n+/).map((b) => { const l = b.split('\n').filter((x) => !/^\d+$/.test(x.trim()) && x !== 'WEBVTT'); const tm = l.find((x) => x.includes('-->')); if (!tm) return null; const [a, z] = tm.split('-->'); return { id: S.uid('s'), debut: ts(a), fin: ts(z.split(' ')[1] ? z.trim().split(' ')[0] : z), texte: l.filter((x) => x !== tm).join(' ') }; }).filter(Boolean); save(); drawAll(); }, 'fr-btn--sm fr-btn--tertiary', 'fr-icon-upload-line'),
          S.btn('Exporter .srt', () => { const f = (x) => `${S.pad(Math.floor(x / 3600))}:${S.pad(Math.floor((x % 3600) / 60))}:${S.pad(Math.floor(x % 60))},${String(Math.round((x % 1) * 1000)).padStart(3, '0')}`; S.download(S.slug(p.nom) + '.srt', p.soustitres.map((x, i) => `${i + 1}\n${f(x.debut)} --> ${f(x.fin)}\n${x.texte}\n`).join('\n')); }, 'fr-btn--sm fr-btn--tertiary', 'fr-icon-download-line')));
    }
    function dicter() {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return S.toast('La reconnaissance vocale n’est pas disponible dans ce navigateur (utilisez Chrome ou Edge).', 'warning', 8000);
      const r = new SR(); r.lang = 'fr-FR'; r.continuous = true; r.interimResults = false;
      let debut = t;
      r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) { const txt = e.results[i][0].transcript.trim(); if (txt) { p.soustitres.push({ id: S.uid('s'), debut: Math.round(debut * 10) / 10, fin: Math.round(Math.max(debut + 1, t) * 10) / 10, texte: txt.charAt(0).toUpperCase() + txt.slice(1) }); debut = t; save(); drawTL(); } } };
      r.onspeechstart = () => { debut = t; };
      r.onend = () => { if (playing) try { r.start(); } catch (e) { /* déjà lancé */ } };
      S.toast('Parlez en même temps que la vidéo : chaque phrase devient un sous-titre. Pause pour arrêter.', 'info', 7000);
      r.start(); play(() => r.stop());
      const chk = setInterval(() => { if (!playing) { clearInterval(chk); r.onend = null; r.stop(); } }, 300);
    }
    function drawAll() { drawLib(); drawTL(); drawInsp(); }

    const titre = h('input', { class: 'fr-input', value: p.nom, 'aria-label': 'Titre', style: 'max-width:22rem;margin:0', oninput: (e) => { p.nom = e.target.value; save(); } });
    S.add(v,
      h('div', { class: 'wf-top', style: 'display:flex;gap:.5rem;align-items:center;padding:.5rem 1rem;border-bottom:1px solid var(--border-default-grey)' }, h('a', { class: 'fr-btn fr-btn--tertiary-no-outline fr-btn--sm fr-icon-arrow-left-line fr-btn--icon-left', href: '#/projets' }, 'Mes vidéos'), titre, h('span', { class: 's-mention s-small' }, p.format)),
      h('div', { class: 's-work' }, lib, h('div', { class: 's-center', style: 'display:flex;flex-direction:column' }, h('div', { class: 'vd-stage' }, cv), h('div', { class: 'vd-ctrl' }, playBtn, S.iconBtn('Début', 'fr-icon-arrow-left-s-line', () => setT(0)), seek, time), tl), insp));
    const hd = document.querySelector('.fr-header'); document.documentElement.style.setProperty('--s-head', (hd.offsetHeight + 52) + 'px');
    document.fonts.load('800 40px Marianne').finally(() => draw());
    prepare().then(drawAll);
    drawAll();
    document.addEventListener('keydown', function k(e) { if (!document.body.contains(cv)) return document.removeEventListener('keydown', k); if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); playing ? pause() : play(); } });
  }

  function aide(c) {
    S.add(c, h('h1', { class: 'fr-h3' }, 'Mode d’emploi'),
      h('ol', {}, ['Créez un projet (ou utilisez « Vidéo express » : un titre, des messages, des photos, et la vidéo est montée automatiquement).', 'Ajoutez vos rushs (vidéos, photos, musique) ou enregistrez directement webcam, écran ou voix off.', 'Cliquez sur un plan de la frise pour le régler : durée, coupe, légende, synthé « Nom | Fonction », zoom lent, fondu.', 'Glissez-déposez les plans pour les réordonner ; espace = lecture/pause.', 'Ajoutez les sous-titres : manuellement, par import .srt, ou en les dictant pendant la lecture.', 'Exportez : le fichier (MP4 ou WebM selon le navigateur) se télécharge à la fin de la lecture.'].map((x) => h('li', {}, x))),
      S.callout('Bonnes pratiques', h('p', {}, 'Vidéos courtes (moins de 90 s pour les réseaux), sous-titres systématiques (beaucoup de vidéos sont regardées sans le son), droits à l’image recueillis, musiques libres de droits, et respect de la charte : bloc-marque, couleurs bleu France / rouge Marianne, police Marianne.')));
  }
})();
