(function(){
  var $ = function(id){ return document.getElementById(id); };
  var esc = function(t){ return String(t==null?"":t).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]; }); };
  var fmt = function(n,d){ return (+n).toLocaleString("es-MX",{minimumFractionDigits:d||0,maximumFractionDigits:d===undefined?2:d}); };

  // --- Matemática del método, sin cambios ---
function parseLines(txt){return txt.trim().split("\n").map(l=>l.trim()).filter(l=>l);}
function quantile(s,p){const pos=p*(s.length-1),lo=Math.floor(pos),hi=Math.ceil(pos);if(lo===hi)return s[lo];return s[lo]+(pos-lo)*(s[hi]-s[lo]);}
function percentileEP28(s,p){const n=s.length,pos=p*(n+1),lo=Math.floor(pos),hi=Math.ceil(pos),d=pos-lo;if(lo<1)return s[0];if(hi>n)return s[n-1];return s[lo-1]+d*(s[hi-1]-s[lo-1]);}
function tukey(vals){const s=[...vals].sort((a,b)=>a-b);const q1=quantile(s,.25),q3=quantile(s,.75),iqr=q3-q1,lo=q1-1.5*iqr,hi=q3+1.5*iqr;return{clean:s.filter(v=>v>=lo&&v<=hi),outliers:s.filter(v=>v<lo||v>hi)};}
function normCDF(z){const t=1/(1+.2316419*z),p=t*(.319381530+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));return 1-0.3989422804014327*Math.exp(-.5*z*z)*p;}
function lgamma(z){const c=[76.18009172947146,-86.50532032941677,24.01409824083091,-1.231739572450155,.1208650973866179e-2,-.5395239384953e-5];let y=z,x=z,tmp=x+5.5;tmp-=(x+.5)*Math.log(tmp);let ser=1.000000000190015;for(let j=0;j<6;j++)ser+=c[j]/++y;return-tmp+Math.log(2.5066282746310005*ser/x);}
function regularizedGamma(a,x){let sum=1/a,term=1/a;for(let i=1;i<100;i++){term*=x/(a+i);sum+=term;if(term<1e-10)break;}return 1-Math.exp(-x+a*Math.log(x)-lgamma(a))*sum;}
function chi2CDF(x,df){if(x<=0)return 0;return regularizedGamma(df/2,x/2);}
function mannWhitney(a,b){const na=a.length,nb=b.length;let u1=0;for(let i=0;i<na;i++)for(let j=0;j<nb;j++){if(a[i]>b[j])u1++;else if(a[i]===b[j])u1+=.5;}const u=Math.min(u1,na*nb-u1),mu=na*nb/2,sig=Math.sqrt(na*nb*(na+nb+1)/12),z=(u-mu)/sig,p=2*(1-normCDF(Math.abs(z)));return{u:u.toFixed(1),z:z.toFixed(3),p};}
function kruskalWallis(groups){const all=[].concat(...groups.map((g,i)=>g.map(v=>({v,g:i}))));all.sort((a,b)=>a.v-b.v);all.forEach((d,i)=>d.rank=i+1);const n=all.length,H=12/(n*(n+1))*groups.reduce((s,g,i)=>{const rs=all.filter(d=>d.g===i).reduce((r,d)=>r+d.rank,0);return s+rs*rs/g.length;},0)-3*(n+1);return{H:H.toFixed(3),df:groups.length-1,p:1-chi2CDF(H,groups.length-1)};}

  // --- Estado ---
  var BHC = ['WBC','RBC','HGB','HCT','MCV','MCH','MCHC','PLT','Neutrófilos','Linfocitos','Monocitos','Eosinófilos','Basófilos'];
  var analitos = BHC.slice(), actual = analitos[0], guardado = {}, last = null;

  function renderTabs(){
    $('analitoTabs').innerHTML = analitos.map(function(a){
      return '<button type="button" class="an-tab' + (a === actual ? ' on' : '') + '" data-an="' + esc(a) + '">' + esc(a) + '</button>';
    }).join('');
  }
  function guardar(){
    if (!actual) return;
    guardado[actual] = { v: $('inputValores').value, s: $('inputSexo').value, e: $('inputEdad').value };
  }
  function elegir(a){
    guardar(); actual = a; renderTabs();
    var d = guardado[a] || { v:'', s:'', e:'' };
    $('inputValores').value = d.v; $('inputSexo').value = d.s; $('inputEdad').value = d.e;
    $('rOut').hidden = true;
  }
  $('analitoTabs').addEventListener('click', function(e){
    var b = e.target.closest('button[data-an]'); if (b) elegir(b.dataset.an);
  });
  $('addAnalitoBtn').addEventListener('click', function(){
    var v = $('newAnalitoInput').value.trim();
    if (v && analitos.indexOf(v) < 0) { analitos.push(v); elegir(v); $('newAnalitoInput').value = ''; }
  });
  function sync(){
    $('colSexo').hidden = !$('optSexo').checked;
    $('colEdad').hidden = !$('optEdad').checked;
    var n = 1 + ($('optSexo').checked ? 1 : 0) + ($('optEdad').checked ? 1 : 0);
    $('dataGrid').style.gridTemplateColumns = 'repeat(' + n + ', minmax(0, 1fr))';
  }
  $('optSexo').addEventListener('change', sync);
  $('optEdad').addEventListener('change', sync);

  $('clearBtn').addEventListener('click', function(){
    ['inputValores','inputSexo','inputEdad'].forEach(function(id){ $(id).value = ''; });
    guardado[actual] = null; $('rOut').hidden = true; $('calcMsg').textContent = '';
  });

  function rango(titulo, vals){
    if (vals.length < 4) return { titulo: titulo, insuf: true, n: vals.length };
    var t = tukey(vals), c = t.clean;
    return { titulo: titulo, lo: percentileEP28(c, .025), hi: percentileEP28(c, .975),
      n: vals.length, out: t.outliers.length, nc: c.length,
      r1: 0.025 * (c.length + 1), r2: 0.975 * (c.length + 1) };
  }
  function estadoN(n){
    if (n >= 120) return { k:'ok', t:'Cumple el mínimo de CLSI', d:'Con ' + n + ' datos se cumple el mínimo de 120 que recomienda EP28-A3c.' };
    if (n >= 40) return { k:'warn', t:'Por debajo del mínimo', d:'Con ' + n + ' datos el intervalo sirve para explorar, no para liberar: EP28-A3c pide al menos 120.' };
    return { k:'warn', t:'Muestra insuficiente', d:'Con ' + n + ' datos los percentiles extremos no son confiables. EP28-A3c pide al menos 120.' };
  }

  $('calcApp').addEventListener('submit', function(e){
    e.preventDefault();
    var msg = $('calcMsg'); msg.textContent = '';
    var valores = parseLines($('inputValores').value).map(parseFloat).filter(function(v){ return !isNaN(v); });
    if (valores.length < 4) { msg.textContent = 'Se necesitan al menos 4 valores.'; $('inputValores').focus(); return; }
    var usaSexo = $('optSexo').checked, usaEdad = $('optEdad').checked;
    var sL = usaSexo ? parseLines($('inputSexo').value) : [], eL = usaEdad ? parseLines($('inputEdad').value) : [];
    if (usaSexo && sL.length !== valores.length) { msg.textContent = 'Hay ' + valores.length + ' valores y ' + sL.length + ' sexos: deben coincidir.'; return; }
    if (usaEdad && eL.length !== valores.length) { msg.textContent = 'Hay ' + valores.length + ' valores y ' + eL.length + ' edades: deben coincidir.'; return; }
    var datos = valores.map(function(val, i){
      return { val: val, sexo: usaSexo && sL[i] ? sL[i].toUpperCase() : null, edad: usaEdad && eL[i] ? parseInt(eL[i], 10) : null };
    });

    var pruebas = [], sepSexo = false, sepEdad = false;
    if (usaSexo) {
      var M = datos.filter(function(d){ return d.sexo === 'M'; }).map(function(d){ return d.val; });
      var F = datos.filter(function(d){ return d.sexo === 'F'; }).map(function(d){ return d.val; });
      if (M.length >= 2 && F.length >= 2) {
        var mw = mannWhitney(M, F); sepSexo = parseFloat(mw.p) < .05;
        pruebas.push({ sig: sepSexo, t: 'Mann-Whitney U, por sexo',
          d: 'U = ' + mw.u + ', z = ' + mw.z + ', p = ' + parseFloat(mw.p).toFixed(4) + ' · n M = ' + M.length + ', n F = ' + F.length,
          c: sepSexo ? 'Diferencia significativa: los rangos van separados por sexo.' : 'Sin diferencia significativa: hombres y mujeres se combinan.' });
      } else pruebas.push({ info: true, t: 'Por sexo', d: 'Se necesitan al menos 2 datos de cada sexo.' });
    }
    if (usaEdad) {
      var ped = datos.filter(function(d){ return d.edad !== null && d.edad <= 17; }).map(function(d){ return d.val; });
      var adu = datos.filter(function(d){ return d.edad !== null && d.edad >= 18 && d.edad <= 59; }).map(function(d){ return d.val; });
      var may = datos.filter(function(d){ return d.edad !== null && d.edad >= 60; }).map(function(d){ return d.val; });
      var gs = [ped, adu, may].filter(function(g){ return g.length >= 2; });
      if (gs.length >= 2) {
        var kw = kruskalWallis(gs); sepEdad = parseFloat(kw.p) < .05;
        pruebas.push({ sig: sepEdad, t: 'Kruskal-Wallis, por edad',
          d: 'H = ' + kw.H + ', gl = ' + kw.df + ', p = ' + parseFloat(kw.p).toFixed(4) + ' · pediátrico ' + ped.length + ', adulto ' + adu.length + ', adulto mayor ' + may.length,
          c: sepEdad ? 'Diferencia significativa: los rangos van separados por grupo de edad.' : 'Sin diferencia significativa: los grupos de edad se combinan.' });
      } else pruebas.push({ info: true, t: 'Por edad', d: 'Se necesitan al menos 2 grupos de edad con 2 o más datos cada uno.' });
    }

    var rangos = [];
    if (sepSexo && sepEdad) {
      [['Masculino · pediátrico (0 a 17)', 'M', 0, 17], ['Masculino · adulto (18 a 59)', 'M', 18, 59], ['Masculino · adulto mayor (60 o más)', 'M', 60, 200],
       ['Femenino · pediátrico (0 a 17)', 'F', 0, 17], ['Femenino · adulto (18 a 59)', 'F', 18, 59], ['Femenino · adulto mayor (60 o más)', 'F', 60, 200]
      ].forEach(function(c){
        var v = datos.filter(function(d){ return d.sexo === c[1] && d.edad !== null && d.edad >= c[2] && d.edad <= c[3]; }).map(function(d){ return d.val; });
        if (v.length) rangos.push(rango(c[0], v));
      });
    } else if (sepSexo) {
      rangos.push(rango('Masculino', datos.filter(function(d){ return d.sexo === 'M'; }).map(function(d){ return d.val; })));
      rangos.push(rango('Femenino', datos.filter(function(d){ return d.sexo === 'F'; }).map(function(d){ return d.val; })));
    } else if (sepEdad) {
      [['Pediátrico (0 a 17 años)', 0, 17], ['Adulto (18 a 59 años)', 18, 59], ['Adulto mayor (60 años o más)', 60, 200]].forEach(function(c){
        var v = datos.filter(function(d){ return d.edad !== null && d.edad >= c[1] && d.edad <= c[2]; }).map(function(d){ return d.val; });
        if (v.length) rangos.push(rango(c[0], v));
      });
    } else {
      rangos.push(rango('Población general', datos.map(function(d){ return d.val; })));
    }

    last = { analito: actual, n: datos.length, pruebas: pruebas, rangos: rangos, est: estadoN(datos.length),
      usaSexo: usaSexo, usaEdad: usaEdad, when: new Date() };
    mostrar();
  });

  function filaRango(r){
    if (r.insuf) return '<div><dt>' + esc(r.titulo) + '</dt><dd>muestra insuficiente (n = ' + r.n + ')</dd></div>';
    return '<div><dt>' + esc(r.titulo) + '</dt><dd><b>' + fmt(r.lo, 2) + ' – ' + fmt(r.hi, 2) + '</b><small>n ' + r.n + ' · extremos ' + r.out + ' · limpio ' + r.nc + '</small></dd></div>';
  }
  function mostrar(){
    var x = last;
    $('rOut').hidden = false;
    $('rBadge').className = 'badge ' + x.est.k; $('rBadge').textContent = x.est.t;
    $('rGoal').textContent = 'n = ' + x.n + '. ' + x.est.d;
    $('pruebasSection').innerHTML = x.pruebas.length
      ? '<h3 class="r-h">Estratificación</h3>' + x.pruebas.map(function(p){
          return '<div class="r-stat' + (p.info ? ' info' : p.sig ? ' sig' : '') + '"><b>' + esc(p.t) + '</b><span>' + esc(p.d) + '</span>' + (p.c ? '<span>' + esc(p.c) + '</span>' : '') + '</div>';
        }).join('') : '';
    $('rangosSection').innerHTML = '<h3 class="r-h">Rangos de ' + esc(x.analito) + '</h3><dl class="r-rows r-rangos">' + x.rangos.map(filaRango).join('') + '</dl>';
    $('rMsg').textContent = ''; $('rOut').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }


  // ---- Guardado e intervalos vigentes ----
  function call(p, b) {
    return window.YCT.call(p, b).then(function (r) {
      if (r.status === 401) { window.YCT.expired(); throw new Error('sesion'); }
      return { ok: r.status >= 200 && r.status < 300, data: r.body || {} };
    });
  }
  var yo = function () { return (window.YCT.profile() || {}).user || ''; };
  var isAdmin = function () { return !!(window.YCT.profile() || {}).admin; };
  var items = [], cargado = false;

  function fechaCorta(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: '2-digit' });
  }
  function msg(t) {
    $('rMsg').textContent = t || '';
    if (t) setTimeout(function () { if ($('rMsg').textContent === t) $('rMsg').textContent = ''; }, 4000);
  }

  $('rSave').addEventListener('click', function () {
    if (!last) return;
    var h = $('rHead');
    var b = {
      analito: last.analito, unidad: h.unidad.value.trim(), centro: h.centro.value.trim(),
      metodo: h.metodo.value.trim(), n: last.n,
      estratificacion: [last.usaSexo ? 'sexo' : null, last.usaEdad ? 'edad' : null].filter(Boolean).join(' y ') || 'ninguna',
      pruebas: last.pruebas.map(function (p) { return p.t + ': ' + p.d + (p.c ? ' — ' + p.c : ''); }),
      rangos: last.rangos,
      datos: $('inputValores').value
    };
    $('rSave').disabled = true;
    call('/rangos/save', b).then(function (r) {
      $('rSave').disabled = false;
      if (!r.ok) { msg('No se pudo guardar.'); return; }
      items.unshift(r.data.item); renderList();
      msg('Guardado como propuesto. Falta que otra persona lo autorice.');
    });
  });

  function renderList() {
    $('rvEmpty').hidden = !!items.length;
    $('rvList').innerHTML = items.map(function (it) {
      var vig = it.estado === 'vigente', rem = it.estado === 'reemplazado';
      var puede = !vig && !rem && (it.por !== yo() || isAdmin());
      return '<li class="rv-i' + (vig ? ' rv-i--ok' : rem ? ' rv-i--old' : '') + '">' +
        '<div class="rv-h"><b>' + esc(it.analito) + '</b>' + (it.unidad ? ' <span>' + esc(it.unidad) + '</span>' : '') +
        '<span class="rv-badge">' + (vig ? 'Vigente' : rem ? 'Reemplazado' : 'Propuesto') + '</span>' +
        '<small>' + esc(it.ini) + ' · ' + fechaCorta(it.creado) + (it.autorizado ? ' · autorizó ' + esc(it.autorizado.ini) : '') + '</small></div>' +
        (it.centro || it.metodo ? '<p class="rv-sub">' + esc([it.centro, it.metodo].filter(Boolean).join(' · ')) + '</p>' : '') +
        '<dl class="rv-r">' + it.rangos.map(function (r) {
          return '<div><dt>' + esc(r.titulo) + '</dt><dd>' + (r.insuf ? 'muestra insuficiente (n = ' + r.n + ')' : fmt(r.lo, 2) + ' – ' + fmt(r.hi, 2) + ' <small>n ' + r.n + '</small>') + '</dd></div>';
        }).join('') + '</dl>' +
        '<p class="rv-sub">n = ' + it.n + ' · estratificación: ' + esc(it.estratificacion) + '</p>' +
        (it.pruebas || []).map(function (p) { return '<p class="rv-sub">' + esc(p) + '</p>'; }).join('') +
        '<div class="rv-act">' +
          (puede ? '<button type="button" class="btn btn--quiet btn--mini" data-aut="' + it.id + '">Autorizar</button>' : '') +
          (!vig && !rem && !puede ? '<small>Lo tiene que autorizar otra persona.</small>' : '') +
          (isAdmin() ? '<button type="button" class="linkish" data-del="' + it.id + '">Eliminar</button>' : '') +
        '</div></li>';
    }).join('');
  }

  $('rvList').addEventListener('click', function (e) {
    var a = e.target.closest('button[data-aut]');
    if (a) {
      call('/rangos/autorizar', { id: a.dataset.aut }).then(function (r) {
        if (!r.ok) { msg(r.data.error === 'autoriza_otro' ? 'Lo tiene que autorizar otra persona.' : 'No se pudo autorizar.'); return; }
        cargar();
      });
      return;
    }
    var d = e.target.closest('button[data-del]');
    if (d && confirm('Se elimina este intervalo y sus datos. ¿Seguir?')) {
      call('/rangos/delete', { id: d.dataset.del }).then(function (r) { if (r.ok) cargar(); });
    }
  });

  function cargar() {
    return call('/rangos/list', {}).then(function (r) { items = (r.data && r.data.items) || []; renderList(); });
  }

  // pestañas del módulo
  ['rcalc', 'rvig'].forEach(function (id) {
    $('tb-' + id).addEventListener('click', function () {
      ['rcalc', 'rvig'].forEach(function (o) {
        $('tb-' + o).setAttribute('aria-selected', String(o === id));
        $('p-' + o).hidden = o !== id;
      });
      if (id === 'rvig' && !cargado) { cargado = true; cargar(); }
    });
  });

  $('rPrint').addEventListener('click', function () {
    if (!last) return;
    var h = $('rHead');
    $('rrCentro').textContent = h.centro.value.trim() || '—';
    $('rrMeta').textContent = [last.analito + (h.unidad.value.trim() ? ' (' + h.unidad.value.trim() + ')' : ''),
      h.metodo.value.trim(), 'n = ' + last.n].filter(Boolean).join(' · ');
    document.documentElement.classList.add('print-rr');
    document.body.classList.add('print-rr');
    window.print();
    setTimeout(function () { document.body.classList.remove('print-rr'); document.documentElement.classList.remove('print-rr'); }, 400);
  });

  renderTabs(); sync();
})();
