// Protocolo HE25-00023 — captura y tablero de resultados en el portal.
// Las etiquetas de las gráficas van en inglés; el texto de la interfaz, en español.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var num = function (v) { if (v == null || v === '') return null; var n = Number(v); return Number.isFinite(n) ? n : null; };
  var fmt = function (n, d) { return n == null ? '—' : (+n).toLocaleString('es-MX', { minimumFractionDigits: d || 0, maximumFractionDigits: d === undefined ? 1 : d }); };

  var VIS = ['cosecha', 'd0', 'd30', 'd60', 'd100', 'd180', 'd365'];
  var ETQ = { cosecha: 'Harvest', d0: 'D0', d30: '+30', d60: '+60', d100: '+100', d180: '+180', d365: '+365' };
  var NOM = { cosecha: 'Cosecha', d0: 'Día 0', d30: 'Día +30', d60: 'Día +60', d100: 'Día +100', d180: 'Día +180', d365: 'Día +365' };
  var DIA = { cosecha: null, d0: 0, d30: 30, d60: 60, d100: 100, d180: 180, d365: 365 };
  var SUB = ['tn', 'tscm', 'tcm', 'tem', 'temra'];
  var SUBE = { tn: 'Tn', tscm: 'Tscm', tcm: 'Tcm', tem: 'Tem', temra: 'Temra' };
  var BHE = { leu: ['White blood cells', '10E3/µL', 2], neu: ['Neutrophils', 'cells/µL', 0], lin: ['Lymphocytes', 'cells/µL', 0], mono: ['Monocytes', 'cells/µL', 0], plaq: ['Platelets', '10E3/µL', 0], hb: ['Hemoglobin', 'g/dL', 1] };
  var COL = { cd3: '#0A6B57', cd4: '#2447C9', cd8: '#C2703A' };
  var CSUB = { tn: '#0C1A1D', tscm: '#0A6B57', tcm: '#43C6A5', tem: '#2447C9', temra: '#C2703A' };
  var POBE = { cd3: 'CD3+', cd4: 'CD4+', cd8: 'CD8+' };

  var pac = [], vis = {}, cfg = {}, cargado = false, editPac = null, editVis = null;

  function call(p, b) {
    return window.YCT.call(p, b).then(function (r) {
      if (r.status === 401) { window.YCT.expired(); throw new Error('sesion'); }
      return { status: r.status, data: r.body };
    });
  }
  var isAdmin = function () { return !!(window.YCT.profile() || {}).admin; };

  // ---------- estadística ----------
  function orden(a) { return a.slice().sort(function (x, y) { return x - y; }); }
  function cuantil(s, p) { if (!s.length) return null; var i = p * (s.length - 1), lo = Math.floor(i), hi = Math.ceil(i); return lo === hi ? s[lo] : s[lo] + (i - lo) * (s[hi] - s[lo]); }
  function resumen(vals) {
    var s = orden(vals.filter(function (v) { return v != null && Number.isFinite(v); }));
    if (!s.length) return null;
    return { n: s.length, med: cuantil(s, 0.5), q1: cuantil(s, 0.25), q3: cuantil(s, 0.75), min: s[0], max: s[s.length - 1] };
  }

  // visitas de un paciente, sin controles ni muestras excluidas
  function visitasDe(p) { return (vis[p.id] || []).filter(function (v) { return !(v.cito && v.cito.excluida); }); }
  function pacientes() { return pac.filter(function (p) { return p.estado !== 'control'; }); }
  function controles() { return pac.filter(function (p) { return p.estado === 'control'; }); }

  // valor de una visita por ruta: 'cito.cd3', 'bh.neu', 'sub4.tn', 'pd8.tem'
  function val(v, ruta) {
    var pz = ruta.split('.'), o = v;
    for (var i = 0; i < pz.length; i++) { if (!o) return null; o = o[pz[i]]; }
    return num(o);
  }
  // serie: por visita, el resumen de todos los pacientes
  function serie(ruta, grupo) {
    var lista = grupo || pacientes();
    return VIS.map(function (k) {
      var vals = [];
      lista.forEach(function (p) {
        var v = visitasDe(p).filter(function (x) { return x.visita === k; })[0];
        if (v) { var n = val(v, ruta); if (n != null) vals.push(n); }
      });
      return { visita: k, r: resumen(vals) };
    });
  }
  function trayectoria(p, ruta) {
    return VIS.map(function (k) {
      var v = visitasDe(p).filter(function (x) { return x.visita === k; })[0];
      return { visita: k, v: v ? val(v, ruta) : null };
    });
  }

  // ---------- lienzo ----------
  function Plot(w, h, m) {
    this.w = w; this.h = h; this.m = m; this.p = [];
    this.x0 = m.l; this.x1 = w - m.r; this.y0 = h - m.b; this.y1 = m.t;
  }
  Plot.prototype.add = function (s) { this.p.push(s); return this; };
  Plot.prototype.out = function () {
    return '<svg viewBox="0 0 ' + this.w + ' ' + this.h + '" role="img" preserveAspectRatio="xMidYMid meet">' + this.p.join('') + '</svg>';
  };
  // escala categórica por visita
  Plot.prototype.cat = function (keys) {
    var self = this, n = keys.length, pasoX = (this.x1 - this.x0) / Math.max(1, n - 1);
    this.keys = keys;
    this.X = function (k) { var i = keys.indexOf(k); return i < 0 ? null : self.x0 + i * pasoX; };
    return this;
  };
  // escala de banda: cada categoría ocupa un carril y la barra va centrada
  Plot.prototype.band = function (keys) {
    var self = this, n = Math.max(1, keys.length), paso = (this.x1 - this.x0) / n;
    this.keys = keys; this.ancho = paso;
    this.X = function (k) { var i = keys.indexOf(k); return i < 0 ? null : self.x0 + (i + 0.5) * paso; };
    return this;
  };
  Plot.prototype.lin = function (lo, hi, log) {
    var self = this; this.log = log; this.lo = lo; this.hi = hi;
    var f = log ? function (v) { return Math.log10(Math.max(v, lo)); } : function (v) { return v; };
    var a = f(lo), b = f(hi);
    this.Y = function (v) { if (v == null) return null; var t = (f(v) - a) / (b - a || 1); return self.y0 - t * (self.y0 - self.y1); };
    return this;
  };
  Plot.prototype.ejes = function (ticks, etiquetaY, etiquetaX) {
    var self = this, g = '';
    ticks.forEach(function (t) {
      var y = self.Y(t);
      g += '<line class="gl" x1="' + self.x0 + '" y1="' + y.toFixed(1) + '" x2="' + self.x1 + '" y2="' + y.toFixed(1) + '"/>';
      g += '<text class="tk" x="' + (self.x0 - 7) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end">' + t.toLocaleString('en-US') + '</text>';
    });
    g += '<line class="ax" x1="' + this.x0 + '" y1="' + this.y0 + '" x2="' + this.x1 + '" y2="' + this.y0 + '"/>';
    (this.keys || []).forEach(function (k) {
      var x = self.X(k);
      g += '<text class="tk" x="' + x.toFixed(1) + '" y="' + (self.y0 + 16) + '" text-anchor="middle">' + ETQ[k] + '</text>';
    });
    if (etiquetaY) g += '<text class="tk-t" transform="translate(13 ' + ((this.y0 + this.y1) / 2).toFixed(1) + ') rotate(-90)" text-anchor="middle">' + esc(etiquetaY) + '</text>';
    if (etiquetaX) g += '<text class="tk-t" x="' + ((this.x0 + this.x1) / 2).toFixed(1) + '" y="' + (this.h - 4) + '" text-anchor="middle">' + esc(etiquetaX) + '</text>';
    return this.add(g);
  };
  function camino(pts) {
    return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
  }
  function largo(pts) {
    var L = 0; for (var i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return Math.ceil(L) + 10;
  }
  // tramos continuos: una serie con huecos se dibuja en pedazos
  function tramos(pares) {
    var out = [], cur = [];
    pares.forEach(function (p) { if (p[1] == null) { if (cur.length) out.push(cur); cur = []; } else cur.push(p); });
    if (cur.length) out.push(cur);
    return out;
  }
  function escalaTicks(lo, hi, log) {
    if (log) {
      var t = [], e = Math.floor(Math.log10(lo));
      for (; Math.pow(10, e) <= hi * 1.001; e++) t.push(Math.pow(10, e));
      return t.length > 1 ? t : [lo, hi];
    }
    var paso = Math.pow(10, Math.floor(Math.log10((hi - lo) || 1))), k = (hi - lo) / paso;
    if (k < 2) paso /= 5; else if (k < 5) paso /= 2;
    var ini = Math.ceil(lo / paso) * paso, out = [];
    for (var v = ini; v <= hi * 1.0001 && out.length < 9; v += paso) out.push(Math.round(v * 1e6) / 1e6);
    return out.length ? out : [lo, hi];
  }
  function vacio(txt) { return '<p class="empty">' + esc(txt) + '</p>'; }

  // ---------- gráfica 1: reconstitución ----------
  function gRecon() {
    var log = $('ptLog').checked, indiv = $('ptIndiv').checked;
    var sel = (document.querySelector('input[name="ptPob"]:checked') || {}).value || 'cd3';
    var pobs = sel === 'all' ? ['cd3', 'cd4', 'cd8'] : [sel];
    var series = {}, todos = [];
    pobs.forEach(function (k) {
      series[k] = serie('cito.' + k);
      series[k].forEach(function (s) { if (s.r) { todos.push(s.r.q3); todos.push(s.r.q1); todos.push(s.r.med); } });
    });
    if (indiv) pobs.forEach(function (k) { pacientes().forEach(function (p) { trayectoria(p, 'cito.' + k).forEach(function (t) { if (t.v != null) todos.push(t.v); }); }); });
    if (!todos.length) return vacio('Todavía no hay citometría capturada.');
    var hi = Math.max.apply(null, todos), lo = Math.min.apply(null, todos.filter(function (v) { return v > 0; }));
    if (!Number.isFinite(lo)) lo = 1;
    if (log) { lo = Math.pow(10, Math.floor(Math.log10(lo))); hi = Math.pow(10, Math.ceil(Math.log10(hi))); }
    else { lo = 0; hi = hi * 1.08; }
    var P = new Plot(760, 320, { l: 62, r: 16, t: 14, b: 42 }).cat(VIS).lin(lo, hi, log);
    P.ejes(escalaTicks(lo, hi, log), 'Cells/µL', 'Visit (days post-transplant)');
    pobs.forEach(function (k, idx) {
      var c = COL[k], s = series[k];
      // banda intercuartílica
      var up = [], dn = [];
      s.forEach(function (x) { if (x.r) { up.push([P.X(x.visita), P.Y(x.r.q3)]); dn.unshift([P.X(x.visita), P.Y(x.r.q1)]); } });
      if (up.length > 1) P.add('<path class="fade" d="' + camino(up) + ' ' + camino(dn).replace(/^M/, 'L') + ' Z" fill="' + c + '" opacity=".13"/>');
      if (indiv) {
        pacientes().forEach(function (p) {
          tramos(trayectoria(p, 'cito.' + k).map(function (t) { return [P.X(t.visita), t.v == null ? null : P.Y(t.v)]; })).forEach(function (tr) {
            if (tr.length > 1) P.add('<path class="ln-i fade" style="stroke:' + c + '" d="' + camino(tr) + '"/>');
            else if (tr.length === 1) P.add('<circle class="fade" cx="' + tr[0][0].toFixed(1) + '" cy="' + tr[0][1].toFixed(1) + '" r="2" fill="' + c + '" opacity=".4"/>');
          });
        });
      }
      tramos(s.map(function (x) { return [P.X(x.visita), x.r ? P.Y(x.r.med) : null]; })).forEach(function (tr) {
        if (tr.length > 1) P.add('<path class="ln draw draw-' + (idx + 1) + '" style="--len:' + largo(tr) + ';stroke:' + c + '" d="' + camino(tr) + '"/>');
      });
      s.forEach(function (x) {
        if (!x.r) return;
        P.add('<circle class="dot fade" style="stroke:' + c + '" cx="' + P.X(x.visita).toFixed(1) + '" cy="' + P.Y(x.r.med).toFixed(1) + '" r="3.6"><title>' + POBE[k] + ' ' + ETQ[x.visita] + ': median ' + fmt(x.r.med) + ' cells/µL (n = ' + x.r.n + ')</title></circle>');
      });
    });
    var leg = '<div class="pt-leg">' + pobs.map(function (k) { return '<span><i style="background:' + COL[k] + '"></i>' + POBE[k] + ' median</span>'; }).join('') +
      '<span><i class="sq" style="background:' + COL[pobs[0]] + ';opacity:.2"></i>Interquartile range</span>' + (indiv ? '<span><i style="background:var(--color-muted)"></i>Individual patients</span>' : '') + '</div>';
    return P.out() + leg;
  }

  // ---------- gráfica 2: cociente CD4:CD8 ----------
  function gRatio() {
    var s = VIS.map(function (k) {
      var vals = [];
      pacientes().forEach(function (p) {
        var v = visitasDe(p).filter(function (x) { return x.visita === k; })[0];
        if (!v) return;
        var a = val(v, 'cito.cd4'), b = val(v, 'cito.cd8');
        if (a != null && b) vals.push(a / b);
      });
      return { visita: k, r: resumen(vals) };
    });
    var todos = [];
    s.forEach(function (x) { if (x.r) { todos.push(x.r.q3, x.r.q1, x.r.med); } });
    if (!todos.length) return vacio('Hacen falta CD4+ y CD8+ en la misma visita.');
    var hi = Math.max(1.2, Math.max.apply(null, todos) * 1.1);
    var P = new Plot(760, 250, { l: 62, r: 16, t: 14, b: 42 }).cat(VIS).lin(0, hi, false);
    P.ejes(escalaTicks(0, hi, false), 'CD4:CD8 ratio', 'Visit (days post-transplant)');
    P.add('<line class="ref" x1="' + P.x0 + '" y1="' + P.Y(1).toFixed(1) + '" x2="' + P.x1 + '" y2="' + P.Y(1).toFixed(1) + '"/>');
    P.add('<text class="tk" x="' + (P.x1 - 2) + '" y="' + (P.Y(1) - 5).toFixed(1) + '" text-anchor="end">ratio = 1.0</text>');
    var up = [], dn = [];
    s.forEach(function (x) { if (x.r) { up.push([P.X(x.visita), P.Y(x.r.q3)]); dn.unshift([P.X(x.visita), P.Y(x.r.q1)]); } });
    if (up.length > 1) P.add('<path class="band fade" d="' + camino(up) + ' ' + camino(dn).replace(/^M/, 'L') + ' Z"/>');
    tramos(s.map(function (x) { return [P.X(x.visita), x.r ? P.Y(x.r.med) : null]; })).forEach(function (tr) {
      if (tr.length > 1) P.add('<path class="ln draw" style="--len:' + largo(tr) + '" d="' + camino(tr) + '"/>');
    });
    s.forEach(function (x) { if (x.r) P.add('<circle class="dot fade" cx="' + P.X(x.visita).toFixed(1) + '" cy="' + P.Y(x.r.med).toFixed(1) + '" r="3.6"><title>' + ETQ[x.visita] + ': median ' + fmt(x.r.med, 2) + ' (n = ' + x.r.n + ')</title></circle>'); });
    return P.out();
  }

  // ---------- gráfica 3: subpoblaciones apiladas ----------
  function gSub() {
    var lin = (document.querySelector('input[name="ptLin"]:checked') || {}).value || '4';
    var datos = VIS.map(function (k) {
      var o = { visita: k, v: {}, n: 0 };
      SUB.forEach(function (sk) { var r = serie('sub' + lin + '.' + sk)[VIS.indexOf(k)].r; o.v[sk] = r ? r.med : null; if (r) o.n = Math.max(o.n, r.n); });
      return o;
    }).filter(function (o) { return o.n > 0; });
    if (!datos.length) return vacio('Todavía no hay subpoblaciones capturadas.');
    var P = new Plot(760, 300, { l: 62, r: 16, t: 22, b: 42 }).band(datos.map(function (d) { return d.visita; })).lin(0, 100, false);
    P.ejes([0, 25, 50, 75, 100], '% within CD' + lin + '+', 'Visit (days post-transplant)');
    var ancho = Math.min(52, P.ancho * 0.62);
    datos.forEach(function (d, i) {
      var x = P.X(d.visita) - ancho / 2, acum = 0, suma = 0;
      SUB.forEach(function (sk) { if (d.v[sk] != null) suma += d.v[sk]; });
      var k = suma > 0 ? 100 / suma : 1;
      SUB.forEach(function (sk, j) {
        if (d.v[sk] == null) return;
        var alto = d.v[sk] * k, y0 = P.Y(acum), y1 = P.Y(acum + alto);
        P.add('<rect class="rise" style="animation-delay:' + (i * 0.05 + j * 0.04).toFixed(2) + 's;transform-origin:' + (x + ancho / 2).toFixed(1) + 'px ' + y0.toFixed(1) + 'px" x="' + x.toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + ancho.toFixed(1) + '" height="' + Math.max(0.5, y0 - y1).toFixed(1) + '" fill="' + CSUB[sk] + '"><title>' + SUBE[sk] + ' ' + ETQ[d.visita] + ': ' + fmt(d.v[sk]) + ' %</title></rect>');
        acum += alto;
      });
      P.add('<text class="tk fade" x="' + P.X(d.visita).toFixed(1) + '" y="' + (P.y1 - 2) + '" text-anchor="middle">n = ' + d.n + '</text>');
    });
    return P.out() + '<div class="pt-leg">' + SUB.map(function (sk) { return '<span><i class="sq" style="background:' + CSUB[sk] + '"></i>' + SUBE[sk] + '</span>'; }).join('') + '</div>';
  }

  // ---------- gráfica 4: PD-1 ----------
  function gPd1() {
    var lin = (document.querySelector('input[name="ptPd"]:checked') || {}).value || '4';
    var series = {}, todos = [];
    SUB.forEach(function (sk) {
      series[sk] = serie('pd' + lin + '.' + sk);
      series[sk].forEach(function (x) { if (x.r) todos.push(x.r.med); });
    });
    // referencia del donador sano
    var ctrl = controles(), refs = {};
    SUB.forEach(function (sk) { refs[sk] = null; });
    ctrl.forEach(function (p) { visitasDe(p).forEach(function (v) { SUB.forEach(function (sk) { var n = val(v, 'pd' + lin + '.' + sk); if (n != null && refs[sk] == null) refs[sk] = n; }); }); });
    var corte = num(cfg.cortePd1);
    if (corte != null) todos.push(corte);
    Object.keys(refs).forEach(function (sk) { if (refs[sk] != null) todos.push(refs[sk]); });
    if (!todos.length) return vacio('Todavía no hay valores de PD-1 capturados.');
    var hi = Math.max.apply(null, todos) * 1.15 || 5;
    var P = new Plot(760, 300, { l: 62, r: 16, t: 14, b: 42 }).cat(VIS).lin(0, hi, false);
    P.ejes(escalaTicks(0, hi, false), 'PD-1+ cells (%)', 'Visit (days post-transplant)');
    if (corte != null) {
      P.add('<line class="ref" x1="' + P.x0 + '" y1="' + P.Y(corte).toFixed(1) + '" x2="' + P.x1 + '" y2="' + P.Y(corte).toFixed(1) + '"/>');
      P.add('<text class="tk" x="' + (P.x1 - 2) + '" y="' + (P.Y(corte) - 5).toFixed(1) + '" text-anchor="end">healthy-donor cut-off ' + fmt(corte, 2) + ' %</text>');
    }
    SUB.forEach(function (sk, idx) {
      var pares = series[sk].map(function (x) { return [P.X(x.visita), x.r ? P.Y(x.r.med) : null]; });
      tramos(pares).forEach(function (tr) {
        if (tr.length > 1) P.add('<path class="ln draw" style="--len:' + largo(tr) + ';animation-delay:' + (idx * 0.08).toFixed(2) + 's;stroke:' + CSUB[sk] + ';stroke-width:2" d="' + camino(tr) + '"/>');
      });
      series[sk].forEach(function (x) {
        if (x.r) P.add('<circle class="fade" cx="' + P.X(x.visita).toFixed(1) + '" cy="' + P.Y(x.r.med).toFixed(1) + '" r="3" fill="' + CSUB[sk] + '"><title>' + SUBE[sk] + ' CD' + lin + '+ ' + ETQ[x.visita] + ': ' + fmt(x.r.med, 2) + ' % (n = ' + x.r.n + ')</title></circle>');
      });
    });
    return P.out() + '<div class="pt-leg">' + SUB.map(function (sk) { return '<span><i style="background:' + CSUB[sk] + '"></i>' + SUBE[sk] + ' CD' + lin + '+' + (refs[sk] != null ? ' (donor ' + fmt(refs[sk], 2) + ' %)' : '') + '</span>'; }).join('') + '</div>';
  }

  // ---------- gráfica 5: biometría ----------
  function gBh() {
    var k = (document.querySelector('input[name="ptBh"]:checked') || {}).value || 'neu';
    // La cosecha es el producto de aféresis, no sangre del paciente: fuera de esta gráfica.
    var meta = BHE[k], s = serie('bh.' + k).filter(function (x) { return x.visita !== 'cosecha'; }), todos = [];
    s.forEach(function (x) { if (x.r) todos.push(x.r.q3, x.r.q1, x.r.med); });
    if (!todos.length) return vacio('Todavía no hay biometría capturada.');
    var hi = Math.max.apply(null, todos) * 1.1;
    var P = new Plot(760, 250, { l: 62, r: 16, t: 14, b: 42 }).cat(VIS.filter(function (x) { return x !== 'cosecha'; })).lin(0, hi, false);
    P.ejes(escalaTicks(0, hi, false), meta[0] + ' (' + meta[1] + ')', 'Visit (days post-transplant)');
    var up = [], dn = [];
    s.forEach(function (x) { if (x.r) { up.push([P.X(x.visita), P.Y(x.r.q3)]); dn.unshift([P.X(x.visita), P.Y(x.r.q1)]); } });
    if (up.length > 1) P.add('<path class="band fade" d="' + camino(up) + ' ' + camino(dn).replace(/^M/, 'L') + ' Z"/>');
    tramos(s.map(function (x) { return [P.X(x.visita), x.r ? P.Y(x.r.med) : null]; })).forEach(function (tr) {
      if (tr.length > 1) P.add('<path class="ln draw" style="--len:' + largo(tr) + '" d="' + camino(tr) + '"/>');
    });
    s.forEach(function (x) { if (x.r) P.add('<circle class="dot fade" cx="' + P.X(x.visita).toFixed(1) + '" cy="' + P.Y(x.r.med).toFixed(1) + '" r="3.6"><title>' + ETQ[x.visita] + ': median ' + fmt(x.r.med, meta[2]) + ' ' + meta[1] + ' (n = ' + x.r.n + ')</title></circle>'); });
    return P.out();
  }

  // ---------- cifras, avance y matriz ----------
  function diasEntre(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000); }
  function fueraVentana(p, v) {
    if (!p.d0 || !v.fecha || v.visita === 'cosecha' || DIA[v.visita] == null) return false;
    return Math.abs(diasEntre(p.d0, v.fecha) - DIA[v.visita]) > 7;
  }

  function kpis() {
    var ps = pacientes(), meta = num(cfg.meta) || 36;
    var edades = resumen(ps.map(function (p) { return num(p.edad); }));
    var cd34 = resumen(ps.map(function (p) { return num(p.cd34); }));
    var inj = resumen(ps.map(function (p) { return num(p.injerto); }));
    var nvis = 0, fuera = 0;
    ps.forEach(function (p) { (vis[p.id] || []).forEach(function (v) { nvis++; if (fueraVentana(p, v)) fuera++; }); });
    var mujeres = ps.filter(function (p) { return p.sexo === 'F'; }).length;
    var k = [
      ['Pacientes reclutados', ps.length + ' <em>de ' + meta + '</em>', Math.round(ps.length / meta * 100) + ' % de la meta'],
      ['Visitas capturadas', String(nvis), fuera ? fuera + ' fuera de ventana' : 'todas dentro de ventana'],
      ['Edad', edades ? fmt(edades.med, 0) + ' años' : '—', edades ? 'mediana (' + fmt(edades.min, 0) + '–' + fmt(edades.max, 0) + ')' : 'sin datos'],
      ['Mujeres', ps.length ? Math.round(mujeres / ps.length * 100) + ' %' : '—', mujeres + ' de ' + ps.length],
      ['CD34+ infundidas', cd34 ? fmt(cd34.med, 1) : '—', 'mediana ×10⁶/kg'],
      ['Injerto de neutrófilos', inj ? 'día ' + fmt(inj.med, 0) : '—', inj ? 'mediana (' + fmt(inj.min, 0) + '–' + fmt(inj.max, 0) + ')' : 'sin datos']
    ];
    $('ptKpi').innerHTML = k.map(function (x) { return '<div class="pt-k"><b>' + x[1] + '</b><span>' + esc(x[0]) + '</span><span>' + esc(x[2]) + '</span></div>'; }).join('');
    $('ptReclut').textContent = ps.length + ' de ' + meta + ' pacientes';
  }

  function avance() {
    var ps = pacientes(), meta = num(cfg.meta) || 36;
    var filas = VIS.map(function (k) {
      var n = ps.filter(function (p) { return (vis[p.id] || []).some(function (v) { return v.visita === k; }); }).length;
      return [NOM[k], n];
    });
    var tope = Math.max(meta, 1);
    $('ptAvance').innerHTML = filas.map(function (f, i) {
      return '<div class="pt-bar"><b>' + esc(f[0]) + '</b><u><i style="width:' + (f[1] / tope * 100).toFixed(1) + '%;animation-delay:' + (i * 0.06).toFixed(2) + 's"></i></u><span>' + f[1] + '</span></div>';
    }).join('');
    var hechas = filas.reduce(function (a, f) { return a + f[1]; }, 0);
    $('ptAvanceNota').textContent = 'Cada barra es el número de pacientes con esa visita tomada, sobre la meta de ' + meta + '. En total, ' + hechas + ' visitas de ' + (ps.length * VIS.length) + ' posibles para los pacientes ya reclutados.';
  }

  function matriz() {
    var ps = pac.slice();
    if (!ps.length) { $('ptMatriz').innerHTML = vacio('Todavía no hay pacientes registrados.'); return; }
    var h = '<table><thead><tr><th>Paciente</th>' + VIS.map(function (k) { return '<th>' + esc(NOM[k].replace('Día ', '')) + '</th>'; }).join('') + '<th>Día 0</th></tr></thead><tbody>';
    ps.forEach(function (p) {
      h += '<tr><th>' + esc(p.codigo || '—') + (p.estado === 'control' ? ' <span class="pill">control</span>' : '') + '</th>';
      VIS.forEach(function (k) {
        var v = (vis[p.id] || []).filter(function (x) { return x.visita === k; })[0];
        var cls = 'pt-c', t = NOM[k] + ': sin captura';
        if (v) {
          var tieneCito = v.cito && (v.cito.cd3 != null || v.cito.cd4 != null || v.cito.cd8 != null);
          cls += fueraVentana(p, v) ? ' out' : (tieneCito ? ' full' : ' half');
          t = NOM[k] + ': ' + (v.fecha || 'sin fecha') + (tieneCito ? ', con citometría' : ', sin citometría') + (fueraVentana(p, v) ? ', fuera de ventana' : '');
        }
        h += '<td><span class="' + cls + '" title="' + esc(t) + '"></span></td>';
      });
      h += '<td class="rv-m">' + esc(p.d0 || '—') + '</td></tr>';
    });
    $('ptMatriz').innerHTML = h + '</tbody></table>';
  }

  function pintar() {
    kpis(); avance(); matriz();
    $('ptRecon').innerHTML = gRecon();
    $('ptRatio').innerHTML = gRatio();
    $('ptSub').innerHTML = gSub();
    $('ptPd1').innerHTML = gPd1();
    $('ptBh').innerHTML = gBh();
    $('ptPdNota').textContent = cfg.cortePd1 != null
      ? 'El corte de positividad para PD-1 es ' + fmt(cfg.cortePd1, 2) + ' %' + (cfg.corteNota ? ': ' + cfg.corteNota : '.') + ' Se aplica igual a todas las muestras.'
      : 'Todavía no se fija el corte de positividad. Captúralo en Ajustes para que aparezca como referencia.';
  }

  // ---------- carga ----------
  function cargar() {
    $('ptResMsg').textContent = 'Cargando...';
    return call('/protocolo/list', {}).then(function (r) {
      if (r.status !== 200) { $('ptResMsg').textContent = 'No se pudieron cargar los datos.'; return; }
      pac = r.data.pacientes || []; vis = r.data.visitas || {}; cfg = r.data.config || {};
      $('ptMeta').value = cfg.meta || 36;
      if (cfg.cortePd1 != null) $('ptCorte').value = cfg.cortePd1;
      if (cfg.corteNota) $('ptCorteNota').value = cfg.corteNota;
      $('ptResMsg').textContent = '';
      listaPac(); opcionesPac(); pintar();
    }).catch(function () { $('ptResMsg').textContent = 'No se pudo conectar.'; });
  }
  document.addEventListener('yct:open', function (e) { if (e.detail === 'protocolo' && !cargado) { cargado = true; cargar(); } });

  // ---------- pestañas ----------
  var TABS = ['ptres', 'ptpac', 'ptcap', 'ptimp', 'ptcfg'];
  TABS.forEach(function (id) {
    $('tb-' + id).addEventListener('click', function () {
      TABS.forEach(function (o) { $('tb-' + o).setAttribute('aria-selected', String(o === id)); $('p-' + o).hidden = o !== id; });
      if (id === 'ptres') pintar();
    });
  });
  ['ptLog', 'ptIndiv'].forEach(function (id) { $(id).addEventListener('change', function () { $('ptRecon').innerHTML = gRecon(); }); });
  document.querySelectorAll('input[name="ptPob"]').forEach(function (r) { r.addEventListener('change', function () { $('ptRecon').innerHTML = gRecon(); }); });
  document.querySelectorAll('input[name="ptLin"]').forEach(function (r) { r.addEventListener('change', function () { $('ptSub').innerHTML = gSub(); }); });
  document.querySelectorAll('input[name="ptPd"]').forEach(function (r) { r.addEventListener('change', function () { $('ptPd1').innerHTML = gPd1(); }); });
  document.querySelectorAll('input[name="ptBh"]').forEach(function (r) { r.addEventListener('change', function () { $('ptBh').innerHTML = gBh(); }); });
  $('ptRefresh').addEventListener('click', cargar);

  // ---------- pacientes ----------
  function listaPac() {
    $('ptPacEmpty').hidden = pac.length > 0;
    $('ptPacList').innerHTML = pac.map(function (p) {
      var n = (vis[p.id] || []).length;
      var et = p.estado === 'control' ? '<span class="pill">Control</span>' : p.estado === 'salida' ? '<span class="pill warn">Salida</span>' : '<span class="pill ok">En seguimiento</span>';
      return '<li class="rv-i"><div class="rv-h"><b>' + esc(p.codigo || '—') + '</b>' + et + '<span class="rv-m">' + esc([p.dx, p.donador, p.sexo, p.edad != null ? p.edad + ' años' : ''].filter(Boolean).join(' · ')) + '</span></div>' +
        '<p class="rv-m">Día 0: ' + esc(p.d0 || 'sin fecha') + ' · ' + n + ' visita' + (n === 1 ? '' : 's') + (p.cd34 != null ? ' · CD34+ ' + fmt(p.cd34, 1) + ' ×10⁶/kg' : '') + (p.injerto != null ? ' · injerto día ' + p.injerto : '') + '</p>' +
        (p.nota ? '<p class="rv-m">' + esc(p.nota) + '</p>' : '') +
        '<div class="rv-a"><button type="button" class="btn btn--quiet btn--mini" data-pedit="' + esc(p.id) + '">Editar</button>' +
        '<button type="button" class="btn btn--quiet btn--mini" data-pcap="' + esc(p.id) + '">Capturar visita</button>' +
        (isAdmin() ? '<button type="button" class="btn btn--quiet btn--mini" data-pdel="' + esc(p.id) + '">Eliminar</button>' : '') + '</div></li>';
    }).join('');
  }
  function opcionesPac() {
    var cur = $('ptVPac').value;
    $('ptVPac').innerHTML = pac.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.codigo || p.id) + (p.estado === 'control' ? ' (control)' : '') + '</option>'; }).join('');
    if (cur && pac.some(function (p) { return p.id === cur; })) $('ptVPac').value = cur;
    cargarVisita();
  }
  $('ptPacForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, b = {};
    ['id', 'codigo', 'dx', 'sexo', 'edad', 'donador', 'profilaxis', 'cd34', 'injerto', 'd0', 'nota', 'estado'].forEach(function (k) { b[k] = f[k].value; });
    if (!b.codigo.trim()) { $('ptPacMsg').textContent = 'Escribe el código del paciente.'; return; }
    $('ptPacMsg').textContent = 'Guardando...';
    call('/protocolo/paciente', b).then(function (r) {
      if (r.status !== 200) { $('ptPacMsg').textContent = 'No se pudo guardar.'; return; }
      $('ptPacMsg').textContent = 'Guardado.';
      f.id.value = r.data.paciente.id;
      return cargar();
    }).catch(function () { $('ptPacMsg').textContent = 'No se pudo conectar.'; });
  });
  $('ptPacNew').addEventListener('click', function () { $('ptPacForm').reset(); $('ptPacForm').id.value = ''; $('ptPacMsg').textContent = ''; $('ptCodigo').focus(); });
  $('ptPacList').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var id = b.dataset.pedit || b.dataset.pcap || b.dataset.pdel;
    var p = pac.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    if (b.dataset.pedit) {
      var f = $('ptPacForm');
      ['id', 'codigo', 'dx', 'sexo', 'edad', 'donador', 'profilaxis', 'cd34', 'injerto', 'd0', 'nota', 'estado'].forEach(function (k) { f[k].value = p[k] == null ? '' : p[k]; });
      $('ptPacMsg').textContent = 'Editando ' + (p.codigo || '');
      $('ptCodigo').focus();
    } else if (b.dataset.pcap) {
      $('tb-ptcap').click(); $('ptVPac').value = p.id; cargarVisita();
    } else if (b.dataset.pdel) {
      if (!window.confirm('Se elimina ' + (p.codigo || 'el paciente') + ' y todas sus visitas. Esto no se puede deshacer. ¿Continuar?')) return;
      call('/protocolo/borrar-paciente', { id: p.id }).then(function () { cargar(); });
    }
  });

  // ---------- captura de visitas ----------
  var CAMPOS = ['leu', 'neu', 'lin', 'mono', 'plaq', 'hb', 'eventos3', 'factor', 'cd3', 'pcd4', 'cd4', 'pcd8', 'cd8'];
  function ventana() {
    var p = pac.filter(function (x) { return x.id === $('ptVPac').value; })[0];
    var k = $('ptVVis').value, f = $('ptVFecha').value;
    if (!p) { $('ptVVentana').textContent = ''; return; }
    if (!p.d0) { $('ptVVentana').textContent = 'Este paciente todavía no tiene fecha de trasplante; captúrala en Pacientes para calcular la ventana.'; return; }
    if (DIA[k] == null) { $('ptVVentana').textContent = 'La cosecha no tiene ventana.'; return; }
    var blanco = new Date(new Date(p.d0 + 'T00:00:00').getTime() + DIA[k] * 86400000).toISOString().slice(0, 10);
    var txt = 'Día 0: ' + p.d0 + '. La visita corresponde al ' + blanco + ', con ventana de ±7 días.';
    if (f) { var d = diasEntre(p.d0, f); txt += ' La toma capturada cae en el día +' + d + (Math.abs(d - DIA[k]) > 7 ? ', fuera de ventana.' : ', dentro de ventana.'); }
    $('ptVVentana').textContent = txt;
  }
  function sumas() {
    [['sub4', 'pts4Sum'], ['sub8', 'pts8Sum']].forEach(function (par) {
      var s = 0, hay = false;
      document.querySelectorAll('[data-sub="' + par[0] + '"]').forEach(function (i) { var n = num(i.value); if (n != null) { s += n; hay = true; } });
      $(par[1]).textContent = hay ? 'Suma de las cinco subpoblaciones: ' + fmt(s, 1) + ' %.' + (Math.abs(s - 100) > 5 ? ' Se aleja de 100 %; revisa las compuertas.' : '') : 'Las cinco subpoblaciones deben sumar cerca de 100 %.';
    });
  }
  function derivar() {
    var ev = num($('ptEv3').value), fa = num($('ptFactor').value);
    if (ev != null && fa != null && !$('ptCd3').value) $('ptCd3').value = (ev / 450 * fa).toFixed(1);
    var cd3 = num($('ptCd3').value);
    if (cd3 != null) {
      var p4 = num($('ptPcd4').value), p8 = num($('ptPcd8').value);
      if (p4 != null && !$('ptCd4').value) $('ptCd4').value = (cd3 * p4 / 100).toFixed(1);
      if (p8 != null && !$('ptCd8').value) $('ptCd8').value = (cd3 * p8 / 100).toFixed(1);
    }
    if (ev != null && ev < 100) $('ptExcl').checked = true;
  }
  function cargarVisita() {
    var pid = $('ptVPac').value, k = $('ptVVis').value;
    var v = (vis[pid] || []).filter(function (x) { return x.visita === k; })[0];
    var f = $('ptVisForm');
    f.id.value = v ? v.id : '';
    $('ptVFecha').value = v && v.fecha ? v.fecha : '';
    $('ptVNota').value = v ? (v.nota || '') : '';
    $('ptExcl').checked = !!(v && v.cito && v.cito.excluida);
    CAMPOS.forEach(function (c) {
      var el = f[c] || document.querySelector('[name="' + c + '"]'); if (!el) return;
      var src = ['leu', 'neu', 'lin', 'mono', 'plaq', 'hb'].indexOf(c) >= 0 ? (v && v.bh) : (v && v.cito);
      el.value = src && src[c] != null ? src[c] : (c === 'factor' && !v ? '1' : '');
    });
    ['sub4', 'sub8', 'pd4', 'pd8'].forEach(function (g) {
      document.querySelectorAll('[data-sub="' + g + '"]').forEach(function (i) {
        var o = v && v[g]; i.value = o && o[i.dataset.k] != null ? o[i.dataset.k] : '';
      });
    });
    $('ptVisMsg').textContent = v ? 'Esta visita ya tiene captura; al guardar se actualiza.' : '';
    ventana(); sumas(); listaVis();
  }
  function listaVis() {
    var pid = $('ptVPac').value, p = pac.filter(function (x) { return x.id === pid; })[0];
    var l = (vis[pid] || []).slice();
    $('ptVisEmpty').hidden = l.length > 0;
    $('ptVisList').innerHTML = l.map(function (v) {
      var c = v.cito || {}, b = v.bh || {};
      var fuera = p && fueraVentana(p, v);
      return '<li class="rv-i"><div class="rv-h"><b>' + esc(NOM[v.visita]) + '</b>' + (fuera ? '<span class="pill warn">fuera de ventana</span>' : '') + (c.excluida ? '<span class="pill bad">excluida</span>' : '') + '<span class="rv-m">' + esc(v.fecha || 'sin fecha') + '</span></div>' +
        '<p class="rv-m">CD3+ ' + fmt(c.cd3) + ' · CD4+ ' + fmt(c.cd4) + ' · CD8+ ' + fmt(c.cd8) + ' células/µL · neutrófilos ' + fmt(b.neu, 0) + ' · linfocitos ' + fmt(b.lin, 0) + '</p>' +
        (v.nota ? '<p class="rv-m">' + esc(v.nota) + '</p>' : '') +
        '<div class="rv-a"><button type="button" class="btn btn--quiet btn--mini" data-vedit="' + esc(v.id) + '">Abrir</button><button type="button" class="btn btn--quiet btn--mini" data-vdel="' + esc(v.id) + '">Eliminar</button></div></li>';
    }).join('');
  }
  $('ptVPac').addEventListener('change', cargarVisita);
  $('ptVVis').addEventListener('change', cargarVisita);
  $('ptVFecha').addEventListener('change', ventana);
  ['ptEv3', 'ptFactor', 'ptCd3', 'ptPcd4', 'ptPcd8'].forEach(function (id) { $(id).addEventListener('blur', derivar); });
  document.querySelectorAll('[data-sub^="sub"]').forEach(function (i) { i.addEventListener('input', sumas); });
  $('ptVisClear').addEventListener('click', function () { $('ptVisForm').reset(); $('ptVisForm').id.value = ''; $('ptFactor').value = '1'; sumas(); ventana(); });
  $('ptVisList').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var pid = $('ptVPac').value;
    if (b.dataset.vedit) {
      var v = (vis[pid] || []).filter(function (x) { return x.id === b.dataset.vedit; })[0];
      if (v) { $('ptVVis').value = v.visita; cargarVisita(); window.scrollTo(0, 0); }
    } else if (b.dataset.vdel) {
      if (!window.confirm('¿Eliminar esta visita?')) return;
      call('/protocolo/borrar-visita', { paciente: pid, id: b.dataset.vdel }).then(function () { return cargar(); }).then(cargarVisita);
    }
  });
  $('ptVisForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, b = { id: f.id.value, paciente: $('ptVPac').value, visita: $('ptVVis').value, fecha: $('ptVFecha').value, nota: $('ptVNota').value, excluida: $('ptExcl').checked };
    if (!b.paciente) { $('ptVisMsg').textContent = 'Elige un paciente.'; return; }
    derivar();
    CAMPOS.forEach(function (c) { var el = document.querySelector('[name="' + c + '"]'); if (el) b[c] = el.value; });
    ['sub4', 'sub8', 'pd4', 'pd8'].forEach(function (g) {
      var o = {};
      document.querySelectorAll('[data-sub="' + g + '"]').forEach(function (i) { if (i.value !== '') o[i.dataset.k] = i.value; });
      if (Object.keys(o).length) b[g] = o;
    });
    $('ptVisMsg').textContent = 'Guardando...';
    call('/protocolo/visita', b).then(function (r) {
      if (r.status !== 200) { $('ptVisMsg').textContent = 'No se pudo guardar.'; return; }
      $('ptVisMsg').textContent = 'Guardado.';
      return cargar().then(cargarVisita);
    }).catch(function () { $('ptVisMsg').textContent = 'No se pudo conectar.'; });
  });


  // ---------- lectura de la hoja de cálculo ----------
  function csvFilas(txt) {
    var out = [], f = [], c = '', q = false, i = 0;
    txt = txt.replace(/\r\n?/g, '\n');
    for (; i < txt.length; i++) {
      var ch = txt[i];
      if (q) {
        if (ch === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; }
        else c += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { f.push(c); c = ''; }
      else if (ch === '\n') { f.push(c); out.push(f); f = []; c = ''; }
      else c += ch;
    }
    if (c !== '' || f.length) { f.push(c); out.push(f); }
    return out;
  }
  // divide la exportación en hojas por los encabezados "## Sheet name:"
  function hojas(txt) {
    var h = {}, actual = 'única', buf = [];
    txt.replace(/\r\n?/g, '\n').split('\n').forEach(function (l) {
      var m = l.match(/^##\s*Sheet name:\s*(.+?)\s*$/);
      if (m) { if (buf.length) h[actual] = buf.join('\n'); actual = m[1]; buf = []; }
      else buf.push(l);
    });
    if (buf.length) h[actual] = buf.join('\n');
    // Un CSV de una sola pestaña no trae encabezados de hoja: se reconoce por sus columnas.
    if (Object.keys(h).length === 1 && h['única'] !== undefined) {
      var t = h['única'], primera = (t.split('\n')[0] || '') + '|' + (t.split('\n')[1] || '');
      var cual = /Fecha TCPH|Dosis CD34\+ \(x10/.test(primera) ? 'Datos clínicos'
        : /CD4 Tn cel|CD4 Tn %/.test(primera) ? 'Citometría MACSQuant'
        : /esq\. CD62L|Eventos CD3\+/.test(primera) ? 'Citometría OMIQ'
        : /WBC \(x10|Neutro \(x10/.test(primera) ? 'BH'
        : /CD34\+\/kg/.test(primera) ? 'Base de Datos' : null;
      if (cual) { h = {}; h[cual] = t; }
    }
    return h;
  }
  function tabla(txt, filaEnc) {
    var f = csvFilas(txt).filter(function (r) { return r.join('').trim() !== ''; });
    if (!f.length) return [];
    var enc = f[filaEnc || 0].map(function (x) { return x.trim(); });
    return f.slice((filaEnc || 0) + 1).map(function (r) {
      var o = {};
      enc.forEach(function (k, i) { if (k) o[k] = (r[i] == null ? '' : String(r[i]).trim()); });
      return o;
    });
  }
  // busca una columna por nombre aproximado
  function col(o, nombre) {
    if (o[nombre] !== undefined) return o[nombre];
    var n = nombre.toLowerCase().replace(/\s+/g, ' ');
    var k = Object.keys(o).filter(function (x) { return x.toLowerCase().replace(/\s+/g, ' ') === n; })[0];
    return k ? o[k] : undefined;
  }
  function nd(v) {
    if (v == null) return null;
    var s = String(v).replace(/\s/g, '').replace(/,/g, '.');
    if (!s || /^(nd|n\/d|na|-|—|se\s*desconoce)/i.test(String(v).trim())) return null;
    var n = Number(s); return Number.isFinite(n) ? n : null;
  }
  function fIso(v) {
    var s = String(v || '').trim();
    var m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[0] : null;
  }
  function codigoDe(v) {
    var s = String(v || '').trim();
    if (/^ctrl/i.test(s)) return 'CTRL';
    var m = s.match(/^P?0*(\d+)$/i);
    return m ? 'P' + ('0' + m[1]).slice(-2) : null;
  }
  var TIEMPO = { 'cosecha': 'cosecha', 'd+0': 'd0', 'd0': 'd0', 'pre-trasplante': 'd0', 'pretrasplante': 'd0', 'd+30': 'd30', 'd+60': 'd60', 'd+100': 'd100', 'd+180': 'd180', 'd+365': 'd365' };
  function visitaDe(v) {
    var s = String(v || '').trim().toLowerCase().replace(/\s+/g, '');
    return TIEMPO[s] || null;
  }
  function visitaPorDia(d) {
    if (d == null) return null;
    var mejor = null, dif = 1e9;
    VIS.forEach(function (k) { if (DIA[k] == null) return; var x = Math.abs(d - DIA[k]); if (x < dif) { dif = x; mejor = k; } });
    return dif <= 20 ? mejor : null;
  }
  function dxDe(v) {
    var s = String(v || '').toUpperCase();
    if (/LLA[\s-]*B/.test(s)) return 'LLA-B';
    if (/LLA[\s-]*T/.test(s)) return 'LLA-T';
    if (/LLA/.test(s)) return 'LLA-B';
    if (/LMC/.test(s)) return 'LMC';
    if (/LMA/.test(s)) return 'LMA';
    return s.trim() ? 'Otro' : '';
  }
  function donadorDe(v) {
    var s = String(v || '').toLowerCase();
    if (/haplo/.test(s)) return 'Haploidéntico';
    if (/id[eé]ntico/.test(s)) return 'HLA-idéntico';
    if (/no\s*emparentad/.test(s)) return 'No emparentado';
    return '';
  }

  // arma pacientes y visitas a partir del texto de la hoja
  function leerHoja(txt, fuente) {
    var H = hojas(txt), pacs = {}, visitas = [], avisos = [], ctrlN = 0;
    function px(cod) { if (!pacs[cod]) pacs[cod] = { codigo: cod, estado: /^CTRL/.test(cod) ? 'control' : 'activo' }; return pacs[cod]; }
    function vis_(cod, k) {
      var v = visitas.filter(function (x) { return x.codigo === cod && x.visita === k; })[0];
      if (!v) { v = { codigo: cod, visita: k }; visitas.push(v); }
      return v;
    }

    // 1. datos clínicos
    var clin = H['Datos clínicos'] || H['Datos clinicos'];
    if (clin) {
      tabla(clin).forEach(function (r) {
        var cod = codigoDe(col(r, '#') || col(r, 'Paciente'));
        if (!cod || cod === 'CTRL') return;
        var p = px(cod);
        p.sexo = /^(f|m)$/i.test(String(col(r, 'Sexo') || '').trim()) ? String(col(r, 'Sexo')).trim().toUpperCase() : '';
        p.edad = nd(col(r, 'Edad al TCPH (años)'));
        p.dx = dxDe(col(r, 'Diagnóstico'));
        p.donador = donadorDe(col(r, 'Tipo de TCPH'));
        p.cd34 = nd(col(r, 'Dosis CD34+ (x10^6/kg)'));
        p.d0 = fIso(col(r, 'Fecha TCPH'));
        p.profilaxis = String(col(r, 'Profilaxis EICH') || '').slice(0, 60);
        p.injerto = nd(col(r, 'Injerto neutrófilos (D+)'));
      });
    } else avisos.push('No encontré la hoja Datos clínicos; los pacientes se crean solo con su código.');

    // 2. base de datos (respaldo de fecha de trasplante y CD34+)
    var base = H['Base de Datos'];
    if (base) {
      tabla(base).forEach(function (r) {
        var cod = codigoDe(col(r, 'Paciente')); if (!cod) return;
        var p = px(cod);
        if (!p.d0) p.d0 = fIso(col(r, 'fecha de trasplante'));
        if (p.cd34 == null) p.cd34 = nd(col(r, 'CD34+/kg'));
        if (p.edad == null) p.edad = nd(col(r, 'Edad'));
      });
    }

    // 3. citometría
    if (fuente === 'omiq' && H['Citometría OMIQ']) {
      tabla(H['Citometría OMIQ']).forEach(function (r) {
        var cod = codigoDe(col(r, 'Código')); if (!cod) return;
        var k = visitaDe(col(r, 'Tiempo'));
        if (cod === 'CTRL' || /control/i.test(String(col(r, 'Tiempo') || ''))) { cod = 'CTRL' + ('0' + (++ctrlN)).slice(-2); k = 'cosecha'; }
        if (!k) return;
        var p = px(cod), v = vis_(cod, k);
        v.factor = nd(col(r, 'Factor total'));
        v.eventos3 = nd(col(r, 'Eventos CD3+'));
        v.cd3 = nd(col(r, 'CD3+ (cél/µL)'));
        v.cd4 = nd(col(r, 'CD4+ (cél/µL)'));
        v.cd8 = nd(col(r, 'CD8+ (cél/µL)'));
        v.pcd4 = nd(col(r, '% CD4+ de CD3+'));
        v.pcd8 = nd(col(r, '% CD8+ de CD3+'));
        var s4 = {}, s8 = {}, p4 = {}, p8 = {};
        SUB.forEach(function (sk) {
          var E = SUBE[sk];
          var a = nd(col(r, '% CD4+ ' + E + ' (de CD4+) [esq. CD62L]')); if (a != null) s4[sk] = a;
          var b = nd(col(r, '% CD8+ ' + E + ' (de CD8+) [esq. CD62L]')); if (b != null) s8[sk] = b;
          var c = nd(col(r, '% PD-1+ en CD4+ ' + E + ' [esq. CD62L]')); if (c != null) p4[sk] = c;
          var d = nd(col(r, '% PD-1+ en CD8+ ' + E + ' [esq. CD62L]')); if (d != null) p8[sk] = d;
        });
        if (Object.keys(s4).length) v.sub4 = s4;
        if (Object.keys(s8).length) v.sub8 = s8;
        if (Object.keys(p4).length) v.pd4 = p4;
        if (Object.keys(p8).length) v.pd8 = p8;
        if (p.estado === 'control') v.fecha = v.fecha || null;
      });
    } else if (H['Citometría MACSQuant']) {
      tabla(H['Citometría MACSQuant']).forEach(function (r) {
        var crudo = col(r, '# Paciente');
        var tiempo = String(col(r, 'Tiempo') || '');
        var cod = codigoDe(crudo), k = visitaDe(tiempo);
        if (/control/i.test(tiempo) || cod === 'CTRL') { cod = 'CTRL' + ('0' + (++ctrlN)).slice(-2); k = 'cosecha'; }
        if (!cod || !k) return;
        var p = px(cod), v = vis_(cod, k);
        v.fecha = fIso(col(r, 'Fecha muestra'));
        var dia = nd(col(r, 'Día real')); if (dia != null) v.dias = dia;
        v.factor = nd(col(r, 'Factor'));
        v.cd3 = nd(col(r, 'CD3+ cel/µL'));
        v.cd4 = nd(col(r, 'CD4+ cel/µL'));
        v.cd8 = nd(col(r, 'CD8+ cel/µL'));
        v.pcd4 = nd(col(r, 'CD4+ %'));
        v.pcd8 = nd(col(r, 'CD8+ %'));
        var lin = nd(col(r, 'Lymphocytes cel/µL')); if (lin != null) v.lin = lin;
        // Las columnas 'CD4 Tn %' y 'CD4 Tscm %' de esta hoja son porcentaje dentro de
        // CD45RO−, no de CD4+; los absolutos sí particionan el linaje, así que de ahí
        // se derivan los cinco porcentajes.
        var s4 = {}, s8 = {}, p4 = {}, p8 = {};
        SUB.forEach(function (sk) {
          var E = SUBE[sk];
          var a4 = nd(col(r, 'CD4 ' + E + ' cel/µL')), a8 = nd(col(r, 'CD8 ' + E + ' cel/µL'));
          if (a4 != null && v.cd4) s4[sk] = Math.round(a4 / v.cd4 * 1e4) / 100;
          else { var x = nd(col(r, 'CD4 ' + E + ' %')); if (x != null && sk !== 'tn' && sk !== 'tscm') s4[sk] = x; }
          if (a8 != null && v.cd8) s8[sk] = Math.round(a8 / v.cd8 * 1e4) / 100;
          else { var y = nd(col(r, 'CD8 ' + E + ' %')); if (y != null && sk !== 'tn' && sk !== 'tscm') s8[sk] = y; }
          var c = nd(col(r, 'CD4 ' + E + ' PD-1+ %')); if (c != null) p4[sk] = c;
          var d = nd(col(r, 'CD8 ' + E + ' PD-1+ %')); if (d != null) p8[sk] = d;
        });
        if (Object.keys(s4).length) v.sub4 = s4;
        if (Object.keys(s8).length) v.sub8 = s8;
        if (Object.keys(p4).length) v.pd4 = p4;
        if (Object.keys(p8).length) v.pd8 = p8;
        if (p.estado === 'control' && !p.nota) p.nota = 'Donador sano, ' + (v.fecha || 'sin fecha');
      });
    } else avisos.push('No encontré hoja de citometría; las gráficas de reconstitución y PD-1 quedarán vacías. Si bajaste una sola pestaña, impórtalas una por una.');

    // 4. biometría hemática, en ×10³/µL
    var bh = H['BH'];
    if (bh) {
      tabla(bh).forEach(function (r) {
        var cod = codigoDe(col(r, 'Px')); if (!cod || cod === 'CTRL') return;
        var etapa = String(col(r, 'Etapa') || '').trim().toLowerCase();
        var dia = nd(col(r, 'Dia'));
        var k = visitaDe(etapa);
        if (!k && /post/.test(etapa)) k = visitaPorDia(dia);
        if (!k) return;
        if (!pacs[cod]) px(cod);
        var v = vis_(cod, k);
        if (!v.fecha) v.fecha = fIso(col(r, 'fecha de segumiento') || col(r, 'fecha de seguimiento'));
        if (v.dias == null && dia != null) v.dias = dia;
        var mil = function (x) { var n = nd(x); return n == null ? null : Math.round(n * 1000); };
        var leu = nd(col(r, 'WBC (x10´3/µL)')); if (leu != null) v.leu = leu;
        var neu = mil(col(r, 'Neutro (x10´3/µL)')); if (neu != null) v.neu = neu;
        var li = mil(col(r, 'Linfocitos (x10´3/µL)')); if (li != null) v.lin = li;
        var mo = mil(col(r, 'Monos (x10´3/µL)')); if (mo != null) v.mono = mo;
      });
    } else avisos.push('No encontré la hoja BH; la gráfica de recuperación hematológica quedará vacía.');

    var listaP = Object.keys(pacs).sort().map(function (c) { return pacs[c]; });
    return { pacientes: listaP, visitas: visitas, avisos: avisos };
  }

  var leido = null;
  function previa(res) {
    var porVis = {};
    res.visitas.forEach(function (v) { porVis[v.visita] = (porVis[v.visita] || 0) + 1; });
    var conCito = res.visitas.filter(function (v) { return v.cd3 != null || v.cd4 != null || v.cd8 != null; }).length;
    var conSub = res.visitas.filter(function (v) { return v.sub4 || v.sub8; }).length;
    var conPd = res.visitas.filter(function (v) { return v.pd4 || v.pd8; }).length;
    var conBh = res.visitas.filter(function (v) { return v.neu != null; }).length;
    var ctrl = res.pacientes.filter(function (p) { return p.estado === 'control'; }).length;
    var h = '<div class="pt-kpi">' +
      '<div class="pt-k"><b>' + (res.pacientes.length - ctrl) + '</b><span>Pacientes</span><span>' + ctrl + ' control' + (ctrl === 1 ? '' : 'es') + ' sano' + (ctrl === 1 ? '' : 's') + '</span></div>' +
      '<div class="pt-k"><b>' + res.visitas.length + '</b><span>Visitas</span><span>' + conCito + ' con citometría</span></div>' +
      '<div class="pt-k"><b>' + conSub + '</b><span>Con subpoblaciones</span><span>' + conPd + ' con PD-1</span></div>' +
      '<div class="pt-k"><b>' + conBh + '</b><span>Con biometría</span><span>de la hoja BH</span></div></div>';
    h += '<div class="pt-card"><h3>Lo que se va a cargar</h3><div class="pt-grid"><table><thead><tr><th>Paciente</th><th>Día 0</th><th>Dx</th><th>Donador</th>' + VIS.map(function (k) { return '<th>' + esc(ETQ[k]) + '</th>'; }).join('') + '</tr></thead><tbody>';
    res.pacientes.forEach(function (p) {
      h += '<tr><th>' + esc(p.codigo) + '</th><td class="rv-m">' + esc(p.d0 || '—') + '</td><td class="rv-m">' + esc(p.dx || '—') + '</td><td class="rv-m">' + esc(p.donador || (p.estado === 'control' ? 'control' : '—')) + '</td>';
      VIS.forEach(function (k) {
        var v = res.visitas.filter(function (x) { return x.codigo === p.codigo && x.visita === k; })[0];
        var cls = !v ? 'pt-c' : (v.cd3 != null || v.cd4 != null ? 'pt-c full' : 'pt-c half');
        h += '<td><span class="' + cls + '" title="' + esc(v ? (NOM[k] + ': ' + (v.fecha || 'sin fecha')) : 'sin dato') + '"></span></td>';
      });
      h += '</tr>';
    });
    h += '</tbody></table></div>' + (res.avisos.length ? '<p class="note">' + res.avisos.map(esc).join(' ') + '</p>' : '') + '</div>';
    $('ptImpPrev').innerHTML = h;
  }
  function procesar(txt) {
    if (!txt || txt.trim().length < 40) { $('ptImpMsg').textContent = 'No hay contenido que leer.'; return; }
    try {
      leido = leerHoja(txt, $('ptFuente').value);
    } catch (err) { $('ptImpMsg').textContent = 'No pude leer el archivo.'; leido = null; $('ptImpGo').disabled = true; return; }
    if (!leido.pacientes.length) { $('ptImpMsg').textContent = 'No encontré pacientes en el archivo.'; $('ptImpGo').disabled = true; return; }
    previa(leido);
    $('ptImpGo').disabled = false;
    $('ptImpMsg').textContent = 'Revisa la tabla y confirma.';
  }
  $('ptFile').addEventListener('change', function () {
    var f = this.files && this.files[0]; if (!f) return;
    var fr = new FileReader();
    fr.onload = function () { $('ptPega').value = ''; procesar(String(fr.result)); };
    fr.onerror = function () { $('ptImpMsg').textContent = 'No se pudo abrir el archivo.'; };
    fr.readAsText(f, 'utf-8');
  });
  $('ptLeer').addEventListener('click', function () {
    var f = $('ptFile').files && $('ptFile').files[0];
    if ($('ptPega').value.trim()) procesar($('ptPega').value);
    else if (f) $('ptFile').dispatchEvent(new Event('change'));
    else $('ptImpMsg').textContent = 'Elige el archivo o pega el contenido.';
  });
  $('ptFuente').addEventListener('change', function () { if ($('ptPega').value.trim() || ($('ptFile').files && $('ptFile').files[0])) $('ptLeer').click(); });
  $('ptImpForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!leido) return;
    $('ptImpMsg').textContent = 'Importando...';
    $('ptImpGo').disabled = true;
    call('/protocolo/importar', { pacientes: leido.pacientes, visitas: leido.visitas }).then(function (r) {
      if (r.status !== 200) { $('ptImpMsg').textContent = 'No se pudo importar.'; $('ptImpGo').disabled = false; return; }
      var d = r.data;
      $('ptImpMsg').textContent = d.nuevosP + ' pacientes nuevos, ' + d.actP + ' actualizados; ' + d.nuevasV + ' visitas nuevas, ' + d.actV + ' actualizadas.';
      return cargar();
    }).catch(function () { $('ptImpMsg').textContent = 'No se pudo conectar.'; $('ptImpGo').disabled = false; });
  });

  // ---------- ajustes ----------
  $('ptCfgForm').addEventListener('submit', function (e) {
    e.preventDefault();
    $('ptCfgMsg').textContent = 'Guardando...';
    call('/protocolo/config', { meta: $('ptMeta').value, cortePd1: $('ptCorte').value, corteNota: $('ptCorteNota').value }).then(function (r) {
      if (r.status !== 200) { $('ptCfgMsg').textContent = 'No se pudo guardar.'; return; }
      cfg = r.data.config; $('ptCfgMsg').textContent = 'Guardado.'; pintar();
    }).catch(function () { $('ptCfgMsg').textContent = 'No se pudo conectar.'; });
  });

  // ---------- exportar ----------
  $('ptExport').addEventListener('click', function () {
    var enc = ['codigo', 'estado', 'dx', 'sexo', 'edad', 'donador', 'profilaxis', 'cd34_x10e6_kg', 'injerto_dia', 'd0', 'visita', 'fecha', 'dias_post_tx', 'fuera_ventana', 'excluida',
      'leu', 'neu', 'lin', 'mono', 'plaq', 'hb', 'eventos_cd3', 'factor', 'cd3', 'pcd4', 'cd4', 'pcd8', 'cd8']
      .concat(SUB.map(function (s) { return 'cd4_' + s; })).concat(SUB.map(function (s) { return 'cd8_' + s; }))
      .concat(SUB.map(function (s) { return 'pd1_cd4_' + s; })).concat(SUB.map(function (s) { return 'pd1_cd8_' + s; })).concat(['nota']);
    var filas = [enc];
    pac.forEach(function (p) {
      (vis[p.id] || []).forEach(function (v) {
        var c = v.cito || {}, b = v.bh || {};
        var fila = [p.codigo, p.estado, p.dx, p.sexo, p.edad, p.donador, p.profilaxis, p.cd34, p.injerto, p.d0,
          v.visita, v.fecha, (p.d0 && v.fecha) ? diasEntre(p.d0, v.fecha) : '', fueraVentana(p, v) ? 1 : 0, c.excluida ? 1 : 0,
          b.leu, b.neu, b.lin, b.mono, b.plaq, b.hb, c.eventos3, c.factor, c.cd3, c.pcd4, c.cd4, c.pcd8, c.cd8];
        [['sub4'], ['sub8'], ['pd4'], ['pd8']].forEach(function (g) { SUB.forEach(function (s) { fila.push((v[g[0]] || {})[s]); }); });
        fila.push(v.nota);
        filas.push(fila);
      });
    });
    var csv = filas.map(function (f) { return f.map(function (x) { var s = x == null ? '' : String(x); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(','); }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'HE25-00023 datos ' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    $('ptResMsg').textContent = 'Se descargaron ' + (filas.length - 1) + ' visitas.';
  });
})();
