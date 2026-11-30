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
