// Collecte RSS → Grist, exécutée côté serveur (GitHub Actions), sans dépendance.
// Variables d'environnement : GRIST_SERVER, GRIST_DOC_ID, GRIST_API_KEY ; facultatif : COLLECTE_MODE=tags|tous
const SERVER = (process.env.GRIST_SERVER || 'https://grist.numerique.gouv.fr').replace(/\/+$/, '');
const DOC = process.env.GRIST_DOC_ID, KEY = process.env.GRIST_API_KEY;
const MODE = process.env.COLLECTE_MODE || 'tags';
if (!DOC || !KEY) { console.error('GRIST_DOC_ID et GRIST_API_KEY sont obligatoires (secrets du dépôt).'); process.exit(1); }
const BASE = `${SERVER}/api/docs/${encodeURIComponent(DOC)}`;
const H = { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

const api = async (path, opt = {}) => {
  const r = await fetch(BASE + path, { ...opt, headers: { ...H, ...(opt.headers || {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(`Grist ${r.status} sur ${path} : ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : {};
};
const rows = async (table) => (await api(`/tables/${table}/records`)).records.map((r) => ({ id: r.id, ...r.fields }));
const apply = (actions) => api('/apply', { method: 'POST', body: JSON.stringify(actions) });

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’‘´`]/g, "'").replace(/œ/g, 'oe');
const ent = (s) => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const strip = (s) => ent(ent(s)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (xml, ...names) => { for (const n of names) { const m = xml.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i')); if (m && m[1].trim()) return m[1].trim(); } return ''; };
const attr = (xml, name, a) => { const m = xml.match(new RegExp(`<${name}\\s[^>]*${a}="([^"]+)"`, 'i')); return m ? m[1] : ''; };

function parseFlux(xml) {
  const blocs = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return blocs.map((b) => {
    const source = strip(tag(b, 'source'));
    let titre = strip(tag(b, 'title'));
    if (source && titre.endsWith(' - ' + source)) titre = titre.slice(0, -(source.length + 3));
    const lien = ent(tag(b, 'link')) || attr(b, 'link', 'href') || ent(tag(b, 'guid'));
    const chapeau = strip(tag(b, 'description', 'summary', 'content:encoded', 'content')).slice(0, 1500);
    return { titre, lien, guid: ent(tag(b, 'guid', 'id')) || lien, date: tag(b, 'pubDate', 'published', 'updated', 'dc:date'), chapeau: chapeau === titre || chapeau.startsWith(titre) ? '' : chapeau, auteur: strip(tag(b, 'dc:creator', 'author')).replace(/[\w.+-]+@[\w.-]+|\(.*?\)/g, '').trim() };
  }).filter((x) => x.titre);
}

async function lire(url) {
  const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (veille presse DRAAF Bretagne; +https://github.com)', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.text();
  } finally { clearTimeout(to); }
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const [medias, tagsT, articles, journalistes] = await Promise.all(['Data_medias', 'Data_tags', 'Data_articles', 'Data_journaliste'].map(rows));
const tags = tagsT.filter((t) => t.Libelle).map((t) => ({ id: t.id, lib: t.Libelle, re: new RegExp(`(^|[^\\p{L}\\p{N}])${norm(t.Libelle).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(s|x)?($|[^\\p{L}\\p{N}])`, 'u') }));
const liens = new Set(articles.map((a) => a.Lien).filter(Boolean));
const guids = new Set(articles.map((a) => a.Guid).filter(Boolean));
const titres = new Set(articles.map((a) => norm(a.Titre) + '|' + a.Media));
const jIdx = new Map(journalistes.map((j) => [norm(`${j.Prenom} ${j.Nom}`), j.id]));
const aCollecter = medias.filter((m) => m.Flux_RSS && !m.Pause_collecte);
console.log(`${aCollecter.length} média(s) à collecter, ${tags.length} tag(s), ${articles.length} article(s) déjà présents, mode « ${MODE} ».`);

let total = 0, erreurs = 0;
for (const m of aCollecter) {
  const motsMedia = String(m.Mots_cles || '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
  let lus = 0, ajout = 0, sansTag = 0, deja = 0;
  for (const url of String(m.Flux_RSS).split(/\s+/).filter((u) => /^https?:/.test(u))) {
    let items;
    try { items = parseFlux(await lire(url)); } catch (e) { erreurs++; console.log(`✖ ${m.Libelle} : ${e.message}`); continue; }
    lus += items.length;
    const recs = [];
    for (const it of items) {
      const cleTitre = norm(it.titre) + '|' + m.id;
      if ((it.lien && liens.has(it.lien)) || guids.has(it.guid) || titres.has(cleTitre)) { deja++; continue; }
      const txt = ' ' + norm(it.titre + ' ' + it.chapeau) + ' ';
      const tagIds = tags.filter((t) => t.re.test(txt)).map((t) => t.id);
      const mc = motsMedia.filter((k) => txt.includes(norm(k)));
      if (MODE === 'tags' && !tagIds.length && !mc.length) { sansTag++; continue; }
      const jIds = [];
      for (const nom of (it.auteur || '').split(/,| et | and /).map((x) => x.trim()).filter((x) => x && x.length < 60)) {
        const k = norm(nom);
        if (!jIdx.has(k)) { const p = nom.split(' '); const r = await apply([['AddRecord', 'Data_journaliste', null, { Prenom: p.length > 1 ? p[0] : '', Nom: p.length > 1 ? p.slice(1).join(' ') : p[0], Media: m.id }]]); jIdx.set(k, r.retValues[0]); }
        jIds.push(jIdx.get(k));
      }
      const d = new Date(it.date);
      recs.push({ Date_publication: isNaN(d) ? Math.floor(Date.now() / 1000) : Math.floor(d / 1000), Media: m.id, Titre: it.titre, Chapeau: it.chapeau, Lien: it.lien, Guid: it.guid, Tags: ['L', ...tagIds], Journaliste: ['L', ...jIds], Statut_PDF: m.Premium ? 'À capturer' : 'Sans objet', Source: 'RSS', Mots_cles_detectes: [...tags.filter((t) => tagIds.includes(t.id)).map((t) => t.lib), ...mc].join(', ') });
      if (it.lien) liens.add(it.lien); guids.add(it.guid); titres.add(cleTitre);
    }
    for (let i = 0; i < recs.length; i += 100) {
      const part = recs.slice(i, i + 100); const cols = Object.keys(part[0]);
      await apply([['BulkAddRecord', 'Data_articles', part.map(() => null), Object.fromEntries(cols.map((c) => [c, part.map((r) => r[c])]))]]);
    }
    ajout += recs.length;
    await pause(1500);
  }
  total += ajout;
  console.log(`${lus ? '✔' : '·'} ${m.Libelle} : ${lus} lu(s) → ${ajout} ajouté(s), ${sansTag} sans tag, ${deja} déjà présent(s)`);
}
console.log(`\nTerminé : ${total} article(s) ajouté(s), ${erreurs} flux en erreur.`);
if (process.env.GITHUB_STEP_SUMMARY) { const fs = await import('node:fs'); fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Collecte veille presse\n\n${total} article(s) ajouté(s) dans Grist · ${aCollecter.length} média(s) · ${erreurs} flux en erreur\n`); }
