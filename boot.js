// Headcount away from Claude: on the phone app and on its own page. Runs before the game and gives it what Claude would have:
//   a place for the save that both devices share (a private GitHub repo of the player's own), files, and on the phone the Back button and updates.
(function () {
  if (window.claude || /(^|\.)claude(usercontent)?\.(ai|com)$/.test(location.hostname) || window.HC_TEST) return;
  var D = window.HCDroid, L = null, wait = null; try { L = localStorage; L.getItem('x'); } catch (e) { L = null; }
  window.HC_APP = 1; function get(k) { try { return L.getItem(k); } catch (e) { return null; } } function put(k, v) { try { v === null ? L.removeItem(k) : L.setItem(k, v); } catch (e) {} }
  var MAIN = 'headcount.save.v1', KEEP = [MAIN, MAIN + '.prev', 'headcount.hall', 'headcount.me', 'headcount.late', 'headcount.sync', 'headcount.key'];
  // ---------- the phone: a second copy of the saves, and the company you had on the laptop the first time ----------
  if (D && D.kept && !get('headcount.seeded')) { try { var o = JSON.parse(D.kept() || '{}'); Object.keys(o).forEach(function (k) { if (get(k) === null) put(k, o[k]); }); } catch (e) {} }
  if (D && D.seed && !get('headcount.seeded')) { try { var s = JSON.parse(D.seed() || '{}'); if (!get(MAIN) && s.main) put(MAIN, s.main); if (!get(MAIN + '.prev') && s.prev) put(MAIN + '.prev', s.prev); if (!get('headcount.hall') && s.hall) put('headcount.hall', s.hall); put('headcount.seeded', '1'); } catch (e) {} }
  if (D && D.keep) { var kw = ''; var kp = function () { var o = {}, j; KEEP.forEach(function (k) { var v = get(k); if (v !== null) o[k] = v; }); j = JSON.stringify(o); if (j !== kw && o[MAIN]) { kw = j; D.keep(j); } }; setInterval(kp, 15000); document.addEventListener('visibilitychange', function () { if (document.hidden) setTimeout(kp, 0); }); }
  // ---------- one save for both devices ----------
  var API = window.HC_API || 'https://api.github.com', REPO = 'aaronlancemanalo-art/headcount-saves', GAP = 30000, Y = window.HC_SYNC = { repo: REPO, err: '', at: 0, clash: null, dev: D ? 'phone' : 'laptop', app: !!D }, Q = {}, busy = {}, last = {}, tm = {};
  function st() { try { return JSON.parse(get('headcount.sync')) || {}; } catch (e) { return {}; } } function setSt(k, v) { var o = st(); o[k] = v; put('headcount.sync', JSON.stringify(o)); }
  Y.key = function () { return get('headcount.key') || ''; };
  function call(m, p, body, key, quick) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 15000), f = { method: m, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + (key || Y.key()) }, cache: 'no-store', signal: c.signal }; if (body) { f.body = JSON.stringify(body); if (quick && f.body.length < 60000) f.keepalive = true; }
    return fetch(API + '/repos/' + REPO + p, f).then(function (r) { clearTimeout(t); return r.text().then(function (x) { var j = null; try { j = JSON.parse(x); } catch (e) {} return { s: r.status, j: j }; }); }, function (e) { clearTimeout(t); throw { code: 'net' }; });
  }
  function b64(u8) { var s = '', i; for (i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }
  function un64(t) { var s = atob(t.replace(/\s/g, '')), u = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function zip(o, dir) { return new Response(new Blob([o]).stream().pipeThrough(dir ? new CompressionStream('gzip') : new DecompressionStream('gzip'))).arrayBuffer(); }
  function path(k) { return '/contents/' + k + '.json.gz'; }
  function bad(s) { return { code: s === 401 ? 'key' : s === 403 ? 'no' : s === 404 ? 'gone' : 'http' + s }; }
  var WHY = { net: 'No internet. It goes up when there is.', key: 'The key has run out or was removed.', no: 'GitHub says no. Does the key have Contents set to read and write?', gone: 'Can\'t find the repo ' + REPO + '.', clash: 'Waiting for you to choose.' };
  Y.why = function (e) { return WHY[e] || 'GitHub answered ' + e + '.'; };
  function read(k) { return call('GET', path(k)).then(function (r) { if (r.s === 404) return null; if (r.s !== 200) throw bad(r.s); return zip(un64(r.j.content), 0).then(function (b) { return { sha: r.j.sha, d: JSON.parse(new TextDecoder().decode(b)) }; }); }); }
  function local() { try { return JSON.parse(get(MAIN)); } catch (e) { return null; } }
  function note(e) { Y.err = e && e.code || 'http0'; if (Y.on) Y.on(); }
  // how far a company has got, whatever the time stamp says: two saves with the same mark are the same evening
  function mark(z) { if (typeof z === 'string') try { z = JSON.parse(z); } catch (e) { z = null; } if (!z || !z.co) return ''; var g = z.late && z.late.G, x = z.late && z.late.X; return [z.uid || 0, z.co.name, z.phase, z.t, Math.round(z.co.cash), z.nextId, z.people && z.people.length, z.tries || 1, g ? g.t + ':' + Math.round(g.cash || 0) : '', x ? x.t || x.q || 1 : '', z.dead ? 1 : 0].join('|'); }
  // is there something here that never went up?
  function ahead() { var a = mark(get(MAIN)), m = st()['saves/main'] || {}; return !!a && a !== m.m; }
  function push(k, quick) {
    clearTimeout(tm[k]); tm[k] = 0; if (busy[k] || !Q[k] || k === 'saves/main' && Y.clash) return; var d = Q[k], me = st()[k] || {}, mk = k === 'saves/main' ? mark(d.json) : ''; Q[k] = null; if (mk && me.sha && me.m === mk) { Y.err = ''; return; } busy[k] = 1; last[k] = Date.now();
    zip(JSON.stringify(d), 1).then(function (b) { var B = { message: k === 'saves/main' ? (d.name || 'Save') + ', week ' + d.week + ', from the ' + Y.dev : k, content: b64(new Uint8Array(b)) }; if (me.sha) B.sha = me.sha; return call('PUT', path(k), B, null, quick); }).then(function (r) {
      if (r.s === 200 || r.s === 201) { setSt(k, { sha: r.j.content.sha, at: d.at || 0, m: mk }); Y.err = ''; Y.at = Date.now(); if (Y.on) Y.on(); return; }
      if (r.s !== 409 && r.s !== 422) throw bad(r.s);
      return read(k).then(function (z) { if (!z) { setSt(k, {}); Q[k] = Q[k] || d; return; } if (z.d.json === d.json || mk && mark(z.d.json) === mk) { setSt(k, { sha: z.sha, at: d.at || 0, m: mk }); return; } if (k === 'saves/main') { clash(z, d); return; } setSt(k, { sha: z.sha, at: 0 }); Q[k] = Q[k] || d; });
    }).catch(function (e) { Q[k] = Q[k] || d; note(e); }).then(function () { busy[k] = 0; if (Q[k] && !tm[k]) tm[k] = setTimeout(function () { push(k); }, Y.err ? 60000 : GAP); });
  }
  // both devices went on from the same Monday
  function clash(z, mine) { Y.clash = { sha: z.sha, there: z.d, here: mine || { json: get(MAIN), at: (local() || {}).savedAt } }; Y.err = 'clash'; if (Y.on) Y.on(); }
  Y.settle = function (there) { var c = Y.clash; if (!c) return null; Y.clash = null; Y.err = ''; setSt('saves/main', { sha: c.sha, at: there ? c.there.at : 0, m: there ? mark(c.there.json) : '' }); Q['saves/main'] = null; return there ? c.there : c.here; };
  var db = { doc: function (k) { return {
    get: function () { return read(k).then(function (z) {
      Y.err = ''; if (!z) return { exists: false, data: function () {} };
      if (k === 'saves/main') { var me = st()[k] || {}, l = local(); if (z.sha !== me.sha) { if (l && ahead() && mark(z.d.json) !== mark(l)) clash(z); else setSt(k, { sha: z.sha, at: z.d.at || 0, m: mark(z.d.json) }); } Y.at = Date.now(); }
      else setSt(k, { sha: z.sha, at: 0 }); return { exists: true, data: function () { return z.d; } };
    }, function (e) { note(e); throw e; }); },
    set: function (d) { d.dev = Y.dev; Q[k] = d; if (document.hidden) push(k, 1); else if (!tm[k]) tm[k] = setTimeout(function () { push(k); }, Math.max(k === 'saves/main' ? 1500 : 4000, GAP - (Date.now() - (last[k] || 0)))); return Promise.resolve(); }
  }; } };
  // back from the other device: if it got further and nothing here is waiting to go up, carry on from there
  Y.look = function () {
    if (!Y.key() || Y.clash || busy['saves/main']) return Promise.resolve(null); var k = 'saves/main';
    return read(k).then(function (z) { Y.err = ''; Y.at = Date.now(); if (Y.on) Y.on(); var me = st()[k] || {}; if (!z || z.sha === me.sha) return null; var rm = mark(z.d.json); if (ahead() && rm !== mark(get(MAIN))) { clash(z); return null; } Q[k] = null; var same = rm === mark(get(MAIN)); setSt(k, { sha: z.sha, at: z.d.at || 0, m: rm }); return same ? null : z.d; }).catch(function (e) { note(e); return null; });
  };
  Y.now = function () { Object.keys(Q).forEach(function (k) { push(k); }); };
  Y.connect = function (key) {
    key = (key || '').trim(); if (!/^[\x21-\x7e]{20,}$/.test(key)) return Promise.reject('That doesn\'t look like a key.');
    return call('GET', '', null, key).then(function (r) { if (r.s === 401) throw 'GitHub doesn\'t know that key.'; if (r.s === 404 || r.s === 403) throw 'That key can\'t see ' + REPO + '.'; if (r.s !== 200) throw Y.why('http' + r.s); if (!r.j.private) throw 'That repo is public. Make it private first.'; if (r.j.permissions && r.j.permissions.push === false) throw 'The key can read but not write. Set Contents to read and write.'; put('headcount.key', key); put('headcount.sync', null); return true; }, function () { throw 'No internet.'; });
  };
  Y.drop = function () { put('headcount.key', null); put('headcount.sync', null); };
  Y.line = function () { return !Y.key() ? 'Saved on this ' + Y.dev + ' as you play.' : Y.err ? Y.why(Y.err) : 'Shared with your ' + (D ? 'laptop' : 'phone') + (Y.at ? ', ' + Math.max(1, Math.round((Date.now() - Y.at) / 1000)) + 's ago.' : '.'); };
  Y.page = function (u) { if (D && D.open) D.open(u); else window.open(u, '_blank', 'noopener'); };
  window.addEventListener('online', function () { Y.err = ''; Y.now(); });
  // ---------- files, updates, Back ----------
  window.HCSaved = function (ok) { var w = wait; wait = null; if (w) ok ? w[0]() : w[1](new Error('cancelled')); };
  window.claude = { use: function (n) { return Promise.resolve(n === 'db' && Y.key() && window.CompressionStream ? db : n === 'downloads' && D && D.save ? { save: function (o) { return new Promise(function (y, z) { wait = [y, z]; D.save(o.filename, o.data); }); } } : null); } };
  var U = window.HC_UP = { s: '', v: '', p: 0, can: !!(D && D.check) }; window.HCUp = function (s, v, p) { U.s = s; U.v = v; U.p = p; if (U.on) U.on(); };
  U.check = function () { if (U.can) { U.s = 'busy'; U.p = 0; D.check(); } }; U.go = function () { D.restart(); };
  var c = document.createElement('style'); c.textContent = '#rot,#sheet [data-do=cload],#sheet [data-do=inst],#sheet [data-do=fon]{display:none!important}*{-webkit-tap-highlight-color:transparent}'; if (!D) c.textContent = '#sheet [data-do=cload],#sheet [data-do=inst],#sheet [data-do=fon]{display:none!important}'; document.head.appendChild(c);
  function vis(e) { return e.getClientRects().length > 0; }
  window.HCBack = function () {
    try {
      var ui = window.HC && HC.ui; if (!ui) return false; var a = [].slice.call(document.querySelectorAll('[data-do="close"],[data-do="back"]')).filter(vis).pop(); if (a) { a.click(); return true; }
      if (document.querySelector('#start.on') || !ui.S) return false; if (ui.modal || ui.filming) return true; HC.panels.menu(); return true;
    } catch (e) { return false; }
  };
  window.addEventListener('load', function () { setTimeout(function () { if (window.HC && HC.ui && HC.panels && D && D.ready) D.ready(); if (U.can) U.check(); }, 2500); });
})();
