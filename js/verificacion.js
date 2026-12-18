// Verificación del desempeño de un equipo (YCT-FMT-013).
// Precisión y veracidad por CLSI EP15-A3; linealidad por CLSI EP06-Ed2.
// Todo se calcula en el navegador.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var KEY = 'yct.ver.v1';

  // ---- Numérico -----------------------------------------------------------
  function lgamma(x) {
    var c = [76.18009172947146, -86.50532032941677, 24.01409824083091,
             -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    var y = x, t = x + 5.5;
    t -= (x + 0.5) * Math.log(t);
    var s = 1.000000000190015;
    for (var j = 0; j < 6; j++) s += c[j] / ++y;
    return -t + Math.log(2.5066282746310005 * s / x);
  }
  function gammaInc(a, x) { // P(a,x) regularizada
    if (x < 0 || a <= 0) return NaN;
    if (x === 0) return 0;
    if (x < a + 1) {
      var ap = a, sum = 1 / a, del = sum;
      for (var n = 0; n < 500; n++) {
        ap++; del *= x / ap; sum += del;
        if (Math.abs(del) < Math.abs(sum) * 1e-12) break;
      }
      return sum * Math.exp(-x + a * Math.log(x) - lgamma(a));
    }
    var b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
    for (var i = 1; i < 500; i++) {
      var an = -i * (i - a);
      b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d; var de = d * c; h *= de;
      if (Math.abs(de - 1) < 1e-12) break;
    }
    return 1 - Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
  }
  var chi2cdf = function (x, k) { return gammaInc(k / 2, x / 2); };
  function chi2inv(p, k) { // bisección
    var lo = 0, hi = Math.max(10 * k, 100);
    while (chi2cdf(hi, k) < p) hi *= 2;
    for (var i = 0; i < 200; i++) {
      var m = (lo + hi) / 2;
      if (chi2cdf(m, k) < p) lo = m; else hi = m;
    }
    return (lo + hi) / 2;
  }
  function betacf(a, b, x) {
    var qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    d = 1 / d; var h = d;
    for (var m = 1; m <= 300; m++) {
      var m2 = 2 * m, aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d; var del = d * c; h *= del;
      if (Math.abs(del - 1) < 1e-12) break;
    }
    return h;
  }
  function betaInc(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  function tcdf(t, v) {
    var x = v / (v + t * t), p = 0.5 * betaInc(x, v / 2, 0.5);
    return t > 0 ? 1 - p : p;
  }
  function tinv(p, v) {
    var lo = -200, hi = 200;
    for (var i = 0; i < 300; i++) {
      var m = (lo + hi) / 2;
      if (tcdf(m, v) < p) lo = m; else hi = m;
    }
    return (lo + hi) / 2;
  }

  // ---- Estadística --------------------------------------------------------
  function media(v) { return v.reduce(function (s, x) { return s + x; }, 0) / v.length; }
  function de(v) {
    if (v.length < 2) return 0;
    var m = media(v);
    return Math.sqrt(v.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (v.length - 1));
  }

  // Prueba de Grubbs al 5 %: señala el valor más alejado de la media.
  function grubbs(v, alfa) {
    var N = v.length;
    if (N < 3) return null;
    var m = media(v), s = de(v);
    if (!s) return null;
    var idx = 0, G = 0;
    v.forEach(function (x, i) { var g = Math.abs(x - m) / s; if (g > G) { G = g; idx = i; } });
    var a = alfa == null ? 0.05 : alfa;
    var t = tinv(1 - a / (2 * N), N - 2);
    var crit = (N - 1) / Math.sqrt(N) * Math.sqrt(t * t / (N - 2 + t * t));
    return { i: idx, valor: v[idx], G: G, crit: crit, hay: G > crit };
  }

  // ANOVA de un factor sobre corridas: separa la variación dentro y entre corridas.
  function anova(corridas) {
    var k = corridas.length;
    var N = corridas.reduce(function (s, c) { return s + c.length; }, 0);
    var todos = [].concat.apply([], corridas);
    var gran = media(todos);
    var n = N / k; // réplicas por corrida (diseño balanceado)
    var ssW = 0, ssB = 0;
    corridas.forEach(function (c) {
      var mc = media(c);
      c.forEach(function (x) { ssW += (x - mc) * (x - mc); });
      ssB += c.length * (mc - gran) * (mc - gran);
    });
    var dfW = N - k, dfB = k - 1;
    var msW = dfW > 0 ? ssW / dfW : 0;
    var msB = dfB > 0 ? ssB / dfB : 0;
    var vR = msW;                                   // repetibilidad
    var vB = Math.max(0, (msB - msW) / n);          // entre corridas, truncada a cero
    var vWL = vR + vB;                              // precisión intermedia
    // grados de libertad de la precisión intermedia, aproximación de Satterthwaite
    var a = 1 / n, b = (n - 1) / n;
    var num = vWL * vWL;
    var den = (dfB > 0 ? (a * msB) * (a * msB) / dfB : 0) + (dfW > 0 ? (b * msW) * (b * msW) / dfW : 0);
    var dfWL = den > 0 ? num / den : dfW;
    return { k: k, N: N, n: n, media: gran, sR: Math.sqrt(vR), sWL: Math.sqrt(vWL),
             dfR: dfW, dfWL: Math.max(1, dfWL), msW: msW, msB: msB, unaCorrida: k < 2 };
  }

  // Límite superior de verificación de EP15-A3.
  function uvl(claim, df) { return claim * Math.sqrt(chi2inv(0.95, df) / df); }

  // ---- Estado -------------------------------------------------------------
  var BASE = ['WBC', 'RBC', 'HGB', 'HCT', 'PLT'];
  var UNID = ['10E3/µL', '10E6/µL', 'g/dL', 'g/L', '%', 'L/L', 'fL', 'pg', '10E9/L', '10E12/L'];
  var UNID_SUG = { WBC: '10E3/µL', PLT: '10E3/µL', RBC: '10E6/µL', HGB: 'g/dL', HCT: '%', MCV: 'fL', MCH: 'pg', MCHC: 'g/dL' };
  var st = { inst: '', equipo: '', serie: '', motivo: 'Instalación de equipo nuevo', material: '', fecha: '',
             actual: 'WBC', analitos: {} };
  var last = null;

  function nuevo() {
    var a = { unidad: '', precM: [], nRep: 5, verM: [], cvR: '', cvWL: '', ve: '', tol: '', bajo: '', alto: '', errMax: '', dil: [] };
    for (var d = 0; d < 5; d++) a.precM.push(['', '', '', '', '']);
    for (var v = 0; v < 10; v++) a.verM.push('');
    return a;
  }
  var MAX_REP = 10;
  // reparte una tira larga de lecturas en corridas parejas
  function repartir(vals) {
    var n = vals.length;
    if (n <= MAX_REP) return { filas: [vals.slice()], nRep: Math.max(n, 2) };
    var nRep = 5, orden = [5, 4, 3, 2, 6, 7, 8, 9, 10];
    for (var k = 0; k < orden.length; k++) { if (n % orden[k] === 0) { nRep = orden[k]; break; } }
    var filas = [];
    for (var i = 0; i < n; i += nRep) filas.push(vals.slice(i, i + nRep));
    var ult = filas[filas.length - 1];
    while (ult.length < nRep) ult.push('');
    return { filas: filas, nRep: nRep };
  }
  // los analitos guardados antes traían el texto en una sola caja
  function migrar(a) {
    if (a.precM == null) {
      var fil = String(a.prec || '').split(/\n+/)
        .map(function (l) { return l.split(/[\s,;]+/).filter(function (t) { return t !== '' && num(t) != null; }); })
        .filter(function (r) { return r.length; });
      if (!fil.length) {
        a.nRep = 5; a.precM = [];
        for (var d = 0; d < 5; d++) a.precM.push(['', '', '', '', '']);
      } else if (fil.length === 1) {
        var r = repartir(fil[0]);
        a.precM = r.filas; a.nRep = r.nRep;
      } else {
        a.nRep = Math.min(MAX_REP, Math.max.apply(null, fil.map(function (r) { return r.length; })));
        a.precM = fil.map(function (r) { return r.slice(0, a.nRep); });
        a.precM.forEach(function (r) { while (r.length < a.nRep) r.push(''); });
      }
      delete a.prec;
    }
    // una tabla con demasiadas columnas no se puede leer: se reparte en corridas
    if (a.nRep > MAX_REP) {
      var todos = [].concat.apply([], a.precM).filter(function (v) { return String(v).trim() !== ''; });
      var rr = repartir(todos);
      a.precM = rr.filas; a.nRep = rr.nRep;
    }
    if (a.verM == null) {
      var v = String(a.ver || '').split(/[\s,;\n]+/).filter(function (t) { return t !== '' && num(t) != null; });
      while (v.length < 10) v.push('');
      a.verM = v; delete a.ver;
    }
    if (!a.nRep) a.nRep = 5;
    return a;
  }
  function filaDil(i) { return { r1: '', r2: '', r3: '' }; }
  function A() {
    if (!st.analitos[st.actual]) {
      st.analitos[st.actual] = nuevo();
      for (var i = 0; i < 5; i++) st.analitos[st.actual].dil.push(filaDil(i));
    }
    return migrar(st.analitos[st.actual]);
  }
  function guardar() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function cargar() { try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && v.analitos) st = v; } catch (e) {} }

  var num = function (v) { var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
  function dec(v) { var a = Math.abs(v); return a >= 1000 ? 1 : a >= 100 ? 1 : a >= 10 ? 2 : a >= 1 ? 2 : 3; }
  var fmt = function (v, d) { return v == null || !isFinite(v) ? '—' : v.toFixed(d == null ? dec(v) : d); };
  function lineas(txt) {
    return String(txt || '').split(/\n+/).map(function (l) {
      return l.split(/[\s,;]+/).map(num).filter(function (x) { return x != null; });
    }).filter(function (a) { return a.length; });
  }

  // ---- Cálculo ------------------------------------------------------------
  function calcular() {
    var a = A(), msg = $('calcMsg');
    msg.textContent = '';
    var out = { analito: st.actual, unidad: a.unidad, when: new Date() };

    // --- Precisión
    var corr = a.precM.map(function (r) { return r.map(num).filter(function (x) { return x != null; }); })
                      .filter(function (r) { return r.length; });
    if (!corr.length) { msg.textContent = 'Captura al menos una corrida de precisión.'; return null; }
    var todos = [].concat.apply([], corr);
    if (todos.length < 3) { msg.textContent = 'Se necesitan al menos tres lecturas de precisión.'; return null; }
    // diseño balanceado: todas las corridas con el mismo número de réplicas
    var n0 = corr[0].length;
    if (corr.length > 1 && corr.some(function (c) { return c.length !== n0; })) {
      msg.textContent = 'Todas las corridas deben tener el mismo número de réplicas llenas (' + n0 + ' en la primera). Completa o vacía las que falten.';
      return null;
    }
    var p = anova(corr);
    p.cvR = 100 * p.sR / p.media;
    p.cvWL = 100 * p.sWL / p.media;
    p.claimR = num(a.cvR); p.claimWL = num(a.cvWL);
    if (p.claimR != null) { p.uvlR = uvl(p.claimR, p.dfR); p.okR = p.cvR <= p.uvlR; }
    if (p.claimWL != null && !p.unaCorrida) { p.uvlWL = uvl(p.claimWL, p.dfWL); p.okWL = p.cvWL <= p.uvlWL; }
    // atípicos
    p.grubbs = grubbs(todos);
    if (p.grubbs && p.grubbs.hay) {
      var sin = todos.filter(function (x, i) { return i !== todos.indexOf(p.grubbs.valor); });
      p.cvSin = 100 * de(sin) / media(sin);
    }
    out.prec = p;

    // --- Veracidad
    var ve = num(a.ve), tol = num(a.tol);
    var lect = a.verM.map(num).filter(function (x) { return x != null; });
    var vals = lect.length ? lect : todos;
    if (ve != null && vals.length > 1) {
      var m = media(vals), s = de(vals), N = vals.length;
      var sesgo = m - ve, pct = 100 * sesgo / ve;
      var t = tinv(0.975, N - 1), ic = t * s / Math.sqrt(N);
      out.ver = { n: N, media: m, ve: ve, sesgo: sesgo, pct: pct, rec: 100 * m / ve,
                  ic: ic, icPct: 100 * ic / ve, tol: tol, propia: lect.length > 0,
                  ok: tol == null ? null : Math.abs(pct) + 100 * ic / ve <= tol,
                  okPunt: tol == null ? null : Math.abs(pct) <= tol };
    }

    // --- Linealidad
    var bajo = num(a.bajo), alto = num(a.alto), errMax = num(a.errMax);
    var filas = [];
    a.dil.forEach(function (f, i) {
      var r = [num(f.r1), num(f.r2), num(f.r3)].filter(function (x) { return x != null; });
      if (r.length) filas.push({ i: i + 1, rep: r, media: media(r) });
    });
    if (filas.length >= 3 && bajo != null && alto != null) {
      var K = filas.length;
      filas.forEach(function (f, j) { f.teorico = bajo + (alto - bajo) * j / (K - 1); });
      // recta de mejor ajuste entre el valor teórico y lo medido
      var xs = filas.map(function (f) { return f.teorico; }), ys = filas.map(function (f) { return f.media; });
      var mx = media(xs), my = media(ys), sxy = 0, sxx = 0;
      xs.forEach(function (x, j) { sxy += (x - mx) * (ys[j] - my); sxx += (x - mx) * (x - mx); });
      var pend = sxx ? sxy / sxx : 1, ord = my - pend * mx;
      filas.forEach(function (f) {
        f.ajuste = pend * f.teorico + ord;
        f.desv = f.media - f.ajuste;
        f.desvPct = f.ajuste ? 100 * f.desv / f.ajuste : null;
        f.err = f.teorico ? 100 * (f.media - f.teorico) / f.teorico : null;
        f.ok = errMax == null || f.desvPct == null ? null : Math.abs(f.desvPct) <= errMax;
      });
      var fuera = filas.filter(function (f) { return f.ok === false; });
      out.lin = { filas: filas, pend: pend, ord: ord, errMax: errMax, fuera: fuera,
                  ok: errMax == null ? null : fuera.length === 0,
                  lo: filas[0].media, hi: filas[filas.length - 1].media };
    }
    return out;
  }

  // ---- Veredicto ----------------------------------------------------------
  function veredicto(x) {
    var pruebas = [];
    if (x.prec) {
      if (x.prec.okR != null) pruebas.push(['Repetibilidad', x.prec.okR]);
      if (x.prec.okWL != null) pruebas.push(['Precisión intermedia', x.prec.okWL]);
    }
    if (x.ver && x.ver.ok != null) pruebas.push(['Veracidad', x.ver.ok]);
    if (x.lin && x.lin.ok != null) pruebas.push(['Linealidad', x.lin.ok]);
    var conCrit = pruebas.length;
    var fallan = pruebas.filter(function (q) { return !q[1]; });
    return { pruebas: pruebas, conCrit: conCrit, fallan: fallan,
             estado: !conCrit ? 'sin criterio' : fallan.length ? 'No cumple' : 'Cumple' };
  }

  // ---- Gráficas (SVG) -----------------------------------------------------
  var NS = 'http://www.w3.org/2000/svg';
  function svg(w, h, lab) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    s.setAttribute('width', '100%'); s.setAttribute('role', 'img');
    if (lab) s.setAttribute('aria-label', lab);
    return s;
  }
  function el(t, at) { var e = document.createElementNS(NS, t); for (var k in at) e.setAttribute(k, at[k]); return e; }
  function txt(x, y, s, cls, anchor) {
    var t = el('text', { x: x, y: y, class: cls || 'lv-ax' });
    if (anchor) t.setAttribute('text-anchor', anchor);
    t.textContent = s; return t;
  }
  function ticks(lo, hi, n) {
    var span = hi - lo;
    if (!(span > 0)) return [lo];
    var raw = span / (n || 5), mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), nm = raw / mag;
    var step = (nm >= 5 ? 5 : nm >= 2 ? 2 : 1) * mag, out = [], v = Math.ceil(lo / step) * step;
    for (; v <= hi + step / 1000; v += step) out.push(Math.abs(v) < step / 1000 ? 0 : v);
    return out;
  }
  function marco(g, W, H, P, xl, xh, yl, yh, xlab, ylab, xfmt) {
    var sx = function (x) { return P.l + (x - xl) / (xh - xl) * (W - P.l - P.r); };
    var sy = function (y) { return H - P.b - (y - yl) / (yh - yl) * (H - P.t - P.b); };
    ticks(yl, yh, 5).forEach(function (v) {
      g.appendChild(el('line', { x1: P.l, x2: W - P.r, y1: sy(v), y2: sy(v), class: 'lv-grid' }));
      g.appendChild(txt(P.l - 6, sy(v) + 3.5, fmt(v, Math.abs(yh - yl) > 20 ? 0 : Math.abs(yh - yl) > 2 ? 1 : 2), 'lv-ax', 'end'));
    });
    ticks(xl, xh, 5).forEach(function (v) {
      g.appendChild(el('line', { x1: sx(v), x2: sx(v), y1: H - P.b, y2: H - P.b + 4, class: 'lv-tick' }));
      g.appendChild(txt(sx(v), H - P.b + 15, xfmt ? xfmt(v) : fmt(v, Math.abs(xh - xl) >= 10 ? 0 : 1), 'lv-ax', 'middle'));
    });
    g.appendChild(el('line', { x1: P.l, x2: W - P.r, y1: H - P.b, y2: H - P.b, class: 'lv-axis' }));
    g.appendChild(el('line', { x1: P.l, x2: P.l, y1: P.t, y2: H - P.b, class: 'lv-axis' }));
    g.appendChild(txt((P.l + W - P.r) / 2, H - 4, xlab, 'lv-lab', 'middle'));
    var yt = txt(0, 0, ylab, 'lv-lab', 'middle');
    yt.setAttribute('transform', 'translate(11,' + (P.t + H - P.b) / 2 + ') rotate(-90)');
    g.appendChild(yt);
    return { sx: sx, sy: sy };
  }

  // 1. Lecturas de precisión en orden, con la media y ±2 desviaciones
  function grafPrec(x) {
    var p = x.prec, W = 460, H = 300, P = { l: 56, r: 16, t: 14, b: 40 };
    var s = svg(W, H, 'Lecturas de precisión en orden de corrida');
    var corr = A().precM.map(function (r) { return r.map(num).filter(function (x) { return x != null; }); })
                        .filter(function (r) { return r.length; });
    var todos = [].concat.apply([], corr);
    var lo = Math.min.apply(null, todos), hi = Math.max.apply(null, todos);
    var pad = (hi - lo) * 0.25 || Math.abs(p.media) * 0.02 || 1;
    var ax = marco(s, W, H, P, 0.5, todos.length + 0.5, lo - pad, hi + pad,
                   'Lectura, en orden', 'Resultado' + (x.unidad ? ' (' + x.unidad + ')' : ''),
                   function (v) { return String(Math.round(v)); });
    [[p.media + 2 * p.sWL, 'lv-te'], [p.media - 2 * p.sWL, 'lv-te']].forEach(function (q) {
      s.appendChild(el('line', { x1: ax.sx(0.5), x2: ax.sx(todos.length + 0.5), y1: ax.sy(q[0]), y2: ax.sy(q[0]), class: q[1] }));
    });
    s.appendChild(el('line', { x1: ax.sx(0.5), x2: ax.sx(todos.length + 0.5), y1: ax.sy(p.media), y2: ax.sy(p.media), class: 'lv-zero' }));
    // separación entre corridas
    var acc = 0;
    corr.forEach(function (c, i) {
      acc += c.length;
      if (i < corr.length - 1) s.appendChild(el('line', { x1: ax.sx(acc + 0.5), x2: ax.sx(acc + 0.5), y1: P.t, y2: H - P.b, class: 'lv-ext' }));
    });
    var atip = p.grubbs && p.grubbs.hay ? p.grubbs.i : -1;
    todos.forEach(function (v, i) {
      s.appendChild(el('circle', { cx: ax.sx(i + 1), cy: ax.sy(v), r: 4, class: i === atip ? 'lv-pt lv-pt--out' : 'lv-pt' }));
    });
    return s;
  }

  // 2. Linealidad: medido contra el valor teórico, con la recta
  function grafLin(x) {
    var L = x.lin, W = 460, H = 300, P = { l: 58, r: 16, t: 14, b: 40 };
    var s = svg(W, H, 'Resultados contra la recta de mejor ajuste');
    var xs = L.filas.map(function (f) { return f.teorico; }), ys = L.filas.map(function (f) { return f.media; });
    var lo = Math.min.apply(null, xs.concat(ys)), hi = Math.max.apply(null, xs.concat(ys));
    var pad = (hi - lo) * 0.08 || 1;
    var ax = marco(s, W, H, P, lo - pad, hi + pad, lo - pad, hi + pad,
                   'Valor teórico' + (x.unidad ? ' (' + x.unidad + ')' : ''),
                   'Resultado' + (x.unidad ? ' (' + x.unidad + ')' : ''));
    s.appendChild(el('line', { x1: ax.sx(xs[0]), y1: ax.sy(L.pend * xs[0] + L.ord),
                               x2: ax.sx(xs[xs.length - 1]), y2: ax.sy(L.pend * xs[xs.length - 1] + L.ord), class: 'lv-fit' }));
    L.filas.forEach(function (f) {
      s.appendChild(el('circle', { cx: ax.sx(f.teorico), cy: ax.sy(f.media), r: 4, class: f.ok === false ? 'lv-pt lv-pt--out' : 'lv-pt' }));
    });
    return s;
  }

  // 3. Desviación porcentual por dilución, con el límite permitido
  function grafErr(x) {
    var L = x.lin, W = 460, H = 300, P = { l: 56, r: 16, t: 14, b: 40 };
    var s = svg(W, H, 'Desviación porcentual por dilución');
    var ds = L.filas.map(function (f) { return f.desvPct || 0; });
    var lim = L.errMax || Math.max.apply(null, ds.map(Math.abs)) || 1;
    var top = Math.max(lim, Math.max.apply(null, ds.map(Math.abs))) * 1.3;
    var ax = marco(s, W, H, P, 0.5, L.filas.length + 0.5, -top, top, 'Dilución',
                   'Desviación de la recta (%)', function (v) { return String(Math.round(v)); });
    if (L.errMax != null) {
      [L.errMax, -L.errMax].forEach(function (v) {
        s.appendChild(el('line', { x1: ax.sx(0.5), x2: ax.sx(L.filas.length + 0.5), y1: ax.sy(v), y2: ax.sy(v), class: 'lv-lim' }));
      });
    }
    s.appendChild(el('line', { x1: ax.sx(0.5), x2: ax.sx(L.filas.length + 0.5), y1: ax.sy(0), y2: ax.sy(0), class: 'lv-zero' }));
    L.filas.forEach(function (f, i) {
      s.appendChild(el('line', { x1: ax.sx(i + 1), x2: ax.sx(i + 1), y1: ax.sy(0), y2: ax.sy(f.desvPct || 0), class: 'lv-stem' }));
      s.appendChild(el('circle', { cx: ax.sx(i + 1), cy: ax.sy(f.desvPct || 0), r: 4, class: f.ok === false ? 'lv-pt lv-pt--out' : 'lv-pt' }));
    });
    return s;
  }

  // ---- Tablas e interpretación -------------------------------------------
  function tablas(x) {
    var u = x.unidad ? ' ' + x.unidad : '', h = '';
    var p = x.prec;
    h += '<h3 class="vq-h">Precisión <small>CLSI EP15-A3</small></h3><table class="lv-t lv-t--res"><tbody>';
    h += fila('Diseño', p.unaCorrida ? '1 corrida × ' + p.N + ' réplicas' : p.k + ' corridas × ' + p.n + ' réplicas (' + p.N + ' resultados)');
    h += fila('Media', fmt(p.media) + u);
    h += fila('Repetibilidad', fmt(p.sR, 4) + u + ' · %CV ' + fmt(p.cvR, 2));
    if (p.claimR != null) h += fila('Declarado / límite de verificación', fmt(p.claimR, 2) + ' % / ' + fmt(p.uvlR, 2) + ' % (' + p.dfR.toFixed(0) + ' grados de libertad)', p.okR);
    if (!p.unaCorrida) {
      h += fila('Precisión intermedia', fmt(p.sWL, 4) + u + ' · %CV ' + fmt(p.cvWL, 2));
      if (p.claimWL != null) h += fila('Declarado / límite de verificación', fmt(p.claimWL, 2) + ' % / ' + fmt(p.uvlWL, 2) + ' % (' + p.dfWL.toFixed(1) + ' grados de libertad)', p.okWL);
    }
    if (p.grubbs) h += fila('Valor atípico (Grubbs)', p.grubbs.hay
      ? 'Sí: ' + fmt(p.grubbs.valor) + u + ' (G = ' + fmt(p.grubbs.G, 2) + ', crítico ' + fmt(p.grubbs.crit, 2) + '). Sin ese dato el %CV sería ' + fmt(p.cvSin, 2)
      : 'Ninguno (G = ' + fmt(p.grubbs.G, 2) + ', crítico ' + fmt(p.grubbs.crit, 2) + ')');
    h += '</tbody></table>';

    if (x.ver) {
      var v = x.ver;
      h += '<h3 class="vq-h">Veracidad <small>CLSI EP15-A3</small></h3><table class="lv-t lv-t--res"><tbody>';
      h += fila('Lecturas', v.n + (v.propia ? ' del material de veracidad' : ' tomadas del estudio de precisión'));
      h += fila('Media / valor asignado', fmt(v.media) + u + ' / ' + fmt(v.ve) + u);
      h += fila('Sesgo', fmt(v.sesgo) + u + ' · ' + fmt(v.pct, 2) + ' %');
      h += fila('Recuperación', fmt(v.rec, 2) + ' %');
      h += fila('Intervalo de confianza del sesgo', fmt(v.pct - v.icPct, 2) + ' % a ' + fmt(v.pct + v.icPct, 2) + ' %');
      if (v.tol != null) h += fila('Error permitido', '± ' + fmt(v.tol, 2) + ' %', v.ok);
      h += '</tbody></table>';
    }

    if (x.lin) {
      var L = x.lin;
      h += '<h3 class="vq-h">Linealidad <small>CLSI EP06-Ed2</small></h3><table class="lv-t lv-t--res"><thead><tr>' +
        '<th scope="col">Dilución</th><th scope="col">Réplicas</th><th scope="col">Media</th><th scope="col">Teórico</th>' +
        '<th scope="col">Recta</th><th scope="col">Desviación</th><th scope="col">Estado</th></tr></thead><tbody>';
      L.filas.forEach(function (f) {
        h += '<tr class="' + (f.ok === false ? 'lv-r--out' : '') + '"><th scope="row">' + f.i + '</th>' +
          '<td>' + f.rep.map(function (r) { return fmt(r); }).join(' · ') + '</td>' +
          '<td>' + fmt(f.media) + '</td><td>' + fmt(f.teorico) + '</td><td>' + fmt(f.ajuste) + '</td>' +
          '<td>' + fmt(f.desvPct, 2) + ' %</td>' +
          '<td>' + (f.ok == null ? '—' : f.ok ? 'Dentro' : 'Fuera') + '</td></tr>';
      });
      h += '</tbody></table><p class="note">Recta: y = ' + fmt(L.pend, 4) + '·x + ' + fmt(L.ord, 4) +
           (L.errMax != null ? ' · desviación permitida ± ' + fmt(L.errMax, 1) + ' %' : '') + '</p>';
    }
    return h;
  }
  function fila(k, v, ok) {
    return '<tr><th scope="row">' + esc(k) + '</th><td>' + esc(v) + '</td>' +
      (ok == null ? '<td></td>' : '<td class="' + (ok ? 'vq-ok' : 'vq-no') + '">' + (ok ? 'Cumple' : 'No cumple') + '</td>') + '</tr>';
  }

  function interpretacion(x) {
    var u = x.unidad ? ' ' + x.unidad : '', out = [], p = x.prec;
    var t1 = 'La precisión se verifica contra el límite superior de verificación, no contra el valor declarado a secas: ese límite es más ancho porque toma en cuenta cuántos datos tienes, y se estrecha conforme crece el estudio. ';
    if (p.claimR != null) {
      t1 += 'La repetibilidad observada fue ' + fmt(p.cvR, 2) + ' % contra un límite de ' + fmt(p.uvlR, 2) + ' %' +
            (p.okR ? ', así que la declaración del fabricante queda verificada' : ', de modo que la declaración no queda verificada') + '. ';
    } else {
      t1 += 'La repetibilidad observada fue ' + fmt(p.cvR, 2) + ' %, sin un valor declarado con el cual compararla. ';
    }
    if (p.unaCorrida) t1 += 'Con una sola corrida no hay precisión intermedia: lo medido es la dispersión dentro de la corrida, que siempre se ve mejor que la operación diaria.';
    else if (p.claimWL != null) t1 += 'La precisión intermedia fue ' + fmt(p.cvWL, 2) + ' % contra un límite de ' + fmt(p.uvlWL, 2) + ' %' + (p.okWL ? ', dentro de lo declarado.' : ', por encima de lo declarado.');
    out.push(['Precisión', t1]);

    if (p.grubbs && p.grubbs.hay) {
      out.push(['Valor atípico', 'La lectura ' + fmt(p.grubbs.valor) + u + ' quedó señalada por la prueba de Grubbs. Sin ella el coeficiente de variación bajaría de ' +
        fmt(p.cvR, 2) + ' % a ' + fmt(p.cvSin, 2) + ' %. Un dato así suele venir de una corrida concreta, no del equipo; conviene revisar qué pasó ese día antes de darlo por bueno, y si se repite la corrida, dejarlo asentado.']);
    }

    if (x.ver) {
      var v = x.ver;
      var t2 = 'El sesgo mide qué tan lejos está el equipo del valor asignado del material. Aquí fue ' + fmt(v.pct, 2) +
        ' %, con un intervalo de confianza de ' + fmt(v.pct - v.icPct, 2) + ' % a ' + fmt(v.pct + v.icPct, 2) + ' %. ';
      if (v.tol != null) {
        t2 += v.ok ? 'Todo el intervalo cabe dentro del ± ' + fmt(v.tol, 2) + ' % permitido, así que la veracidad queda demostrada.'
          : (v.okPunt ? 'El sesgo puntual cabe en el ± ' + fmt(v.tol, 2) + ' % permitido, pero su intervalo de confianza se sale: hacen falta más mediciones para sostenerlo.'
                      : 'Excede el ± ' + fmt(v.tol, 2) + ' % permitido.');
      }
      out.push(['Veracidad', t2]);
    }

    if (x.lin) {
      var L = x.lin;
      var t3 = 'Cada dilución se compara con lo que predice la recta ajustada a todo el intervalo. ';
      if (L.ok === true) t3 += 'Las ' + L.filas.length + ' diluciones quedaron dentro de la desviación permitida, de modo que el intervalo de ' + fmt(L.lo) + ' a ' + fmt(L.hi) + u + ' es lineal.';
      else if (L.ok === false) {
        t3 += 'Quedaron fuera ' + L.fuera.map(function (f) { return 'la dilución ' + f.i + ' (' + fmt(f.desvPct, 2) + ' %)'; }).join(' y ') + '. ';
        t3 += L.fuera.length === 1 && L.fuera[0].i > 1 && L.fuera[0].i < L.filas.length
          ? 'Que se desvíe un solo nivel intermedio mientras sus vecinos quedan dentro apunta a la preparación de esa mezcla antes que al equipo: conviene rehacer esa dilución antes de concluir.'
          : 'Revisa primero la preparación de las mezclas y la transcripción; si se confirma, el intervalo lineal debe recortarse.';
      } else t3 += 'Falta capturar la desviación permitida para emitir un veredicto.';
      out.push(['Linealidad', t3]);
    }

    var V = veredicto(x);
    var t4 = V.estado === 'sin criterio'
      ? 'No se capturó ningún criterio, así que la hoja documenta las mediciones pero no emite veredicto.'
      : V.fallan.length
        ? 'No cumple en ' + V.fallan.map(function (q) { return q[0].toLowerCase(); }).join(' y ') + '. Antes de rechazar el equipo, descarta causas de la corrida: material caducado o mal homogeneizado, calibración pendiente, diluciones mal preparadas y errores de captura.'
        : 'El equipo alcanza el desempeño declarado en las ' + V.conCrit + ' pruebas evaluadas. La liberación para uso clínico la autoriza el responsable del laboratorio.';
    out.push(['Conclusión', t4]);
    return out;
  }

  // ---- Pintado ------------------------------------------------------------
  function pintar(x) {
    last = x;
    var V = veredicto(x), u = x.unidad ? ' ' + x.unidad : '';
    $('resEmpty').hidden = true; $('resOut').hidden = false;
    var txtV = V.estado;
    $('rVeredicto').textContent = txtV;
    $('rVeredicto').className = 'r-num' + (txtV.length > 11 ? ' r-num--s' : txtV.length > 8 ? ' r-num--m' : '');
    $('rAnalito').textContent = x.analito + (x.unidad ? ' · ' + x.unidad : '');
    $('rBadge').className = 'badge ' + (V.estado === 'Cumple' ? 'ok' : V.estado === 'No cumple' ? 'warn' : '');
    $('rBadge').textContent = V.conCrit ? V.pruebas.length - V.fallan.length + ' de ' + V.conCrit + ' pruebas dentro del criterio' : 'Sin criterios capturados';
    $('rNota').textContent = V.fallan.length ? 'No cumple en ' + V.fallan.map(function (q) { return q[0].toLowerCase(); }).join(' y ') + '.' :
      V.conCrit ? 'Todas las pruebas con criterio quedaron dentro.' : 'Captura los valores declarados por el fabricante para emitir veredicto.';

    var p = x.prec, rows = [
      ['Diseño', p.unaCorrida ? '1 corrida × ' + p.N + ' réplicas' : p.k + ' × ' + p.n + ' (' + p.N + ' resultados)'],
      ['Media', fmt(p.media) + u],
      ['Repetibilidad', fmt(p.cvR, 2) + ' %' + (p.claimR != null ? ' (límite ' + fmt(p.uvlR, 2) + ' %)' : '')]
    ];
    if (!p.unaCorrida) rows.push(['Precisión intermedia', fmt(p.cvWL, 2) + ' %' + (p.claimWL != null ? ' (límite ' + fmt(p.uvlWL, 2) + ' %)' : '')]);
    if (x.ver) rows.push(['Sesgo', fmt(x.ver.pct, 2) + ' %' + (x.ver.tol != null ? ' (permitido ± ' + fmt(x.ver.tol, 2) + ' %)' : '')]);
    if (x.lin) rows.push(['Linealidad', fmt(x.lin.lo) + ' – ' + fmt(x.lin.hi) + u + (x.lin.fuera && x.lin.fuera.length ? ' · ' + x.lin.fuera.length + ' fuera' : '')]);
    if (p.grubbs && p.grubbs.hay) rows.push(['Valor atípico', fmt(p.grubbs.valor) + u + ' señalado']);
    $('rRows').innerHTML = rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');

    $('detalle').hidden = false;
    $('detalleBody').innerHTML = tablas(x);

    $('graficas').hidden = false;
    $('g1').innerHTML = ''; $('g1').appendChild(grafPrec(x));
    ['g2', 'g3'].forEach(function (id) { $(id).innerHTML = ''; });
    document.querySelectorAll('#graficas figure').forEach(function (f, i) { if (i) f.hidden = !x.lin; });
    if (x.lin) { $('g2').appendChild(grafLin(x)); $('g3').appendChild(grafErr(x)); }
  }

  // ---- Formulario ---------------------------------------------------------
  function renderTabs() {
    var ns = Object.keys(st.analitos);
    BASE.forEach(function (b) { if (ns.indexOf(b) < 0) ns.push(b); });
    $('analitoTabs').innerHTML = ns.map(function (a) {
      return '<button type="button" class="an-tab' + (a === st.actual ? ' on' : '') + '" data-an="' + esc(a) + '">' + esc(a) + '</button>';
    }).join('');
  }
  function renderPrec() {
    var a = A();
    var th = '<th scope="col">Corrida</th>';
    for (var c = 0; c < a.nRep; c++) th += '<th scope="col">R' + (c + 1) + '</th>';
    th += '<th scope="col"><span class="sr-only">Quitar</span></th>';
    $('headPrec').innerHTML = th;
    $('bodyPrec').innerHTML = a.precM.map(function (fila, i) {
      var tds = '';
      for (var c = 0; c < a.nRep; c++) {
        tds += '<td><input data-p="' + i + '" data-c="' + c + '" type="text" inputmode="decimal" value="' + esc(fila[c] || '') + '"></td>';
      }
      return '<tr><th scope="row">' + (i + 1) + '</th>' + tds +
        '<td>' + (a.precM.length > 1 ? '<button type="button" class="lv-x" data-delp="' + i + '" aria-label="Quitar corrida ' + (i + 1) + '">×</button>' : '') + '</td></tr>';
    }).join('');
  }
  function renderVer() {
    var a = A();
    $('gridVer').innerHTML = a.verM.map(function (v, i) {
      return '<label class="vq-c"><span>' + (i + 1) + '</span><input data-v="' + i + '" type="text" inputmode="decimal" value="' + esc(v || '') + '"></label>';
    }).join('');
  }
  function renderDil() {
    var a = A();
    $('bodyDil').innerHTML = a.dil.map(function (f, i) {
      return '<tr><th scope="row">' + (i + 1) + '</th>' +
        ['r1', 'r2', 'r3'].map(function (k) {
          return '<td><input data-k="' + k + '" data-i="' + i + '" type="text" inputmode="decimal" value="' + esc(f[k]) + '"></td>';
        }).join('') +
        '<td>' + (a.dil.length > 3 ? '<button type="button" class="lv-x" data-del="' + i + '" aria-label="Quitar dilución ' + (i + 1) + '">×</button>' : '') + '</td></tr>';
    }).join('');
  }
  function renderCampos() {
    var a = A();
    $('inInst').value = st.inst; $('inEquipo').value = st.equipo; $('inSerie').value = st.serie;
    $('inMotivo').value = st.motivo; $('inMaterial').value = st.material; $('inFecha').value = st.fecha;
    if (a.unidad && UNID.indexOf(a.unidad) < 0) {
      $('inUnidad').value = '__otra'; $('inUnidadOtra').hidden = false; $('inUnidadOtra').value = a.unidad;
    } else {
      $('inUnidad').value = a.unidad || ''; $('inUnidadOtra').hidden = true; $('inUnidadOtra').value = '';
    }
    [['inCvR','cvR'],['inCvWL','cvWL'],['inVe','ve'],['inTol','tol'],
     ['inBajo','bajo'],['inAlto','alto'],['inErrMax','errMax']].forEach(function (q) { $(q[0]).value = a[q[1]]; });
  }
  function pintarTodo() { renderTabs(); renderCampos(); renderPrec(); renderVer(); renderDil(); }

  [['inInst','inst'],['inEquipo','equipo'],['inSerie','serie'],['inMotivo','motivo'],['inMaterial','material'],['inFecha','fecha']]
    .forEach(function (q) { $(q[0]).addEventListener('input', function () { st[q[1]] = this.value; guardar(); }); });
  [['inCvR','cvR'],['inCvWL','cvWL'],['inVe','ve'],['inTol','tol'],
   ['inBajo','bajo'],['inAlto','alto'],['inErrMax','errMax']]
    .forEach(function (q) { $(q[0]).addEventListener('input', function () { A()[q[1]] = this.value; guardar(); }); });
  $('inUnidad').addEventListener('change', function () {
    if (this.value === '__otra') { $('inUnidadOtra').hidden = false; $('inUnidadOtra').focus(); A().unidad = $('inUnidadOtra').value.trim(); }
    else { $('inUnidadOtra').hidden = true; A().unidad = this.value; }
    guardar();
  });
  $('inUnidadOtra').addEventListener('input', function () { A().unidad = this.value.trim(); guardar(); });
  $('bodyPrec').addEventListener('input', function (e) {
    var t = e.target; if (t.dataset.p == null) return;
    A().precM[+t.dataset.p][+t.dataset.c] = t.value; guardar();
  });
  $('bodyPrec').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-delp]'); if (!b) return;
    A().precM.splice(+b.dataset.delp, 1); renderPrec(); guardar();
  });
  $('addCorrida').addEventListener('click', function () {
    var a = A();
    if (a.precM.length >= 12) { $('calcMsg').textContent = 'Máximo doce corridas.'; return; }
    a.precM.push(new Array(a.nRep).fill('')); renderPrec(); guardar();
  });
  $('addRep').addEventListener('click', function () {
    var a = A();
    if (a.nRep >= MAX_REP) { $('calcMsg').textContent = 'Máximo ' + MAX_REP + ' réplicas por corrida; si necesitas más lecturas, agrega corridas.'; return; }
    a.nRep++; a.precM.forEach(function (r) { r.push(''); }); renderPrec(); guardar();
  });
  $('delRep').addEventListener('click', function () {
    var a = A();
    if (a.nRep <= 2) { $('calcMsg').textContent = 'Se necesitan al menos dos réplicas.'; return; }
    a.nRep--; a.precM.forEach(function (r) { r.pop(); }); renderPrec(); guardar();
  });
  $('gridVer').addEventListener('input', function (e) {
    var t = e.target; if (t.dataset.v == null) return;
    A().verM[+t.dataset.v] = t.value; guardar();
  });
  $('addVer').addEventListener('click', function () {
    var a = A();
    if (a.verM.length >= 40) { $('calcMsg').textContent = 'Máximo cuarenta lecturas.'; return; }
    a.verM.push(''); renderVer(); guardar();
  });
  $('delVer').addEventListener('click', function () {
    var a = A();
    if (a.verM.length <= 2) { $('calcMsg').textContent = 'Se necesitan al menos dos lecturas.'; return; }
    a.verM.pop(); renderVer(); guardar();
  });
  $('bodyDil').addEventListener('input', function (e) {
    var t = e.target; if (!t.dataset.k) return;
    A().dil[+t.dataset.i][t.dataset.k] = t.value; guardar();
  });
  $('bodyDil').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-del]'); if (!b) return;
    A().dil.splice(+b.dataset.del, 1); renderDil(); guardar();
  });
  $('addDil').addEventListener('click', function () {
    var a = A();
    if (a.dil.length >= 11) { $('calcMsg').textContent = 'Máximo once diluciones.'; return; }
    a.dil.push(filaDil(a.dil.length)); renderDil(); guardar();
  });
  $('analitoTabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-an]'); if (!b) return;
    st.actual = b.dataset.an;
    var aa = A();
    if (!aa.unidad && UNID_SUG[st.actual]) aa.unidad = UNID_SUG[st.actual];
    pintarTodo(); guardar();
    $('resOut').hidden = true; $('resEmpty').hidden = false; $('detalle').hidden = true; $('graficas').hidden = true;
  });
  $('addAnalito').addEventListener('click', function () {
    var v = $('newAnalito').value.trim(); if (!v) return;
    st.actual = v; A(); $('newAnalito').value = ''; pintarTodo(); guardar();
  });
  $('btnLimpiar').addEventListener('click', function () {
    delete st.analitos[st.actual]; A(); pintarTodo(); guardar();
    $('resOut').hidden = true; $('resEmpty').hidden = false; $('detalle').hidden = true; $('graficas').hidden = true;
    $('calcMsg').textContent = '';
  });
  $('calcApp').addEventListener('submit', function (e) {
    e.preventDefault();
    var x = calcular();
    if (x) { pintar(x); $('resultado').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    else { $('resOut').hidden = true; $('resEmpty').hidden = false; $('detalle').hidden = true; $('graficas').hidden = true; }
  });

  // Ejemplo: un estudio de cinco días con cinco réplicas y su linealidad.
  $('btnEjemplo').addEventListener('click', function () {
    st.inst = st.inst || 'Laboratorio de Hematología';
    st.equipo = st.equipo || 'Analizador hematológico';
    st.material = st.material || 'Control de tres niveles, nivel normal';
    st.fecha = st.fecha || new Date().toISOString().slice(0, 10);
    st.actual = 'WBC';
    st.analitos.WBC = {
      unidad: '10E3/µL',
      nRep: 5,
      precM: [['6.90','6.88','6.92','6.85','6.91'], ['6.87','6.90','6.86','6.93','6.88'],
              ['6.95','6.91','6.89','6.94','6.90'], ['6.84','6.88','6.86','6.90','6.87'],
              ['6.92','6.89','6.93','6.88','6.91']],
      cvR: '2.5', cvWL: '3.0',
      verM: ['6.77','6.59','6.84','6.72','6.72','6.99','6.83','6.83','6.75','6.87'],
      ve: '6.88', tol: '3.2',
      bajo: '3.04', alto: '17.57', errMax: '5',
      dil: [{ r1: '3.03', r2: '3.02', r3: '3.08' }, { r1: '6.45', r2: '6.31', r3: '6.34' },
            { r1: '10.34', r2: '10.14', r3: '10.39' }, { r1: '14.16', r2: '14.05', r3: '14.14' },
            { r1: '17.33', r2: '17.66', r3: '17.71' }]
    };
    pintarTodo(); guardar();
    var x = calcular(); if (x) pintar(x);
  });

  // ---- Hoja imprimible ----------------------------------------------------
  $('printBtn').addEventListener('click', function () {
    if (!last) return;
    var x = last, V = veredicto(x);
    $('rpSub').textContent = x.analito + (x.unidad ? ' · ' + x.unidad : '');
    $('rpMeta').textContent = (st.inst || 'Institución no capturada') + ' · ' +
      (st.fecha ? new Date(st.fecha + 'T12:00').toLocaleDateString('es-MX', { day: '2-digit', month: 'long', year: 'numeric' })
                : x.when.toLocaleDateString('es-MX', { day: '2-digit', month: 'long', year: 'numeric' }));
    $('rpIds').innerHTML = [['Equipo', st.equipo || '—'], ['Número de serie', st.serie || '—'],
      ['Motivo', st.motivo || '—'], ['Material de control', st.material || '—']]
      .map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');
    $('rpNum').textContent = V.estado;
    $('rpNum').className = 'rp-num' + (V.estado.length > 11 ? ' rp-num--s' : '');
    $('rpUnit').textContent = x.analito;
    $('rpGoal').textContent = V.conCrit
      ? (V.fallan.length ? 'No cumple en ' + V.fallan.map(function (q) { return q[0].toLowerCase(); }).join(' y ') + '.'
                         : 'Las ' + V.conCrit + ' pruebas evaluadas quedaron dentro del criterio declarado.')
      : 'No se capturaron los valores declarados por el fabricante, así que esta hoja documenta las mediciones sin emitir veredicto.';
    var u = x.unidad ? ' ' + x.unidad : '', p = x.prec;
    var res = [['Diseño', p.unaCorrida ? '1 corrida × ' + p.N + ' réplicas' : p.k + ' corridas × ' + p.n + ' réplicas'],
               ['Repetibilidad', fmt(p.cvR, 2) + ' %' + (p.claimR != null ? ' (límite ' + fmt(p.uvlR, 2) + ' %)' : '')]];
    if (!p.unaCorrida) res.push(['Precisión intermedia', fmt(p.cvWL, 2) + ' %' + (p.claimWL != null ? ' (límite ' + fmt(p.uvlWL, 2) + ' %)' : '')]);
    if (x.ver) res.push(['Sesgo', fmt(x.ver.pct, 2) + ' %' + (x.ver.tol != null ? ' (permitido ± ' + fmt(x.ver.tol, 2) + ' %)' : '')]);
    if (x.lin) res.push(['Intervalo lineal', fmt(x.lin.lo) + ' – ' + fmt(x.lin.hi) + u]);
    $('rpRes').innerHTML = res.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');
    $('rpTabla').innerHTML = tablas(x);
    $('rpInterp').innerHTML = interpretacion(x).map(function (r) {
      return '<div class="rp-i"><h3>' + esc(r[0]) + '</h3><p>' + esc(r[1]) + '</p></div>';
    }).join('');
    var g = $('rpGraf'); g.innerHTML = '';
    var figs = [[grafPrec, 'Precisión: lecturas en orden, con la media y ± 2 desviaciones']];
    if (x.lin) figs.push([grafLin, 'Linealidad: resultados contra la recta de mejor ajuste'],
                         [grafErr, 'Linealidad: desviación porcentual por dilución']);
    figs.forEach(function (q) {
      var fig = document.createElement('figure');
      var cap = document.createElement('figcaption'); cap.textContent = q[1];
      fig.appendChild(cap); fig.appendChild(q[0](x)); g.appendChild(fig);
    });
    var notas = ['Precisión y veracidad conforme a CLSI EP15-A3; linealidad conforme a CLSI EP06-Ed2. Verificación del desempeño declarado por el fabricante, no validación de un método propio.'];
    if (p.unaCorrida) notas.push('El estudio se hizo en una sola corrida, así que no incluye precisión intermedia entre días.');
    if (p.grubbs && p.grubbs.hay) notas.push('Se conservó el valor atípico señalado en el cálculo; cualquier decisión de repetir la corrida debe quedar asentada.');
    $('rpNota').textContent = notas.join(' ');
    document.documentElement.classList.add('print-lv');
    document.body.classList.add('print-lv');
    window.print();
    setTimeout(function () {
      document.body.classList.remove('print-lv'); document.documentElement.classList.remove('print-lv');
    }, 400);
  });

  cargar();
  if (!A().unidad && UNID_SUG[st.actual]) A().unidad = UNID_SUG[st.actual];
  pintarTodo();
})();
