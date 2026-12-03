// YOCE v6 — matemática compartida (navegador). Copia de worker/src/yoce-math.js del portal; mantener idéntica.
// Dosis = CD34+/µL × volemia × volemias × CE / (peso receptor × 1000). CE = eficiencia de colecta,
// estimada con ridge sobre log(CE) usando solo datos previos a la aféresis.
const YOCE_DX = ["MM", "LNH", "LH", "EM", "DM"];
const YOCE_VMIN = 1.0, YOCE_VMAX = 7.0;

function yoceGroup(tipo) { return tipo === "AUTO" ? "auto" : "alo"; }

function yoceFeatures(x, V) {
  const f = {
    logV: Math.log(V), logcd34: Math.log(x.cd34), logwbc: x.wbc != null && x.wbc !== "" ? Math.log(Math.max(1, +x.wbc)) : null,
    hto: num(x.hto), plt: num(x.plt), mnc_pct: num(x.mnc_pct), peso_don: num(x.peso_don), volemia: num(x.volemia),
    acceso: x.acceso ? 1 : 0, plx_bin: +x.plx > 0 ? 1 : 0, rec: num(x.rec) == null ? 1 : +x.rec, haplo: x.tipo === "HAPLO" ? 1 : 0,
  };
  YOCE_DX.forEach((d) => { f["dx_" + d] = x.dx_grupo === d ? 1 : 0; });
  return f;
}
function num(v) { return v == null || v === "" || isNaN(+v) ? null : +v; }

function yoceLogCE(g, x, V) {
  const f = yoceFeatures(x, V);
  let s = g.intercept;
  g.feat.forEach((k, i) => { const v = f[k] == null ? g.median[i] : f[k]; s += g.coef[i] * (v - g.mean[i]) / g.sd[i]; });
  return s;
}
// q: "q10" | "q50" | "q90" (o un número de desplazamiento en log)
function yoceDose(g, x, V, q) {
  const off = typeof q === "number" ? q : q ? g[q] : 0;
  return (x.cd34 * x.volemia * V * Math.exp(yoceLogCE(g, x, V) + off)) / (x.peso_rec * 1000);
}
function yoceSolve(g, x, target, q) {
  if (yoceDose(g, x, YOCE_VMIN, q) >= target) return YOCE_VMIN;
  if (yoceDose(g, x, YOCE_VMAX, q) < target) return null;
  let lo = YOCE_VMIN, hi = YOCE_VMAX;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (yoceDose(g, x, m, q) >= target) hi = m; else lo = m; }
  return hi;
}
// Recomendación según metas del grupo
function yoceRecommend(model, x) {
  const g = model.grupos[yoceGroup(x.tipo)], M = g.metas;
  const out = { grupo: yoceGroup(x.tipo), metas: M, version: model.version };
  if (out.grupo === "alo") {
    out.V = yoceSolve(g, x, M.minimo, "q10");
    out.estado = out.V == null ? "inalcanzable" : "ok";
  } else {
    const vp = yoceSolve(g, x, M.preferible, "q10");
    if (vp != null) { out.V = vp; out.estado = "preferible"; }
    else { out.V = yoceSolve(g, x, M.minimo, "q10"); out.estado = out.V == null ? "mala_movilizacion" : "minimo"; }
  }
  if (out.V != null) {
    out.V = Math.ceil(out.V * 10) / 10;
    out.p10 = yoceDose(g, x, out.V, "q10"); out.p50 = yoceDose(g, x, out.V, "q50"); out.p90 = yoceDose(g, x, out.V, "q90");
    if (M.maximo_sugerido && out.p90 > M.maximo_sugerido) out.aviso_max = true;
  }
  return out;
}

// ---- Reentrenamiento (ridge con alfa fijo) ----
function yoceFitGroup(rows, feat, alpha) {
  const X = rows.map((r) => feat.map((k) => r.f[k]));
  const p = feat.length, n = X.length;
  const median = feat.map((_, j) => { const v = X.map((r) => r[j]).filter((z) => z != null).sort((a, b) => a - b); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : 0; });
  X.forEach((r) => r.forEach((v, j) => { if (v == null) r[j] = median[j]; }));
  const mean = feat.map((_, j) => X.reduce((s, r) => s + r[j], 0) / n);
  const sd = feat.map((_, j) => { const s = Math.sqrt(X.reduce((a, r) => a + (r[j] - mean[j]) ** 2, 0) / (n - 1)); return s > 0 ? s : 1; });
  const Z = X.map((r) => r.map((v, j) => (v - mean[j]) / sd[j]));
  const y = rows.map((r) => Math.log(r.ce));
  const solve = (idx) => {
    const ym = idx.reduce((s, i) => s + y[i], 0) / idx.length;
    const zm = feat.map((_, j) => idx.reduce((s, i) => s + Z[i][j], 0) / idx.length);
    const A = feat.map((_, a) => feat.map((_, b) => idx.reduce((s, i) => s + (Z[i][a] - zm[a]) * (Z[i][b] - zm[b]), 0) + (a === b ? alpha : 0)));
    const c = feat.map((_, a) => idx.reduce((s, i) => s + (Z[i][a] - zm[a]) * (y[i] - ym), 0));
    const b = gauss(A, c);
    return { b, b0: ym - b.reduce((s, v, j) => s + v * zm[j], 0) };
  };
  const all = [...Array(n).keys()], full = solve(all);
  // residuales por validación cruzada (5 particiones fijas) para el intervalo P10–P90
  const res = [];
  for (let k = 0; k < 5; k++) {
    const tr = all.filter((i) => i % 5 !== k), te = all.filter((i) => i % 5 === k), m = solve(tr);
    te.forEach((i) => res.push(y[i] - (m.b0 + m.b.reduce((s, v, j) => s + v * Z[i][j], 0))));
  }
  res.sort((a, b) => a - b);
  const q = (t) => { const h = (res.length - 1) * t, l = Math.floor(h); return res[l] + (res[Math.min(l + 1, res.length - 1)] - res[l]) * (h - l); };
  return { feat, median, mean, sd, coef: full.b, intercept: full.b0, alpha, q10: q(0.1), q50: q(0.5), q90: q(0.9), n_train: n };
}
function gauss(A, c) {
  const n = c.length, M = A.map((r, i) => [...r, c[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    for (let r = i + 1; r < n; r++) { const f = M[r][i] / M[i][i]; for (let k = i; k <= n; k++) M[r][k] -= f * M[i][k]; }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k]; x[i] = s / M[i][i]; }
  return x;
}
// Métricas de dosis (predicción con el intervalo del modelo vs dosis real)
function yoceMetrics(g, cases) {
  if (!cases.length) return { n: 0 };
  let ae = 0, in20 = 0, cov = 0, ape = 0;
  cases.forEach((c) => {
    const p = yoceDose(g, c.x, c.V, "q50"), lo = yoceDose(g, c.x, c.V, "q10"), hi = yoceDose(g, c.x, c.V, "q90");
    ae += Math.abs(p - c.dose); ape += Math.abs(p - c.dose) / c.dose; if (Math.abs(p - c.dose) / c.dose <= 0.2) in20++; if (c.dose >= lo && c.dose <= hi) cov++;
  });
  const n = cases.length;
  return { n, MAE: +(ae / n).toFixed(2), MAPE: +(ape / n * 100).toFixed(1), dentro20: +(in20 / n * 100).toFixed(1), cobertura: +(cov / n * 100).toFixed(1) };
}

const YOCEMath = { DX: YOCE_DX, VMIN: YOCE_VMIN, VMAX: YOCE_VMAX, group: yoceGroup, features: yoceFeatures, dose: yoceDose, solve: yoceSolve, recommend: yoceRecommend, fitGroup: yoceFitGroup, metrics: yoceMetrics };
window.YOCEMath = YOCEMath;
