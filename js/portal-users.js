// Administración del portal: usuarios, accesos por módulo, rol en el laboratorio y contraseñas.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var MODN = { calidad: 'Calidad', laboratorio: 'Laboratorio', yoce: 'Predictor YOCE', administracion: 'Administración', asesorias: 'Asesorías', cultivo: 'Cultivo', qc: 'QC CAR-T', cart: 'CAR-T vector', expediente: 'Expediente' };
  var LABN = { recepcion: 'Recepción', quimico: 'Químico analista', responsable: 'Responsable sanitario' };
  var users = [], editing = null;
  function call(p, b) { return window.YCT.call(p, b).then(function (r) { if (r.status === 401) { window.YCT.expired(); throw new Error('sesion'); } return r; }); }
  document.addEventListener('yct:open', function (e) { if (e.detail === 'usuarios') load(); });
  function load() { call('/users/list').then(function (r) { if (r.status === 200) { users = r.body.users; render(); } }); }
  function render() {
    var me = (window.YCT.profile() || {}).user;
    $('uRows').innerHTML = users.slice().sort(function (a, b) { return (b.active - a.active) || a.user.localeCompare(b.user); }).map(function (u) {
      var acc = u.modules.map(function (m) { return '<span class="pill">' + esc(MODN[m] || m) + (m === 'laboratorio' && u.labRole ? ' · ' + esc(LABN[u.labRole]) : '') + '</span>'; }).join(' ') + (u.admin ? ' <span class="pill ok">Administrador</span>' : '');
      return '<tr' + (u.active ? '' : ' class="off"') + '><td><b>' + esc(u.user) + '</b>' + (u.user === me ? '<small> (tú)</small>' : '') + '</td><td>' + esc(u.name) + (u.role ? '<small>' + esc(u.role) + '</small>' : '') + '</td><td class="acc">' + (acc || '<span class="pill warn">Sin acceso</span>') + '</td><td>' + (u.active ? '<span class="pill ok">Activo</span>' : '<span class="pill">Desactivado</span>') + '</td>' +
        '<td class="acts"><button type="button" data-edit="' + esc(u.user) + '">Editar</button>' + (u.user !== me ? '<button type="button" data-tog="' + esc(u.user) + '">' + (u.active ? 'Desactivar' : 'Activar') + '</button>' + (u.fromFile ? '' : '<button type="button" data-del="' + esc(u.user) + '">Eliminar</button>') : '') + '</td></tr>';
    }).join('');
  }
  var f = $('uForm');
  function syncLab() { $('uLabRole').hidden = !f.querySelector('input[name=mod][value=laboratorio]').checked; }
  f.addEventListener('change', syncLab);
  function openForm(u) {
    editing = u; f.reset(); f.hidden = false; $('uMsg').textContent = '';
    $('uLegend').textContent = u ? 'Editar a ' + u.name : 'Nuevo usuario';
    f.user.value = u ? u.user : ''; f.user.readOnly = !!u;
    f.name.value = u ? u.name : ''; f.role.value = u ? u.role : '';
    $('uPwHint').textContent = u ? 'déjala vacía para no cambiarla' : 'mínimo 8 caracteres';
    [].forEach.call(f.querySelectorAll('input[name=mod]'), function (c) { c.checked = !!u && u.modules.indexOf(c.value) >= 0; });
    f.labRole.value = (u && u.labRole) || 'recepcion';
    f.admin.checked = !!(u && u.admin); f.active.checked = !u || u.active;
    syncLab(); (u ? f.name : f.user).focus(); f.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  $('uNew').addEventListener('click', function () { openForm(null); });
  $('uCancel').addEventListener('click', function () { f.hidden = true; });
  $('uGen').addEventListener('click', function () {
    var a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(10));
    f.password.value = [].map.call(b, function (x) { return a[x % a.length]; }).join('');
  });
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var mods = [].filter.call(f.querySelectorAll('input[name=mod]'), function (c) { return c.checked; }).map(function (c) { return c.value; });
    var d = { user: f.user.value.trim().toLowerCase(), name: f.name.value.trim(), role: f.role.value.trim(), password: f.password.value, modules: mods, labRole: mods.indexOf('laboratorio') >= 0 ? f.labRole.value : null, admin: f.admin.checked, active: f.active.checked };
    var msg = $('uMsg');
    if (!/^[a-z0-9._-]{3,30}$/.test(d.user)) { msg.textContent = 'El usuario debe tener de 3 a 30 letras o números, sin espacios.'; return; }
    if (!d.name) { msg.textContent = 'Escribe el nombre.'; return; }
    if (!editing && d.password.length < 8) { msg.textContent = 'La contraseña debe tener al menos 8 caracteres.'; return; }
    if (d.password && d.password.length < 8) { msg.textContent = 'La contraseña debe tener al menos 8 caracteres.'; return; }
    msg.textContent = 'Guardando...';
    call('/users/save', { nuevo: !editing, user: d }).then(function (r) {
      if (r.status === 409) { msg.textContent = 'Ese usuario ya existe.'; return; }
      if (r.status !== 200) { msg.textContent = 'No se pudo guardar.'; return; }
      f.hidden = true;
      msg.textContent = d.password ? 'Guardado. Entrega al usuario: ' + d.user + ' / ' + d.password : 'Guardado.';
      load();
    });
  });
  $('uRows').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.edit) openForm(users.filter(function (u) { return u.user === b.dataset.edit; })[0]);
    else if (b.dataset.tog) {
      var u = users.filter(function (x) { return x.user === b.dataset.tog; })[0];
      call('/users/save', { user: Object.assign({}, u, { active: !u.active, password: '' }) }).then(load);
    } else if (b.dataset.del) {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '¿Seguro?'; b.classList.add('warn'); return; }
      call('/users/delete', { user: b.dataset.del }).then(load);
    }
  });

  // Cambiar mi contraseña (cualquier usuario)
  var dlg = $('pwDlg');
  $('myPw').addEventListener('click', function () { $('pwForm').reset(); $('pwMsg').textContent = ''; dlg.hidden = false; $('pwA').focus(); });
  $('pwCancel').addEventListener('click', function () { dlg.hidden = true; });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.hidden = true; });
  $('pwForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var a = $('pwA').value, n = $('pwN').value, msg = $('pwMsg');
    if (n.length < 8) { msg.textContent = 'La nueva contraseña debe tener al menos 8 caracteres.'; return; }
    if (n !== $('pwN2').value) { msg.textContent = 'Las contraseñas nuevas no coinciden.'; return; }
    msg.textContent = 'Guardando...';
    call('/auth/password', { actual: a, nueva: n }).then(function (r) {
      if (r.status === 403) { msg.textContent = 'La contraseña actual no es correcta.'; return; }
      if (r.status !== 200) { msg.textContent = 'No se pudo cambiar.'; return; }
      window.YCT.setSession(r.body.token, r.body.profile);
      msg.textContent = 'Listo, contraseña cambiada.'; setTimeout(function () { dlg.hidden = true; }, 1200);
    }).catch(function () { msg.textContent = 'Sin conexión.'; });
  });
})();
