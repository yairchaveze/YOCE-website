// QC CAR-T: documentos internos (protocolo de manufactura y hojas técnicas del CliniMACS Prodigy),
// guía rápida del proceso TCT y calculadora del material de inicio.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fmt = function (n, d) { return (+n).toLocaleString('es-MX', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var dmy = function (d) { return (d || '').slice(0, 10).split('-').reverse().join('/'); };
  var today = function () { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  var items = [], loaded = false, cache = {};
  function call(p, b) { return window.YCT.call(p, b).then(function (r) { if (r.status === 401) { window.YCT.expired(); throw new Error('sesion'); } return r; }); }
  var isAdmin = function () { return !!(window.YCT.profile() || {}).admin; };

  var TABS = ['qdoc', 'qguia', 'qtct', 'qchk', 'qmfg', 'qsol', 'qcalc'];
  TABS.forEach(function (t) { $('tb-' + t).addEventListener('click', function () { TABS.forEach(function (o) { $('tb-' + o).setAttribute('aria-selected', o === t); $('p-' + o).hidden = o !== t; }); }); });
  document.addEventListener('yct:open', function (e) {
    if (e.detail !== 'qc' || loaded) return;
    call('/qcd/list').then(function (r) { items = r.body.items || []; loaded = true; renderDocs(); renderTct(); renderGuia(); });
  });

  // ---- Documentos ----
  var ORDER = ['Protocolo de manufactura', 'Capacitación (presentación)', 'Hoja técnica del equipo', 'SOP', 'Especificación o certificado', 'Otro'];
  function renderDocs() {
    var q = $('qQ').value.trim().toLowerCase();
    var rows = items.filter(function (d) { return !q || (d.titulo + ' ' + d.tipo + ' ' + (d.notas || '')).toLowerCase().indexOf(q) >= 0; });
    $('qEmpty').hidden = items.length > 0;
    $('qList').innerHTML = ORDER.map(function (t) {
      var g = rows.filter(function (d) { return (ORDER.indexOf(d.tipo) >= 0 ? d.tipo : 'Otro') === t; }).sort(function (a, b) { return (a.titulo || '').localeCompare(b.titulo || ''); });
      if (!g.length) return '';
      return '<h3 class="qc-g">' + esc(t) + ' <small>' + g.length + '</small></h3><ul class="dlist">' + g.map(function (d) {
        return '<li><div><b>' + esc(d.titulo) + '</b><small>' + (d.version ? 'versión ' + esc(d.version) + ' · ' : '') + 'subido ' + esc(dmy(d.fecha)) + (d.notas ? ' · ' + esc(d.notas) : '') + '</small></div><div class="acts"><button type="button" data-view="' + esc(d.id) + '">Ver</button><button type="button" data-dl="' + esc(d.id) + '">Descargar</button>' + (isAdmin() ? '<button type="button" data-del="' + esc(d.id) + '">Eliminar</button>' : '') + '</div></li>';
      }).join('') + '</ul>';
    }).join('');
  }
  $('qQ').addEventListener('input', renderDocs);
  function blobOf(r) { var bin = atob(r.data), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: r.type || 'application/pdf' }); }
  function open(id, page, asDownload) {
    var win = asDownload ? null : window.open('', '_blank');
    var go = function (f) {
      if (asDownload) { var a = document.createElement('a'); a.href = f.url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }
      else if (win) win.location.href = f.url + (page ? '#page=' + page : '');
    };
    if (cache[id]) return go(cache[id]);
    $('qMsg').textContent = 'Abriendo...';
    call('/qcd/file', { id: id }).then(function (r) {
      $('qMsg').textContent = '';
      if (r.status !== 200) { if (win) win.close(); $('qMsg').textContent = 'No se encontró el archivo.'; return; }
      cache[id] = { url: URL.createObjectURL(blobOf(r.body)), name: r.body.name, type: r.body.type }; go(cache[id]);
    }).catch(function () { if (win) win.close(); });
  }
  $('qList').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.view) open(b.dataset.view);
    else if (b.dataset.dl) open(b.dataset.dl, 0, true);
    else if (b.dataset.del) {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '¿Seguro?'; b.classList.add('warn'); return; }
      call('/qcd/delete', { id: b.dataset.del }).then(function () { items = items.filter(function (x) { return x.id !== b.dataset.del; }); renderDocs(); renderTct(); renderGuia(); });
    }
  });
  var qf = $('qForm');
  $('qNew').addEventListener('click', function () { qf.reset(); qf.hidden = false; qf.file.focus(); });
  $('qCancel').addEventListener('click', function () { qf.hidden = true; });
  function readB64(f) { return new Promise(function (ok, ko) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1]); }; r.onerror = ko; r.readAsDataURL(f); }); }
  function niceTitle(name) {
    var n = name.replace(/\.[^.]+$/, '').replace(/^[0-9a-f]{8}-/, '');
    var m = n.match(/TB\d+_?(TCT|GEN)[._]?([A-Za-z]+)/);
    var MAP = { GasMaterial: 'Gas: material', DataManag: 'Manejo de datos', GasConfig: 'Gas: configuración', Sampling: 'Muestreo', ReagentAttach: 'Conexión de reactivos', WasteExch: 'Cambio de bolsa de desecho', CytokAdapt: 'Adaptador de citocinas', Overview: 'Resumen del proceso', MaterialList: 'Lista de materiales', MaterPrepar: 'Preparación de materiales', ProcessFlow: 'Flujo del proceso', TSInstall: 'Instalación del set TS520' };
    if (m) return (m[1] === 'TCT' ? 'TCT · ' : 'General · ') + (MAP[m[2]] || m[2]);
    var k = n.match(/01?2_0(\d\d)_([A-Za-z]+?)(?:_PP)?(?:_T)?$/);
    var KMAP = { TCTIntroduction: 'Introducción al TCT', TCTProcessOverview: 'Resumen del proceso y casos de entrada', TCTActivityMatrix: 'Matriz de actividades', BasicTroubleshooting: 'Solución de problemas básica' };
    if (k && KMAP[k[2]]) return 'Capacitación · ' + KMAP[k[2]];
    if (/CARMP|MANUFACTURING/i.test(n)) return 'Manufacturing protocol for CAR-T cells using CliniMACS Prodigy (CD4/CD8, with serum)';
    return n.replace(/[_-]+/g, ' ');
  }
  qf.addEventListener('submit', function (e) {
    e.preventDefault();
    var files = [].slice.call(qf.file.files); if (!files.length) { $('qMsg').textContent = 'Elige al menos un PDF.'; return; }
    var big = files.filter(function (f) { return f.size > 14 * 1024 * 1024; });
    if (big.length) { $('qMsg').textContent = 'Pasa de 14 MB: ' + big.map(function (f) { return f.name; }).join(', '); return; }
    var tipo = qf.tipo.value, version = qf.version.value.trim(), notas = qf.notas.value.trim(), btn = qf.querySelector('button[type=submit]'), done = 0;
    btn.disabled = true;
    files.reduce(function (p, f) {
      return p.then(function () {
        $('qMsg').textContent = 'Subiendo ' + (done + 1) + ' de ' + files.length + '...';
        var nt = niceTitle(f.name);
        var t = nt.indexOf('Capacitación') === 0 ? 'Capacitación (presentación)' : /TB\d+_/.test(f.name) && tipo === 'Protocolo de manufactura' ? 'Hoja técnica del equipo' : tipo;
        return readB64(f).then(function (data) {
          return call('/qcd/save', { item: { titulo: nt, tipo: t, version: version, fecha: today(), notas: notas }, file: { name: f.name, type: f.type || 'application/pdf', data: data } });
        }).then(function (r) { if (r.status === 200) { items.push(r.body.item); done++; } });
      });
    }, Promise.resolve()).then(function () {
      btn.disabled = false; qf.hidden = true; $('qMsg').textContent = 'Se subieron ' + done + ' de ' + files.length + '.'; renderDocs(); renderTct(); renderGuia();
    }).catch(function () { btn.disabled = false; $('qMsg').textContent = 'Se interrumpió la subida (' + done + ' de ' + files.length + ').'; renderDocs(); renderTct(); renderGuia(); });
  });

  // ---- Guía rápida TCT (páginas del protocolo v3.2) ----
  var TCT = [
    { d: 'Día 0', t: 'Preparación, enriquecimiento CD4/CD8 y activación', steps: [['Muestreo del material de inicio', 11], ['Buffer de proceso (PBS/EDTA + HSA 0.5%)', 11], ['Medio de proceso 1 (TexMACS + suero AB + IL-7 + IL-15)', 12], ['Preparación del material de inicio: casos 1, 2 y 3', 13], ['Programación: proceso «T Cell Transduction», parámetros y «Full Process»', 16], ['Instalación del set y pruebas de integridad', 17], ['Medio 1, buffer y priming (≈15 min; iniciar en menos de 3 h)', 19], ['Enriquecimiento CD4/CD8 y activación; siembra de CD3+', 21]], qc: 'Control de entrada · Panel A: material de inicio y CD4/CD8 enriquecidas · Microbiología · Micoplasma (opcional)' },
    { d: 'Día 1', t: 'Transducción', steps: [['Transducción con el vector lentiviral', 30]], qc: '—' },
    { d: 'Día 5', t: 'Control en proceso', steps: [['Muestreo de células en cultivo', 32]], qc: 'Paneles A y B · Endotoxina · Microbiología' },
    { d: 'Día 6', t: 'Cambio de medio y de desecho', steps: [['Medio de proceso 2', 33], ['Cambio de la bolsa de medio', 34], ['Cambio de la bolsa de desecho', 34]], qc: '—' },
    { d: 'Día 10', t: 'Control en proceso', steps: [['Muestreo de células en cultivo', 35]], qc: 'Micoplasma' },
    { d: 'Día 12', t: 'Cosecha y producto final', steps: [['Cosecha de células T', 36], ['Desmontaje del set y fin del proceso', 38], ['Respaldo del archivo de registro (logfile)', 39], ['Preparación del producto (dosis por concentración y peso)', 39]], qc: 'Paneles A y B · VCN · Endotoxina · Microbiología · Micoplasma · Aspecto' }
  ];
  function protoId() { var p = items.filter(function (d) { return d.tipo === 'Protocolo de manufactura'; })[0]; return p ? p.id : null; }
  function renderTct() {
    var pid = protoId();
    $('tctList').innerHTML = TCT.map(function (s) {
      return '<li><div class="tct-d"><b>' + s.d + '</b><span>' + esc(s.t) + '</span></div><ul>' + s.steps.map(function (st) {
        return '<li>' + esc(st[0]) + (pid ? ' <button type="button" class="linkish" data-pg="' + st[1] + '">Ver en el protocolo (pág. ' + st[1] + ')</button>' : ' <small>pág. ' + st[1] + '</small>') + '</li>';
      }).join('') + '</ul><p class="tct-qc"><b>IPC/QC:</b> ' + esc(s.qc) + '</p></li>';
    }).join('') + (pid ? '' : '<li class="tct-miss">Sube el protocolo de manufactura (tipo "Protocolo de manufactura") para abrir cada paso en su página.</li>');
  }
  $('tctList').addEventListener('click', function (e) { var b = e.target.closest('button[data-pg]'); if (b) open(protoId(), b.dataset.pg); });

  // ---- Índice navegable de las guías de referencia ----
  // Solo apunta al documento y a su página; el contenido se consulta en el PDF.
  var DOCS = {
    intro: 'Capacitación · Introducción al TCT',
    ov: 'Capacitación · Resumen del proceso',
    mat: 'Capacitación · Matriz de actividades',
    ts: 'Capacitación · Solución de problemas',
    proto: 'Manufacturing protocol'
  };
  var GUIA = [
    ['Antes de empezar', [
      ['Qué acepta el proceso: volumen, leucocitos y células marcadas del producto de aféresis', 'intro', 9],
      ['Lista de materiales y consumibles de una corrida', 'intro', 10],
      ['Material adicional: bolsas, albúmina, buffer de formulación, equipo', 'intro', 11],
      ['Versiones de software y espacio en disco para el logfile', 'intro', 8],
      ['Montaje del set TS520: enriquecimiento y cultivo', 'intro', 12],
      ['Esquema completo del set TS520 con todas las conexiones', 'ov', 38]
    ]],
    ['Elegir el punto de entrada', [
      ['Los cuatro casos, lado a lado', 'ov', 7],
      ['Resumen de cada caso y por dónde entran las células', 'ov', 48],
      ['Caso 1, proceso completo: paso por paso', 'ov', 12],
      ['Casos 2 y 3, cultivo con y sin instalación del set', 'ov', 41],
      ['Caso 4, reanudar un cultivo interrumpido', 'ov', 46]
    ]],
    ['Día 0: enriquecimiento y siembra', [
      ['Configuración inicial: operador, lote del set y elección del caso', 'ov', 13],
      ['Un vial (CD62L) o dos viales (CD4 y CD8)', 'ov', 15],
      ['Instalación del set, conexiones y priming', 'ov', 16],
      ['Conectar el producto celular y los reactivos', 'ov', 18],
      ['Capturar los parámetros antes o durante el enriquecimiento: ventajas y desventajas', 'ov', 19],
      ['Etapas de carga, lavados y elución', 'ov', 20],
      ['Preparación del cultivo: parámetros de siembra, TransAct, sellado de columnas, gas y temperatura', 'ov', 27],
      ['Montaje del cultivo: lavados, transferencia y ajuste de volumen', 'ov', 34],
      ['Casos y volúmenes del material de inicio', 'proto', 13]
    ]],
    ['Matriz de actividades', [
      ['Qué es la matriz y cómo se relaciona con el protocolo de cultivo', 'mat', 7],
      ['Las cuatro matrices precargadas y para qué sirve cada una', 'mat', 13],
      ['Agregar, borrar y editar una actividad', 'mat', 19],
      ['Cada actividad y sus parámetros, una por una', 'mat', 22],
      ['Tabla resumen: qué es programable, automático o a demanda', 'mat', 60],
      ['Tabla resumen: parámetros y límites de cada actividad', 'mat', 61],
      ['Consumo de medio por actividad y margen de seguridad', 'mat', 62],
      ['Límites de seguridad de la matriz', 'mat', 63],
      ['Muestreo y foto al microscopio durante el cultivo', 'mat', 40],
      ['Editar la matriz con el cultivo ya corriendo', 'mat', 52],
      ['Qué cambió de TCT 1.0 a 2.0', 'mat', 64]
    ]],
    ['Cuando algo sale mal', [
      ['Qué vigila cada sensor del equipo', 'ts', 6],
      ['Dónde están los sensores de burbuja y de presión', 'ts', 7],
      ['Prevención al instalar el set y al conectar buffers', 'ts', 11],
      ['La prueba de integridad no pasa: patrones de presión y causas', 'ts', 14],
      ['Alerta de sensor de burbuja: qué revisar y qué botón apretar', 'ts', 15],
      ['Ejemplo resuelto de alerta en BS1', 'ts', 17],
      ['Alerta de presión: cómo leer la pantalla de estado', 'ts', 23],
      ['Liberar vacío de la línea', 'ts', 33],
      ['Liberar sobrepresión de la línea', 'ts', 37],
      ['Ejemplo resuelto de alerta en PS1', 'ts', 42],
      ['Línea de soporte clínico de Miltenyi', 'ts', 47]
    ]]
  ];
  function docId(key) {
    var needle = DOCS[key];
    var p = items.filter(function (d) { return (d.titulo || '').indexOf(needle) >= 0; })[0];
    return p ? p.id : null;
  }
  function renderGuia() {
    var el = $('guiaList'); if (!el) return;
    var falta = Object.keys(DOCS).filter(function (k) { return !docId(k); });
    $('guiaMiss').hidden = !falta.length;
    el.innerHTML = GUIA.map(function (g) {
      return '<section class="gi"><h3>' + esc(g[0]) + '</h3><ul>' + g[1].map(function (r) {
        var id = docId(r[1]);
        var SHORT = { intro: 'Introducción', ov: 'Proceso', mat: 'Matriz', ts: 'Problemas', proto: 'Protocolo' };
        return '<li><span>' + esc(r[0]) + '</span><span class="gi-go"><small>' + SHORT[r[1]] + '</small>' + (id
          ? '<button type="button" class="linkish" data-gk="' + r[1] + '" data-gp="' + r[2] + '">Abrir · pág. ' + r[2] + '</button>'
          : '<small>pág. ' + r[2] + '</small>') + '</span></li>';
      }).join('') + '</ul></section>';
    }).join('');
  }
  $('guiaQ').addEventListener('input', function () {
    var q = this.value.trim().toLowerCase();
    [].forEach.call($('guiaList').querySelectorAll('li'), function (li) {
      li.hidden = !!q && li.textContent.toLowerCase().indexOf(q) < 0;
    });
    [].forEach.call($('guiaList').querySelectorAll('section.gi'), function (sec) {
      sec.hidden = ![].some.call(sec.querySelectorAll('li'), function (li) { return !li.hidden; });
    });
  });
  $('guiaList').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-gk]');
    if (b) open(docId(b.dataset.gk), b.dataset.gp);
  });

  // ---- Lista de verificación propia (YCT-FMT-007) ----
  // Contenido de la unidad, no del fabricante: criterios que hemos ido fijando en las corridas.
  var CHK = [
    ['Antes de empezar (día 0)', [
      'Área limpia y desinfectada, con el registro firmado',
      'Prodigy encendido, sin alarmas pendientes y con el logfile de la corrida anterior ya respaldado',
      'CO₂ y aire comprimido con reserva suficiente para toda la corrida; UPS conectado',
      'Set, reactivos, medio, citocinas y albúmina: lote y caducidad anotados en el expediente',
      'Vector: identidad, lote, volumen y temperatura verificados por dos personas antes de conectar',
      'Material de inicio: identidad del paciente contra la etiqueta, hora de colecta y aspecto',
      'Muestra de control de entrada tomada antes de cargar (conteo, viabilidad, inmunofenotipo, microbiología)',
      'Caso del protocolo decidido y el cálculo anexado al expediente',
      'Parámetros capturados en el equipo verificados por una segunda persona',
      'Número de CD3+ sembradas registrado'
    ]],
    ['Transducción', [
      'Identidad y lote del vector confirmados por dos personas en el momento de conectar',
      'Hora, volumen y número de lote de la transducción anotados',
      'Vigilancia de la cámara al terminar el paso (volumen y aspecto)'
    ]],
    ['Durante el cultivo', [
      'Temperatura y CO₂ revisados en cada visita y anotados',
      'Reserva de medio y espacio en la bolsa de desecho revisados antes de salir del área',
      'Muestreos de control tomados en los días definidos y enviados el mismo día',
      'Resultados de control en proceso pegados en el expediente al recibirlos',
      'Cada desviación anotada con hora, causa probable y acción tomada'
    ]],
    ['Cosecha y producto final', [
      'Buffer de formulación conectado, identificado y dentro de caducidad',
      'Volumen, conteo, viabilidad y porcentaje de CAR+ del producto final',
      'Dosis por kilogramo calculada y verificada por una segunda persona',
      'Criterios de liberación revisados y firmados',
      'Etiquetado del producto y cadena de custodia completos',
      'Logfile respaldado y archivado con el expediente del lote'
    ]]
  ];
  var CHKKEY = 'yct.qc.chk';
  function chkHeadSync() { $('chkPhC').textContent = ($('chkHead').centro || {}).value || ''; }
  function chkState() { try { return JSON.parse(localStorage.getItem(CHKKEY) || '{}'); } catch (err) { return {}; } }
  function chkSave(st) { try { localStorage.setItem(CHKKEY, JSON.stringify(st)); } catch (err) {} }
  function renderChk() {
    var el = $('chkList'); if (!el) return;
    var st = chkState();
    el.innerHTML = CHK.map(function (g, gi) {
      return '<section class="chk-g"><h3>' + esc(g[0]) + '</h3><ul>' + g[1].map(function (t, i) {
        var k = gi + '-' + i, v = st[k] || {};
        return '<li><label><input type="checkbox" data-k="' + k + '"' + (v.ok ? ' checked' : '') + '><span>' + esc(t) + '</span></label>' +
          '<input class="chk-n" type="text" data-n="' + k + '" value="' + esc(v.n || '') + '" placeholder="hora, iniciales, observación"></li>';
      }).join('') + '</ul></section>';
    }).join('');
  }
  function chkTouch(k, patch) { var st = chkState(); st[k] = Object.assign({}, st[k], patch); chkSave(st); }
  (function () {
    var h = $('chkHead');
    h.addEventListener('input', function () {
      chkHeadSync();
      try { localStorage.setItem('yct.qc.chkhead', JSON.stringify({ centro: h.centro.value, lote: h.lote.value, folio: h.folio.value, fecha: h.fecha.value, operador: h.operador.value, caso: h.caso.value, matriz: h.matriz.value })); } catch (err) {}
    });
    try {
      var g = JSON.parse(localStorage.getItem('yct.qc.chkhead') || '{}');
      Object.keys(g).forEach(function (k) { if (h[k]) h[k].value = g[k]; });
    } catch (err) {}
    chkHeadSync();
  })();
  $('chkList').addEventListener('change', function (e) {
    var c = e.target.closest('input[data-k]'); if (c) chkTouch(c.dataset.k, { ok: c.checked });
  });
  $('chkList').addEventListener('input', function (e) {
    var n = e.target.closest('input[data-n]'); if (n) chkTouch(n.dataset.n, { n: n.value });
  });
  $('chkReset').addEventListener('click', function () {
    chkSave({}); renderChk(); $('chkMsg').textContent = 'Marcas limpiadas.';
    setTimeout(function () { $('chkMsg').textContent = ''; }, 2500);
  });
  $('chkPrint').addEventListener('click', function () {
    var h = $('chkHead'), ctl = 'YCT-FMT-007 lista de verificación de manufactura CAR-T' + (h.lote.value ? ' · lote ' + h.lote.value : '');
    $('pageBoxes').textContent = '@media print { @page { size: letter; margin: 15mm 15mm 18mm; @top-left { content: ""; } @top-center { content: ""; } @top-right { content: ""; } @bottom-left { content: "' + ctl.replace(/"/g, '') + '"; font: 8pt sans-serif; color: #506267; } @bottom-center { content: "Página " counter(page) " de " counter(pages); font: 8pt sans-serif; color: #506267; } @bottom-right { content: ""; } } }';
    document.body.classList.add('print-chk');
    window.print();
    setTimeout(function () { document.body.classList.remove('print-chk'); }, 400);
  });
  renderChk();

  // ---- Material de inicio ----
  $('smForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, A = parseFloat(f.A.value), B = parseFloat(f.B.value), C = parseFloat(f.C.value);
    if (!(A > 0 && B > 0 && C > 0)) { $('smMsg').textContent = 'Completa A, B y C.'; return; }
    $('smMsg').textContent = '';
    var D = A * B * C / 100 / 1000, wbc = A * B / 1000, out = [], caso, pasos = [];
    if (D >= 2) {
      var G = 1.5 / D * A;
      if (G >= 60) { caso = 'Caso 3a'; pasos.push('Transfiere <b>' + fmt(G, 1) + ' mL</b> del material de inicio (contienen 1.5 ×10⁹ CD4+ y CD8+) a una bolsa de transferencia de 150 mL (paso 4.3.5.3.3).'); }
      else { var E = 60 - G, F = B * G / 60; caso = 'Caso 3b'; pasos.push('Pon <b>' + fmt(E, 1) + ' mL</b> de buffer de proceso en una bolsa de 150 mL.'); pasos.push('Agrega <b>' + fmt(G, 1) + ' mL</b> del material de inicio (1.5 ×10⁹ CD4+ y CD8+).'); pasos.push('Concentración final de CD45+ viables: <b>' + fmt(F, 2) + ' ×10⁶/mL</b> en 60 mL.'); }
    } else if (A < 60) { var E2 = 60 - A, F2 = A * B / 60; caso = 'Caso 2'; pasos.push('Pon <b>' + fmt(E2, 1) + ' mL</b> de buffer de proceso en una bolsa de 150 mL y transfiere todo el material de inicio.'); pasos.push('Concentración final de CD45+ viables: <b>' + fmt(F2, 2) + ' ×10⁶/mL</b> en 60 mL.'); }
    else if (A <= 280) { caso = 'Caso 1'; pasos.push('No requiere ajuste: continúa con la instalación del set (paso 4.3.6).'); }
    else { caso = 'Fuera de los casos'; pasos.push('El volumen pasa de 280 mL con menos de 2 ×10⁹ CD4+ y CD8+: el protocolo no cubre este caso. Consulta con Miltenyi o concentra el producto.'); }
    var w = [];
    if (wbc >= 20) w.push('CD45+ viables totales ' + fmt(wbc, 1) + ' ×10⁹: pasa del límite de 20 ×10⁹ leucocitos.');
    if (D < 0.1) w.push('Muy pocas CD4+ y CD8+ (' + fmt(D * 1000, 0) + ' ×10⁶): con la recuperación del enriquecimiento podría no alcanzar el mínimo de 30 ×10⁶ CD3+ para sembrar.');
    $('smOut').hidden = false;
    $('smOut').innerHTML = '<p class="sm-case">' + caso + '</p><dl class="sm-dl"><div><dt>CD4+ y CD8+ totales (D)</dt><dd>' + fmt(D, 3) + ' ×10⁹</dd></div><div><dt>CD45+ viables totales</dt><dd>' + fmt(wbc, 2) + ' ×10⁹</dd></div></dl><ol class="sm-steps">' + pasos.map(function (p) { return '<li>' + p + '</li>'; }).join('') + '</ol>' + (w.length ? '<p class="r-warn-light">' + w.map(esc).join(' ') + '</p>' : '') +
      '<p class="note">D = A × B × C ÷ 100 ÷ 1000. Casos según la tabla 1 del protocolo (paso 4.3.5): caso 1 de 60 a 280 mL y D &lt; 2 ×10⁹; caso 2 menos de 60 mL y D &lt; 2 ×10⁹; caso 3 D ≥ 2 ×10⁹ (se cargan 1.5 ×10⁹).</p>';
  });
})();
