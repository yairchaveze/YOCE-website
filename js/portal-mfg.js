// Hoja de trabajo de manufactura CAR-T (YCT-FMT-008).
// Formato propio de la unidad, en español. Las etapas siguen el proceso real;
// los criterios, los campos y la redacción son nuestros.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  // tipos de campo: t texto · n número · f fecha · h hora · s selección
  var E = [
    { n: 1, t: 'Recepción e inspección del producto de aféresis',
      campos: [['t', 'Identificador del producto'], ['f', 'Fecha de recepción'], ['h', 'Hora de recepción'],
        ['s', 'Tipo de producto', ['Autólogo', 'Alogénico']], ['n', 'Temperatura de transporte (°C)'],
        ['f', 'Fin de la aféresis (fecha)'], ['h', 'Fin de la aféresis (hora)'], ['n', 'Edad del producto (horas)'],
        ['n', 'Longitud de la línea (cm)']],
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

  var KEY = 'yct.qc.mfg';
  function state() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function put(k, v) { var st = state(); st[k] = v; save(st); }

  function campo(k, c, v) {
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
    var st = state(), el = $('mfgList'); if (!el) return;
    el.innerHTML = E.map(function (e) {
      var p = 'e' + e.n + '.';
      var mats = (e.materiales || []).concat(['', '']).map(function (m, i) {
        return '<tr><td><input type="text" data-k="' + p + 'm' + i + '.i" value="' + esc(st[p + 'm' + i + '.i'] != null ? st[p + 'm' + i + '.i'] : m) + '"></td>' +
          ['p', 'l', 'c'].map(function (f) { return '<td><input type="' + (f === 'c' ? 'date' : 'text') + '" data-k="' + p + 'm' + i + '.' + f + '" value="' + esc(st[p + 'm' + i + '.' + f] || '') + '"></td>'; }).join('') + '</tr>';
      }).join('');
      return '<section class="mfg-e" id="mfg-' + e.n + '">' +
        '<h3><b>' + e.n + '</b> ' + esc(e.t) + '</h3>' +
        '<div class="mfg-hr">' + campo(p + 'ini', ['h', 'Hora de inicio'], st[p + 'ini']) + campo(p + 'fin', ['h', 'Hora de término'], st[p + 'fin']) + '</div>' +
        (e.materiales ? '<h4>Materiales</h4><div class="tablewrap"><table class="mfg-m"><thead><tr><th>Insumo</th><th>Proveedor</th><th>Lote</th><th>Caducidad</th></tr></thead><tbody>' + mats + '</tbody></table></div>' : '') +
        (e.campos ? '<h4>Datos</h4><div class="mfg-f">' + e.campos.map(function (c, i) { return campo(p + 'c' + i, c, st[p + 'c' + i]); }).join('') + '</div>' : '') +
        '<h4>Verificación</h4><ul class="mfg-p">' + e.pasos.map(function (t, i) {
          var k = p + 'p' + i;
          return '<li><label><input type="checkbox" data-k="' + k + '"' + (st[k] ? ' checked' : '') + '><span>' + esc(t) + '</span></label>' +
            '<input class="mfg-n" type="text" data-k="' + k + '.n" value="' + esc(st[k + '.n'] || '') + '" placeholder="iniciales u observación"></li>';
        }).join('') + '</ul>' +
        '<h4>Comentarios</h4><textarea class="mfg-c" data-k="' + p + 'obs" rows="3">' + esc(st[p + 'obs'] || '') + '</textarea>' +
        '<div class="mfg-sig">' + campo(p + 'hizo', ['t', 'Realizó'], st[p + 'hizo']) + campo(p + 'fhizo', ['f', 'Fecha'], st[p + 'fhizo']) +
        campo(p + 'rev', ['t', 'Revisó'], st[p + 'rev']) + campo(p + 'frev', ['f', 'Fecha'], st[p + 'frev']) + '</div>' +
        '</section>';
    }).join('');
    renderIx();
  }
  function renderIx() {
    var st = state();
    $('mfgIx').innerHTML = E.map(function (e) {
      var tot = e.pasos.length, hechos = e.pasos.filter(function (_, i) { return st['e' + e.n + '.p' + i]; }).length;
      return '<li><a href="#mfg-' + e.n + '"><b>' + e.n + '</b> ' + esc(e.t) + '</a><small>' + hechos + '/' + tot + '</small></li>';
    }).join('');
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
    $('mfgIx').addEventListener('click', function (ev) {
      var a = ev.target.closest('a'); if (!a) return; ev.preventDefault();
      var t = document.querySelector(a.getAttribute('href')); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('mfgHead').addEventListener('input', function (ev) {
      var f = ev.target.closest('[name]'); if (f) put('h.' + f.name, f.value);
    });
    $('mfgReset').addEventListener('click', function () {
      if (!confirm('Se borra todo lo capturado en esta hoja. ¿Seguir?')) return;
      save({}); $('mfgHead').reset(); render();
      $('mfgMsg').textContent = 'Hoja en blanco.'; setTimeout(function () { $('mfgMsg').textContent = ''; }, 2500);
    });
    $('mfgPrint').addEventListener('click', function () {
      var lote = $('mfgHead').lote.value;
      var ctl = 'YCT-FMT-008 hoja de trabajo de manufactura CAR-T' + (lote ? ' · lote ' + lote : '');
      $('pageBoxes').textContent = '@media print { @page { size: letter; margin: 15mm 15mm 18mm; @top-left { content: ""; } @top-center { content: ""; } @top-right { content: ""; } @bottom-left { content: "' + ctl.replace(/"/g, '') + '"; font: 8pt sans-serif; color: #506267; } @bottom-center { content: "Página " counter(page) " de " counter(pages); font: 8pt sans-serif; color: #506267; } @bottom-right { content: "yocelltherapy.com"; font: 8pt sans-serif; color: #506267; } } }';
      document.body.classList.add('print-mfg');
      window.print();
      setTimeout(function () { document.body.classList.remove('print-mfg'); }, 400);
    });
    var st = state(), h = $('mfgHead');
    ['lote', 'folio', 'peso', 'fecha', 'prod'].forEach(function (n) { if (h[n] && st['h.' + n]) h[n].value = st['h.' + n]; });
  }

  if ($('mfgList')) { render(); bind(); }
})();
