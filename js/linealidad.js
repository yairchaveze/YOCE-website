// Verificación de calibración y linealidad (YCT-FMT-012).
// Recalcula a partir de las lecturas crudas: recta de mejor ajuste, rango verificado,
// rango lineal y las tres gráficas. Todo en el navegador.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var KEY = 'yct.lin.v1';

  // ---- Comparadores -------------------------------------------------------
  var COMP = {
    pares: {
      col: 'Media del grupo de pares',
      nota: 'Es la evaluación equivalente a la del organismo externo. Captura la media del grupo de pares del reporte de este mismo envío.',
      veredicto: 'Verificado', negativo: 'No verificado', titulo: 'Verificación de calibración contra el grupo de pares'
    },
    equipo: {
      col: 'Media del equipo de referencia',
      nota: 'Comparabilidad entre dos equipos del mismo servicio. No sustituye la evaluación del organismo externo, y la hoja lo dice.',
      veredicto: 'Comparable', negativo: 'No comparable', titulo: 'Comparabilidad contra otro equipo del servicio'
    },
    asignado: {
      col: 'Valor asignado del material',
      nota: 'Solo si el proveedor certifica valores asignados para este lote. Anota el certificado en el expediente.',
      veredicto: 'Dentro del valor asignado', negativo: 'Fuera del valor asignado', titulo: 'Verificación contra el valor asignado del material'
    }
  };


  // ---- Fuentes del criterio ----------------------------------------------
  // El error permitido de la verificación de calibración se toma como la mitad del
  // error total permitido, que es como viene armado el criterio del envío.
  var LIM = {
    clia25: { ref: 'CLIA, 42 CFR 493 subparte I; límites aplicados por los programas de evaluación externa desde el 1 de enero de 2025',
      v: { WBC: 10, RBC: 4, HGB: 4, HCT: 4, PLT: 25 } },
    clia24: { ref: 'CLIA, 42 CFR 493 subparte I; límites anteriores al 1 de enero de 2025',
      v: { WBC: 15, RBC: 6, HGB: 7, HCT: 6, PLT: 25 } },
    cap: { ref: 'Criterio del envío de verificación de calibración y linealidad',
      v: { WBC: 15, RBC: 6, HGB: 7, HCT: 6, PLT: 25 },
      abs: { WBC: 0.12, RBC: 0.2, HGB: 0.67, PLT: 4.5 },
      pct: { WBC: 7.5, RBC: 3, HGB: 3.5, HCT: 3, PLT: 12.5 } },
    fab: { ref: 'Especificación de linealidad del fabricante del analizador (anótala en el expediente)', v: {} },
    manual: { ref: '', v: {} }
  };
  var FUENTE_NOTA = {
    manual: 'Captura el error permitido y el error total objetivo a mano. La hoja no dirá de dónde salieron.',
    cap: 'Precarga el criterio tal como viene en el envío: error permitido igual a la mitad del error total permitido, con su componente absoluto.',
    clia25: 'Precarga los límites vigentes de CLIA como error total objetivo, y la mitad como error permitido. Hemoglobina, eritrocitos y hematocrito quedan en 4 %, y leucocitos en 10 %.',
    clia24: 'Precarga los límites de CLIA anteriores a 2025. Úsalos solo si tu procedimiento sigue vigente con esos valores.',
    fab: 'No precarga nada: captura los valores del manual del analizador y anota la versión del manual en el expediente. Es la fuente que sostiene un rango reportable recortado.'
  };

  function aplicarFuente(f) {
    var L = LIM[f] || LIM.manual, a = A(), k = st.actual;
    var te = L.v[k];
    if (te != null) {
      a.te = String(te);
      a.aePct = String(L.pct && L.pct[k] != null ? L.pct[k] : te / 2);
      if (L.abs && L.abs[k] != null) a.aeAbs = String(L.abs[k]);
    }
    renderCampos();
    $('fuenteNote').textContent = (FUENTE_NOTA[f] || '') +
      (te == null && f !== 'manual' && f !== 'fab' ? ' Esta fuente no tiene un límite para ' + k + ': captúralo a mano.' : '');
    guardar();
  }

  // ---- Estado -------------------------------------------------------------
  var BHC = ['WBC', 'RBC', 'HGB', 'HCT', 'PLT'];
  var UNID = ['10E3/µL', '10E6/µL', 'g/dL', 'g/L', '%', 'L/L', 'fL', 'pg', '10E9/L', '10E12/L'];
  var UNID_SUGERIDA = { WBC: '10E3/µL', PLT: '10E3/µL', RBC: '10E6/µL', HGB: 'g/dL', HCT: '%', MCV: 'fL', MCH: 'pg', MCHC: 'g/dL' };
  var st = { inst: '', equipo: '', periodo: '', comp: 'equipo', equipoRef: '', peerPer: '', fuente: 'manual', actual: 'WBC', analitos: {} };
  var last = null;

  function nuevoAnalito() { return { unidad: '', aePct: '', aeAbs: '', te: '', filas: [] }; }
  function filaVacia(i) { return { esp: 'Nivel ' + i, a1: '', a2: '', ref: '', rel: '' }; }
  function A() {
    if (!st.analitos[st.actual]) {
      st.analitos[st.actual] = nuevoAnalito();
      for (var i = 1; i <= 5; i++) st.analitos[st.actual].filas.push(filaVacia(i));
    }
    return st.analitos[st.actual];
  }
  function guardar() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function cargar() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (v && v.analitos) st = v;
    } catch (e) {}
  }

  // ---- Utilidades ---------------------------------------------------------
  var num = function (v) { var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
  function dec(v) {
    var a = Math.abs(v);
    if (!isFinite(a)) return 2;
    if (a >= 1000) return 1;
    if (a >= 100) return 1;
    if (a >= 10) return 2;
    if (a >= 1) return 2;
    return 3;
  }
  var fmt = function (v, d) { return v == null || !isFinite(v) ? '—' : v.toFixed(d == null ? dec(v) : d); };
  // decimales tal como se capturaron, para que la hoja no invente ni recorte cifras
  var DEC = 2;
  function decCapturados(filas) {
    var m = 0;
    filas.forEach(function (f) {
      ['a1', 'a2', 'ref'].forEach(function (k) {
        var t = String(f[k] == null ? '' : f[k]).replace(',', '.'), i = t.indexOf('.');
        if (i >= 0) m = Math.max(m, t.length - i - 1);
      });
    });
    return Math.min(m, 4);
  }
  var fm = function (v) { return fmt(v, DEC); };

  function fitLS(xs, ys) {
    var n = xs.length, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (var i = 0; i < n; i++) { sx += xs[i]; sy += ys[i]; sxx += xs[i] * xs[i]; sxy += xs[i] * ys[i]; }
    var den = n * sxx - sx * sx;
    if (!den) return null;
    var m = (n * sxy - sx * sy) / den;
    return { m: m, b: (sy - m * sx) / n };
  }

  // ---- Cálculo ------------------------------------------------------------
  function calcular() {
    var a = A(), msg = $('calcMsg');
    msg.textContent = '';
    var aePct = num(a.aePct), aeAbs = num(a.aeAbs), te = num(a.te);
    if (aePct == null && aeAbs == null) { msg.textContent = 'Falta el error permitido: el porcentaje, el absoluto o los dos.'; return null; }
    if (te == null || te <= 0) { msg.textContent = 'Falta el error total objetivo (TE).'; return null; }

    var filas = [], i;
    for (i = 0; i < a.filas.length; i++) {
      var f = a.filas[i], a1 = num(f.a1), a2 = num(f.a2), ref = num(f.ref);
      if (a1 == null && a2 == null && ref == null) continue;
      if (a1 == null) { msg.textContent = 'Falta el ensayo 1 del ' + (f.esp || 'nivel ' + (i + 1)) + '.'; return null; }
      if (ref == null) { msg.textContent = 'Falta el valor del comparador en el ' + (f.esp || 'nivel ' + (i + 1)) + '.'; return null; }
      filas.push({ esp: f.esp || 'Nivel ' + (i + 1), a1: a1, a2: a2, media: a2 == null ? a1 : (a1 + a2) / 2, ref: ref, rel: num(f.rel) });
    }
    if (filas.length < 4) { msg.textContent = 'Se necesitan al menos cuatro niveles con lecturas y comparador.'; return null; }
    DEC = decCapturados(a.filas);

    // Concentración relativa: la capturada, o derivada normalizando el comparador.
    var relDerivada = filas.some(function (f) { return f.rel == null; });
    if (relDerivada) {
      var refs = filas.map(function (f) { return f.ref; });
      var lo = Math.min.apply(null, refs), hi = Math.max.apply(null, refs);
      if (hi === lo) { msg.textContent = 'Los valores del comparador son todos iguales: no se puede derivar la concentración relativa.'; return null; }
      filas.forEach(function (f) { f.rel = (f.ref - lo) / (hi - lo); });
    }

    // Diferencia contra el comparador y límite permitido (el mayor de los dos).
    filas.forEach(function (f) {
      f.dif = f.media - f.ref;
      f.pct = f.ref === 0 ? null : 100 * f.dif / f.ref;
      var lp = aePct == null ? 0 : Math.abs(f.ref) * aePct / 100;
      var la = aeAbs == null ? 0 : aeAbs;
      f.lim = Math.max(lp, la);
      f.limPorAbs = la >= lp;
      f.limPct = f.ref === 0 ? null : 100 * f.lim / Math.abs(f.ref);
      f.dentro = Math.abs(f.dif) <= f.lim;
    });

    // El rango es el bloque contiguo más largo de niveles que quedan dentro.
    var best = { n: 0, i0: 0, i1: -1 }, run = -1;
    for (i = 0; i < filas.length; i++) {
      if (filas[i].dentro) {
        if (run < 0) run = i;
        if (i - run + 1 > best.n) best = { n: i - run + 1, i0: run, i1: i };
      } else run = -1;
    }
    if (best.n < 2) { msg.textContent = 'Ningún par de niveles consecutivos queda dentro del error permitido. Revisa primero la transcripción y los valores del comparador.'; return null; }

    var inc = filas.slice(best.i0, best.i1 + 1);
    var fit = fitLS(inc.map(function (f) { return f.rel; }), inc.map(function (f) { return f.media; }));
    if (!fit) { msg.textContent = 'No se pudo ajustar la recta: revisa la concentración relativa.'; return null; }

    filas.forEach(function (f, k) {
      f.incluido = k >= best.i0 && k <= best.i1;
      f.target = fit.m * f.rel + fit.b;
      f.desv = f.media - f.target;
      f.te = Math.abs(f.target) * te / 100;
    });

    var mediaInc = inc.reduce(function (s, f) { return s + f.media; }, 0) / inc.length;
    var completo = best.n === filas.length;

    return {
      analito: st.actual, unidad: a.unidad, comp: st.comp, te: te, aePct: aePct, aeAbs: aeAbs,
      filas: filas, inc: inc, fit: fit, mediaInc: mediaInc, completo: completo, fuente: st.fuente || 'manual',
      relDerivada: relDerivada,
      lo: inc[0].media, hi: inc[inc.length - 1].media,
      when: new Date()
    };
  }

  // ---- Gráficas (etiquetas en inglés) -------------------------------------
  var EJE_REF = { pares: 'Media del grupo de pares', equipo: 'Media del equipo de referencia', asignado: 'Valor asignado del material' };
  var TIT = ['Verificación de calibración: diferencias porcentuales con los límites de error permitido',
             'Linealidad 1: resultados contra la recta de mejor ajuste',
             'Linealidad 2: desviaciones con los límites de imprecisión aceptable'];
  var NS = 'http://www.w3.org/2000/svg';
  function svg(w, h) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    s.setAttribute('width', '100%');
    s.setAttribute('role', 'img');
    return s;
  }
  function el(tag, at) {
    var e = document.createElementNS(NS, tag);
    for (var k in at) e.setAttribute(k, at[k]);
    return e;
  }
  function txt(x, y, s, cls, anchor) {
    var t = el('text', { x: x, y: y, class: cls || 'lv-ax' });
    if (anchor) t.setAttribute('text-anchor', anchor);
    t.textContent = s;
    return t;
  }
  function ticks(lo, hi, n) {
    var span = hi - lo;
    if (!(span > 0)) return [lo];
    var raw = span / (n || 5), mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), norm = raw / mag;
    var step = (norm >= 5 ? 5 : norm >= 2 ? 2 : 1) * mag;
    var out = [], v = Math.ceil(lo / step) * step;
    for (; v <= hi + step / 1000; v += step) out.push(Math.abs(v) < step / 1000 ? 0 : v);
    return out;
  }

  function marco(g, W, H, P, xl, xh, yl, yh, xlab, ylab) {
    var sx = function (x) { return P.l + (x - xl) / (xh - xl) * (W - P.l - P.r); };
    var sy = function (y) { return H - P.b - (y - yl) / (yh - yl) * (H - P.t - P.b); };
    ticks(yl, yh, 5).forEach(function (v) {
      g.appendChild(el('line', { x1: P.l, x2: W - P.r, y1: sy(v), y2: sy(v), class: 'lv-grid' }));
      g.appendChild(txt(P.l - 6, sy(v) + 3.5, fmt(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 1 ? (Math.abs(yh - yl) > 20 ? 0 : 1) : 2), 'lv-ax', 'end'));
    });
    ticks(xl, xh, 5).forEach(function (v) {
      g.appendChild(el('line', { x1: sx(v), x2: sx(v), y1: H - P.b, y2: H - P.b + 4, class: 'lv-tick' }));
      g.appendChild(txt(sx(v), H - P.b + 15, fmt(v, Math.abs(xh - xl) >= 10 ? 0 : 1), 'lv-ax', 'middle'));
    });
    g.appendChild(el('line', { x1: P.l, x2: W - P.r, y1: H - P.b, y2: H - P.b, class: 'lv-axis' }));
    g.appendChild(el('line', { x1: P.l, x2: P.l, y1: P.t, y2: H - P.b, class: 'lv-axis' }));
    g.appendChild(txt((P.l + W - P.r) / 2, H - 4, xlab, 'lv-lab', 'middle'));
    var yt = txt(0, 0, ylab, 'lv-lab', 'middle');
    yt.setAttribute('transform', 'translate(11,' + (P.t + H - P.b) / 2 + ') rotate(-90)');
    g.appendChild(yt);
    return { sx: sx, sy: sy };
  }

  function punto(g, x, y, incluido) {
    g.appendChild(el('circle', { cx: x, cy: y, r: 4, class: incluido ? 'lv-pt' : 'lv-pt lv-pt--out' }));
  }

  // 1. Percent differences against allowable error limits
  function graf1(x) {
    var W = 460, H = 300, P = { l: 52, r: 16, t: 14, b: 40 };
    var s = svg(W, H); s.setAttribute('aria-label', 'Diferencias porcentuales con los límites de error permitido');
    var xs = x.filas.map(function (f) { return f.ref; });
    var lim = x.filas.map(function (f) { return f.limPct == null ? 0 : f.limPct; });
    var pcts = x.filas.map(function (f) { return f.pct == null ? 0 : f.pct; });
    var top = Math.max.apply(null, lim.concat(pcts.map(Math.abs))) * 1.25 + 1;
    var xl = 0, xh = Math.max.apply(null, xs) * 1.05;
    var ax = marco(s, W, H, P, xl, xh, -top, top, EJE_REF[x.comp] || 'Media del comparador', 'Diferencia porcentual');
    // límite permitido: curva continua, porque el absoluto domina en los niveles bajos
    var limEn = function (v) {
      if (v <= 0) return top;
      var lp = x.aePct == null ? 0 : v * x.aePct / 100, la = x.aeAbs == null ? 0 : x.aeAbs;
      return Math.min(top, 100 * Math.max(lp, la) / v);
    };
    [1, -1].forEach(function (sgn) {
      var d = '', N = 180;
      for (var k = 0; k <= N; k++) {
        var v = xl + (xh - xl) * k / N;
        d += (k ? 'L' : 'M') + ax.sx(v).toFixed(2) + ' ' + ax.sy(sgn * limEn(v)).toFixed(2) + ' ';
      }
      s.appendChild(el('path', { d: d, class: 'lv-lim' }));
    });
    s.appendChild(el('line', { x1: ax.sx(xl), x2: ax.sx(xh), y1: ax.sy(0), y2: ax.sy(0), class: 'lv-zero' }));
    x.filas.forEach(function (f) { punto(s, ax.sx(f.ref), ax.sy(f.pct == null ? 0 : f.pct), f.dentro); });
    return s;
  }

  // 2. Reported results with best-fit line
  function graf2(x) {
    var W = 460, H = 300, P = { l: 58, r: 16, t: 14, b: 40 };
    var s = svg(W, H); s.setAttribute('aria-label', 'Resultados contra la recta de mejor ajuste');
    var ys = x.filas.map(function (f) { return f.media; }).concat(x.filas.map(function (f) { return f.target; }));
    var ylo = Math.min.apply(null, ys), yhi = Math.max.apply(null, ys);
    var pad = (yhi - ylo) * 0.08 || 1;
    var ax = marco(s, W, H, P, 0, 1, ylo - pad, yhi + pad, 'Concentración relativa', 'Resultado del ensayo' + (x.unidad ? ' (' + x.unidad + ')' : ''));
    var i0 = x.inc[0], i1 = x.inc[x.inc.length - 1];
    if (!x.completo) {
      s.appendChild(el('line', {
        x1: ax.sx(0), y1: ax.sy(x.fit.b), x2: ax.sx(1), y2: ax.sy(x.fit.m + x.fit.b), class: 'lv-ext'
      }));
    }
    s.appendChild(el('line', {
      x1: ax.sx(i0.rel), y1: ax.sy(i0.target), x2: ax.sx(i1.rel), y2: ax.sy(i1.target), class: 'lv-fit'
    }));
    x.filas.forEach(function (f) { punto(s, ax.sx(f.rel), ax.sy(f.media), f.incluido); });
    return s;
  }

  // 3. Differences from best-fit line with ±TE and ±TE/4
  function graf3(x) {
    var W = 460, H = 300, P = { l: 62, r: 16, t: 14, b: 40 };
    var s = svg(W, H); s.setAttribute('aria-label', 'Desviaciones de la recta con los límites de imprecisión aceptable');
    var dv = x.filas.map(function (f) { return f.desv; });
    var tes = x.filas.map(function (f) { return f.te; });
    var top = Math.max(Math.max.apply(null, dv.map(Math.abs)), Math.max.apply(null, tes)) * 1.2 || 1;
    var ax = marco(s, W, H, P, 0, 1, -top, top, 'Concentración relativa', 'Desviación de la recta' + (x.unidad ? ' (' + x.unidad + ')' : ''));
    [[1, 'lv-te'], [0.25, 'lv-te4'], [-0.25, 'lv-te4'], [-1, 'lv-te']].forEach(function (p) {
      var d = x.filas.map(function (f, i) { return (i ? 'L' : 'M') + ax.sx(f.rel) + ' ' + ax.sy(p[0] * f.te); }).join(' ');
      s.appendChild(el('path', { d: d, class: p[1] }));
      var fL = x.filas[x.filas.length - 1], yy = ax.sy(p[0] * fL.te);
      yy = Math.min(Math.max(yy + (p[0] > 0 ? 10 : -4), P.t + 8), H - P.b - 4);
      s.appendChild(txt(W - P.r - 2, yy, (p[0] > 0 ? '' : '−') + (Math.abs(p[0]) === 1 ? 'TE' : 'TE/4'), 'lv-te-lab', 'end'));
    });
    s.appendChild(el('line', { x1: ax.sx(0), x2: ax.sx(1), y1: ax.sy(0), y2: ax.sy(0), class: 'lv-zero' }));
    x.filas.forEach(function (f) { punto(s, ax.sx(f.rel), ax.sy(f.desv), f.incluido); });
    return s;
  }


  // ---- Interpretación en palabras ----------------------------------------
  function interpretacion(x) {
    var c = COMP[x.comp], u = x.unidad ? ' ' + x.unidad : '';
    var fuera = x.filas.filter(function (f) { return !f.incluido; });
    var out = [];

    // 1. Verificación de calibración
    var dentro = x.filas.filter(function (f) { return f.dentro; });
    var peor = null;
    dentro.forEach(function (f) { if (!peor || Math.abs(f.pct || 0) > Math.abs(peor.pct || 0)) peor = f; });
    var t1 = 'Cada punto es un nivel: qué tanto se aparta la media de tus ensayos del comparador, en por ciento. Las dos curvas rojas son el error permitido; dentro de ellas la diferencia es aceptable. ';
    t1 += 'De ' + x.filas.length + ' niveles, ' + dentro.length + ' quedaron dentro';
    if (peer(peor)) t1 += ', y el que más se apartó fue ' + peor.esp + ', con ' + fmt(peor.pct, 1) + ' %';
    t1 += '. ';
    if (fuera.length) {
      t1 += fuera.length === 1 ? 'Quedó fuera ' : 'Quedaron fuera ';
      t1 += fuera.map(function (f) { return f.esp + ' (' + fmt(f.pct, 1) + ' %)'; }).join(' y ') + '. ';
      var signo = fuera.every(function (f) { return f.dif < 0; }) ? 'por debajo'
                : fuera.every(function (f) { return f.dif > 0; }) ? 'por encima' : null;
      if (signo && fuera.every(function (f) { return f.rel >= 0.5; })) {
        t1 += 'Al ser los niveles altos y estar todos ' + signo + ' del comparador, el patrón apunta a que el equipo pierde exactitud en la parte alta de la escala, no a un error aislado. ';
      }
      t1 += 'Antes de concluir, revisa transcripción, mezclado y dilución de esos niveles.';
    } else {
      t1 += 'Ningún nivel excedió el límite, así que el intervalo medido queda ' + c.veredicto.toLowerCase() + ' completo.';
    }
    out.push(['Verificación de calibración', t1]);

    // 2. Resultados contra la recta
    var t2 = 'Los puntos negros son los niveles que entraron al ajuste y la línea continua es la recta que mejor los describe. ';
    if (fuera.length) {
      t2 += 'La línea punteada la prolonga hasta los niveles excluidos: ahí se ve la distancia entre lo que el equipo midió y lo que habría medido si la respuesta siguiera siendo proporcional. ';
      t2 += 'Los círculos huecos quedan ' + (fuera[0].desv < 0 ? 'por debajo' : 'por encima') + ' de esa prolongación.';
    } else {
      t2 += 'Todos los niveles caen sobre la recta, de modo que la respuesta del equipo es proporcional a la concentración en todo el intervalo medido.';
    }
    out.push(['Resultados contra la recta', t2]);

    // 3. Desviaciones
    var may = null;
    x.inc.forEach(function (f) { if (!may || Math.abs(f.desv) > Math.abs(may.desv)) may = f; });
    var pctMay = may && may.target ? Math.abs(100 * may.desv / may.target) : null;
    var zona = pctMay == null ? '' : pctMay <= x.te / 4 ? 'dentro de ±TE/4, que es la franja estrecha'
      : pctMay <= x.te ? 'entre ±TE/4 y ±TE' : 'por fuera de ±TE';
    var t3 = 'Esta gráfica amplía lo anterior: en vez de los valores, muestra cuánto se separa cada nivel de la recta. Las líneas rojas marcan el error total objetivo (' + x.te + ' %) y las naranjas punteadas su cuarta parte. ';
    if (may) {
      t3 += 'Entre los niveles incluidos, la mayor separación fue de ' + fm(may.desv) + u + ' en ' + may.esp;
      if (pctMay != null) t3 += ', equivalente a ' + fmt(pctMay, 1) + ' % del valor de la recta, ' + zona;
      t3 += '. ';
      t3 += pctMay != null && pctMay <= x.te / 4
        ? 'Una dispersión así de pequeña habla de buena repetibilidad en el intervalo verificado.'
        : 'Conviene vigilar ese nivel en la siguiente corrida.';
    }
    out.push(['Desviaciones respecto a la recta', t3]);

    // Conclusión
    var t4 = c.veredicto + ' de ' + fm(x.lo) + ' a ' + fm(x.hi) + u + '. ';
    t4 += x.completo
      ? 'El rango reportable puede sostenerse en todo el intervalo evaluado, dentro de la fuente de criterio elegida.'
      : 'Fuera de ese intervalo el equipo no quedó ' + c.veredicto.toLowerCase() + ', así que el rango reportable debe limitarse a ' + fm(x.hi) + u + ' y, por encima, procesar la muestra diluida.';
    if (x.comp !== 'pares') t4 += ' Este recálculo documenta comparabilidad interna; no sustituye la evaluación del organismo externo.';
    out.push(['Conclusión', t4]);

    return out;
  }
  function peer(f) { return f && f.pct != null; }

  // ---- Pintado ------------------------------------------------------------
  function pintar(x) {
    last = x;
    var c = COMP[x.comp], u = x.unidad ? ' ' + x.unidad : '';
    $('resEmpty').hidden = true; $('resOut').hidden = false;
    var rv = fm(x.lo) + ' – ' + fm(x.hi);
    $('rVer').textContent = rv;
    $('rVer').className = 'r-num' + (rv.length > 15 ? ' r-num--xs' : rv.length > 11 ? ' r-num--s' : rv.length > 8 ? ' r-num--m' : '');
    $('rVerU').textContent = x.unidad || '';
    $('rBadge').className = 'badge ' + (x.completo ? 'ok' : 'warn');
    $('rBadge').textContent = x.completo
      ? c.veredicto + ' en todo el intervalo medido'
      : c.veredicto + ' solo de ' + fm(x.lo) + ' a ' + fm(x.hi) + u;
    $('rLin').textContent = 'Lineal de ' + fm(x.lo) + ' a ' + fm(x.hi) + u +
      ' · recta: y = ' + fmt(x.fit.m, 3) + '·x + ' + fmt(x.fit.b, 3) + ' · media de incluidos ' + fm(x.mediaInc) + u + '.';

    var fuera = x.filas.filter(function (f) { return !f.incluido; });
    var rows = [
      ['Niveles evaluados', String(x.filas.length)],
      ['Niveles incluidos', x.inc.length + ' (' + x.inc[0].esp + ' a ' + x.inc[x.inc.length - 1].esp + ')'],
      ['Comparador', c.titulo],
      ['Error permitido', (x.aePct != null ? x.aePct + ' %' : '') + (x.aePct != null && x.aeAbs != null ? ' o ' : '') + (x.aeAbs != null ? fm(x.aeAbs) + u : '') + (x.aePct != null && x.aeAbs != null ? ', el mayor' : '')],
      ['Error total objetivo', x.te + ' %'],
      ['Fuente del criterio', LIM[x.fuente] && LIM[x.fuente].ref ? LIM[x.fuente].ref : 'capturado a mano']
    ];
    if (fuera.length) rows.push(['Fuera del rango', fuera.map(function (f) { return f.esp + ' (' + fmt(f.pct, 1) + ' %)'; }).join(', ')]);
    if (x.relDerivada) rows.push(['Concentración relativa', 'derivada del comparador, no capturada del reporte']);
    $('rRows').innerHTML = rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');

    $('graficas').hidden = false;
    [['g1', graf1], ['g2', graf2], ['g3', graf3]].forEach(function (p) {
      var box = $(p[0]); box.innerHTML = ''; box.appendChild(p[1](x));
    });

    $('detalle').hidden = false;
    $('tblDetalle').innerHTML = tablaDetalle(x);
    $('interp').hidden = false;
    $('interpBody').innerHTML = interpretacion(x).map(function (r) {
      return '<div class="lv-i"><h3>' + esc(r[0]) + '</h3><p>' + esc(r[1]) + '</p></div>';
    }).join('');
  }

  function tablaDetalle(x) {
    var c = COMP[x.comp], u = x.unidad || '';
    var h = '<thead><tr><th scope="col">Espécimen</th><th scope="col">Ensayo 1</th><th scope="col">Ensayo 2</th><th scope="col">Media</th><th scope="col">' + esc(c.col) +
      '</th><th scope="col">Diferencia</th><th scope="col">Permitido</th><th scope="col">Target</th><th scope="col">Desviación</th><th scope="col">Estado</th></tr></thead><tbody>';
    x.filas.forEach(function (f) {
      h += '<tr class="' + (f.incluido ? '' : 'lv-r--out') + '">' +
        '<th scope="row">' + esc(f.esp) + '</th>' +
        '<td>' + fm(f.a1) + '</td><td>' + fm(f.a2) + '</td><td>' + fm(f.media) + '</td>' +
        '<td>' + fm(f.ref) + '</td>' +
        '<td>' + (f.limPorAbs ? fm(f.dif) + ' ' + esc(u) : fmt(f.pct, 1) + ' %') + '</td>' +
        '<td>' + (f.limPorAbs ? '± ' + fm(f.lim) + ' ' + esc(u) : '± ' + fmt(f.limPct, 1) + ' %') + '</td>' +
        '<td>' + fm(f.target) + '</td><td>' + fm(f.desv) + '</td>' +
        '<td>' + (f.incluido ? 'Incluido' : 'Excluido') + '</td></tr>';
    });
    return h + '</tbody>';
  }

  // ---- Formulario ---------------------------------------------------------
  function renderTabs() {
    var ns = Object.keys(st.analitos);
    BHC.forEach(function (b) { if (ns.indexOf(b) < 0) ns.push(b); });
    $('analitoTabs').innerHTML = ns.map(function (a) {
      return '<button type="button" class="an-tab' + (a === st.actual ? ' on' : '') + '" data-an="' + esc(a) + '">' + esc(a) + '</button>';
    }).join('');
  }
  function renderFilas() {
    var a = A();
    $('bodyNiveles').innerHTML = a.filas.map(function (f, i) {
      return '<tr>' +
        '<td><input data-k="esp" data-i="' + i + '" type="text" maxlength="24" value="' + esc(f.esp) + '"></td>' +
        '<td><input data-k="a1" data-i="' + i + '" type="text" inputmode="decimal" value="' + esc(f.a1) + '"></td>' +
        '<td><input data-k="a2" data-i="' + i + '" type="text" inputmode="decimal" value="' + esc(f.a2) + '"></td>' +
        '<td><input data-k="ref" data-i="' + i + '" type="text" inputmode="decimal" value="' + esc(f.ref) + '"></td>' +
        '<td><input data-k="rel" data-i="' + i + '" type="text" inputmode="decimal" placeholder="opcional" value="' + esc(f.rel) + '"></td>' +
        '<td>' + (a.filas.length > 4 ? '<button type="button" class="lv-x" data-del="' + i + '" aria-label="Quitar ' + esc(f.esp) + '">×</button>' : '') + '</td></tr>';
    }).join('');
  }
  function renderComp() {
    var c = COMP[st.comp];
    $('thRef').textContent = c.col;
    $('compNote').textContent = c.nota;
    $('wrapEquipoRef').hidden = st.comp !== 'equipo';
    $('wrapPeerPer').hidden = st.comp !== 'pares';
    $('peerWarn').textContent = st.comp === 'pares' && st.peerPer && st.periodo && st.peerPer.trim() !== st.periodo.trim()
      ? 'El periodo del reporte de pares no coincide con el envío evaluado. No es válido arrastrar los valores de otro periodo.' : '';
    [].forEach.call($('segComp').querySelectorAll('input'), function (b) { b.checked = b.value === st.comp; });
  }
  function renderCampos() {
    var a = A();
    $('inInst').value = st.inst; $('inEquipo').value = st.equipo; $('inPeriodo').value = st.periodo;
    $('inEquipoRef').value = st.equipoRef; $('inPeerPer').value = st.peerPer;
    if (a.unidad && UNID.indexOf(a.unidad) < 0) {
      $('inUnidad').value = '__otra'; $('inUnidadOtra').hidden = false; $('inUnidadOtra').value = a.unidad;
    } else {
      $('inUnidad').value = a.unidad || ''; $('inUnidadOtra').hidden = true; $('inUnidadOtra').value = '';
    }
    $('inAePct').value = a.aePct; $('inAeAbs').value = a.aeAbs; $('inTe').value = a.te;
    $('inFuente').value = st.fuente || 'manual';
  }
  function pintarTodo() {
    renderTabs(); renderComp(); renderCampos(); renderFilas();
    $('fuenteNote').textContent = FUENTE_NOTA[st.fuente] || '';
  }

  ['inInst:inst', 'inEquipo:equipo', 'inPeriodo:periodo', 'inEquipoRef:equipoRef', 'inPeerPer:peerPer'].forEach(function (p) {
    var q = p.split(':');
    $(q[0]).addEventListener('input', function () { st[q[1]] = this.value; renderComp(); guardar(); });
  });
  $('inUnidad').addEventListener('change', function () {
    if (this.value === '__otra') { $('inUnidadOtra').hidden = false; $('inUnidadOtra').focus(); A().unidad = $('inUnidadOtra').value.trim(); }
    else { $('inUnidadOtra').hidden = true; A().unidad = this.value; }
    guardar();
  });
  $('inUnidadOtra').addEventListener('input', function () { A().unidad = this.value.trim(); guardar(); });
  ['inAePct:aePct', 'inAeAbs:aeAbs', 'inTe:te'].forEach(function (p) {
    var q = p.split(':');
    $(q[0]).addEventListener('input', function () { A()[q[1]] = this.value; guardar(); });
  });
  $('bodyNiveles').addEventListener('input', function (e) {
    var t = e.target; if (!t.dataset.k) return;
    A().filas[+t.dataset.i][t.dataset.k] = t.value; guardar();
  });
  $('bodyNiveles').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-del]'); if (!b) return;
    A().filas.splice(+b.dataset.del, 1); renderFilas(); guardar();
  });
  $('addFila').addEventListener('click', function () {
    var a = A();
    if (a.filas.length >= 8) { $('calcMsg').textContent = 'Máximo ocho niveles.'; return; }
    a.filas.push(filaVacia(a.filas.length + 1)); renderFilas(); guardar();
  });
  $('analitoTabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-an]'); if (!b) return;
    st.actual = b.dataset.an;
    var aa = A();
    if (!aa.unidad && UNID_SUGERIDA[st.actual]) aa.unidad = UNID_SUGERIDA[st.actual];
    if (st.fuente && st.fuente !== 'manual') aplicarFuente(st.fuente);
    pintarTodo(); guardar();
    $('resOut').hidden = true; $('resEmpty').hidden = false; $('graficas').hidden = true; $('detalle').hidden = true;
  });
  $('addAnalito').addEventListener('click', function () {
    var v = $('newAnalito').value.trim();
    if (!v) return;
    st.actual = v; A(); $('newAnalito').value = ''; pintarTodo(); guardar();
  });
  $('inFuente').addEventListener('change', function () { st.fuente = this.value; aplicarFuente(this.value); });
  $('segComp').addEventListener('change', function (e) {
    if (!e.target.value) return;
    st.comp = e.target.value; renderComp(); guardar();
  });
  $('btnLimpiar').addEventListener('click', function () {
    delete st.analitos[st.actual]; A(); pintarTodo(); guardar();
    $('resOut').hidden = true; $('resEmpty').hidden = false; $('graficas').hidden = true; $('detalle').hidden = true;
    $('calcMsg').textContent = '';
  });
  $('calcApp').addEventListener('submit', function (e) {
    e.preventDefault();
    var x = calcular();
    if (x) { pintar(x); $('resultado').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    else { $('resOut').hidden = true; $('resEmpty').hidden = false; $('graficas').hidden = true; $('detalle').hidden = true; }
  });

  // Ejemplo: un envío de verificación de calibración y linealidad de biometría hemática.
  $('btnEjemplo').addEventListener('click', function () {
    st.comp = 'pares'; st.fuente = 'cap'; st.periodo = st.periodo || 'Envío A 2026'; st.peerPer = st.periodo;
    var EJ = {
      RBC: { unidad: '10E6/µL', aePct: '3', aeAbs: '0.2', te: '6',
        d: [['0.31', '0.31', '0.303', '0'], ['1.84', '1.83', '1.811', '0.208'], ['3.23', '3.24', '3.255', '0.403'],
            ['4.88', '4.85', '4.845', '0.611'], ['6.18', '6.22', '6.211', '0.792'], ['7.78', '7.76', '7.720', '1.000']] },
      HGB: { unidad: 'g/dL', aePct: '3.5', aeAbs: '0.67', te: '7',
        d: [['0.9', '0.9', '0.85', '0'], ['5.5', '5.5', '5.35', '0.208'], ['9.6', '9.6', '9.64', '0.403'],
            ['14.4', '14.4', '14.27', '0.611'], ['18.3', '18.3', '18.24', '0.792'], ['22.7', '22.7', '22.68', '1.000']] },
      WBC: { unidad: '10E3/µL', aePct: '7.5', aeAbs: '0.12', te: '15',
        d: [['0.6', '0.6', '0.60', '0'], ['10.8', '10.9', '10.67', '0.024'], ['53.9', '53.6', '52.56', '0.127'],
            ['99.1', '98.6', '97.76', '0.242'], ['200.4', '199.9', '198.31', '0.514'], ['310.8', '303.2', '299.20', '0.800'],
            ['374.8', '374.3', '369.66', '1.000']] },
      PLT: { unidad: '10E3/µL', aePct: '12.5', aeAbs: '4.5', te: '25',
        d: [['8', '9', '8.3', '0'], ['55', '56', '54.0', '0.011'], ['422', '422', '423.2', '0.098'],
            ['856', '845', '855.9', '0.198'], ['1219', '1204', '1206.5', '0.278'], ['2033', '2004', '2447.4', '0.555'],
            ['3353', '3363', '4498.0', '1.000']] }
    };
    Object.keys(EJ).forEach(function (k) {
      var e = EJ[k];
      st.analitos[k] = { unidad: e.unidad, aePct: e.aePct, aeAbs: e.aeAbs, te: e.te,
        filas: e.d.map(function (r, i) { return { esp: 'Nivel ' + (i + 1), a1: r[0], a2: r[1], ref: r[2], rel: r[3] }; }) };
    });
    st.actual = 'PLT';
    pintarTodo(); guardar();
    var x = calcular(); if (x) pintar(x);
  });

  // ---- Hoja imprimible ----------------------------------------------------
  $('printBtn').addEventListener('click', function () {
    if (!last) return;
    var x = last, c = COMP[x.comp], u = x.unidad ? ' ' + x.unidad : '';
    $('rpSub').textContent = c.titulo;
    $('rpMeta').textContent = (st.inst || 'Institución no capturada') + ' · ' +
      x.when.toLocaleDateString('es-MX', { day: '2-digit', month: 'long', year: 'numeric' });
    var ids = [['Equipo evaluado', st.equipo || '—'], ['Envío o periodo', st.periodo || '—'], ['Analito', x.analito + (x.unidad ? ' (' + x.unidad + ')' : '')]];
    if (x.comp === 'equipo') ids.push(['Equipo de referencia', st.equipoRef || '—']);
    if (x.comp === 'pares') ids.push(['Reporte de pares', st.peerPer || '—']);
    $('rpIds').innerHTML = ids.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');
    $('rpLbl').textContent = c.veredicto + ' de';
    var rango = fm(x.lo) + ' – ' + fm(x.hi);
    $('rpNum').textContent = rango;
    $('rpNum').className = 'rp-num' + (rango.length > 14 ? ' rp-num--xs' : rango.length > 10 ? ' rp-num--s' : '');
    $('rpUnit').textContent = x.unidad || '';
    $('rpGoal').textContent = x.completo
      ? 'Todos los niveles medidos quedaron dentro del error permitido.'
      : 'El intervalo no abarca todos los niveles medidos. Revisa los excluidos: pueden revelar un problema analítico y, si se confirma, el rango reportable debe limitarse.';
    $('rpRes').innerHTML = [
      ['Rango lineal', fm(x.lo) + ' – ' + fm(x.hi) + u],
      ['Recta de mejor ajuste', 'y = ' + fmt(x.fit.m, 3) + '·x + ' + fmt(x.fit.b, 3)],
      ['Media de incluidos', fm(x.mediaInc) + u],
      ['Error permitido', (x.aePct != null ? x.aePct + ' %' : '') + (x.aePct != null && x.aeAbs != null ? ' o ' : '') + (x.aeAbs != null ? fm(x.aeAbs) + u : '') + (x.aePct != null && x.aeAbs != null ? ', el mayor' : '')],
      ['Error total objetivo', x.te + ' %'],
      ['Fuente del criterio', LIM[x.fuente] && LIM[x.fuente].ref ? LIM[x.fuente].ref : 'capturado a mano']
    ].map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');
    $('rpTabla').innerHTML = '<table class="lv-t lv-t--res">' + tablaDetalle(x) + '</table>';
    var g = $('rpGraf'); g.innerHTML = '';
    [[graf1, TIT[0]], [graf2, TIT[1]], [graf3, TIT[2]]].forEach(function (p) {
      var fig = document.createElement('figure');
      var cap = document.createElement('figcaption'); cap.textContent = p[1];
      fig.appendChild(cap); fig.appendChild(p[0](x)); g.appendChild(fig);
    });
    var leg = document.createElement('p');
    leg.className = 'rp-leg';
    leg.innerHTML = '<span class="lv-k lv-k--in"></span> Incluido en la recta <span class="lv-k lv-k--out"></span> Excluido de la recta';
    g.appendChild(leg);
    $('rpInterp').innerHTML = interpretacion(x).map(function (r) {
      return '<div class="rp-i"><h3>' + esc(r[0]) + '</h3><p>' + esc(r[1]) + '</p></div>';
    }).join('');
    var notas = [];
    if (x.relDerivada) notas.push('La concentración relativa se derivó normalizando los valores del comparador; no se capturó la del reporte del envío.');
    if (x.comp !== 'pares') notas.push('Este recálculo no es una evaluación del organismo externo de evaluación de la calidad.');
    if (x.comp === 'pares' && st.peerPer && st.periodo && st.peerPer.trim() !== st.periodo.trim()) notas.push('Atención: el reporte de pares es de un periodo distinto al envío evaluado.');
    $('rpNota').textContent = notas.join(' ');
    document.body.classList.add('print-lv');
    window.print();
    setTimeout(function () { document.body.classList.remove('print-lv'); }, 400);
  });

  cargar();
  if (!A().unidad && UNID_SUGERIDA[st.actual]) A().unidad = UNID_SUGERIDA[st.actual];
  pintarTodo();
})();
