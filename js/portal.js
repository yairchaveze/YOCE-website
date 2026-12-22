// Portal del personal: sesión con usuario y contraseña; cada módulo se muestra solo si el usuario tiene acceso.
(function () {
  var API = document.body.dataset.api, KEY = 'yct-portal', token = '', profile = null, docs = [];
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var store = {
    get: function () { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; } },
    set: function (v) { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch (e) {} }
  };
  function call(path, body) {
    var h = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = 'Bearer ' + token;
    return fetch(API + path, { method: 'POST', headers: h, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().then(function (j) { return { status: r.status, body: j }; }); });
  }
  window.YCT = { call: function (p, b) { return call(p, b); }, expired: function () { expired(); }, profile: function () { return profile; }, setSession: function (t, p) { token = t; profile = p; store.set({ token: t, profile: p }); } };
  function view(id) {
    [].forEach.call(document.querySelectorAll('#stage > section'), function (sec) { sec.hidden = sec.id !== id; });
    $('stage').scrollTop = 0; window.scrollTo(0, 0);
  }
  function expired() { signOut(); $('msg').textContent = 'Tu sesión terminó. Entra de nuevo.'; }
  // cierre por inactividad: 5 minutos sin mover el mouse, teclear, tocar o desplazar
  var IDLE = 5 * 60 * 1000, lastAct = Date.now();
  ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'wheel'].forEach(function (ev) { window.addEventListener(ev, function () { lastAct = Date.now(); }, { passive: true }); });
  setInterval(function () {
    if (token && Date.now() - lastAct > IDLE) { signOut(); $('msg').textContent = 'Se cerró la sesión por 5 minutos de inactividad. Entra de nuevo.'; }
  }, 10000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && token && Date.now() - lastAct > IDLE) { signOut(); $('msg').textContent = 'Se cerró la sesión por 5 minutos de inactividad. Entra de nuevo.'; } });
  function signIn(t, p) {
    lastAct = Date.now();
    token = t; profile = p; store.set({ token: t, profile: p });
    $('who').hidden = false; $('whoName').textContent = p.name.split(' ')[0];
    $('hello').textContent = 'Hola, ' + p.name.split(' ')[0] + '.';
    document.querySelectorAll('.tile').forEach(function (b) { b.hidden = b.dataset.mod === 'usuarios' ? !p.admin : p.modules.indexOf(b.dataset.mod) < 0; });
    view('home');
    var pedido = (location.hash || '').slice(1);
    if (pedido && p.modules.indexOf(pedido) >= 0) {
      var abrir = function () { var t = document.querySelector('.tile[data-mod="' + pedido + '"]'); history.replaceState(null, '', location.pathname); if (t) t.click(); };
      if (document.readyState === 'complete') abrir(); else window.addEventListener('load', abrir);
    }
    ['laboratorio', 'administracion', 'asesorias', 'qc'].forEach(function (k) { if (p.modules.indexOf(k) >= 0 && document.querySelector('[data-state="' + k + '"]')) document.querySelector('[data-state="' + k + '"]').classList.add('ok'); });
    if (p.modules.indexOf('calidad') >= 0) {
      call('/qms/list').then(function (r) {
        if (r.status === 401) return expired();
        if (r.status !== 200) return;
        docs = r.body.docs;
        document.querySelector('[data-state="calidad"]').textContent = docs.length + ' documentos';
        document.querySelector('[data-state="calidad"]').classList.add('ok');
        renderDocs();
      });
    }
  }
  function signOut() {
    token = ''; profile = null; docs = []; store.set(null);
    $('who').hidden = true; $('docs').innerHTML = ''; $('dBody').innerHTML = '';
    $('pw').value = ''; view('login');
  }
  function renderDocs() {
    $('docs').innerHTML = docs.map(function (d) {
      return '<li><button type="button" data-doc="' + esc(d.code) + '"><span class="dc">' + esc(d.code) + '</span><span class="dt">' + esc(d.title) + '</span><span class="dm">Versión ' + esc(d.version) + ' · ' + esc(d.status) + '</span></button></li>';
    }).join('');
  }

  $('loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var u = $('user').value.trim(), p = $('pw').value, msg = $('msg');
    if (!u || !p) { msg.textContent = 'Escribe tu usuario y contraseña.'; return; }
    msg.textContent = 'Verificando...';
    token = '';
    call('/auth/login', { user: u, password: p }).then(function (r) {
      if (r.status !== 200) { msg.textContent = 'Usuario o contraseña incorrectos.'; $('pw').value = ''; $('pw').focus(); return; }
      msg.textContent = ''; signIn(r.body.token, r.body.profile);
    }).catch(function () { msg.textContent = 'No se pudo conectar. Revisa tu conexión.'; });
  });
  $('logout').addEventListener('click', signOut);
  $('tiles').addEventListener('click', function (e) {
    var b = e.target.closest('.tile'); if (!b) return;
    if (b.dataset.mod === 'calidad') { $('viewer').hidden = true; $('docList').hidden = false; }
    view('m-' + b.dataset.mod);
    document.dispatchEvent(new CustomEvent('yct:open', { detail: b.dataset.mod }));
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-home]')) { $('tocFab').hidden = true; document.title = 'Portal del personal | YoCellTherapy'; view('home'); }
  });
  $('docs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-doc]'); if (!b) return;
    var label = b.querySelector('.dm'), old = label.textContent; label.textContent = 'Abriendo...';
    call('/qms/doc', { doc: b.dataset.doc }).then(function (r) {
      label.textContent = old;
      if (r.status === 401) return expired();
      if (r.status !== 200) return;
      var d = r.body, ctl = d.code + ', versión ' + d.version + ', emisión ' + d.issued;
      $('dTitle').textContent = d.title; $('dBody').innerHTML = d.html; $('dCtl').textContent = ctl;
      buildToc();
      $('pageBoxes').textContent = '@media print { @page { size: letter; margin: 15mm 15mm 18mm; @top-left { content: \"\"; } @top-center { content: \"\"; } @top-right { content: \"\"; } @bottom-left { content: "' + ctl.replace(/"/g, '') + '"; font: 8pt sans-serif; color: #506267; } @bottom-center { content: "Página " counter(page) " de " counter(pages); font: 8pt sans-serif; color: #506267; } @bottom-right { content: "yocelltherapy.com"; font: 8pt sans-serif; color: #506267; } } }';
      document.title = d.code + ' ' + d.title + ' | YoCellTherapy';
      $('docList').hidden = true; $('viewer').hidden = false; $('stage').scrollTop = 0; window.scrollTo(0, 0);
    }).catch(function () { label.textContent = old; });
  });
  // Índice navegable a partir de los títulos del documento
  function buildToc() {
    var hs = [].slice.call($('dBody').querySelectorAll('h2, h3')), html = '', open = false;
    hs.forEach(function (h, i) {
      h.id = 'sec-' + i;
      // Cada sección mayor empieza en hoja nueva al imprimir
      if (h.tagName === 'H2' && /^(Secci[oó]n|Anexo|Ap[eé]ndice|Documentos del sistema)/i.test(h.textContent.trim())) h.classList.add('sec-break');
      var a = '<a href="#sec-' + i + '">' + esc(h.textContent) + '</a>';
      if (h.tagName === 'H2') { if (open) html += '</ol></li>'; html += '<li>' + a + '<ol>'; open = true; }
      else html += open ? '<li>' + a + '</li>' : '<li class="sub">' + a + '</li>';
    });
    if (open) html += '</ol></li>';
    $('tocList').innerHTML = html.replace(/<ol><\/ol>/g, '');
    $('dToc').hidden = hs.length < 4; $('tocFab').hidden = hs.length < 4;
  }
  $('tocList').addEventListener('click', function (e) {
    var a = e.target.closest('a'); if (!a) return; e.preventDefault();
    var t = document.getElementById(a.getAttribute('href').slice(1)); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('tocFab').addEventListener('click', function () { $('dToc').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $('back').addEventListener('click', function () { $('tocFab').hidden = true; $('viewer').hidden = true; $('docList').hidden = false; document.title = 'Portal del personal | YoCellTherapy'; });
  $('print').addEventListener('click', function () { window.print(); });

  var saved = store.get();
  if (saved && saved.token) {
    token = saved.token;
    call('/auth/me').then(function (r) { r.status === 200 ? signIn(saved.token, r.body.profile) : signOut(); }).catch(function () { signOut(); });
  }
})();
