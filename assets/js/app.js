/* Veritas Kooked — prototip navegable (HTML, CSS i JS pur).
   Totes les botigues, distàncies, productors i preus són DADES D'EXEMPLE. */
(function () {
  'use strict';

  /* Rutes: cada pàgina és una carpeta amb index.html (menu/, plans/...), per tenir URLs netes a GitHub Pages.
     ROOT és l'arrel del lloc, deduïda de la ruta d'aquest script, i funciona a qualsevol subcarpeta del repo. */
  const ROOT = (() => {
    const s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/assets\/js\/app\.js(?:[?#].*)?$/, '') : '';
  })();
  const IS_FILE = location.protocol === 'file:';
  // P('menu') -> .../menu/  (amb doble clic, .../menu/index.html)
  const P = name => ROOT + (name && name !== 'index' ? name + '/' : '') + (IS_FILE ? 'index.html' : '');
  const IMG = ROOT + 'assets/img/';
  // Amb doble clic, un enllaç a una carpeta ("../plans/") obriria el llistat de fitxers: hi afegim index.html
  if (IS_FILE) {
    const fix = () => document.querySelectorAll('a[href]').forEach(a => {
      const h = a.getAttribute('href');
      if (/^(?!#|[a-z]+:)(.*\/)?([?#].*)?$/i.test(h) && !/index\.html/.test(h)) a.setAttribute('href', h.replace(/^([^?#]*\/|)([?#].*)?$/, (m, p, q) => (p || './') + 'index.html' + (q || '')));
    });
    document.addEventListener('DOMContentLoaded', fix);
  }
  const MAX_KM = 5; // radi màxim: només et serveix la botiga Veritas a menys de X km

  /* ---------------- Botigues reals (assets/data/botigues.js, localitzador públic de veritas.es) ---------------- */
  const titleCase = s => s.toLowerCase().replace(/(^|[\s\-'(·/])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())
    .replace(/(\S) (De|Del|Da|Do|Y|E) /g, (m, a, w) => `${a} ${w.toLowerCase()} `);
  const STORES = (window.VERITAS_STORES || []).map(s => {
    const [city, ...rest] = s.name.split('-');
    const place = titleCase(rest.join('-').trim() || s.address);
    return { ...s, name: `Veritas ${titleCase(city.trim())}${place ? ' · ' + place : ''}`, address: `${s.address}, ${s.cp} ${titleCase(s.city)}`, tel: String(s.tel || '').trim() };
  });

  // Distància en línia recta (Haversine), en km
  function haversine(a, b) {
    const R = 6371, rad = x => x * Math.PI / 180;
    const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function nearestStores(loc, n = 3) {
    if (!loc || !isFinite(loc.lat) || !isFinite(loc.lng)) return [];
    return STORES.map(s => ({ store: s, km: haversine(loc, s) })).sort((a, b) => a.km - b.km).slice(0, n);
  }

  // Codi postal -> coordenades amb una taula local (assets/data/codis-postals.js, GeoNames CC BY 4.0).
  // No es fa cap petició a fora: funciona amb file:// i sense connexió, i el codi postal no surt del navegador.
  const round4 = n => Math.round(n * 1e4) / 1e4;
  function geocodePostal(cp) {
    const row = (window.VAP_CP || {})[cp];
    if (!row) return Promise.resolve(null);
    return Promise.resolve({ lat: row[0], lng: row[1], label: `${cp} ${row[2]}` });
  }
  function geolocate() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('no geolocation'));
      navigator.geolocation.getCurrentPosition(
        p => resolve({ lat: round4(p.coords.latitude), lng: round4(p.coords.longitude), label: 'La meva ubicació' }),
        reject, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
    });
  }
  // Desa una ubicació nova (per codi postal o GPS) i retorna el resultat de cobertura
  async function setLocationFromInput(cp) {
    const loc = await geocodePostal(cp);
    if (!loc) return null;
    state.cp = cp; state.loc = { lat: round4(loc.lat), lng: round4(loc.lng), label: loc.label }; save();
    return lookupCP();
  }

  const DISHES = [
    { id: 'llenties', name: 'Guisat de llenties i quinoa', img: 'p-llenties.jpg', kinds: ['kit', 'cuinat'], min: 3, kcal: 420, prot: 19, tags: ['veggie', 'tupper', 'rapid'], extra: 0, origin: 'Llegums del Camp de Tarragona', originKm: 18, pairs: ['pa', 'tomaquet'] },
    { id: 'canelons', name: 'Canelons de pollastre (6 u.)', img: 'p-canelons.jpg', kinds: ['kit', 'cuinat'], min: 8, kcal: 610, prot: 32, tags: ['tupper'], extra: 1, origin: 'Pollastre de granja del Penedès', originKm: 42, pairs: ['formatge', 'enciam'] },
    { id: 'hummus', name: 'Hummus fresc', img: 'p-hummus.jpg', kinds: ['cuinat'], min: 0, kcal: 260, prot: 9, tags: ['veggie', 'rapid', 'berenar'], extra: 0, origin: 'Cigrons de l\'Urgell', originKm: 74, pairs: ['pa', 'pastanaga'] },
    { id: 'croquetes', name: 'Croquetes de pollastre (8 u.)', img: 'p-croquetes.jpg', kinds: ['cuinat'], min: 6, kcal: 480, prot: 21, tags: ['rapid'], extra: 0, origin: 'Obrador local', originKm: 12, pairs: ['enciam', 'tomaquet'] },
    { id: 'seitan', name: 'Seitan amb salsa d\'ametlles', img: 'p-seitan.jpg', kinds: ['kit', 'cuinat'], min: 4, kcal: 390, prot: 28, tags: ['veggie', 'tupper', 'rapid'], extra: 1, origin: 'Ametlla de Reus', originKm: 14, pairs: ['arros'] },
    { id: 'macarrons', name: 'Macarrons a la bolonyesa', img: 'p-macarrons.jpg', kinds: ['kit', 'cuinat'], min: 3, kcal: 560, prot: 24, tags: ['tupper', 'rapid'], extra: 0, origin: 'Vedella del Prepirineu', originKm: 95, pairs: ['formatge'] },
    { id: 'quinoa', name: 'Quinoa amb verdures', img: 'p-quinoa.jpg', kinds: ['kit', 'cuinat'], min: 3, kcal: 340, prot: 12, tags: ['veggie', 'tupper', 'rapid'], extra: 0, origin: 'Verdures del Baix Camp', originKm: 9, pairs: ['ous', 'alvocat'] },
    { id: 'truita', name: 'Truita de patata amb ceba', img: 'p-truita.jpg', kinds: ['cuinat'], min: 2, kcal: 450, prot: 18, tags: ['veggie', 'rapid', 'tupper'], extra: 0, origin: 'Ous de pagès de la Conca', originKm: 31, pairs: ['pa', 'tomaquet', 'enciam'] },
    { id: 'menestra', name: 'Menestra de verdures', img: 'p-menestra.jpg', kinds: ['kit', 'cuinat'], min: 3, kcal: 210, prot: 8, tags: ['veggie', 'rapid'], extra: 0, origin: 'Horta de Reus', originKm: 11, pairs: ['ous', 'arros'] },
    { id: 'crema', name: 'Crema de carbassa', img: 'p-crema.jpg', kinds: ['cuinat'], min: 3, kcal: 180, prot: 4, tags: ['veggie', 'rapid'], extra: 0, origin: 'Carbassa del Priorat', originKm: 27, pairs: ['pa', 'formatge', 'fruitsecs'] },
    { id: 'verdures', name: 'Verdures a baixa temperatura', img: 'p-verdures.jpg', kinds: ['cuinat'], min: 4, kcal: 150, prot: 5, tags: ['veggie', 'tupper', 'rapid'], extra: 0, origin: 'Verdures del Baix Camp', originKm: 9, pairs: ['ous', 'arros'] },
    { id: 'hummus-alb', name: 'Hummus d\'albergínia rostida', img: 'p-hummus-alb.jpg', kinds: ['cuinat'], min: 0, kcal: 230, prot: 6, tags: ['veggie', 'rapid', 'berenar'], extra: 0, origin: 'Albergínia de l\'Ebre', originKm: 66, pairs: ['pa', 'pastanaga'] },
    // Plats de la secció de menjar preparat de veritas.es (imatges de la web). Valors nutricionals aproximats per ració.
    { id: 'mandonguilles', name: 'Mandonguilles a la jardinera', img: 'p-mandonguilles.jpg', kinds: ['kit', 'cuinat'], min: 4, kcal: 520, prot: 27, tags: ['tupper'], extra: 1, origin: 'Vedella de pastura', originKm: 112, pairs: ['pa', 'arros'] },
    { id: 'arros-curri', name: 'Arròs amb pollastre al curri', img: 'p-arros-curri.jpg', kinds: ['kit', 'cuinat'], min: 3, kcal: 480, prot: 24, tags: ['tupper', 'rapid'], extra: 0, origin: 'Pollastre de pagès', originKm: 42, pairs: ['enciam'] },
    { id: 'wok', name: 'Pasta al wok amb verdures', img: 'p-wok.jpg', kinds: ['kit', 'cuinat'], min: 3, kcal: 410, prot: 12, tags: ['veggie', 'tupper', 'rapid'], extra: 0, origin: 'Verdures de temporada', originKm: 9, pairs: ['ous'] },
    { id: 'croquetes-bolets', name: 'Croquetes de bolets (8 u.)', img: 'p-croquetes-bolets.jpg', kinds: ['cuinat'], min: 6, kcal: 440, prot: 11, tags: ['veggie', 'rapid'], extra: 0, origin: 'Obrador local', originKm: 12, pairs: ['enciam', 'tomaquet'] },
    { id: 'ensaladilla', name: 'Ensalada russa', img: 'p-ensaladilla.jpg', kinds: ['cuinat'], min: 0, kcal: 380, prot: 10, tags: ['tupper', 'rapid'], extra: 0, origin: 'Ous de pagès', originKm: 31, pairs: ['pa'] },
    { id: 'mussaka', name: 'Mussaka', img: 'p-mussaka.jpg', kinds: ['cuinat'], min: 6, kcal: 560, prot: 26, tags: ['tupper'], extra: 1, origin: 'Albergínia de l\'horta', originKm: 66, pairs: ['enciam', 'pa'] },
    { id: 'basmati', name: 'Arròs basmati amb verdures', img: 'p-basmati.jpg', kinds: ['kit', 'cuinat'], min: 3, kcal: 360, prot: 8, tags: ['veggie', 'tupper', 'rapid'], extra: 0, origin: 'Verdures de l\'horta', originKm: 11, pairs: ['ous', 'alvocat'] },
    { id: 'estofat', name: 'Estofat de vedella', img: 'p-estofat.jpg', kinds: ['kit', 'cuinat'], min: 5, kcal: 540, prot: 32, tags: ['tupper'], extra: 1, origin: 'Vedella de pastura', originKm: 112, pairs: ['pa', 'arros'] },
    { id: 'falafel', name: 'Falàfel (12 u.)', img: 'p-falafel.jpg', kinds: ['kit', 'cuinat'], min: 5, kcal: 470, prot: 17, tags: ['veggie', 'rapid', 'tupper'], extra: 0, origin: 'Cigrons de secà', originKm: 74, pairs: ['tomaquet', 'enciam', 'pastanaga'] },
    { id: 'vega', name: 'Plat vegà complet', img: 'p-vega.jpg', kinds: ['kit', 'cuinat'], min: 3, kcal: 420, prot: 18, tags: ['veggie', 'tupper', 'rapid'], extra: 0, origin: 'Llegums de la zona', originKm: 18, pairs: ['alvocat'] },
    { id: 'mandonguilles-veg', name: 'Mandonguilles vegetals amb espaguetis', img: 'p-mandonguilles-veg.jpg', kinds: ['kit', 'cuinat'], min: 4, kcal: 500, prot: 22, tags: ['veggie', 'tupper'], extra: 0, origin: 'Llegums de la zona', originKm: 18, pairs: ['formatge'] },
    { id: 'amanida-llenties', name: 'Amanida de llenties', img: 'p-amanida-llenties.jpg', kinds: ['cuinat'], min: 0, kcal: 330, prot: 16, tags: ['veggie', 'tupper', 'rapid'], extra: 0, origin: 'Llegums de la zona', originKm: 18, pairs: ['tomaquet', 'pastanaga'] }
  ];

  /* Productors (ficticis, d'exemple). angle = direcció des de Tarragona (0 = nord, sentit horari) */
  const PRODUCERS = {
    baixcamp:   { name: 'Horta del Baix Camp', town: 'Vila-seca', km: 9, angle: 250, what: 'Verdures de temporada', story: 'Cooperativa de pagesos que cullen al matí i porten la verdura a la botiga el mateix dia.', since: 2014 },
    horta:      { name: 'Mas de l\'Horta', town: 'Reus', km: 11, angle: 300, what: 'Verdures i hortalisses', story: 'Família pagesa de tercera generació. Cultiven en ecològic des de fa 15 anys.', since: 2017 },
    obrador:    { name: 'Obrador Veritas Tarragona', town: 'Tarragona', km: 12, angle: 80, what: 'Plats cuinats', story: 'L\'obrador on es cuinen les croquetes i els plats preparats que arriben a la botiga.', since: 2020 },
    ametlla:    { name: 'Ametlles Mas Vell', town: 'Reus', km: 14, angle: 315, what: 'Ametlla i fruita seca', story: 'Ametllers de secà del Baix Camp. Torren la fruita seca al mateix mas.', since: 2016 },
    llegums:    { name: 'Llegums Can Roig', town: 'Valls', km: 18, angle: 350, what: 'Llenties i cigrons', story: 'Recuperen llegums antics de l\'Alt Camp i els cuinen a foc lent.', since: 2019 },
    priorat:    { name: 'Mas de l\'Era', town: 'Falset (Priorat)', km: 27, angle: 285, what: 'Carbassa i hortalisses', story: 'Petit hort de muntanya al Priorat. Collita curta i molt de sabor.', since: 2021 },
    ous:        { name: 'Granja Cal Pagès', town: 'Montblanc', km: 31, angle: 335, what: 'Ous de gallines en llibertat', story: 'Gallines a l\'aire lliure a la Conca de Barberà. Ous recollits cada dia.', since: 2015 },
    penedes:    { name: 'Granja del Penedès', town: 'Vilafranca del Penedès', km: 42, angle: 55, what: 'Pollastre de pagès', story: 'Pollastres criats a terra, amb pinso ecològic de proximitat.', since: 2018 },
    conca:      { name: 'Fruiters de la Conca', town: 'Espluga de Francolí', km: 48, angle: 325, what: 'Poma i pera', story: 'Fruiters al peu de les muntanyes de Prades.', since: 2013 },
    ebre:       { name: 'Horta de l\'Ebre', town: 'Amposta', km: 66, angle: 225, what: 'Albergínia i cítrics', story: 'Hortes del delta. Albergínies a l\'estiu, mandarines a l\'hivern.', since: 2016 },
    urgell:     { name: 'Cooperativa de l\'Urgell', town: 'Tàrrega', km: 74, angle: 5, what: 'Cigrons', story: 'Cigrons de secà de la plana de l\'Urgell.', since: 2012 },
    prepirineu: { name: 'Carns del Baix Cinca', town: 'Fraga (Osca)', km: 112, angle: 290, what: 'Vedella ecològica', story: 'Vedells criats en pastura a la vall del Cinca, a l\'altra banda de la frontera amb Lleida.', since: 2019, ccaa: 'AR' },
    maestrat:   { name: 'Cítrics del Baix Maestrat', town: 'Vinaròs (Castelló)', km: 85, angle: 220, what: 'Mandarina i taronja', story: 'Camps de cítrics al costat del Sénia. Cullen per encàrrec durant tot l\'hivern.', since: 2018, ccaa: 'VC' }
  };
  // Comunitat autònoma on es produeix (no on és la botiga). Per defecte, Catalunya.
  Object.values(PRODUCERS).forEach(p => { if (!p.ccaa) p.ccaa = 'CT'; });

  /* Banderes simplificades de les comunitats autònomes (SVG en línia, proporció 3:2).
     Són versions reduïdes per a una mida de 20 px: sense escuts detallats. */
  const CCAA = {
    CT: 'Catalunya', AR: 'Aragó', VC: 'Comunitat Valenciana', IB: 'Illes Balears', AN: 'Andalusia', GA: 'Galícia',
    MD: 'Comunitat de Madrid', PV: 'País Basc', NC: 'Navarra', CM: 'Castella-la Manxa', CL: 'Castella i Lleó',
    EX: 'Extremadura', MC: 'Regió de Múrcia', RI: 'La Rioja', CB: 'Cantàbria', AS: 'Astúries', CN: 'Canàries'
  };
  function flagSVG(code) {
    const Y = '#FCDD09', R = '#DA121A';
    const bars = (n = 4) => { let s = `<rect width="30" height="20" fill="${Y}"/>`; for (let i = 0; i < n; i++) s += `<rect y="${(2 * i + 1) * 20 / 9}" width="30" height="${20 / 9}" fill="${R}"/>`; return s; };
    const h3 = (a, b, c) => `<rect width="30" height="20" fill="${b}"/><rect width="30" height="6.67" fill="${a}"/><rect y="13.33" width="30" height="6.67" fill="${c}"/>`;
    const v3 = (a, b, c) => `<rect width="10" height="20" fill="${a}"/><rect x="10" width="10" height="20" fill="${b}"/><rect x="20" width="10" height="20" fill="${c}"/>`;
    const body = {
      CT: bars(),
      AR: bars() + '<path d="M4 4h6v6.5c0 2-1.5 3.2-3 3.8-1.5-.6-3-1.8-3-3.8z" fill="#fff" stroke="#8a1c1c" stroke-width=".6"/><path d="M5.6 6h2.8v4.2H5.6z" fill="#DA121A"/>',
      VC: bars() + '<rect width="7" height="20" fill="#0F47AF"/><rect x="7" width="1" height="20" fill="#DA121A"/>',
      IB: bars() + '<rect width="13" height="11.1" fill="#5B2C83"/><path d="M4 9V5h1v1h1V5h1v1h1V5h1v4z" fill="#fff"/>',
      AN: h3('#007A33', '#fff', '#007A33'),
      GA: '<rect width="30" height="20" fill="#fff"/><path d="M0 0L30 20" stroke="#0099CC" stroke-width="4"/>',
      MD: '<rect width="30" height="20" fill="#C8102E"/>' + [[9, 6.5], [15, 6.5], [21, 6.5], [7, 11.5], [12, 11.5], [18, 11.5], [23, 11.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="#fff"/>`).join(''),
      PV: '<rect width="30" height="20" fill="#D52B1E"/><path d="M0 0L30 20M30 0L0 20" stroke="#009B48" stroke-width="2.4"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="2.4"/>',
      NC: '<rect width="30" height="20" fill="#E4002B"/><circle cx="15" cy="10" r="4.2" fill="none" stroke="#FFD100" stroke-width="1.4"/><path d="M15 6v8M11 10h8" stroke="#FFD100" stroke-width=".9"/>',
      CM: '<rect width="15" height="20" fill="#A50034"/><rect x="15" width="15" height="20" fill="#fff"/><path d="M5 13V8h1v1h1V8h1v1h1V8h1v5z" fill="#FFD100"/>',
      CL: '<rect width="30" height="20" fill="#fff"/><rect width="15" height="10" fill="#A50034"/><rect x="15" y="10" width="15" height="10" fill="#A50034"/><circle cx="22.5" cy="5" r="2.2" fill="#6A1B9A"/><circle cx="7.5" cy="15" r="2.2" fill="#6A1B9A"/>',
      EX: h3('#007A33', '#fff', '#101820'),
      MC: '<rect width="30" height="20" fill="#9B1B30"/>' + [[3, 2.5], [8, 2.5], [3, 7], [8, 7]].map(([x, y]) => `<rect x="${x}" y="${y}" width="3" height="3" fill="#FFD100"/>`).join(''),
      RI: '<rect width="30" height="5" fill="#D52B1E"/><rect y="5" width="30" height="5" fill="#fff"/><rect y="10" width="30" height="5" fill="#009B48"/><rect y="15" width="30" height="5" fill="#FFD100"/>',
      CB: '<rect width="30" height="10" fill="#fff"/><rect y="10" width="30" height="10" fill="#D52B1E"/>',
      AS: '<rect width="30" height="20" fill="#0066CC"/><path d="M13 4h4v4h4v3h-4v6h-4v-6H9V8h4z" fill="#FFD100"/>',
      CN: v3('#fff', '#0768A9', '#FFCC00')
    }[code];
    if (!body) return '';
    return `<svg class="flag" viewBox="0 0 30 20" width="21" height="14" aria-hidden="true" focusable="false"><g>${body}</g><rect width="30" height="20" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="1"/></svg>`;
  }
  // Etiqueta d'origen: on es produeix, amb la bandera de la comunitat
  const originChip = (code, extra = '') => CCAA[code]
    ? `<span class="origin${extra}" title="Produït a ${CCAA[code]}">${flagSVG(code)}<span>${CCAA[code]}</span></span>` : '';
  const DISH_PRODUCER = { llenties: 'llegums', canelons: 'penedes', hummus: 'urgell', croquetes: 'obrador', seitan: 'ametlla', macarrons: 'prepirineu', quinoa: 'baixcamp', truita: 'ous', menestra: 'horta', crema: 'priorat', verdures: 'baixcamp', 'hummus-alb': 'ebre',
    mandonguilles: 'prepirineu', 'arros-curri': 'penedes', wok: 'baixcamp', 'croquetes-bolets': 'obrador', ensaladilla: 'ous', mussaka: 'ebre',
    basmati: 'horta', estofat: 'prepirineu', falafel: 'urgell', vega: 'llegums', 'mandonguilles-veg': 'llegums', 'amanida-llenties': 'llegums' };
  DISHES.forEach(d => { d.producer = DISH_PRODUCER[d.id]; d.originKm = PRODUCERS[d.producer].km; });

  // Nivells de proximitat. "Km 0" segueix el criteri habitual de menys de 100 km.
  // relocated = la persona és lluny del Camp de Tarragona i els productors s'han situat al seu voltant
  let relocated = false;
  function tier(k) {
    if (k <= 30) return relocated
      ? { id: 'camp', short: 'De la comarca', long: 'De la teva comarca (≤ 30 km)' }
      : { id: 'camp', short: 'Del Camp', long: 'Del Camp de Tarragona (≤ 30 km)' };
    if (k <= 100) return { id: 'km0', short: 'Km 0', long: 'Km 0 (≤ 100 km)' };
    return { id: 'cat', short: '+100 km', long: 'A més de 100 km' };
  }
  // Inicials fixades on les automàtiques es repetirien
  const INITIALS_OVERRIDE = { 'Carns del Baix Cinca': 'BC', 'Cítrics del Baix Maestrat': 'BM', 'Horta del Baix Camp': 'HB', "Horta de l'Ebre": 'HE' };
  const initials = n => INITIALS_OVERRIDE[n] || n.replace(/^(Mas de l'|Mas |Granja |Horta de l'|Horta del |Cooperativa de l'|Llegums |Ametlles |Obrador |Fruiters de la |Vedella del )/, '').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

  const SNACKS = [
    { id: 's-mandarina', name: 'Mandarines del Maestrat', img: 'p-mandarina.jpg', price: 1.6, originKm: 85, producer: 'maestrat' },
    { id: 's-poma', name: 'Pomes golden', img: 'p-poma.jpg', price: 1.9, originKm: 48, producer: 'conca' },
    { id: 's-fruitsecs', name: 'Fruita seca torrada', img: 'p-fruitsecs.jpg', price: 3.2, originKm: 14, producer: 'ametlla' },
    { id: 's-kiwi', name: 'Kiwi', img: 'p-kiwi.jpg', price: 2.4, originKm: 120 }
  ];

  const FRIDGE = [
    { id: 'ous', name: 'Ous', img: 'p-ous.jpg' },
    { id: 'alvocat', name: 'Alvocat', img: 'p-alvocat.jpg' },
    { id: 'poma', name: 'Poma', img: 'p-poma.jpg' },
    { id: 'platan', name: 'Plàtan', img: 'p-platan.jpg' },
    { id: 'mandarina', name: 'Mandarina', img: 'p-mandarina.jpg' },
    { id: 'kiwi', name: 'Kiwi', img: 'p-kiwi.jpg' },
    { id: 'civada', name: 'Beguda de civada', img: 'p-civada.jpg' },
    { id: 'fruitsecs', name: 'Fruita seca', img: 'p-fruitsecs.jpg' },
    { id: 'pa', name: 'Pa' },
    { id: 'formatge', name: 'Formatge' },
    { id: 'tomaquet', name: 'Tomàquet' },
    { id: 'enciam', name: 'Enciam' },
    { id: 'pastanaga', name: 'Pastanaga' },
    { id: 'arros', name: 'Arròs' }
  ];

  const DAYS = [
    ['dl', 'Dl', 'Dilluns'], ['dt', 'Dt', 'Dimarts'], ['dc', 'Dc', 'Dimecres'], ['dj', 'Dj', 'Dijous'],
    ['dv', 'Dv', 'Divendres'], ['ds', 'Ds', 'Dissabte'], ['dg', 'Dg', 'Diumenge']
  ];

  /* Preu per àpat (plat principal + acompanyament, ~400 g) segons la freqüència de pagament.
     Referència (veritas.es, des. 2026): un plat preparat Veritas de 250 g val 4,25-6 € a la botiga,
     un pack de croquetes per a un sopar s'acosta als 8 €, i un kit Kookit costa des de 7 €/ració.
     Aquí l'àpat és complet (plat + acompanyament), ja fet, i inclou la preparació a la botiga. */
  const FREQ = {
    setmanal:   { label: 'setmanal', perRation: 11.9, weeks: 1, note: 'sense permanència' },
    mensual:    { label: 'mensual', perRation: 10.9, weeks: 4, note: 'el més triat' },
    trimestral: { label: 'trimestral', perRation: 9.9, weeks: 12, note: 'millor preu' }
  };
  // Com més àpats a la setmana, una mica més barat cada àpat
  const MEAL_ADJ = { 5: 0, 7: -0.4, 10: -0.8 };
  const perRationFor = (freq, meals) => FREQ[freq].perRation + (MEAL_ADJ[meals] || 0);
  // Entrega: es paga per cada viatge (un al dia, de dilluns a divendres), només al pla setmanal
  const DELIVERY_FEE = 2.99;
  const deliveriesFor = meals => Math.min(meals, 5);
  const MAX_DISC = 0.20;          // els descomptes se sumen, però mai passen del 20%
  const STUDENT_DISC = 0.10;
  const FRIEND_DISC = 0.10;
  const FLAT_DISC = 0.10; // pack pis (3+ persones del mateix pis)

  /* ---------------- Formats: kit per cuinar / ja cuinat (còpia de assets/js/kinds.js) ---------------- */
  /* KINDS:BEGIN */
  const KINDS = ['kit', 'cuinat'];
  const KIT_MIN = 15;   // minuts per cuinar un kit
  const KIT_OFF = 2;    // euros menys per àpat quan és un kit
  const DAY_KEYS = ['dl', 'dt', 'dc', 'dj', 'dv', 'ds', 'dg'];
  const KIND_LABEL = { kit: 'Kit per cuinar', cuinat: 'Ja cuinat' };
  const supportedKinds = d => {
    const ok = d && Array.isArray(d.kinds) ? d.kinds.filter(k => KINDS.includes(k)) : [];
    return ok.length ? ok : ['cuinat'];
  };
  const pickKind = (d, kind) => { const ok = supportedKinds(d); return ok.includes(kind) ? kind : ok[0]; };
  // Deixa state.kinds alineat amb state.week (mateix nombre d'elements per dia) i amb formats vàlids
  function normalizeKinds(st, dishOf) {
    if (!st.week || typeof st.week !== 'object') st.week = {};
    if (!st.kinds || typeof st.kinds !== 'object') st.kinds = {};
    if (!KINDS.includes(st.kindDefault)) st.kindDefault = 'cuinat';
    const days = new Set([...DAY_KEYS, ...Object.keys(st.week), ...Object.keys(st.kinds)]);
    for (const day of days) {
      if (!Array.isArray(st.week[day])) st.week[day] = [];
      const old = Array.isArray(st.kinds[day]) ? st.kinds[day] : [];
      st.kinds[day] = st.week[day].map((id, i) => pickKind(dishOf(id), old[i] || st.kindDefault));
    }
    return st;
  }
  const kindAt = (st, day, i, dishOf) => pickKind(dishOf(st.week[day][i]), (st.kinds[day] || [])[i] || st.kindDefault);
  function addDish(st, day, id, kind, dishOf) {
    const k = pickKind(dishOf(id), kind || st.kindDefault);
    st.week[day].push(id);
    st.kinds[day].push(k);
    return k;
  }
  function removeDish(st, day, i) {
    if (!Number.isInteger(i) || i < 0 || i >= st.week[day].length) return false;
    st.week[day].splice(i, 1);
    st.kinds[day].splice(i, 1);
    return true;
  }
  function setKind(st, day, i, kind, dishOf) {
    if (!Number.isInteger(i) || i < 0 || i >= st.week[day].length) return null;
    const k = pickKind(dishOf(st.week[day][i]), kind);
    st.kinds[day][i] = k;
    return k;
  }
  function clearDay(st, day) { st.week[day] = []; st.kinds[day] = []; }
  function countKinds(st, dishOf) {
    const n = { kit: 0, cuinat: 0 };
    for (const day of Object.keys(st.week)) st.week[day].forEach((id, i) => { n[kindAt(st, day, i, dishOf)]++; });
    return n;
  }
  // Kits que compten per al descompte (mai més que els àpats del pla) i euros que s'estalvien per setmana
  function kitSaving(st, dishOf, maxMeals) {
    const kits = Math.min(countKinds(st, dishOf).kit, Number.isFinite(maxMeals) ? maxMeals : Infinity);
    return { kits, off: kits * KIT_OFF };
  }
  /* KINDS:END */
  const dishOfId = id => DISHES.find(d => d.id === id);

  /* ---------------- Estat (localStorage) ---------------- */
  // Perfil buit: cada persona que prova l'app hi posa les seves dades.
  // Es guarda al navegador (localStorage) fins que s'obre /reset.
  const DEFAULT_STATE = {
    name: '', cp: '', loc: null, onboarded: false,
    freq: 'mensual', meals: 5, student: false, flat: false, friendCode: '', refCode: '',
    week: { dl: [], dt: [], dc: [], dj: [], dv: [], ds: [], dg: [] },
    kinds: { dl: [], dt: [], dc: [], dj: [], dv: [], ds: [], dg: [] }, // 'kit' | 'cuinat', alineat amb week
    kindDefault: 'cuinat',
    away: [], fridge: [],
    prefs: { veggie: false, gym: false, quick: false },
    delivery: 'glovo', paused: false,
    createdAt: null
  };
  const KEY = 'veritas-aprop-v2';
  function load() {
    try { return Object.assign(structuredClone(DEFAULT_STATE), JSON.parse(localStorage.getItem(KEY)) || {}); }
    catch (e) { return structuredClone(DEFAULT_STATE); }
  }
  const state = normalizeKinds(load(), dishOfId);
  if (!state.createdAt) { state.createdAt = new Date().toISOString(); }
  if (!state.refCode) { state.refCode = 'VAP' + Math.random().toString(36).slice(2, 7).toUpperCase(); }
  try { localStorage.removeItem('veritas-aprop-v1'); } catch (e) { /* dades antigues */ }
  // Si el navegador bloqueja l'emmagatzematge, l'app continua en memòria
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* sense persistència */ } }
  function save() { persist(); renderHeaderCounts(); }
  save.quiet = persist;
  save.quiet();

  /* ---------------- Productors aproximats a la ubicació ----------------
     Els productors són d'exemple i estan definits al voltant de Tarragona (direcció i km).
     - Si la persona viu a prop de Tarragona, es mantenen i els km es calculen des de casa seva.
     - Si viu lluny, es tornen a situar amb la mateixa direcció i distància al seu voltant,
       i prenen el poble real més proper de la taula de codis postals (i la seva comunitat).
     Tot es calcula al navegador: funciona igual en local i a GitHub Pages. */
  const TGN = { lat: 41.1189, lng: 1.2445 };
  const NEAR_TGN_KM = 40;
  // Prefix del codi postal (província) -> comunitat autònoma
  const CP_CCAA = {
    '01': 'PV', '02': 'CM', '03': 'VC', '04': 'AN', '05': 'CL', '06': 'EX', '07': 'IB', '08': 'CT', '09': 'CL', '10': 'EX',
    '11': 'AN', '12': 'VC', '13': 'CM', '14': 'AN', '15': 'GA', '16': 'CM', '17': 'CT', '18': 'AN', '19': 'CM', '20': 'PV',
    '21': 'AN', '22': 'AR', '23': 'AN', '24': 'CL', '25': 'CT', '26': 'RI', '27': 'GA', '28': 'MD', '29': 'AN', '30': 'MC',
    '31': 'NC', '32': 'GA', '33': 'AS', '34': 'CL', '35': 'CN', '36': 'GA', '37': 'CL', '38': 'CN', '39': 'CB', '40': 'CL',
    '41': 'AN', '42': 'CL', '43': 'CT', '44': 'AR', '45': 'CM', '46': 'VC', '47': 'CL', '48': 'PV', '49': 'CL', '50': 'AR'
  };
  // Nom i història sense topònims, per quan el productor es torna a situar
  const RELOC = {
    baixcamp: { tpl: 'Horta de {t}' },
    obrador: { tpl: 'Obrador de {t}' },
    ametlla: { story: 'Ametllers de secà. Torren la fruita seca al mateix mas.' },
    llegums: { story: 'Recuperen llegums antics de la zona i els cuinen a foc lent.' },
    priorat: { story: 'Petit hort de muntanya. Collita curta i molt de sabor.' },
    ous: { story: 'Gallines a l\'aire lliure. Ous recollits cada dia.' },
    penedes: { tpl: 'Granja de {t}' },
    conca: { tpl: 'Fruiters de {t}', story: 'Fruiters al peu de la muntanya.' },
    ebre: { tpl: 'Horta de {t}', story: 'Hortes de regadiu. Albergínies a l\'estiu, cítrics a l\'hivern.' },
    urgell: { tpl: 'Cooperativa de {t}', story: 'Cigrons de secà de la plana.' },
    prepirineu: { tpl: 'Carns de {t}', story: 'Vedells criats en pastura, amb farratge de la zona.' },
    maestrat: { tpl: 'Cítrics de {t}', story: 'Camps de cítrics. Cullen per encàrrec durant tot l\'hivern.' }
  };
  const BASE_PRODUCERS = Object.fromEntries(Object.entries(PRODUCERS).map(([id, p]) => [id, { ...p }]));
  // Punt a una distància i direcció (0 = nord, sentit horari) des d'un origen
  function destPoint(o, bearing, dKm) {
    const R = 6371, rad = x => x * Math.PI / 180, deg = x => x * 180 / Math.PI;
    const d = dKm / R, b = rad(bearing), la1 = rad(o.lat), lo1 = rad(o.lng);
    const la2 = Math.asin(Math.sin(la1) * Math.cos(d) + Math.cos(la1) * Math.sin(d) * Math.cos(b));
    const lo2 = lo1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la1), Math.cos(d) - Math.sin(la1) * Math.sin(la2));
    return { lat: deg(la2), lng: deg(lo2) };
  }
  function bearing(a, b) {
    const rad = x => x * Math.PI / 180;
    const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
    const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }
  function nearestTown(pt) {
    const t = window.VAP_CP || {};
    let best = null, bestD = Infinity;
    for (const cp in t) {
      const r = t[cp], d = (r[0] - pt.lat) ** 2 + ((r[1] - pt.lng) * Math.cos(pt.lat * Math.PI / 180)) ** 2;
      if (d < bestD) { bestD = d; best = { lat: r[0], lng: r[1], name: titleCase(r[2]).replace(/\s*\([^)]*\)/g, '').trim(), cp }; }
    }
    return best;
  }
  const hasLoc = () => !!(state.loc && isFinite(state.loc.lat) && isFinite(state.loc.lng));
  function placeProducers() {
    for (const [id, b] of Object.entries(BASE_PRODUCERS)) Object.assign(PRODUCERS[id], b);
    relocated = false;
    if (hasLoc()) {
      const loc = state.loc;
      relocated = haversine(loc, TGN) > NEAR_TGN_KM;
      for (const [id, b] of Object.entries(BASE_PRODUCERS)) {
        const p = PRODUCERS[id];
        if (!relocated) {
          const pt = destPoint(TGN, b.angle, b.km);
          p.km = Math.max(1, Math.round(haversine(loc, pt)));
          p.angle = bearing(loc, pt);
          continue;
        }
        const town = nearestTown(destPoint(loc, b.angle, b.km));
        if (!town) continue;
        const rl = RELOC[id] || {};
        p.town = town.name;
        p.km = Math.max(1, Math.round(haversine(loc, town)));
        p.ccaa = CP_CCAA[town.cp.slice(0, 2)] || '';
        if (rl.story) p.story = rl.story;
        if (rl.tpl) {
          p.name = rl.tpl.replace('{t}', town.name);
          INITIALS_OVERRIDE[p.name] = (rl.tpl[0] + town.name[0]).toUpperCase();
        }
      }
    }
    DISHES.forEach(d => { d.originKm = PRODUCERS[d.producer].km; });
    SNACKS.forEach(s => { if (s.producer) s.originKm = PRODUCERS[s.producer].km; });
  }
  placeProducers();
  // Formulari d'adreça perquè la persona situï els productors. onDone s'executa quan ja hi ha ubicació.
  function locationPrompt(host, title, onDone) {
    host.innerHTML = `
      <div class="locprompt">
        <p class="locprompt__t">${esc(title)}</p>
        <p class="muted">Escriu la teva adreça o el codi postal. Els productors d'exemple se situen de manera aproximada al teu voltant.</p>
        <form class="check-cp" id="locPromptForm">
          <label for="locPromptInput" class="skip">Adreça o codi postal</label>
          <input id="locPromptInput" type="text" maxlength="120" placeholder="Carrer, número i poble, o codi postal" autocomplete="street-address">
          <button class="btn btn--primary" type="submit">Comprova</button>
        </form>
        <p class="cp-result" id="locPromptOut" aria-live="polite"></p>
        <button class="pro-link" type="button" id="locPromptGps">Fes servir la meva ubicació</button>
      </div>`;
    bindLocationForm($('#locPromptForm', host), $('#locPromptInput', host), $('#locPromptOut', host), $('#locPromptGps', host), r => {
      if (r && r.known) { placeProducers(); onDone(); }
    });
  }
  // Si una altra pestanya fa el reset, aquesta no ha de tornar a escriure les dades esborrades
  window.addEventListener('storage', e => {
    if (e.key === null || (e.key === KEY && e.newValue === null)) location.replace(P('index'));
  });

  /* ---------------- Helpers ---------------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const eur = n => n.toLocaleString('ca-ES', { style: 'currency', currency: 'EUR' });
  const km = n => n.toLocaleString('ca-ES', { maximumFractionDigits: 1 }) + ' km';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dish = id => DISHES.find(d => d.id === id);

  // Botiga Veritas més propera a la ubicació desada (ignora l'argument antic de codi postal)
  function lookupCP() {
    if (!state.loc) return { known: false };
    const [best] = nearestStores(state.loc, 1);
    if (!best) return { known: false };
    const k = Math.round(best.km * 10) / 10;
    return { known: true, store: best.store, km: k, inRange: k <= MAX_KM };
  }
  function weekCount() { return Object.values(state.week).reduce((a, d) => a + d.length, 0); }

  function toast(msg) {
    let t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ---------------- Icones ---------------- */
  const ICON = {
    pin: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    user: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
    bag: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 8h14l-1 13H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    menu: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    leaf: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 3C9 3 4 9 4 15c0 2 .6 3.6 1.5 5l1.4-1.4C9 12 14 9 18 8c-4 2-8 6-9.6 11.6C9.5 20.5 10.7 21 12 21c6 0 9-6 8-18z"/></svg>',
    clock: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'
  };
  const localBadge = (txt = 'Producte local', soft = false) => `<span class="local${soft ? ' local--soft' : ''}">${ICON.leaf}${esc(txt)}</span>`;

  /* ---------------- Capçalera i peu (Veritas Kooked) ---------------- */
  const NAV = [
    // Ordre del menú lateral. Enllaç actiu amb aria-current.
    ['menu', 'Kits de la setmana'], ['plans', 'Plans'], ['nevera', 'La meva nevera'],
    ['entrega', 'Entrega'], ['productors', 'Productors'], ['compte', 'Compte']
  ];
  const DEADLINE = 'dissabte a les 12 h';
  const sym = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"></use></svg>`;
  const logoHTML = (cls = '') => `<a class="kk-logo${cls}" href="${P('index')}" aria-label="Veritas Kooked, inici">
    <span class="kk-logo__top" aria-hidden="true">veritas</span><span class="kk-logo__word" aria-hidden="true">kooked</span></a>`;

  function renderHeader() {
    const host = $('#site-header');
    if (!host) return;
    const page = document.body.dataset.page;
    const cur = name => (page === name ? 'aria-current="page"' : '');
    host.innerHTML = `
      <a class="skip" href="#main">Salta al contingut</a>
      <div class="kk-header" id="header">
        <div class="kk-header__bar">
          <button class="kk-burger" id="burger" type="button" aria-label="Obre el menú" aria-haspopup="dialog" aria-expanded="false" aria-controls="drawer">${sym('ico-menu')}</button>
          ${logoHTML()}
          <div class="kk-tools">
            <a class="kk-tool hlink" href="${P('entrega')}" id="storeChip" aria-label="La meva botiga">${sym('ico-world')}<span class="hlabel">Botiga</span></a>
            <a class="kk-tool" href="${P('compte')}" aria-label="El meu compte" ${cur('compte')}>${sym('ico-customer-full')}</a>
            <a class="kk-tool" href="${P('menu')}" aria-label="La meva setmana">${sym('ico-cart')}<span class="kk-count" id="weekCount">0</span></a>
          </div>
        </div>
      </div>
      <p class="kk-strip">${ICON.clock}<span>Fes la teva comanda abans del <strong>${DEADLINE}</strong> i rep-la la setmana següent</span></p>
      <div class="kk-drawer-bg" id="drawerBg"></div>
      <div class="kk-drawer" id="drawer" role="dialog" aria-modal="true" aria-label="Menú">
        <div class="kk-drawer__top">${logoHTML(' kk-logo--drawer')}<button type="button" id="drawerClose" aria-label="Tanca el menú">${sym('ico-close')}</button></div>
        <nav class="kk-drawer__nav" aria-label="Principal">
          <ul>${NAV.map(([name, label]) => `<li><a href="${P(name)}" ${cur(name)}>${label}</a></li>`).join('')}</ul>
          <a class="kk-btn kk-btn--green kk-drawer__cta" href="${P('plans')}">Comença ara</a>
          <a class="kk-drawer__login" href="${P('compte')}">Iniciar sessió</a>
        </nav>
      </div>`;

    // Menú lateral
    const burger = $('#burger'), drawer = $('#drawer'), bg = $('#drawerBg');
    const toggle = open => {
      drawer.classList.toggle('open', open);
      bg.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', open);
      document.body.classList.toggle('no-scroll', open);
      if (open) $('#drawerClose').focus(); else burger.focus();
    };
    burger.addEventListener('click', () => toggle(true));
    $('#drawerClose').addEventListener('click', () => toggle(false));
    bg.addEventListener('click', () => toggle(false));
    drawer.addEventListener('click', e => { if (e.target.closest('a')) toggle(false); });
    document.addEventListener('keydown', e => {
      if (!drawer.classList.contains('open')) return;
      if (e.key === 'Escape') { toggle(false); return; }
      if (e.key === 'Tab') { // el focus no surt del menú mentre és obert
        const f = $$('a[href], button', drawer);
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    // Comportament sticky: la capçalera s'amaga en baixar i torna en pujar
    const header = $('#header');
    let lastY = window.scrollY;
    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      header.classList.toggle('scrolled', y > 40);
      header.classList.toggle('is-hidden', y > lastY && y > header.offsetHeight + 40 && !drawer.classList.contains('open') && !header.contains(document.activeElement));
      lastY = y;
    }, { passive: true });
    // Si el focus del teclat entra a la capçalera, es torna a mostrar
    header.addEventListener('focusin', () => header.classList.remove('is-hidden'));

    renderHeaderCounts();
  }

  function renderHeaderCounts() {
    const c = $('#weekCount');
    if (c) { c.textContent = weekCount(); c.hidden = weekCount() === 0; }
    const chip = $('#storeChip');
    if (chip) {
      const r = lookupCP(state.cp);
      const lbl = $('.hlabel', chip);
      if (lbl) lbl.textContent = r.inRange ? km(r.km) : 'Botiga';
      chip.title = r.inRange ? `${r.store.name} · ${km(r.km)}` : 'Tria la teva botiga';
    }
  }

  function renderFooter() {
    const host = $('#site-footer');
    if (!host) return;
    const dead = '<a href="#" onclick="return false">';
    host.innerHTML = `
      <footer class="kk-footer">
        <div class="kk-footer__in">
          <div class="kk-footer__cols">
            <nav class="kk-footer__col kk-footer__col--main" aria-label="Veritas Kooked">
              <a href="${P('menu')}">Kits de la setmana</a><a href="${P('plans')}">Com funciona</a><a href="${P('compte')}">El meu compte</a>
            </nav>
            <div class="kk-footer__col">
              <h2 class="kk-footer__h">Ajuda i contacte</h2>
              <ul>
                <li>${dead}Preguntes freqüents</a></li>
                <li><a href="${P('entrega')}">Zones de servei</a></li>
                <li>hola@exemple.cat</li><li>(+34) 900 000 000</li><li>Dl–dv, de 9 a 20 h</li>
              </ul>
            </div>
            <div class="kk-footer__col">
              <h2 class="kk-footer__h">Termes i condicions</h2>
              <ul><li>${dead}Política de privacitat</a></li><li>${dead}Cookies</a></li><li>${dead}Avís legal</a></li></ul>
            </div>
            <div class="kk-footer__brand">
              ${logoHTML(' kk-logo--footer')}
              <div class="kk-footer__social">
                <a href="#" onclick="return false" aria-label="Facebook">${sym('ico-social-facebook')}</a>
                <a href="#" onclick="return false" aria-label="Instagram">${sym('ico-social-instagram')}</a>
                <a href="#" onclick="return false" aria-label="LinkedIn">${sym('ico-social-linkedin')}</a>
                <a href="#" onclick="return false" aria-label="YouTube">${sym('ico-social-youtube')}</a>
                <a href="#" onclick="return false" aria-label="TikTok">${sym('ico-social-tiktok')}</a>
              </div>
            </div>
          </div>
          <div class="kk-footer__bottom">
            <p class="kk-footer__copy">© prototip acadèmic, no és un servei de Veritas. Productors, preus i distàncies d'exemple. <a class="footer__reset" href="${P('reset')}">Esborra les meves dades</a></p>
            <div class="kk-footer__pay"><img src="${IMG}pro/ico-secure-visa.svg" alt="Visa" width="44" height="28"><img src="${IMG}pro/ico-secure-mastercard.svg" alt="Mastercard" width="44" height="28"></div>
          </div>
        </div>
      </footer>`;
  }

  /* ---------------- Producte local: segell, productor i camí ---------------- */
  const sealHTML = (k, extra = '') => {
    const t = tier(k);
    return `<span class="seal seal--${t.id}${extra}" title="${esc(t.long)}">${ICON.leaf}<b>${t.short}</b><span>${km(k)}</span></span>`;
  };
  const avatar = (pid, size = '') => `<span class="pavatar pavatar--${tier(PRODUCERS[pid].km).id}${size}" aria-hidden="true">${initials(PRODUCERS[pid].name)}</span>`;
  const producerBtn = pid => {
    const p = PRODUCERS[pid];
    return `<button type="button" class="pbtn" data-producer="${pid}" aria-label="Coneix ${esc(p.name)}, ${esc(p.town)}">
      ${avatar(pid)}<span><b>${esc(p.name)}</b><small>${flagSVG(p.ccaa)}${esc(p.town)} · ${km(p.km)}</small></span>${sym('ico-arrow-right', 'ico ico--sm')}</button>`;
  };
  function routeHTML(pid) {
    const p = PRODUCERS[pid];
    const r = lookupCP(state.cp);
    const store = r.inRange ? r.store.name : 'La teva botiga Veritas';
    const last = r.inRange ? km(r.km) : `≤ ${MAX_KM} km`;
    return `<ol class="route" aria-label="Camí del producte">
      <li><span class="route__dot">${sym('ico-fresh', 'ico ico--sm')}</span><b>${esc(p.name)}</b><small>${esc(p.town)}</small>${originChip(p.ccaa)}</li>
      <li class="route__leg"><span>${km(p.km)}</span></li>
      <li><span class="route__dot">${sym('ico-shop', 'ico ico--sm')}</span><b>${esc(store)}</b><small>Allà es prepara el plat</small></li>
      <li class="route__leg"><span>${last}</span></li>
      <li><span class="route__dot">${sym('ico-user', 'ico ico--sm')}</span><b>Casa teva</b><small>Cap a les 21 h</small></li>
    </ol>`;
  }
  function openProducer(pid) {
    const p = PRODUCERS[pid];
    if (!p) return;
    let dlg = $('#producerDlg');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'producerDlg';
      dlg.className = 'pdlg';
      dlg.setAttribute('aria-labelledby', 'pdlgTitle');
      document.body.appendChild(dlg);
      dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
    }
    const dishes = DISHES.filter(d => d.producer === pid);
    const t = tier(p.km);
    dlg.innerHTML = `
      <div class="pdlg__head">
        ${avatar(pid, ' pavatar--lg')}
        <div><p class="pdlg__eyebrow">${esc(p.what)}</p><h2 id="pdlgTitle">${esc(p.name)}</h2><p class="muted" style="margin:0">${esc(p.town)} · treballa amb Veritas des del ${p.since}</p><p style="margin:6px 0 0">${originChip(p.ccaa)}</p></div>
        <button type="button" class="pdlg__close" data-close aria-label="Tanca">${sym('ico-close')}</button>
      </div>
      <div class="pdlg__body">
        ${sealHTML(p.km, ' seal--lg')} <span class="muted" style="font-size:.875rem">${esc(t.long)}</span>
        <p style="margin-top:14px">${esc(p.story)}</p>
        <h3>El camí fins al teu plat</h3>
        ${routeHTML(pid)}
        ${dishes.length ? `<h3>Plats amb els seus productes</h3><ul class="pdlg__dishes">${dishes.map(d => `<li><img src="${IMG}${d.img}" alt=""><span>${esc(d.name)}</span></li>`).join('')}</ul>` : ''}
        <p class="muted" style="font-size:.75rem;margin:16px 0 0">Productor d'exemple, només per al prototip.</p>
      </div>
      <div class="pdlg__foot">
        <a class="btn btn--ghost btn--sm" href="${P('productors')}#${pid}">Veure tots els productors</a>
        ${dishes.length ? `<a class="btn btn--primary btn--sm" href="${P('menu')}?q=${encodeURIComponent(p.name)}">Tria un plat seu</a>` : ''}
      </div>`;
    dlg.showModal();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-producer]');
    if (b) { e.preventDefault(); openProducer(b.dataset.producer); }
  });
  // Productors únics de la setmana triada
  const weekProducers = () => [...new Set(Object.values(state.week).flat().map(id => dish(id)?.producer).filter(Boolean))];

  function producerCard(pid) {
    const p = PRODUCERS[pid];
    const n = DISHES.filter(d => d.producer === pid).length;
    return `<article class="pcard" id="${pid}">
      <div class="pcard__head">${avatar(pid, ' pavatar--lg')}${sealHTML(p.km)}</div>
      <h3>${esc(p.name)}</h3>
      <p class="pcard__town">${sym('ico-shop', 'ico ico--sm')} ${esc(p.town)}</p>
      <p class="pcard__origin">${originChip(p.ccaa)}</p>
      <p class="pcard__what">${esc(p.what)}</p>
      <div class="pcard__foot"><span class="muted">${n ? n + (n > 1 ? ' plats' : ' plat') + ' al menú' : 'Berenars'}</span>
        <button type="button" class="btn btn--ghost btn--sm" data-producer="${pid}">Coneix-los</button></div>
    </article>`;
  }

  /* =================================================
     PÀGINA: PRODUCTORS
     ================================================= */
  function initProducers() {
    // Sense ubicació no es pot fer l'aproximació: primer es demana l'adreça
    const gate = $('#prodLoc');
    if (!hasLoc()) {
      $$('main > section').forEach(s => { if (!s.contains(gate)) s.hidden = true; });
      if (gate) { gate.closest('section').hidden = false; locationPrompt(gate, 'On vius? Et mostrem qui faria els teus plats', () => location.reload()); }
      return;
    }
    if (gate) gate.closest('section').hidden = true;
    if (relocated) {
      const set = (id, txt) => { const el = $('#' + id); if (el) el.textContent = txt; };
      set('tierCampName', 'De la comarca');
      set('tierCampChip', 'De la comarca');
      set('tierCampText', 'Productors de la teva comarca, a menys de 30 km de casa teva.');
      set('tierKm0Text', 'El criteri habitual de km 0: menys de 100 km de casa teva.');
    }
    // Mapa de cercles: 30 km i 100 km al voltant de casa
    const map = $('#ringMap');
    const R = 150, scale = k => Math.sqrt(k / 100) * R; // escala amb arrel perquè els propers no s'amunteguin
    const ids = Object.keys(PRODUCERS);
    map.innerHTML = `
      <svg viewBox="-170 -170 340 340" role="img" aria-labelledby="ringTitle">
        <title id="ringTitle">Mapa dels productors segons la distància a casa teva</title>
        <circle r="${scale(100)}" class="ring ring--km0"/><circle r="${scale(30)}" class="ring ring--camp"/><circle r="${scale(MAX_KM)}" class="ring ring--home"/>
        <text y="${scale(100) - 8}" class="ring__lbl">100 km · Km 0</text>
        <text y="${scale(30) - 8}" class="ring__lbl">30 km · ${tier(1).short}</text>
        ${ids.map(id => {
          const p = PRODUCERS[id], a = (p.angle - 90) * Math.PI / 180, r = scale(p.km);
          const x = (Math.cos(a) * r).toFixed(1), y = (Math.sin(a) * r).toFixed(1);
          return `<g class="mdot mdot--${tier(p.km).id}" data-producer="${id}" tabindex="0" role="button" aria-label="${esc(p.name)}, ${esc(p.town)}, ${p.km} km">
            <circle cx="${x}" cy="${y}" r="9"/><text x="${x}" y="${y}" dy="3.5">${initials(p.name)}</text></g>`;
        }).join('')}
        <g class="mcenter"><circle r="6"/><text y="20">Casa teva</text></g>
      </svg>`;
    map.addEventListener('keydown', e => {
      const g = e.target.closest('[data-producer]');
      if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openProducer(g.dataset.producer); }
    });

    const grid = $('#producerGrid');
    let active = 'all';
    const render = () => {
      const list = ids.filter(id => active === 'all' || tier(PRODUCERS[id].km).id === active).sort((a, b) => PRODUCERS[a].km - PRODUCERS[b].km);
      grid.innerHTML = list.map(producerCard).join('');
    };
    $('#tierFilter').addEventListener('click', e => {
      const b = e.target.closest('[data-tier]'); if (!b) return;
      active = b.dataset.tier;
      $$('#tierFilter [data-tier]').forEach(x => x.setAttribute('aria-pressed', x === b));
      render();
    });
    const counts = { camp: 0, km0: 0, cat: 0 };
    ids.forEach(id => counts[tier(PRODUCERS[id].km).id]++);
    $('#countCamp').textContent = counts.camp;
    $('#countKm0').textContent = counts.camp + counts.km0;
    $('#countAll').textContent = ids.length;
    render();
    if (location.hash && PRODUCERS[location.hash.slice(1)]) setTimeout(() => openProducer(location.hash.slice(1)), 300);
  }

  /* ---------------- Targeta de plat ---------------- */
  const kindBadge = k => `<span class="kk-badge kk-badge--${k}">${KIND_LABEL[k]}</span>`;
  const kindTime = (d, k) => (k === 'kit' ? `${KIT_MIN} min` : d.min === 0 ? 'llest' : d.min + ' min');
  function dishCard(d, opts = {}) {
    const r = lookupCP(state.cp);
    const deliveryKm = r.inRange ? km(r.km) : `≤ ${MAX_KM} km`;
    const kind = pickKind(d, opts.kind || state.kindDefault);
    const canKit = supportedKinds(d).includes('kit');
    const toggle = opts.kindToggle ? `<div class="kk-kind" role="group" aria-label="Format de ${esc(d.name)}">${KINDS.map(k => `<button type="button" data-kind="${k}" data-dish="${d.id}" aria-pressed="${k === kind}"${supportedKinds(d).includes(k) ? '' : ' disabled'}>${KIND_LABEL[k]}</button>`).join('')}</div>` : '';
    return `
      <article class="dish" data-format="${kind}">
        <div class="dish__img">
          ${kindBadge(kind)}
          ${sealHTML(d.originKm, ' seal--float')}
          ${originChip(PRODUCERS[d.producer].ccaa, ' origin--float')}
          <img src="${IMG}${d.img}" alt="${esc(d.name)}" loading="lazy">
        </div>
        <div class="dish__body">
          <div class="dish__name">${esc(d.name)}</div>
          <div class="dish__meta">
            <span class="tag">${kindTime(d, kind)}</span>
            <span class="tag">${d.prot} g proteïna</span>
            ${d.tags.includes('veggie') ? '<span class="tag">veggie</span>' : ''}
            ${d.tags.includes('tupper') ? '<span class="tag">tupper</span>' : ''}
          </div>
          ${producerBtn(d.producer)}
          ${toggle}
          <div class="dish__deliver">${sym('ico-truck', 'ico ico--sm')} ${kind === 'kit' ? 'Kit amb recepta impresa' : 'Cuinat a Lliçà d\'Amunt'}, arriba des de la botiga a ${deliveryKm}</div>
          <div class="dish__foot">
            <span class="price">${d.extra ? '+' + eur(d.extra) : 'Inclòs'}${kind === 'kit' ? ` <small class="kk-save">−${eur(KIT_OFF)} amb kit</small>` : ''}</span>
            ${opts.action || ''}
          </div>
        </div>
      </article>`;
  }

  /* ---------------- Ubicació: adreça, codi postal o GPS per trobar la botiga més propera ---------------- */
  function coverageHTML(r) {
    if (!r.known) return { ok: false, html: 'No hem trobat aquesta adreça.' };
    if (!r.inRange) return { ok: false, html: `La botiga Veritas més propera és <b>${esc(r.store.name)}</b>, a ${km(r.km)}. Només servim fins a ${MAX_KM} km, perquè el producte arribi fresc i de proximitat.` };
    return { ok: true, html: `Et serveix <b>${esc(r.store.name)}</b>, a ${km(r.km)} en línia recta.` };
  }
  /* ---- Adreça o codi postal: camp amb autocompletat (patró ARIA combobox) ----
     Les funcions pures (parsejar Photon, etiqueta, detecció de CP) són a assets/js/address.js (window.VAP_ADDR).
     Si aquest fitxer no s'ha carregat, el camp continua funcionant només amb codi postal. */
  const ADDR = window.VAP_ADDR || {
    MIN_CHARS: 4, DEBOUNCE_MS: 350, noRemote: true,
    isPostalCode: s => typeof s === 'string' && /^\d{5}$/.test(s.trim()),
    parsePhoton: () => [], photonUrl: () => '', parseNominatim: () => [], nominatimUrl: () => '',
    queryVariants: s => [s], normalizeQuery: s => s, townCandidates: () => [],
    extractPostal: s => { const m = typeof s === 'string' && s.match(/(?:^|\D)(\d{5})(?!\d)/); return m ? m[1] : ''; },
    fold: s => String(s || '').toLowerCase().trim()
  };
  const ADDR_ERROR = 'No hem pogut buscar l\'adreça. Prova amb el codi postal.';
  const ADDR_NOTFOUND = 'No hem trobat aquesta adreça. Prova amb el codi postal.';
  const ADDR_TIMEOUT_MS = 8000;

  // Desa la ubicació triada i la mostra al camp (l'etiqueta, no el codi)
  function commitLocation(item) {
    state.loc = { lat: round4(item.lat), lng: round4(item.lng), label: item.label };
    state.cp = item.postcode || '';
    save();
  }
  // Text -> ubicació: codi postal (taula local, sense xarxa) o primer suggeriment de Photon
  const postalItem = async cp => {
    const loc = await geocodePostal(cp);
    return loc ? { lat: loc.lat, lng: loc.lng, label: loc.label, postcode: cp } : null;
  };
  // Poble -> coordenades, amb la mateixa taula local (es construeix la primera vegada que cal)
  let townIdx = null;
  function townIndex() {
    if (townIdx) return townIdx;
    townIdx = new Map();
    const t = window.VAP_CP || {};
    for (const cp of Object.keys(t)) { const k = ADDR.fold(t[cp][2]); if (k && !townIdx.has(k)) townIdx.set(k, [t[cp][0], t[cp][1], cp]); }
    return townIdx;
  }
  // Últim recurs, sense xarxa: el codi postal o el poble que hi hagi dins de l'adreça
  function localItem(text) {
    const label = ADDR.normalizeQuery(text) || text;
    const cp = ADDR.extractPostal(text);
    const row = cp && (window.VAP_CP || {})[cp];
    if (row) return { lat: row[0], lng: row[1], label, postcode: cp, approx: true };
    const idx = townIndex();
    for (const cand of ADDR.townCandidates(text)) {
      const hit = idx.get(ADDR.fold(cand));
      if (hit) return { lat: hit[0], lng: hit[1], label, postcode: hit[2], approx: true };
    }
    return null;
  }
  // Si l'adreça porta codi postal, millor el resultat que hi coincideix
  function bestMatch(found, text) {
    const cp = ADDR.extractPostal(text);
    return (cp && found.find(f => f.postcode === cp)) || found[0];
  }

  /* opts: { onPick(item), onError(msg), onClear() }. Retorna { resolve(), pick(item), sync(), close() } */
  function addressCombo(input, opts = {}) {
    const onPick = opts.onPick || (() => {}), onError = opts.onError || (() => {}), onClear = opts.onClear || (() => {});
    const uid = (input.id || 'addr') + '-list';
    input.type = 'text';
    input.setAttribute('inputmode', 'text');
    input.maxLength = 120;
    input.placeholder = 'Carrer, número i poble, o codi postal';
    input.setAttribute('autocomplete', 'street-address');
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('spellcheck', 'false');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', uid);
    input.setAttribute('aria-haspopup', 'listbox');

    const wrap = document.createElement('span');
    wrap.className = 'addr-wrap';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    const list = document.createElement('ul');
    list.id = uid; list.className = 'addr-list'; list.setAttribute('role', 'listbox'); list.hidden = true;
    list.setAttribute('aria-label', 'Adreces suggerides');
    const live = document.createElement('span');
    live.className = 'addr-sr'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
    wrap.append(list, live);

    let items = [], active = -1, timer = null, ctrl = null, seq = 0, last = null;

    const cancel = () => {
      clearTimeout(timer); timer = null; seq++;
      if (ctrl) { try { ctrl.abort(); } catch (e) { /* ja cancel·lada */ } ctrl = null; }
    };
    const close = () => {
      items = []; active = -1; list.hidden = true; list.textContent = '';
      input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant');
    };
    const setActive = i => {
      active = i;
      [...list.children].forEach((li, k) => {
        const on = k === i;
        li.setAttribute('aria-selected', on ? 'true' : 'false');
        li.classList.toggle('addr-opt--active', on);
        if (on) { input.setAttribute('aria-activedescendant', li.id); if (li.scrollIntoView) li.scrollIntoView({ block: 'nearest' }); }
      });
      if (i < 0) input.removeAttribute('aria-activedescendant');
    };
    const render = found => {
      items = found; active = -1; list.textContent = '';
      if (!found.length) { close(); live.textContent = 'Cap suggeriment'; return; }
      found.forEach((it, k) => {
        const li = document.createElement('li');
        li.id = uid + '-' + k; li.className = 'addr-opt'; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false');
        const cut = it.label.indexOf(',');
        const main = document.createElement('span'); main.className = 'addr-opt__main';
        main.textContent = cut > 0 ? it.label.slice(0, cut) : it.label;
        li.appendChild(main);
        if (cut > 0) { const sub = document.createElement('span'); sub.className = 'addr-opt__sub'; sub.textContent = it.label.slice(cut + 1).trim(); li.appendChild(sub); }
        li.addEventListener('mousedown', e => e.preventDefault()); // no treguis el focus del camp
        li.addEventListener('click', () => pick(it));
        list.appendChild(li);
      });
      list.hidden = false; input.setAttribute('aria-expanded', 'true');
      live.textContent = found.length === 1 ? '1 suggeriment' : found.length + ' suggeriments';
    };

    // Una petició; null si una altra més nova l'ha substituïda. Llança si falla la xarxa.
    async function fetchOne(url, parse, my) {
      const c = typeof AbortController === 'function' ? new AbortController() : null;
      ctrl = c;
      let timedOut = false;
      const t = c ? setTimeout(() => { timedOut = true; c.abort(); }, ADDR_TIMEOUT_MS) : null;
      try {
        const res = await fetch(url, c ? { signal: c.signal } : {});
        if (!res.ok) throw new Error('http ' + res.status);
        const found = parse(await res.json());
        return my === seq ? found : null;      // ha arribat una resposta antiga
      } catch (err) {
        if (my !== seq || (err && err.name === 'AbortError' && !timedOut)) return null;
        throw err;
      } finally { if (t) clearTimeout(t); if (ctrl === c) ctrl = null; }
    }
    /* Busca l'adreça provant variants del text (tal qual, netejat, sense pis ni país, sense número).
       deep: també prova Nominatim. Retorna [] si cap cercador troba res, null si s'ha cancel·lat,
       i llança només si tots els cercadors han fallat per xarxa. */
    async function fetchItems(text, deep) {
      cancel();
      if (ADDR.noRemote || typeof fetch !== 'function') throw new Error('remote unavailable');
      const my = ++seq;
      const variants = ADDR.queryVariants(text);
      const tries = (deep ? variants : variants.slice(0, 2)).map(v => [ADDR.photonUrl(v), ADDR.parsePhoton]);
      if (deep) tries.push([ADDR.nominatimUrl(ADDR.normalizeQuery(text) || text), ADDR.parseNominatim]);
      let answered = false, lastErr = null;
      for (const [url, parse] of tries) {
        let found;
        try { found = await fetchOne(url, parse, my); } catch (err) { lastErr = err; continue; }
        if (found === null) return null;
        answered = true;
        if (found.length) { last = { text, items: found }; return found; }
      }
      if (!answered) throw lastErr || new Error('no answer');
      last = { text, items: [] };
      return [];
    }

    function pick(item) {
      cancel(); close(); last = null;
      commitLocation(item);
      input.value = item.label;
      onPick(item);
    }
    // Text escrit -> ubicació (o null si no es troba; { invalid: true } si és massa curt). Pot llançar.
    async function resolve() {
      const text = input.value.trim();
      if (state.loc && text && text === state.loc.label) return { lat: state.loc.lat, lng: state.loc.lng, label: state.loc.label, postcode: state.cp || '' };
      if (ADDR.isPostalCode(text)) return postalItem(text);
      if (text.length < ADDR.MIN_CHARS) return { invalid: true };
      if (last && last.text === text && last.items.length) return bestMatch(last.items, text);
      let found = null, netErr = null;
      try { found = await fetchItems(text, true); } catch (err) { netErr = err; }
      if (found && found.length) return bestMatch(found, text);
      // Cap cercador l'ha trobat (o no hi ha xarxa): fem servir el codi postal o el poble de l'adreça
      const local = localItem(text);
      if (local) return local;
      if (netErr) throw netErr;
      return null;
    }

    input.addEventListener('input', () => {
      cancel(); last = null; close(); live.textContent = '';
      onClear();
      const text = input.value.trim();
      if (ADDR.isPostalCode(text) || text.length < ADDR.MIN_CHARS || ADDR.noRemote) return;
      timer = setTimeout(async () => {
        try {
          const found = await fetchItems(text);
          if (found && input.value.trim() === text) render(found);
        } catch (err) { close(); onError(ADDR_ERROR); }
      }, ADDR.DEBOUNCE_MS);
    });
    input.addEventListener('keydown', e => {
      const open = !list.hidden && items.length > 0;
      if (e.key === 'ArrowDown' && open) { e.preventDefault(); setActive((active + 1) % items.length); }
      else if (e.key === 'ArrowUp' && open) { e.preventDefault(); setActive(active <= 0 ? items.length - 1 : active - 1); }
      else if (e.key === 'Enter' && open && active >= 0) { e.preventDefault(); pick(items[active]); }
      else if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); e.stopPropagation(); close(); }
    });
    input.addEventListener('blur', () => setTimeout(close, 120));
    // Mostra la ubicació desada (l'etiqueta) al camp
    const sync = () => { input.value = state.loc && state.loc.label ? state.loc.label : (state.cp || ''); };
    return { resolve, pick, sync, close, cancel };
  }

  function bindLocationForm(form, input, out, gpsBtn, onDone = () => {}) {
    if (!form || !input) return;
    const say = (cls, txt, html) => {
      if (!out) return;
      out.className = 'cp-result' + (cls ? ' ' + cls : '');
      if (html) out.innerHTML = txt; else out.textContent = txt;
    };
    const show = r => { const c = coverageHTML(r); say(c.ok ? 'ok' : 'ko', c.html, true); onDone(r); };
    const label = form.querySelector('label[for="' + input.id + '"]');
    if (label) label.textContent = 'Adreça o codi postal';
    const combo = addressCombo(input, {
      onPick: () => show(lookupCP()),
      onError: msg => say('ko', msg),
      onClear: () => { if (out && out.classList.contains('ko')) say('', ''); }
    });
    combo.sync();
    if (state.loc) show(lookupCP()); else onDone({ known: false });
    let busy = false;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (busy) return;
      busy = true;
      say('', 'Buscant la botiga més propera...');
      try {
        const sel = await combo.resolve();
        if (sel && sel.invalid) { say('ko', 'Escriu una adreça (carrer, número i poble) o un codi postal de 5 xifres.'); return; }
        if (!sel) { say('ko', ADDR_NOTFOUND); onDone({ known: false, notFound: true }); return; }
        combo.pick(sel);
      } catch (err) {
        say('ko', ADDR_ERROR);
        onDone({ known: false, error: true });
      } finally { busy = false; }
    });
    if (gpsBtn) gpsBtn.addEventListener('click', async () => {
      say('', 'Demanant la teva ubicació...');
      try {
        combo.cancel(); combo.close();
        state.loc = await geolocate(); state.cp = ''; save(); combo.sync();
        show(lookupCP());
      } catch (err) {
        say('ko', 'No hem pogut veure on ets. Escriu l\'adreça o el codi postal.');
      }
    });
  }

  /* ---------------- Benvinguda (primera visita) ---------------- */
  function maybeOnboard() {
    if (state.onboarded || document.body.dataset.page === 'reset') return;
    const dlg = document.createElement('dialog');
    dlg.className = 'pdlg onboard';
    dlg.setAttribute('aria-labelledby', 'obTitle');
    dlg.innerHTML = `
      <form method="dialog" class="pdlg__body" id="obForm">
        <p class="pdlg__eyebrow">Hola</p>
        <h2 id="obTitle" style="margin-top:4px">Troba la teva botiga Veritas</h2>
        <p>Només et ho demanem aquesta vegada. Si escrius una adreça, la busquem a OpenStreetMap (amb el servei Photon); el codi postal el resolem dins del teu navegador, sense enviar-lo enlloc. Les dades es guarden només en aquest navegador i les esborres quan vulguis a <a href="${P('reset')}">Esborra les meves dades</a>.</p>
        <div class="field"><label for="obName">Com et dius? (si vols)</label><input id="obName" autocomplete="given-name" maxlength="40"></div>
        <div class="field"><label for="obCp">Adreça o codi postal</label><input id="obCp" type="text" maxlength="120" autocomplete="street-address" placeholder="Carrer, número i poble, o codi postal"></div>
        <label class="checkline"><input type="checkbox" id="obStudent"> <span>Sóc estudiant</span></label>
        <p class="cp-result" id="obOut" aria-live="polite"></p>
        <div class="pdlg__foot" style="padding:16px 0 0;border:0">
          <button type="button" class="btn btn--ghost btn--sm" id="obSkip">Més tard</button>
          <button type="submit" class="btn btn--primary btn--sm">Continua</button>
        </div>
      </form>`;
    document.body.appendChild(dlg);
    const close = () => { if (dlg.close) dlg.close(); dlg.removeAttribute('open'); };
    const finish = () => { state.onboarded = true; save(); close(); location.reload(); };
    const obInput = $('#obCp', dlg);
    let obBusy = false;
    const obCombo = addressCombo(obInput, {
      onPick: () => { const o = $('#obOut', dlg); o.className = 'cp-result'; o.textContent = ''; },
      onError: msg => { const o = $('#obOut', dlg); o.className = 'cp-result ko'; o.textContent = msg; },
      onClear: () => { const o = $('#obOut', dlg); o.className = 'cp-result'; o.textContent = ''; }
    });
    $('#obSkip', dlg).addEventListener('click', () => { state.onboarded = true; save(); close(); });
    // Tancar amb Esc o de qualsevol altra manera també compta: no es torna a demanar a cada pàgina
    dlg.addEventListener('close', () => { if (!state.onboarded) { state.onboarded = true; save(); } });
    dlg.addEventListener('cancel', () => { state.onboarded = true; save(); });
    $('#obForm', dlg).addEventListener('submit', async e => {
      e.preventDefault();
      state.name = $('#obName', dlg).value.trim().slice(0, 40);
      state.student = $('#obStudent', dlg).checked;
      const out = $('#obOut', dlg);
      const bad = msg => { out.className = 'cp-result ko'; out.textContent = msg; };
      if (!obInput.value.trim()) return finish();
      if (obBusy) return;
      obBusy = true;
      out.className = 'cp-result'; out.textContent = 'Buscant la botiga més propera...';
      try {
        const sel = await obCombo.resolve();
        if (sel && sel.invalid) return bad('Escriu una adreça (carrer, número i poble) o un codi postal de 5 xifres.');
        if (!sel) return bad(ADDR_NOTFOUND);
        obCombo.pick(sel);
        finish();
      } catch (err) { bad(ADDR_ERROR); } finally { obBusy = false; }
    });
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  }

  /* =================================================
     PÀGINA: INICI
     ================================================= */
  function initHome() {
    const mapEl = $('#homeMap');
    let homeMap = null;
    const mapOpts = () => ({ stores: STORES, user: state.loc || null, maxKm: MAX_KM, highlightId: (nearestStores(state.loc, 1)[0] || {}).store?.id || null, onSelect: null });
    function paintHomeMap() {
      if (!mapEl || !(window.VAP_MAP && VAP_MAP.render)) return;
      try {
        if (homeMap) homeMap.update(mapOpts()); else homeMap = VAP_MAP.render(mapEl, mapOpts());
      } catch (e) { /* el mapa és opcional */ }
    }
    // "Qui et fa el sopar": primer cal una ubicació; després, els 4 productors més propers
    const teaser = $('#homeProducers');
    function paintProducers() {
      if (!teaser) return;
      const more = $('#homeProducersMore');
      if (!hasLoc()) {
        teaser.classList.remove('grid', 'grid-4');
        if (more) more.hidden = true;
        locationPrompt(teaser, 'Digues-nos on vius i et mostrem qui et faria el sopar', () => {
          const hero = $('#cp'); if (hero) hero.value = state.loc.label || '';
          paintHomeMap(); paintProducers();
        });
        return;
      }
      teaser.classList.add('grid', 'grid-4');
      if (more) more.hidden = false;
      const near = Object.keys(PRODUCERS).sort((a, b) => PRODUCERS[a].km - PRODUCERS[b].km).slice(0, 4);
      teaser.innerHTML = near.map(pid => producerCard(pid)).join('');
    }
    bindLocationForm($('#cpForm'), $('#cp'), $('#cpResult'), $('#gpsBtn'), r => {
      if (r.error || r.notFound) return;
      paintHomeMap();
      if (r.known) { placeProducers(); paintProducers(); }
    });
    paintProducers();
    const grid = $('#homeDishes');
    if (grid) grid.innerHTML = DISHES.slice(0, 4).map(d => dishCard(d, { action: `<a class="btn btn--primary btn--sm" href="${P('menu')}">Tria'l</a>` })).join('');
  }

  /* =================================================
     PÀGINA: PLANS
     ================================================= */
  function calcPrice() {
    const f = FREQ[state.freq];
    const per = perRationFor(state.freq, state.meals);
    const base = per * state.meals * f.weeks;
    const lines = [{ label: `${state.meals} àpats/setmana × ${f.weeks} setm. × ${eur(per)}`, val: base }];
    const discs = [];
    if (state.student) discs.push(['Tarifa estudiant verificada', STUDENT_DISC]);
    if (state.flat) discs.push(['Pack pis compartit', FLAT_DISC]);
    if (state.friendCode) discs.push([`Codi d'amic ${state.friendCode}`, FRIEND_DISC]);
    let left = MAX_DISC, total = base;
    for (const [label, pct] of discs) {
      const use = Math.min(pct, left);
      if (use <= 0) { lines.push({ label: `${label} (ja tens el màxim del ${MAX_DISC * 100}%)`, val: 0, disc: true }); continue; }
      left -= use;
      const d = base * use; total -= d;
      lines.push({ label: `${label} (−${Math.round(use * 100)}%)`, val: -d, disc: true });
    }
    const kit = kitSaving(state, dishOfId, state.meals);
    if (kit.kits) {
      const off = kit.off * f.weeks;
      lines.push({ label: `Kits per cuinar (${kit.kits} × −${eur(KIT_OFF)}${f.weeks > 1 ? ` × ${f.weeks} setm.` : ''})`, val: -off, disc: true });
      total -= off;
    }
    const trips = deliveriesFor(state.meals);
    const delivery = state.freq === 'setmanal' ? DELIVERY_FEE * trips * f.weeks : 0;
    lines.push({ label: `Entrega des de la teva botiga (${trips} viatges/setm.)`, val: delivery, free: !delivery });
    total += delivery;
    return { lines, total, perMeal: total / (state.meals * f.weeks), perWeek: total / f.weeks };
  }
  // Descompte que s'aplica ara (sumat i amb el límit), per als preus de les targetes
  const discNow = () => Math.min(MAX_DISC, (state.student ? STUDENT_DISC : 0) + (state.flat ? FLAT_DISC : 0) + (state.friendCode ? FRIEND_DISC : 0));

  function initPlans() {
    const toggle = $('#freqToggle');
    const plans = $$('.plan');
    function render() {
      $$('button', toggle).forEach(b => b.setAttribute('aria-pressed', b.dataset.freq === state.freq));
      plans.forEach(p => {
        const sel = +p.dataset.meals === state.meals;
        p.classList.toggle('is-selected', sel);
        p.setAttribute('aria-checked', sel);
        const meals = +p.dataset.meals;
        const per = perRationFor(state.freq, meals) * (1 - discNow());
        const ship = state.freq === 'setmanal' ? DELIVERY_FEE * deliveriesFor(meals) : 0;
        $('.plan__price', p).textContent = eur(per);
        $('.plan__week', p).textContent = `${eur(per * meals + ship)} / setmana`;
      });
      $('#student').checked = state.student;
      $('#flat').checked = state.flat;
      $('#friend').value = state.friendCode;
      const c = calcPrice();
      $('#summary').innerHTML = c.lines.map(l =>
        `<div class="summary-row"><span>${esc(l.label)}</span><span class="${l.disc ? 'disc' : ''}">${l.label.startsWith('Entrega') ? (l.free ? '<span class="disc">inclosa</span>' : eur(l.val)) : eur(l.val)}</span></div>`
      ).join('') + `<div class="summary-row total"><span>Total ${FREQ[state.freq].label}</span><span>${eur(c.total)}</span></div>
        <p class="muted">${eur(c.perMeal)} per àpat · ${eur(c.perWeek)} per setmana. Un sopar per app de repartiment sol costar 12-15 € amb l'entrega.</p>
        <p class="muted">Els descomptes se sumen fins a un màxim del ${MAX_DISC * 100}%.</p>`;
    }
    toggle.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; state.freq = b.dataset.freq; save(); render(); });
    plans.forEach(p => {
      const pick = () => { state.meals = +p.dataset.meals; save(); render(); };
      p.addEventListener('click', pick);
      p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    });
    $('#student').addEventListener('change', e => { state.student = e.target.checked; save(); render(); });
    $('#flat').addEventListener('change', e => { state.flat = e.target.checked; save(); render(); });
    $('#friendForm').addEventListener('submit', e => {
      e.preventDefault();
      const v = $('#friend').value.trim().toUpperCase();
      if (v && !/^[A-Z0-9]{4,10}$/.test(v)) { toast('Codi no vàlid. Ha de tenir de 4 a 10 lletres o xifres.'); return; }
      if (v && v === state.refCode) { toast('Aquest és el teu codi. Fes servir el d\'un amic.'); return; }
      state.friendCode = v; save(); render(); toast(v ? 'Codi aplicat: −10% per a tots dos' : 'Codi tret');
    });
    $('#emailForm').addEventListener('submit', e => {
      e.preventDefault();
      const v = $('#uniEmail').value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)) { toast('Escriu un correu vàlid de la teva universitat.'); return; }
      state.student = true; save(); render(); toast('Tarifa estudiant activada (verificació simulada)');
    });
    render();
  }

  /* =================================================
     PÀGINA: MENÚ SETMANAL
     ================================================= */
  function initMenu() {
    if ($('#campChip')) $('#campChip').textContent = `${tier(1).short} (≤ 30 km)`;
    let current = (DAYS.find(([id]) => !state.away.includes(id)) || DAYS[0])[0];
    const query = (new URLSearchParams(location.search).get('q') || '').trim().toLowerCase();
    const filters = new Set(state.prefs.quick && !query ? ['rapid'] : []);
    if (state.prefs.veggie && !query) filters.add('veggie');

    const daysEl = $('#days');
    const grid = $('#menuGrid');

    function renderDays() {
      daysEl.innerHTML = DAYS.map(([id, short, long]) => {
        const away = state.away.includes(id);
        return `<button class="day ${away ? 'is-away' : ''}" data-day="${id}" aria-pressed="${id === current}" aria-label="${long}${away ? ', fora de casa' : ''}">
          ${short}<small>${away ? 'Fora' : state.week[id].length + (state.week[id].length === 1 ? ' plat' : ' plats')}</small></button>`;
      }).join('');
    }
    function renderGrid() {
      const list = DISHES.filter(d => [...filters].every(f => f === 'gym' ? d.prot >= 18 : f === 'camp' ? d.originKm <= 30 : (f === 'kit' || f === 'cuinat') ? d.kinds.includes(f) : d.tags.includes(f)) && (!query || [d.name, d.origin, PRODUCERS[d.producer].name, PRODUCERS[d.producer].town].join(' ').toLowerCase().includes(query)));
      const slotKind = d => { const i = state.week[current].indexOf(d.id); return i >= 0 ? kindAt(state, current, i, dishOfId) : state.kindDefault; };
      grid.innerHTML = list.length ? list.map(d => dishCard(d, {
        kind: slotKind(d), kindToggle: true,
        action: `<button class="btn btn--primary btn--sm" data-add="${d.id}">Afegeix</button>`
      })).join('') : '<p class="empty-state">No hi ha cap plat amb aquests filtres. Treu-ne algun i ho tornes a mirar.</p>';
      $('#dayTitle').textContent = DAYS.find(x => x[0] === current)[2];
      const away = state.away.includes(current);
      $('#awayNote').hidden = !away;
    }
    function renderWeek() {
      const total = weekCount();
      $('#weekList').innerHTML = DAYS.map(([id, , long]) => {
        const items = state.week[id];
        if (state.away.includes(id)) return `<li class="week-day"><h4>${long}<span class="muted">Fora de casa</span></h4></li>`;
        return `<li class="week-day"><h4>${long}<span class="muted">${items.length}</span></h4>
          ${items.map((did, i) => { const d = dish(did); const k = kindAt(state, id, i, dishOfId); return `<div class="week-item"><img src="${IMG}${d.img}" alt=""><span>${esc(d.name)}</span>${kindBadge(k)}<button data-del="${id}:${i}" aria-label="Treu ${esc(d.name)}">×</button></div>`; }).join('') || '<span class="muted" style="font-size:.85rem">Encara no hi ha cap plat</span>'}
        </li>`;
      }).join('');
      const all = Object.values(state.week).flat().map(dish);
      const avgKm = all.length ? all.reduce((a, d) => a + d.originKm, 0) / all.length : 0;
      const localPct = all.length ? Math.round(all.filter(d => d.originKm <= 100).length / all.length * 100) : 0;
      const extra = all.reduce((a, d) => a + d.extra, 0);
      const kinds = countKinds(state, dishOfId);
      $('#weekStats').innerHTML = `
        <div class="summary-row"><span>Plats triats</span><b>${total} / ${state.meals}</b></div>
        <div class="summary-row"><span>Origen mitjà dels ingredients</span><b>${all.length ? km(avgKm) : 'Sense dades'}</b></div>
        <div class="summary-row"><span>Kits per cuinar</span><b>${kinds.kit}</b></div>
        <div class="summary-row"><span>Plats ja cuinats</span><b>${kinds.cuinat}</b></div>
        <div class="summary-row"><span>Suplements</span><b>${eur(extra)}</b></div>
        ${total === 0 ? '<p class="empty-state">Encara no has triat cap plat. Afegeix-ne des de la llista o prem "Munta-me la setmana".</p>' : ''}
        ${weekProducers().length ? `<p class="wp-title">Aquesta setmana cuinem amb productes de <b>${weekProducers().length} ${weekProducers().length === 1 ? 'productor' : 'productors'}</b></p>
        <div class="wp-list">${weekProducers().map(pid => `<button type="button" class="wp-item" data-producer="${pid}" title="${esc(PRODUCERS[pid].name)} · ${km(PRODUCERS[pid].km)}">${avatar(pid)}<span class="sr-only">${esc(PRODUCERS[pid].name)}</span></button>`).join('')}</div>` : ''}
        <p style="margin:12px 0 6px;font-weight:600;color:var(--black)">${localPct}% Km 0 (&lt; 100 km)</p>
        <div class="meter" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${localPct}" aria-label="Percentatge de proximitat"><span style="width:${localPct}%"></span></div>`;
      $('#confirmBtn').disabled = total === 0;
    }
    function renderAll() { renderDays(); renderGrid(); renderWeek(); renderHeaderCounts(); }

    daysEl.addEventListener('click', e => { const b = e.target.closest('[data-day]'); if (!b) return; current = b.dataset.day; renderAll(); });
    $('#filters').addEventListener('click', e => {
      const b = e.target.closest('[data-f]'); if (!b) return;
      const f = b.dataset.f;
      filters.has(f) ? filters.delete(f) : filters.add(f);
      b.setAttribute('aria-pressed', filters.has(f));
      // Els filtres de format també fixen el format que s'afegirà
      if ((f === 'kit' || f === 'cuinat') && filters.has(f)) {
        const other = f === 'kit' ? 'cuinat' : 'kit';
        filters.delete(other);
        $$('#filters [data-f="' + other + '"]').forEach(x => x.setAttribute('aria-pressed', 'false'));
        state.kindDefault = f; save();
      }
      renderGrid();
    });
    $$('#filters [data-f]').forEach(b => b.setAttribute('aria-pressed', filters.has(b.dataset.f)));
    grid.addEventListener('click', e => {
      const kb = e.target.closest('[data-kind]');
      if (kb) {
        // Canvia el format del plat al dia triat (si hi és) i, a més, el format per als pròxims plats
        const i = state.week[current].indexOf(kb.dataset.dish);
        if (i >= 0) setKind(state, current, i, kb.dataset.kind, dishOfId);
        state.kindDefault = kb.dataset.kind; save(); renderAll();
        return;
      }
      const b = e.target.closest('[data-add]'); if (!b) return;
      if (state.away.includes(current)) { state.away = state.away.filter(x => x !== current); }
      addDish(state, current, b.dataset.add, state.kindDefault, dishOfId); save(); renderAll();
      toast(`${dish(b.dataset.add).name} (${KIND_LABEL[state.kinds[current][state.kinds[current].length - 1]].toLowerCase()}) afegit a ${DAYS.find(x => x[0] === current)[2].toLowerCase()}`);
    });
    $('#weekList').addEventListener('click', e => {
      const b = e.target.closest('[data-del]'); if (!b) return;
      const [d, i] = b.dataset.del.split(':'); removeDish(state, d, +i); save(); renderAll();
    });
    $('#autoBtn').addEventListener('click', () => {
      // Proposta automàtica: prioritza tupper per dinar, ràpid per sopar, i ingredients de menys km
      const pool = [...DISHES].sort((a, b) => scoreDish(b).score - scoreDish(a).score);
      const days = DAYS.map(d => d[0]).filter(d => !state.away.includes(d));
      if (!days.length) { toast('Tens tots els dies marcats com a fora de casa.'); return; }
      // Dos plats per dia: un per dinar (es pot endur en tupper) i un per sopar (ràpid), sense repetir el mateix dia
      // Cada plat surt una sola vegada a la setmana mentre n'hi hagi prou; si no, es torna a començar
      const used = new Set();
      const take = (tag, not) => {
        const fits = d => d.tags.includes(tag) && d.id !== not;
        const d = pool.find(x => fits(x) && !used.has(x.id)) || pool.find(fits) || pool[0];
        used.add(d.id);
        return d.id;
      };
      days.forEach(d => {
        const a = take('tupper');
        clearDay(state, d);
        addDish(state, d, a, state.kindDefault, dishOfId);
        addDish(state, d, take('rapid', a), state.kindDefault, dishOfId);
      });
      save(); renderAll(); toast('Hem posat dinar i sopar a cada dia, a partir del que prefereixes');
    });
    $('#clearBtn').addEventListener('click', () => { DAYS.forEach(([d]) => clearDay(state, d)); save(); renderAll(); });
    $('#confirmBtn').addEventListener('click', () => { location.href = P('entrega'); });
    renderAll();
  }

  /* =================================================
     ALGORISME DE RECOMANACIÓ (simple i explicable)
     ================================================= */
  function scoreDish(d) {
    let score = 0;
    const why = [];
    const have = d.pairs.filter(p => state.fridge.includes(p));
    if (have.length) { score += have.length * 3; why.push(`aprofita el que tens: ${have.map(p => FRIDGE.find(f => f.id === p).name.toLowerCase()).join(', ')}`); }
    if (d.originKm <= 30) { score += 3; why.push(`ingredients de només ${d.originKm} km`); }
    else if (d.originKm <= 100) { score += 1; }
    if (state.prefs.quick && d.min <= 4) { score += 2; why.push(d.min === 0 ? 'llest per menjar' : `llest en ${d.min} min`); }
    if (state.prefs.gym && d.prot >= 18) { score += 2; why.push(`${d.prot} g de proteïna, va bé després d'entrenar`); }
    if (state.prefs.veggie && !d.tags.includes('veggie')) score -= 10;
    if (d.tags.includes('tupper')) { score += 1; why.push('aguanta bé al tupper'); }
    return { score, why };
  }

  /* =================================================
     PÀGINA: LA MEVA NEVERA
     ================================================= */
  function initFridge() {
    const grid = $('#fridgeGrid');
    function renderFridge() {
      grid.innerHTML = FRIDGE.map(f => `
        <button class="fridge-item" data-id="${f.id}" aria-pressed="${state.fridge.includes(f.id)}">
          ${f.img ? `<img src="${IMG}${f.img}" alt="">` : `<span class="ing-initial" aria-hidden="true">${esc(f.name.charAt(0).toUpperCase())}</span>`}
          ${esc(f.name)}
        </button>`).join('');
      $('#fridgeCount').textContent = state.fridge.length;
    }
    function renderSuggest() {
      const ranked = DISHES.map(d => ({ d, ...scoreDish(d) })).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 4);
      const hint = state.fridge.length ? '' : '<p class="empty-state">Marca què tens a la nevera i et proposem plats que ho aprofitin. Mentrestant, aquests són de productors molt a prop.</p>';
      $('#suggestList').innerHTML = hint + ranked.map(({ d, why }) => `
        <div class="suggest">
          <img src="${IMG}${d.img}" alt="${esc(d.name)}">
          <div>
            <div class="dish__name">${esc(d.name)}</div>
            <div class="seal-row">${sealHTML(d.originKm)}${producerBtn(d.producer)}</div>
            <div class="why"><b>Per què:</b> ${esc(why.join(' · ') || 'encaixa amb la teva setmana')}.</div>
          </div>
          <button class="btn btn--primary btn--sm" data-add="${d.id}">A la setmana · ${KIND_LABEL[pickKind(d, state.kindDefault)].toLowerCase()}</button>
        </div>`).join('');
      // Berenar: evita el triangle de xocolata
      const fruit = FRIDGE.filter(f => ['poma', 'platan', 'mandarina', 'kiwi', 'fruitsecs'].includes(f.id) && state.fridge.includes(f.id));
      $('#snackTip').innerHTML = fruit.length
        ? `Ja tens <b>${fruit.map(f => f.name.toLowerCase()).join(', ')}</b>. Pots endur-te'n per berenar.`
        : 'No tens fruita a la nevera. Aquests berenars són de productors de la zona.';
      $('#snackGrid').innerHTML = SNACKS.map(s => `
        <div class="card" style="padding:14px;text-align:center">
          <img src="${IMG}${s.img}" alt="${esc(s.name)}" style="height:80px;margin:0 auto 8px;object-fit:contain">
          <div style="font-weight:700;font-size:.9rem">${esc(s.name)}</div>
          <div class="seal-row seal-row--c">${sealHTML(s.originKm)}<span class="muted" style="font-size:.8rem">${eur(s.price)}</span></div>
          ${s.producer ? `<div class="seal-row seal-row--c">${originChip(PRODUCERS[s.producer].ccaa)}</div><button type="button" class="linkbtn" data-producer="${s.producer}">${esc(PRODUCERS[s.producer].name)}</button>` : ''}
        </div>`).join('');
    }
    grid.addEventListener('click', e => {
      const b = e.target.closest('[data-id]'); if (!b) return;
      const id = b.dataset.id;
      state.fridge = state.fridge.includes(id) ? state.fridge.filter(x => x !== id) : [...state.fridge, id];
      save(); renderFridge(); renderSuggest();
    });
    $$('[data-pref]').forEach(inp => {
      inp.checked = state.prefs[inp.dataset.pref];
      inp.addEventListener('change', () => { state.prefs[inp.dataset.pref] = inp.checked; save(); renderSuggest(); });
    });
    $('#suggestList').addEventListener('click', e => {
      const b = e.target.closest('[data-add]'); if (!b) return;
      const day = DAYS.map(d => d[0]).filter(d => !state.away.includes(d)).sort((a, b2) => state.week[a].length - state.week[b2].length)[0];
      if (!day) { toast('Tens tots els dies marcats com a fora de casa.'); return; }
      addDish(state, day, b.dataset.add, state.kindDefault, dishOfId); save();
      toast(`Plat (${KIND_LABEL[state.kinds[day][state.kinds[day].length - 1]].toLowerCase()}) afegit a ${DAYS.find(x => x[0] === day)[2].toLowerCase()}`);
    });
    if ($('#emptyBtn')) $('#emptyBtn').addEventListener('click', () => { state.fridge = []; save(); renderFridge(); renderSuggest(); });
    renderFridge(); renderSuggest();
  }

  /* =================================================
     PÀGINA: ENTREGA
     ================================================= */
  const PARTNERS = {
    glovo:   { name: 'Glovo', color: '#FFC244', eta: '25–35 min' },
    uber:    { name: 'Uber Eats', color: '#06C167', eta: '20–30 min' },
    justeat: { name: 'Just Eat', color: '#FF8000', eta: '30–40 min' },
    botiga:  { name: 'Recollida a botiga', color: '#A5C059', eta: 'fins a les 21:30' },
    taquilla:{ name: 'Taquilla al campus', color: '#4F2C1D', eta: 'llest a les 14:00' }
  };

  const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : '');
  const safeTel = t => String(t || '').replace(/[^\d+]/g, '');
  const mapAvailable = () => !!(window.VAP_MAP && typeof VAP_MAP.render === 'function' && (typeof VAP_MAP.available !== 'function' || VAP_MAP.available()));

  // Botiga triada a partir de la ubicació: { store, km, inRange } o null
  function pickStore(loc, chosenId) {
    if (!loc) return null;
    const near = nearestStores(loc, 1)[0];
    if (!near) return null;
    const chosen = chosenId && STORES.find(s => s.id === chosenId);
    const store = chosen || near.store;
    const k = Math.round(haversine(loc, store) * 10) / 10;
    return { store, km: k, inRange: k <= MAX_KM, isNearest: store.id === near.store.id };
  }

  function storeCardHTML(sel) {
    const s = sel.store, url = safeUrl(s.url), tel = safeTel(s.tel);
    return `<div class="store-card storereal">
        <div>
          ${localBadge(sel.isNearest ? 'La botiga més propera' : 'Botiga triada')}
          <h3 style="margin-top:10px">${esc(s.name)}</h3>
          <p class="muted" style="margin:0">${esc(s.address)}</p>
          ${tel ? `<p class="storereal__tel">Telèfon: <a href="tel:${esc(tel)}">${esc(s.tel)}</a></p>` : ''}
          ${url ? `<p class="storereal__link"><a href="${esc(url)}" target="_blank" rel="noopener">Veure a veritas.es</a></p>` : ''}
        </div>
        <div style="text-align:right"><div class="km-big">${km(sel.km)}</div><span class="muted">en línia recta</span></div>
      </div>
      ${sel.inRange ? '' : `<p class="storereal__warn">Aquesta botiga queda fora dels ${MAX_KM} km del servei. Pots passar a recollir el pedit a la botiga o provar amb una altra adreça.</p>`}`;
  }

  function initDelivery() {
    const box = $('#storeBox'), list = $('#storeList'), mapEl = $('#storeMap'), mapNote = $('#storeMapNote');
    let chosenId = null, map = null, lastError = '';

    function mapOpts(sel) {
      return { stores: STORES, user: state.loc || null, maxKm: MAX_KM, highlightId: sel ? sel.store.id : null,
        onSelect: s => { if (s && s.id) { chosenId = s.id; paint(); } } };
    }
    function paintMap(sel) {
      if (!mapEl) return;
      if (!mapAvailable()) {
        mapEl.hidden = true;
        if (mapNote) mapNote.textContent = 'El mapa no es pot carregar ara mateix. Tens les botigues més properes a la llista.';
        return;
      }
      mapEl.hidden = false;
      try {
        if (map) map.update(mapOpts(sel)); else map = VAP_MAP.render(mapEl, mapOpts(sel));
        if (mapNote) mapNote.textContent = state.loc ? `El cercle marca els ${MAX_KM} km de servei des de la teva ubicació.` : 'Aquí veus totes les botigues Veritas. Escriu la teva adreça o el codi postal per veure quina et queda més a prop.';
      } catch (e) {
        mapEl.hidden = true;
        if (mapNote) mapNote.textContent = 'El mapa no es pot carregar ara mateix. Tens les botigues més properes a la llista.';
      }
    }
    function paintList(sel) {
      if (!list) return;
      const near = nearestStores(state.loc, 3);
      list.innerHTML = near.map(({ store, km: d }) => `
        <li class="storelist__item">
          <button type="button" class="storelist__btn" data-store="${esc(store.id)}" aria-pressed="${!!sel && sel.store.id === store.id}">
            <b>${esc(store.name)}</b>
            <small>${esc(store.address)}</small>
            <span class="storelist__km">${km(Math.round(d * 10) / 10)}</span>
          </button>
        </li>`).join('');
    }
    function paintBox(sel) {
      if (!box) return;
      if (!sel) {
        box.innerHTML = `<div class="empty-state"><h3>Encara no tenim la teva ubicació</h3><p>Escriu la teva adreça o el teu codi postal per trobar la botiga més propera</p>${lastError ? `<p class="storereal__warn">${esc(lastError)}</p>` : ''}</div>`;
        return;
      }
      box.innerHTML = storeCardHTML(sel);
    }
    function renderSummary(sel) {
      const p = PARTNERS[state.delivery] || PARTNERS.glovo;
      const storeName = sel ? sel.store.name : 'la teva botiga Veritas';
      const dist = sel ? km(sel.km) : `menys de ${MAX_KM} km`;
      const firstDay = DAY_KEYS.find(k => state.week[k].length);
      const today = dish(firstDay ? state.week[firstDay][0] : '') || dish('llenties');
      const todayKind = firstDay ? kindAt(state, firstDay, 0, dishOfId) : pickKind(today, state.kindDefault);
      const pr = PRODUCERS[today.producer];
      const rider = $('#riderText');
      if (rider) rider.innerHTML = `<span class="push__app">${esc(p.name)} · ara</span>
        <b>${todayKind === 'kit' ? 'El teu kit' : 'El teu plat cuinat'} amb productes de ${esc(pr.name)} (${esc(pr.town)}, ${km(pr.km)}) es reparteix des de ${esc(storeName)}.</b>
        <span>Producte local · arriba des de ${dist}</span>`;
      const sticker = $('#bagSticker');
      if (sticker) {
        const pids = weekProducers().length ? weekProducers() : [today.producer];
        const maxKm = Math.max(...pids.map(id => PRODUCERS[id].km));
        sticker.innerHTML = `
          <div class="sticker__top"><img src="${IMG}logo-veritas-white.svg" alt="Veritas"><span>Kooked</span></div>
          <p class="sticker__big">Producte local</p>
          <p class="sticker__sub">Es recull o es reparteix des de ${esc(storeName)}, a ${dist} de casa teva</p>
          <ul class="sticker__list">${pids.slice(0, 4).map(id => `<li><button type="button" class="linkbtn linkbtn--inv" data-producer="${id}">${esc(PRODUCERS[id].name)}</button><span>${flagSVG(PRODUCERS[id].ccaa)}${esc(PRODUCERS[id].town)} · ${km(PRODUCERS[id].km)}</span></li>`).join('')}</ul>
          <div class="sticker__foot"><a class="sticker__qr" href="https://example.com" target="_blank" rel="noopener" aria-label="Codi QR de prova (obre example.com)"><img src="${IMG}qr-example.svg" alt="" width="116" height="116"></a><span>Escaneja el codi i mira qui ho ha produït.<br>Tot a menys de ${km(maxKm)}.</span></div>`;
      }
      const info = $('#orderInfo');
      if (info) { const n = weekCount(); const c = countKinds(state, dishOfId); info.textContent = n ? `${n} ${n === 1 ? 'plat' : 'plats'} aquesta setmana (${c.kit} ${c.kit === 1 ? 'kit per cuinar' : 'kits per cuinar'}, ${c.cuinat} ja cuinats) · entrega cada vespre cap a les 21:00` : 'Encara no has triat cap plat. Pots fer-ho al menú setmanal.'; }
    }
    function paint() {
      const sel = pickStore(state.loc, chosenId);
      paintBox(sel); paintList(sel); paintMap(sel);
      $$('input[name="del"]').forEach(i => { i.checked = i.value === state.delivery; });
      renderSummary(sel);
    }

    bindLocationForm($('#cpDelForm'), $('#cpDel'), $('#cpDelResult'), $('#gpsBtnDel'), r => {
      if (r.error || r.notFound) { lastError = r.error ? ADDR_ERROR : ''; if (!state.loc) paint(); return; }
      lastError = ''; chosenId = null; paint();
    });
    if (list) list.addEventListener('click', e => {
      const b = e.target.closest('[data-store]'); if (!b) return;
      chosenId = b.dataset.store; paint();
    });
    const options = $('#options');
    if (options) options.addEventListener('change', e => { if (e.target.name === 'del') { state.delivery = e.target.value; save(); paint(); } });

    // Simulació del seguiment: només avança la llista de passos
    const steps = $$('#track li');
    const simBtn = $('#simBtn');
    let timer = null;
    if (simBtn) simBtn.addEventListener('click', () => {
      clearInterval(timer);
      let i = 0;
      const move = () => {
        steps.forEach((s, k) => { s.className = k < i ? 'done' : k === i ? 'now' : ''; });
        if (i >= steps.length) { clearInterval(timer); toast('Entregat. Bon profit.'); }
        i++;
      };
      move();
      timer = setInterval(move, 1200);
    });
  }

  /* =================================================
     PÀGINA: COMPTE
     ================================================= */
  function initAccount() {
    const setText = (sel, t) => { const el = $(sel); if (el) el.textContent = t; };
    const all = Object.values(state.week).flat().map(dish).filter(Boolean);
    const pids = weekProducers();
    const kindN = countKinds(state, dishOfId);
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

    setText('#helloTitle', state.name ? `Hola, ${state.name}` : 'El teu compte');
    const codeEl = $('#myCode');
    if (codeEl) { if ('value' in codeEl && codeEl.tagName === 'INPUT') codeEl.value = state.refCode; else codeEl.textContent = state.refCode; }

    // Dades reals de la setmana triada (els euros són una estimació d'exemple)
    setText('#statMeals', all.length);
    setText('#statEuros', eur(all.length * 1.9));
    setText('#statKm', pids.length);
    setText('#statKits', kindN.kit);
    const mp = $('#myProducers');
    if (mp) mp.innerHTML = pids.length ? pids.map(producerBtn).join('') : '<p class="empty-state">Quan triïs plats al menú setmanal, aquí veuràs els productors que hi ha al darrere.</p>';
    const pts = all.length * 20;
    setText('#points', pts);
    const bar = $('#pointsBar');
    if (bar) { bar.style.width = Math.min(pts / 500 * 100, 100) + '%'; if (bar.parentElement) bar.parentElement.setAttribute('aria-valuenow', pts); }

    const shareText = all.length
      ? `Aquesta setmana menjo ${plural(all.length, 'plat', 'plats')} de ${plural(pids.length, 'productor', 'productors')} de la zona amb Veritas Kooked${all.length ? ` (${plural(kindN.kit, 'kit', 'kits')} per cuinar i ${kindN.cuinat} de ja cuinats)` : ''}.`
      : 'Menjo producte de proximitat amb Veritas Kooked.';
    const card = $('#shareCard');
    // Només s'omplen el text i el codi: el logo i el títol de la targeta es mantenen
    setText('#shareText', shareText);
    setText('#shareCode', state.refCode);

    const copyBtn = $('#copyBtn');
    if (copyBtn) copyBtn.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(state.refCode); toast('Codi copiat'); }
      catch (e) { if (codeEl && codeEl.select) codeEl.select(); toast('Selecciona el codi i copia\'l a mà'); }
    });
    const shareBtn = $('#shareBtn');
    if (shareBtn) shareBtn.addEventListener('click', async () => {
      const text = `${shareText} Amb el meu codi ${state.refCode} tens un 10% de descompte.`;
      if (navigator.share) { navigator.share({ text }).catch(() => {}); return; }
      try { await navigator.clipboard.writeText(text); toast('Text copiat, ja el pots enganxar'); }
      catch (e) { toast('No hem pogut copiar el text'); }
    });

    const pauseBtn = $('#pauseBtn');
    const renderPause = () => {
      if (pauseBtn) pauseBtn.textContent = state.paused ? 'Reactiva la subscripció' : 'Pausa la setmana vinent';
      setText('#pauseState', state.paused ? 'Pausada: la setmana vinent no rebràs res ni pagaràs.' : `Activa · pla ${FREQ[state.freq].label} · ${state.meals} àpats/setmana`);
    };
    if (pauseBtn) pauseBtn.addEventListener('click', () => { state.paused = !state.paused; save(); renderPause(); toast(state.paused ? 'Setmana vinent en pausa' : 'Subscripció activa de nou'); });
    $$('[data-away]').forEach(inp => {
      inp.checked = state.away.includes(inp.dataset.away);
      inp.addEventListener('change', () => {
        const d = inp.dataset.away;
        state.away = inp.checked ? [...new Set([...state.away, d])] : state.away.filter(x => x !== d);
        save();
      });
    });
    const resetBtn = $('#resetBtn'); // antic botó; ara hi ha l'enllaç a reset.html
    if (resetBtn) resetBtn.addEventListener('click', () => { location.href = P('reset'); });
    renderPause();
  }

  /* ---------------- Arrencada ---------------- */
  document.addEventListener('DOMContentLoaded', () => {
    renderHeader();
    renderFooter();
    const page = document.body.dataset.page;
    if (page !== 'reset') { try { maybeOnboard(); } catch (e) { console.error(e); } }
    const init = { index: initHome, plans: initPlans, menu: initMenu, nevera: initFridge, productors: initProducers, entrega: initDelivery, compte: initAccount }[page];
    if (init) { try { init(); } catch (e) { console.error(e); } }
  });
})();
