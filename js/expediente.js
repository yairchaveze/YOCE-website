// Expediente electrónico: datos generales y documentos del personal (CV, título, cédula, constancias, cursos, artículos).
(function () {
  var $ = function (id) { return document.getElementById(id); };
  if (!$('m-expediente')) return;
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var dmy = function (d) { return (d || '').slice(0, 10).split('-').reverse().join('/'); };
  var today = function () { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  var items = [], target = '', cats = [], basicos = [], isAdmin = false, loaded = false, who = {};
  function call(p, b) { b = b || {}; if (target && isAdmin) b.user = target; return window.YCT.call(p, b).then(function (r) { if (r.status === 401) { window.YCT.expired(); throw new Error('sesion'); } return r; }); }

  var FOLDER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  var people = [];
  // Administradores: primero ven una carpeta por persona; al abrirla, sus documentos. El resto ve directo su carpeta.
  function open() {
    $('xMsg').textContent = '';
    window.YCT.call('/exp/people', {}).then(function (r) {
      isAdmin = r.status === 200;
      if (isAdmin) { people = r.body.people || []; showPeople(); }
      else { target = ''; showOne(); return loadOne(); }
    }).catch(function () {});
  }
  function showPeople() {
    target = ''; $('xForm').hidden = true;
    $('xTitle').textContent = 'Expedientes del personal';
    $('xPeople').hidden = false; $('xOne').hidden = true;
    var list = people.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'es'); });
    $('xFolders').innerHTML = list.map(function (p) {
      var pills = (p.faltan.length ? '<span class="pill warn">' + (p.faltan.length === 1 ? 'Falta 1 básico' : 'Faltan ' + p.faltan.length + ' básicos') + '</span>' : '<span class="pill ok">Básicos completos</span>') + (p.sinRevisar ? '<span class="pill">' + p.sinRevisar + ' por revisar</span>' : '');
      return '<button type="button" class="xfolder" data-user="' + esc(p.user) + '">' + FOLDER + '<b>' + esc(p.name) + (p.role ? ' – ' + esc(p.role) : '') + '</b><small>' + p.total + (p.total === 1 ? ' documento' : ' documentos') + '</small><span class="xpills">' + pills + '</span></button>';
    }).join('') || '<p class="empty">Aún no hay personal registrado.</p>';
  }
  function showOne() { $('xPeople').hidden = true; $('xOne').hidden = false; $('xWho').hidden = !isAdmin; }
  $('xFolders').addEventListener('click', function (e) {
    var b = e.target.closest('[data-user]'); if (!b) return;
    target = b.dataset.user; showOne(); loadOne();
  });
  $('xBackPeople').addEventListener('click', function () { open(); });
  function loadOne() {
    return call('/exp/get').then(function (r) {
      if (r.status !== 200) { $('xMsg').textContent = 'No se pudo abrir el expediente.'; return; }
      var b = r.body; items = b.items || []; cats = b.cats; basicos = b.basicos; who = b;
      $('xTitle').textContent = isAdmin && target ? b.name + (b.role ? ' – ' + b.role : '') : 'Mi expediente';
      var f = $('xPerfil'); Object.keys(b.perfil || {}).forEach(function (k) { if (f[k]) f[k].value = b.perfil[k]; });
      if (!Object.keys(b.perfil || {}).length) { f.reset(); if (f.nombre) f.nombre.value = b.name || ''; if (f.puesto) f.puesto.value = b.role || ''; }
      var opts = cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
      $('xCat').innerHTML = opts; $('xFilt').innerHTML = '<option value="">Todos los documentos</option>' + opts;
      loaded = true; render();
    });
  }
  document.addEventListener('yct:open', function (e) { if (e.detail === 'expediente') open(); });

  function enlaceHref(e) { e = (e || '').trim(); if (/^https?:\/\//i.test(e)) return e; if (/^10\.\d{4,}\//.test(e)) return 'https://doi.org/' + e; return ''; }
  function render() {
    var have = {}; items.forEach(function (d) { have[d.categoria] = 1; });
    $('xSum').innerHTML = '<p class="f-lbl">Documentos básicos</p><div class="xchk">' + basicos.map(function (c) { return '<span class="pill ' + (have[c] ? 'ok' : 'warn') + '">' + (have[c] ? '✓ ' : 'Falta: ') + esc(c) + '</span>'; }).join('') + '</div>';
    var filt = $('xFilt').value, t = today();
    var rows = items.filter(function (d) { return !filt || d.categoria === filt; });
    $('xEmpty').hidden = rows.length > 0;
    // Una subcarpeta por tipo de documento, en el orden del catálogo.
    $('xList').innerHTML = cats.map(function (c) {
      var g = rows.filter(function (d) { return d.categoria === c; }).sort(function (a, b) { return (b.fecha || '').localeCompare(a.fecha || ''); });
      if (!g.length) return '';
      return '<details class="xcat" open><summary>' + esc(c) + ' <span class="pill">' + g.length + '</span></summary><ul class="dlist">' + g.map(function (d) { return row(d, t); }).join('') + '</ul></details>';
    }).join('');
  }
  function row(d, t) {
      var venc = d.vigencia ? (d.vigencia < t ? '<span class="pill warn">Vencido ' + esc(dmy(d.vigencia)) + '</span>' : '<span class="pill ok">Vigente hasta ' + esc(dmy(d.vigencia)) + '</span>') : '';
      var rev = d.revisado ? '<span class="pill ok">Revisado</span>' : '<span class="pill">Pendiente de revisión</span>';
      var href = enlaceHref(d.enlace);
      var sub = [d.institucion, d.fecha ? dmy(d.fecha) : ''].filter(Boolean).map(esc).join(' · ');
      return '<li><div><b>' + esc(d.titulo) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + (d.notas ? '<small>' + esc(d.notas) + '</small>' : '') + '<span class="xpills">' + venc + rev + '</span></div><div class="acts">' +
        (d.archivo ? '<button type="button" data-v="' + esc(d.id) + '">Ver</button><button type="button" data-dl="' + esc(d.id) + '">Descargar</button>' : '') +
        (href ? '<a class="lnk" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">Enlace</a>' : '') +
        '<button type="button" data-ed="' + esc(d.id) + '">Editar</button>' +
        (isAdmin ? '<label class="cob"><input type="checkbox" data-rv="' + esc(d.id) + '"' + (d.revisado ? ' checked' : '') + '> Revisado</label>' : '') +
        '<button type="button" data-del="' + esc(d.id) + '">Eliminar</button></div></li>';
  }
  $('xFilt').addEventListener('change', render);

  function fileBlob(r) { var bin = atob(r.data), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: r.type }); }
  function readFile(file) {
    return new Promise(function (res, rej) {
      if (file.type === 'application/pdf') {
        if (file.size > 6 * 1024 * 1024) return rej(new Error('El PDF pesa más de 6 MB.'));
        var rd = new FileReader(); rd.onload = function () { res({ name: file.name, type: file.type, data: rd.result.split(',')[1] }); }; rd.onerror = rej; return rd.readAsDataURL(file);
      }
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1800 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        res({ name: (file.name || 'foto').replace(/\.[^.]+$/, '') + '.jpg', type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.82).split(',')[1] });
      };
      img.onerror = function () { rej(new Error('Elige un PDF o una foto.')); }; img.src = url;
    });
  }
  var find = function (id) { return items.find(function (x) { return x.id === id; }); };
  function fields(d) { return { id: d.id, categoria: d.categoria, titulo: d.titulo, institucion: d.institucion, fecha: d.fecha, vigencia: d.vigencia, enlace: d.enlace, notas: d.notas }; }

  $('xList').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v || b.dataset.dl) {
      var id = b.dataset.v || b.dataset.dl, win = b.dataset.v ? window.open('', '_blank') : null, old = b.textContent; b.textContent = 'Abriendo...';
      call('/exp/file', { id: id }).then(function (r) {
        b.textContent = old; if (r.status !== 200) { if (win) win.close(); return; }
        var blob = fileBlob(r.body);
        if (win) win.location.href = URL.createObjectURL(blob);
        else { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); var ext = (r.body.name.match(/\.[a-z0-9]+$/i) || [''])[0], dd = find(id) || {}; a.download = ((who.name || '') + ' - ' + (dd.titulo || r.body.name.replace(/\.[^.]+$/, ''))).replace(/[\\/:*?"<>|]+/g, ' ').trim() + ext; document.body.appendChild(a); a.click(); a.remove(); }
      }).catch(function () { b.textContent = old; if (win) win.close(); });
    } else if (b.dataset.ed) {
      var d = find(b.dataset.ed), f = $('xForm'); f.reset();
      f.id.value = d.id; f.categoria.value = d.categoria; f.titulo.value = d.titulo; f.institucion.value = d.institucion || ''; f.fecha.value = d.fecha || ''; f.vigencia.value = d.vigencia || ''; f.enlace.value = d.enlace || ''; f.notas.value = d.notas || '';
      $('xLeg').textContent = 'Editar documento'; $('xFileHint').textContent = 'Déjalo vacío para conservar el archivo actual (' + (d.archivo || 'sin archivo') + ').'; f.hidden = false; f.titulo.focus();
    } else if (b.dataset.del) {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '¿Seguro?'; b.classList.add('warn'); return; }
      call('/exp/delete', { id: b.dataset.del }).then(function () { items = items.filter(function (x) { return x.id !== b.dataset.del; }); render(); });
    }
  });
  $('xList').addEventListener('change', function (e) {
    var t = e.target; if (!t.dataset.rv) return;
    var d = find(t.dataset.rv), it = fields(d); it.revisado = t.checked;
    call('/exp/save', { item: it }).then(function (r) { if (r.status === 200) { items[items.indexOf(d)] = r.body.item; render(); } else t.checked = !t.checked; });
  });
  var f = $('xForm');
  $('xNew').addEventListener('click', function () { f.reset(); f.id.value = ''; $('xLeg').textContent = 'Nuevo documento'; $('xFileHint').textContent = 'PDF o foto, máx. 6 MB. Para un artículo puedes poner solo el enlace o DOI.'; f.hidden = false; f.titulo.focus(); });
  $('xCancel').addEventListener('click', function () { f.hidden = true; });
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = $('xMsg'), file = f.file.files[0], item = { id: f.id.value || undefined, categoria: f.categoria.value, titulo: f.titulo.value.trim(), institucion: f.institucion.value.trim(), fecha: f.fecha.value, vigencia: f.vigencia.value, enlace: f.enlace.value.trim(), notas: f.notas.value.trim() };
    if (!item.titulo) { msg.textContent = 'Ponle un nombre al documento (por ejemplo: INE Yair).'; return; }
    if (!item.id && !file && !item.enlace) { msg.textContent = 'Elige el archivo o pon un enlace.'; return; }
    msg.textContent = 'Guardando...';
    (file ? readFile(file) : Promise.resolve(null)).then(function (fl) { return call('/exp/save', { item: item, file: fl }); }).then(function (r) {
      if (r.status !== 200) throw new Error(r.body && r.body.error);
      var i = items.findIndex(function (x) { return x.id === r.body.item.id; }); if (i >= 0) items[i] = r.body.item; else items.push(r.body.item);
      f.hidden = true; msg.textContent = 'Guardado.'; render();
    }).catch(function (err) { msg.textContent = /pesa|Elige/.test(err.message) ? err.message : 'No se pudo guardar. Revisa el archivo (PDF o foto, máx. 6 MB).'; });
  });
  $('xPerfil').addEventListener('submit', function (e) {
    e.preventDefault(); var p = {}, fm = $('xPerfil');
    ['nombre', 'puesto', 'correo', 'telefono', 'ingreso', 'curp', 'rfc', 'emergenciaNombre', 'emergenciaTel'].forEach(function (k) { p[k] = fm[k].value; });
    $('xPMsg').textContent = 'Guardando...';
    call('/exp/perfil/save', { perfil: p }).then(function (r) { $('xPMsg').textContent = r.status === 200 ? 'Datos guardados.' : 'No se pudo guardar.'; }).catch(function () {});
  });
})();
