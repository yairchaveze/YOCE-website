// Sistema del laboratorio en el portal: recepción, lista de trabajo, captura, validación e impresión.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var money = function (n) { return '$' + (+n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var R = function () { return window.YCTLabReport; };
  var today = function () { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  var CAT = [], LAB = {}, ROL = '', loaded = false, pac = null, cur = null, curPac = null;
  var ESTADO = { registrada: 'Registrada', en_proceso: 'Muestra tomada', capturada: 'Por validar', validada: 'Validada', cancelada: 'Cancelada' };
  var ROLN = { recepcion: 'Recepción', quimico: 'Químico analista', responsable: 'Responsable sanitario' };
  function call(p, b) { return window.YCT.call(p, b).then(function (r) { if (r.status === 401) { window.YCT.expired(); throw new Error('sesion'); } return r; }); }
  var can = function (op) { return ({ recepcion: ['ord/save', 'pac/save', 'ord/muestra', 'ord/pago', 'ord/cancelar'], quimico: ['ord/muestra', 'ord/resultados'], responsable: ['ord/save', 'pac/save', 'ord/muestra', 'ord/pago', 'ord/cancelar', 'ord/resultados', 'ord/validar', 'ord/desvalidar'] }[ROL] || []).indexOf(op) >= 0; };

  document.addEventListener('yct:open', function (e) {
    if (e.detail !== 'laboratorio') return;
    if (!loaded) call('/lab/catalogo').then(function (r) {
      CAT = r.body.catalogo; LAB = r.body.lab; ROL = r.body.rol; loaded = true;
      $('labRol').textContent = ROLN[ROL] || ROL; renderEst(); applyRole(); searchPac('');
    });
    else loadWl();
  });
  function applyRole() {
    var recOk = can('ord/save');
    $('tb-rec').hidden = !recOk;
    if (!recOk) tab('wl');
  }
  // Pestañas
  function tab(t) {
    ['rec', 'wl', 'ord'].forEach(function (o) { $('tb-' + o).setAttribute('aria-selected', o === t); $('p-' + o).hidden = o !== t; });
    if (t === 'wl') loadWl();
  }
  ['rec', 'wl', 'ord'].forEach(function (t) { $('tb-' + t).addEventListener('click', function () { tab(t); }); });

  // ── Recepción: paciente ──
  var sTimer = 0;
  $('pacQ').addEventListener('input', function () { clearTimeout(sTimer); var q = this.value; sTimer = setTimeout(function () { searchPac(q); }, 250); });
  function searchPac(q) {
    call('/lab/pac/search', { q: q }).then(function (r) {
      var list = r.body.pacientes || [];
      $('pacList').innerHTML = list.length ? list.map(function (p) {
        return '<li><button type="button" data-pac="' + esc(p.id) + '"><b>' + esc([p.nombre, p.ap, p.am].join(' ')) + '</b><small>' + esc(R().edad(p.nac)) + ' · ' + (p.sexo === 'F' ? 'F' : 'M') + (p.tel ? ' · ' + esc(p.tel) : '') + '</small></button></li>';
      }).join('') : '<li class="empty">' + (q ? 'Sin coincidencias. Registra un paciente nuevo.' : 'Busca a un paciente o registra uno nuevo.') + '</li>';
    });
  }
  $('pacList').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-pac]'); if (!b) return;
    call('/lab/pac/get', { id: b.dataset.pac }).then(function (r) { if (r.status === 200) selectPac(r.body.paciente); });
  });
  var pf = $('pacForm');
  $('pacNew').addEventListener('click', function () { pf.reset(); pf.dataset.id = ''; pf.hidden = false; $('pacSel').hidden = true; var q = $('pacQ').value.trim().split(/\s+/); if (q[0]) pf.nombre.value = q[0]; if (q[1]) pf.ap.value = q[1]; if (q[2]) pf.am.value = q[2]; pf.nombre.focus(); });
  $('pacCancel').addEventListener('click', function () { pf.hidden = true; if (pac) $('pacSel').hidden = false; });
  pf.addEventListener('submit', function (e) {
    e.preventDefault();
    var p = {}; ['nombre', 'ap', 'am', 'nac', 'sexo', 'tel', 'email', 'expediente', 'calle', 'colonia', 'municipio', 'estado'].forEach(function (k) { p[k] = pf[k].value.trim(); });
    if (pf.dataset.id) p.id = pf.dataset.id;
    p.nombre = p.nombre.toUpperCase(); p.ap = p.ap.toUpperCase(); p.am = p.am.toUpperCase();
    if (!p.nombre || !p.ap || !p.nac) { $('pacMsg').textContent = 'Completa nombre, apellido paterno y fecha de nacimiento.'; return; }
    $('pacMsg').textContent = 'Guardando...';
    call('/lab/pac/save', { paciente: p }).then(function (r) {
      if (r.status !== 200) { $('pacMsg').textContent = 'No se pudo guardar. Revisa los datos.'; return; }
      $('pacMsg').textContent = ''; pf.hidden = true; selectPac(r.body.paciente);
    });
  });
  function selectPac(p) {
    pac = p;
    $('pacSel').hidden = false; pf.hidden = true;
    $('pacSel').innerHTML = '<div><span class="kick">Paciente seleccionado</span><b>' + esc([p.nombre, p.ap, p.am].join(' ')) + '</b><small>' + esc(R().edad(p.nac)) + ' · ' + (p.sexo === 'F' ? 'Femenino' : 'Masculino') + ' · nac. ' + esc(R().dt(p.nac + 'T12:00:00', false)) + (p.tel ? ' · ' + esc(p.tel) : '') + '</small></div><button type="button" class="btn btn--quiet" id="pacEdit">Editar</button>';
    $('pacEdit').addEventListener('click', function () {
      pf.hidden = false; $('pacSel').hidden = true; pf.dataset.id = p.id;
      ['nombre', 'ap', 'am', 'nac', 'sexo', 'tel', 'email', 'expediente', 'calle', 'colonia', 'municipio', 'estado'].forEach(function (k) { pf[k].value = p[k] || ''; });
    });
    $('recibo').hidden = true; $('ordForm').hidden = false;
  }

  // ── Recepción: orden ──
  function renderEst() {
    $('estList').innerHTML = CAT.map(function (c) {
      return '<label class="est"><input type="checkbox" value="' + esc(c.code) + '"><span><b>' + esc(c.nombre) + '</b><small>' + esc(c.code) + ' · ' + esc(c.muestra) + (c.ayuno ? ' · requiere ayuno' : '') + '</small></span></label>';
    }).join('');
  }
  $('estList').addEventListener('change', function () {
    var sel = [].slice.call($('estList').querySelectorAll('input:checked')).map(function (i) { return i.value; });
    var t = sel.reduce(function (s, c) { var x = CAT.filter(function (k) { return k.code === c; })[0]; return s + (x && x.precio || 0); }, 0);
    if (t) $('ordForm').total.value = t.toFixed(2);
    if (sel.some(function (c) { var x = CAT.filter(function (k) { return k.code === c; })[0]; return x && x.ayuno; }) && !$('ordForm').ayuno.value) $('ordForm').ayuno.value = 'Sí, 8 h o más';
  });
  $('ordForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = this, msg = $('ordMsg');
    if (!pac) { msg.textContent = 'Primero selecciona o registra al paciente.'; return; }
    var est = [].slice.call($('estList').querySelectorAll('input:checked')).map(function (i) { return i.value; });
    if (!est.length) { msg.textContent = 'Elige al menos un estudio.'; return; }
    msg.textContent = 'Registrando...'; $('ordGo').disabled = true;
    call('/lab/ord/save', { pacienteId: pac.id, estudios: est, medico: f.medico.value.trim(), procedencia: f.procedencia.value, ayuno: f.ayuno.value, total: f.total.value, metodoPago: f.metodoPago.value, pagado: f.pagado.checked, urgente: f.urgente.checked, notas: f.notas.value.trim() })
      .then(function (r) {
        $('ordGo').disabled = false;
        if (r.status !== 200) { msg.textContent = 'No se pudo registrar la orden.'; return; }
        msg.textContent = ''; showRecibo(r.body.orden, pac);
        f.reset(); f.pagado.checked = true; [].forEach.call($('estList').querySelectorAll('input'), function (i) { i.checked = false; });
      }).catch(function () { $('ordGo').disabled = false; msg.textContent = 'Sin conexión.'; });
  });
  function estNames(codes) { return codes.map(function (c) { var x = CAT.filter(function (k) { return k.code === c; })[0]; return x ? x.nombre : c; }); }
  function showRecibo(o, p) {
    var r = $('recibo');
    r.hidden = false; $('ordForm').hidden = true;
    r.innerHTML = '<div class="rb-top"><span class="kick">Orden registrada</span><p class="rb-folio">' + esc(o.folio) + '</p></div>' +
      '<dl class="rb-dl"><div><dt>Paciente</dt><dd>' + esc(o.paciente) + '</dd></div><div><dt>Clave de consulta</dt><dd class="rb-clave">' + esc(o.clave) + '</dd></div><div><dt>Estudios</dt><dd>' + esc(estNames(o.estudios).join(', ')) + '</dd></div><div><dt>Total</dt><dd>' + money(o.total) + (o.pagado ? ' · pagado' : ' · pendiente') + '</dd></div></dl>' +
      '<p class="note">El paciente consulta sus resultados en <b>yocelltherapy.com/laboratorio</b> con su folio y clave.</p>' +
      '<div class="nf-act"><button type="button" class="btn" data-print="recibo">Imprimir recibo</button><button type="button" class="btn btn--quiet" data-print="etiquetas">Imprimir etiquetas</button><button type="button" class="btn btn--quiet" data-open="' + esc(o.folio) + '">Abrir orden</button><button type="button" class="btn btn--quiet" data-new="1">Nueva orden</button></div>';
    r.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.print === 'recibo') printRecibo(o, p);
      else if (b.dataset.print === 'etiquetas') printEtiquetas(o, p);
      else if (b.dataset.open) openOrd(b.dataset.open);
      else if (b.dataset.new) { r.hidden = true; $('ordForm').hidden = false; pac = null; $('pacSel').hidden = true; $('pacQ').value = ''; searchPac(''); $('pacQ').focus(); }
    };
  }

  // ── Impresión de recibo y etiquetas ──
  function printBox(html, pageCss) {
    var box = document.getElementById('labReportPrint');
    if (!box) { box = document.createElement('div'); box.id = 'labReportPrint'; document.body.appendChild(box); }
    box.innerHTML = html;
    var qms = document.getElementById('pageBoxes'); if (qms) qms.textContent = '';
    var st = document.getElementById('labReportPage');
    if (!st) { st = document.createElement('style'); st.id = 'labReportPage'; document.head.appendChild(st); }
    st.textContent = '@media print { ' + pageCss + ' }';
    document.body.classList.add('printing-report');
    var done = function () { document.body.classList.remove('printing-report'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(function () { window.print(); setTimeout(done, 1500); }, 60);
  }
  function printRecibo(o, p) {
    var ind = o.estudios.map(function (c) { var x = CAT.filter(function (k) { return k.code === c; })[0]; return x && x.ayuno ? '<li>' + esc(x.nombre) + ': ayuno de 8 horas.</li>' : ''; }).join('');
    printBox('<div class="ticket"><p class="tk-mark">Yo<b>Cell</b>Therapy</p><p class="tk-sub">LABORATORIO</p><p class="tk-small">' + esc(LAB.direccion) + '</p><hr>' +
      '<p class="tk-big">' + esc(o.folio) + '</p><p>' + esc(R().dt(o.fecha)) + '</p><hr>' +
      '<p><b>' + esc(o.paciente) + '</b></p><p class="tk-small">Médico: ' + esc(o.medico) + '</p><ul>' + estNames(o.estudios).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' +
      '<p class="tk-tot">Total ' + money(o.total) + (o.pagado ? ' · PAGADO' + (o.metodoPago ? ' (' + esc(o.metodoPago) + ')' : '') : ' · PENDIENTE') + '</p><hr>' +
      '<p class="tk-small">Consulta tus resultados en</p><p><b>yocelltherapy.com/laboratorio</b></p><p class="tk-small">Folio <b>' + esc(o.folio) + '</b> · Clave <b>' + esc(o.clave) + '</b></p>' +
      (ind ? '<hr><ul class="tk-small">' + ind + '</ul>' : '') + '<hr><p class="tk-small">' + esc(LAB.contacto) + '</p></div>',
      '@page { size: 80mm auto; margin: 4mm; }');
  }
  function printEtiquetas(o, p) {
    var tubos = {}; o.estudios.forEach(function (c) { var x = CAT.filter(function (k) { return k.code === c; })[0]; if (!x) return; (tubos[x.tubo] = tubos[x.tubo] || []).push(c); });
    var html = Object.keys(tubos).map(function (t) {
      return '<div class="etq"><p class="e-name">' + esc(o.paciente) + '</p><p class="e-folio">' + esc(o.folio) + '</p><p class="e-meta">' + esc(R().edad(p.nac, o.fecha)) + ' · ' + (p.sexo === 'F' ? 'F' : 'M') + ' · ' + esc(R().dt(o.fecha, false)) + '</p><p class="e-est">' + esc(tubos[t].join(' · ')) + ' <span>' + esc(t.toUpperCase()) + '</span></p></div>';
    }).join('');
    printBox(html, '@page { size: 50mm 25mm; margin: 0; }');
  }

  // ── Lista de trabajo ──
  $('wlDate').value = today();
  ['wlDate', 'wlSt'].forEach(function (id) { $(id).addEventListener('change', loadWl); });
  var qTimer = 0; $('wlQ').addEventListener('input', function () { clearTimeout(qTimer); qTimer = setTimeout(loadWl, 300); });
  $('wlRefresh').addEventListener('click', loadWl);
  function loadWl() {
    if (!loaded) return;
    var q = $('wlQ').value.trim();
    call('/lab/ord/list', { fecha: q ? '' : $('wlDate').value, estado: $('wlSt').value, q: q }).then(function (r) {
      var list = r.body.ordenes || [];
      $('wlEmpty').hidden = list.length > 0;
      var cnt = {}; list.forEach(function (o) { cnt[o.estado] = (cnt[o.estado] || 0) + 1; });
      $('wlSum').innerHTML = ['registrada', 'en_proceso', 'capturada', 'validada'].map(function (k) { return '<span class="pill' + (k === 'validada' ? ' ok' : '') + '">' + ESTADO[k] + ': ' + (cnt[k] || 0) + '</span>'; }).join('');
      $('wlRows').innerHTML = list.map(function (o) {
        var act = o.estado === 'registrada' ? 'Tomar muestra' : o.estado === 'en_proceso' ? 'Capturar' : o.estado === 'capturada' ? (ROL === 'responsable' ? 'Validar' : 'Revisar') : o.estado === 'validada' ? 'Imprimir' : 'Ver';
        return '<tr' + (o.urgente ? ' class="urg"' : '') + '><td><b>' + esc(o.folio) + '</b>' + (o.urgente ? '<small class="u">URGENTE</small>' : '') + '</td><td>' + esc(R().dt(o.fecha).slice(11)) + '</td><td>' + esc(o.paciente) + '</td><td>' + esc(o.estudios.join(', ')) + '</td><td><span class="pill st-' + esc(o.estado) + '">' + esc(ESTADO[o.estado] || o.estado) + '</span></td><td>' + (o.pagado ? '<span class="pill ok">Pagado</span>' : '<span class="pill warn">Pendiente</span>') + '</td><td class="acts"><button type="button" data-open="' + esc(o.folio) + '">' + act + '</button></td></tr>';
      }).join('');
    });
  }
  $('wlRows').addEventListener('click', function (e) { var b = e.target.closest('button[data-open]'); if (b) openOrd(b.dataset.open); });

  // ── Orden: muestra, captura, validación e impresión ──
  function openOrd(folio) {
    call('/lab/ord/get', { folio: folio }).then(function (r) {
      if (r.status !== 200) return;
      cur = r.body.orden; curPac = r.body.paciente; $('tb-ord').hidden = false; tab('ord'); renderOrd();
    });
  }
  function reportData() { return { lab: LAB, orden: cur, paciente: { nombre: cur.paciente, nac: curPac.nac, sexo: curPac.sexo, expediente: curPac.expediente }, catalogo: CAT.filter(function (c) { return cur.estudios.indexOf(c.code) >= 0; }) }; }
  function renderOrd() {
    var o = cur, p = curPac, editable = o.estado !== 'validada' && o.estado !== 'cancelada' && can('ord/resultados');
    $('ordHead').innerHTML = '<div><span class="kick">Orden ' + esc(o.folio) + (o.urgente ? ' · URGENTE' : '') + '</span><h3>' + esc(o.paciente) + '</h3><p>' + esc(R().edad(p.nac, o.fecha)) + ' · ' + (p.sexo === 'F' ? 'Femenino' : 'Masculino') + ' · Médico: ' + esc(o.medico) + ' · Registro ' + esc(R().dt(o.fecha)) + (o.toma ? ' · Toma ' + esc(R().dt(o.toma.fecha)) : '') + (o.ayuno ? ' · Ayuno: ' + esc(o.ayuno) : '') + '</p>' + (o.notas ? '<p class="note">Notas: ' + esc(o.notas) + '</p>' : '') + '</div><span class="pill st-' + esc(o.estado) + '">' + esc(ESTADO[o.estado]) + '</span>';
    var a = [];
    if (o.estado === 'registrada' && can('ord/muestra')) a.push('<button type="button" class="btn" data-a="muestra">Registrar toma de muestra</button>');
    if (o.estado !== 'cancelada') a.push('<button type="button" class="btn ' + (o.estado === 'validada' ? '' : 'btn--quiet') + '" data-a="informe">' + (o.estado === 'validada' ? 'Imprimir informe' : 'Vista previa del informe') + '</button>');
    a.push('<button type="button" class="btn btn--quiet" data-a="recibo">Recibo</button><button type="button" class="btn btn--quiet" data-a="etiquetas">Etiquetas</button>');
    if (!o.pagado && can('ord/pago')) a.push('<button type="button" class="btn btn--quiet" data-a="pago">Marcar pagado</button>');
    if (o.estado !== 'validada' && o.estado !== 'cancelada' && can('ord/cancelar')) a.push('<button type="button" class="btn btn--quiet danger" data-a="cancelar">Cancelar orden</button>');
    $('ordActs').innerHTML = a.join('') + '<span class="msg" id="ordActMsg" role="status" aria-live="polite"></span>';
    // Captura
    var html = o.estudios.map(function (code) {
      var est = CAT.filter(function (c) { return c.code === code; })[0], res = (o.resultados || {})[code] || {}, last = null;
      var rows = est.params.map(function (pa) {
        var g = pa.grupo && pa.grupo !== last ? '<tr class="cg"><td colspan="4">' + esc(pa.grupo) + '</td></tr>' : ''; last = pa.grupo || last;
        var v = res[pa.k] != null ? res[pa.k] : (pa.tipo === 'texto' && editable ? (pa.def || '') : '');
        var inp = pa.tipo === 'texto' ? '<input name="' + code + '.' + pa.k + '" value="' + esc(v) + '" list="dl-' + pa.k + '"' + (editable ? '' : ' disabled') + '>' : '<input name="' + code + '.' + pa.k + '" value="' + esc(v) + '" inputmode="decimal"' + (editable ? '' : ' disabled') + '>';
        var f = v !== '' ? R().flag(pa, v, p.sexo) : '';
        return g + '<tr><td>' + esc(pa.n) + '</td><td class="cv">' + inp + '</td><td class="cf" data-f="' + code + '.' + pa.k + '">' + esc(f) + '</td><td class="cr">' + esc(pa.u || '') + ' <small>' + esc(R().refText(pa, p.sexo)) + '</small></td></tr>';
      }).join('');
      return '<fieldset class="cap-est"><legend>' + esc(est.nombre) + ' <small>' + esc(est.muestra) + '</small></legend><table><thead><tr><th>Parámetro</th><th>Resultado</th><th></th><th>Unidades y referencia</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<label class="obs">Observaciones<input name="' + code + '._obs" value="' + esc(res._obs || '') + '"' + (editable ? '' : ' disabled') + '></label></fieldset>';
    }).join('');
    var dls = '<datalist id="dl-prot"><option>Negativo</option><option>Trazas</option><option>+</option><option>++</option><option>+++</option></datalist>' +
      ['gluo', 'cet', 'bil', 'sang', 'nit', 'este'].map(function (k) { return '<datalist id="dl-' + k + '"><option>Negativo</option><option>Trazas</option><option>Positivo +</option><option>Positivo ++</option><option>Positivo +++</option></datalist>'; }).join('') +
      '<datalist id="dl-color"><option>Amarillo</option><option>Amarillo claro</option><option>Amarillo intenso</option><option>Ámbar</option><option>Rojizo</option></datalist><datalist id="dl-aspecto"><option>Transparente</option><option>Ligeramente turbio</option><option>Turbio</option></datalist><datalist id="dl-uro"><option>Normal</option><option>Aumentado</option></datalist>' +
      ['epi', 'bact'].map(function (k) { return '<datalist id="dl-' + k + '"><option>Escasas</option><option>Moderadas</option><option>Abundantes</option></datalist>'; }).join('') +
      ['cil', 'cri', 'lev'].map(function (k) { return '<datalist id="dl-' + k + '"><option>No se observan</option><option>Escasos</option><option>Moderados</option><option>Abundantes</option></datalist>'; }).join('');
    var bottom = '';
    if (editable) bottom += '<div class="nf-act"><button class="btn" type="submit">Guardar resultados</button><span class="msg" id="capMsg" role="status" aria-live="polite"></span></div>';
    if (o.estado === 'capturada' && can('ord/validar')) bottom += '<div class="val-box"><div><span class="kick">Validación</span><p>Revisa los resultados guardados. Para liberarlos al paciente escribe tu contraseña.</p></div><label>Tu contraseña<input type="password" id="valPw" autocomplete="current-password"></label><button type="button" class="btn" data-v="validar">Validar y liberar</button><span class="msg" id="valMsg" role="status" aria-live="polite"></span></div>';
    if (o.estado === 'validada') bottom += '<p class="note">Validado por ' + esc(o.validacion.nombre) + ' el ' + esc(R().dt(o.validacion.fecha)) + '.</p>' + (can('ord/desvalidar') ? '<details class="val-box fix"><summary>Corregir resultados (quitar validación)</summary><label>Motivo de la corrección<input id="fixWhy" autocomplete="off"></label><label>Tu contraseña<input type="password" id="fixPw" autocomplete="current-password"></label><button type="button" class="btn btn--quiet" data-v="desvalidar">Quitar validación</button><span class="msg" id="fixMsg" role="status" aria-live="polite"></span></details>' : '');
    $('capForm').innerHTML = html + dls + bottom;
    $('ordHistList').innerHTML = (o.historial || []).map(function (h) { return '<li>' + esc(R().dt(h.t)) + ' · ' + esc(h.accion) + ' · ' + esc(h.u) + (h.motivo ? ' · ' + esc(h.motivo) : '') + '</li>'; }).join('');
  }
  $('capForm').addEventListener('input', function (e) {
    var i = e.target; if (!i.name || i.name.indexOf('.') < 0) return;
    var parts = i.name.split('.'), est = CAT.filter(function (c) { return c.code === parts[0]; })[0]; if (!est) return;
    var pa = est.params.filter(function (x) { return x.k === parts[1]; })[0]; if (!pa) return;
    var cell = $('capForm').querySelector('[data-f="' + i.name + '"]'); if (cell) cell.textContent = i.value ? R().flag(pa, i.value, curPac.sexo) : '';
  });
  $('capForm').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-v]'); if (!b) return;
    if (b.dataset.v === 'validar') {
      var pw = $('valPw').value; if (!pw) { $('valMsg').textContent = 'Escribe tu contraseña.'; return; }
      $('valMsg').textContent = 'Validando...';
      call('/lab/ord/validar', { folio: cur.folio, password: pw }).then(function (r) {
        if (r.status === 403) { $('valMsg').textContent = 'Contraseña incorrecta.'; return; }
        if (r.status !== 200) { $('valMsg').textContent = 'Primero guarda los resultados.'; return; }
        cur = r.body.orden; renderOrd(); $('ordActMsg').textContent = 'Validado. Ya puedes imprimir el informe y el paciente puede consultarlo.';
      });
    } else if (b.dataset.v === 'desvalidar') {
      var why = $('fixWhy').value.trim(), pw2 = $('fixPw').value;
      if (!why || !pw2) { $('fixMsg').textContent = 'Escribe el motivo y tu contraseña.'; return; }
      call('/lab/ord/desvalidar', { folio: cur.folio, motivo: why, password: pw2 }).then(function (r) {
        if (r.status === 403) { $('fixMsg').textContent = 'Contraseña incorrecta.'; return; }
        if (r.status !== 200) { $('fixMsg').textContent = 'No se pudo.'; return; }
        cur = r.body.orden; renderOrd(); $('ordActMsg').textContent = 'Validación retirada. Corrige, guarda y vuelve a validar.';
      });
    }
  });
  $('capForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var res = {};
    [].forEach.call(this.querySelectorAll('input[name]'), function (i) { var p = i.name.split('.'); (res[p[0]] = res[p[0]] || {})[p[1]] = i.value.trim(); });
    $('capMsg').textContent = 'Guardando...';
    call('/lab/ord/resultados', { folio: cur.folio, resultados: res }).then(function (r) {
      if (r.status !== 200) { $('capMsg').textContent = 'No se pudo guardar.'; return; }
      cur = r.body.orden; renderOrd(); $('ordActMsg').textContent = 'Resultados guardados. ' + (ROL === 'responsable' ? 'Revisa y valida abajo con tu contraseña.' : 'Quedan pendientes de validación.'); var vb = $('valPw'); if (vb) { vb.scrollIntoView({ behavior: 'smooth', block: 'center' }); vb.focus({ preventScroll: true }); }
    });
  });
  $('ordActs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-a]'); if (!b) return;
    var a = b.dataset.a, msg = $('ordActMsg');
    var after = function (r) { if (r.status === 200) { cur = r.body.orden; renderOrd(); } else msg.textContent = 'No se pudo completar la acción.'; };
    if (a === 'muestra') call('/lab/ord/muestra', { folio: cur.folio }).then(after);
    else if (a === 'cancelar') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '¿Cancelar orden?'; return; }
      call('/lab/ord/cancelar', { folio: cur.folio, motivo: 'Cancelada en recepción' }).then(after);
    } else if (a === 'pago') call('/lab/ord/pago', { folio: cur.folio, pagado: true, total: cur.total, metodoPago: cur.metodoPago || 'Efectivo' }).then(after);
    else if (a === 'informe') R().print(reportData(), { clave: cur.clave });
    else if (a === 'recibo') printRecibo(cur, curPac);
    else if (a === 'etiquetas') printEtiquetas(cur, curPac);
  });
})();
