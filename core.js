/* Logique partagée entre l'application et le service worker */
var MD = (function () {
  var PRESETS = [
    { k: 'Passeport', rem: [180, 60, 30] },
    { k: "Carte d'identité", rem: [90, 60, 30] },
    { k: 'Permis de conduire', rem: [60, 30, 7] },
    { k: 'Carte grise', rem: [60, 30, 7] },
    { k: 'Assurance', rem: [30, 15, 3] },
    { k: 'Contrôle technique', rem: [30, 15, 3] },
    { k: 'Vignette / taxe', rem: [30, 7, 1] },
    { k: 'Visa / titre de séjour', rem: [120, 60, 30] },
    { k: 'Contrat', rem: [60, 30, 7] },
    { k: 'Garantie', rem: [30, 7] },
    { k: 'Document société', rem: [30, 15, 3] },
    { k: 'Autre', rem: [30, 7, 1] }
  ];
  var DEFAULT_REM = { rdv: [1, 0], sub: [3], card: [60, 30, 7], task: [0] };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return iso(new Date()); }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +(p[2] || 1)); }
  function days(from, to) {
    var a = parse(from), b = parse(to);
    return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
  }
  function addMonths(s, n) {
    var d = parse(s), day = d.getDate();
    var r = new Date(d.getFullYear(), d.getMonth() + n, 1);
    var last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
    r.setDate(Math.min(day, last));
    return iso(r);
  }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
  function endOfMonth(ym) { var p = ym.split('-'); return iso(new Date(+p[0], +p[1], 0)); }

  /* Date utile d'un élément (avance les récurrences passées) */
  function eff(it, t) {
    t = t || today();
    if (it.kind === 'card') return it.exp ? endOfMonth(it.exp) : null;
    if (it.kind === 'sub') {
      if (!it.date) return null;
      var d = it.date, step = it.cycle === 'year' ? 12 : 1, guard = 0;
      while (d < t && guard++ < 600) d = addMonths(d, step);
      return d;
    }
    if (it.kind === 'rdv' && it.date && it.repeat === 'month' && it.eom) {
      var ym = it.date.slice(0, 7), e = endOfMonth(ym), k = 0;
      while (e < t && k++ < 600) { ym = addMonths(ym + '-01', 1).slice(0, 7); e = endOfMonth(ym); }
      return e;
    }
    if (it.kind === 'rdv' && it.date && it.repeat && it.repeat !== 'none') {
      var r = it.date, g = 0;
      while (r < t && g++ < 600) r = it.repeat === 'year' ? addMonths(r, 12) : it.repeat === 'week' ? addDays(r, 7) : addMonths(r, 1);
      return r;
    }
    return it.date || null;
  }
  function rem(it) {
    if (it.rem && it.rem.length) return it.rem;
    if (it.kind === 'doc') {
      for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].k === it.cat) return PRESETS[i].rem;
      return [30, 7, 1];
    }
    return DEFAULT_REM[it.kind] || [7];
  }

  /* Rappels à envoyer : un par élément, le seuil le plus proche franchi */
  function dueReminders(data, t) {
    t = t || today();
    var out = [], notified = data.notified || {};
    (data.items || []).forEach(function (it) {
      if (it.archived || it.kind === 'note' || (it.kind === 'task' && (it.done || !it.date))) return;
      var checks = [];
      var d = eff(it, t);
      if (d) checks.push({ date: d, rem: rem(it), what: 'main' });
      if (it.kind === 'sub' && it.trialEnd && it.trialEnd >= t) checks.push({ date: it.trialEnd, rem: [2, 0], what: 'trial' });
      checks.forEach(function (c) {
        var left = days(t, c.date);
        if (left < -1) return;
        var hit = null;
        c.rem.forEach(function (r) { if (left <= r && (hit === null || r < hit)) hit = r; });
        if (hit === null) return;
        var key = it.id + '|' + c.date + '|' + c.what + '|' + hit;
        if (notified[key]) return;
        out.push({ key: key, item: it, left: left, what: c.what, date: c.date });
      });
    });
    return out;
  }
  function fmt(s) { if (!s) return ''; var p = s.split('-'); return p.length === 2 ? p[1] + '/' + p[0].slice(2) : p[2] + '.' + p[1] + '.' + p[0]; }
  function message(r) {
    var it = r.item, l = r.left;
    var when = l < 0 ? 'depuis hier' : l === 0 ? "aujourd'hui" : l === 1 ? 'demain' : 'dans ' + l + ' jours';
    if (r.what === 'trial') return { title: it.title + ' : fin de l\'essai ' + when, body: 'Gardez ou annulez avant le prélèvement.' };
    if (it.kind === 'sub') return { title: it.title + ' : prélèvement ' + when, body: fmt(r.date) };
    if (it.kind === 'rdv') return { title: it.title + ' ' + when, body: fmt(r.date) + (it.time ? ' à ' + it.time : '') };
    if (it.kind === 'task') return { title: 'Tâche : ' + it.title, body: 'Prévue ' + when };
    if (it.kind === 'card') return { title: (it.title || 'Carte') + ' expire ' + when, body: 'Demandez la nouvelle carte à votre banque.' };
    return { title: it.title + (l < 0 ? ' a expiré' : ' expire ' + when), body: 'Échéance le ' + fmt(r.date) + (l > 7 ? '. Pensez à lancer le renouvellement.' : '') };
  }

  /* Accès IndexedDB minimal */
  function idb() {
    return new Promise(function (res, rej) {
      var q = indexedDB.open('jalon', 1);
      q.onupgradeneeded = function () { var db = q.result; db.createObjectStore('kv'); db.createObjectStore('files'); };
      q.onsuccess = function () { res(q.result); };
      q.onerror = function () { rej(q.error); };
    });
  }
  function get(store, key) {
    return idb().then(function (db) { return new Promise(function (res, rej) {
      var r = db.transaction(store).objectStore(store).get(key); r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    }); });
  }
  function put(store, key, val) {
    return idb().then(function (db) { return new Promise(function (res, rej) {
      var tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(val, key); tx.oncomplete = function () { res(); }; tx.onerror = function () { rej(tx.error); };
    }); });
  }
  function del(store, key) {
    return idb().then(function (db) { return new Promise(function (res) {
      var tx = db.transaction(store, 'readwrite'); tx.objectStore(store).delete(key); tx.oncomplete = function () { res(); };
    }); });
  }
  function keys(store) {
    return idb().then(function (db) { return new Promise(function (res) {
      var r = db.transaction(store).objectStore(store).getAllKeys(); r.onsuccess = function () { res(r.result); };
    }); });
  }

  return { PRESETS: PRESETS, pad: pad, iso: iso, today: today, parse: parse, days: days, addMonths: addMonths, addDays: addDays, endOfMonth: endOfMonth,
    endOfMonth: endOfMonth, eff: eff, rem: rem, dueReminders: dueReminders, message: message, fmt: fmt,
    get: get, put: put, del: del, keys: keys };
})();
