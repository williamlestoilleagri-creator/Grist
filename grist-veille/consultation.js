/* Widget « Veille presse — Consultation » : lecture des articles, filtres, lecteur PDF intégré */
(function () {
  'use strict';
  const { h, esc, norm, list } = V;
  const etat = Object.assign({ q: '', tags: [], media: '', periode: '30', pdf: false, tri: 'date', page: 1 }, V.local.get('filtres', {}));
  let D = null;
  const app = document.getElementById('app');

  async function charger() {
    try { D = await V.charger(); dessiner(); }
    catch (e) { app.innerHTML = ''; V.add(app, h('div', { class: 'fr-alert fr-alert--error' }, h('h3', { class: 'fr-alert__title' }, 'Impossible de lire le document'), h('p', {}, e.message))); }
  }
  const logos = {};
  async function logo(m) {
    const id = list(m?.Image_logo)[0]; if (!id) return null;
    if (!logos[id]) logos[id] = V.attachmentURL(id).catch(() => null);
    return logos[id];
  }

  function filtrer() {
    const lim = etat.periode ? V.now() - Number(etat.periode) * 86400 : 0;
    const q = norm(etat.q);
    let arr = D.articles.filter((a) => {
      if (etat.media && String(a.Media) !== String(etat.media)) return false;
      if (lim && (a.Date_publication || 0) < lim) return false;
      if (etat.pdf && !list(a.Article_complet).length) return false;
      const t = list(a.Tags);
      if (etat.tags.length && !etat.tags.every((x) => t.includes(Number(x)))) return false;
      if (q) { const txt = norm([a.Titre, a.Chapeau, D.media[a.Media]?.Libelle, t.map((x) => D.tag[x]?.Libelle).join(' '), list(a.Journaliste).map((j) => D.journaliste[j] ? D.journaliste[j].Prenom + ' ' + D.journaliste[j].Nom : '').join(' ')].join(' ')); if (!q.split(/\s+/).every((w) => txt.includes(w))) return false; }
      return true;
    });
    arr.sort((a, b) => (etat.tri === 'media' ? String(D.media[a.Media]?.Libelle).localeCompare(String(D.media[b.Media]?.Libelle)) : 0) || (b.Date_publication || 0) - (a.Date_publication || 0));
    return arr;
  }

  function dessiner() {
    V.local.set('filtres', Object.assign({}, etat, { page: 1 }));
    const arr = filtrer();
    const compteTags = {}; D.articles.forEach((a) => list(a.Tags).forEach((t) => { compteTags[t] = (compteTags[t] || 0) + 1; }));
    const tagsTries = D.tags.slice().sort((a, b) => (compteTags[b.id] || 0) - (compteTags[a.id] || 0));
    const nbPdf = D.articles.filter((a) => list(a.Article_complet).length).length;
    const shown = arr.slice(0, etat.page * 25);
    app.innerHTML = '';
    V.add(app, 
      h('div', { class: 'vp-toolbar' },
        h('div', {}, h('h1', { class: 'vp-h1' }, '📰 Veille presse'), h('p', { class: 'vp-sub' }, `${D.articles.length} articles · ${nbPdf} en PDF · mis à jour ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`)),
        h('div', { class: 'fr-search-bar vp-search', role: 'search' }, h('label', { class: 'fr-label', for: 'vp-q' }, 'Rechercher'),
          h('input', { class: 'fr-input', id: 'vp-q', type: 'search', placeholder: 'Rechercher un article, un média, un journaliste…', value: etat.q, oninput: debounce((e) => { etat.q = e.target.value; etat.page = 1; dessiner(); focusQ(); }, 250) }),
          h('button', { class: 'fr-btn', title: 'Rechercher', type: 'button' }, 'Rechercher'))),
      h('div', { class: 'vp-filtres' },
        sel('Média', [['', 'Tous les médias'], ...D.medias.map((m) => [m.id, m.Libelle + (m.Premium ? ' ★' : '')])], etat.media, (v) => { etat.media = v; }),
        sel('Période', [['1', '24 heures'], ['7', '7 jours'], ['30', '30 jours'], ['90', '3 mois'], ['365', '1 an'], ['', 'Tout']], etat.periode, (v) => { etat.periode = v; }),
        sel('Tri', [['date', 'Plus récents'], ['media', 'Par média']], etat.tri, (v) => { etat.tri = v; }),
        h('div', { class: 'fr-toggle', style: 'align-self:end' }, h('input', { type: 'checkbox', class: 'fr-toggle__input', id: 'vp-pdf', checked: etat.pdf, onchange: (e) => { etat.pdf = e.target.checked; etat.page = 1; dessiner(); } }), h('label', { class: 'fr-toggle__label', for: 'vp-pdf' }, 'PDF disponible'))),
      h('div', { class: 'vp-tags', role: 'group', 'aria-label': 'Filtrer par tag' }, tagsTries.slice(0, 40).map((t) => h('button', { type: 'button', class: 'fr-tag fr-tag--sm', 'aria-pressed': String(etat.tags.includes(t.id)), onclick: () => { etat.tags = etat.tags.includes(t.id) ? etat.tags.filter((x) => x !== t.id) : [...etat.tags, t.id]; etat.page = 1; dessiner(); } }, `${t.Libelle} (${compteTags[t.id] || 0})`)),
        etat.tags.length || etat.q || etat.media ? h('button', { type: 'button', class: 'fr-btn fr-btn--sm fr-btn--tertiary-no-outline fr-icon-close-line fr-btn--icon-left', onclick: () => { Object.assign(etat, { tags: [], q: '', media: '', page: 1 }); dessiner(); } }, 'Effacer les filtres') : null),
      h('p', { class: 'vp-counter' }, `${arr.length} article(s)`),
      shown.length ? shown.map(carte) : h('div', { class: 'vp-empty' }, D.articles.length ? 'Aucun article ne correspond à ces filtres.' : 'Aucun article pour le moment. La collecte se fait dans le widget « Gestion ».'),
      arr.length > shown.length ? h('button', { class: 'fr-btn fr-btn--secondary', type: 'button', onclick: () => { etat.page++; dessiner(); } }, `Afficher plus (${arr.length - shown.length})`) : null);
  }
  const focusQ = () => { const q = document.getElementById('vp-q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } };
  function sel(label, opts, val, cb) {
    const id = 'vp-' + label;
    return h('div', { class: 'fr-select-group' }, h('label', { class: 'fr-label', for: id }, label), h('select', { class: 'fr-select', id, onchange: (e) => { cb(e.target.value); etat.page = 1; dessiner(); } }, opts.map(([v, l]) => h('option', { value: v, selected: String(v) === String(val) }, l))));
  }
  function carte(a) {
    const m = D.media[a.Media] || {};
    const pdfs = list(a.Article_complet);
    const jour = list(a.Journaliste).map((j) => D.journaliste[j]).filter(Boolean).map((j) => `${j.Prenom || ''} ${j.Nom || ''}`.trim());
    const img = h('img', { class: 'vp-logo', alt: '', hidden: true });
    logo(m).then((u) => { if (u) { img.src = u; img.hidden = false; } });
    const statut = a.Statut_PDF;
    return h('article', { class: 'vp-card' + (pdfs.length ? ' pdf' : ''), onclick: (e) => { if (e.target.closest('a,button')) return; if (V.mode === 'grist') grist.setCursorPos({ rowId: a.id }).catch(() => {}); } },
      h('div', { class: 'vp-media' }, img, h('div', {}, h('div', { class: 'vp-mname' }, m.Libelle || 'Média inconnu', m.Premium ? h('span', { class: 'fr-badge fr-badge--sm fr-badge--purple-glycine fr-ml-1w' }, 'Abonnés') : null), h('div', { class: 'vp-meta' }, [V.fmtDate(a.Date_publication), jour.join(', ')].filter(Boolean).join(' · ')))),
      h('h2', { class: 'vp-title' }, a.Titre || '(sans titre)'),
      a.Chapeau ? h('p', { class: 'vp-summary' }, a.Chapeau.length > 420 ? a.Chapeau.slice(0, 420) + '…' : a.Chapeau) : null,
      h('div', { class: 'vp-ctags' }, list(a.Tags).map((t) => D.tag[t] && h('button', { type: 'button', class: 'fr-tag fr-tag--sm', onclick: () => { if (!etat.tags.includes(t)) etat.tags.push(t); etat.page = 1; dessiner(); } }, D.tag[t].Libelle))),
      h('div', { class: 'vp-actions' },
        pdfs.length ? h('button', { type: 'button', class: 'fr-btn fr-btn--sm fr-icon-file-pdf-line fr-btn--icon-left', onclick: () => lirePDF(a, pdfs) }, pdfs.length > 1 ? `Lire les PDF (${pdfs.length})` : 'Lire le PDF')
          : statut === 'Demandé' ? h('span', { class: 'fr-badge fr-badge--sm fr-badge--warning' }, `📩 PDF demandé${a.Demande_par ? ' par ' + a.Demande_par : ''} — en attente${m.Abonne_referent ? ' de ' + m.Abonne_referent : ''}`)
          : (statut === 'Réservé abonnés' || statut === 'À capturer' || (m.Premium && statut !== 'Sans objet')) ? h('button', { type: 'button', class: 'fr-btn fr-btn--sm fr-btn--secondary', onclick: () => demander(a, m) }, '📩 Demander le PDF') : null,
        a.Lien ? h('a', { class: 'fr-link fr-icon-external-link-line fr-link--icon-right', href: a.Lien, target: '_blank', rel: 'noopener' }, m.Premium ? 'Sur le site (abonnés)' : 'Lire sur le site') : null,
        a.Lien ? h('button', { type: 'button', class: 'fr-btn fr-btn--sm fr-btn--tertiary-no-outline fr-icon-links-line', title: 'Copier le lien', onclick: () => { navigator.clipboard?.writeText(a.Lien); V.toast('Lien copié', 'success', 2000); } }, 'Copier le lien') : null));
  }

  async function demander(a, m) {
    let nom = V.local.get('moi', '');
    if (!nom) { nom = (prompt('Votre nom (pour que l’abonné sache qui demande le PDF) :') || '').trim(); if (!nom) return; V.local.set('moi', nom); }
    try {
      await V.apply([['UpdateRecord', 'Data_articles', a.id, { Statut_PDF: 'Demandé', Demande_par: nom, Demande_le: V.now() }]]);
      V.toast(`Demande envoyée${m.Abonne_referent ? ' à ' + m.Abonne_referent : ' à l’abonné du média'}. Le bouton « Lire le PDF » apparaîtra dès qu’il sera joint.`, 'success', 7000);
      charger();
    } catch (e) { V.toast('Demande impossible : vos droits sur le document ne permettent pas de modifier les articles. Demandez le rôle « Éditeur » au propriétaire du document. (' + e.message + ')', 'error', 12000); }
  }
  async function lirePDF(a, ids) {
    const dlg = h('dialog', { class: 'vp-dialog', 'aria-label': 'Lecteur PDF' });
    const frame = h('iframe', { title: 'Article en PDF', class: 'vp-frame' });
    let i = 0;
    const bar = h('div', { class: 'vp-dbar' });
    const show = async () => {
      bar.innerHTML = '';
      const info = await V.attachmentInfo(ids[i]);
      const url = await V.attachmentURL(ids[i]).catch((e) => { V.toast(e.message, 'error'); return ''; });
      frame.src = url;
      V.add(bar, h('strong', { style: 'flex:1' }, a.Titre),
        ids.length > 1 ? h('span', {}, `${i + 1}/${ids.length} `, h('button', { class: 'fr-btn fr-btn--sm fr-btn--tertiary', type: 'button', onclick: () => { i = (i + 1) % ids.length; show(); } }, 'Suivant')) : null,
        url ? h('a', { class: 'fr-btn fr-btn--sm fr-btn--tertiary fr-icon-external-link-line fr-btn--icon-left', href: url, target: '_blank', rel: 'noopener' }, 'Ouvrir dans un onglet') : null,
        url ? h('a', { class: 'fr-btn fr-btn--sm fr-btn--secondary fr-icon-download-line fr-btn--icon-left', href: url, download: info.fileName || (a.Titre || 'article') + '.pdf' }, 'Télécharger') : null,
        h('button', { class: 'fr-btn fr-btn--sm fr-icon-close-line', type: 'button', title: 'Fermer', onclick: () => { dlg.close(); dlg.remove(); } }, 'Fermer'));
    };
    V.add(dlg, bar, frame, h('p', { class: 'vp-legal' }, 'Document réservé à un usage interne, dans le cadre des droits dont dispose la structure. Ne pas rediffuser.'));
    document.body.append(dlg); dlg.showModal(); show();
    dlg.addEventListener('cancel', () => dlg.remove());
  }
  function debounce(f, ms) { let t; return (...x) => { clearTimeout(t); t = setTimeout(() => f(...x), ms); }; }

  V.init().then(() => {
    charger();
    if (V.mode === 'grist') { const re = debounce(charger, 600); grist.onRecords(re); grist.onRecord(() => {}); }
    else setInterval(charger, 120000);
  });
})();
