(function () {
  'use strict';

  var PREFIX = 'veritas-aprop';

  // Esborra les claus que comencen per PREFIX. Retorna quantes n'ha esborrat.
  function purgeVeritasStorage(storage) {
    var count = 0;
    try {
      if (!storage) return 0;
      var keys = [];
      for (var i = 0; i < storage.length; i++) {
        var k = storage.key(i);
        if (typeof k === 'string' && k.indexOf(PREFIX) === 0) keys.push(k);
      }
      keys.forEach(function (k) {
        storage.removeItem(k);
        count++;
      });
    } catch (e) {
      return count;
    }
    return count;
  }

  // A GitHub Pages la carpeta ja serveix index.html; obert amb doble clic (file:) cal posar-lo.
  function homeUrl(pathname, protocol) {
    var p = String(pathname || '').replace(/\\/g, '/');
    var file = protocol === 'file:';
    if (/\/reset(\/(index\.html)?)?$/.test(p)) return file ? '../index.html' : '../';
    return file ? 'index.html' : './';
  }

  var api = { purgeVeritasStorage: purgeVeritasStorage, homeUrl: homeUrl };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    var total = 0;
    try { total = purgeVeritasStorage(window.localStorage); } catch (e) { /* ignora */ }
    try { window.sessionStorage.clear(); } catch (e) { /* ignora */ }

    var out = document.getElementById('reset-result');
    if (out) {
      out.textContent = total === 0
        ? 'No hi havia res per esborrar.'
        : (total === 1 ? 'S\'ha esborrat 1 element.' : 'S\'han esborrat ' + total + ' elements.');
    }
    var target = homeUrl(window.location.pathname, window.location.protocol);
    var link = document.getElementById('reset-home');
    if (link) link.setAttribute('href', target);
    window.setTimeout(function () { window.location.href = target; }, 3000);
  }
})();
