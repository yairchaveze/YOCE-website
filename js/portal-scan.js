// Lector de códigos de barras GS1/UDI para el portal. Misma lectura que el control de reactivos.
(function () {
  var AI_FIJOS = { '00': 18, '01': 14, '02': 14, '11': 6, '12': 6, '13': 6, '15': 6, '16': 6, '17': 6, '20': 2 };
  function fechaGS1(s) {
    if (!/^\d{6}$/.test(s)) return null;
    var a = 2000 + +s.slice(0, 2), m = +s.slice(2, 4), d = +s.slice(4, 6);
    if (m < 1 || m > 12) return null;
    if (d === 0) d = new Date(a, m, 0).getDate();
    return a + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }
  function leerGS1(texto) {
    var t = String(texto || '').trim().replace(/^\][A-Za-z]\d/, ''), ai = {};
    if (/^https?:\/\//i.test(t)) {
      try {
        var u = new URL(t), seg = u.pathname.split('/').filter(Boolean).map(decodeURIComponent);
        for (var i = 0; i < seg.length - 1; i++) if (/^\d{2,4}$/.test(seg[i]) && ['01', '02', '10', '11', '17', '21'].indexOf(seg[i]) >= 0) { ai[seg[i]] = seg[i + 1]; i++; }
        u.searchParams.forEach(function (v, k) { if (/^\d{2,4}$/.test(k)) ai[k] = v; });
      } catch (e) { /* no es dirección */ }
    } else if (t.indexOf('(') >= 0) {
      var re = /\((\d{2,4})\)([^(]*)/g, m;
      while ((m = re.exec(t))) ai[m[1]] = m[2].replace(/[\x1d\s]/g, '');
    } else {
      t = t.replace(/\s/g, '');
      var j = 0;
      while (j < t.length) {
        if (t[j] === '\x1d') { j++; continue; }
        var dos = t.slice(j, j + 2);
        if (AI_FIJOS[dos]) { ai[dos] = t.slice(j + 2, j + 2 + AI_FIJOS[dos]); j += 2 + AI_FIJOS[dos]; continue; }
        var c = /^(24[01]|21|10|30|37|9\d)/.exec(t.slice(j));
        if (!c) break;
        var ini = j + c[1].length, fin = t.indexOf('\x1d', ini);
        if (fin < 0) fin = t.length;
        ai[c[1]] = t.slice(ini, fin); j = fin;
      }
    }
    var gtin = ai['01'] || ai['02'] || '';
    if (!gtin && !ai['10']) return null;
    return { gtin: gtin.replace(/^0+(?=\d{8,})/, ''), lote: ai['10'] || '', caducidad: fechaGS1(ai['17']), serie: ai['21'] || '', crudo: String(texto || '').trim() };
  }

  var lector = null, control = null, cb = null;
  function $(id) { return document.getElementById(id); }
  function cargarZXing() {
    if (window.ZXingBrowser) return Promise.resolve();
    return new Promise(function (ok, mal) {
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/umd/zxing-browser.min.js';
      s.onload = ok; s.onerror = function () { mal(new Error('no se pudo cargar el lector')); };
      document.head.appendChild(s);
    });
  }
  function detener() { try { control && control.stop(); } catch (e) {} control = null; }
  function cerrar() { detener(); var d = $('dlgScan'); if (d && d.open) d.close(); }

  function abrir(titulo, alLeer) {
    cb = alLeer;
    var d = $('dlgScan');
    $('scanTit').textContent = titulo || 'Escanear código';
    $('scanTxt').value = ''; $('scanEst').textContent = 'Iniciando cámara…';
    d.showModal();
    setTimeout(function () { $('scanTxt').focus(); }, 60);
    cargarZXing().then(function () {
      var F = window.ZXingBrowser.BarcodeFormat, hints = new Map();
      hints.set(2, [F.CODE_128, F.DATA_MATRIX, F.EAN_13, F.CODE_39, F.QR_CODE]);
      hints.set(3, true);
      lector = lector || new window.ZXingBrowser.BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120, delayBetweenScanSuccess: 500 });
      return lector.decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } },
        $('scanVid'),
        function (res) { if (res && control) { var t = res.getText(); detener(); try { navigator.vibrate && navigator.vibrate(80); } catch (e) {} resolver(t); } }
      );
    }).then(function (c) {
      control = c;
      $('scanEst').textContent = 'Pon el código dentro del recuadro, a unos 15 a 20 cm.';
    }).catch(function (err) {
      $('scanVid').hidden = true;
      $('scanEst').textContent = 'Sin cámara (' + (err.message || err) + '). Escribe o pega el código, o usa un lector USB.';
    });
  }
  function resolver(texto) {
    cerrar();
    var g = leerGS1(texto);
    if (cb) cb(g || { gtin: '', lote: String(texto || '').trim(), caducidad: null, crudo: String(texto || '').trim() }, !g);
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!$('dlgScan')) return;
    $('scanCerrar').addEventListener('click', cerrar);
    $('dlgScan').addEventListener('close', detener);
    $('scanForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var t = $('scanTxt').value;
      if (t.trim()) { detener(); resolver(t); }
    });
  });

  window.YCTScan = { abrir: abrir, leerGS1: leerGS1 };
})();
