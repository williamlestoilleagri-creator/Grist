/* Veille presse — Gestion — à coller dans l'onglet JavaScript du Custom Widget Builder de Grist */
/* Veille presse — noyau commun aux widgets Grist et à l'application locale.
 * Mode « grist »  : la page est un widget personnalisé (API plugin Grist, accès complet).
 * Mode « rest »   : la page est ouverte hors Grist (application locale) : API REST + clé API.
 */
(function () {
  'use strict';
  const V = (window.V = {});
  const qs = new URLSearchParams(location.search);
  V.mode = !qs.has('local') && window.self !== window.top && window.grist ? 'grist' : 'rest';

  /* ---------- Utilitaires ---------- */
  V.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  V.norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u2019\u2018\u00b4`]/g, "'").replace(/\u0153/g, 'oe');
  V.list = (v) => (Array.isArray(v) ? (v[0] === 'L' ? v.slice(1) : v) : v == null || v === '' ? [] : [v]);
  V.L = (arr) => ['L', ...arr];
  V.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  V.fmtDate = (s) => { if (!s) return ''; const d = new Date(typeof s === 'number' ? s * 1000 : s); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); };
  V.fmtDT = (s) => { if (!s) return ''; const d = new Date(typeof s === 'number' ? s * 1000 : s); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR') + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
  V.now = () => Math.floor(Date.now() / 1000);
  V.h = function (tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v; else if (k === 'html') el.innerHTML = v; else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v); else if (k in el && typeof v !== 'string') el[k] = v; else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    return el;
  };
  V.add = (el, ...kids) => { for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k))); return el; };
  V.toast = (msg, type = 'info', ms = 5000) => {
    let box = document.getElementById('v-toasts');
    if (!box) { box = V.h('div', { id: 'v-toasts', style: 'position:fixed;right:1rem;bottom:1rem;z-index:3000;display:flex;flex-direction:column;gap:.5rem;max-width:min(26rem,calc(100vw - 2rem))', 'aria-live': 'polite' }); document.body.append(box); }
    const t = V.h('div', { class: `fr-alert fr-alert--${type} fr-alert--sm`, style: 'background:var(--background-default-grey);box-shadow:0 4px 14px rgba(0,0,0,.2)' }, V.h('p', {}, msg));
    box.append(t); setTimeout(() => t.remove(), ms);
  };

  /* ---------- Réglages (options du widget ou navigateur) ---------- */
  const LSK = 'veille-premium:';
  let gristOptions = {};
  V.local = { get: (k, d) => { try { const v = localStorage.getItem(LSK + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(LSK + k, JSON.stringify(v)); } catch (e) { /* stockage bloqué */ } } };
  V.opt = (k, d) => (V.mode === 'grist' ? (gristOptions[k] ?? d) : V.local.get('opt:' + k, d));
  V.setOpt = async (k, v) => { if (V.mode === 'grist') { gristOptions[k] = v; try { await grist.setOption(k, v); } catch (e) { V.local.set('opt:' + k, v); } } else V.local.set('opt:' + k, v); };
  V.conf = () => Object.assign({ server: 'https://grist.numerique.gouv.fr', docId: '', apiKey: '' }, V.local.get('conf', {}));

  /* ---------- Accès aux données ---------- */
  let tok = null;
  async function access() {
    if (V.mode === 'grist') {
      if (!tok || Date.now() > tok.exp) { const t = await grist.docApi.getAccessToken({ readOnly: false }); tok = { base: t.baseUrl, q: 'auth=' + t.token, exp: Date.now() + Math.max(30, (t.ttl || 300) - 30) * 1000 }; }
      return { base: tok.base, q: tok.q, headers: {} };
    }
    const c = V.conf();
    if (!c.docId) throw new Error('Application locale : renseignez le serveur, l’identifiant du document et la clé API (Réglages).');
    return { base: c.server.replace(/\/+$/, '') + '/api/docs/' + encodeURIComponent(c.docId), q: '', headers: c.apiKey ? { Authorization: 'Bearer ' + c.apiKey } : {} };
  }
  async function rest(path, opt = {}) {
    const a = await access();
    const url = a.base + path + (a.q ? (path.includes('?') ? '&' : '?') + a.q : '');
    const r = await fetch(url, Object.assign({}, opt, { headers: Object.assign({}, a.headers, opt.headers || {}) }));
    if (!r.ok) throw new Error(`Grist ${r.status} : ${(await r.text()).slice(0, 250)}`);
    return r;
  }
  /** Lignes d'une table : [{id, Col: valeur…}] */
  V.rows = async (table) => {
    if (V.mode === 'grist') {
      const t = await grist.docApi.fetchTable(table);
      return (t.id || []).map((id, i) => { const o = { id }; for (const k of Object.keys(t)) o[k] = t[k][i]; return o; });
    }
    const j = await (await rest(`/tables/${table}/records`)).json();
    return j.records.map((r) => Object.assign({ id: r.id }, r.fields));
  };
  V.apply = async (actions) => {
    if (!actions.length) return { retValues: [] };
    if (V.mode === 'grist') return grist.docApi.applyUserActions(actions);
    const r = await rest('/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(actions) });
    return r.json();
  };
  V.tables = async () => {
    if (V.mode === 'grist') return (await V.rows('_grist_Tables')).map((t) => t.tableId);
    return (await (await rest('/tables')).json()).tables.map((t) => t.id);
  };
  V.columns = async (table) => {
    if (V.mode === 'grist') {
      const tabs = await V.rows('_grist_Tables'); const t = tabs.find((x) => x.tableId === table); if (!t) return [];
      return (await V.rows('_grist_Tables_column')).filter((c) => c.parentId === t.id).map((c) => c.colId);
    }
    try { return (await (await rest(`/tables/${table}/columns`)).json()).columns.map((c) => c.id); } catch (e) { return []; }
  };
  /** Dépôt de fichiers en pièces jointes : renvoie les identifiants */
  V.upload = async (files) => {
    const fd = new FormData(); for (const f of files) fd.append('upload', f, f.name);
    return (await rest('/attachments', { method: 'POST', body: fd })).json();
  };
  const blobs = {};
  V.attachmentURL = async (id) => {
    if (blobs[id]) return blobs[id];
    const r = await rest(`/attachments/${id}/download`);
    blobs[id] = URL.createObjectURL(await r.blob());
    return blobs[id];
  };
  V.attachmentInfo = async (id) => { try { return await (await rest(`/attachments/${id}`)).json(); } catch (e) { return {}; } };

  /* ---------- Structure attendue ---------- */
  V.SCHEMA = {
    Data_medias: [['Libelle', 'Text'], ['URL', 'Text'], ['Image_logo', 'Attachments'], ['Flux_RSS', 'Text', 'Une ou plusieurs adresses de flux RSS/Atom, une par ligne'], ['Mots_cles', 'Text', 'Mots-clés propres à ce média (séparés par des virgules), en plus des tags'], ['Premium', 'Bool', 'Articles réservés aux abonnés : un PDF sera à capturer'], ['Abonne_referent', 'Text', 'Agent titulaire de l’abonnement, chargé de la capture des PDF'], ['Pause_collecte', 'Bool', 'Cocher pour suspendre la collecte de ce média']],
    Data_tags: [['Libelle', 'Text']],
    Data_journaliste: [['Prenom', 'Text'], ['Nom', 'Text'], ['Media', 'Ref:Data_medias'], ['Tel', 'Text'], ['Email', 'Text']],
    Data_articles: [['Date_publication', 'DateTime:Europe/Paris'], ['Media', 'Ref:Data_medias'], ['Titre', 'Text'], ['Chapeau', 'Text'], ['Journaliste', 'RefList:Data_journaliste'], ['Article_complet', 'Attachments'], ['Lien', 'Text'], ['Tags', 'RefList:Data_tags'], ['Commentaire', 'Text'],
      ['Statut_PDF', 'Choice', 'Réservé abonnés / Demandé / Disponible / Sans objet', ['Réservé abonnés', 'Demandé', 'Disponible', 'Sans objet', 'À capturer']], ['Demande_par', 'Text', 'Agent qui a demandé le PDF'], ['Demande_le', 'DateTime:Europe/Paris', 'Date de la demande de PDF'], ['Source', 'Choice', 'Origine de la ligne', ['RSS', 'Manuel', 'Import licence']], ['Mots_cles_detectes', 'Text'], ['Capture_par', 'Text'], ['Capture_le', 'DateTime:Europe/Paris'], ['Guid', 'Text', 'Identifiant de l’article dans le flux (dédoublonnage)']],
  };
  const colInfo = ([id, type, desc, choices]) => Object.assign({ type, isFormula: false, label: id.replace(/_/g, ' ') }, desc ? { description: desc } : {}, choices ? { widgetOptions: JSON.stringify({ choices }) } : {});
  /** Compare la structure du document à celle attendue */
  V.verifier = async () => {
    const tables = await V.tables(); const manque = [];
    for (const [t, cols] of Object.entries(V.SCHEMA)) {
      if (!tables.includes(t)) { manque.push({ table: t, col: null }); continue; }
      const ex = await V.columns(t);
      cols.forEach((c) => { if (!ex.includes(c[0])) manque.push({ table: t, col: c }); });
      for (const c of cols.filter((x) => x[3] && ex.includes(x[0]))) {
        const wo = await V.optionsColonne(t, c[0]); const actuels = (wo.choices || []);
        if (c[3].some((v) => !actuels.includes(v))) manque.push({ table: t, col: c, choix: [...new Set([...actuels, ...c[3]])], wo });
      }
    }
    return manque;
  };
  V.optionsColonne = async (table, colId) => {
    try {
      if (V.mode === 'grist') { const tabs = await V.rows('_grist_Tables'); const t = tabs.find((x) => x.tableId === table); const c = (await V.rows('_grist_Tables_column')).find((x) => x.parentId === t.id && x.colId === colId); return JSON.parse(c.widgetOptions || '{}'); }
      const c = (await (await rest(`/tables/${table}/columns`)).json()).columns.find((x) => x.id === colId); return JSON.parse(c?.fields?.widgetOptions || '{}');
    } catch (e) { return {}; }
  };
  V.reparer = async (manque) => {
    const actions = [];
    const nouvelles = manque.filter((m) => !m.col).map((m) => m.table);
    // ordre : tables référencées d'abord
    for (const t of ['Data_medias', 'Data_tags', 'Data_journaliste', 'Data_articles'].filter((x) => nouvelles.includes(x))) {
      const cols = V.SCHEMA[t].map((c) => Object.assign({ id: c[0] }, colInfo(c)));
      if (t === 'Data_journaliste') cols.push({ id: 'Libelle', type: 'Any', isFormula: true, formula: '$Prenom + " " + $Nom' });
      actions.push(['AddTable', t, cols]);
    }
    manque.filter((m) => m.col && !m.choix && !nouvelles.includes(m.table)).forEach((m) => actions.push(['AddColumn', m.table, m.col[0], colInfo(m.col)]));
    manque.filter((m) => m.choix).forEach((m) => actions.push(['ModifyColumn', m.table, m.col[0], { widgetOptions: JSON.stringify(Object.assign({}, m.wo, { choices: m.choix })) }]));
    return V.apply(actions);
  };

  /* ---------- Chargement des données de veille ---------- */
  V.charger = async () => {
    const [articles, medias, tags, journalistes] = await Promise.all(['Data_articles', 'Data_medias', 'Data_tags', 'Data_journaliste'].map((t) => V.rows(t).catch(() => [])));
    return { articles, medias, tags, journalistes, media: Object.fromEntries(medias.map((m) => [m.id, m])), tag: Object.fromEntries(tags.map((t) => [t.id, t])), journaliste: Object.fromEntries(journalistes.map((j) => [j.id, j])) };
  };

  /* ---------- Filtres d'actualité (identiques au robot GitHub) ---------- */
  V.DOMAINES_EXCLUS = /(^|\.)(gouv\.fr|bretagne\.bzh|europa\.eu|inrae\.fr|anses\.fr|agencebio\.org|franceagrimer\.fr|chambres-agriculture[\w-]*\.fr|chambre-agriculture[\w-]*\.fr|institut-agro[\w-]*\.fr|onisep\.fr|service-public\.fr|vie-publique\.fr|parcoursup\.fr|pole-emploi\.fr|francetravail\.fr|indeed\.\w+|welcometothejungle\.com)$/i;
  V.PAGES_PERMANENTES = /^(btsa?|bac pro|bts|capa?|cs|certificat de sp[ée]cialisation|licence( pro)?|master|bp|brevet professionnel|bprea)\b|fiche m[ée]tier|offre d['’]emploi|\b(h\/f|f\/h|cdi|cdd)\b|\brecrute\b|\bstage\b|\balternance\b|conditions d['’]admission|mentions l[ée]gales|plan du site|charte graphique|nous contacter|qui sommes-nous/i;
  V.TYPES_EXCLUS = ['institutionnel', 'institutionnel européen', 'enseignement & recherche'];
  V.THEMES_SECONDAIRES = ['territoire breton'];
  V.hote = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  V.siteDuFlux = (f) => (String(f || '').match(/site(?::|%3A)([\w./-]+)/i) || [])[1] || '';
  V.mediaExclu = (m) => V.TYPES_EXCLUS.includes(String(m.Type_media || '').trim().toLowerCase()) || V.DOMAINES_EXCLUS.test(V.hote(m.URL)) || V.DOMAINES_EXCLUS.test(V.siteDuFlux(m.Flux_RSS).split('/')[0]);
  V.fraicheur = (url, jours = 7) => { try { const u = new URL(url); if (u.hostname === 'news.google.com' && u.searchParams.has('q') && !/when:\d/.test(u.searchParams.get('q'))) { u.searchParams.set('q', u.searchParams.get('q') + ` when:${jours}d`); return u.toString(); } } catch (e) { /* adresse non standard */ } return url; };

  /* ---------- Flux RSS ---------- */
  /* Lecture d'une adresse : en direct, puis via plusieurs relais publics (le premier qui répond est mémorisé) */
  const X = (s) => String(s == null ? '' : s).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
  V.RELAIS = [
    { nom: 'direct', url: (u) => u },
    { nom: 'allorigins', url: (u) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u) },
    { nom: 'codetabs', url: (u) => 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u) },
    { nom: 'rss2json', url: (u) => 'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(u), json: true },
    { nom: 'corsproxy', url: (u) => 'https://corsproxy.io/?url=' + encodeURIComponent(u) },
  ];
  const morts = new Set();
  V.resetRelais = () => morts.clear();
  V.fetchTexte = async (url, { diag, sansJson } = {}) => {
    const perso = V.opt('proxy', '');
    const liste = (perso && !/corsproxy\.io/.test(perso) ? [{ nom: 'relais personnalisé', url: (u) => perso.replace('{url}', encodeURIComponent(u)) }] : []).concat(V.RELAIS);
    const pref = V.local.get('relais', '');
    liste.sort((x, y) => (y.nom === pref) - (x.nom === pref));
    const echecs = [];
    for (const r of liste) {
      if (morts.has(r.nom) || (sansJson && r.json)) continue;
      try {
        const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), r.nom === 'direct' ? 6000 : 9000);
        const rep = await fetch(r.url(url), { signal: ctrl.signal }); clearTimeout(to);
        if (!rep.ok) throw new Error('HTTP ' + rep.status);
        let txt = await rep.text();
        if (r.json) {
          const j = JSON.parse(txt); if (j.status !== 'ok') throw new Error(j.message || 'réponse invalide');
          txt = '<rss><channel>' + (j.items || []).map((i) => `<item><title>${X(i.title)}</title><link>${X(i.link)}</link><guid>${X(i.guid || i.link)}</guid><pubDate>${X(i.pubDate)}</pubDate><author>${X(i.author)}</author><description>${X(i.description)}</description></item>`).join('') + '</channel></rss>';
        }
        if (!/<(rss|feed|rdf|html|channel)[\s>]/i.test(txt.slice(0, 3000))) throw new Error('contenu inattendu');
        if (r.nom !== 'direct') V.local.set('relais', r.nom);
        V.dernierRelais = r.nom;
        if (diag) diag.push(`✔ ${r.nom}`);
        return txt;
      } catch (e) { const reseau = e.name === 'AbortError' || e.message === 'Failed to fetch' || /HTTP (401|403|429|5\d\d)/.test(e.message); if (reseau && r.nom !== 'direct') morts.add(r.nom); echecs.push(`${r.nom} : ${e.name === 'AbortError' ? 'délai dépassé' : e.message === 'Failed to fetch' ? 'bloqué (CORS ou réseau)' : e.message}`); if (diag) diag.push('✖ ' + echecs[echecs.length - 1]); }
    }
    throw new Error('lecture impossible — ' + echecs.join(' · '));
  };
  const strip = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&rsquo;/g, '’').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(n)).replace(/\s+/g, ' ').trim();
  V.strip = strip;
  /** Retire « - Nom du média » en fin de titre */
  V.nettoyerTitre = (t, media) => { t = String(t || '').trim(); for (const m of [media].flat().filter(Boolean)) { const suf = ' - ' + m; if (t.toLowerCase().endsWith(suf.toLowerCase())) return t.slice(0, -suf.length).trim(); } return t; };
  /** Chapeau vide s'il ne fait que répéter le titre (cas de Google Actualités) */
  V.nettoyerChapeau = (c, titre, media) => { c = String(c || '').trim(); const n = (x) => V.norm(x).replace(/[^a-z0-9]/g, ''); const base = n(V.nettoyerTitre(titre, media)); const nc = n(c); if (!nc || nc === base || (nc.startsWith(base) && nc.length - base.length < 60)) return ''; return c; };
  V.parseFlux = (xml) => {
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    if (doc.querySelector('parsererror')) throw new Error('Contenu reçu non reconnu comme un flux RSS/Atom');
    const g = (el, ...tags) => { for (const t of tags) { const x = el.getElementsByTagName(t)[0]; if (x && x.textContent.trim()) return x.textContent.trim(); } return ''; };
    return [...doc.querySelectorAll('item, entry')].map((el) => {
      const l = [...el.getElementsByTagName('link')].find((x) => !x.getAttribute('rel') || x.getAttribute('rel') === 'alternate');
      const lien = (l && (l.getAttribute('href') || l.textContent.trim())) || g(el, 'guid');
      const auteur = g(el, 'dc:creator', 'creator', 'author') .replace(/\(.*?\)|<.*?>|[\w.+-]+@[\w.-]+/g, '').trim();
      const srcEl = el.getElementsByTagName('source')[0]; const source = srcEl ? srcEl.textContent.trim() : ''; let titre = strip(g(el, 'title')); if (source && titre.endsWith(' - ' + source)) titre = titre.slice(0, -(source.length + 3));
      return { sourceUrl: srcEl ? srcEl.getAttribute('url') || '' : '', titre, lien, date: g(el, 'pubDate', 'published', 'updated', 'dc:date'), chapeau: (() => { const c = strip(g(el, 'description', 'summary', 'content:encoded', 'content')).slice(0, 1500); return V.nettoyerChapeau(c, titre, source); })(), guid: g(el, 'guid', 'id') || lien, auteur };
    }).filter((x) => x.titre);
  };
  /** Métadonnées d'une page web (titre, chapeau, date, auteur) */
  V.metaPage = async (url) => {
    const html = await V.fetchTexte(url);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const m = (...names) => { for (const n of names) { const e = doc.querySelector(`meta[property="${n}"], meta[name="${n}"]`); if (e?.content) return e.content.trim(); } return ''; };
    return { titre: m('og:title', 'twitter:title') || doc.title || '', chapeau: m('og:description', 'description', 'twitter:description'), date: m('article:published_time', 'date', 'DC.date', 'pubdate'), auteur: m('author', 'article:author'), site: m('og:site_name') };
  };

  /** Démarrage : renvoie une promesse résolue quand l'accès est prêt */
  V.init = () => new Promise((res) => {
    if (V.mode !== 'grist') return res();
    grist.ready({ requiredAccess: 'full', allowSelectBy: false });
    let done = false;
    grist.onOptions((o) => { gristOptions = o || {}; if (!done) { done = true; res(); } });
    setTimeout(() => { if (!done) { done = true; res(); } }, 1500);
  });
})();

/* Widget « Veille presse — Gestion » : collecte RSS, capture des PDF, ajout par lien, import sous licence, réglages */
(function () {
  'use strict';
  const { h, list, norm, L } = V;
  const app = document.getElementById('app');
  let onglet = V.local.get('onglet', 'bord');
  let D = null;
  let journal = V.local.get('journal', []);
  const log = (m) => { journal.unshift(`${new Date().toLocaleString('fr-FR')} — ${m}`); journal = journal.slice(0, 200); V.local.set('journal', journal); };
  const moi = () => V.local.get('moi', '');

  async function recharger() { D = await V.charger(); }
  const ONGLETS = [['bord', 'Tableau de bord'], ['flux', 'Trouver les flux'], ['collecte', 'Collecte RSS'], ['capture', 'Demandes de PDF'], ['ajout', 'Ajout par lien'], ['import', 'Import sous licence'], ['reglages', 'Réglages & structure']];
  async function dessiner() {
    try { await recharger(); } catch (e) { D = null; }
    app.innerHTML = '';
    V.add(app, h('div', { class: 'vp-toolbar' }, h('div', {}, h('h1', { class: 'vp-h1' }, '⚙️ Veille presse — gestion'), h('p', { class: 'vp-sub' }, V.mode === 'grist' ? 'Widget Grist (accès complet au document)' : 'Application locale (API Grist)'))),
      h('nav', { class: 'vg-nav', 'aria-label': 'Sections' }, ONGLETS.map(([k, l]) => h('button', { type: 'button', class: 'fr-btn fr-btn--sm ' + (onglet === k ? '' : 'fr-btn--tertiary'), 'aria-current': onglet === k ? 'page' : null, onclick: () => { onglet = k; V.local.set('onglet', k); dessiner(); } }, l))));
    const zone = h('div'); V.add(app, zone);
    if (!D && onglet !== 'reglages') { zone.append(h('div', { class: 'fr-alert fr-alert--warning' }, h('h3', { class: 'fr-alert__title' }, 'Document non accessible ou structure incomplète'), h('p', {}, 'Ouvrez « Réglages & structure » pour vérifier l’accès et créer les colonnes nécessaires.'))); return; }
    ({ bord, flux: trouverFlux, collecte, capture, ajout, import: importLicence, reglages }[onglet] || bord)(zone);
  }

  /* ================= Tableau de bord ================= */
  function bord(z) {
    const a = D.articles; const sem = V.now() - 7 * 86400;
    const aCap = a.filter((x) => x.Statut_PDF === 'Demandé');
    const mesMedias = D.medias.filter((m) => moi() && norm(m.Abonne_referent).includes(norm(moi())));
    V.add(z, h('div', { class: 'vg-kpis' },
      kpi(a.length, 'articles'), kpi(a.filter((x) => (x.Date_publication || 0) >= sem).length, 'cette semaine'),
      kpi(a.filter((x) => list(x.Article_complet).length).length, 'avec PDF'), kpi(aCap.length, 'PDF demandés', aCap.length ? 'warn' : ''),
      kpi(D.medias.filter((m) => m.Flux_RSS).length + '/' + D.medias.length, 'médias avec flux')),
      h('div', { class: 'vg-panel' }, h('h2', {}, 'Ma part du travail'),
        moi() ? h('p', {}, `Vous êtes « ${moi()} ». Médias dont vous êtes l’abonné référent : `, h('strong', {}, mesMedias.map((m) => m.Libelle).join(', ') || 'aucun'), '. ', h('br'), `${aCap.filter((x) => mesMedias.some((m) => m.id === x.Media)).length} demande(s) de PDF en attente pour vous.`) : h('p', {}, 'Indiquez votre nom dans Réglages pour voir les captures qui vous reviennent.'),
        h('div', { class: 'fr-btns-group fr-btns-group--inline-sm' }, h('button', { class: 'fr-btn fr-btn--sm', type: 'button', onclick: () => go('collecte') }, 'Lancer une collecte'), h('button', { class: 'fr-btn fr-btn--sm fr-btn--secondary', type: 'button', onclick: () => go('capture') }, 'Voir les demandes de PDF'))),
      h('div', { class: 'vg-panel' }, h('h2', {}, 'Par média'), table(['Média', 'Flux', 'Abonnés', 'Référent', 'Articles', 'PDF demandés', 'Dernier article'], D.medias.map((m) => { const am = a.filter((x) => x.Media === m.id); return [m.Libelle, m.Flux_RSS ? '✔' : '—', m.Premium ? '★' : '', m.Abonne_referent || '', am.length, am.filter((x) => x.Statut_PDF === 'Demandé').length, V.fmtDate(Math.max(0, ...am.map((x) => x.Date_publication || 0))) || '—']; }))),
      h('div', { class: 'vg-panel' }, h('h2', {}, 'Journal'), h('pre', { class: 'vg-log' }, journal.slice(0, 40).join('\n') || 'Rien pour le moment.')));
  }
  const kpi = (v, l, c = '') => h('div', { class: 'vg-kpi ' + c }, h('b', {}, v), l);
  const go = (k) => { onglet = k; V.local.set('onglet', k); dessiner(); };
  const table = (head, rows) => h('div', { class: 'fr-table' }, h('table', {}, h('thead', {}, h('tr', {}, head.map((x) => h('th', {}, x)))), h('tbody', {}, rows.length ? rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, c ?? ''))) ) : h('tr', {}, h('td', { colspan: head.length }, 'Aucune ligne.')))));


  /* ================= Trouver les flux officiels ================= */
  const CONNUS = {
    'letelegramme.fr': ['https://www.letelegramme.fr/rss.xml'],
    'ouest-france.fr': ['https://www.ouest-france.fr/rss/une', 'https://www.ouest-france.fr/rss-en-continu.xml'],
    'lemonde.fr': ['https://www.lemonde.fr/planete/rss_full.xml', 'https://www.lemonde.fr/economie/rss_full.xml', 'https://www.lemonde.fr/rss/une.xml'],
    'lefigaro.fr': ['https://www.lefigaro.fr/rss/figaro_economie.xml', 'https://www.lefigaro.fr/rss/figaro_actualites.xml'],
    'liberation.fr': ['https://www.liberation.fr/arc/outboundfeeds/rss/?outputType=xml'],
    'lesechos.fr': ['https://syndication.lesechos.fr/rss/rss_industrie-services.xml', 'https://syndication.lesechos.fr/rss/rss_une.xml'],
    'francetvinfo.fr': ['https://www.francetvinfo.fr/economie/agriculture.rss', 'https://www.francetvinfo.fr/titres.rss'],
    'france3-regions.francetvinfo.fr': ['https://france3-regions.francetvinfo.fr/bretagne/rss'],
    'actu.fr': ['https://actu.fr/bretagne/rss.xml'],
    'reporterre.net': ['https://reporterre.net/spip.php?page=backend'],
    'euractiv.fr': ['https://www.euractiv.fr/sections/agriculture-alimentation/feed/', 'https://www.euractiv.fr/feed/'],
    'paysan-breton.fr': ['https://www.paysan-breton.fr/feed/'],
    'splann.org': ['https://splann.org/feed/'],
    'politico.eu': ['https://www.politico.eu/section/agriculture/feed/', 'https://www.politico.eu/feed/'],
  };
  const CHEMINS = ['/rss', '/rss.xml', '/feed/', '/feed', '/rss/une', '/actualites/rss', '/index.xml'];
  let resultatsFlux = V.local.get('resultatsFlux', {});
  function trouverFlux(z) {
    const medias = D.medias.filter((m) => m.URL && !V.mediaExclu(m));
    const corps = h('tbody');
    const ligne = (m) => {
      const r = resultatsFlux[m.id] || {};
      const actuel = String(m.Flux_RSS || '').split(/\s+/)[0] || '';
      return h('tr', { id: 'tf-' + m.id },
        h('td', {}, h('strong', {}, m.Libelle), h('div', { class: 'vg-small' }, m.URL)),
        h('td', { class: 'vg-small', style: 'word-break:break-all' }, r.flux || (r.etat === 'cours' ? '⏳ recherche…' : r.etat === 'ko' ? '✖ aucun flux lisible' : '—')),
        h('td', {}, r.flux ? `${r.nb} article(s)` : ''),
        h('td', { class: 'vg-small' }, r.methode || ''),
        h('td', {}, r.flux && r.flux !== actuel ? h('button', { class: 'fr-btn fr-btn--sm', type: 'button', onclick: async () => { await V.apply([['UpdateRecord', 'Data_medias', m.id, { Flux_RSS: r.flux }]]); V.toast(`${m.Libelle} : flux officiel enregistré`, 'success'); await recharger(); maj(m); } }, 'Utiliser') : r.flux ? S_ok() : ''));
    };
    const S_ok = () => h('span', { class: 'fr-badge fr-badge--sm fr-badge--success' }, 'en place');
    const maj = (m) => { const old = document.getElementById('tf-' + m.id); const n = ligne(D.medias.find((x) => x.id === m.id) || m); if (old) old.replaceWith(n); else corps.append(n); };
    medias.forEach((m) => corps.append(ligne(m)));
    const etat = h('p', { class: 'vg-small', 'aria-live': 'polite' });
    async function chercher(m) {
      resultatsFlux[m.id] = { etat: 'cours' }; maj(m);
      const hote = V.hote(m.URL);
      const cands = [...(CONNUS[hote] || []), ...(CONNUS[Object.keys(CONNUS).find((k) => hote.endsWith(k))] || [])];
      try {
        const page = await V.fetchTexte(m.URL, { sansJson: true });
        const doc = new DOMParser().parseFromString(page, 'text/html');
        doc.querySelectorAll('link[rel="alternate"][type*="rss"], link[rel="alternate"][type*="atom"], a[href*="rss"], a[href*="/feed"]').forEach((l) => { try { const u = new URL(l.getAttribute('href'), m.URL).toString(); if (/rss|feed|atom|xml|backend/i.test(u) && !cands.includes(u)) cands.push(u); } catch (e) { /* lien invalide */ } });
      } catch (e) { /* page d'accueil illisible : on essaie les chemins classiques */ }
      try { const base = new URL(m.URL).origin; CHEMINS.forEach((c) => { const u = base + c; if (!cands.includes(u)) cands.push(u); }); } catch (e) { /* adresse invalide */ }
      for (const u of cands.slice(0, 8)) {
        try {
          const items = V.parseFlux(await V.fetchTexte(u));
          if (items.length) { resultatsFlux[m.id] = { flux: u, nb: items.length, methode: V.dernierRelais === 'direct' ? 'lecture directe' : 'relais ' + V.dernierRelais, dernier: items[0].titre }; V.local.set('resultatsFlux', resultatsFlux); maj(m); return true; }
        } catch (e) { /* candidat suivant */ }
      }
      resultatsFlux[m.id] = { etat: 'ko' }; V.local.set('resultatsFlux', resultatsFlux); maj(m); return false;
    }
    V.add(z,
      h('div', { class: 'vg-panel' }, h('h2', {}, 'Trouver les flux officiels des médias'),
        h('p', {}, 'Les flux Google Actualités ne sont pas lisibles depuis le réseau de l’État. Cet outil cherche, pour chaque média, son ', h('strong', {}, 'flux RSS officiel'), ' (lien déclaré sur la page d’accueil, adresses connues et chemins classiques) et vérifie, ', h('strong', {}, 'depuis votre poste'), ', qu’il se lit — en direct ou via un relais. Vous appliquez ensuite les flux trouvés en un clic.'),
        h('div', { class: 'fr-btns-group fr-btns-group--inline-sm' },
          h('button', { class: 'fr-btn fr-icon-search-line fr-btn--icon-left', type: 'button', onclick: async (e) => {
            const b = e.currentTarget; b.disabled = true; V.resetRelais(); resultatsFlux = {};
            let ok = 0, fait = 0; const file = medias.slice();
            const upd = () => { etat.textContent = `⏳ ${fait}/${medias.length} média(s) testé(s) · ${ok} flux lisible(s)`; }; upd();
            await Promise.all(Array.from({ length: 4 }, async () => { while (file.length) { const m = file.shift(); if (await chercher(m)) ok++; fait++; upd(); } }));
            etat.textContent = `✔ Terminé : ${ok} flux lisible(s) sur ${medias.length} média(s).` + (ok ? ' Cliquez « Utiliser » ou « Appliquer tous les flux trouvés ».' : ' Aucun accès ne passe depuis ce poste : il faudra un relais de la DSI (Réglages → Relais personnalisé).');
            b.disabled = false;
          } }, 'Lancer la recherche'),
          h('button', { class: 'fr-btn fr-btn--secondary fr-icon-check-line fr-btn--icon-left', type: 'button', onclick: async () => {
            const acts = medias.filter((m) => resultatsFlux[m.id]?.flux && resultatsFlux[m.id].flux !== String(m.Flux_RSS || '').split(/\s+/)[0]).map((m) => ['UpdateRecord', 'Data_medias', m.id, { Flux_RSS: resultatsFlux[m.id].flux }]);
            if (!acts.length) return V.toast('Aucun nouveau flux à appliquer', 'info');
            if (!confirm(`Remplacer le flux de ${acts.length} média(s) par leur flux officiel ?`)) return;
            await V.apply(acts); V.toast(`${acts.length} flux mis à jour`, 'success'); dessiner();
          } }, 'Appliquer tous les flux trouvés')),
        etat,
        h('div', { class: 'fr-table' }, h('table', {}, h('thead', {}, h('tr', {}, ['Média', 'Flux trouvé', 'Contenu', 'Accès', ''].map((x) => h('th', {}, x)))), corps)),
        h('p', { class: 'vg-small' }, 'Un flux officiel publie tous les articles du média : c’est la collecte (tags, 7 derniers jours, filtres d’actualité) qui ne garde que ceux qui concernent l’agriculture et la DRAAF.')));
  }

  /* ================= Collecte RSS ================= */
  let enCours = false, stop = false;
  async function collecter({ silencieux } = {}) {
    if (enCours) return; enCours = true;
    const sortie = document.getElementById('vg-sortie');
    const ecrire = (m) => { if (sortie) sortie.textContent = m + '\n' + sortie.textContent; };
    if (sortie) sortie.textContent = '';
    try {
      await recharger();
      const modeTags = V.opt('correspondance', 'tags');
      const creerJ = V.opt('journalistes', true);
      const liens = new Set(D.articles.map((a) => a.Lien).filter(Boolean));
      const guids = new Set(D.articles.map((a) => a.Guid).filter(Boolean));
      const tags = D.tags.filter((t) => t.Libelle).map((t) => ({ id: t.id, sec: V.THEMES_SECONDAIRES.includes(String(t.Theme || '').trim().toLowerCase()), re: new RegExp(`(^|[^\\p{L}\\p{N}-])${norm(t.Libelle).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(s|x)?($|[^\\p{L}\\p{N}-])`, 'u'), lib: t.Libelle }));
      const jIdx = new Map(D.journalistes.map((j) => [norm(`${j.Prenom} ${j.Nom}`), j.id]));
      let total = 0;
      const exclus = D.medias.filter((x) => x.Flux_RSS && !x.Pause_collecte && V.mediaExclu(x));
      const aCollecter = D.medias.filter((x) => x.Flux_RSS && !x.Pause_collecte && !V.mediaExclu(x));
      const limite = Date.now() - 7 * 86400000;
      if (!aCollecter.length) ecrire(`⚠ Aucun média à collecter : ${D.medias.length} média(s) dans Data_medias, aucun avec un Flux_RSS renseigné et Pause_collecte décochée.`);
      if (!tags.length) ecrire('⚠ Aucun tag dans Data_tags : en mode « articles avec un tag », rien ne sera retenu.');
      ecrire(`Collecte de ${aCollecter.length} média(s)…${exclus.length ? ` (${exclus.length} source(s) non journalistique(s) ignorée(s) : ${exclus.map((x) => x.Libelle).join(', ')})` : ''}`);
      let faits = 0; stop = false; V.resetRelais();
      const avance = document.getElementById('vg-avance');
      const maj = () => { if (avance) avance.textContent = `⏳ ${faits}/${aCollecter.length} média(s) traité(s) · ${total} article(s) ajouté(s)` + (stop ? ' · arrêt demandé…' : ''); };
      maj();
      const traiter = async (m) => {
        if (stop) return;
        const flux = String(m.Flux_RSS).split(/\s+/).filter((u) => /^https?:/.test(u));
        const motsMedia = String(m.Mots_cles || '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
        let nouveaux = 0, ignores = 0, lus = 0, deja = 0, horsPresse = 0, vieux = 0;
        for (const url of flux) {
          let items;
          try { items = V.parseFlux(await V.fetchTexte(V.fraicheur(url))); } catch (e) { ecrire(`✖ ${m.Libelle} : ${e.message}`); log(`Collecte ${m.Libelle} : erreur ${e.message}`); continue; }
          lus += items.length;
          const recs = [];
          for (const it of items) {
            if ((it.sourceUrl && V.DOMAINES_EXCLUS.test(V.hote(it.sourceUrl))) || V.DOMAINES_EXCLUS.test(V.hote(it.lien)) || V.PAGES_PERMANENTES.test(it.titre)) { horsPresse++; continue; }
            const dPub = new Date(it.date); if (!isNaN(dPub) && dPub < limite) { vieux++; continue; }
            if ((it.lien && liens.has(it.lien)) || guids.has(it.guid)) { deja++; continue; }
            const txt = ' ' + norm(it.titre + ' ' + it.chapeau) + ' ';
            const tagIds = tags.filter((t) => t.re.test(txt)).map((t) => t.id);
            const mc = motsMedia.filter((k) => txt.includes(norm(k)));
            const principaux = tags.filter((t) => !t.sec && tagIds.includes(t.id));
            if (modeTags === 'tags' && !principaux.length && !mc.length) { ignores++; continue; }
            // journalistes
            const jIds = [];
            if (creerJ && it.auteur) {
              for (const nom of it.auteur.split(/,| et | and /).map((x) => x.trim()).filter((x) => x && x.length < 60)) {
                const k = norm(nom);
                if (jIdx.has(k)) jIds.push(jIdx.get(k));
                else { const parts = nom.split(' '); const r = await V.apply([['AddRecord', 'Data_journaliste', null, { Prenom: parts.length > 1 ? parts[0] : '', Nom: parts.length > 1 ? parts.slice(1).join(' ') : parts[0], Media: m.id }]]); const nid = r.retValues[0]; jIdx.set(k, nid); jIds.push(nid); }
              }
            }
            const d = new Date(it.date);
            const titrePropre = V.nettoyerTitre(it.titre, m.Libelle);
            recs.push({ Date_publication: isNaN(d) ? V.now() : Math.floor(d / 1000), Media: m.id, Titre: titrePropre, Chapeau: V.nettoyerChapeau(it.chapeau, it.titre, m.Libelle), Lien: it.lien, Guid: it.guid, Tags: L(tagIds), Journaliste: L(jIds), Statut_PDF: m.Premium ? 'Réservé abonnés' : 'Sans objet', Source: 'RSS', Mots_cles_detectes: [...tags.filter((t) => tagIds.includes(t.id)).map((t) => t.lib), ...mc].join(', ') });
            if (it.lien) liens.add(it.lien); guids.add(it.guid);
          }
          for (let i = 0; i < recs.length; i += 100) {
            const part = recs.slice(i, i + 100);
            const cols = Object.keys(part[0]);
            await V.apply([['BulkAddRecord', 'Data_articles', part.map(() => null), Object.fromEntries(cols.map((c) => [c, part.map((r) => r[c])]))]]);
          }
          nouveaux += recs.length;
        }
        total += nouveaux; faits++; maj();
        ecrire(`${lus ? '✔' : '·'} ${m.Libelle} : ${lus} lu(s) dans le flux → ${nouveaux} ajouté(s), ${ignores} hors sujet, ${horsPresse} hors actualité, ${vieux} trop ancien(s), ${deja} déjà présent(s)`);
      };
      const file = aCollecter.slice();
      await Promise.all(Array.from({ length: Math.min(6, file.length) }, async () => { while (file.length && !stop) { const m = file.shift(); try { await traiter(m); } catch (e) { faits++; maj(); ecrire(`✖ ${m.Libelle} : ${e.message}`); } } }));
      if (avance) avance.textContent = `${stop ? '⏹ Collecte arrêtée' : '✔ Collecte terminée'} : ${faits}/${aCollecter.length} média(s), ${total} article(s) ajouté(s).`;
      V.setOpt('derniereCollecte', V.now());
      log(`Collecte terminée : ${total} article(s) ajouté(s)`);
      if (!silencieux || total) V.toast(`Collecte terminée : ${total} nouvel(s) article(s)`, total ? 'success' : 'info');
    } catch (e) { V.toast('Collecte interrompue : ' + e.message, 'error', 9000); log('Collecte : erreur ' + e.message); }
    finally { enCours = false; }
  }
  function collecte(z) {
    const der = V.opt('derniereCollecte', 0);
    V.add(z, 
      h('div', { class: 'vg-panel' }, h('h2', {}, 'Collecte automatique des flux RSS'),
        h('p', {}, 'Le widget lit le flux RSS de chaque média (colonne « Flux RSS » de Data_medias), garde les articles qui contiennent un de vos ', h('strong', {}, 'tags'), ' (Data_tags) ou un mot-clé propre au média, et crée les lignes dans Data_articles. Pour un média « Premium », l’article est marqué « À capturer » : l’abonné référent n’a plus qu’à déposer le PDF.'),
        h('div', { class: 'fr-alert fr-alert--info fr-alert--sm fr-mb-2w' }, h('p', {}, h('strong', {}, 'Collecte automatique côté serveur : '), 'un robot GitHub lit les flux toutes les heures et écrit les articles directement dans ce document, même quand personne n’est connecté. ', h('a', { href: 'https://github.com/williamlestoilleagri-creator/Grist/actions/workflows/veille-collecte.yml', target: '_blank', rel: 'noopener' }, 'Suivre ou lancer le robot'), '. Le bouton ci-dessous lance la collecte depuis votre navigateur : sur le réseau de l’État, les relais publics sont souvent bloqués.')),
        h('p', { class: 'vg-small' }, `Dernière collecte : ${der ? V.fmtDT(der) : 'jamais'} · Collecte automatique : ${V.opt('intervalle', 0) ? 'toutes les ' + V.opt('intervalle', 0) + ' min tant que ce widget est ouvert' : 'désactivée (voir Réglages)'} · Filtrage : ${V.opt('correspondance', 'tags') === 'tags' ? 'uniquement les articles avec un tag' : 'tous les articles'}`),
        h('button', { class: 'fr-btn fr-icon-refresh-line fr-btn--icon-left', type: 'button', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; const st = document.getElementById('vg-stop'); st.hidden = false; await collecter(); b.disabled = false; st.hidden = true; } }, 'Lancer la collecte maintenant'),
        h('button', { class: 'fr-btn fr-btn--tertiary fr-icon-close-line fr-btn--icon-left fr-ml-1w', id: 'vg-stop', type: 'button', hidden: true, onclick: () => { stop = true; V.toast('Arrêt après les médias en cours…', 'info'); } }, 'Arrêter'),
        h('button', { class: 'fr-btn fr-btn--secondary fr-icon-search-line fr-btn--icon-left fr-ml-1w', type: 'button', onclick: async (e) => {
          e.target.disabled = true; const out = document.getElementById('vg-sortie'); out.textContent = 'Diagnostic en cours…';
          const m = D.medias.find((x) => x.Flux_RSS); if (!m) { out.textContent = 'Aucun média n’a de Flux_RSS renseigné.'; e.target.disabled = false; return; }
          const url = String(m.Flux_RSS).split(/\s+/)[0]; const diag = []; let res = '';
          try { const it = V.parseFlux(await V.fetchTexte(url, { diag })); res = `→ ${it.length} article(s) lus. Premier : « ${it[0]?.titre || '—'} »`; } catch (er) { res = '→ ÉCHEC : ' + er.message; }
          out.textContent = `Diagnostic sur « ${m.Libelle} »\n${url}\n\n${diag.join('\n')}\n${res}\n\nMédias : ${D.medias.length} · avec flux : ${D.medias.filter((x) => x.Flux_RSS).length} · en pause : ${D.medias.filter((x) => x.Pause_collecte).length} · tags : ${D.tags.length} · mode : ${V.opt('correspondance', 'tags')}`;
          e.target.disabled = false;
        } }, 'Diagnostic'),
        h('button', { class: 'fr-btn fr-btn--tertiary fr-icon-delete-line fr-btn--icon-left fr-ml-1w', type: 'button', onclick: async () => {
          const med = Object.fromEntries(D.medias.map((m) => [m.id, m]));
          const tg = D.tags.filter((t) => t.Libelle && !V.THEMES_SECONDAIRES.includes(String(t.Theme || '').trim().toLowerCase())).map((t) => new RegExp(`(^|[^\\p{L}\\p{N}-])${norm(t.Libelle).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(s|x)?($|[^\\p{L}\\p{N}-])`, 'u'));
          const pertinent = (a) => { const txt = ' ' + norm((a.Titre || '') + ' ' + (a.Chapeau || '')) + ' '; const mc = String(med[a.Media]?.Mots_cles || '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean); return V.opt('correspondance', 'tags') !== 'tags' || tg.some((r) => r.test(txt)) || mc.some((k) => txt.includes(norm(k))); };
          const cand = D.articles.filter((a) => a.Source === 'RSS' && !list(a.Article_complet).length && !a.Commentaire && ((med[a.Media] && V.mediaExclu(med[a.Media])) || V.PAGES_PERMANENTES.test(a.Titre || '') || V.DOMAINES_EXCLUS.test(V.hote(a.Lien)) || !pertinent(a)));
          const rep = D.articles.filter((a) => !cand.includes(a)).map((a) => { const lib = med[a.Media]?.Libelle; const t = V.nettoyerTitre(a.Titre, lib); const c = V.nettoyerChapeau(a.Chapeau, a.Titre, lib); return t !== (a.Titre || '') || c !== (a.Chapeau || '') ? ['UpdateRecord', 'Data_articles', a.id, { Titre: t, Chapeau: c }] : null; }).filter(Boolean);
          if (rep.length) { await V.apply(rep); V.toast(`${rep.length} titre(s)/chapeau(x) nettoyé(s)`, 'success'); }
          if (!cand.length) { if (rep.length) dessiner(); return V.toast('Aucun article hors actualité à supprimer.', 'success'); }
          if (!confirm(`Supprimer ${cand.length} article(s) hors sujet ou hors actualité (aucun tag réellement présent, fiches formation, pages institutionnelles, offres d’emploi…) ?\n\nExemples :\n- ${cand.slice(0, 5).map((a) => a.Titre).join('\n- ')}\n\nLes articles avec un PDF ou un commentaire sont conservés.`)) return;
          for (let i = 0; i < cand.length; i += 500) await V.apply([['BulkRemoveRecord', 'Data_articles', cand.slice(i, i + 500).map((a) => a.id)]]);
          log(`Nettoyage : ${cand.length} article(s) hors actualité supprimé(s)`); V.toast(`${cand.length} article(s) supprimé(s)`, 'success'); dessiner();
        } }, 'Nettoyer les articles hors sujet'),
        h('p', { class: 'fr-mt-2w fr-mb-1w', id: 'vg-avance', style: 'font-weight:700', 'aria-live': 'polite' }, ''),
        h('pre', { class: 'vg-log', id: 'vg-sortie' }, '')),
      h('div', { class: 'vg-panel' }, h('h2', {}, 'Médias et flux'),
        h('p', { class: 'vg-small' }, 'Les flux se renseignent directement dans la table Data_medias. Le bouton « Tester » lit le flux sans rien enregistrer.'),
        table(['Média', 'Flux RSS', 'Mots-clés', 'Abonnés', 'Collecte', ''], D.medias.map((m) => [m.Libelle, h('span', { style: 'word-break:break-all;font-size:.75rem' }, m.Flux_RSS || '—'), m.Mots_cles || '', m.Premium ? '★' : '', m.Pause_collecte ? 'suspendue' : 'active',
          m.Flux_RSS ? h('button', { class: 'fr-btn fr-btn--sm fr-btn--tertiary', type: 'button', onclick: async () => { try { const it = V.parseFlux(await V.fetchTexte(String(m.Flux_RSS).split(/\s+/)[0])); V.toast(`${m.Libelle} : ${it.length} article(s) dans le flux. Dernier : « ${it[0]?.titre || '—'} »`, 'success', 8000); } catch (e) { V.toast(`${m.Libelle} : ${e.message}`, 'error', 9000); } } }, 'Tester') : '']))),
      h('div', { class: 'vg-panel' }, h('h2', {}, 'Trouver le flux RSS d’un média'),
        h('ul', {}, h('li', {}, 'Cherchez « RSS » en bas de la page d’accueil du site, ou essayez /rss, /feed, /rss.xml après l’adresse du site.'), h('li', {}, 'Dans le code source de la page (Ctrl+U), cherchez « application/rss+xml ».'), h('li', {}, 'À défaut, une recherche Google Actualités limitée au site fonctionne comme un flux :'),
          h('li', { style: 'list-style:none' }, h('code', { style: 'font-size:.75rem;word-break:break-all' }, 'https://news.google.com/rss/search?q=site:letelegramme.fr+agriculture&hl=fr&gl=FR&ceid=FR:fr')))));
  }

  /* ================= Capture des PDF ================= */
  function capture(z) {
    const filtreMoi = V.local.get('captureMoi', !!moi());
    const mes = new Set(D.medias.filter((m) => moi() && norm(m.Abonne_referent).includes(norm(moi()))).map((m) => m.id));
    const garde = (a) => !filtreMoi || mes.has(a.Media);
    const demandes = D.articles.filter((a) => a.Statut_PDF === 'Demandé' && garde(a)).sort((x, y) => (x.Demande_le || 0) - (y.Demande_le || 0));
    const autres = D.articles.filter((a) => ['Réservé abonnés', 'À capturer'].includes(a.Statut_PDF) && !list(a.Article_complet).length && garde(a)).sort((x, y) => (y.Date_publication || 0) - (x.Date_publication || 0));
    V.add(z,
      h('div', { class: 'fr-callout fr-mb-2w' }, h('h2', { class: 'fr-callout__title fr-h6' }, 'Comment ça marche ?'),
        h('ol', { class: 'fr-text--sm fr-mb-0' },
          h('li', {}, 'Un collègue sans abonnement lit la veille (page ', h('strong', {}, 'Veille presse'), ') et clique sur ', h('strong', {}, '📩 Demander le PDF'), ' sous un article réservé aux abonnés.'),
          h('li', {}, 'La demande arrive ', h('strong', {}, 'ici'), ', chez l’abonné du média.'),
          h('li', {}, 'L’abonné clique ', h('strong', {}, '① Ouvrir l’article'), ', fait ', h('strong', {}, 'Ctrl + P → Enregistrer au format PDF'), ', puis ', h('strong', {}, '② Joindre le PDF'), '.'),
          h('li', {}, 'Le collègue voit apparaître ', h('strong', {}, 'Lire le PDF'), ' sur l’article.'))),
      h('div', { class: 'fr-toggle fr-mb-2w' }, h('input', { type: 'checkbox', class: 'fr-toggle__input', id: 'vg-moi', checked: filtreMoi, onchange: (e) => { V.local.set('captureMoi', e.target.checked); dessiner(); } }), h('label', { class: 'fr-toggle__label', for: 'vg-moi' }, moi() ? `Seulement mes médias (${moi()})` : 'Seulement mes médias (renseignez votre nom dans Réglages)')),
      h('h2', { class: 'fr-h5' }, `📩 Demandes en attente (${demandes.length})`),
      demandes.length ? demandes.map(ligneCapture) : h('div', { class: 'vp-empty' }, 'Aucune demande de PDF en attente. 🎉'),
      autres.length ? h('details', { class: 'fr-mt-3w' }, h('summary', { style: 'cursor:pointer;font-weight:700' }, `Anticiper : autres articles réservés aux abonnés (${autres.length})`),
        h('p', { class: 'vg-small' }, 'Facultatif : vous pouvez joindre le PDF d’un article intéressant avant même qu’il soit demandé.'), autres.slice(0, 60).map(ligneCapture)) : null);
  }
  function ligneCapture(a) {
    const m = D.media[a.Media] || {};
    const inp = h('input', { type: 'file', accept: 'application/pdf,.pdf', multiple: true, hidden: true, onchange: (e) => deposer(a, [...e.target.files]) });
    const etape = (n, txt) => h('span', { style: 'display:inline-flex;align-items:center;justify-content:center;width:1.4rem;height:1.4rem;border-radius:50%;background:#000091;color:#fff;font-weight:700;font-size:.8rem;margin-right:.4rem' }, n);
    const ligne = h('div', { class: 'vg-panel', style: 'padding:1rem;margin-bottom:.75rem' },
      h('strong', { style: 'display:block;font-size:1rem' }, V.nettoyerTitre(a.Titre, m.Libelle)),
      h('div', { class: 'vg-small fr-mb-1w' }, `${m.Libelle || ''} · ${V.fmtDT(a.Date_publication)}${a.Mots_cles_detectes ? ' · tags : ' + a.Mots_cles_detectes : ''}`),
      a.Statut_PDF === 'Demandé' ? h('p', { class: 'fr-badge fr-badge--sm fr-badge--warning fr-mb-1w' }, `Demandé par ${a.Demande_par || 'un collègue'}${a.Demande_le ? ' le ' + V.fmtDT(a.Demande_le) : ''}`) : null,
      h('div', { style: 'display:flex;flex-wrap:wrap;gap:.5rem;align-items:center' },
        h('button', { class: 'fr-btn fr-btn--sm fr-btn--secondary', type: 'button', disabled: !a.Lien, onclick: () => window.open(a.Lien, '_blank', 'noopener') }, etape('1'), 'Ouvrir l’article sur le site'),
        h('span', { class: 'vg-small' }, '→ Ctrl + P → « Enregistrer au format PDF » →'),
        h('button', { class: 'fr-btn fr-btn--sm', type: 'button', onclick: () => inp.click() }, etape('2'), 'Joindre le PDF'),
        h('span', { style: 'flex:1' }),
        h('button', { class: 'fr-btn fr-btn--sm fr-btn--tertiary-no-outline', type: 'button', title: 'Clôt la demande sans PDF (l’article reste dans la veille)', onclick: async () => { await V.apply([['UpdateRecord', 'Data_articles', a.id, { Statut_PDF: 'Sans objet' }]]); log(`« ${a.Titre} » : pas de PDF`); dessiner(); } }, 'Pas besoin de PDF'),
        h('button', { class: 'fr-btn fr-btn--sm fr-btn--tertiary-no-outline', type: 'button', title: 'Supprime l’article de la veille (hors sujet)', onclick: async () => { if (!confirm('Supprimer cet article de la veille (hors sujet) ?')) return; await V.apply([['RemoveRecord', 'Data_articles', a.id]]); log(`« ${a.Titre} » : supprimé (hors sujet)`); dessiner(); } }, 'Hors sujet : supprimer')),
      inp);
    // On peut aussi glisser le fichier PDF n'importe où sur la carte
    ligne.addEventListener('dragover', (e) => { e.preventDefault(); ligne.style.outline = '3px dashed #000091'; });
    ligne.addEventListener('dragleave', () => { ligne.style.outline = ''; });
    ligne.addEventListener('drop', (e) => { e.preventDefault(); ligne.style.outline = ''; deposer(a, [...e.dataTransfer.files]); });
    return ligne;
  }
  async function deposer(a, files) {
    const pdfs = files.filter((f) => /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name));
    if (!pdfs.length) return V.toast('Déposez un fichier PDF', 'warning');
    try {
      const ids = await V.upload(pdfs);
      await V.apply([['UpdateRecord', 'Data_articles', a.id, { Article_complet: L([...list(a.Article_complet), ...ids]), Statut_PDF: 'Disponible', Capture_par: moi() || 'Inconnu', Capture_le: V.now() }]]);
      log(`PDF déposé : « ${a.Titre} »`); V.toast('PDF enregistré dans Grist', 'success'); dessiner();
    } catch (e) { V.toast('Échec du dépôt : ' + e.message, 'error', 9000); }
  }

  /* ================= Ajout par lien ================= */
  function ajout(z) {
    const url = h('input', { class: 'fr-input', type: 'url', placeholder: 'https://www.exemple.fr/article…' });
    const form = h('div');
    const remplir = (meta = {}) => {
      form.innerHTML = '';
      const host = (() => { try { return new URL(url.value).hostname.replace(/^www\./, ''); } catch (e) { return ''; } })();
      const mediaDevine = D.medias.find((m) => m.URL && host && String(m.URL).includes(host)) || D.medias.find((m) => host && norm(m.Libelle).replace(/\s/g, '').includes(norm(host.split('.')[0])));
      const f = { titre: h('input', { class: 'fr-input', value: meta.titre || '' }), chapeau: h('textarea', { class: 'fr-input', rows: 3 }, meta.chapeau || ''), date: h('input', { class: 'fr-input', type: 'date', value: (meta.date || new Date().toISOString()).slice(0, 10) }), media: h('select', { class: 'fr-select' }, h('option', { value: '' }, '—'), D.medias.map((m) => h('option', { value: m.id, selected: mediaDevine?.id === m.id }, m.Libelle))), pdf: h('input', { type: 'file', accept: '.pdf,application/pdf', class: 'fr-upload' }) };
      const tagSel = new Set(D.tags.filter((t) => norm((meta.titre || '') + ' ' + (meta.chapeau || '')).includes(norm(t.Libelle))).map((t) => t.id));
      const champ = (l, el) => h('div', { class: 'fr-input-group' }, h('label', { class: 'fr-label' }, l), el);
      V.add(form, champ('Titre *', f.titre), champ('Chapeau', f.chapeau), h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:1rem' }, champ('Date de publication', f.date), h('div', { class: 'fr-select-group' }, h('label', { class: 'fr-label' }, 'Média'), f.media)),
        h('fieldset', { class: 'fr-fieldset' }, h('legend', { class: 'fr-fieldset__legend--regular fr-fieldset__legend' }, 'Tags'), h('div', { style: 'display:flex;flex-wrap:wrap;gap:.35rem' }, D.tags.map((t) => h('button', { type: 'button', class: 'fr-tag fr-tag--sm', 'aria-pressed': String(tagSel.has(t.id)), onclick: (e) => { if (tagSel.has(t.id)) tagSel.delete(t.id); else tagSel.add(t.id); e.target.setAttribute('aria-pressed', String(tagSel.has(t.id))); } }, t.Libelle)))),
        champ('PDF de l’article (facultatif)', f.pdf),
        h('button', { class: 'fr-btn fr-icon-add-line fr-btn--icon-left', type: 'button', onclick: async () => {
          if (!f.titre.value.trim()) return V.toast('Le titre est obligatoire', 'warning');
          try {
            const ids = f.pdf.files.length ? await V.upload([...f.pdf.files]) : [];
            const med = D.media[f.media.value];
            await V.apply([['AddRecord', 'Data_articles', null, { Titre: f.titre.value.trim(), Chapeau: f.chapeau.value, Lien: url.value.trim(), Date_publication: Math.floor(new Date(f.date.value + 'T08:00') / 1000), Media: Number(f.media.value) || 0, Tags: L([...tagSel]), Article_complet: L(ids), Statut_PDF: ids.length ? 'Disponible' : med?.Premium ? 'Réservé abonnés' : 'Sans objet', Source: 'Manuel', Capture_par: ids.length ? moi() : '', Capture_le: ids.length ? V.now() : null, Guid: url.value.trim() }]]);
            log(`Ajout manuel : « ${f.titre.value.trim()} »`); V.toast('Article ajouté', 'success'); url.value = ''; form.innerHTML = '';
          } catch (e) { V.toast(e.message, 'error', 9000); }
        } }, 'Ajouter l’article'));
    };
    V.add(z, h('div', { class: 'vg-panel' }, h('h2', {}, 'Ajouter un article à partir de son adresse'),
      h('p', { class: 'vg-small' }, 'Collez l’adresse d’un article repéré hors des flux : titre, chapeau et date sont lus automatiquement quand le site le permet. Vous pouvez joindre le PDF immédiatement.'),
      h('div', { style: 'display:flex;gap:.5rem;align-items:flex-end' }, h('div', { class: 'fr-input-group', style: 'flex:1;margin:0' }, h('label', { class: 'fr-label' }, 'Adresse de l’article'), url),
        h('button', { class: 'fr-btn', type: 'button', onclick: async () => { if (!url.value) return; form.textContent = 'Lecture de la page…'; try { remplir(await V.metaPage(url.value.trim())); } catch (e) { V.toast('Lecture impossible (' + e.message + ') : complétez à la main', 'warning'); remplir({}); } } }, 'Lire'),
        h('button', { class: 'fr-btn fr-btn--secondary', type: 'button', onclick: () => remplir({}) }, 'Saisie manuelle')),
      h('div', { class: 'fr-mt-2w' }, form)));
  }

  /* ================= Import sous licence (Europresse, CFC, PDF en lot) ================= */
  function importLicence(z) {
    let lot = [];
    const zone = h('div', { class: 'vg-big', role: 'button', tabindex: '0' }, h('p', { class: 'fr-mb-1w' }, h('strong', {}, 'Glissez ici plusieurs PDF'), ' (export Europresse, panorama CFC, PDF fournis par un média…)'), h('p', { class: 'vg-small fr-mb-0' }, 'Chaque fichier est rapproché automatiquement de l’article existant le plus proche (titre), ou crée un nouvel article.'));
    const inp = h('input', { type: 'file', multiple: true, accept: '.pdf,application/pdf', hidden: true, onchange: (e) => ajouterLot([...e.target.files]) });
    zone.append(inp); zone.onclick = () => inp.click();
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('over'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('over'));
    zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('over'); ajouterLot([...e.dataTransfer.files]); });
    const res = h('div');
    const mots = (s) => new Set(norm(s).replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter((w) => w.length > 3));
    const sim = (a, b) => { const A = mots(a), B = mots(b); if (!A.size || !B.size) return 0; let n = 0; A.forEach((w) => { if (B.has(w)) n++; }); return n / Math.min(A.size, B.size); };
    function ajouterLot(files) {
      files.filter((f) => /\.pdf$/i.test(f.name)).forEach((f) => {
        const titre = f.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').replace(/^\d{4}[ .-]?\d{2}[ .-]?\d{2}\s*/, '').trim();
        const cand = D.articles.map((a) => [a, sim(titre, a.Titre)]).sort((x, y) => y[1] - x[1])[0];
        lot.push({ f, titre, cible: cand && cand[1] >= 0.5 ? cand[0].id : 0, media: cand && cand[1] >= 0.5 ? cand[0].Media : 0 });
      });
      afficher();
    }
    function afficher() {
      res.innerHTML = '';
      if (!lot.length) return;
      V.add(res, h('div', { class: 'fr-table fr-mt-2w' }, h('table', {}, h('thead', {}, h('tr', {}, ['Fichier', 'Rattacher à', 'Titre (si nouvel article)', 'Média'].map((x) => h('th', {}, x)))),
        h('tbody', {}, lot.map((l) => h('tr', {},
          h('td', { class: 'vg-small' }, l.f.name),
          h('td', {}, h('select', { class: 'fr-select', onchange: (e) => { l.cible = Number(e.target.value); } }, h('option', { value: 0 }, '➕ Nouvel article'), D.articles.slice().sort((a, b) => sim(l.titre, b.Titre) - sim(l.titre, a.Titre)).slice(0, 15).map((a) => h('option', { value: a.id, selected: a.id === l.cible }, `${a.Titre.slice(0, 70)} (${V.fmtDate(a.Date_publication)})`)))),
          h('td', {}, h('input', { class: 'fr-input', value: l.titre, oninput: (e) => { l.titre = e.target.value; } })),
          h('td', {}, h('select', { class: 'fr-select', onchange: (e) => { l.media = Number(e.target.value); } }, h('option', { value: 0 }, '—'), D.medias.map((m) => h('option', { value: m.id, selected: m.id === l.media }, m.Libelle))))))))),
        h('div', { class: 'fr-btns-group fr-btns-group--inline-sm' },
          h('button', { class: 'fr-btn fr-icon-upload-line fr-btn--icon-left', type: 'button', onclick: async (e) => {
            e.target.disabled = true;
            try {
              const ids = await V.upload(lot.map((l) => l.f));
              const actions = [];
              lot.forEach((l, i) => {
                if (l.cible) { const a = D.articles.find((x) => x.id === l.cible); actions.push(['UpdateRecord', 'Data_articles', l.cible, { Article_complet: L([...list(a.Article_complet), ids[i]]), Statut_PDF: 'Disponible', Capture_par: moi() || 'Import', Capture_le: V.now() }]); }
                else { const txt = norm(l.titre); actions.push(['AddRecord', 'Data_articles', null, { Titre: l.titre, Media: l.media || 0, Date_publication: V.now(), Article_complet: L([ids[i]]), Statut_PDF: 'Disponible', Source: 'Import licence', Capture_par: moi() || 'Import', Capture_le: V.now(), Tags: L(D.tags.filter((t) => txt.includes(norm(t.Libelle))).map((t) => t.id)) }]); }
              });
              await V.apply(actions);
              log(`Import en lot : ${lot.length} PDF`); V.toast(`${lot.length} PDF importé(s)`, 'success'); lot = []; dessiner();
            } catch (er) { V.toast(er.message, 'error', 9000); e.target.disabled = false; }
          } }, `Importer ${lot.length} PDF dans Grist`),
          h('button', { class: 'fr-btn fr-btn--tertiary', type: 'button', onclick: () => { lot = []; afficher(); } }, 'Vider')));
    }
    V.add(z, h('div', { class: 'fr-alert fr-alert--info fr-mb-2w' }, h('p', {}, 'À utiliser avec les contenus obtenus dans le cadre d’une licence de reproduction (CFC, Europresse, abonnement institutionnel) qui autorise la diffusion interne.')),
      h('div', { class: 'vg-panel' }, h('h2', {}, 'Import en lot'), zone, res));
  }

  /* ================= Réglages & structure ================= */
  function reglages(z) {
    const c = V.conf();
    const champ = (l, el, hint) => h('div', { class: 'fr-input-group' }, h('label', { class: 'fr-label' }, l, hint ? h('span', { class: 'fr-hint-text' }, hint) : null), el);
    const nom = h('input', { class: 'fr-input', value: moi() });
    const proxy = h('input', { class: 'fr-input', value: V.opt('proxy', ''), placeholder: 'Facultatif — ex. relais interne de la DSI : https://…?url={url}' });
    const inter = h('select', { class: 'fr-select' }, [[0, 'Désactivée'], [30, 'Toutes les 30 min'], [60, 'Toutes les heures'], [180, 'Toutes les 3 h'], [720, 'Toutes les 12 h']].map(([v, l]) => h('option', { value: v, selected: Number(V.opt('intervalle', 0)) === v }, l)));
    const corr = h('select', { class: 'fr-select' }, [['tags', 'Seulement les articles contenant un tag ou un mot-clé'], ['tous', 'Tous les articles des flux']].map(([v, l]) => h('option', { value: v, selected: V.opt('correspondance', 'tags') === v }, l)));
    const jr = h('input', { type: 'checkbox', id: 'vg-j', checked: V.opt('journalistes', true) });
    const srv = h('input', { class: 'fr-input', value: c.server }), doc = h('input', { class: 'fr-input', value: c.docId }), key = h('input', { class: 'fr-input', type: 'password', value: c.apiKey });
    const struct = h('div');
    V.add(z, 
      h('div', { class: 'vg-panel' }, h('h2', {}, 'Vous'), champ('Votre nom (tel qu’écrit dans « Abonné référent »)', nom, 'Mémorisé sur ce poste uniquement')),
      h('div', { class: 'vg-panel' }, h('h2', {}, 'Collecte'),
        h('div', { class: 'fr-select-group' }, h('label', { class: 'fr-label' }, 'Articles retenus'), corr),
        h('div', { class: 'fr-select-group' }, h('label', { class: 'fr-label' }, 'Collecte automatique (tant que ce widget est ouvert sur un poste)'), inter),
        h('div', { class: 'fr-checkbox-group fr-mb-2w' }, jr, h('label', { class: 'fr-label', for: 'vg-j' }, 'Créer automatiquement les journalistes (auteur indiqué dans le flux)')),
        champ('Relais personnalisé (facultatif)', proxy, 'Les flux sont lus en direct, sinon via des relais publics (allorigins, codetabs, rss2json…). Indiquez ici un relais interne s’il existe ; {url} est remplacé par l’adresse du flux.')),
      V.mode === 'rest' ? h('div', { class: 'vg-panel' }, h('h2', {}, 'Connexion Grist (application locale)'), champ('Serveur', srv, 'ex. https://grist.numerique.gouv.fr ou https://docs.getgrist.com'), champ('Identifiant du document', doc, 'Paramètres du document → Identifiant'), champ('Clé API', key, 'Profil → Clé API. Stockée dans ce navigateur uniquement.')) : null,
      h('button', { class: 'fr-btn fr-icon-check-line fr-btn--icon-left fr-mb-3w', type: 'button', onclick: async () => {
        V.local.set('moi', nom.value.trim());
        await V.setOpt('proxy', proxy.value.trim()); await V.setOpt('intervalle', Number(inter.value)); await V.setOpt('correspondance', corr.value); await V.setOpt('journalistes', jr.checked);
        if (V.mode === 'rest') V.local.set('conf', { server: srv.value.trim(), docId: doc.value.trim(), apiKey: key.value.trim() });
        planifier(); V.toast('Réglages enregistrés', 'success'); dessiner();
      } }, 'Enregistrer'),
      h('div', { class: 'vg-panel' }, h('h2', {}, 'Structure du document'),
        h('p', { class: 'vg-small' }, 'Vérifie que les tables Data_articles, Data_medias, Data_tags et Data_journaliste contiennent les colonnes utilisées par la veille, et crée celles qui manquent (vos données existantes ne sont pas modifiées).'),
        h('button', { class: 'fr-btn fr-btn--secondary', type: 'button', onclick: async () => {
          struct.textContent = 'Vérification…';
          try {
            const m = await V.verifier();
            struct.innerHTML = '';
            if (!m.length) return V.add(struct, h('p', { class: 'fr-alert fr-alert--success fr-alert--sm' }, '✔ La structure est complète.'));
            V.add(struct, h('p', {}, `${m.length} élément(s) manquant(s) :`), h('ul', {}, m.map((x) => h('li', {}, x.col ? `${x.table}.${x.col[0]} (${x.col[1]})` : `Table ${x.table} (création complète)`))),
              h('button', { class: 'fr-btn', type: 'button', onclick: async () => { try { await V.reparer(m); V.toast('Structure complétée', 'success'); dessiner(); } catch (e) { V.toast(e.message, 'error', 9000); } } }, 'Créer les éléments manquants'));
          } catch (e) { struct.textContent = 'Erreur : ' + e.message; }
        } }, 'Vérifier la structure'), struct),
      D && D.medias.some((m) => 'Mot_de_passe' in m || 'Login' in m) && h('div', { class: 'vg-panel' }, h('h2', {}, 'Sécurité'), h('p', { class: 'vg-small' }, 'Les colonnes Login et Mot_de_passe de Data_medias exposent les identifiants des abonnés à toute personne ayant accès au document : supprimez-les (clic droit sur la colonne → Supprimer) et laissez chaque abonné se connecter avec son propre navigateur.')));
  }

  /* ================= Planification ================= */
  let timer = null;
  function planifier() {
    clearInterval(timer);
    const min = Number(V.opt('intervalle', 0));
    if (min > 0) timer = setInterval(() => { const der = Number(V.opt('derniereCollecte', 0)); if (V.now() - der >= min * 60 - 30) collecter({ silencieux: true }); }, 60000);
  }

  V.init().then(() => { dessiner(); planifier(); if (V.mode === 'grist') { let t; grist.onRecords(() => { clearTimeout(t); t = setTimeout(() => { if (['bord', 'capture'].includes(onglet)) dessiner(); }, 800); }); } });
})();
