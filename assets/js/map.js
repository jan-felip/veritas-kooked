(function () {
  'use strict';

  var root = typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : {});
  var CAT_CENTER = [41.6, 1.9];
  var CAT_ZOOM = 8;
  var TILE_ERROR_LIMIT = 6;
  var FALLBACK_MSG = 'No s\'ha pogut carregar el mapa. Comprova la connexió.';
  var ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

  // Font de teselles segons com s'ha obert el prototip
  function tileSourceFor(protocol) {
    if (protocol === 'http:' || protocol === 'https:') {
      return { id: 'osm', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: ATTRIBUTION };
    }
    return {
      id: 'esri',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      attribution: 'Teselles &copy; <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> &middot; ' + ATTRIBUTION
    };
  }

  function available() {
    return typeof root.L !== 'undefined' && !!root.L && typeof root.L.map === 'function';
  }

  function rad(d) { return d * Math.PI / 180; }

  // Distància en km (fórmula de haversine)
  function haversine(a, b) {
    var R = 6371;
    var dLat = rad(b.lat - a.lat);
    var dLng = rad(b.lng - a.lng);
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function nearest(loc, stores, n) {
    if (!loc || !Array.isArray(stores)) return [];
    var count = typeof n === 'number' ? n : 3;
    return stores
      .filter(function (s) { return s && isFinite(s.lat) && isFinite(s.lng); })
      .map(function (s) { return { store: s, km: haversine(loc, s) }; })
      .sort(function (x, y) { return x.km - y.km; })
      .slice(0, Math.max(0, count));
  }

  function fmtKm(km) {
    return (Math.round(km * 10) / 10).toString().replace('.', ',') + ' km';
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function renderFallback(container, opts) {
    container.innerHTML = '';
    var box = el('div', 'vmap-fallback');
    box.appendChild(el('p', 'vmap-fallback__msg', FALLBACK_MSG));
    if (opts && opts.user && Array.isArray(opts.stores)) {
      var list = nearest(opts.user, opts.stores, 3);
      if (list.length) {
        var ul = el('ul', 'vmap-fallback__list');
        list.forEach(function (r) {
          var li = el('li', 'vmap-fallback__item');
          li.appendChild(el('strong', null, r.store.name || ''));
          if (r.store.address) li.appendChild(document.createTextNode(' - ' + r.store.address));
          li.appendChild(document.createTextNode(' '));
          li.appendChild(el('span', 'vmap-fallback__km', '(' + fmtKm(r.km) + ')'));
          ul.appendChild(li);
        });
        box.appendChild(ul);
      }
    }
    container.appendChild(box);
  }

  function popupNode(store, user) {
    var wrap = el('div', 'vmap-popup');
    wrap.appendChild(el('p', 'vmap-popup__name', store.name || ''));
    if (store.address) wrap.appendChild(el('p', 'vmap-popup__addr', store.address));
    if (user) wrap.appendChild(el('p', 'vmap-popup__dist', 'A ' + fmtKm(haversine(user, store)) + ' de tu'));
    if (store.url) {
      var a = el('a', 'vmap-popup__link', 'Veure a veritas.es');
      a.href = store.url;
      a.target = '_blank';
      a.rel = 'noopener';
      wrap.appendChild(a);
    }
    return wrap;
  }

  function render(container, opts) {
    opts = opts || {};
    if (container && !container.getAttribute('role')) container.setAttribute('role', 'region');
    if (container && !container.getAttribute('aria-label')) container.setAttribute('aria-label', 'Mapa de botigues Veritas');

    if (!available() || typeof document === 'undefined') {
      if (container && typeof document !== 'undefined') renderFallback(container, opts);
      return { update: function (o) { opts = o || opts; if (container) renderFallback(container, opts); }, destroy: function () { if (container) container.innerHTML = ''; } };
    }

    var L = root.L;
    var state = opts;
    var failed = false;
    var tileErrors = 0;
    var tileOk = false;
    var layerGroup = null;

    container.innerHTML = '';
    var map = L.map(container, {
      scrollWheelZoom: false,
      keyboard: true,
      zoomControl: true
    }).setView(CAT_CENTER, typeof opts.zoom === 'number' ? opts.zoom : CAT_ZOOM);

    // Servit per http(s): teselles d'OpenStreetMap. Obert amb file://, el navegador no envia
    // la capçalera Referer i OSM respon "Access blocked"; llavors es fa servir Esri, que no la demana.
    var tileSource = tileSourceFor(root.location && root.location.protocol);
    var tiles = L.tileLayer(tileSource.url, {
      maxZoom: 19,
      attribution: tileSource.attribution
    }).addTo(map);

    tiles.on('tileload', function () { tileOk = true; tileErrors = 0; });
    tiles.on('tileerror', function () {
      tileErrors++;
      if (!tileOk && tileErrors >= TILE_ERROR_LIMIT && !failed) {
        failed = true;
        try { map.remove(); } catch (e) { /* ignora */ }
        renderFallback(container, state);
      }
    });

    map.once('click', function () { map.scrollWheelZoom.enable(); });

    function draw() {
      if (failed) return;
      if (layerGroup) layerGroup.clearLayers(); else layerGroup = L.layerGroup().addTo(map);
      var stores = Array.isArray(state.stores) ? state.stores : [];
      var user = state.user && isFinite(state.user.lat) && isFinite(state.user.lng) ? state.user : null;
      var maxKm = typeof state.maxKm === 'number' ? state.maxKm : 5;
      var highlighted = null;

      stores.forEach(function (s) {
        if (!s || !isFinite(s.lat) || !isFinite(s.lng)) return;
        var active = state.highlightId != null && String(s.id) === String(state.highlightId);
        if (active) highlighted = s;
        var size = active ? 30 : 22;
        var icon = L.divIcon({
          className: 'vmap-icon',
          html: '<span class="vmap-pin' + (active ? ' vmap-pin--active' : '') + '"></span>',
          iconSize: [size, size],
          iconAnchor: [size / 2, size],
          popupAnchor: [0, -size]
        });
        var m = L.marker([s.lat, s.lng], {
          icon: icon,
          title: s.name || '',
          alt: s.name || '',
          keyboard: true,
          zIndexOffset: active ? 1000 : 0
        });
        m.bindPopup(popupNode(s, user));
        m.on('click', function () { if (typeof state.onSelect === 'function') state.onSelect(s); });
        m.addTo(layerGroup);
      });

      if (user) {
        L.circle([user.lat, user.lng], {
          radius: maxKm * 1000,
          color: '#65A43D',
          weight: 2,
          dashArray: '6 6',
          fillColor: '#A8C959',
          fillOpacity: 0.15,
          interactive: false
        }).addTo(layerGroup);
        L.marker([user.lat, user.lng], {
          icon: L.divIcon({
            className: 'vmap-icon',
            html: '<span class="vmap-user"></span>',
            iconSize: [16, 16],
            iconAnchor: [8, 8]
          }),
          title: user.label || 'La teva ubicació',
          alt: user.label || 'La teva ubicació',
          keyboard: false,
          interactive: false
        }).addTo(layerGroup);
        if (highlighted) {
          L.polyline([[user.lat, user.lng], [highlighted.lat, highlighted.lng]], {
            color: '#6D2C10', weight: 2, dashArray: '6 8', interactive: false
          }).addTo(layerGroup);
          map.fitBounds(L.latLngBounds([[user.lat, user.lng], [highlighted.lat, highlighted.lng]]), { padding: [40, 40], maxZoom: 15 });
        } else {
          map.setView([user.lat, user.lng], typeof state.zoom === 'number' ? state.zoom : 13);
        }
      } else {
        // Sense ubicació: encaixa totes les botigues (n'hi ha de tot l'Estat)
        var pts = (state.stores || []).filter(function (s) { return isFinite(s.lat) && isFinite(s.lng); }).map(function (s) { return [s.lat, s.lng]; });
        if (pts.length > 1 && typeof state.zoom !== 'number') map.fitBounds(L.latLngBounds(pts), { padding: [20, 20] });
        else map.setView(CAT_CENTER, typeof state.zoom === 'number' ? state.zoom : CAT_ZOOM);
      }
    }

    draw();
    setTimeout(function () { if (!failed) map.invalidateSize(); }, 0);

    return {
      update: function (o) {
        if (failed) { state = o || state; renderFallback(container, state); return; }
        state = o || state;
        draw();
      },
      destroy: function () {
        if (!failed) { try { map.remove(); } catch (e) { /* ignora */ } }
        container.innerHTML = '';
      }
    };
  }

  var api = { available: available, haversine: haversine, nearest: nearest, render: render, tileSourceFor: tileSourceFor };

  if (typeof window !== 'undefined') window.VAP_MAP = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
