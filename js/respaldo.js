// Respaldo en ZIP (solo administradores): expedientes del personal y documentos de Administración.
// Se arma en el navegador con los mismos permisos de la sesión; no sale nada a otros servidores.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var crcT = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  var enc = new TextEncoder();
  function u16(v, n) { v.push(n & 255, (n >> 8) & 255); } function u32(v, n) { v.push(n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255); }
  // files: [{name, data:Uint8Array}] → Blob zip (sin compresión; los PDF e imágenes ya vienen comprimidos)
  function zip(files) {
    var d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    var parts = [], central = [], off = 0;
    files.forEach(function (f) {
      var nm = enc.encode(f.name), crc = crc32(f.data), h = [];
      u32(h, 0x04034b50); u16(h, 20); u16(h, 0x0800); u16(h, 0); u16(h, time); u16(h, date); u32(h, crc); u32(h, f.data.length); u32(h, f.data.length); u16(h, nm.length); u16(h, 0);
      parts.push(new Uint8Array(h), nm, f.data);
      var c = []; u32(c, 0x02014b50); u16(c, 20); u16(c, 20); u16(c, 0x0800); u16(c, 0); u16(c, time); u16(c, date); u32(c, crc); u32(c, f.data.length); u32(c, f.data.length); u16(c, nm.length); u16(c, 0); u16(c, 0); u16(c, 0); u16(c, 0); u32(c, 0); u32(c, off);
      central.push(new Uint8Array(c), nm); off += h.length + nm.length + f.data.length;
    });
    var size = 0; central.forEach(function (p) { size += p.length; });
    var e = []; u32(e, 0x06054b50); u16(e, 0); u16(e, 0); u16(e, files.length); u16(e, files.length); u32(e, size); u32(e, off); u16(e, 0);
    return new Blob(parts.concat(central, [new Uint8Array(e)]), { type: 'application/zip' });
  }
  function bytes(r) { var bin = atob(r.data), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
  function txt(s) { return enc.encode(s); }
  function safe(s) { return String(s || 'sin nombre').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'sin nombre'; }
  function ext(name) { return (String(name || '').match(/\.[a-z0-9]{1,5}$/i) || [''])[0]; }
  function stamp() { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function call(p, b) { return window.YCT.call(p, b || {}).then(function (r) { if (r.status === 401) { window.YCT.expired(); throw new Error('sesion'); } return r; }); }
  function save(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000); }
  function run(btn, msg, job) {
    var old = btn.textContent; btn.disabled = true; msg.textContent = 'Preparando respaldo…';
    job(function (t) { msg.textContent = t; }).then(function (n) { msg.textContent = 'Respaldo descargado (' + n + ' archivos). Guárdalo en un lugar seguro: contiene documentos de identidad.'; })
      .catch(function (e) { if (e && e.message !== 'sesion') msg.textContent = 'No se pudo completar el respaldo. Intenta de nuevo.'; })
      .then(function () { btn.disabled = false; btn.textContent = old; });
  }

  // Expedientes: Persona/Tipo/Nombre.ext + Persona/datos.txt + indice.csv
  function expedientes(say) {
    var files = [], idx = ['persona,tipo,nombre,institucion,fecha,vigencia,revisado,archivo'];
    return call('/exp/people').then(function (r) {
      if (r.status !== 200) throw new Error('permiso');
      var people = r.body.people || [], chain = Promise.resolve();
      people.forEach(function (p, pi) {
        chain = chain.then(function () { return call('/exp/get', { user: p.user }); }).then(function (g) {
          if (g.status !== 200) return;
          var b = g.body, pn = safe(b.name || p.name || p.user), pf = b.perfil || {};
          files.push({ name: pn + '/datos generales.txt', data: txt(Object.keys(pf).map(function (k) { return k + ': ' + pf[k]; }).join('\n') || '(sin datos)') });
          var seq = Promise.resolve();
          (b.items || []).forEach(function (it, ii) {
            seq = seq.then(function () {
              say('Persona ' + (pi + 1) + ' de ' + people.length + ' · documento ' + (ii + 1) + ' de ' + b.items.length);
              var base = pn + '/' + safe(it.categoria) + '/' + safe(it.titulo), q = function (v) { return '"' + String(v || '').replace(/"/g, '""') + '"'; };
              idx.push([pn, it.categoria, it.titulo, it.institucion, it.fecha, it.vigencia, it.revisado ? 'sí' : 'no', it.archivo || it.enlace || ''].map(q).join(','));
              if (!it.archivo) return;
              return call('/exp/file', { user: p.user, id: it.id }).then(function (f) { if (f.status === 200) files.push({ name: base + ext(f.body.name), data: bytes(f.body) }); });
            });
          });
          return seq;
        });
      });
      return chain;
    }).then(function () {
      files.push({ name: 'indice.csv', data: txt('\ufeff' + idx.join('\n')) });
      save(zip(files), 'Respaldo expedientes ' + stamp() + '.zip'); return files.length;
    });
  }

  // Administración: Tipo/Nombre.ext + indice.csv (los documentos guardados)
  function documentos(say) {
    var files = [], idx = ['tipo,nombre,vigencia,archivo'];
    return call('/adm/doc/list').then(function (r) {
      if (r.status !== 200) throw new Error('permiso');
      var list = r.body.items || [], seq = Promise.resolve();
      list.forEach(function (d, i) {
        idx.push([d.categoria, d.titulo, d.vigencia, d.archivo].map(function (v) { return '"' + String(v || '').replace(/"/g, '""') + '"'; }).join(','));
        if (!d.archivo) return;
        seq = seq.then(function () { say('Documento ' + (i + 1) + ' de ' + list.length); return call('/adm/doc/file', { id: d.id }); })
          .then(function (f) { if (f && f.status === 200) files.push({ name: safe(d.categoria) + '/' + safe(d.titulo) + ext(f.body.name), data: bytes(f.body) }); });
      });
      return seq;
    }).then(function () {
      files.push({ name: 'indice.csv', data: txt('\ufeff' + idx.join('\n')) });
      save(zip(files), 'Respaldo documentos ' + stamp() + '.zip'); return files.length;
    });
  }

  var b1 = $('xBackup'), b2 = $('dBackup');
  if (b1) b1.addEventListener('click', function () { run(b1, $('xMsg'), expedientes); });
  if (b2) b2.addEventListener('click', function () { run(b2, $('dMsg'), documentos); });
  window.YCT_ZIP = { zip: zip };
})();
