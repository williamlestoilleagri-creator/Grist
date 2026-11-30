/* Assistant vocal — page de réglages, notes, rappels et journal */
(function () {
  'use strict';
  const h = S.h;
  S.init({ titre: 'Assistant vocal', sousTitre: 'Commandes à la voix dans toute la suite', nav: [{ id: 'reglages', label: 'Réglages' }, { id: 'commandes', label: 'Commandes' }, { id: 'notes', label: 'Notes & rappels' }, { id: 'journal', label: 'Journal' }],
    render(r, p, v) { S.clear(v); ({ reglages, commandes, notes, journal }[r] || reglages)(v); } });
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const conf = () => Object.assign({ mode: 'eveil', motEveil: 'Marianne', voix: '', vitesse: 1.05, muet: false, iaUrl: '', iaModele: 'albert-large', iaCle: '' }, S.load('assistant:conf', {}));

  function reglages(v) {
    const c = conf();
    const voix = ('speechSynthesis' in window ? speechSynthesis.getVoices() : []).filter((x) => x.lang?.startsWith('fr'));
    const f = S.form([
      { name: 'mode', label: 'Mode d’écoute', type: 'select', required: true, options: [{ value: 'eveil', label: 'Mot d’éveil : le micro écoute en continu et réagit à « Marianne… »' }, { value: 'bouton', label: 'Bouton : le micro ne s’ouvre que quand j’appuie sur « Parler » (ou Alt+M)' }], full: true },
      { name: 'motEveil', label: 'Mot d’éveil', hint: 'Un mot court et peu fréquent : Marianne, Assistant, Bretagne…' },
      { name: 'voix', label: 'Voix', type: 'select', options: voix.map((x) => ({ value: x.name, label: `${x.name} (${x.lang})` })), placeholder: 'Voix française par défaut' },
      { name: 'vitesse', label: 'Vitesse de lecture', type: 'number', min: 0.6, max: 1.8, step: 0.05 },
      { name: 'muet', label: 'Réponses écrites seulement (pas de voix)', type: 'checkbox' },
      { type: 'section', label: 'Intelligence artificielle (facultatif) — pour les questions libres' },
      { name: 'iaUrl', label: 'Adresse de l’API (compatible OpenAI)', placeholder: 'https://albert.api.etalab.gouv.fr/v1', full: true },
      { name: 'iaModele', label: 'Modèle' },
      { name: 'iaCle', label: 'Clé API', type: 'password', hint: 'Stockée dans ce navigateur uniquement.' },
    ], c);
    const actif = S.load('assistant:actif', false);
    S.add(v, h('h1', { class: 'fr-h3' }, 'Assistant vocal'),
      SR ? null : S.alert('Navigateur non compatible', 'La reconnaissance vocale nécessite Chrome ou Edge (Firefox ne la propose pas). Vous pouvez toujours taper les commandes et entendre les réponses.', 'warning'),
      h('div', { class: 's-panel', style: 'display:flex;gap:1.5rem;align-items:center;flex-wrap:wrap' },
        h('div', { style: 'font-size:3rem' }, actif ? '🎙️' : '🔇'),
        h('div', { style: 'flex:1;min-width:14rem' }, h('p', { class: 'fr-text--lead fr-mb-1v' }, actif ? 'L’assistant est activé sur toutes les applications de la suite.' : 'L’assistant est désactivé.'), h('p', { class: 's-small fr-mb-0' }, 'Le bouton « Assistant » en haut de chaque application l’active ou le désactive à tout moment. Raccourci : Alt + M pour parler.')),
        S.btn(actif ? 'Désactiver' : 'Activer', () => { S.assistant(true); setTimeout(S.refresh, 300); }, actif ? 'fr-btn--secondary' : '', actif ? 'fr-icon-close-line' : 'fr-icon-mic-line'),
        S.btn('Tester la voix', () => { const u = new SpeechSynthesisUtterance(`Bonjour ${S.settings().agent || ''}, je suis l’assistant de la suite numérique.`); u.lang = 'fr-FR'; u.rate = f.get().vitesse || 1; const vv = speechSynthesis.getVoices().find((x) => x.name === f.get().voix); if (vv) u.voice = vv; speechSynthesis.speak(u); }, 'fr-btn--tertiary', 'fr-icon-volume-up-line')),
      h('div', { class: 's-panel' }, f.el, S.btn('Enregistrer les réglages', () => { S.save('assistant:conf', f.get()); S.toast('Réglages enregistrés', 'success'); if (window.ASSISTANT?.actif()) { window.ASSISTANT.stop(); window.ASSISTANT.start(); } }, '', 'fr-icon-check-line')),
      S.callout('Confidentialité', h('p', {}, 'La reconnaissance vocale utilise le service intégré au navigateur (Chrome et Edge transmettent l’audio à leur éditeur pour la transcription). En mode « mot d’éveil », le micro reste ouvert tant que l’assistant est activé : préférez le mode « bouton » dans les espaces partagés et pour les sujets sensibles. Les notes et le journal restent dans ce navigateur.')));
    if ('speechSynthesis' in window && !voix.length) speechSynthesis.onvoiceschanged = () => location.hash.includes('reglages') || location.hash === '' ? S.refresh() : null;
  }
  function commandes(v) {
    const ex = [
      ['Navigation', ['ouvre la cartographie', 'va dans le courrier', 'lance le studio vidéo', 'ouvre l’accueil']],
      ['Infos', ['quelle heure est-il', 'quel jour sommes-nous', 'qui est d’astreinte', 'quoi de neuf (lit la veille)', 'combien de courriers en retard', 'réservations du jour']],
      ['Actions', ['crée une demande pour l’achat d’un vidéoprojecteur', 'inscris en main courante : appel du maire de Plouvorn', 'cherche 15 avenue de Cucillé Rennes sur la carte', 'montre Pointe du Raz en 3D']],
      ['Productivité', ['minuteur de 10 minutes', 'rappelle-moi d’appeler la DDPP dans 20 minutes', 'note que la réunion est décalée à jeudi', 'lis mes notes', 'dictée … fin de dictée (écrit dans le champ sélectionné ; « virgule », « point », « à la ligne »)', 'lis la page']],
      ['Contrôle', ['stop / tais-toi', 'aide', 'au revoir (désactive)']],
    ];
    S.add(v, h('h1', { class: 'fr-h3' }, 'Ce que vous pouvez dire'), h('p', {}, `En mode mot d’éveil, commencez par « ${conf().motEveil} ». Toute autre question est envoyée à l’IA si elle est configurée.`),
      h('div', { class: 's-grid' }, ex.map(([t, l]) => h('div', { class: 's-panel' }, h('h2', { class: 'fr-h6' }, t), h('ul', {}, l.map((x) => h('li', {}, h('button', { class: 'fr-link', title: 'Essayer', onclick: () => { S.assistant(false); setTimeout(() => window.ASSISTANT?.traiter(x.split(' (')[0].split(' …')[0].replace(/’/g, "'")), 400); } }, '« ' + x + ' »'))))))));
  }
  function notes(v) {
    const n = S.load('assistant:notes', []), m = S.load('assistant:minuteurs', []);
    S.add(v, S.bar('Notes & rappels', S.btn('Tout effacer', async () => { if (await S.confirm('Effacer toutes les notes ?')) { S.save('assistant:notes', []); S.refresh(); } }, 'fr-btn--tertiary', 'fr-icon-delete-line')),
      h('h2', { class: 'fr-h5' }, 'Rappels en attente'), S.table([{ key: 'libelle', label: 'Rappel' }, { key: 'fin', label: 'Échéance', render: (x) => S.fmtDT(x.fin) }], m, { empty: 'Aucun rappel.' }),
      h('h2', { class: 'fr-h5' }, 'Notes'), S.table([{ key: 'date', label: 'Date', render: (x) => S.fmtDT(x.date) }, { key: 'texte', label: 'Note' }, { key: 'a', label: '', render: (x) => S.iconBtn('Supprimer', 'fr-icon-delete-line', () => { S.save('assistant:notes', n.filter((y) => y !== x)); S.refresh(); }) }], n.slice().reverse(), { empty: 'Aucune note. Dites « note que… ».' }),
      S.btn('Exporter les notes', () => S.download('notes-vocales.txt', n.map((x) => `${S.fmtDT(x.date)} — ${x.texte}`).join('\n')), 'fr-btn--secondary', 'fr-icon-download-line'));
  }
  function journal(v) {
    const j = S.load('assistant:journal', []);
    S.add(v, S.bar('Journal des échanges', S.btn('Vider', () => { S.save('assistant:journal', []); S.refresh(); }, 'fr-btn--tertiary', 'fr-icon-delete-line')),
      S.table([{ key: 'date', label: 'Date', render: (x) => S.fmtDT(x.date) }, { key: 'qui', label: '' }, { key: 'txt', label: 'Message' }], j.slice().reverse(), { empty: 'Aucun échange.' }));
  }
})();
