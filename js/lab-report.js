// Informe de resultados de YoCellTherapy Laboratorio (formato YCL-FMT-001). Lo usan el portal del personal y la consulta del paciente.
(function () {
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="translate(256 256) scale(1.55) translate(-256 -256)"><circle cx="256" cy="256" r="96" fill="#D6F1E9"/><circle cx="256" cy="256" r="150" fill="none" stroke="#43C6A5" stroke-width="24"/><path d="M202 199L256 260.5L310 199M256 260.5V323.5" fill="none" stroke="#0C1A1D" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/><circle cx="371.8" cy="183.8" r="28" fill="#7F9CFF"/></g></svg>';
  // Como imagen para que el encabezado se repita bien en cada hoja impresa
  var LOGO = '<img class="lr-logo" alt="" src="data:image/svg+xml;charset=utf-8,' + encodeURIComponent(LOGO_SVG) + '">';
  function dt(iso, withTime) {
    if (!iso) return '—';
    var d = new Date(iso); if (isNaN(d)) return esc(iso);
    var p = function (n) { return String(n).padStart(2, '0'); };
    var s = p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear();
    return withTime === false ? s : s + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function edad(nac, at) {
    if (!nac) return '—';
    var b = new Date(nac + 'T12:00:00'), a = at ? new Date(at) : new Date();
    var y = a.getFullYear() - b.getFullYear(), m = a.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && a.getDate() < b.getDate())) y--;
    if (y >= 2) return y + ' años';
    var months = (a.getFullYear() - b.getFullYear()) * 12 + a.getMonth() - b.getMonth() - (a.getDate() < b.getDate() ? 1 : 0);
    return Math.max(0, months) + ' meses';
  }
  function refFor(pa, sexo) { if (!pa.ref) return null; return pa.ref.min !== undefined ? pa.ref : (pa.ref[sexo] || pa.ref.M); }
  function refText(pa, sexo) {
    if (pa.refTxt) return pa.refTxt;
    var r = refFor(pa, sexo); if (!r) return '';
    var f = function (n) { return Number(n).toFixed(pa.dec == null ? 1 : pa.dec); };
    return f(r.min) + ' – ' + f(r.max);
  }
  // Bandera: A alto, B bajo, CA crítico alto, CB crítico bajo
  function flag(pa, v, sexo) {
    if (pa.tipo === 'texto') return (pa.refTxt && v && String(v).trim().toLowerCase() !== String(pa.def || pa.refTxt).toLowerCase()) ? '*' : '';
    var x = parseFloat(String(v).replace(',', '.')); if (isNaN(x)) return '';
    if (pa.crit && pa.crit.low != null && x < pa.crit.low) return 'CB';
    if (pa.crit && pa.crit.high != null && x > pa.crit.high) return 'CA';
    var r = refFor(pa, sexo); if (!r) return '';
    if (x < r.min) return 'B'; if (x > r.max) return 'A'; return '';
  }
  function siVal(pa, v) {
    if (!pa.si || pa.tipo === 'texto') return '';
    var x = parseFloat(String(v).replace(',', '.')); if (isNaN(x)) return '';
    var y = x * pa.si.factor, d = y >= 100 ? 0 : y >= 10 ? 1 : 2;
    return y.toFixed(d);
  }
  function render(data, opts) {
    opts = opts || {};
    var o = data.orden, p = data.paciente, lab = data.lab, sexo = p.sexo === 'F' ? 'F' : 'M';
    var fechaInforme = o.validacion ? o.validacion.fecha : null;
    var qr = '';
    if (opts.clave && window.qrcode) {
      var url = location.origin + '/laboratorio/resultados/?folio=' + encodeURIComponent(o.folio) + '&clave=' + encodeURIComponent(opts.clave);
      var q = qrcode(0, 'M'); q.addData(url); q.make(); qr = '<div class="lr-qr">' + q.createSvgTag({ cellSize: 2, margin: 0, scalable: true }) + '<span>Consulta en línea</span></div>';
    }
    var sections = (o.estudios || []).map(function (code) {
      var est = data.catalogo.filter(function (c) { return c.code === code; })[0]; if (!est) return '';
      var res = (o.resultados || {})[code] || {}, last = null, rows = '';
      est.params.forEach(function (pa) {
        var v = res[pa.k]; if (v === undefined || v === '') return;
        if (pa.grupo && pa.grupo !== last) { rows += '<tr class="lr-grp"><td colspan="6">' + esc(pa.grupo) + '</td></tr>'; last = pa.grupo; }
        var f = flag(pa, v, sexo), si = siVal(pa, v);
        rows += '<tr' + (f ? ' class="lr-out"' : '') + '><td>' + esc(pa.n) + '</td><td class="lr-v">' + esc(v) + '</td><td class="lr-f">' + esc(f) + '</td><td>' + esc(pa.u || '') + '</td><td>' + esc(refText(pa, sexo)) + '</td><td class="lr-si">' + (si ? esc(si) + ' ' + esc(pa.si.unit) : '') + '</td></tr>';
      });
      return '<section class="lr-est"><h3>' + esc(est.nombre) + '</h3><table><thead><tr><th>Parámetro</th><th>Resultado</th><th></th><th>Unidades</th><th>Valores de referencia</th><th>Unidades internacionales</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<p class="lr-meta"><span><b>Muestra:</b> ' + esc(est.muestra) + '</span><span><b>Método:</b> ' + esc(est.metodo) + '</span></p>' +
        (res._obs ? '<p class="lr-obs"><b>Observaciones:</b> ' + esc(res._obs) + '</p>' : '') + '</section>';
    }).join('');
    var head = '<header class="lr-head"><div class="lr-brand">' + LOGO + '<div><p class="lr-mark">Yo<b>Cell</b>Therapy</p><p class="lr-sub">Laboratorio</p></div></div><div class="lr-title"><p>Informe de resultados</p><span>' + esc(lab.direccion) + '</span></div></header>';
    var pat = '<section class="lr-pat"><dl>' +
      '<div class="w2"><dt>Paciente</dt><dd><b>' + esc(p.nombre) + '</b></dd></div><div><dt>Folio</dt><dd><b>' + esc(o.folio) + '</b></dd></div>' +
      '<div><dt>Edad</dt><dd>' + esc(edad(p.nac, o.fecha)) + '</dd></div><div><dt>Sexo</dt><dd>' + (sexo === 'F' ? 'Femenino' : 'Masculino') + '</dd></div><div><dt>Fecha de nacimiento</dt><dd>' + dt(p.nac + 'T12:00:00', false) + '</dd></div>' +
      '<div class="w2"><dt>Médico</dt><dd>' + esc(o.medico) + '</dd></div><div><dt>Procedencia</dt><dd>' + esc(o.procedencia) + '</dd></div>' +
      '<div><dt>Registro</dt><dd>' + dt(o.fecha) + '</dd></div><div><dt>Toma de muestra</dt><dd>' + dt(o.toma && o.toma.fecha) + '</dd></div><div><dt>Fecha del informe</dt><dd>' + dt(fechaInforme) + '</dd></div>' +
      '</dl>' + qr + '</section>';
    var sign = '<section class="lr-sign"><div><div class="lr-firma-sp"></div><dt>Químico analista</dt><dd>' + esc(o.captura ? o.captura.nombre : '—') + '</dd><dd class="sm">Captura: ' + dt(o.captura && o.captura.fecha) + '</dd></div>' +
      '<div>' + (o.validacion && lab.firma ? '<img class="lr-firma" alt="Firma del responsable sanitario" src="' + esc(lab.firma) + '">' : '<div class="lr-firma-sp"></div>') + '<dt>Responsable sanitario</dt><dd>' + esc(lab.responsable) + '</dd><dd class="sm">Cédula profesional ' + esc(lab.cedula) + '</dd><dd class="sm">' + (o.validacion ? 'Validó: ' + dt(o.validacion.fecha) : '<b>Resultado preliminar, sin validar</b>') + '</dd></div></section>';
    var notes = '<section class="lr-notes"><p><b>Notas:</b> A = Alto · B = Bajo · CA = Crítico alto · CB = Crítico bajo · * = Diferente al valor esperado. Valores de referencia para adultos. Unidades internacionales (SI) como referencia.</p><p>Los resultados deben ser interpretados por su médico. Este informe no debe reproducirse parcialmente sin autorización del laboratorio. Información confidencial.</p></section>';
    var foot = '<footer class="lr-foot"><span>' + esc(lab.formato) + ', versión ' + esc(lab.version) + '</span><span>' + esc(lab.nombre) + ' · ' + esc(lab.contacto) + '</span></footer>';
    return '<article class="lab-report' + (o.validacion ? '' : ' lr-draft') + '"><table class="lr-page"><thead><tr><td>' + head + '</td></tr></thead><tbody><tr><td>' + pat + sections + sign + notes + '</td></tr></tbody><tfoot><tr><td>' + foot + '</td></tr></tfoot></table></article>';
  }
  // Imprime el informe solo (sin el resto de la página), con "Página X de Y" al pie.
  function print(data, opts) {
    var box = document.getElementById('labReportPrint');
    if (!box) { box = document.createElement('div'); box.id = 'labReportPrint'; document.body.appendChild(box); }
    box.innerHTML = render(data, opts);
    var qms = document.getElementById('pageBoxes'); if (qms) qms.textContent = '';
    var st = document.getElementById('labReportPage');
    if (!st) { st = document.createElement('style'); st.id = 'labReportPage'; document.head.appendChild(st); }
    st.textContent = '@media print { @page { size: letter; margin: 12mm 12mm 14mm; @top-left { content: \"\"; } @top-center { content: \"\"; } @top-right { content: \"\"; } @bottom-left { content: \"\"; } @bottom-right { content: \"\"; } @bottom-center { content: "Página " counter(page) " de " counter(pages); font: 8pt sans-serif; color: #506267; } } }';
    document.body.classList.add('printing-report');
    var done = function () { document.body.classList.remove('printing-report'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(function () { window.print(); setTimeout(done, 1500); }, 60);
  }
  window.YCTLabReport = { render: render, print: print, flag: flag, refText: refText, edad: edad, dt: dt };
})();
