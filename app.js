/* Jalon — application hors ligne. Toutes les données restent sur le téléphone. */
(function () {
  'use strict';
  var $app = document.getElementById('app');
  var T = MD.today;
  var data = null;           // { items, owners, settings, notified }
  var draft = null;          // formulaire en cours
  var ui = { tasksTab: 'tasks', allFilter: 'all', search: '' };
  var urls = {};             // cache des URL d'images

  var DEFAULT = {
    items: [],
    owners: ['Moi', 'Famille', 'Société', 'Voiture', 'Maison', 'Garanties'],
    lists: [],
    settings: { rates: { USD: 9.2, EUR: 10.7, at: null }, cardLimit: 15000, theme: 'auto', lastBackup: null, sos: { blood: '', contact: '', notes: '' } },
    notified: {}
  };

  /* ---------- utilitaires ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function money(n) { return (Math.round(n * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function round(n) { return Math.round(n).toLocaleString('fr-FR'); }
  var MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var DAYS = ['DIM.', 'LUN.', 'MAR.', 'MER.', 'JEU.', 'VEN.', 'SAM.'];
  var MABR = ['JANV.', 'FÉVR.', 'MARS', 'AVR.', 'MAI', 'JUIN', 'JUIL.', 'AOÛT', 'SEPT.', 'OCT.', 'NOV.', 'DÉC.'];
  var saveTimer;
  function save() { clearTimeout(saveTimer); saveTimer = setTimeout(function () { MD.put('kv', 'data', JSON.parse(JSON.stringify(data))); }, 150); }
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
  }
  function go(h) { if (location.hash === h) render(); else location.hash = h; }
  function item(id) { return data.items.find(function (x) { return x.id === id; }); }
  function rate(cur) { return cur === 'USD' ? +data.settings.rates.USD : cur === 'EUR' ? +data.settings.rates.EUR : 1; }
  function monthlyMAD(s) { var v = (+s.amount || 0) * rate(s.currency); return s.cycle === 'year' ? v / 12 : v; }
  function curSym(c) { return c === 'USD' ? '$' : c === 'EUR' ? '€' : 'DH'; }

  function G(p) { return '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  var I = {
    search: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    lock: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10"/><path d="M8 10V7a4 4 0 018 0v3"/></svg>',
    back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    close: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    arrow: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    cal: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
    scan: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#F0784F" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3"/><path d="M8 12h8"/></svg>',
    plus: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--inv)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
    ok: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F0784F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
    phone: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a1 1 0 01-1 1A16 16 0 014 5a1 1 0 011-1z"/></svg>',
    shield: G('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'),
    pass: G('<rect x="5" y="3" width="14" height="18" rx="1"/><circle cx="12" cy="10" r="3"/><path d="M9 16h6"/>'),
    card: G('<rect x="3" y="6" width="18" height="12" rx="1"/><path d="M3 10h18M7 14h3"/>'),
    doc: G('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h4"/>'),
    build: G('<path d="M4 21V8h6V3h10v18zM14 8h2M14 12h2M14 16h2"/>'),
    tooth: G('<path d="M7 4c-3 0-4 3-3 6l2 9c.5 2 2.5 2 3 0l1-4h4l1 4c.5 2 2.5 2 3 0l2-9c1-3 0-6-3-6-2 0-3 1-5 1S9 4 7 4z"/>'),
    car: G('<path d="M3 16v-4l2-5h14l2 5v4z"/><circle cx="7.5" cy="16.5" r="1.5"/><circle cx="16.5" cy="16.5" r="1.5"/>'),
    tool: G('<path d="M14 6a4 4 0 00-5 5l-5 5 3 3 5-5a4 4 0 005-5l-2 2-2-1-1-2z"/>'),
    person: G('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'),
    people: G('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M15 4.8a3.5 3.5 0 010 6.4M17.5 14.8c2 .7 3.400 2.500 4 5.200"/>'),
    home: G('<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>'),
    gift: G('<rect x="4" y="9" width="16" height="11"/><path d="M3 9h18M12 9v11M12 9c-2-4-6-4-6-1.5S10 9 12 9zM12 9c2-4 6-4 6-1.5S14 9 12 9z"/>'),
    health: G('<path d="M12 20s-7-4.5-7-10a4 4 0 017-2.600A4 4 0 0119 10c0 5.500-7 10-7 10z"/>'),
    calm: G('<rect x="4" y="5" width="16" height="15"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
    taskic: G('<rect x="4" y="4" width="16" height="16"/><path d="M8 12l3 3 5-6"/>'),
    folder: G('<path d="M3 6h7l2 2h9v12H3z"/>'),
    pen: G('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>'),
    down: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>'
  };

  /* ---------- calculs d'échéances ---------- */
  function urgency(it, left) {
    if (left < 0 || left <= 7) return 'hot';
    var r = MD.rem(it);
    return left <= Math.max(r[0], 14) ? 'soon' : 'later';
  }
  function countdown(left) {
    var a = Math.abs(left);
    if (left < 0) return { n: a > 99 ? '99+' : MD.pad(a), u: a > 1 ? 'J. DE RETARD' : 'J. DE RETARD' };
    if (left <= 99) return { n: MD.pad(left), u: left > 1 ? 'JOURS' : 'JOUR' };
    var m = Math.round(left / 30.4);
    if (m < 24) return { n: MD.pad(m), u: 'MOIS' };
    return { n: MD.pad(Math.floor(left / 365)), u: 'ANS' };
  }
  function gauge(it, left) {
    var win = Math.max(MD.rem(it)[0] || 30, 30);
    return Math.max(2, Math.min(100, Math.round((1 - left / win) * 100)));
  }
  function kindLabel(it) {
    return { doc: it.cat || 'Document', rdv: 'Rendez-vous', sub: 'Abonnement', card: 'Carte bancaire', task: 'Tâche', note: 'Note' }[it.kind];
  }
  function icoKey(it) {
    var t = (it.title || '') + ' ' + (it.cat || '');
    if (it.kind === 'card') return 'card';
    if (it.kind === 'task') return 'taskic';
    if (it.kind === 'note') return 'doc';
    if (it.kind === 'rdv') return /dent/i.test(t) ? 'tooth' : /vidange|garage|pneu|répar|voiture|auto/i.test(t) ? 'tool' : /médecin|docteur|analyse|santé|clinique|pédiatre|vaccin/i.test(t) ? 'health' : 'calm';
    var c = it.cat || '';
    if (/Passeport|identité|Visa/i.test(c)) return 'pass';
    if (/Permis|Carte grise|Contrôle|Vignette/i.test(c)) return 'car';
    if (/Assurance/i.test(c)) return 'shield';
    if (/Garantie/i.test(c)) return 'gift';
    if (/société/i.test(c)) return 'build';
    return 'doc';
  }
  function ico(it) {
    if (it.kind === 'sub') return '<span class="ic letter" aria-hidden="true">' + esc((it.title || '?').trim().charAt(0).toUpperCase()) + '</span>';
    return '<span class="ic" aria-hidden="true">' + I[icoKey(it)] + '</span>';
  }
  function ownerIco(o) {
    var k = /^moi$/i.test(o) ? 'person' : /famille|épouse|mari|enfant/i.test(o) ? 'people' : /société|travail|entreprise/i.test(o) ? 'build' : /voiture|auto|moto/i.test(o) ? 'car' : /maison|appart|logement/i.test(o) ? 'home' : /garantie/i.test(o) ? 'gift' : 'folder';
    if (k === 'folder' && data.owners.indexOf(o) > 0 && data.owners.indexOf(o) < 4 && !/[0-9]/.test(o)) k = 'person';
    return '<span class="ic lg" aria-hidden="true">' + I[k] + '</span>';
  }
  function dated(kinds) {
    var t = T();
    return data.items.filter(function (it) { return !it.archived && kinds.indexOf(it.kind) >= 0 && !(it.kind === 'task' && it.done); })
      .map(function (it) { var d = MD.eff(it, t); return d ? { it: it, date: d, left: MD.days(t, d) } : null; })
      .filter(Boolean).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }
  function meta(it, date) {
    var parts = [];
    if (it.owner) parts.push(it.owner);
    if (it.kind === 'sub') parts.push(money(+it.amount) + ' ' + curSym(it.currency));
    parts.push(MD.fmt(date) + (it.time ? ' · ' + it.time : ''));
    return parts.join(' · ');
  }

  /* ---------- gabarits communs ---------- */
  function top(opts) {
    var d = new Date();
    return '<header class="top"><a class="ibtn homelink" href="#/" aria-label="Accueil" style="margin-left:-10px">' + I.home + '</a>' +
      '<div class="icons"><a class="ibtn" href="#/recherche" aria-label="Rechercher">' + I.search + '</a>' +
      '<a class="ibtn" href="#/securite" aria-label="Sécurité et sauvegarde">' + I.lock + '</a>' +
      '<button class="sos" data-act="sos" aria-label="Mode urgence">SOS</button></div></header>';
  }
  function backTop(label, href, icon) {
    var home = icon ? '' : '<a class="ibtn" href="#/" aria-label="Accueil">' + I.home + '</a>';
    return '<header class="top back"><a class="ibtn" href="' + (href || '#/') + '" aria-label="Retour">' + (icon || I.back) + '</a><span class="hb"><span class="kicker">' + esc(label) + '</span>' + home + '</span></header>';
  }
  function tabs(on) {
    var t = [['À venir', '#/'], ['Tâches', '#/taches'], ['Abonnements', '#/abos'], ['Dossiers', '#/dossiers']];
    return '<nav class="tabs in" aria-label="Navigation">' + t.map(function (x) { return '<a href="' + x[1] + '"' + (x[0] === on ? ' class="on"' : '') + '>' + x[0] + '</a>'; }).join('') + '</nav>';
  }
  function bar(on) {
    return '<nav class="bar" aria-label="Actions"><a href="#/tout"' + (on === 'tout' ? ' class="on"' : '') + '>' + I.cal + '<span>Toutes les dates</span></a>' +
      '<a href="#/scan" class="scan">' + I.scan + '<span>Scanner</span></a>' +
      '<a href="#/ajout"' + '>' + I.plus + '<span>Ajouter</span></a></nav>';
  }
  function lab(t) { return '<div class="lab"><span>' + esc(t) + '</span><span></span></div>'; }
  var WD = ['DIM', 'LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM'];
  var WDL = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  function week(marks) {
    var t = T(), d = MD.parse(t), dow = (d.getDay() + 6) % 7, mon = MD.addDays(t, -dow), sel = ui.day || t, h = '';
    for (var i = 0; i < 7; i++) {
      var x = MD.addDays(mon, i), dd = MD.parse(x);
      var cls = (x === sel ? 'sel' : '') + (x < t ? ' past' : '') + (x === t ? ' today' : '');
      h += '<button class="' + cls + '" data-act="day" data-v="' + x + '" aria-pressed="' + (x === sel) + '" aria-label="' + WDL[dd.getDay()] + ' ' + dd.getDate() + (marks[x] ? ', ' + marks[x] + ' échéance' + (marks[x] > 1 ? 's' : '') : '') + '">' +
        '<span class="wd">' + WD[dd.getDay()] + '</span><span class="num">' + MD.pad(dd.getDate()) + '</span><i' + (marks[x] ? ' class="m"' : '') + '></i></button>';
    }
    return '<div class="week">' + h + '</div>';
  }
  function marksOf(list) { var m = {}; list.forEach(function (x) { m[x.date] = (m[x.date] || 0) + 1; }); return m; }
  function focus(o) {
    var inner = '<div class="fn"><span class="num">' + o.n + '</span><span class="u">' + esc(o.u) + '</span></div>' +
      '<div class="fb"><span class="k">' + esc(o.k) + '</span><span class="t">' + esc(o.t) + '</span>' + (o.s ? '<span class="s">' + esc(o.s) + '</span>' : '') +
      (o.btn ? '<button class="go" ' + o.btn + '>' + esc(o.cta) + ' ' + I.arrow + '</button>' : '<span class="go">' + esc(o.cta) + ' ' + I.arrow + '</span>') + '</div>';
    return o.href ? '<a class="focus" href="' + o.href + '">' + inner + '</a>' : '<div class="focus">' + inner + '</div>';
  }
  function itemFocus(x, kick) {
    var it = x.it, c = countdown(x.left);
    var cta = it.kind === 'sub' ? 'Voir' : it.kind === 'rdv' ? 'Voir le rendez-vous' : it.kind === 'task' ? 'Voir' : 'Renouveler';
    return focus({ k: x.left < 0 ? 'En retard' : kick, n: c.n, u: c.u, t: it.title, s: [it.owner, (x.left < 0 ? 'depuis le ' : it.kind === 'rdv' ? 'le ' : it.kind === 'sub' ? 'prélèvement le ' : 'expire le ') + MD.fmt(x.date) + (it.time ? ' · ' + it.time : '')].filter(Boolean).join(' · '), cta: cta, href: '#/item/' + it.id });
  }
  function rowHTML(x) {
    var it = x.it, u = urgency(it, x.left), c = countdown(x.left);
    var cls = u === 'hot' ? 'hot' : u === 'later' ? 'dim' : '';
    var tag = '';
    if (it.kind === 'doc' && u === 'soon' && MD.rem(it)[0] >= 60) tag = '<span class="tag">À lancer</span>';
    if (it.kind === 'sub' && it.trialEnd && it.trialEnd >= T()) tag = '<span class="tag hot-t">Essai</span>';
    return '<a class="row" href="#/item/' + it.id + '"><div><span class="n ' + cls + '">' + c.n + '</span><span class="u">' + c.u + '</span></div>' +
      '<div class="rb">' + ico(it) + '<div class="body"><span class="t">' + esc(it.title) + tag + '</span><span class="m">' + esc(kindLabel(it)) + ' · ' + esc(meta(it, x.date)) + '</span>' +
      '<span class="gauge ' + cls + '"><i style="width:' + gauge(it, x.left) + '%"></i></span></div></div></a>';
  }

  /* ---------- vues ---------- */
  function vHome() {
    var t = T(), list = dated(['doc', 'rdv', 'sub', 'card']);
    var marks = marksOf(dated(['doc', 'rdv', 'sub', 'card', 'task']));
    var body = '', head = '';
    if (!data.items.length) {
      head = '';
      body = '<div class="empty">Commencez par scanner un document ou ajouter une date.<br>Tout reste enregistré sur ce téléphone.<br><br>' +
        '<button class="btn" data-act="demo">Voir avec des exemples ' + I.arrow + '</button></div>';
    } else {
      var first = list.filter(function (x) { return x.left <= 31; })[0];
      head = first ? itemFocus(first, 'À faire en premier') : '';
      if (ui.day && ui.day !== t) {
        var dd = MD.parse(ui.day), that = dated(['doc', 'rdv', 'sub', 'card', 'task']).filter(function (x) { return x.date === ui.day; });
        body += lab(WDL[dd.getDay()] + ' ' + dd.getDate() + ' ' + MONTHS[dd.getMonth()]) + (that.length ? that.map(rowHTML).join('') : '<div class="m" style="padding:12px 0">Rien ce jour-là.</div>');
      }
      var rest = list.filter(function (x) { return x !== first; });
      var groups = [['En retard', function (x) { return x.left < 0; }], ['Cette semaine', function (x) { return x.left >= 0 && x.left <= 7; }],
        ['Ce mois-ci', function (x) { return x.left > 7 && x.left <= 31; }], ['Plus tard', function (x) { return x.left > 31; }]];
      groups.forEach(function (g) {
        var l = rest.filter(g[1]); if (!l.length) return;
        body += lab(g[0]) + l.map(rowHTML).join('');
      });
      if (!list.length) body += '<div class="empty">Aucune date à venir.</div>';
      body += '<a class="more" href="#/voyage"><span>Bientôt en voyage ? Tout vérifier</span>' + I.arrow + '</a>';
    }
    return top() + '<main class="scroll">' + head + tabs('À venir') + body + '</main>' + bar();
  }

  function listNames() {
    var names = (data.lists || []).slice();
    data.items.forEach(function (i) { if (i.kind === 'task' && i.list && names.indexOf(i.list) < 0) names.push(i.list); });
    return names;
  }
  function vTasks() {
    var isNotes = ui.tasksTab === 'notes', t = T();
    var tasks = data.items.filter(function (i) { return i.kind === 'task'; });
    var dated = tasks.filter(function (x) { return !x.list && x.date; });
    var open = dated.filter(function (x) { return !x.done; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var todays = open.filter(function (x) { return x.date <= t; });
    var later = open.filter(function (x) { return x.date > t; });
    var doneD = dated.filter(function (x) { return x.done; }).sort(function (a, b) { return (b.doneAt || '') > (a.doneAt || '') ? 1 : -1; }).slice(0, 10);
    var notes = data.items.filter(function (i) { return i.kind === 'note'; }).sort(function (a, b) { return b.created > a.created ? 1 : -1; });
    function task(x) {
      var link = x.link && item(x.link) ? 'Lié à · ' + item(x.link).title : '';
      var when = x.date && x.date !== t ? (x.date < t && !x.done ? 'En retard · ' : '') + MD.fmt(x.date) : '';
      var sub = [when, link].filter(Boolean).join(' · ');
      return '<div class="trow"><button class="task' + (x.done ? ' done' : '') + '" role="checkbox" aria-checked="' + !!x.done + '" data-act="toggle" data-id="' + x.id + '">' +
        '<span class="box">' + (x.done ? I.check : '') + '</span><span><span class="tt">' + esc(x.title) + '</span>' + (sub ? '<span class="ts">' + esc(sub) + '</span>' : '') + '</span></button>' +
        '<button class="tedit" data-act="edittask" data-id="' + x.id + '" aria-label="Modifier « ' + esc(x.title) + ' »">' + I.pen + '</button></div>';
    }
    function addRow(form, list, ph, idx) {
      return '<form class="addrow" data-form="' + form + '"' + (list != null ? ' data-list="' + esc(list) + '"' : '') + '><input id="add_' + idx + '" name="q" autocomplete="off" placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '"><button type="submit" class="addbtn">' + I.plus + '<span>Ajouter</span></button></form>';
    }
    var head, body = '<div class="filters" style="margin:14px 0 0"><button data-act="ttab" data-v="tasks" class="' + (isNotes ? '' : 'on') + '">Listes de tâches</button><button data-act="ttab" data-v="notes" class="' + (isNotes ? 'on' : '') + '">Notes</button></div>';
    if (isNotes) {
      head = '<h1 class="big in">' + notes.length + ' note' + (notes.length > 1 ? 's' : '') + '<br><span class="dim">pour ne rien oublier.</span></h1>';
      body += addRow('addnote', null, 'Écrire une note…', 'note');
      body += notes.length ? notes.map(function (n) {
        return '<a class="line" href="#/item/' + n.id + '" style="flex-direction:column;align-items:flex-start;gap:4px"><span style="font-size:15px;line-height:1.45;white-space:pre-line">' + esc(n.title) + '</span><span class="m">' + MD.fmt(n.created) + (n.owner ? ' · ' + esc(n.owner) : '') + '</span></a>';
      }).join('') : '<div class="empty">Écrivez ici ce qui ne rentre nulle part ailleurs : un code, une adresse, une idée.</div>';
    } else {
      var tm = {}; open.forEach(function (x) { if (x.date >= t) tm[x.date] = (tm[x.date] || 0) + 1; });
      var ft = todays[0];
      head = (ft ? focus({ k: 'Tâche la plus urgente', n: ft.date < t ? MD.pad(Math.min(99, MD.days(ft.date, t))) : '!', u: ft.date < t ? 'J. DE RETARD' : 'AUJOURD\'HUI', t: ft.title,
        s: ft.link && item(ft.link) ? 'Lié à · ' + item(ft.link).title : (todays.length > 1 ? 'Puis ' + (todays.length - 1) + ' autre' + (todays.length > 2 ? 's' : '') + ' aujourd\'hui' : ''), cta: 'Fait', btn: 'data-act="toggle" data-id="' + ft.id + '"' }) : '');
      if (ui.day && ui.day !== t) { var dd = MD.parse(ui.day), that = open.filter(function (x) { return x.date === ui.day; }); body += lab(WDL[dd.getDay()] + ' ' + dd.getDate() + ' ' + MONTHS[dd.getMonth()]) + (that.map(task).join('') || '<div class="m" style="padding:12px 0">Aucune tâche ce jour-là.</div>'); }
      if (todays.length > 1) body += lab("Aujourd'hui") + todays.slice(1).map(task).join('');
      if (later.length) body += lab('Plus tard') + later.map(task).join('');
      var names = listNames();
      body += '<button class="btn newlist" data-act="newlist"><span>+ Nouvelle liste</span><span class="dim" style="font-weight:400;font-size:13px">ex. Marrakech, Bureau…</span></button>';
      if (!names.length) body += '<p class="hint">Créez une liste par sujet, puis ajoutez dedans ce qu\'il faut faire. Cochez au fur et à mesure.</p>';
      names.forEach(function (nm, i) {
        var items = tasks.filter(function (x) { return x.list === nm; });
        var op = items.filter(function (x) { return !x.done; }), dn = items.filter(function (x) { return x.done; });
        body += '<section class="grp tlist"><div class="gt"><span class="gn">' + op.length + '</span><span style="flex:1;min-width:0">' + esc(nm) + '</span><span class="m" style="font-weight:400">' + dn.length + ' / ' + items.length + ' faite' + (dn.length > 1 ? 's' : '') + '</span></div>' +
          '<div class="titems">' + op.map(task).join('') + dn.map(task).join('') + '</div>' +
          addRow('addtask', nm, 'Ajouter à « ' + nm + ' »', i) +
          '<div class="tacts">' + (dn.length ? '<button class="link" data-act="cleardone" data-v="' + esc(nm) + '">Retirer les faites</button>' : '') + '<button class="link" data-act="renlist" data-v="' + esc(nm) + '">Renommer</button><button class="link" data-act="dellist" data-v="' + esc(nm) + '" style="color:var(--signal-text)">Supprimer la liste</button></div></section>';
      });
      if (doneD.length) body += lab('Faites récemment') + doneD.map(task).join('');
    }
    return top() + '<main class="scroll">' + head + tabs('Tâches') + body + '</main>' + bar();
  }

  function vSubs() {
    var subs = data.items.filter(function (i) { return i.kind === 'sub' && !i.archived; });
    var total = subs.reduce(function (s, x) { return s + monthlyMAD(x); }, 0);
    var foreign = subs.filter(function (x) { return x.currency !== 'MAD'; }).reduce(function (s, x) { return s + monthlyMAD(x) * 12; }, 0);
    var r = data.settings.rates, lim = +data.settings.cardLimit || 0, t = T();
    var body = lab('À surveiller');
    if (lim) {
      var pct = Math.min(100, Math.round(foreign / lim * 100));
      body += '<div class="line" style="flex-direction:column;align-items:stretch;gap:6px"><div style="display:flex;justify-content:space-between;font-size:14px;gap:8px"><b style="font-weight:600">Plafond paiements à l\'étranger</b><span><b>' + round(foreign) + '</b> / ' + round(lim) + ' DH</span></div>' +
        '<span class="gauge' + (pct >= 80 ? ' hot' : '') + '" style="margin:0"><i style="width:' + Math.max(pct, 2) + '%"></i></span><span class="m">Abonnements en devises sur 12 mois · plafond saisi par vous</span></div>';
    }
    var alerts = 0, fx = null, fcard = '';
    subs.forEach(function (x) { if (x.trialEnd && x.trialEnd >= t && MD.days(t, x.trialEnd) <= 7 && (!fx || x.trialEnd < fx.trialEnd)) fx = x; });
    if (fx) { var fl = MD.days(t, fx.trialEnd); fcard = focus({ k: 'Essai gratuit', n: MD.pad(fl), u: fl > 1 ? 'JOURS' : 'JOUR', t: fx.title + ' devient payant', s: '≈ ' + round(monthlyMAD(fx)) + ' DH par mois à partir du ' + MD.fmt(fx.trialEnd).slice(0, 5), cta: 'Garder ou annuler', href: '#/item/' + fx.id }); }
    else {
      var nx = subs.map(function (x) { return { it: x, date: MD.eff(x, t) }; }).filter(function (o) { return o.date; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0];
      if (nx && MD.days(t, nx.date) <= 7) { var nl = MD.days(t, nx.date); fcard = focus({ k: 'Prochain prélèvement', n: MD.pad(nl), u: nl > 1 ? 'JOURS' : 'JOUR', t: nx.it.title, s: '≈ ' + round(monthlyMAD(nx.it)) + ' DH · le ' + MD.fmt(nx.date).slice(0, 5), cta: 'Voir', href: '#/item/' + nx.it.id }); }
    }
    subs.forEach(function (x) {
      if (x !== fx && x.trialEnd && x.trialEnd >= t && MD.days(t, x.trialEnd) <= 7) {
        alerts++; var l = MD.days(t, x.trialEnd);
        body += '<a class="line" href="#/item/' + x.id + '" style="justify-content:flex-start"><span style="width:8px;height:8px;background:var(--signal);flex-shrink:0"></span><span style="font-size:14px;line-height:1.45"><b>' + esc(x.title) + '</b> : l\'essai devient payant ' + (l === 0 ? "aujourd'hui" : 'dans <b class="hot-t">' + l + ' jour' + (l > 1 ? 's' : '') + '</b>') + ' (≈ ' + round(monthlyMAD(x)) + ' DH).</span></a>';
      }
      var ph = x.prices || [];
      if (ph.length > 1 && +ph[ph.length - 1].amount > +ph[ph.length - 2].amount) {
        alerts++;
        body += '<a class="line" href="#/item/' + x.id + '" style="justify-content:flex-start"><span style="width:8px;height:8px;border:1.5px solid var(--ink);flex-shrink:0"></span><span style="font-size:14px"><b>' + esc(x.title) + '</b> coûte plus cher qu\'avant (' + money(+ph[ph.length - 2].amount) + ' → ' + money(+x.amount) + ' ' + curSym(x.currency) + ').</span></a>';
      }
      if (x.unused) {
        alerts++;
        body += '<a class="line" href="#/item/' + x.id + '" style="justify-content:flex-start"><span style="width:8px;height:8px;border:1.5px solid var(--ink);flex-shrink:0"></span><span style="font-size:14px"><b>' + esc(x.title) + '</b> : marqué « à résilier ». Économie : ' + round(monthlyMAD(x) * 12) + ' DH par an.</span></a>';
      }
    });
    if (!alerts && !lim) body += '<div class="m" style="padding:12px 0">Rien à signaler.</div>';
    var list = subs.map(function (x) { return { it: x, date: MD.eff(x, t) }; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    body += lab('Prochains prélèvements') + (list.map(function (o) {
      var x = o.it, cyc = x.cycle === 'year' ? 'annuel · ' : '';
      var orig = x.currency === 'MAD' ? 'en dirhams' : money(+x.amount) + ' ' + curSym(x.currency) + (x.cycle === 'year' ? ' / an' : '');
      return '<a class="line" href="#/item/' + x.id + '">' + ico(x) + '<span style="flex:1;min-width:0"><span class="t" style="display:block">' + esc(x.title) + '</span><span class="m">' + cyc + MD.fmt(o.date) + ' · ' + esc(orig) + '</span>' + (x.cycle === 'year' ? '<span class="m" style="display:block">Ramené au mois</span>' : '') + '</span>' +
        '<span style="white-space:nowrap"><span class="r">' + round(monthlyMAD(x)) + '</span> <span class="m" style="font-weight:600;font-size:11px">DH</span></span></a>';
    }).join('') || '<div class="empty" style="padding:16px 0">Aucun abonnement. Ajoutez Claude, Netflix, la salle de sport…</div>');
    body += '<a class="more" href="#/ajout?k=sub"><span>+ Ajouter un abonnement</span></a>';
    var head = '<div style="margin:6px 22px 0;display:flex;align-items:flex-end;gap:12px"><span class="num" style="font-size:62px;white-space:nowrap">' + round(total) + ' DH</span>' +
      '<h1 style="margin:0;font-size:16px;line-height:1.25;font-weight:600;white-space:nowrap">par mois<br><span class="dim" style="font-weight:400">soit ' + round(total * 12) + ' DH par an</span></h1></div>' +
      '<div style="margin:10px 22px 0;display:flex;justify-content:space-between;align-items:center;font-size:12px" class="dim"><span>1 $ = ' + money(+r.USD) + ' DH · 1 € = ' + money(+r.EUR) + ' DH' + (r.at ? ' · saisis le ' + MD.fmt(r.at).slice(0, 5) : '') + '</span>' +
      '<button class="link" data-act="rates" style="color:var(--ink);padding:6px 0">Taux</button></div>';
    return top() + head + '<main class="scroll">' + fcard + tabs('Abonnements') + body + '</main>' + bar();
  }

  function vFolders() {
    var docs = data.items.filter(function (i) { return !i.archived && ['doc', 'rdv', 'card', 'note'].indexOf(i.kind) >= 0; });
    var t = T();
    var rows = data.owners.map(function (o) {
      var mine = docs.filter(function (d) { return d.owner === o; });
      var urgent = mine.filter(function (d) { var e = MD.eff(d, t); return e && MD.days(t, e) <= 7; }).length;
      var soon = mine.filter(function (d) { var e = MD.eff(d, t); return e && MD.days(t, e) > 7 && MD.days(t, e) <= 31; }).length;
      var s = urgent ? '<span class="hot-t">■ ' + urgent + ' urgent' + (urgent > 1 ? 's' : '') + '</span>' : soon ? '<span class="hot-t">■ ' + soon + ' bientôt</span>' : (mine.length ? 'Tout est valide' : 'Vide');
      return '<a class="line" href="#/dossier/' + encodeURIComponent(o) + '">' + ownerIco(o) + '<span style="flex:1;min-width:0"><span class="t" style="font-size:18px;display:block">' + esc(o) + '</span><span class="m">' + s + '</span></span><span class="r" style="font-size:34px">' + MD.pad(mine.length) + '</span></a>';
    }).join('');
    var cards = data.items.filter(function (i) { return i.kind === 'card' && !i.archived; });
    rows += '<a class="line" href="#/cartes"><span class="ic lg" aria-hidden="true">' + I.card + '</span><span style="flex:1;min-width:0"><span class="t" style="font-size:18px;display:block">Cartes bancaires</span><span class="m">' + (cards.length ? '4 derniers chiffres uniquement' : 'Aucune carte') + '</span></span><span class="r" style="font-size:34px">' + MD.pad(cards.length) + '</span></a>';
    var n = data.items.filter(function (i) { return i.kind === 'doc'; }).length;
    return top() + '<main class="scroll"><h1 class="big in">' + n + ' document' + (n > 1 ? 's' : '') + ',<br><span class="dim">rangés sur ce téléphone.</span></h1>' + tabs('Dossiers') + rows + '<button class="more" data-act="addowner"><span>+ Nouveau dossier</span></button></main>' + bar();
  }

  function vFolder(name) {
    var t = T();
    var mine = data.items.filter(function (i) { return i.owner === name && !i.archived && i.kind !== 'task'; });
    var withDate = mine.filter(function (i) { return MD.eff(i, t); }).map(function (it) { var d = MD.eff(it, t); return { it: it, date: d, left: MD.days(t, d) }; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var other = mine.filter(function (i) { return !MD.eff(i, t); });
    var archived = data.items.filter(function (i) { return i.owner === name && i.archived; });
    var body = withDate.map(rowHTML).join('') + other.map(function (i) { return '<a class="line" href="#/item/' + i.id + '">' + ico(i) + '<span style="flex:1;min-width:0"><span class="t" style="display:block">' + esc(i.title) + '</span><span class="m">' + esc(kindLabel(i)) + '</span></span>' + I.arrow + '</a>'; }).join('');
    if (!body) body = '<div class="empty">Ce dossier est vide.</div>';
    if (archived.length) body += lab('Anciennes versions') + archived.map(function (i) { return '<a class="line" href="#/item/' + i.id + '"><span><span class="t" style="display:block;color:var(--muted)">' + esc(i.title) + '</span><span class="m">Remplacé · expirait le ' + MD.fmt(i.date) + '</span></span></a>'; }).join('');
    return backTop('Dossier', '#/dossiers') + '<h1 class="big" style="margin-top:0">' + esc(name) + '</h1><main class="scroll">' + body +
      '<a class="more" href="#/ajout?owner=' + encodeURIComponent(name) + '"><span>+ Ajouter dans ce dossier</span>' + I.arrow + '</a>' +
      (data.owners.length > 1 ? '<button class="link" data-act="delowner" data-v="' + esc(name) + '" style="color:var(--muted)">Supprimer ce dossier</button>' : '') + '</main>' + bar();
  }

  function vCards() {
    var t = T();
    var cards = data.items.filter(function (i) { return i.kind === 'card' && !i.archived; })
      .map(function (c) { var d = MD.eff(c, t); return { it: c, date: d, left: d ? MD.days(t, d) : 9999 }; }).sort(function (a, b) { return a.left - b.left; });
    var soon = cards.filter(function (c) { return c.left <= 31; }).length;
    var h = cards.length + ' carte' + (cards.length > 1 ? 's' : '') + '.' + (soon ? '<br><span class="hot">' + soon + ' expire' + (soon > 1 ? 'nt' : '') + ' bientôt.</span>' : '<br><span class="dim">Toutes valides.</span>');
    var body = '';
    if (cards.length) {
      var f = cards[0], c = f.it, hot = f.left <= 31;
      body += '<a class="card slab' + (hot ? ' hot' : '') + '" href="#/item/' + c.id + '"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px"><b style="font-size:15px">' + esc(c.title) + '</b>' + (hot ? '<span class="tag hot-t">' + Math.max(f.left, 0) + ' jours</span>' : '') + '</div>' +
        '<span class="chip-ic" aria-hidden="true"></span><span class="num cn">•••• <span>' + esc(c.last4 || '----') + '</span></span>' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-end"><span class="cm">' + esc([c.owner, c.network].filter(Boolean).join(' · ')) + '</span><span style="display:flex;flex-direction:column;align-items:flex-end"><span class="cm" style="font-size:10px;letter-spacing:.14em">EXPIRE</span><span class="num ce" style="font-size:34px">' + MD.fmt(c.exp) + '</span></span></div></a>';
      if (c.phone) body += '<a class="line" href="tel:' + esc(c.phone) + '"><span class="t" style="font-size:15px">Carte perdue ? Appeler l\'opposition</span>' + I.phone + '</a>';
      body += cards.slice(1).map(function (o) { var x = o.it; return '<a class="line" href="#/item/' + x.id + '">' + ico(x) + '<span style="flex:1;min-width:0"><span class="t" style="display:block">' + esc(x.title) + ' · •••• ' + esc(x.last4 || '') + '</span><span class="m">' + esc([x.owner, x.network].filter(Boolean).join(' · ')) + '</span></span><span class="r' + (o.left <= 31 ? ' hot' : '') + '">' + MD.fmt(x.exp) + '</span></a>'; }).join('');
    } else body = '<div class="empty">Aucune carte enregistrée.</div>';
    body += '<p class="hint" style="margin-top:16px">Seuls les 4 derniers chiffres et la date sont enregistrés. Jamais le numéro complet, le code secret ni le cryptogramme.</p>';
    return backTop('Cartes bancaires', '#/dossiers') + '<h1 class="big" style="margin-top:0">' + h + '</h1><main class="scroll">' + body + '</main>' +
      '<a class="cta" href="#/ajout?k=card">' + I.plus + '<span>Ajouter une carte</span></a>';
  }

  function vAll() {
    var t = T(), f = ui.allFilter;
    var kinds = f === 'doc' ? ['doc', 'card'] : f === 'sub' ? ['sub'] : f === 'rdv' ? ['rdv'] : f === 'task' ? ['task'] : ['doc', 'card', 'sub', 'rdv', 'task'];
    var list = dated(kinds).filter(function (x) { return x.left <= 366; });
    var now = new Date(), counts = [];
    for (var m = 0; m < 12; m++) {
      var d = new Date(now.getFullYear(), now.getMonth() + m, 1), key = MD.iso(d).slice(0, 7);
      counts.push({ k: key, l: MONTHS[d.getMonth()][0].toUpperCase(), n: list.filter(function (x) { return x.date.slice(0, 7) === key; }).length });
    }
    var mx = Math.max.apply(null, counts.map(function (c) { return c.n; }).concat([1]));
    var bars = '<div class="months" aria-hidden="true">' + counts.map(function (c, i) { return '<div' + (i === 0 ? ' class="on"' : '') + '><i style="height:' + Math.max(3, Math.round(c.n / mx * 52)) + 'px"></i><b>' + c.l + '</b></div>'; }).join('') + '</div>';
    var fl = [['all', 'Tout'], ['doc', 'Documents'], ['sub', 'Abonnements'], ['rdv', 'Rendez-vous'], ['task', 'Tâches']];
    var filters = '<div class="filters">' + fl.map(function (x) { return '<button data-act="filter" data-v="' + x[0] + '" class="' + (f === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
    var body = '', cur = '';
    list.forEach(function (x) {
      var mk = x.date.slice(0, 7);
      if (mk !== cur) { cur = mk; var p = mk.split('-'); body += lab(MONTHS[+p[1] - 1] + ' ' + p[0]); }
      var u = urgency(x.it, x.left);
      var k = { doc: 'DOC', card: 'CARTE', sub: 'ABO', rdv: 'RDV', task: 'TÂCHE' }[x.it.kind];
      body += '<a class="line" href="#/item/' + x.it.id + '" style="display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:10px;min-height:48px;padding:9px 0"><span class="num ' + (u === 'hot' ? 'hot' : '') + '" style="font-size:28px">' + x.date.slice(8) + '</span><span class="t" style="font-size:15px">' + esc(x.it.title) + '</span><span class="kicker" style="font-size:10px">' + k + '</span></a>';
    });
    if (!body) body = '<div class="empty">Aucune date dans les 12 prochains mois.</div>';
    return backTop('12 prochains mois', '#/') + '<h1 class="big" style="margin-top:0">Toutes les dates</h1>' + bars + filters + '<main class="scroll" style="border-top:1px solid var(--line);margin-top:0">' + body + '</main>' + bar('tout');
  }

  function vScan() {
    var card = '<span style="width:70px;height:44px;border:2px solid var(--ink);display:block"></span>';
    var a4 = '<span style="width:48px;height:68px;border:2px solid var(--ink);display:flex;flex-direction:column;gap:5px;padding:9px 7px"><span style="height:2px;background:var(--ink)"></span><span style="height:2px;background:var(--ink)"></span><span style="height:2px;width:60%;background:var(--ink)"></span></span>';
    var pages = '<span style="position:relative;width:64px;height:68px;display:block"><span style="position:absolute;left:16px;top:0;width:44px;height:60px;border:2px solid var(--muted)"></span><span style="position:absolute;left:8px;top:4px;width:44px;height:60px;border:2px solid var(--muted);background:var(--bg)"></span><span style="position:absolute;left:0;top:8px;width:44px;height:60px;border:2px solid var(--ink);background:var(--bg)"></span></span>';
    var file = '<svg width="54" height="64" viewBox="0 0 24 28" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true"><path d="M3 1h12l6 6v20H3z"/><path d="M15 1v6h6"/><path d="M12 12v9M8 17l4 4 4-4"/></svg>';
    function tile(mode, shape, t, ex) { return '<button class="tile" data-act="shoot" data-v="' + mode + '"><div class="shape">' + shape + '</div><div><b>' + t + '</b><span>' + ex + '</span></div></button>'; }
    return backTop('Scanner', '#/', I.close) + '<h1 class="big" style="margin-top:0">Que voulez-vous<br>scanner ?</h1><main class="scroll">' +
      '<div class="tiles">' + tile('card', card, 'Petit format', 'Identité, permis, carte bancaire, carte grise') + tile('a4', a4, 'Document A4', 'Contrat, facture, acte, attestation') +
      tile('multi', pages, 'Plusieurs pages', 'Dossier, relevés, bail : un seul document') + tile('import', file, 'Importer', 'Un PDF ou une photo déjà sur le téléphone') + '</div>' +
      '<p class="hint">L\'appareil photo s\'ouvre. Cadrez bien le document, à plat et bien éclairé.</p></main>';
  }

  /* ---------- formulaire ---------- */
  function newDraft(q) {
    return { id: null, kind: q.k || 'doc', title: '', cat: 'Passeport', owner: q.owner || data.owners[0], date: '', issued: '', time: '', repeat: 'none',
      place: '', cost: '', contact: '', phone: '', note: '', amount: '', currency: 'USD', cycle: 'month', trialEnd: '', unused: false,
      last4: '', exp: '', network: '', photos: [], rem: null };
  }
  function seg(name, opts, val) {
    return '<div class="seg" style="grid-template-columns:repeat(' + opts.length + ',minmax(0,1fr))">' + opts.map(function (o) { return '<button type="button" data-act="set" data-f="' + name + '" data-v="' + esc(o[0]) + '" class="' + (String(val) === String(o[0]) ? 'on' : '') + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>';
  }
  function field(name, label, type, extra) {
    return '<div class="f"><label for="f_' + name + '">' + label + '</label><input class="inp sm" id="f_' + name + '" data-f="' + name + '" type="' + (type || 'text') + '" value="' + esc(draft[name]) + '"' + (extra || '') + '></div>';
  }
  function remLabel(x) { return x === 0 ? 'le jour même' : x === 1 ? '1 jour avant' : x === 7 ? '1 semaine avant' : x === 14 ? '2 semaines avant' : x >= 30 ? Math.round(x / 30) + ' mois avant' : x + ' jours avant'; }
  function summary(d) {
    var k = d.kind, when = '';
    if (k === 'card') when = d.exp ? 'expire fin ' + MD.fmt(d.exp) : '';
    else if (d.date) {
      var f = MD.fmt(d.date);
      if (k === 'rdv') when = d.repeat === 'month' ? (d.eom ? 'chaque fin de mois' : 'le ' + (+d.date.slice(8)) + ' de chaque mois') : d.repeat === 'week' ? 'chaque semaine dès le ' + f.slice(0, 5) : d.repeat === 'year' ? 'chaque année le ' + f.slice(0, 5) : 'le ' + f;
      else if (k === 'sub') when = 'prélèvement le ' + f.slice(0, 5) + (d.cycle === 'year' ? ', chaque année' : ', chaque mois');
      else when = 'expire le ' + f;
    }
    var parts = [d.owner, when].filter(Boolean);
    if (when) parts.push('rappel ' + MD.rem(d).map(remLabel).join(', '));
    return parts.join(' · ');
  }
  function vForm() {
    var d = draft, k = d.kind, n = 0;
    function grp(title, inner, extra) { n++; return '<section class="grp' + (extra || '') + '"><div class="gt"><span class="gn">' + n + '</span><span>' + title + '</span></div>' + inner + '</section>'; }
    var ph = { doc: 'Ex. Passeport de Yassine', rdv: 'Ex. Taxe, réunion, dentiste', sub: 'Ex. Claude Pro', card: 'Ex. Compte courant' }[k];
    // 1. Quoi
    var g1 = '<div class="chips">' + [['doc', 'Document'], ['rdv', 'Rendez-vous'], ['sub', 'Abonnement'], ['card', 'Carte']].map(function (o) { return '<button type="button" class="chip' + (o[0] === k ? ' on' : '') + '" data-act="set" data-f="kind" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
    g1 += '<p class="hint" style="margin:8px 0 0">' + { doc: 'Un papier qui expire : passeport, assurance, contrat…', rdv: 'Une date à ne pas manquer, une fois ou chaque mois.', sub: 'Un service payé chaque mois ou chaque année.', card: 'Une carte bancaire et sa date d\'expiration.' }[k] + '</p>';
    if (k === 'doc') g1 += '<div class="f"><label for="f_cat">Catégorie</label><select class="inp sm" id="f_cat" data-f="cat">' + MD.PRESETS.map(function (p) { return '<option' + (p.k === d.cat ? ' selected' : '') + '>' + esc(p.k) + '</option>'; }).join('') + '</select></div>';
    g1 += '<div class="f"><label for="f_title">' + (k === 'sub' ? 'Service' : k === 'card' ? 'Nom de la carte' : 'Nom') + '</label><input class="inp" id="f_title" data-f="title" value="' + esc(d.title) + '" placeholder="' + ph + '" autocomplete="off"></div>';
    var sg = k === 'rdv' ? ['Impôt', 'Loyer', 'Réunion', 'Médecin', 'Dentiste', 'Vidange'] : k === 'sub' ? ['Claude Pro', 'ChatGPT', 'Netflix', 'Spotify', 'iCloud', 'Google One', 'Canva', 'Salle de sport'] : [];
    if (sg.length && !d.title.trim()) g1 += '<div class="sugg">' + sg.map(function (x) { return '<button type="button" data-act="sugg" data-v="' + x + '">' + x + '</button>'; }).join('') + '</div>';
    if (k === 'card') g1 += '<div class="two">' + field('last4', '4 derniers chiffres', 'text', ' inputmode="numeric" maxlength="4" pattern="[0-9]*"') + field('network', 'Réseau', 'text', ' placeholder="Visa…"') + '</div>';
    var h = grp('Quoi ?', g1);
    // 2. Pour qui
    h += grp('Pour qui ?', '<div class="chips">' + data.owners.map(function (o) { return '<button type="button" class="chip' + (o === d.owner ? ' on' : '') + '" data-act="set" data-f="owner" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div>');
    // 3. Quand
    var g3 = '';
    if (k === 'doc') g3 = '<div class="two">' + field('date', 'Expire le', 'date') + field('issued', 'Délivré le (facultatif)', 'date') + '</div>';
    if (k === 'rdv') {
      g3 = '<div class="f" style="margin-top:4px"><span class="l">Se répète ?</span>' + seg('repeat', [['none', 'Une fois'], ['week', 'Semaine'], ['month', 'Mois'], ['year', 'Année']], d.repeat) + '</div>';
      if (d.repeat === 'month') g3 += '<div class="f"><span class="l">Quel jour du mois ?</span>' + seg('eom', [['false', 'Un jour précis'], ['true', 'Fin du mois']], !!d.eom) + '</div>';
      if (!(d.repeat === 'month' && d.eom)) g3 += '<div class="two">' + field('date', d.repeat === 'month' ? 'Prochaine fois' : 'Date', 'date') + field('time', 'Heure (facultatif)', 'time') + '</div>';
      else g3 += '<p class="hint">Le dernier jour de chaque mois (28, 30 ou 31). Prochaine fois : <b>' + MD.fmt(d.date) + '</b>.</p>';
    }
    if (k === 'sub') {
      g3 = '<div class="two">' + field('amount', 'Montant', 'number', ' inputmode="decimal" step="0.01"') + '<div class="f"><span class="l">Devise</span>' + seg('currency', [['USD', '$'], ['EUR', '€'], ['MAD', 'DH']], d.currency) + '</div></div>';
      if (d.amount && d.currency !== 'MAD') g3 += '<p class="hint">≈ ' + round(monthlyMAD(d)) + ' DH par mois au taux enregistré.</p>';
      g3 += '<div class="f"><span class="l">Cycle</span>' + seg('cycle', [['month', 'Chaque mois'], ['year', 'Chaque année']], d.cycle) + '</div>';
      g3 += '<div class="two">' + field('date', 'Prochain prélèvement', 'date') + field('trialEnd', 'Fin d\'essai (facultatif)', 'date') + '</div>';
    }
    if (k === 'card') g3 = field('exp', 'Expire (mois)', 'month');
    h += grp(k === 'sub' ? 'Combien et quand ?' : 'Quand ?', g3);
    // 4. Rappels
    var REMS = [[0, 'Le jour même'], [1, '1 jour avant'], [3, '3 jours avant'], [7, '1 semaine avant'], [14, '2 semaines avant'], [30, '1 mois avant'], [60, '2 mois avant'], [180, '6 mois avant']];
    var cur = MD.rem(d);
    h += grp('Me rappeler', '<div class="chips">' + REMS.map(function (o) { var on = cur.indexOf(o[0]) >= 0; return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-act="remtog" data-v="' + o[0] + '" aria-pressed="' + on + '">' + (on ? '✓ ' : '') + o[1] + '</button>'; }).join('') + '</div>' +
      '<p class="hint">' + (d.rem && d.rem.length ? 'Choisi par vous.' : 'Proposé selon le type. Touchez pour changer.') + '</p>');
    // 5. En plus
    var hasMore = d.note || (d.photos && d.photos.length) || d.place || d.cost || d.phone || d.unused || ui.formMore;
    if (!hasMore) h += '<button type="button" class="more addmore" data-act="formmore"><span>+ Note, photo' + (k === 'doc' ? ', emplacement du papier' : k === 'card' ? ', numéro d\'opposition' : '') + '</span></button>';
    else {
      var g5 = '';
      if (k === 'doc') g5 += field('place', 'Original papier', 'text', ' placeholder="Ex. 2e tiroir du bureau"') + '<div class="two">' + field('cost', 'Coût (DH)', 'number', ' inputmode="decimal"') + field('phone', 'Téléphone utile', 'tel') + '</div>';
      if (k === 'card') g5 += field('phone', 'Tél. opposition', 'tel');
      if (k === 'sub') g5 += '<div class="line" style="border-bottom:0"><span><span class="t" style="display:block;font-size:15px">À résilier</span><span class="m">Je ne l\'utilise presque plus</span></span><button type="button" class="toggle' + (d.unused ? ' on' : '') + '" role="switch" aria-checked="' + !!d.unused + '" aria-label="À résilier" data-act="set" data-f="unused" data-v="' + (!d.unused) + '"><i></i></button></div>';
      g5 += '<div class="f"><label for="f_note">Note</label><textarea class="inp" id="f_note" data-f="note" rows="2">' + esc(d.note) + '</textarea></div>';
      g5 += '<div class="f"><span class="l">Photos et fichiers</span><div class="photos">' + d.photos.map(function (p) { return '<span class="ph">' + thumb(p) + '<button type="button" class="x" data-act="rmphoto" data-v="' + p + '" aria-label="Retirer">×</button></span>'; }).join('') +
        '<button type="button" class="chip" data-act="shoot" data-v="formadd" style="height:84px;min-width:84px">+ Photo</button></div></div>';
      h += grp('En plus <span class="dim" style="font-weight:400">(facultatif)</span>', g5);
    }
    var ok = d.title.trim() && (k === 'card' ? d.exp : d.date);
    var miss = !d.title.trim() ? 'Écrivez un nom (étape 1)' : 'Choisissez la date (étape 3)';
    return backTop(d.id ? 'Modifier' : 'Nouvelle entrée', d.id ? '#/item/' + d.id : '#/', I.close) + '<main class="scroll"><form data-form="main" onsubmit="return false">' + h + '</form><div style="height:20px"></div></main>' +
      '<button class="cta cta2' + (ok ? ' ready' : '') + '" data-act="savedraft"' + (ok ? '' : ' disabled') + '>' + (ok ? '<span class="sum">' + esc(d.title.trim()) + ' · ' + esc(summary(d)) + '</span>' : '') + '<span class="lbl">' + (ok ? I.ok + '<span>Enregistrer</span>' : '<span>' + miss + '</span>') + '</span></button>';
  }

  function thumb(id) {
    var f = urls[id];
    if (f && f.type === 'application/pdf') return '<span class="pdf" data-act="view" data-v="' + id + '">PDF</span>';
    if (f) return '<img src="' + f.url + '" alt="Photo du document" data-act="view" data-v="' + id + '">';
    loadUrl(id);
    return '<span class="pdf">…</span>';
  }
  function loadUrl(id) {
    if (urls[id]) return;
    urls[id] = null;
    MD.get('files', id).then(function (f) { if (!f) return; urls[id] = { url: URL.createObjectURL(f.blob), type: f.type }; render(); });
  }

  /* ---------- détail ---------- */
  function vItem(id) {
    var it = item(id); if (!it) return vHome();
    var t = T(), d = MD.eff(it, t), left = d ? MD.days(t, d) : null;
    var h = '';
    if (it.kind === 'note') {
      h = '<p style="font-size:18px;line-height:1.5;white-space:pre-line;margin:10px 0 0">' + esc(it.title) + '</p><p class="hint">' + MD.fmt(it.created) + '</p>';
    } else {
      h += '<div class="ihead">' + ico(it).replace('class="ic', 'class="ic xl') + '<div style="min-width:0"><div class="m">' + esc(kindLabel(it)) + '</div><h1>' + esc(it.title) + '</h1></div></div>';
      if (d && !it.archived) {
        var c = countdown(left), u = urgency(it, left);
        h += '<div class="count' + (u === 'hot' ? ' hot' : '') + '"><span class="num" style="font-size:' + (c.n.length > 2 ? 96 : 124) + 'px">' + c.n + '</span>' +
          '<span style="font-size:15px;line-height:1.3;padding-bottom:2px">' + c.u.toLowerCase() + '<br>' + (left < 0 ? 'depuis le' : it.kind === 'sub' ? 'avant le prélèvement du' : 'avant le') + '<br><b>' + MD.fmt(d) + '</b></span></div>';
        if (it.issued) h += '<div style="margin-top:16px"><span class="gauge" style="margin:0"><i style="width:' + Math.max(2, Math.min(100, Math.round(MD.days(it.issued, t) / Math.max(1, MD.days(it.issued, d)) * 100))) + '%"></i></span><div style="display:flex;justify-content:space-between;font-size:12px;margin-top:6px" class="dim"><span>' + MD.fmt(it.issued) + '</span><span>' + MD.fmt(d) + '</span></div></div>';
      } else if (it.archived) h += '<p class="hint">Ancienne version, remplacée. Expirait le ' + MD.fmt(it.date) + '.</p>';
      var rows = [['Type', kindLabel(it)], ['Pour', it.owner]];
      if (it.kind === 'task' && it.list) rows.push(['Liste', it.list]);
      if (it.kind === 'sub') { rows.push(['Montant', money(+it.amount) + ' ' + curSym(it.currency) + (it.cycle === 'year' ? ' par an' : ' par mois')]); if (it.currency !== 'MAD') rows.push(['En dirhams', '≈ ' + round(monthlyMAD(it)) + ' DH / mois']); if (it.trialEnd) rows.push(['Fin d\'essai', MD.fmt(it.trialEnd)]); }
      if (it.kind === 'rdv' && it.repeat !== 'none') rows.push(['Répétition', it.repeat === 'month' && it.eom ? 'Chaque fin de mois' : { week: 'Chaque semaine', month: 'Chaque mois', year: 'Chaque année' }[it.repeat]]);
      if (it.kind === 'card') rows.push(['Carte', '•••• ' + (it.last4 || '') + (it.network ? ' · ' + it.network : '')]);
      if (it.place) rows.push(['Original papier', it.place]);
      if (it.cost) rows.push(['Coût', money(+it.cost) + ' DH']);
      if (it.kind !== 'task') rows.push(['Rappels', MD.rem(it).map(remLabel).join(', ')]);
      h += '<dl style="margin:22px 0 0;border-top:1px solid var(--line)">' + rows.filter(function (r) { return r[1]; }).map(function (r) { return '<div class="line" style="min-height:48px;font-size:14px"><dt class="dim">' + esc(r[0]) + '</dt><dd style="margin:0;font-weight:600;text-align:right">' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>';
      if (it.phone) h += '<a class="line" href="tel:' + esc(it.phone) + '"><span class="t" style="font-size:15px">' + (it.kind === 'card' ? 'Appeler l\'opposition' : 'Appeler') + ' · ' + esc(it.phone) + '</span>' + I.phone + '</a>';
      if (it.note) h += '<p style="font-size:15px;line-height:1.5;white-space:pre-line;margin:16px 0 0">' + esc(it.note) + '</p>';
      if (it.photos && it.photos.length) h += '<div class="photos">' + it.photos.map(thumb).join('') + '</div>';
      var linked = data.items.filter(function (x) { return x.kind === 'task' && x.link === it.id; });
      if (linked.length) h += lab('Tâches liées') + linked.map(function (x) { return '<button class="task' + (x.done ? ' done' : '') + '" data-act="toggle" data-id="' + x.id + '"><span class="box">' + (x.done ? I.check : '') + '</span><span class="tt">' + esc(x.title) + '</span></button>'; }).join('');
      if (it.history && it.history.length) h += lab('Historique') + it.history.map(function (x) { return '<div class="line" style="min-height:44px"><span class="m">' + esc(x.label) + '</span><span class="m">' + MD.fmt(x.at) + '</span></div>'; }).join('');
    }
    var act = '<div style="display:flex;flex-wrap:wrap;gap:4px 20px;margin-top:14px">' +
      (it.kind !== 'note' && it.kind !== 'task' ? '<button class="link" data-act="linktask" data-v="' + it.id + '">+ Tâche liée</button>' : '') +
      '<button class="link" data-act="edit" data-v="' + it.id + '">Modifier</button>' +
      '<button class="link" data-act="delete" data-v="' + it.id + '" style="color:var(--signal-text)">Supprimer</button></div>';
    var cta = '';
    if (!it.archived) {
      if (it.kind === 'doc' || it.kind === 'card') cta = '<button class="cta" data-act="renew" data-v="' + it.id + '">' + I.scan + '<span>Renouvelé · scanner le nouveau</span></button>';
      if (it.kind === 'sub') cta = '<button class="cta" data-act="paid" data-v="' + it.id + '">' + I.ok + '<span>Prélèvement fait · mois suivant</span></button>';
      if (it.kind === 'task') cta = '<button class="cta" data-act="toggle" data-id="' + it.id + '">' + I.ok + '<span>' + (it.done ? 'Marquer à faire' : 'Marquer comme faite') + '</span></button>';
    }
    var back = it.kind === 'task' || it.kind === 'note' ? '#/taches' : it.kind === 'sub' ? '#/abos' : it.kind === 'card' ? '#/cartes' : '#/';
    return backTop(it.kind === 'doc' ? (it.owner || 'Document') : kindLabel(it), back) + '<main class="scroll">' + h + act + '</main>' + cta;
  }

  function vTravel() {
    var dep = ui.dep || MD.addDays(T(), 30), ret = ui.ret || MD.addDays(dep, 14);
    var docs = data.items.filter(function (i) { return !i.archived && (i.kind === 'card' || (i.kind === 'doc' && /Passeport|identité|Permis|Visa|Assurance/i.test(i.cat + ' ' + i.title))); });
    var lines = docs.map(function (i) {
      var e = MD.eff(i), bad = !e ? false : e < ret, warn = false;
      if (i.cat === 'Passeport' && e && MD.days(ret, e) < 183) warn = true;
      var why = !e ? 'Sans date' : bad ? 'Expire le ' + MD.fmt(e) + ', avant le retour' : warn ? 'Moins de 6 mois de validité au retour' : 'Valide jusqu\'au ' + MD.fmt(e);
      return { i: i, bad: bad, warn: warn && !bad, why: why };
    }).sort(function (a, b) { return (b.bad - a.bad) || (b.warn - a.warn); });
    var nb = lines.filter(function (l) { return l.bad; }).length, nw = lines.filter(function (l) { return l.warn; }).length;
    var h = '<div style="display:flex;align-items:flex-end;gap:12px"><span class="num" style="font-size:100px;line-height:.8">' + MD.pad(Math.max(0, MD.days(T(), dep))) + '</span><h1 style="margin:0;font-size:20px;line-height:1.2;font-weight:600">jours<br>avant le départ</h1></div>' +
      '<div class="two" style="margin-top:8px">' + '<div class="f"><label for="dep">Aller</label><input class="inp sm" id="dep" type="date" data-ui="dep" value="' + dep + '"></div><div class="f"><label for="ret">Retour</label><input class="inp sm" id="ret" type="date" data-ui="ret" value="' + ret + '"></div></div>';
    h += '<p style="margin:22px 0 4px;font-size:22px;line-height:1.2;font-weight:600">' + (nb ? '<span class="hot">' + nb + ' point' + (nb > 1 ? 's' : '') + ' bloque' + (nb > 1 ? 'nt' : '') + '.</span> ' : nw ? '<span class="hot">' + nw + ' point' + (nw > 1 ? 's' : '') + ' à vérifier.</span> ' : 'Tout est prêt. ') + (docs.length ? '' : '<span class="dim">Ajoutez passeport, carte bancaire et assurance pour vérifier.</span>') + '</p>';
    h += lines.map(function (l) {
      return '<a class="line" href="#/item/' + l.i.id + '"><span><span class="t" style="display:block">' + esc(l.i.title) + (l.i.owner ? ' <span class="m">· ' + esc(l.i.owner) + '</span>' : '') + '</span><span class="m">' + esc(l.why) + '</span></span>' +
        (l.bad ? '<span class="tag hot-t">Bloquant</span>' : l.warn ? '<span class="tag">À vérifier</span>' : '<span class="kicker" style="font-size:10px">OK</span>') + '</a>';
    }).join('');
    return backTop('Avant le voyage', '#/') + '<main class="scroll">' + h + '</main>' +
      (nb ? '<button class="cta" data-act="traveltasks">' + I.ok + '<span>Créer ' + nb + ' tâche' + (nb > 1 ? 's' : '') + ' à faire</span></button>' : '');
  }

  function vSearch() {
    var q = ui.search.trim().toLowerCase();
    var res = q ? data.items.filter(function (i) { return [i.title, i.note, i.owner, i.cat, i.place, i.last4].join(' ').toLowerCase().indexOf(q) >= 0; }) : [];
    return backTop('Recherche', '#/') + '<main class="scroll"><div class="f" style="margin-top:4px"><input class="inp" id="q" data-ui="search" value="' + esc(ui.search) + '" placeholder="Nom, note, dossier…" aria-label="Rechercher" autocomplete="off"></div>' +
      res.map(function (i) { var e = MD.eff(i); return '<a class="line" href="#/item/' + i.id + '"><span><span class="t" style="display:block">' + esc(i.title.split('\n')[0]) + '</span><span class="m">' + esc(kindLabel(i)) + (i.owner ? ' · ' + esc(i.owner) : '') + (e ? ' · ' + MD.fmt(e) : '') + '</span></span>' + I.arrow + '</a>'; }).join('') +
      (q && !res.length ? '<div class="empty">Aucun résultat.</div>' : '') + '</main>';
  }

  function vSecurity() {
    var s = data.settings, lb = s.lastBackup, age = lb ? MD.days(lb.slice(0, 10), T()) : null;
    var h = (lb ? 'Dernière sauvegarde<br>il y a <span class="' + (age > 30 ? 'hot' : '') + '">' + age + ' jour' + (age > 1 ? 's' : '') + '.</span>' : 'Aucune sauvegarde<br><span class="hot">pour l\'instant.</span>');
    var b = '<p class="hint" style="margin-top:14px">Tout vit sur ce téléphone. S\'il est perdu, la sauvegarde est la seule copie. Envoyez-la vers votre Drive ou votre ordinateur.</p>' +
      '<div style="display:flex;flex-direction:column;gap:10px;margin-top:14px"><button class="btn fill" data-act="export"><span>Sauvegarder maintenant</span>' + I.down + '</button>' +
      '<label class="btn" style="cursor:pointer"><span>Restaurer une sauvegarde</span>' + I.arrow + '<input type="file" accept="application/json,.json" data-act="import" hidden></label></div>';
    b += lab('Affichage') + '<div class="f" style="margin-top:8px">' + seg('theme', [['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']], s.theme) + '</div>';
    var perm = 'Notification' in window ? Notification.permission : 'unsupported';
    b += lab('Rappels') + '<div class="line"><span><span class="t" style="display:block;font-size:15px">Notifications</span><span class="m">' + (perm === 'granted' ? 'Activées' : perm === 'denied' ? 'Refusées dans les réglages du téléphone' : perm === 'unsupported' ? 'Non disponibles ici' : 'Pas encore activées') + '</span></span>' +
      (perm === 'granted' ? '<button class="link" data-act="testnotif">Tester</button>' : perm === 'default' ? '<button class="link" data-act="notif">Activer</button>' : '') + '</div>';
    b += lab('Argent') + '<button class="line" data-act="rates"><span><span class="t" style="display:block;font-size:15px">Taux de change</span><span class="m">1 $ = ' + money(+s.rates.USD) + ' DH · 1 € = ' + money(+s.rates.EUR) + ' DH</span></span>' + I.arrow + '</button>' +
      '<button class="line" data-act="limit"><span><span class="t" style="display:block;font-size:15px">Plafond annuel à l\'étranger</span><span class="m">' + round(+s.cardLimit || 0) + ' DH</span></span>' + I.arrow + '</button>';
    b += lab('Urgence') + '<button class="line" data-act="sosedit"><span><span class="t" style="display:block;font-size:15px">Infos d\'urgence</span><span class="m">Groupe sanguin, contact, remarques</span></span>' + I.arrow + '</button>';
    b += lab('Données') + '<p class="hint">' + data.items.length + ' éléments enregistrés dans ce téléphone' + (ui.persisted ? ', protégés contre l\'effacement automatique.' : '.') + '</p>' +
      '<button class="link" data-act="wipe" style="color:var(--signal-text)">Tout effacer</button>';
    return backTop('Sécurité', '#/') + '<h1 class="big" style="margin-top:0">' + h + '</h1><main class="scroll">' + b + '</main>';
  }

  /* ---------- rendu et routage ---------- */
  function route() {
    var h = location.hash.slice(1) || '/', q = {}, p = h.split('?');
    if (p[1]) p[1].split('&').forEach(function (kv) { var a = kv.split('='); q[a[0]] = decodeURIComponent(a[1] || ''); });
    return { path: p[0], q: q };
  }
  function render() {
    if (!data) return;
    var r = route(), p = r.path, html;
    var focusId = document.activeElement && document.activeElement.id, selStart = null;
    try { selStart = document.activeElement.selectionStart; } catch (e) {}
    if (p === '/') html = vHome();
    else if (p === '/taches') html = vTasks();
    else if (p === '/abos') html = vSubs();
    else if (p === '/dossiers') html = vFolders();
    else if (p.indexOf('/dossier/') === 0) html = vFolder(decodeURIComponent(p.slice(9)));
    else if (p === '/cartes') html = vCards();
    else if (p === '/tout') html = vAll();
    else if (p === '/scan') html = vScan();
    else if (p === '/ajout') { if (!draft) { draft = newDraft(r.q); } html = vForm(); }
    else if (p.indexOf('/item/') === 0) html = vItem(p.slice(6));
    else if (p === '/voyage') html = vTravel();
    else if (p === '/recherche') html = vSearch();
    else if (p === '/securite') html = vSecurity();
    else html = vHome();
    $app.innerHTML = html;
    if (focusId) { var el = document.getElementById(focusId); if (el) { el.focus(); try { if (selStart != null) el.setSelectionRange(selStart, selStart); } catch (e) {} } }
  }
  window.addEventListener('hashchange', function () {
    if (route().path !== '/ajout') { draft = null; ui.formMore = false; }
    render(); var s = $app.querySelector('.scroll'); if (s) s.scrollTop = 0;
  });

  /* ---------- photos ---------- */
  var picker = document.createElement('input'); picker.type = 'file'; picker.hidden = true; document.body.appendChild(picker);
  var shootMode = null;
  function shoot(mode) {
    shootMode = mode;
    picker.accept = mode === 'import' ? 'image/*,application/pdf' : 'image/*';
    picker.multiple = mode === 'import';
    if (mode === 'import') picker.removeAttribute('capture'); else picker.setAttribute('capture', 'environment');
    picker.value = ''; picker.click();
  }
  function compress(file, max) {
    if (file.type === 'application/pdf' || !/^image\//.test(file.type)) return Promise.resolve(file);
    return createImageBitmap(file).then(function (bmp) {
      var s = Math.min(1, max / Math.max(bmp.width, bmp.height));
      var c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return new Promise(function (res) { c.toBlob(function (b) { res(b || file); }, 'image/jpeg', 0.82); });
    }).catch(function () { return file; });
  }
  function storeFile(file, max) {
    return compress(file, max).then(function (blob) {
      var id = 'f' + uid();
      return MD.put('files', id, { blob: blob, type: blob.type || file.type }).then(function () { urls[id] = { url: URL.createObjectURL(blob), type: blob.type || file.type }; return id; });
    });
  }
  picker.addEventListener('change', function () {
    var files = Array.prototype.slice.call(picker.files || []); if (!files.length) return;
    var mode = shootMode, max = mode === 'card' ? 1400 : 2200;
    Promise.all(files.map(function (f) { return storeFile(f, max); })).then(function (ids) {
      if (mode === 'formadd') { draft.photos = draft.photos.concat(ids); render(); return; }
      if (!draft || route().path !== '/ajout') {
        draft = newDraft({ k: 'doc' });
        draft.cat = mode === 'card' ? "Carte d'identité" : mode === 'a4' || mode === 'multi' ? 'Contrat' : 'Autre';
        if (ui.renewOf) { var o = item(ui.renewOf); if (o) { ['kind', 'title', 'cat', 'owner', 'place', 'phone', 'cost', 'network'].forEach(function (k) { if (o[k] != null) draft[k] = o[k]; }); draft.renewOf = o.id; } }
      }
      draft.photos = draft.photos.concat(ids);
      if (mode === 'multi') {
        sheet('<h2>Page ' + draft.photos.length + ' enregistrée</h2><p class="hint">Ajoutez la page suivante ou terminez.</p><button class="btn fill" data-act="nextpage"><span>Page suivante</span>' + I.arrow + '</button><button class="btn" data-act="closesheet"><span>Terminer</span>' + I.ok + '</button>', function () { location.hash = '#/ajout'; render(); });
      } else { location.hash = '#/ajout'; render(); }
    });
  });

  /* ---------- feuilles (modales) ---------- */
  var onSheetClose = null;
  function sheet(html, onClose) {
    closeSheet(true);
    var bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '</div>';
    bg.addEventListener('click', function (e) { if (e.target === bg) closeSheet(); });
    bg.addEventListener('click', handleClick);
    document.body.appendChild(bg); onSheetClose = onClose || null;
    var f = bg.querySelector('input'); if (f) setTimeout(function () { f.focus(); }, 50);
  }
  function closeSheet(silent) {
    var bg = document.querySelector('.sheet-bg'); if (bg) bg.remove();
    var cb = onSheetClose; onSheetClose = null; if (!silent && cb) cb();
  }
  function formSheet(title, fields, onSave, hint) {
    sheet('<h2>' + title + '</h2>' + (hint ? '<p class="hint">' + hint + '</p>' : '') + fields.map(function (f) {
      return '<div class="f" style="margin-top:8px"><label for="s_' + f[0] + '">' + f[1] + '</label><input class="inp sm" id="s_' + f[0] + '" type="' + (f[3] || 'text') + '" value="' + esc(f[2]) + '"' + (f[3] === 'number' ? ' inputmode="decimal" step="0.01"' : '') + '></div>';
    }).join('') + '<button class="btn fill" data-act="sheetsave" style="margin-top:10px"><span>Enregistrer</span>' + I.ok + '</button>');
    ui.sheetSave = function () {
      var v = {}; fields.forEach(function (f) { v[f[0]] = document.getElementById('s_' + f[0]).value; });
      onSave(v); closeSheet(true); save(); render();
    };
  }

  /* ---------- actions ---------- */
  function handleClick(e) {
    var el = e.target.closest('[data-act]'); if (!el) return;
    var a = el.getAttribute('data-act'), v = el.getAttribute('data-v'), id = el.getAttribute('data-id');
    if (el.tagName === 'INPUT') return;
    if (['set', 'sugg', 'rmphoto', 'shoot', 'savedraft', 'toggle', 'ttab', 'filter'].indexOf(a) >= 0) e.preventDefault();
    switch (a) {
      case 'set':
        if (el.closest('.sheet') || route().path === '/securite') { data.settings[el.getAttribute('data-f')] = v; applyTheme(); save(); render(); return; }
        var f = el.getAttribute('data-f'); draft[f] = v === 'true' ? true : v === 'false' ? false : v;
        if (f === 'eom' && draft.eom) { var bd = draft.date || T(); draft.date = MD.endOfMonth(bd.slice(0, 7)); }
        if (f === 'kind') { draft.rem = null; if (v === 'sub' && !draft.currency) draft.currency = 'USD'; }
        render(); break;
      case 'sugg': draft.title = v; render(); break;
      case 'formmore': ui.formMore = true; render(); break;
      case 'edittask':
        var et = item(id); if (!et) return;
        var lists = listNames();
        sheet('<h2>Modifier la tâche</h2><div class="f" style="margin-top:8px"><label for="s_t">Tâche</label><input class="inp sm" id="s_t" value="' + esc(et.title) + '"></div>' +
          (lists.length ? '<div class="f" style="margin-top:8px"><label for="s_l">Liste</label><select class="inp sm" id="s_l">' + (et.list ? '' : '<option value="">Aucune (tâche du jour)</option>') + lists.map(function (l) { return '<option' + (l === et.list ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></div>' : '') +
          (et.list ? '' : '<div class="f" style="margin-top:8px"><label for="s_d">Pour le</label><input class="inp sm" id="s_d" type="date" value="' + esc(et.date || '') + '"></div>') +
          '<button class="btn fill" data-act="sheetsave" style="margin-top:10px"><span>Enregistrer</span>' + I.ok + '</button>' +
          '<button class="btn danger" data-act="deltask" data-id="' + et.id + '"><span>Supprimer la tâche</span>' + I.close + '</button>');
        ui.sheetSave = function () {
          var nt = document.getElementById('s_t').value.trim(); if (nt) et.title = nt;
          var sl = document.getElementById('s_l'); if (sl && sl.value) { et.list = sl.value; delete et.date; }
          var sd = document.getElementById('s_d'); if (sd && !(sl && sl.value)) et.date = sd.value || T();
          closeSheet(true); save(); render();
        };
        break;
      case 'deltask':
        if (!confirm('Supprimer cette tâche ?')) return;
        data.items = data.items.filter(function (x) { return x.id !== id; }); closeSheet(true); save(); render(); break;
      case 'newlist':
        formSheet('Nouvelle liste', [['n', 'Nom de la liste', '']], function (x) { var nm = x.n.trim(); if (!nm) return; data.lists = data.lists || []; if (listNames().indexOf(nm) < 0) data.lists.push(nm); }, 'Par exemple : Marrakech, Bureau, Courses.');
        setTimeout(function () { var i = document.getElementById('s_n'); if (i) i.focus(); }, 50); break;
      case 'renlist':
        formSheet('Renommer la liste', [['n', 'Nom de la liste', v]], function (x) { var nm = x.n.trim(); if (!nm || nm === v) return; data.lists = (data.lists || []).map(function (l) { return l === v ? nm : l; }); if (data.lists.indexOf(nm) < 0) data.lists.push(nm); data.items.forEach(function (i) { if (i.kind === 'task' && i.list === v) i.list = nm; }); }); break;
      case 'dellist':
        if (!confirm('Supprimer la liste « ' + v + ' » et toutes ses tâches ?')) return;
        data.lists = (data.lists || []).filter(function (l) { return l !== v; }); data.items = data.items.filter(function (i) { return !(i.kind === 'task' && i.list === v); }); save(); render(); break;
      case 'cleardone':
        data.items = data.items.filter(function (i) { return !(i.kind === 'task' && i.list === v && i.done); }); save(); render(); break;
      case 'remtog':
        var rl = (draft.rem && draft.rem.length ? draft.rem : MD.rem(draft)).slice(), rv = +v, ri = rl.indexOf(rv);
        if (ri >= 0) { if (rl.length > 1) rl.splice(ri, 1); else { toast('Gardez au moins un rappel'); return; } } else rl.push(rv);
        draft.rem = rl.sort(function (a, b) { return b - a; }); render(); break;
      case 'rmphoto': draft.photos = draft.photos.filter(function (p) { return p !== v; }); MD.del('files', v); render(); break;
      case 'shoot': if (v !== 'formadd') ui.renewOf = null; shoot(v); break;
      case 'nextpage': closeSheet(true); shoot('multi'); break;
      case 'closesheet': closeSheet(); break;
      case 'savedraft': saveDraft(); break;
      case 'toggle':
        var tk = item(id); if (!tk) return; tk.done = !tk.done; tk.doneAt = tk.done ? new Date().toISOString() : null; save(); render(); break;
      case 'ttab': ui.tasksTab = v; render(); break;
      case 'day': ui.day = (v === T() || ui.day === v) ? null : v; render(); break;
      case 'filter': ui.allFilter = v; render(); break;
      case 'edit': var it = item(v);
        if (it.kind === 'task' || it.kind === 'note') {
          formSheet(it.kind === 'task' ? 'Modifier la tâche' : 'Modifier la note', it.kind === 'task' && !it.list ? [['t', 'Tâche', it.title], ['d', 'Pour le', it.date || '', 'date']] : [['t', it.kind === 'task' ? 'Tâche' : 'Note', it.title]],
            function (x) { if (x.t.trim()) it.title = x.t.trim(); if (x.d !== undefined) it.date = x.d; });
          break;
        } draft = JSON.parse(JSON.stringify(newDraft({}))); Object.keys(it).forEach(function (k) { draft[k] = it[k]; }); draft.photos = (it.photos || []).slice(); location.hash = '#/ajout'; render(); break;
      case 'delete':
        if (!confirm('Supprimer définitivement cet élément et ses photos ?')) return;
        var di = item(v); (di.photos || []).forEach(function (p) { MD.del('files', p); });
        data.items = data.items.filter(function (x) { return x.id !== v; }); save(); history.back(); break;
      case 'renew': ui.renewOf = v; go('#/scan'); break;
      case 'paid':
        var s = item(v); var nx = MD.addMonths(MD.eff(s), s.cycle === 'year' ? 12 : 1); s.date = nx; s.trialEnd = ''; save(); toast('Prochain prélèvement : ' + MD.fmt(nx)); render(); break;
      case 'linktask':
        var base = item(v);
        formSheet('Tâche liée', [['t', 'À faire', ''], ['d', 'Pour le', T(), 'date']], function (x) { if (x.t.trim()) data.items.push({ id: uid(), kind: 'task', title: x.t.trim(), date: x.d, link: base.id, created: T() }); }, 'Liée à « ' + esc(base.title) + ' ».');
        break;
      case 'sheetsave': if (ui.sheetSave) ui.sheetSave(); break;
      case 'rates':
        formSheet('Taux de change', [['USD', '1 dollar = ? DH', data.settings.rates.USD, 'number'], ['EUR', '1 euro = ? DH', data.settings.rates.EUR, 'number']],
          function (x) { data.settings.rates = { USD: +x.USD || 0, EUR: +x.EUR || 0, at: T() }; }, 'Sans internet, l\'application ne peut pas les lire seule. Mettez-les à jour une fois par mois.');
        break;
      case 'limit':
        formSheet('Plafond à l\'étranger', [['l', 'Montant annuel en DH', data.settings.cardLimit, 'number']], function (x) { data.settings.cardLimit = +x.l || 0; }, 'Le plafond de paiement en devises de votre carte. Demandez-le à votre banque.');
        break;
      case 'sosedit':
        var so = data.settings.sos;
        formSheet('Infos d\'urgence', [['blood', 'Groupe sanguin', so.blood], ['contact', 'Personne à prévenir (téléphone)', so.contact, 'tel'], ['notes', 'Allergies, traitements', so.notes]], function (x) { data.settings.sos = x; });
        break;
      case 'sos':
        var ss = data.settings.sos;
        sheet('<h2>Urgence</h2>' + (ss.blood || ss.contact || ss.notes ? '' : '<p class="hint">Rien n\'est encore rempli.</p>') +
          (ss.blood ? '<div class="line"><span class="dim">Groupe sanguin</span><span class="num" style="font-size:40px">' + esc(ss.blood) + '</span></div>' : '') +
          (ss.notes ? '<p style="font-size:16px;line-height:1.5;margin:4px 0">' + esc(ss.notes) + '</p>' : '') +
          (ss.contact ? '<a class="btn fill" href="tel:' + esc(ss.contact) + '"><span>Appeler ' + esc(ss.contact) + '</span>' + I.phone + '</a>' : '') +
          '<a class="btn" href="#/dossier/' + encodeURIComponent(data.owners[0]) + '" data-act="closesheet"><span>Mes papiers d\'identité</span>' + I.arrow + '</a>' +
          '<button class="link" data-act="sosedit">Modifier ces infos</button>');
        break;
      case 'addowner':
        formSheet('Nouveau dossier', [['n', 'Nom', '']], function (x) { var n = x.n.trim(); if (n && data.owners.indexOf(n) < 0) data.owners.push(n); }, 'Une personne (Épouse, Yassine…) ou un thème (Société, Voiture…).');
        break;
      case 'delowner':
        if (data.items.some(function (i) { return i.owner === v; })) { toast('Videz d\'abord ce dossier.'); return; }
        data.owners = data.owners.filter(function (o) { return o !== v; }); save(); go('#/dossiers'); break;
      case 'traveltasks':
        var dep = ui.dep || MD.addDays(T(), 30), ret = ui.ret || MD.addDays(dep, 14);
        data.items.filter(function (i) { return !i.archived && (i.kind === 'card' || i.kind === 'doc') && MD.eff(i) && MD.eff(i) < ret; }).forEach(function (i) {
          data.items.push({ id: uid(), kind: 'task', title: 'Renouveler : ' + i.title, date: T(), link: i.id, created: T() });
        });
        save(); toast('Tâches créées'); go('#/taches'); break;
      case 'view': var u = urls[v]; if (!u) return;
        if (u.type === 'application/pdf') { window.open(u.url, '_blank'); return; }
        var vw = document.createElement('div'); vw.className = 'viewer'; vw.innerHTML = '<img src="' + u.url + '" alt="Document"><button>Fermer</button>'; vw.addEventListener('click', function () { vw.remove(); }); document.body.appendChild(vw); break;
      case 'export': exportData(); break;
      case 'notif': Notification.requestPermission().then(function () { setupPeriodic(); checkReminders(); render(); }); break;
      case 'testnotif': notify('Jalon', 'Les rappels fonctionnent.', 'test'); break;
      case 'wipe':
        if (!confirm('Effacer toutes les données de ce téléphone ? Faites une sauvegarde avant.')) return;
        if (!confirm('Vraiment tout effacer ?')) return;
        MD.keys('files').then(function (ks) { ks.forEach(function (k) { MD.del('files', k); }); });
        data = JSON.parse(JSON.stringify(DEFAULT)); save(); go('#/'); break;
      case 'demo': loadDemo(); break;
    }
  }
  $app.addEventListener('click', handleClick);
  $app.addEventListener('input', function (e) {
    var t = e.target, f = t.getAttribute('data-f'), u = t.getAttribute('data-ui');
    if (f && draft) {
      draft[f] = t.value;
      if (f === 'cat') draft.rem = null;
      if (f === 'title' && draft.kind === 'doc' && !draft.id) {
        var low = t.value.toLowerCase();
        var hit = MD.PRESETS.find(function (p) { return p.k !== 'Autre' && low.indexOf(p.k.toLowerCase().split(' ')[0].replace(/[’']/g, '')) >= 0 && p.k.toLowerCase().split(' ')[0].length > 3; });
        if (hit && hit.k !== draft.cat) { draft.cat = hit.k; draft.rem = null; render(); }
      }
      var cta = $app.querySelector('.cta[data-act="savedraft"]');
      var ok = draft.title.trim() && (draft.kind === 'card' ? draft.exp : draft.date);
      if (cta && !!ok === cta.disabled) render();
      if (f === 'amount' && draft.kind === 'sub') render();
    }
    if (u) { ui[u] = t.value; render(); }
  });
  $app.addEventListener('change', function (e) {
    var t = e.target;
    if (t.getAttribute('data-f') === 'cat') { draft.cat = t.value; draft.rem = null; render(); }
    if (t.getAttribute('data-act') === 'import' && t.files[0]) importData(t.files[0]);
  });
  $app.addEventListener('submit', function (e) {
    var fm = e.target, kind = fm.getAttribute('data-form'); if (['quick', 'addtask', 'addnote'].indexOf(kind) < 0) return;
    e.preventDefault();
    var inpId = fm.q.id, v = fm.q.value.trim();
    if (!v) { fm.q.focus(); return; }
    if (kind === 'addnote' || (kind === 'quick' && ui.tasksTab === 'notes')) data.items.push({ id: uid(), kind: 'note', title: v, created: T() });
    else if (kind === 'addtask') data.items.push({ id: uid(), kind: 'task', title: v, list: fm.getAttribute('data-list'), created: T() });
    else data.items.push({ id: uid(), kind: 'task', title: v, date: T(), created: T() });
    save(); render();
    var inp = inpId && document.getElementById(inpId); if (inp) inp.focus();
  });

  function saveDraft() {
    var d = draft; if (!d) return;
    var rec = {};
    var keep = { doc: ['cat', 'date', 'issued', 'place', 'cost', 'phone'], rdv: ['date', 'time', 'repeat', 'eom'], sub: ['amount', 'currency', 'cycle', 'date', 'trialEnd', 'unused'], card: ['last4', 'exp', 'network', 'phone'] }[d.kind];
    if (d.kind === 'rdv' && d.repeat !== 'month') d.eom = false;
    ['kind', 'title', 'owner', 'note', 'photos', 'rem'].concat(keep).forEach(function (k) { rec[k] = d[k]; });
    rec.title = rec.title.trim();
    if (d.kind === 'card') rec.last4 = String(rec.last4 || '').replace(/\D/g, '').slice(-4);
    if (d.id) {
      var old = item(d.id);
      if (old.kind === 'sub' && +old.amount !== +rec.amount) { rec.prices = (old.prices || [{ at: old.created || T(), amount: old.amount }]).concat([{ at: T(), amount: rec.amount }]); }
      Object.keys(rec).forEach(function (k) { old[k] = rec[k]; });
    } else {
      rec.id = uid(); rec.created = T();
      if (d.kind === 'sub') rec.prices = [{ at: T(), amount: rec.amount }];
      if (d.renewOf) {
        var prev = item(d.renewOf);
        if (prev) {
          prev.archived = true;
          rec.history = (prev.history || []).concat([{ at: T(), label: 'Renouvelé (ancienne échéance ' + MD.fmt(MD.eff(prev) || prev.date) + ')' }]);
        }
      }
      data.items.push(rec);
    }
    var target = '#/item/' + (d.id || rec.id);
    draft = null; ui.renewOf = null; save(); toast('Enregistré'); location.hash = target;
  }

  /* ---------- sauvegarde / restauration ---------- */
  function blobToDataURL(b) { return new Promise(function (res) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.readAsDataURL(b); }); }
  function exportData() {
    toast('Préparation de la sauvegarde…');
    MD.keys('files').then(function (ks) {
      return Promise.all(ks.map(function (k) { return MD.get('files', k).then(function (f) { return blobToDataURL(f.blob).then(function (u) { return [k, { type: f.type, data: u }]; }); }); }));
    }).then(function (pairs) {
      var files = {}; pairs.forEach(function (p) { files[p[0]] = p[1]; });
      var payload = JSON.stringify({ app: 'jalon', version: 1, exportedAt: new Date().toISOString(), data: data, files: files });
      var name = 'jalon-' + T() + '.json';
      var file = new File([payload], name, { type: 'application/json' });
      var done = function () { data.settings.lastBackup = new Date().toISOString(); save(); render(); };
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'Sauvegarde Jalon' }).then(done).catch(function () {});
      } else {
        var a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove(); done();
      }
    });
  }
  function dataURLToBlob(u) { return fetch(u).then(function (r) { return r.blob(); }); }
  function importData(file) {
    file.text().then(function (txt) {
      var p = JSON.parse(txt);
      if ((p.app !== 'jalon' && p.app !== 'mes-dates') || !p.data) throw new Error('format');
      if (!confirm('Remplacer les données actuelles par cette sauvegarde du ' + MD.fmt(p.exportedAt.slice(0, 10)) + ' ?')) return;
      return Promise.all(Object.keys(p.files || {}).map(function (k) { return dataURLToBlob(p.files[k].data).then(function (b) { return MD.put('files', k, { blob: b, type: p.files[k].type }); }); }))
        .then(function () { data = Object.assign(JSON.parse(JSON.stringify(DEFAULT)), p.data); urls = {}; save(); applyTheme(); toast('Sauvegarde restaurée'); go('#/'); });
    }).catch(function () { toast('Ce fichier n\'est pas une sauvegarde valide.'); });
  }

  /* ---------- rappels ---------- */
  function notify(title, body, tag) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    navigator.serviceWorker.ready.then(function (reg) { reg.showNotification(title, { body: body, tag: tag, icon: 'icons/icon-192.png', badge: 'icons/badge.png' }); });
  }
  function checkReminders() {
    if (!data || !('Notification' in window) || Notification.permission !== 'granted') return;
    var due = MD.dueReminders(data);
    due.slice(0, 6).forEach(function (r) { var m = MD.message(r); notify(m.title, m.body, r.item.id); });
    if (due.length > 6) notify('Jalon', (due.length - 6) + ' autres rappels à voir', 'more');
    due.forEach(function (r) { data.notified[r.key] = T(); });
    if (due.length) save();
  }
  function setupPeriodic() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready.then(function (reg) {
      if (!reg.periodicSync) return;
      navigator.permissions.query({ name: 'periodic-background-sync' }).then(function (st) {
        if (st.state === 'granted') reg.periodicSync.register('rappels', { minInterval: 12 * 3600 * 1000 }).catch(function () {});
      }).catch(function () {});
    });
  }

  /* ---------- thème ---------- */
  var mq = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    var t = data && data.settings.theme || 'auto';
    var dark = t === 'dark' || (t === 'auto' && mq.matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = dark ? '#141614' : '#E3E5DF';
  }
  mq.addEventListener && mq.addEventListener('change', applyTheme);

  /* ---------- exemple ---------- */
  function loadDemo() {
    var t = T(), A = MD.addDays, M = MD.addMonths;
    data.owners = ['Moi', 'Épouse', 'Yassine', 'Société', 'Voiture', 'Maison', 'Garanties'];
    var x = [
      { kind: 'doc', cat: 'Assurance', title: 'Assurance auto', owner: 'Voiture', date: A(t, 4), issued: M(A(t, 4), -12), place: '2e tiroir du bureau', cost: 2400 },
      { kind: 'doc', cat: 'Document société', title: 'Déclaration fiscale', owner: 'Société', date: A(t, 6) },
      { kind: 'doc', cat: 'Passeport', title: 'Mon passeport', owner: 'Moi', date: A(t, 48), issued: M(A(t, 48), -60) },
      { kind: 'doc', cat: 'Contrôle technique', title: 'Contrôle technique', owner: 'Voiture', date: A(t, 90) },
      { kind: 'doc', cat: 'Passeport', title: 'Passeport de Yassine', owner: 'Yassine', date: M(t, 30) },
      { kind: 'doc', cat: 'Garantie', title: 'Garantie réfrigérateur', owner: 'Garanties', date: M(t, 14) },
      { kind: 'card', title: 'Compte courant', owner: 'Moi', last4: '4821', exp: M(t, 0).slice(0, 7), network: 'Visa' },
      { kind: 'card', title: 'Compte épouse', owner: 'Épouse', last4: '0937', exp: M(t, 20).slice(0, 7), network: 'Mastercard' },
      { kind: 'rdv', title: 'Dentiste, Yassine', owner: 'Yassine', date: A(t, 10), time: '10:30', repeat: 'none' },
      { kind: 'sub', title: 'Claude Pro', owner: 'Moi', amount: 20, currency: 'USD', cycle: 'month', date: A(t, 7) },
      { kind: 'sub', title: 'Netflix', owner: 'Maison', amount: 13.49, currency: 'EUR', cycle: 'month', date: A(t, 13), prices: [{ at: M(t, -12), amount: 11.49 }, { at: t, amount: 13.49 }] },
      { kind: 'sub', title: 'Salle de sport', owner: 'Moi', amount: 300, currency: 'MAD', cycle: 'month', date: A(t, 24) },
      { kind: 'sub', title: 'Spotify', owner: 'Moi', amount: 10.99, currency: 'EUR', cycle: 'month', date: A(t, 27), unused: true },
      { kind: 'sub', title: 'Canva Pro', owner: 'Société', amount: 12.99, currency: 'USD', cycle: 'month', date: A(t, 2), trialEnd: A(t, 2) },
      { kind: 'task', title: 'Appeler l\'agent d\'assurance', date: t, done: true, doneAt: new Date().toISOString() },
      { kind: 'task', title: 'Photocopier le passeport', date: t },
      { kind: 'task', title: 'Payer le loyer', date: t },
      { kind: 'task', title: 'Déposer le dossier à l\'agence', list: 'Marrakech' },
      { kind: 'task', title: 'Récupérer les plans chez le géomètre', list: 'Marrakech', done: true, doneAt: new Date().toISOString() },
      { kind: 'task', title: 'Signer le contrat du chantier', list: 'Marrakech' },
      { kind: 'note', title: 'Le garage ferme à 18h le samedi. Demander un devis pour les pneus.', owner: 'Voiture' }
    ];
    x.forEach(function (i) { i.id = uid(); i.created = t; i.photos = []; data.items.push(i); });
    var ins = data.items.find(function (i) { return i.title === 'Assurance auto'; });
    data.items.forEach(function (i) { if (i.title === "Appeler l'agent d'assurance") i.link = ins.id; });
    save(); render();
  }

  /* ---------- démarrage ---------- */
  MD.get('kv', 'data').then(function (d) {
    data = Object.assign(JSON.parse(JSON.stringify(DEFAULT)), d || {});
    data.settings = Object.assign(JSON.parse(JSON.stringify(DEFAULT.settings)), data.settings || {});
    applyTheme(); render(); checkReminders();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(function (p) { ui.persisted = p; });
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { checkReminders(); render(); } });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(setupPeriodic);
})();
