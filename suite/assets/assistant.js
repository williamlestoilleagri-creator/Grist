/* Assistant vocal de la suite — reconnaissance et synthèse vocales du navigateur, commandes en français, mot d'éveil, dictée, IA facultative */
(function () {
  'use strict';
  if (window.ASSISTANT) return;
  const h = S.h;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const conf = () => Object.assign({ mode: 'eveil', motEveil: 'Marianne', voix: '', vitesse: 1.05, muet: false, iaUrl: '', iaModele: 'albert-large', iaCle: '' }, S.load('assistant:conf', {}));
  const root = S.root || '../';
  const APPS = Object.fromEntries(S.APPS.map((a) => [a.id, a]));
  const ALIAS = { automatisation: ['automatisation', 'automatisations', 'scénario', 'scénarios', 'n8n'], circuits: ['circuit', 'circuits', 'demande', 'demandes', 'workflow', 'validation'], reservation: ['réservation', 'réservations', 'salle', 'salles', 'véhicule'], veille: ['veille', 'actualités', 'flux', 'rss'], cartographie: ['carte', 'cartographie', 'plan'], courrier: ['courrier', 'courriers', 'parapheur', 'registre'], crise: ['crise', 'main courante', 'astreinte', 'astreintes'], controles: ['contrôle', 'contrôles', 'inspection', 'inspections'], actes: ['actes', 'acte', 'arrêté', 'arrêtés', 'publipostage'], video: ['vidéo', 'vidéos', 'montage', 'studio vidéo'], graphisme: ['graphisme', 'affiche', 'affiches', 'studio graphique', 'visuel'], territoire3d: ['3d', 'trois d', 'relief', 'territoire'], assistant: ['assistant', 'réglages de l’assistant'], chronoscope: ['chronoscope', 'machine à remonter le temps', 'photos anciennes', 'avant après'], portail: ['accueil', 'portail', 'applications'] };
  const NUM = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, quinze: 15, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60 };
  const nombre = (s) => { s = String(s || '').trim(); return isNaN(s) ? NUM[s] || null : Number(s); };

  let actif = false, rec = null, ecoute = false, dictee = null, parle = false;
  const journal = S.load('assistant:journal', []);
  const log = (qui, txt) => { journal.push({ date: new Date().toISOString(), qui, txt }); S.save('assistant:journal', journal.slice(-300)); bulle(qui, txt); };

  /* ---------- Interface ---------- */
  document.head.append(h('style', {}, `
.as-box{position:fixed;left:1rem;bottom:1rem;z-index:2500;width:min(23rem,calc(100vw - 2rem));background:var(--background-default-grey);border:1px solid var(--border-default-grey);border-top:4px solid #000091;box-shadow:0 6px 24px rgba(0,0,18,.3);font-size:.875rem}
.as-box.min .as-body{display:none}
.as-head{display:flex;align-items:center;gap:.5rem;padding:.5rem .75rem;cursor:pointer}
.as-orb{width:34px;height:34px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#6a6af4,#000091);flex:0 0 auto;position:relative;box-shadow:0 0 0 0 rgba(0,0,145,.5)}
.as-orb.ecoute{animation:as-pulse 1.6s infinite}
.as-orb.parle{background:radial-gradient(circle at 35% 35%,#ff6f6f,#e1000f);animation:as-pulse .8s infinite}
.as-orb.pause{background:#929292}
@keyframes as-pulse{0%{box-shadow:0 0 0 0 rgba(0,0,145,.45)}70%{box-shadow:0 0 0 14px rgba(0,0,145,0)}100%{box-shadow:0 0 0 0 rgba(0,0,145,0)}}
.as-st{flex:1;line-height:1.2}.as-st small{display:block;color:var(--text-mention-grey)}
.as-body{padding:0 .75rem .75rem}
.as-log{max-height:14rem;overflow:auto;display:flex;flex-direction:column;gap:.35rem;margin-bottom:.5rem}
.as-msg{padding:.35rem .6rem;border-radius:10px;max-width:88%}
.as-msg.u{align-self:flex-end;background:var(--background-action-low-blue-france)}
.as-msg.a{align-self:flex-start;background:var(--background-alt-grey)}
.as-int{font-style:italic;color:var(--text-mention-grey);min-height:1.2rem}
.as-row{display:flex;gap:.35rem}
.as-row input{margin:0}
`));
  const orb = h('div', { class: 'as-orb pause', 'aria-hidden': 'true' });
  const stTxt = h('span', {}, 'Assistant'), stSub = h('small', {}, '');
  const logEl = h('div', { class: 'as-log', 'aria-live': 'polite' });
  const interim = h('div', { class: 'as-int' });
  const saisie = h('input', { class: 'fr-input', placeholder: 'Ou tapez une commande…', 'aria-label': 'Commande écrite', onkeydown: (e) => { if (e.key === 'Enter' && saisie.value.trim()) { traiter(saisie.value.trim()); saisie.value = ''; } } });
  const micBtn = h('button', { type: 'button', class: 'fr-btn fr-btn--sm fr-icon-mic-line', title: 'Parler', onclick: (e) => { e.stopPropagation(); parler1(); } }, 'Parler');
  const box = h('div', { class: 'as-box min', role: 'region', 'aria-label': 'Assistant vocal', hidden: true },
    h('div', { class: 'as-head', onclick: () => box.classList.toggle('min') }, orb, h('div', { class: 'as-st' }, stTxt, stSub), micBtn,
      h('button', { type: 'button', class: 'fr-btn fr-btn--sm fr-btn--tertiary-no-outline fr-icon-close-line', title: 'Désactiver l’assistant', onclick: (e) => { e.stopPropagation(); stop(); } }, 'Désactiver')),
    h('div', { class: 'as-body' }, logEl, interim, h('div', { class: 'as-row' }, saisie),
      h('p', { class: 's-small s-mention fr-mt-1w fr-mb-0' }, 'Dites « aide » pour la liste des commandes. ', h('a', { href: root + 'assistant/index.html' }, 'Réglages'))));
  document.body.append(box);
  function bulle(qui, txt) { logEl.append(h('div', { class: 'as-msg ' + (qui === 'vous' ? 'u' : 'a') }, txt)); while (logEl.children.length > 30) logEl.firstChild.remove(); logEl.scrollTop = 1e6; }
  function etat() {
    const c = conf();
    orb.className = 'as-orb ' + (parle ? 'parle' : !actif ? 'pause' : ecoute ? 'ecoute' : 'pause');
    stTxt.textContent = !actif ? 'Assistant désactivé' : dictee ? 'Dictée en cours…' : c.mode === 'eveil' ? `Dites « ${c.motEveil}… »` : 'Appuyez sur « Parler »';
    stSub.textContent = !SR ? 'Reconnaissance vocale indisponible (Chrome ou Edge) — saisie écrite possible' : actif ? (ecoute ? 'micro ouvert' : 'micro en veille') : '';
    const b = document.getElementById('s-assistant-btn'); if (b) b.setAttribute('aria-pressed', String(actif));
  }

  /* ---------- Synthèse vocale ---------- */
  function dire(txt, { ecrire = true } = {}) {
    if (ecrire) log('assistant', txt);
    const c = conf();
    if (c.muet || !('speechSynthesis' in window)) return Promise.resolve();
    speechSynthesis.cancel();
    return new Promise((res) => {
      const u = new SpeechSynthesisUtterance(txt.replace(/[«»]/g, ''));
      u.lang = 'fr-FR'; u.rate = c.vitesse;
      const v = speechSynthesis.getVoices().find((x) => x.name === c.voix) || speechSynthesis.getVoices().find((x) => x.lang?.startsWith('fr'));
      if (v) u.voice = v;
      parle = true; etat();
      u.onend = u.onerror = () => { parle = false; etat(); res(); };
      speechSynthesis.speak(u);
    });
  }

  /* ---------- Reconnaissance ---------- */
  function ouvrirMicro(unique) {
    if (!SR) return;
    if (rec) try { rec.abort(); } catch (e) { /* ignore */ }
    rec = new SR(); rec.lang = 'fr-FR'; rec.interimResults = true; rec.continuous = !unique; rec.maxAlternatives = 1;
    rec.onstart = () => { ecoute = true; etat(); };
    rec.onresult = (e) => {
      let fin = '', inter = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) fin += e.results[i][0].transcript; else inter += e.results[i][0].transcript; }
      interim.textContent = inter;
      if (fin.trim()) { interim.textContent = ''; entendu(fin.trim(), unique); }
    };
    rec.onerror = (e) => { if (e.error === 'not-allowed') { dire('Je n’ai pas accès au microphone. Autorisez-le dans le navigateur.'); stop(); } };
    rec.onend = () => { ecoute = false; etat(); if (actif && !unique && conf().mode === 'eveil' && !parle) setTimeout(() => actif && ouvrirMicro(false), 250); };
    try { rec.start(); } catch (e) { /* déjà démarré */ }
  }
  function entendu(txt, unique) {
    if (dictee) return dicter(txt);
    const c = conf();
    if (!unique && c.mode === 'eveil') {
      const mot = S.norm(c.motEveil);
      const n = S.norm(txt);
      const i = n.indexOf(mot);
      if (i < 0) return;
      const reste = txt.slice(i + c.motEveil.length).replace(/^[\s,.!?]+/, '');
      if (!reste) { dire('Oui ?'); setTimeout(() => ouvrirMicro(true), 900); return; }
      return traiter(reste);
    }
    traiter(txt);
  }
  function parler1() { if (!actif) start(); if (!SR) { saisie.focus(); return; } box.classList.remove('min'); speechSynthesis?.cancel(); ouvrirMicro(true); }

  /* ---------- Dictée dans le champ actif ---------- */
  let cible = null;
  document.addEventListener('focusin', (e) => { if (e.target.matches('input[type=text], input:not([type]), input[type=search], textarea, [contenteditable=true]') && !box.contains(e.target)) cible = e.target; });
  function dicter(txt) {
    if (/^(fin de (la )?dictée|arrête (la )?dictée|stop dictée)/i.test(S.norm(txt))) { dictee = null; dire('Dictée terminée.'); etat(); return; }
    const t = txt.replace(/\s*virgule/gi, ',').replace(/\s*point d'interrogation/gi, ' ?').replace(/\s*point d'exclamation/gi, ' !').replace(/\s*deux points/gi, ' :').replace(/\s*point à la ligne/gi, '.\n').replace(/\s*à la ligne/gi, '\n').replace(/\s*point( final)?\b/gi, '.');
    const el = cible;
    if (!el || !document.body.contains(el)) { navigator.clipboard?.writeText(t); log('assistant', 'Copié : ' + t); return; }
    if (el.isContentEditable) { el.focus(); document.execCommand('insertText', false, t + ' '); return; }
    const v = el.value || ''; const sep = v && !/[\s\n]$/.test(v) ? ' ' : '';
    const ajout = (v ? '' : t.charAt(0).toUpperCase()) + (v ? t : t.slice(1));
    el.value = v + sep + ajout; el.dispatchEvent(new Event('input', { bubbles: true }));
    log('vous', '✎ ' + t);
  }

  /* ---------- Commandes ---------- */
  const aller = (id, hash = '') => { const url = id === 'portail' ? root + 'index.html' : root + id + '/index.html' + hash; setTimeout(() => { location.href = url; }, 900); };
  const trouverApp = (t) => { const n = S.norm(t); for (const [id, al] of Object.entries(ALIAS)) if (al.some((a) => n.includes(S.norm(a)))) return id; return null; };
  const COMMANDES = [
    [/^(aide|que sais[- ]tu faire|qu'est[- ]ce que tu sais faire|commandes)/, () => { dire('Je peux ouvrir une application, donner l’heure, lancer un minuteur, prendre une note, dicter dans un champ, lire la veille, dire qui est d’astreinte, créer une demande, inscrire en main courante, chercher une adresse sur la carte, et lire la page. Dites par exemple : ouvre la cartographie.'); }],
    [/^(stop|tais[- ]toi|silence|chut)/, () => { speechSynthesis?.cancel(); }],
    [/^(désactive|éteins|arrête)[- ]toi|^désactive l'assistant|^au revoir/, () => { dire('À bientôt.').then(stop); }],
    [/^(quelle heure|il est quelle heure|l'heure)/, () => { const d = new Date(); dire(`Il est ${d.getHours()} heures ${d.getMinutes() ? d.getMinutes() : ''}.`); }],
    [/^(quel jour|on est quel jour|quelle (est la )?date)/, () => dire(`Nous sommes le ${S.fmtLong(new Date())}.`)],
    [/^(minuteur|chrono|compte à rebours|alarme)\s*(de|pour|dans)?\s*(\S+)\s*(minutes?|secondes?|heures?)/, (m) => { const n = nombre(m[3]); if (!n) return dire('Je n’ai pas compris la durée.'); const ms = n * (/^s/.test(m[4]) ? 1000 : /^h/.test(m[4]) ? 3600000 : 60000); const fin = Date.now() + ms; const mt = S.load('assistant:minuteurs', []); mt.push({ fin, libelle: `${n} ${m[4]}` }); S.save('assistant:minuteurs', mt); dire(`Minuteur de ${n} ${m[4]} lancé.`); }],
    [/^(note|prends note|nouvelle note|noter)\s*(que|:)?\s*(.+)/, (m) => { const notes = S.load('assistant:notes', []); notes.push({ date: new Date().toISOString(), texte: m[3] }); S.save('assistant:notes', notes); dire('C’est noté.'); }],
    [/^rappelle[- ]moi\s+(de\s+|d')?(.+?)\s+dans\s+(\S+)\s*(minutes?|heures?)/, (m) => { const n = nombre(m[3]); if (!n) return dire('Dans combien de temps ?'); const mt = S.load('assistant:minuteurs', []); mt.push({ fin: Date.now() + n * (/^h/.test(m[4]) ? 3600000 : 60000), libelle: m[2] }); S.save('assistant:minuteurs', mt); dire(`D’accord, je vous rappellerai de ${m[2]} dans ${n} ${m[4]}.`); }],
    [/^(lis|lire) (mes )?notes/, () => { const n = S.load('assistant:notes', []).slice(-5); dire(n.length ? 'Vos dernières notes : ' + n.map((x) => x.texte).join('. ') : 'Vous n’avez aucune note.'); }],
    [/^(dicte|dictée|commence (la )?dictée|écris)/, () => { dictee = true; etat(); dire(cible ? 'Je vous écoute, je dicte dans le champ sélectionné. Dites « fin de dictée » pour terminer.' : 'Cliquez d’abord dans un champ de saisie, puis redites « dictée ». Sinon, je copierai le texte dans le presse-papiers.'); if (conf().mode !== 'eveil') ouvrirMicro(false); }],
    [/^(lis|lire) la page/, () => { const t = (document.querySelector('#view') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 1500); dire(t, { ecrire: false }); }],
    [/^(quoi de neuf|lis la veille|les actualités|dernières actualités|nouvelles de la veille)/, () => { const a = S.load('veille:articles', []).filter((x) => !x.lu).sort((x, y) => (x.date < y.date ? 1 : -1)).slice(0, 5); dire(a.length ? `${a.length} articles non lus. ` + a.map((x, i) => `${i + 1} : ${x.titre}`).join('. ') : 'Aucun article non lu dans la veille.'); }],
    [/(qui est d'astreinte|astreinte de la semaine|qui est de permanence)/, () => { const l = S.isoDate(S.startOfWeek(new Date())); const a = S.load('crise:astreintes', []).filter((x) => x.semaine === l); dire(a.length ? a.map((x) => `${x.role} : ${x.personne}${x.tel ? ', au ' + x.tel.replace(/(\d{2})(?=\d)/g, '$1 ') : ''}`).join('. ') : 'Le planning d’astreinte de cette semaine n’est pas renseigné.'); }],
    [/^(inscris|ajoute|note) (en|dans la|à la) main courante\s*:?\s*(.+)/, (m) => { const ev = S.load('crise:evenements', []).filter((e) => e.statut !== 'clos').sort((a, b) => (a.debut < b.debut ? 1 : -1))[0]; if (!ev) return dire('Aucun événement de crise n’est ouvert.'); S.suite('crise', 'mc').add({ evenementId: ev.id, date: new Date().toISOString(), source: S.me() + ' (vocal)', categorie: 'Information', message: m[3], auteur: S.me() }); dire(`Inscrit en main courante de l’événement ${ev.titre}.`); }],
    [/^(crée|créer|nouvelle|ouvre) une demande\s*(de|pour|:)?\s*(.+)/, (m) => { const d = S.suite('circuits', 'demandes').add({ titre: m[3].charAt(0).toUpperCase() + m[3].slice(1), statut: 'en cours', etape: 0, demandeur: S.me(), priorite: 'normale', historique: [{ date: new Date().toISOString(), qui: S.me(), action: 'Création vocale' }] }); dire(`Demande « ${d.titre} » créée dans Circuits de travail.`); }],
    [/(combien|quels?) (de )?courriers? (en retard|à traiter|à attribuer)/, (m) => { const all = S.load('courrier:courriers', []); const auj = S.isoDate(new Date()); const n = /retard/.test(m[3]) ? all.filter((c) => c.echeance && c.echeance < auj && ['enregistre', 'attribue', 'traitement'].includes(c.statut)).length : /attribuer/.test(m[3]) ? all.filter((c) => c.statut === 'enregistre').length : all.filter((c) => ['attribue', 'traitement'].includes(c.statut)).length; dire(`${n} courrier${n > 1 ? 's' : ''} ${m[3]}.`); }],
    [/(réservations? (du jour|d'aujourd'hui)|qu'est-ce qui est réservé aujourd'hui)/, () => { const r = S.load('reservation:reservations', []).filter((b) => S.sameDay(b.debut, new Date()) && b.statut === 'confirmee'); const res = S.load('reservation:ressources', []); dire(r.length ? r.map((b) => `${(res.find((x) => x.id === b.ressourceId) || {}).nom} de ${S.hm(b.debut)} à ${S.hm(b.fin)} : ${b.titre}`).join('. ') : 'Aucune réservation aujourd’hui.'); }],
    [/^(cherche|trouve|montre|localise)\s+(.+?)\s+(sur la carte|en 3d|en trois d)$/, async (m) => { try { const r = (await S.geocode(m[2], 1))[0]; if (!r) return dire('Adresse introuvable.'); if (/3d|trois/.test(m[3])) { S.save('territoire3d:vue', Object.assign(S.load('territoire3d:vue', {}), { lng: r.lon, lat: r.lat, z: 16, pitch: 60 })); dire(`Je vous emmène à ${r.label} en 3D.`); aller('territoire3d'); } else { dire(`J’affiche ${r.label} sur la carte.`); aller('cartographie', `#lat=${r.lat}&lon=${r.lon}&z=17`); } } catch (e) { dire('Le service d’adresse ne répond pas.'); } }],
    [/^(ouvre|ouvrir|va (sur|dans|à)|affiche|lance|montre[- ]moi)\s+(l'application\s+|la |le |les |l')?(.+)/, (m) => { const id = trouverApp(m[4]); if (!id) return false; dire(`J’ouvre ${id === 'portail' ? 'le portail' : APPS[id].titre}.`); aller(id); }],
  ];
  async function traiter(txt) {
    log('vous', txt);
    const n = txt.toLowerCase().replace(/[’]/g, "'").replace(/[.!?]+$/, '').trim();
    for (const [re, fn] of COMMANDES) { const m = n.match(re); if (m) { const r = await fn(m); if (r !== false) return; } }
    const app = trouverApp(n); if (app && n.split(' ').length <= 3) { dire(`J’ouvre ${app === 'portail' ? 'le portail' : APPS[app].titre}.`); return aller(app); }
    const c = conf();
    if (c.iaUrl && c.iaCle) {
      try {
        dire('Je réfléchis…', { ecrire: false });
        const r = await fetch(c.iaUrl.replace(/\/$/, '') + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.iaCle }, body: JSON.stringify({ model: c.iaModele, temperature: 0.3, messages: [{ role: 'system', content: `Tu es l’assistant vocal des agents de ${S.settings().entiteLongue || S.settings().entite}. Réponds en français, en 2 à 4 phrases courtes, sans mise en forme (la réponse est lue à voix haute). Date : ${S.fmtLong(new Date())}.` }, { role: 'user', content: txt }] }) });
        const j = await r.json(); return dire(j.choices?.[0]?.message?.content?.replace(/[*#`]/g, '') || 'Pas de réponse.');
      } catch (e) { return dire('Le service d’intelligence artificielle ne répond pas.'); }
    }
    dire('Je n’ai pas compris. Dites « aide » pour connaître les commandes.');
  }

  /* ---------- Minuteurs ---------- */
  setInterval(() => {
    const mt = S.load('assistant:minuteurs', []); const now = Date.now();
    const dus = mt.filter((m) => m.fin <= now); if (!dus.length) return;
    S.save('assistant:minuteurs', mt.filter((m) => m.fin > now));
    dus.forEach((m) => { S.notify('Assistant', 'Rappel : ' + m.libelle); if (actif) dire('Rappel : ' + m.libelle); else S.toast('⏰ ' + m.libelle, 'info', 15000); });
  }, 5000);

  /* ---------- Activation ---------- */
  function start() {
    actif = true; S.save('assistant:actif', true); box.hidden = false; etat();
    if (conf().mode === 'eveil') ouvrirMicro(false);
    if (!sessionStorage.getItem('as-salut')) { try { sessionStorage.setItem('as-salut', 1); } catch (e) { /* ignore */ } bulle('assistant', conf().mode === 'eveil' ? `Assistant activé. Dites « ${conf().motEveil} », puis votre demande.` : 'Assistant activé. Appuyez sur « Parler » ou tapez une commande.'); }
  }
  function stop() { actif = false; dictee = null; S.save('assistant:actif', false); try { rec && rec.abort(); } catch (e) { /* ignore */ } speechSynthesis?.cancel(); box.hidden = true; etat(); }
  document.addEventListener('keydown', (e) => { if (e.altKey && (e.key === 'm' || e.key === 'M')) { e.preventDefault(); parler1(); } });
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
  window.ASSISTANT = { start, stop, toggle: () => (actif ? stop() : start()), traiter, dire, conf, COMMANDES, actif: () => actif };
})();
