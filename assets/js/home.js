/* Veritas Kooked: carrusel de plats de la home. Vanilla, sense dependències. */
(function () {
  'use strict';
  var track = document.getElementById('kkTrack');
  if (!track) return;

  // kind: 'kit' (kit per cuinar) i/o 'cuinat' (ja cuinat). Fotos de Kookit, noms d'exemple.
  var DISHES = [
    { img: 'kit-1.png',  name: 'Filet de porc amb mongetes tendres', tags: ['Carn', 'Internacionals'], kinds: ['kit', 'cuinat'], isNew: true },
    { img: 'kit-2.png',  name: 'Costelles al forn',                   tags: ['Carn', 'Cuina de cullera'], kinds: ['cuinat'] },
    { img: 'kit-3.png',  name: 'Aletes de gall',                      tags: ['Carn', 'Pollastre'], kinds: ['kit', 'cuinat'] },
    { img: 'kit-4.png',  name: 'Coca de pasta',                       tags: ['Vegetari', 'Forn'], kinds: ['kit'] },
    { img: 'kit-5.png',  name: 'Crema de moniato',                    tags: ['Vegetari', 'Cremes'], kinds: ['kit', 'cuinat'], isNew: true },
    { img: 'kit-6.png',  name: 'Costelles amb guarnició',             tags: ['Carn', 'Forn'], kinds: ['kit'] },
    { img: 'kit-7.png',  name: 'Cigrons al curri',                    tags: ['Vegà', 'Internacionals'], kinds: ['kit', 'cuinat'] },
    { img: 'kit-8.png',  name: 'Pollastre desossat al forn',          tags: ['Carn', 'Pollastre'], kinds: ['kit'] },
    { img: 'kit-9.png',  name: 'Aletes de gall amb guarnició',        tags: ['Carn', 'Pollastre'], kinds: ['cuinat'] },
    { img: 'kit-10.png', name: 'Pastís de patata',                    tags: ['Vegetari', 'Forn'], kinds: ['kit', 'cuinat'] }
  ];
  var KIND_LABEL = { kit: 'Kit per cuinar', cuinat: 'Ja cuinat' };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  track.innerHTML = DISHES.map(function (d, i) {
    var kinds = d.kinds.map(function (k) {
      return '<span class="kk-badge kk-badge--' + k + '">' + KIND_LABEL[k] + '</span>';
    }).join('');
    var tags = d.tags.map(function (t) { return '<span class="kh-tag">' + esc(t) + '</span>'; }).join('');
    return '<article class="kh-slide" role="group" aria-roledescription="diapositiva" aria-label="' + (i + 1) + ' de ' + DISHES.length + '">' +
      '<div class="kh-slide__in">' +
      '<div class="kh-slide__photo"><img src="assets/img/kk/' + d.img + '" alt="' + esc(d.name) + '" loading="lazy" width="448" height="240">' +
      (d.isNew ? '<span class="kh-new">Novetat</span>' : '') + '</div>' +
      '<h3 class="kh-slide__name">' + esc(d.name) + '</h3>' +
      '<div class="kh-slide__kinds">' + kinds + '</div>' +
      '<div class="kh-slide__tags">' + tags + '</div>' +
      '</div></article>';
  }).join('');

  var prev = document.getElementById('kkPrev');
  var next = document.getElementById('kkNext');
  var info = document.getElementById('kkInfo');
  var slides = track.querySelectorAll('.kh-slide');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

  function step() { return slides.length ? slides[0].getBoundingClientRect().width : track.clientWidth; }
  function index() { return Math.round(track.scrollLeft / (step() || 1)); }

  function update() {
    var max = track.scrollWidth - track.clientWidth - 2;
    prev.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft >= max;
    if (info) {
      var vis = Math.max(1, Math.round(track.clientWidth / (step() || 1)));
      var a = Math.min(index() + 1, slides.length);
      info.textContent = vis > 1 ? 'Plats ' + a + '-' + Math.min(a + vis - 1, slides.length) + ' de ' + slides.length
                                 : 'Plat ' + a + ' de ' + slides.length;
    }
  }

  function go(dir) {
    track.scrollBy({ left: dir * step(), behavior: reduce && reduce.matches ? 'auto' : 'smooth' });
  }

  prev.addEventListener('click', function () { go(-1); });
  next.addEventListener('click', function () { go(1); });
  track.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    else if (e.key === 'Home') { e.preventDefault(); track.scrollTo({ left: 0 }); }
    else if (e.key === 'End') { e.preventDefault(); track.scrollTo({ left: track.scrollWidth }); }
  });
  var tick = 0;
  track.addEventListener('scroll', function () {
    if (tick) return;
    tick = window.requestAnimationFrame(function () { tick = 0; update(); });
  }, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
