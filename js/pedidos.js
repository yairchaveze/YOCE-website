// Pedidos: cotejo de tres vías (pedido, recepción y factura) dentro de Administración.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  if (!$('p-ped')) return;
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var r2 = function (n) { return Math.round((+n + Number.EPSILON) * 100) / 100; };
  var money = function (n) { return '$' + (+n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var dmy = function (d) { return (d || '').slice(0, 10).split('-').reverse().join('/'); };
  var today = function () { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  var pedidos = [], loaded = false;
  function call(p, b) { return window.YCT.call(p, b).then(function (r) { if (r.status === 401) { window.YCT.expired(); throw new Error('sesion'); } return r; }); }
  var gastos = function () { return (window.YCT_ADM && window.YCT_ADM.gastos()) || []; };
  var gastoById = function (id) { return gastos().find(function (g) { return g.id === id; }); };

  // --- Cotejo (función pura) ---
  function cotejo(p, gs) {
    var f = 1 + (+p.ivaPct >= 0 ? +p.ivaPct : 16) / 100, parts = p.partidas || [];
    var ped = r2(parts.reduce(function (s, x) { return s + (+x.c || 0) * (+x.p || 0) * f; }, 0));
    var rec = r2(parts.reduce(function (s, x) { return s + (+x.r || 0) * (+x.p || 0) * f; }, 0));
    var fac = r2((p.facturas || []).reduce(function (s, id) { var g = gs.find(function (x) { return x.id === id; }); return s + (g ? +g.total || 0 : 0); }, 0));
    var tol = 1, out = { ped: ped, rec: rec, fac: fac };
    var completo = parts.length && parts.every(function (x) { return (+x.r || 0) >= (+x.c || 0); });
    if (fac > rec + tol) { out.t = 'bad'; out.m = (p.pagado ? 'Pagaste de más: ' : 'No la pagues completa: ') + 'facturaron ' + money(fac - rec) + ' más de lo que ha llegado.'; }
    else if (fac === 0) { out.t = rec > 0 ? 'warn' : ''; out.m = rec > 0 ? 'Llegó ' + money(rec) + ' y falta vincular la factura.' : 'Esperando entrega.'; }
    else if (fac < rec - tol) { out.t = 'warn'; out.m = 'Falta facturar ' + money(rec - fac) + ' de lo recibido.'; }
    else if (!completo) { out.t = 'warn'; out.m = 'Entrega parcial: lo facturado coincide con lo recibido, pero faltan partidas por llegar.'; }
    else { out.t = 'ok'; out.m = 'Cuadra: pedido, recepción y factura coinciden.'; }
    return out;
  }
  window.YCT_COTEJO = cotejo;

  function load() {
    return call('/adm/ped/list').then(function (r) { pedidos = r.body.items || []; loaded = true; render(); });
  }
  document.addEventListener('yct:ped', function () { if (!loaded) load().catch(function () {}); else render(); });
  var save = function (p) {
    return call('/adm/ped/save', { item: p }).then(function (r) {
      if (r.status !== 200) throw new Error('save');
      var i = pedidos.findIndex(function (x) { return x.id === r.body.item.id; });
      if (i >= 0) pedidos[i] = r.body.item; else pedidos.push(r.body.item);
      return r.body.item;
    });
  };

  // --- Lista ---
  function render() {
    var gs = gastos(), show = $('pFilt').value, linked = {};
    pedidos.forEach(function (p) { (p.facturas || []).forEach(function (id) { linked[id] = 1; }); });
    var rows = pedidos.slice().sort(function (a, b) { return (b.fecha || '').localeCompare(a.fecha || '') || (b.folio || '').localeCompare(a.folio || ''); })
      .filter(function (p) { if (show === 'all') return true; var c = cotejo(p, gs); return !(c.t === 'ok' && p.pagado); });
    $('pEmpty').hidden = rows.length > 0;
    $('pList').innerHTML = rows.map(function (p) { return card(p, gs); }).join('');
    // facturas de compra de equipo o material que no tienen pedido
    var cut = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
    var sin = gs.filter(function (g) { return g.tieneXml && !linked[g.id] && (g.categoria === 'Equipo de laboratorio' || g.categoria === 'Material y reactivos') && (g.fecha || '') >= cut; });
    $('pSin').innerHTML = sin.length ? '<h3>Facturas sin pedido <small>equipo y material, últimos 4 meses</small></h3><ul>' + sin.map(function (g) { return '<li>' + esc(dmy(g.fecha)) + ' · <b>' + esc(g.emisorNombre || g.emisorRfc || '—') + '</b> · ' + money(g.total) + (g.concepto ? ' · <small>' + esc(g.concepto.slice(0, 80)) + '</small>' : '') + '</li>'; }).join('') + '</ul>' : '';
    $('pSin').hidden = !sin.length;
  }
  function card(p, gs) {
    var c = cotejo(p, gs), parts = p.partidas || [], f = 1 + (+p.ivaPct >= 0 ? +p.ivaPct : 16) / 100;
    var tr = parts.map(function (x) {
      var pend = Math.max(0, (+x.c || 0) - (+x.r || 0));
      return '<tr><td>' + esc(x.d) + '</td><td class="num">' + esc(x.c) + '</td><td class="num">' + esc(x.r || 0) + (pend && (+x.r || 0) > 0 ? ' <small>(faltan ' + pend + ')</small>' : '') + '</td><td class="num">' + money(x.p) + '</td><td class="num">' + money((+x.c || 0) * (+x.p || 0)) + '</td></tr>';
    }).join('');
    var links = (p.facturas || []).map(function (id) { var g = gastoById(id); return '<span class="pill">' + esc(g ? (g.emisorNombre || 'Factura') + ' ' + money(g.total) : 'Factura eliminada') + ' <button type="button" class="x" data-unlink="' + esc(p.id) + '|' + esc(id) + '" aria-label="Quitar factura">×</button></span>'; }).join(' ');
    var avail = gs.filter(function (g) { return g.tieneXml && (p.facturas || []).indexOf(g.id) < 0; })
      .sort(function (a, b) { var ma = p.proveedor && (a.emisorNombre || '').toLowerCase().indexOf(p.proveedor.toLowerCase().slice(0, 6)) >= 0 ? 0 : 1, mb = p.proveedor && (b.emisorNombre || '').toLowerCase().indexOf(p.proveedor.toLowerCase().slice(0, 6)) >= 0 ? 0 : 1; return ma - mb || (b.fecha || '').localeCompare(a.fecha || ''); }).slice(0, 40);
    var sel = '<select data-link="' + esc(p.id) + '" aria-label="Vincular factura"><option value="">Vincular factura…</option>' + avail.map(function (g) { return '<option value="' + esc(g.id) + '">' + esc(dmy(g.fecha) + ' · ' + (g.emisorNombre || g.emisorRfc || '—') + ' · ' + money(g.total)) + '</option>'; }).join('') + '</select>';
    var rec = parts.some(function (x) { return (+x.r || 0) < (+x.c || 0); }) ? '<button type="button" class="btn btn--quiet" data-rec="' + esc(p.id) + '">Registrar recepción</button>' : '';
    return '<article class="ped" data-id="' + esc(p.id) + '"><header><div><b>' + esc(p.folio) + '</b> · ' + esc(p.proveedor) + ' <small>' + esc(dmy(p.fecha)) + (p.pagado ? ' · pagado ' + esc(dmy(p.fechaPago)) : '') + '</small></div><span class="pill ' + c.t + '">' + esc(c.t === 'ok' ? 'Cuadra' : c.t === 'bad' ? 'Revisar' : c.t === 'warn' ? 'Pendiente' : 'En espera') + '</span></header>' +
      '<div class="tablewrap"><table class="ft"><thead><tr><th scope="col">Partida</th><th scope="col" class="num">Pedido</th><th scope="col" class="num">Recibido</th><th scope="col" class="num">Precio unit.</th><th scope="col" class="num">Subtotal</th></tr></thead><tbody>' + tr + '</tbody></table></div>' +
      '<div class="tri"><div><span>Pedido (con IVA)</span><b>' + money(c.ped) + '</b></div><div><span>Recibido</span><b>' + money(c.rec) + '</b></div><div><span>Facturado</span><b>' + money(c.fac) + '</b></div></div>' +
      '<p class="veredicto ' + c.t + '" role="status">' + esc(c.m) + '</p>' +
      (links ? '<p class="links">' + links + '</p>' : '') + (p.notas ? '<p class="note">' + esc(p.notas) + '</p>' : '') +
      '<div class="acts2">' + rec + sel + '<label class="cob"><input type="checkbox" data-pay="' + esc(p.id) + '"' + (p.pagado ? ' checked' : '') + '> Pagado</label><button type="button" class="btn btn--quiet" data-del="' + esc(p.id) + '">Eliminar</button></div>' +
      '<form class="recf" data-recf="' + esc(p.id) + '" hidden><fieldset><legend>¿Cuánto llegó ahora?</legend>' + parts.map(function (x, i) { var pend = Math.max(0, (+x.c || 0) - (+x.r || 0)); return pend ? '<label>' + esc(x.d) + ' <small>(faltan ' + pend + ')</small><input type="number" min="0" max="' + pend + '" step="any" value="' + pend + '" data-i="' + i + '"></label>' : ''; }).join('') + '<div class="nf-act"><button class="btn" type="submit">Guardar recepción</button><button type="button" class="btn btn--quiet" data-recx="1">Cancelar</button></div></fieldset></form></article>';
  }
  $('pFilt').addEventListener('change', render);
  var find = function (id) { return pedidos.find(function (x) { return x.id === id; }); };
  $('pList').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var art = b.closest('.ped'), p = art && find(art.dataset.id);
    if (b.dataset.rec) { art.querySelector('.recf').hidden = false; b.hidden = true; return; }
    if (b.dataset.recx) { art.querySelector('.recf').hidden = true; render(); return; }
    if (b.dataset.unlink) { var ids = b.dataset.unlink.split('|'), q = find(ids[0]); q.facturas = (q.facturas || []).filter(function (x) { return x !== ids[1]; }); save(q).then(render); return; }
    if (b.dataset.del) {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '¿Seguro?'; return; }
      call('/adm/ped/delete', { id: b.dataset.del }).then(function () { pedidos = pedidos.filter(function (x) { return x.id !== b.dataset.del; }); render(); });
    }
  });
  $('pList').addEventListener('change', function (e) {
    var t = e.target, p;
    if (t.dataset.link && t.value) { p = find(t.dataset.link); p.facturas = (p.facturas || []).concat([t.value]); save(p).then(render); }
    else if (t.dataset.pay) { p = find(t.dataset.pay); p.pagado = t.checked; p.fechaPago = t.checked ? today() : ''; save(p).then(render); }
  });
  $('pList').addEventListener('submit', function (e) {
    var fm = e.target.closest('form[data-recf]'); if (!fm) return; e.preventDefault();
    var p = find(fm.dataset.recf); p.recepciones = (p.recepciones || []).slice(-30); var item = { f: today(), items: [] };
    [].forEach.call(fm.querySelectorAll('input[data-i]'), function (inp) {
      var i = +inp.dataset.i, n = Math.max(0, +inp.value || 0); if (!n) return;
      var x = p.partidas[i]; x.r = r2((+x.r || 0) + Math.min(n, Math.max(0, (+x.c || 0) - (+x.r || 0)))); item.items.push({ i: i, c: n });
    });
    if (item.items.length) p.recepciones.push(item);
    save(p).then(render).catch(function () { $('pMsg').textContent = 'No se pudo guardar la recepción.'; });
  });

  // --- Nuevo pedido ---
  var nf = $('pForm'), rowsBox = $('pRows');
  function addRow(d, c, pr) {
    var div = document.createElement('div'); div.className = 'prow';
    div.innerHTML = '<label>Descripción<input name="d" required value="' + esc(d || '') + '"></label><label>Cantidad<input name="c" type="number" min="0" step="any" required value="' + esc(c || 1) + '"></label><label>Precio unit. (sin IVA)<input name="p" type="number" min="0" step="0.01" required value="' + esc(pr || '') + '"></label><button type="button" class="btn btn--quiet" data-rm="1" aria-label="Quitar partida">×</button>';
    rowsBox.appendChild(div);
  }
  function totals() {
    var f = 1 + (+nf.ivaPct.value || 0) / 100, t = 0;
    [].forEach.call(rowsBox.children, function (r) { t += (+r.querySelector('[name=c]').value || 0) * (+r.querySelector('[name=p]').value || 0) * f; });
    $('pTot').textContent = 'Total del pedido: ' + money(t);
  }
  rowsBox.addEventListener('input', totals); nf.ivaPct.addEventListener('input', totals);
  rowsBox.addEventListener('click', function (e) { var b = e.target.closest('[data-rm]'); if (b && rowsBox.children.length > 1) { b.parentNode.remove(); totals(); } });
  $('pAddRow').addEventListener('click', function () { addRow(); rowsBox.lastChild.querySelector('input').focus(); });
  $('pNew').addEventListener('click', function () { nf.reset(); nf.fecha.value = today(); rowsBox.innerHTML = ''; addRow(); totals(); nf.hidden = false; nf.proveedor.focus(); });
  $('pCancel').addEventListener('click', function () { nf.hidden = true; });
  nf.addEventListener('submit', function (e) {
    e.preventDefault();
    var partidas = [].map.call(rowsBox.children, function (r) { return { d: r.querySelector('[name=d]').value.trim(), c: +r.querySelector('[name=c]').value || 0, p: +r.querySelector('[name=p]').value || 0, r: 0 }; }).filter(function (x) { return x.d && x.c > 0; });
    if (!nf.proveedor.value.trim() || !partidas.length) { $('pMsg').textContent = 'Captura el proveedor y al menos una partida.'; return; }
    $('pMsg').textContent = 'Guardando...';
    save({ fecha: nf.fecha.value, proveedor: nf.proveedor.value.trim(), proveedorRfc: nf.proveedorRfc.value.trim().toUpperCase(), ivaPct: +nf.ivaPct.value || 0, partidas: partidas, recepciones: [], facturas: [], notas: nf.notas.value.trim() })
      .then(function (s) { nf.hidden = true; $('pMsg').textContent = 'Pedido ' + s.folio + ' guardado.'; render(); })
      .catch(function () { $('pMsg').textContent = 'No se pudo guardar.'; });
  });
})();
