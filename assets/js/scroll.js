/* Scroll suau amb Lenis (assets/vendor/lenis, v1.3.31, MIT).
   Si Lenis no carrega, o la persona demana menys moviment, la pàgina fa scroll normal. */
(function () {
  'use strict';
  if (typeof window.Lenis !== 'function') return;
  // Menys moviment (prefers-reduced-motion): Lenis mateix treu el suavitzat (respectReducedMotion)

  var lenis = new window.Lenis({
    autoRaf: true,
    anchors: true,               // enllaços #seccio amb scroll suau
    allowNestedScroll: true,     // carrusel, llistes i diàlegs fan el seu scroll natiu
    stopInertiaOnNavigate: true,
    // El mapa fa servir la roda per fer zoom: Lenis no l'ha de tocar
    prevent: function (node) {
      return !!(node && node.classList && (node.classList.contains('leaflet-container') || node.classList.contains('kk-drawer')));
    }
  });
  window.VAP_LENIS = lenis;

  // Quan s'obre el menú lateral o un diàleg, app.js posa body.no-scroll: aturem Lenis
  var sync = function () {
    if (document.body.classList.contains('no-scroll')) lenis.stop(); else lenis.start();
  };
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  sync();
})();
