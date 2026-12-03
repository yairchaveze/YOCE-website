// Predictor YOCE v6 en el portal: calcular, guardar casos, cerrar con lo real, validar y reentrenar.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var Y = window.YOCEMath;
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var f1 = function (v) { return v == null || isNaN(v) ? '—' : (+v).toFixed(1); };
  var f2 = function (v) { return v == null || isNaN(v) ? '—' : (+v).toFixed(2); };
  var TIPO = { ALO: 'Alogénico', HAPLO: 'Alogénico', AUTO: 'Autólogo' };
  var model = null, cases = [], last = null, closing = null, loaded = false;
  function call(p, b) { return window.YCT.call(p, b).then(function (r) { if (r.status === 401) { window.YCT.expired(); throw new Error('sesion'); } return r; }); }
  var isAdmin = function () { return !!(window.YCT.profile() || {}).admin; };

  // pestañas
  var TABS = ['ycalc', 'ycases', 'yval'];
  function tab(t) {
    TABS.forEach(function (o) { $('tb-' + o).setAttribute('aria-selected', o === t); $('p-' + o).hidden = o !== t; });
    if (t === 'ycases') loadCases();
    if (t === 'yval') loadStats();
  }
  TABS.forEach(function (t) { $('tb-' + t).addEventListener('click', function () { tab(t); }); });

  document.addEventListener('yct:open', function (e) {
    if (e.detail !== 'yoce') return;
    if (!loaded) loadModel();
    tab('ycalc'); draft();
  });
  // datos que vienen del predictor público (misma página, sessionStorage)
  function draft() {
    var d; try { d = JSON.parse(sessionStorage.getItem('yoceDraft') || 'null'); sessionStorage.removeItem('yoceDraft'); } catch (e) { d = null; }
    if (!d) return;
    var set = function (k, v) { if (F[k] && v != null) F[k].value = v; };
    set('folio', d.folio); set('tipo', d.tipo === 'HAPLO' ? 'ALO' : d.tipo); $('yDxL').hidden = F.tipo.value !== 'AUTO'; set('dx_grupo', d.dx_grupo); set('rec', d.rec);
    set('acceso', d.acceso); set('plx', d.plx > 0 ? '0.24' : '0');
    ['cd34', 'volemia', 'peso_don', 'peso_rec', 'wbc', 'hto', 'plt', 'linf', 'mono'].forEach(function (k) { set(k, d[k]); });
    $('yMsg').textContent = 'Datos traídos del predictor. ' + (d.folio ? 'Revisa y calcula para guardar.' : 'Escribe el folio, calcula y guarda.');
    var go = function () { if (!model) return setTimeout(go, 200); if (!F.folio.value.trim()) return; F.requestSubmit(); var r = $('yV'); if (r && d.V) { r.value = d.V; r.dispatchEvent(new Event('input')); } };
    go();
  }
  function loadModel() {
    return call('/yoce/model').then(function (r) {
      if (r.status !== 200) return;
      model = r.body.model; loaded = true; $('yVer').textContent = model.version;
    });
  }

  // ---- Calcular ----
  var F = $('yForm');
  F.tipo.addEventListener('change', function () { $('yDxL').hidden = F.tipo.value !== 'AUTO'; });
  function readX() {
    var g = function (k) { var v = F[k].value.trim(); return v === '' ? null : +v; };
    return { folio: F.folio.value.trim(), tipo: F.tipo.value, dx_grupo: F.tipo.value === 'AUTO' ? F.dx_grupo.value : null, rec: +F.rec.value,
      acceso: +F.acceso.value, plx: +F.plx.value, cd34: g('cd34'), volemia: g('volemia'), peso_don: g('peso_don'), peso_rec: g('peso_rec'),
      wbc: g('wbc'), linf: g('linf'), mono: g('mono'), mnc_pct: g('linf') != null || g('mono') != null ? (g('linf') || 0) + (g('mono') || 0) : null, hto: g('hto'), plt: g('plt') };
  }
  function check(x) {
    if (!x.folio) return 'Escribe el folio.';
    if (!(x.cd34 > 0)) return 'Falta la precuenta CD34+.';
    if (!(x.volemia >= 1000)) return 'Revisa la volemia (mL).';
    if (!(x.peso_don > 0) || !(x.peso_rec > 0)) return 'Faltan los pesos.';
    var r = x.volemia / x.peso_don;
    if (r < 40 || r > 110) return 'La volemia no cuadra con el peso del donador (' + Math.round(r) + ' mL/kg). ¿Se capturó la edad en el peso?';
    return '';
  }
  F.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!model) { $('yMsg').textContent = 'Cargando modelo...'; loadModel().then(function () { F.requestSubmit(); }); return; }
    var x = readX(), err = check(x); $('yMsg').textContent = err; if (err) return;
    last = { x: x, rec: Y.recommend(model, x) }; render(last.rec.V || 4);
  });

  function render(V) {
    var x = last.x, rec = last.rec, g = model.grupos[rec.grupo], M = rec.metas;
    var head;
    if (rec.estado === 'inalcanzable' || rec.estado === 'mala_movilizacion') {
      head = '<p class="y-big warn">No alcanza ' + M.minimo + ' ×10⁶/kg ni con ' + Y.VMAX + ' volemias</p><p>' + (rec.grupo === 'auto' ? 'Mala movilización: considerar plerixafor o una recolección adicional.' : 'Considerar plerixafor o una segunda recolección.') + '</p>';
    } else {
      var meta = rec.grupo === 'alo' ? '≥' + M.minimo : (rec.estado === 'preferible' ? '≥' + M.preferible + ' (preferible)' : '≥' + M.minimo + ' (mínimo; ≥' + M.preferible + ' no se alcanza)');
      head = '<p class="y-lbl">Procesar</p><p class="y-big">' + rec.V.toFixed(1) + ' <span>volemias</span></p><p>Para asegurar ' + meta + ' ×10⁶/kg con 90 % de probabilidad.</p>' +
        (rec.aviso_max ? '<p class="pill warn">Puede pasar de ' + M.maximo_sugerido + ' ×10⁶/kg: decisión médica (criopreservación)</p>' : '');
    }
    $('yRes').hidden = false;
    $('yRes').innerHTML = '<div class="y-card">' + head + '</div>' +
      '<div class="y-card"><div class="y-sl"><p>Escenario: <strong id="yVv"></strong> volemias</p><input type="range" id="yV" aria-label="Volemias a procesar" min="' + Y.VMIN + '" max="' + Y.VMAX + '" step="0.1" value="' + V.toFixed(1) + '"></div>' +
      '<div class="y-kpis"><div><span>Dosis esperada</span><b id="yK1"></b><small>×10⁶ CD34+/kg</small></div><div><span>Rango probable (P10–P90)</span><b id="yK2"></b><small>8 de cada 10 caen aquí</small></div><div><span>Sangre a procesar</span><b id="yK3"></b><small>mL</small></div></div>' +
      '<div class="nf-act"><button type="button" class="btn" id="ySave"></button><span class="msg" id="ySMsg" role="status" aria-live="polite"></span></div></div>' +
      '<p class="note">Modelo ' + esc(model.version) + ' · Optia IDL · eficiencia de colecta estimada con precuenta, biometría y volemias. Es una referencia: la decisión es del equipo clínico.</p>';
    var cur = V;
    var upd = function () {
      $('yVv').textContent = cur.toFixed(1);
      $('yK1').textContent = f1(Y.dose(g, x, cur, 'q50'));
      $('yK2').textContent = f1(Y.dose(g, x, cur, 'q10')) + ' – ' + f1(Y.dose(g, x, cur, 'q90'));
      $('yK3').textContent = Math.round(x.volemia * cur).toLocaleString('es-MX');
      $('ySave').textContent = 'Guardar caso con ' + cur.toFixed(1) + ' volemias';
    };
    upd();
    $('yV').addEventListener('input', function (e) { cur = +e.target.value; upd(); });
    $('ySave').addEventListener('click', function () { save(cur); });
    $('yRes').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function save(V) {
    var b = $('ySave'); b.disabled = true; $('ySMsg').textContent = 'Guardando...';
    call('/yoce/case/save', { x: last.x, V_plan: V }).then(function (r) {
      b.disabled = false;
      if (r.status !== 200) { $('ySMsg').textContent = r.body.error === 'datos' ? 'Revisa: ' + (r.body.campos || []).join(', ') : 'No se pudo guardar.'; return; }
      $('ySMsg').textContent = 'Guardado. Cuando termine la aféresis, regístralo en Casos.';
    });
  }

  // ---- Casos ----
  function loadCases() {
    call('/yoce/case/list').then(function (r) { if (r.status === 200) { cases = r.body.cases; renderCases(); } });
  }
  $('yFil').addEventListener('change', renderCases);
  function renderCases() {
    var fil = $('yFil').value;
    var list = cases.filter(function (c) { return fil === 'todos' || (fil === 'abiertos' ? !c.real : !!c.real); });
    $('yRows').innerHTML = list.map(function (c) {
      var p = c.pred || {}, re = c.real;
      var real = re ? '<b>' + f1(re.dose) + '</b> <small>(' + f2(re.V) + ' vol)</small>' + (re.excluir ? ' <span class="pill">no entrena</span>' : '') : '<span class="pill warn">Pendiente</span>';
      return '<tr><td>' + esc((c.creado || '').slice(0, 10)) + '</td><td><b>' + esc(c.x.folio) + '</b></td><td>' + esc(TIPO[c.x.tipo] || c.x.tipo) + (c.x.dx_grupo ? ' <small>' + esc(c.x.dx_grupo) + '</small>' : '') + '</td><td>' + f1(c.x.cd34) + '</td>' +
        '<td>' + f1(p.V_plan) + ' vol</td><td>' + f1(p.p50) + ' <small>(' + f1(p.p10) + '–' + f1(p.p90) + ')</small></td><td>' + real + '</td>' +
        '<td class="acts"><button type="button" data-close="' + esc(c.id) + '">' + (re ? 'Editar' : 'Registrar real') + '</button>' + (isAdmin() ? '<button type="button" data-del="' + esc(c.id) + '">Eliminar</button>' : '') + '</td></tr>';
    }).join('') || '<tr><td colspan="8">Sin casos.</td></tr>';
  }
  $('yRows').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.close) openClose(cases.find(function (c) { return c.id === b.dataset.close; }));
    if (b.dataset.del && confirm('¿Eliminar este caso?')) call('/yoce/case/delete', { id: b.dataset.del }).then(loadCases);
  });
  var C = $('yClose');
  function openClose(c) {
    closing = c; C.reset(); C.hidden = false;
    $('yCLeg').textContent = 'Resultado real · folio ' + c.x.folio;
    var re = c.real || {};
    C.V.value = re.V != null ? re.V : (c.pred && c.pred.V_plan) || '';
    C.cosecha_ml.value = re.cosecha_ml != null ? re.cosecha_ml : ''; C.cd34_cosecha.value = re.cd34_cosecha != null ? re.cd34_cosecha : '';
    C.dose.value = re.dose != null && re.cosecha_ml == null ? re.dose : ''; C.nota.value = re.nota || ''; C.excluir.checked = !!re.excluir;
    dcalc(); C.scrollIntoView({ behavior: 'smooth', block: 'start' }); C.V.focus();
  }
  function dcalc() {
    var cos = +C.cosecha_ml.value, cd = +C.cd34_cosecha.value;
    $('yDCalc').textContent = cos > 0 && cd > 0 && closing ? 'Dosis calculada: ' + (cd * cos / (closing.x.peso_rec * 1000)).toFixed(2) + ' ×10⁶ CD34+/kg (receptor de ' + closing.x.peso_rec + ' kg)' : '';
  }
  C.addEventListener('input', dcalc);
  $('yCCancel').addEventListener('click', function () { C.hidden = true; });
  C.addEventListener('submit', function (e) {
    e.preventDefault();
    var b = { id: closing.id, V: +C.V.value, cosecha_ml: C.cosecha_ml.value || null, cd34_cosecha: C.cd34_cosecha.value || null, dose: C.dose.value || null, nota: C.nota.value, excluir: C.excluir.checked };
    if (!(b.V > 0) || !(b.dose || (b.cosecha_ml && b.cd34_cosecha))) { $('yCMsg').textContent = 'Faltan volemias y la cosecha (mL + CD34+/µL) o la dosis.'; return; }
    call('/yoce/case/close', b).then(function (r) {
      if (r.status !== 200) { $('yCMsg').textContent = 'No se pudo guardar.'; return; }
      var c = r.body.case, p = c.real.pred_realV;
      $('yCMsg').textContent = 'Guardado: real ' + f1(c.real.dose) + ' vs esperado ' + f1(p.p50) + ' (' + f1(p.p10) + '–' + f1(p.p90) + ') con ' + f2(c.real.V) + ' volemias.' + (c.real.excluir && !b.excluir ? ' La eficiencia salió fuera de rango; no se usará para entrenar.' : '');
      C.hidden = true; loadCases();
    });
  });
  $('yCsv').addEventListener('click', function () {
    var cols = ['creado', 'folio', 'tipo', 'dx', 'rec', 'cd34', 'volemia', 'peso_don', 'peso_rec', 'wbc', 'mnc_pct', 'hto', 'plt', 'acceso', 'plx', 'version', 'V_plan', 'esperado_p50', 'p10', 'p90', 'V_real', 'cosecha_ml', 'cd34_cosecha', 'dosis_real', 'CE', 'excluir', 'nota'];
    var rows = cases.map(function (c) { var x = c.x, p = c.pred || {}, re = c.real || {}; return [c.creado, x.folio, x.tipo, x.dx_grupo, x.rec, x.cd34, x.volemia, x.peso_don, x.peso_rec, x.wbc, x.mnc_pct, x.hto, x.plt, x.acceso, x.plx, p.version, p.V_plan, p.p50, p.p10, p.p90, re.V, re.cosecha_ml, re.cd34_cosecha, re.dose, re.ce, re.excluir, re.nota]; });
    var csv = [cols].concat(rows).map(function (r) { return r.map(function (v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'YOCE-casos-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
  });

  // ---- Validación ----
  function mrow(name, m) {
    if (!m || !m.n) return '<tr><th scope="row">' + name + '</th><td colspan="4">Sin casos cerrados todavía</td></tr>';
    return '<tr><th scope="row">' + name + '</th><td>' + m.n + '</td><td>±' + f2(m.MAE) + '</td><td>' + f1(m.dentro20) + ' %</td><td>' + f1(m.cobertura) + ' %</td></tr>';
  }
  function loadStats() {
    $('yAdm').hidden = !isAdmin();
    call('/yoce/stats').then(function (r) {
      if (r.status !== 200) return;
      var s = r.body, ga = s.grupos.alo, gu = s.grupos.auto;
      var ref = function (g) { var t = g.prueba_2026; return t ? 'Referencia (prueba 2026): ±' + f2(t.v6.MAE) + ' · ' + f1(t.v6['dentro20%']) + ' % dentro de ±20 %' : ''; };
      $('yStats').innerHTML = '<p class="y-lbl">Modelo publicado: <b>' + esc(s.version) + '</b> · ' + s.cerrados + ' casos cerrados' + (s.excluidos ? ' (' + s.excluidos + ' excluidos)' : '') + ' · ' + s.abiertos + ' pendientes</p>' +
        '<div class="tablewrap"><table class="ft"><thead><tr><th scope="col">Grupo</th><th scope="col">Casos</th><th scope="col">Error de dosis</th><th scope="col">Dentro de ±20 %</th><th scope="col">Real dentro de P10–P90</th></tr></thead><tbody>' +
        mrow('Alogénico / haplo', ga.actual) + mrow('Autólogo', gu.actual) + '</tbody></table></div>' +
        '<p class="note">' + ref(ga) + ' (alo/haplo) · ' + ref(gu) + ' (autólogo). Lo esperado en P10–P90 es cerca de 80 %. Si cae mucho por debajo, toca reentrenar.</p>';
    });
  }
  $('yRetrain').addEventListener('click', function () {
    $('yAMsg').textContent = 'Entrenando...'; $('yCand').innerHTML = '';
    call('/yoce/retrain').then(function (r) {
      if (r.status !== 200) { $('yAMsg').textContent = 'No se pudo.'; return; }
      $('yAMsg').textContent = '';
      var c = r.body.comparacion, row = function (k, n) {
        var x = c[k], a = x.casos_registrados.actual, b = x.casos_registrados.nuevo;
        return '<tr><th scope="row">' + n + '</th><td>' + x.n_train_actual + ' → ' + x.n_train_nuevo + ' <small>(+' + x.nuevos + ' del portal)</small></td><td>' + (a.n ? '±' + f2(a.MAE) + ' → ±' + f2(b.MAE) : '—') + '</td><td>' + (a.n ? f1(a.cobertura) + ' → ' + f1(b.cobertura) + ' %' : '—') + '</td></tr>';
      };
      $('yCand').innerHTML = '<div class="tablewrap"><table class="ft"><thead><tr><th scope="col">Grupo</th><th scope="col">Datos de entrenamiento</th><th scope="col">Error en casos registrados</th><th scope="col">P10–P90</th></tr></thead><tbody>' +
        row('alo', 'Alogénico / haplo') + row('auto', 'Autólogo') + '</tbody></table></div>' +
        '<p class="note">El error "nuevo" se mide sobre casos que ya vio el modelo, así que tiende a verse mejor. Lo importante es que no empeore y que el intervalo siga cerca de 80 %.</p>' +
        '<form class="nf-act" id="yPub"><input type="password" name="password" placeholder="Tu contraseña" autocomplete="current-password" aria-label="Contraseña" required><button class="btn" type="submit">Publicar ' + esc(r.body.candidato) + '</button><button class="btn btn--quiet" type="button" id="yRestore">Volver a v6.0</button><span class="msg" id="yPMsg" role="status" aria-live="polite"></span></form>';
      var P = $('yPub');
      var pub = function (restore) {
        $('yPMsg').textContent = 'Publicando...';
        call('/yoce/publish', { password: P.password.value, restore: restore ? 'v6.0' : undefined }).then(function (r2) {
          if (r2.status === 403) { $('yPMsg').textContent = 'Contraseña incorrecta.'; return; }
          if (r2.status !== 200) { $('yPMsg').textContent = 'No se pudo publicar.'; return; }
          $('yPMsg').textContent = 'Publicado ' + r2.body.version + '.'; loadModel().then(loadStats);
        });
      };
      P.addEventListener('submit', function (e) { e.preventDefault(); pub(false); });
      $('yRestore').addEventListener('click', function () { if (!P.password.value) { $('yPMsg').textContent = 'Escribe tu contraseña.'; return; } pub(true); });
    });
  });
})();
