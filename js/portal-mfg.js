// Hoja de trabajo de manufactura CAR-T (YCT-FMT-008).
// Formato propio de la unidad, en español. Las etapas siguen el proceso real;
// los criterios, los campos y la redacción son nuestros.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  // tipos de campo: t texto · n número · f fecha · h hora · s selección · x calculado
  var E = [
    { n: 1, t: 'Recepción e inspección del producto de aféresis',
      campos: [['t', 'Identificador del producto'], ['f', 'Fecha de recepción'], ['h', 'Hora de recepción'],
        ['s', 'Tipo de producto', ['Autólogo', 'Alogénico']], ['n', 'Temperatura de transporte (°C)'],
        ['f', 'Fin de la aféresis (fecha)'], ['h', 'Fin de la aféresis (hora)'], ['x', 'Edad del producto (horas)']],
      pasos: ['Despeje de área hecho y registrado', 'Certificado de liberación recibido', 'Protocolo de la aféresis recibido',
        'Certificado de análisis recibido', 'Serología infecciosa disponible', 'Superficie limpia antes de la inspección',
        'Empaque primario íntegro, sin fugas', 'Sin agregados visibles (si los hay, avisar al responsable)',
        'Superficie limpia después de la inspección'] },
    { n: 2, t: 'Datos del producto y del paciente',
      campos: [['f', 'Inicio de la manufactura'], ['t', 'Número de referencia'], ['t', 'Folio del paciente'],
        ['n', 'Peso del paciente (kg)'], ['t', 'Recibido por'], ['f', 'Fecha límite de uso']],
      pasos: ['Identidad del paciente verificada contra la etiqueta por dos personas',
        'Datos capturados en el expediente del lote'] },
    { n: 3, t: 'Muestreo del material de inicio',
      materiales: ['Adaptador de muestreo triple', 'Botellas de cultivo para microbiología'],
      campos: [['t', 'Campana de bioseguridad (ID)'], ['t', 'Soldadora estéril (ID)'],
        ['n', 'Peso del material después del muestreo (g)'], ['n', 'Volumen calculado (mL)']],
      pasos: ['Pinzas y tapas del adaptador cerradas antes de soldar', 'Adaptador soldado y sello estéril abierto',
        'Bolsas de muestra etiquetadas', 'Muestra tomada en las tres bolsas',
        'Adaptador pinzado y bolsas usadas selladas', 'Botellas de cultivo inoculadas de una bolsa de muestra',
        'Muestras y botellas entregadas al área de control de calidad'] },
    { n: 4, t: 'Preparación del buffer de proceso',
      materiales: ['Buffer PBS/EDTA', 'Albúmina humana', 'Jeringa estéril', 'Conector luer', 'Extensión de línea'],
      campos: [['t', 'Campana de bioseguridad (ID)'], ['n', 'Concentración de la albúmina (%)'],
        ['n', 'Volumen de albúmina transferido (mL)'], ['n', 'Concentración final de albúmina (%)']],
      pasos: ['Albúmina transferida a la bolsa de buffer', 'Bolsa etiquetada con contenido, lote y fecha',
        'Extensión de línea conectada al conector luer'] },
    { n: 5, t: 'Preparación del medio de proceso 1',
      materiales: ['Medio TexMACS GMP', 'IL-7', 'IL-15', 'Suero humano AB inactivado', 'Adaptador de vial de citocinas', 'Jeringa estéril'],
      campos: [['t', 'Campana de bioseguridad (ID)'], ['t', 'Soldadora estéril (ID)'],
        ['n', 'Volumen de medio (mL)'], ['n', 'IL-7 añadida (µg)'], ['n', 'IL-15 añadida (µg)'],
        ['n', 'Suero AB añadido (mL)'], ['h', 'Hora de preparación']],
      pasos: ['Citocinas reconstituidas en sistema cerrado o con técnica aséptica',
        'Volúmenes verificados por una segunda persona', 'Bolsa etiquetada con contenido, lote y caducidad',
        'Medio resguardado a la temperatura indicada hasta su uso'] },
    { n: 6, t: 'Preparación del medio de proceso 2',
      materiales: ['Medio TexMACS GMP', 'IL-7', 'IL-15', 'Jeringa estéril'],
      campos: [['t', 'Campana de bioseguridad (ID)'], ['n', 'Volumen de medio (mL)'],
        ['n', 'IL-7 añadida (µg)'], ['n', 'IL-15 añadida (µg)'], ['f', 'Fecha de preparación']],
      pasos: ['Volúmenes verificados por una segunda persona', 'Bolsa etiquetada con contenido, lote y caducidad',
        'Medio resguardado hasta el día del cambio'] },
    { n: 7, t: 'Preparación del material de inicio',
      campos: [['n', 'Volumen después del muestreo (mL)'], ['n', 'CD45+ viables (×10⁶/mL)'],
        ['n', 'CD4+ y CD8+ (% de CD45+)'], ['n', 'CD4+ y CD8+ totales (×10⁹)'],
        ['s', 'Caso del protocolo', ['Caso 1', 'Caso 2', 'Caso 3a', 'Caso 3b']],
        ['n', 'Volumen transferido (mL)'], ['n', 'Buffer añadido (mL)'], ['n', 'Volumen final (mL)']],
      pasos: ['Resultados de control de calidad recibidos antes de preparar',
        'Cálculo hecho y verificado por una segunda persona', 'Cálculo anexado al expediente del lote',
        'Bolsa de transferencia etiquetada con el folio del paciente'] },
    { n: 8, t: 'Inicio del equipo',
      materiales: ['Set de tubería', 'Reactivo CD4', 'Reactivo CD8'],
      campos: [['t', 'Equipo (ID)'], ['t', 'Operador'], ['t', 'Lote del set de tubería'],
        ['s', 'Caso seleccionado', ['Caso 1', 'Caso 2', 'Caso 3', 'Caso 4']],
        ['h', 'Hora de inicio del priming'], ['n', 'CO₂ programado (%)'], ['n', 'Temperatura programada (°C)']],
      pasos: ['Equipo sin alarmas pendientes y con el registro anterior respaldado',
        'Set instalado y prueba de integridad aprobada', 'Buffer y medio conectados, filtros en posición correcta',
        'Priming terminado y proceso continuado dentro del tiempo permitido',
        'Reservas de gas y energía verificadas'] },
    { n: 9, t: 'Enriquecimiento de CD4+ y CD8+',
      campos: [['h', 'Hora de inicio'], ['h', 'Hora de término'], ['n', 'Etapas de carga realizadas'],
        ['n', 'Volumen eluido (mL)'], ['n', 'Concentración después del enriquecimiento (×10⁶/mL)'],
        ['n', 'Viabilidad (%)'], ['n', 'CD3+ recuperadas (×10⁶)']],
      pasos: ['Parámetros capturados verificados por una segunda persona',
        'Marcaje realizado con el tiempo que indica el protocolo', 'Sin alarmas sin resolver durante la separación',
        'Muestra para control de calidad tomada después de la elución'] },
    { n: 10, t: 'Inicio del cultivo y activación',
      materiales: ['Reactivo de activación', 'Medio de proceso 1'],
      campos: [['n', 'CD3+ sembradas (×10⁶)'], ['n', 'Volumen transferido a la cámara (mL)'],
        ['n', 'Volumen final en la cámara (mL)'], ['h', 'Hora de inicio del cultivo'],
        ['t', 'Matriz de actividades usada']],
      pasos: ['Número de siembra calculado y verificado por una segunda persona',
        'Reactivo de activación conectado y su lote registrado', 'Columnas y válvulas selladas según el procedimiento',
        'Línea de gas conectada', 'Matriz revisada completa antes de iniciar'] },
    { n: 11, t: 'Transducción',
      materiales: ['Vector viral'],
      campos: [['t', 'Lote del vector'], ['n', 'Volumen del vector (mL)'], ['n', 'Título o dosis aplicada'],
        ['f', 'Fecha'], ['h', 'Hora de inicio'], ['h', 'Hora de término']],
      pasos: ['Identidad y lote del vector confirmados por dos personas antes de conectar',
        'Cadena de frío del vector documentada hasta el momento de la conexión',
        'Bolsa del vector conectada sin fugas y enjuague realizado',
        'Residuos del vector desechados según el procedimiento de bioseguridad'] },
    { n: 12, t: 'Cambio de la bolsa de desecho',
      campos: [['f', 'Fecha'], ['h', 'Hora'], ['n', 'Volumen retirado (mL)']],
      pasos: ['Bolsa nueva conectada con técnica aséptica', 'Bolsa retirada etiquetada y desechada como residuo biológico',
        'Sin alarmas de presión después del cambio'] },
    { n: 13, t: 'Cambio de la bolsa de medio',
      materiales: ['Medio de proceso 2'],
      campos: [['f', 'Fecha'], ['h', 'Hora'], ['n', 'Volumen conectado (mL)'], ['t', 'Lote del medio']],
      pasos: ['Medio dentro de caducidad y a la temperatura correcta',
        'Soldadura o conexión estéril verificada', 'Línea libre, sin dobleces ni pinzas cerradas'] },
    { n: 14, t: 'Muestreo durante el cultivo',
      campos: [['f', 'Fecha'], ['h', 'Hora'], ['n', 'Día de cultivo'], ['n', 'Volumen muestreado (mL)'],
        ['n', 'Concentración celular (×10⁶/mL)'], ['n', 'Viabilidad (%)'], ['n', 'CAR+ (%)']],
      pasos: ['Mezcla previa realizada antes de tomar la muestra',
        'Muestra identificada con folio, día y hora', 'Muestra entregada al área de control de calidad el mismo día',
        'Fotografía al microscopio tomada y guardada', 'Resultados anexados al expediente al recibirlos'] },
    { n: 15, t: 'Preparación del buffer de formulación',
      materiales: ['Solución de cloruro de sodio al 0.9%', 'Albúmina humana'],
      campos: [['t', 'Campana de bioseguridad (ID)'], ['n', 'Volumen de la solución (mL)'],
        ['n', 'Albúmina añadida (mL)'], ['n', 'Concentración final de albúmina (%)'], ['f', 'Fecha de preparación']],
      pasos: ['Volúmenes verificados por una segunda persona', 'Bolsa etiquetada con contenido, lote y caducidad',
        'Bolsa conectada al equipo antes del paso de cosecha'] },
    { n: 16, t: 'Cosecha de las células cultivadas',
      campos: [['f', 'Fecha'], ['h', 'Hora de inicio'], ['h', 'Hora de término'],
        ['n', 'Volumen cosechado (mL)'], ['n', 'Concentración celular (×10⁶/mL)'],
        ['n', 'Células totales (×10⁹)'], ['n', 'Viabilidad (%)'], ['n', 'CAR+ (%)']],
      pasos: ['Buffer de formulación conectado e identificado antes de iniciar',
        'Muestras finales tomadas: identidad, potencia, esterilidad, endotoxinas y micoplasma',
        'Desmontaje del set sin incidentes', 'Archivo de registro del equipo respaldado y archivado'] },
    { n: 17, t: 'Preparación del producto terminado',
      campos: [['n', 'Dosis objetivo (×10⁶ CAR+/kg)'], ['n', 'Peso del paciente (kg)'],
        ['n', 'Volumen por bolsa (mL)'], ['n', 'Bolsas preparadas'],
        ['n', 'Dosis final (×10⁶ CAR+/kg)'], ['f', 'Fecha de caducidad'], ['t', 'Lugar de resguardo']],
      pasos: ['Cálculo de la dosis verificado por una segunda persona',
        'Etiquetas impresas con folio del paciente, lote, contenido y caducidad',
        'Aspecto del producto revisado y registrado', 'Criterios de liberación revisados y firmados',
        'Cadena de custodia completa hasta la entrega'] }
  ];

  // ---- Estado: una hoja por lote, guardada en el portal ----
  var hojas = [], hoja = null, datos = {}, verif = {}, firmas = {}, sucias = {}, loaded = false;
  function call(p, b) { return window.YCT.call(p, b).then(function (r) { if (r.status === 401) { window.YCT.expired(); throw new Error('sesion'); } return { ok: r.status >= 200 && r.status < 300, data: r.body || {} }; }); }
  var isAdmin = function () { return !!(window.YCT.profile() || {}).admin; };
  var yo = function () { return (window.YCT.profile() || {}).user || ''; };
  function misIniciales() {
    var n = (window.YCT.profile() || {}).name || '';
    return n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[\s-]+/).filter(Boolean).slice(0, 5)
      .map(function (w) { return w[0].toUpperCase(); }).join('') || '??';
  }
  var mio = function (v) { return v && (v.u === yo() || isAdmin()); };
  var DKEY = function () { return 'yct.mfg.draft.' + (hoja ? hoja.id : '0'); };
  function draft() { try { return JSON.parse(localStorage.getItem(DKEY()) || '{}'); } catch (e) { return {}; } }
  function draftSave(d) { try { localStorage.setItem(DKEY(), JSON.stringify(d)); } catch (e) {} }
  function fechaCorta(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  }
  // Edad del producto: del fin de la aféresis a la recepción.
  function edadProducto() {
    var o = document.querySelector('[data-out="e1.c7"]'); if (!o) return;
    var fa = datos['e1.c5'], ha = datos['e1.c6'], fr = datos['e1.c1'], hr = datos['e1.c2'];
    if (!(fa && ha && fr && hr)) { o.textContent = '—'; datos['e1.c7'] = ''; return; }
    var h = (new Date(fr + 'T' + hr) - new Date(fa + 'T' + ha)) / 3600000;
    if (isNaN(h)) { o.textContent = '—'; return; }
    o.textContent = (h < 0 ? 'revisa las fechas' : h.toFixed(1) + ' h');
    datos['e1.c7'] = h < 0 ? '' : h.toFixed(1);
    o.classList.toggle('mfg-out--bad', h < 0);
  }
  function put(k, v) { datos[k] = v; var d = draft(); d[k] = v; draftSave(d); var e = k.match(/^e(\d+)\./); if (e) marcar(+e[1]); if (k.indexOf('e1.c') === 0) edadProducto(); }
  function marcar(n) { sucias[n] = true; var b = $('sv' + n); if (b) { b.disabled = false; b.textContent = 'Guardar etapa'; b.classList.add('btn--dirty'); } }

  // ---- Lista de lotes ----
  function renderBar() {
    var sel = $('mfgSel');
    sel.innerHTML = hojas.length
      ? hojas.map(function (h) { return '<option value="' + h.id + '"' + (hoja && h.id === hoja.id ? ' selected' : '') + '>' + esc(h.lote) + (h.folio ? ' · ' + esc(h.folio) : '') + (h.estado === 'cerrada' ? ' (cerrada)' : '') + '</option>'; }).join('')
      : '<option value="">Sin hojas todavía</option>';
    sel.disabled = !hojas.length;
    var cerrada = hoja && hoja.estado === 'cerrada';
    $('mfgEstado').textContent = hoja ? (cerrada ? 'Hoja cerrada el ' + fechaCorta(hoja.cerrado && hoja.cerrado.fecha) : 'Abierta · último guardado ' + (fechaCorta(hoja.actualizado) || '—')) : '';
    $('mfgClose').hidden = !hoja || cerrada;
    $('mfgReopen').hidden = !(cerrada && isAdmin());
    $('mfgDel').hidden = !(hoja && isAdmin());
    $('mfgPrint').disabled = !hoja;
    $('mfgBody').hidden = !hoja;
    $('mfgVacio').hidden = !!hoja;
  }

  function cargar(id) {
    return call('/mfg/get', { id: id }).then(function (r) {
      if (!r.ok) { msg('No se pudo abrir la hoja.'); return; }
      hoja = r.data.hoja;
      verif = hoja.verif || {}; firmas = hoja.firmas || {};
      datos = Object.assign({}, hoja.datos || {}, draft());
      sucias = {};
      var h = $('mfgHead');
      ['centro', 'lote', 'folio', 'peso', 'fecha', 'prod'].forEach(function (k) { if (h[k]) h[k].value = hoja[k] || ''; });
      $('mfgPhC').textContent = hoja.centro || '';
      [].forEach.call(h.elements, function (el) { el.disabled = hoja.estado === 'cerrada'; });
      render(); renderBar(); edadProducto();
      if (Object.keys(draft()).length) msg('Hay cambios sin guardar de una sesión anterior; revísalos y guarda cada etapa.');
    });
  }

  function listar(sel) {
    return call('/mfg/list', {}).then(function (r) {
      hojas = (r.data && r.data.hojas) || [];
      var id = sel || (hoja && hoja.id) || (hojas[0] && hojas[0].id);
      if (id && (!hoja || hoja.id !== id)) return cargar(id);
      renderBar();
    });
  }
  function msg(t) { $('mfgMsg').textContent = t || ''; if (t) setTimeout(function () { if ($('mfgMsg').textContent === t) $('mfgMsg').textContent = ''; }, 4000); }

  function campo(k, c, v) {
    if (c[0] === 'x') return '<label><span>' + esc(c[1]) + '</span><output class="mfg-out" data-out="' + k + '">' + esc(v || '—') + '</output></label>';
    var tipo = { t: 'text', n: 'number', f: 'date', h: 'time' }[c[0]];
    if (c[0] === 's') {
      return '<label><span>' + esc(c[1]) + '</span><select data-k="' + k + '"><option value=""></option>' +
        c[2].map(function (o) { return '<option' + (v === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label>';
    }
    // required deja el campo :invalid mientras está vacío; así al imprimir se oculta el mm/dd/aaaa
    var req = (c[0] === 'f' || c[0] === 'h') ? ' required' : '';
    return '<label><span>' + esc(c[1]) + '</span><input type="' + tipo + '"' + (c[0] === 'n' ? ' step="any" inputmode="decimal"' : '') + req +
      ' data-k="' + k + '" value="' + esc(v || '') + '"></label>';
  }

  function render() {
    var st = datos, el = $('mfgList'), ro = hoja && hoja.estado === 'cerrada';
    el.innerHTML = E.map(function (e) {
      var p = 'e' + e.n + '.';
      var g = (hoja.etapas || {})[e.n];
      var mats = (e.materiales || []).concat(['', '']).map(function (m, i) {
        return '<tr><td><input type="text" data-k="' + p + 'm' + i + '.i" value="' + esc(st[p + 'm' + i + '.i'] != null ? st[p + 'm' + i + '.i'] : m) + '"></td>' +
          ['p', 'l', 'c'].map(function (f) { return '<td><input type="' + (f === 'c' ? 'date' : 'text') + '"' + (f === 'c' ? ' required' : '') + ' data-k="' + p + 'm' + i + '.' + f + '" value="' + esc(st[p + 'm' + i + '.' + f] || '') + '"' + (f === 'l' && st[p + 'm' + i + '.g'] ? ' title="Leído del código ' + esc(st[p + 'm' + i + '.g']) + '"' : '') + '></td>'; }).join('') + '</tr>';
      }).join('');
      var hechos = e.pasos.filter(function (_, i) { return st[p + 'p' + i]; }).length;
      return '<section class="mfg-e" id="mfg-' + e.n + '">' +
        '<h3><b>' + e.n + '</b> ' + esc(e.t) + '</h3>' +
        '<div class="mfg-hr">' + campo(p + 'ini', ['h', 'Hora de inicio'], st[p + 'ini']) + campo(p + 'fin', ['h', 'Hora de término'], st[p + 'fin']) + '</div>' +
        (e.materiales ? '<h4>Materiales <button type="button" class="btn btn--quiet btn--mini" data-scan="' + e.n + '"' + (ro ? ' disabled' : '') + '>Escanear código</button></h4><div class="tablewrap"><table class="mfg-m"><thead><tr><th>Insumo</th><th>Proveedor</th><th>Lote</th><th>Caducidad</th></tr></thead><tbody>' + mats + '</tbody></table></div>' : '') +
        (e.campos ? '<h4>Datos</h4><div class="mfg-f">' + e.campos.map(function (c, i) { return campo(p + 'c' + i, c, st[p + 'c' + i]); }).join('') + '</div>' : '') +
        '<h4>Verificación <em>· punto, quién lo verificó y comentario</em></h4><ul class="mfg-p">' + e.pasos.map(function (t, i) {
          var k = p + 'p' + i, v = verif[k], ajeno = v && !mio(v), bloq = ro || ajeno;
          return '<li><label><input type="checkbox" data-k="' + k + '"' + (st[k] ? ' checked' : '') + (bloq ? ' disabled' : '') + '><span>' + esc(t) + '</span></label>' +
            '<span class="mfg-v">' + (v ? '<b title="' + esc(v.u) + ' · ' + fechaCorta(v.at) + '">' + esc(v.ini) + '</b>' : '') +
            '<input class="mfg-n" type="text" data-k="' + k + '.n" value="' + esc(st[k + '.n'] || '') + '" placeholder="Sin comentarios"' + (bloq ? ' disabled' : '') + '>' +
            (ajeno && !ro ? '<button type="button" class="linkish" data-rep="' + k + '" data-paso="' + esc(t) + '" data-ini="' + esc(v.ini) + '">Reportar</button>' : '') +
            '</span></li>';
        }).join('') + '</ul>' +
        '<h4>Comentarios</h4><textarea class="mfg-c" data-k="' + p + 'obs" rows="3">' + esc(st[p + 'obs'] || '') + '</textarea>' +
        '<div class="mfg-sig">' + firmaHtml(e.n, 'hizo', 'Realizó') + firmaHtml(e.n, 'rev', 'Revisó') + '</div>' +
        '<div class="mfg-save"><button type="button" class="btn btn--quiet" id="sv' + e.n + '" data-save="' + e.n + '"' + (ro ? ' disabled' : '') + '>Guardar etapa</button>' +
        '<small id="sg' + e.n + '">' + (g ? 'Guardado ' + fechaCorta(g.guardado) + ' por ' + esc(g.por) + ' · ' + g.hechos + ' de ' + g.total : 'Sin guardar · ' + hechos + ' de ' + e.pasos.length) + '</small></div>' +
        '</section>';
    }).join('');
    if (ro) [].forEach.call(el.querySelectorAll('input,select,textarea'), function (x) { x.disabled = true; });
    renderIx();
  }

  function firmaHtml(n, tipo, etiqueta) {
    var f = (firmas[n] || {})[tipo], ro = hoja && hoja.estado === 'cerrada';
    var otra = tipo === 'rev' && (firmas[n] || {}).hizo && (firmas[n] || {}).hizo.u === yo();
    if (f) return '<div class="mfg-f1"><span>' + etiqueta + '</span><b>' + esc(f.ini) + '</b><small>' + fechaCorta(f.at) + '</small>' +
      (!ro && mio(f) ? '<button type="button" class="linkish" data-firma="' + n + ':' + tipo + ':1">quitar</button>' : '') + '</div>';
    return '<div class="mfg-f1"><span>' + etiqueta + '</span>' +
      (ro ? '<b>—</b>' : '<button type="button" class="btn btn--quiet btn--mini" data-firma="' + n + ':' + tipo + ':0"' + (otra ? ' disabled title="La revisión la firma otra persona"' : '') + '>Firmar como ' + misIniciales() + '</button>') + '</div>';
  }

  function firmar(n, tipo, quitar) {
    call('/mfg/firmar', { id: hoja.id, etapa: n, tipo: tipo, quitar: !!quitar }).then(function (r) {
      if (!r.ok) {
        msg(r.data.error === 'revisor_igual' ? 'La revisión la tiene que firmar otra persona.' :
            r.data.error === 'firma_ajena' ? 'Esa firma es de otra persona.' : 'No se pudo firmar.');
        return;
      }
      firmas = r.data.firmas; render();
    });
  }

  function reportar(k, paso, ini) {
    var texto = prompt('¿Qué está mal en "' + paso + '"? Lo verificó ' + ini + '.');
    if (!texto) return;
    var n = (k.match(/^e(\d+)\./) || [])[1];
    call('/mfg/ticket', { id: hoja.id, etapa: n, paso: paso, verifico: ini, texto: texto }).then(function (r) {
      msg(r.ok ? 'Solicitud enviada' + (r.data.avisado ? ' y avisada por correo.' : '. Se verá en el portal.') : 'No se pudo enviar la solicitud.');
    });
  }

  function renderIx() {
    $('mfgIx').innerHTML = E.map(function (e) {
      var hechos = e.pasos.filter(function (_, i) { return datos['e' + e.n + '.p' + i]; }).length;
      var g = (hoja && hoja.etapas || {})[e.n];
      return '<li><a href="#mfg-' + e.n + '"><b>' + e.n + '</b> ' + esc(e.t) + '</a><small' + (g ? ' class="ok"' : '') + '>' + hechos + '/' + e.pasos.length + '</small></li>';
    }).join('');
  }

  function guardarEtapa(n) {
    if (!hoja) return;
    var p = 'e' + n + '.', patch = {}, d = draft();
    Object.keys(datos).forEach(function (k) { if (k.indexOf(p) === 0) patch[k] = datos[k]; });
    var e = E.filter(function (x) { return x.n === n; })[0];
    var hechos = e.pasos.filter(function (_, i) { return datos[p + 'p' + i]; }).length;
    var b = $('sv' + n); b.disabled = true; b.textContent = 'Guardando…';
    var head = {}; ['centro', 'lote', 'folio', 'peso', 'fecha', 'prod'].forEach(function (k) { head[k] = $('mfgHead')[k].value; });
    call('/mfg/save', { id: hoja.id, etapa: n, patch: patch, head: head, hechos: hechos, total: e.pasos.length }).then(function (r) {
      if (!r.ok) { b.disabled = false; b.textContent = 'Reintentar'; msg('No se guardó la etapa ' + n + '.'); return; }
      hoja.etapas = r.data.etapas; hoja.actualizado = r.data.guardado; verif = r.data.verif || verif;
      if ((r.data.rechazados || []).length) msg('Algunos renglones los verificó otra persona y no se cambiaron.');
      Object.keys(patch).forEach(function (k) { delete d[k]; }); draftSave(d);
      sucias[n] = false;
      b.textContent = 'Guardada'; b.classList.remove('btn--dirty');
      $('sg' + n).textContent = 'Guardado ' + fechaCorta(r.data.guardado) + ' · ' + hechos + ' de ' + e.pasos.length;
      render(); renderBar(); edadProducto();
    });
  }

  // Lectura del código de barras del insumo: llena lote y caducidad sin escribirlos.
  function escanear(n) {
    if (!window.YCTScan) { msg('El lector no está disponible.'); return; }
    var e = E.filter(function (x) { return x.n === n; })[0];
    window.YCTScan.abrir('Insumo de la etapa ' + n, function (g, crudo) {
      var p = 'e' + n + '.', filas = (e.materiales || []).length + 2, destino = -1;
      for (var i = 0; i < filas; i++) if (g.gtin && datos[p + 'm' + i + '.g'] === g.gtin) { destino = i; break; }
      if (destino < 0) for (var i2 = 0; i2 < filas; i2++) {
        var nom = datos[p + 'm' + i2 + '.i'] != null ? datos[p + 'm' + i2 + '.i'] : (e.materiales || [])[i2] || '';
        if (nom && !datos[p + 'm' + i2 + '.l']) { destino = i2; break; }
      }
      if (destino < 0) for (var i3 = 0; i3 < filas; i3++) {
        var nom3 = datos[p + 'm' + i3 + '.i'] != null ? datos[p + 'm' + i3 + '.i'] : (e.materiales || [])[i3] || '';
        if (!nom3 && !datos[p + 'm' + i3 + '.l']) { destino = i3; break; }
      }
      if (destino < 0) { msg('Ya no hay renglón libre en los materiales de esta etapa.'); return; }
      var base = p + 'm' + destino + '.';
      if (g.lote) put(base + 'l', g.lote);
      if (g.caducidad) put(base + 'c', g.caducidad);
      if (g.gtin) put(base + 'g', g.gtin);
      render();
      msg(crudo ? 'El código no venía en formato GS1: se guardó tal cual en el lote.' :
        'Renglón ' + (destino + 1) + ': lote ' + (g.lote || '—') + (g.caducidad ? ', caducidad ' + g.caducidad : '') + '.');
      // El nombre del insumo se pide al control de reactivos; si no contesta, se escribe a mano.
      if (!g.gtin) return;
      call('/mfg/insumo', { gtin: g.gtin }).then(function (r) {
        var pr = r.ok && r.data.encontrado && r.data.producto;
        if (!pr) {
          if (!datos[base + 'i'] && !(e.materiales || [])[destino]) { put(base + 'i', 'GTIN ' + g.gtin); render(); }
          if (r.ok && r.data.sin_conexion) msg('El lote y la caducidad quedaron puestos. El nombre escríbelo: el control de reactivos no está conectado.');
          return;
        }
        put(base + 'i', pr.nombre || pr.hoja);
        if (pr.proveedor || pr.fabricante) put(base + 'p', pr.proveedor || pr.fabricante);
        render();
        msg('Renglón ' + (destino + 1) + ': ' + (pr.nombre || pr.hoja) + ', lote ' + (g.lote || '—') + (g.caducidad ? ', caducidad ' + g.caducidad : '') + '.');
      });
    });
  }

  function bind() {
    var el = $('mfgList');
    el.addEventListener('input', function (ev) {
      var f = ev.target.closest('[data-k]'); if (!f) return;
      put(f.dataset.k, f.type === 'checkbox' ? f.checked : f.value);
    });
    el.addEventListener('change', function (ev) {
      var f = ev.target.closest('[data-k]'); if (!f) return;
      put(f.dataset.k, f.type === 'checkbox' ? f.checked : f.value);
      if (f.type === 'checkbox') renderIx();
    });
    el.addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-save]'); if (b) return guardarEtapa(+b.dataset.save);
      var sc = ev.target.closest('button[data-scan]'); if (sc) return escanear(+sc.dataset.scan);
      var f = ev.target.closest('button[data-firma]');
      if (f) { var q = f.dataset.firma.split(':'); return firmar(+q[0], q[1], q[2] === '1'); }
      var rp = ev.target.closest('button[data-rep]');
      if (rp) return reportar(rp.dataset.rep, rp.dataset.paso, rp.dataset.ini);
    });
    $('mfgIx').addEventListener('click', function (ev) {
      var a = ev.target.closest('a'); if (!a) return; ev.preventDefault();
      var t = document.querySelector(a.getAttribute('href')); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('mfgSel').addEventListener('change', function () { if (this.value) cargar(this.value); });
    $('mfgNew').addEventListener('click', function () {
      var lote = prompt('Lote del producto (por ejemplo CART-2026-07):');
      if (!lote) return;
      call('/mfg/new', { head: { lote: lote } }).then(function (r) {
        if (!r.ok) { msg(r.data && r.data.error === 'lote_duplicado' ? 'Ya hay una hoja abierta con ese lote.' : 'No se pudo crear la hoja.'); return; }
        hoja = null; listar(r.data.hoja.id).then(function () { msg('Hoja creada.'); });
      });
    });
    $('mfgHead').addEventListener('change', function () {
      if (!hoja) return;
      var head = {}; ['centro', 'lote', 'folio', 'peso', 'fecha', 'prod'].forEach(function (k) { head[k] = $('mfgHead')[k].value; });
      call('/mfg/save', { id: hoja.id, head: head }).then(function (r) {
        if (r.ok) { Object.assign(hoja, head); $('mfgPhC').textContent = hoja.centro || ''; listar(hoja.id); msg('Datos del lote guardados.'); }
      });
    });
    $('mfgClose').addEventListener('click', function () {
      if (!hoja || !confirm('Cerrar la hoja del lote ' + hoja.lote + '. Después solo un administrador puede reabrirla.')) return;
      var pend = Object.keys(sucias).filter(function (k) { return sucias[k]; });
      if (pend.length && !confirm('Hay etapas sin guardar (' + pend.join(', ') + '). ¿Cerrar de todos modos?')) return;
      call('/mfg/close', { id: hoja.id }).then(function (r) { if (r.ok) { hoja.estado = 'cerrada'; hoja.cerrado = { fecha: new Date().toISOString() }; cargar(hoja.id).then(function () { listar(hoja.id); }); } });
    });
    $('mfgReopen').addEventListener('click', function () {
      if (!hoja) return;
      call('/mfg/reopen', { id: hoja.id }).then(function (r) { if (r.ok) cargar(hoja.id).then(function () { listar(hoja.id); }); });
    });
    $('mfgDel').addEventListener('click', function () {
      if (!hoja) return;
      $('delQue').textContent = 'Lote ' + hoja.lote + (hoja.folio ? ' · folio ' + hoja.folio : '') + '.';
      $('delForm').reset(); $('delMsg').textContent = '';
      $('dlgDel').showModal();
      setTimeout(function () { $('delForm').user.focus(); }, 60);
    });
    $('delNo').addEventListener('click', function () { $('dlgDel').close(); });
    $('delOk').addEventListener('click', function () {
      var f = $('delForm');
      if (!f.user.value.trim() || !f.password.value) { $('delMsg').textContent = 'Escribe tu usuario y tu contraseña.'; return; }
      $('delMsg').textContent = 'Verificando…';
      call('/mfg/delete', { id: hoja.id, user: f.user.value.trim(), password: f.password.value, motivo: f.motivo.value.trim() }).then(function (r) {
        if (!r.ok) {
          $('delMsg').textContent = r.data.error === 'bad_password' ? 'Contraseña incorrecta.'
            : r.data.error === 'usuario_no_coincide' ? 'Ese no es el usuario con el que entraste.'
            : 'No se pudo eliminar.';
          return;
        }
        try { localStorage.removeItem(DKEY()); } catch (e) {}
        $('dlgDel').close();
        var borrada = hoja.lote; hoja = null; datos = {}; verif = {}; firmas = {}; sucias = {};
        listar().then(function () { msg('Se eliminó la hoja del lote ' + borrada + '.'); });
      });
    });
    $('mfgPrint').addEventListener('click', function () {
      var ctl = 'YCT-FMT-008 hoja de trabajo de manufactura CAR-T' + (hoja && hoja.lote ? ' · lote ' + hoja.lote : '');
      $('pageBoxes').textContent = '@media print { @page { size: letter; margin: 15mm 15mm 18mm; @top-left { content: ""; } @top-center { content: ""; } @top-right { content: ""; } @bottom-left { content: "' + ctl.replace(/"/g, '') + '"; font: 8pt sans-serif; color: #506267; } @bottom-center { content: "Página " counter(page) " de " counter(pages); font: 8pt sans-serif; color: #506267; } @bottom-right { content: ""; } } }';
      document.body.classList.add('print-mfg');
      window.print();
      setTimeout(function () { document.body.classList.remove('print-mfg'); }, 400);
    });
    window.addEventListener('beforeunload', function (ev) {
      if (Object.keys(sucias).some(function (k) { return sucias[k]; })) { ev.preventDefault(); ev.returnValue = ''; }
    });
  }

  // ---- Solicitudes de atención (solo administradores) ----
  function renderSol(ts) {
    $('solVacio').hidden = !!ts.length;
    $('solList').innerHTML = ts.map(function (t) {
      return '<li class="sol-i' + (t.estado === 'atendida' ? ' sol-i--ok' : '') + '">' +
        '<div class="sol-h"><b>' + esc(t.lote) + '</b> · etapa ' + esc(t.etapa) + ' · ' + esc(t.ini) + ' reporta algo que verificó ' + esc(t.verifico) +
        '<small>' + fechaCorta(t.creado) + '</small></div>' +
        '<p class="sol-p">' + esc(t.paso) + '</p><p>' + esc(t.texto) + '</p>' +
        (t.estado === 'atendida'
          ? '<p class="sol-r">Atendida ' + fechaCorta(t.cerrado && t.cerrado.fecha) + (t.respuesta ? ' · ' + esc(t.respuesta) : '') + '</p>'
          : '<button type="button" class="btn btn--quiet btn--mini" data-sol="' + t.id + '">Marcar atendida</button>') +
        '</li>';
    }).join('');
  }
  function cargarSol() {
    call('/mfg/tickets', {}).then(function (r) { if (r.ok) renderSol(r.data.tickets || []); });
  }

  if ($('mfgList')) {
    bind();
    $('solList').addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-sol]'); if (!b) return;
      var resp = prompt('¿Qué se hizo con esta solicitud? (opcional)') || '';
      call('/mfg/ticket/close', { id: b.dataset.sol, respuesta: resp }).then(function (r) { if (r.ok) cargarSol(); });
    });
    document.addEventListener('click', function (ev) {
      if (ev.target.closest('#tb-qsol')) cargarSol();
    }, true);
    document.addEventListener('click', function (ev) {
      if (loaded) return;
      if (ev.target.closest('#tb-qmfg')) { loaded = true; listar(); if (isAdmin()) $('tb-qsol').hidden = false; }
    }, true);
  }
})();
