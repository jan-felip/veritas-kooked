/* Veritas a prop: funcions pures per a adreces (Photon / OpenStreetMap) i codis postals.
   Al navegador s'exposen com a window.VAP_ADDR; a node, com a module.exports. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.VAP_ADDR = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const MIN_CHARS = 4;
  const DEBOUNCE_MS = 350;
  const MAX_SUGGESTIONS = 5;
  const PHOTON = 'https://photon.komoot.io/api/';
  const BBOX = '-9.6,35.8,4.5,43.9'; // Espanya (peninsula i Balears)

  const round4 = n => Math.round(n * 1e4) / 1e4;
  const clean = v => (typeof v === 'string' || typeof v === 'number') ? String(v).trim() : '';

  // Exactament 5 xifres (amb espais als extrems tolerats)
  function isPostalCode(s) { return typeof s === 'string' && /^\d{5}$/.test(s.trim()); }

  // 'Carrer Numero, CP Poble'; omet les parts buides
  function buildLabel(p) {
    if (!p || typeof p !== 'object') return '';
    const street = clean(p.street) || clean(p.name);
    const num = clean(p.housenumber);
    const cp = clean(p.postcode);
    const town = clean(p.city) || clean(p.district) || clean(p.state);
    const first = [street, street ? num : ''].filter(Boolean).join(' ');
    const second = [cp, town].filter(Boolean).join(' ');
    return [first, second].filter(Boolean).join(', ');
  }

  // Resposta GeoJSON de Photon -> [{lat, lng, label, postcode}] (nomes ES, max 5, sense duplicats)
  function parsePhoton(json) {
    const feats = json && Array.isArray(json.features) ? json.features : [];
    const out = [], seen = new Set();
    for (const f of feats) {
      if (out.length >= MAX_SUGGESTIONS) break;
      const p = f && f.properties, c = f && f.geometry && f.geometry.coordinates;
      if (!p || String(p.countrycode || '').toUpperCase() !== 'ES') continue;
      if (!Array.isArray(c) || typeof c[0] !== 'number' || typeof c[1] !== 'number' || !isFinite(c[0]) || !isFinite(c[1])) continue;
      const label = buildLabel(p);
      if (!label || seen.has(label)) continue;
      seen.add(label);
      out.push({ lat: round4(c[1]), lng: round4(c[0]), label, postcode: clean(p.postcode) });
    }
    return out;
  }

  function photonUrl(q) {
    return `${PHOTON}?q=${encodeURIComponent(q)}&limit=${MAX_SUGGESTIONS}&lang=default&bbox=${BBOX}`;
  }

  /* ---- Adreces completes: neteja el text abans de buscar-lo ----
     Una adreça copiada de Google Maps o d'un correu porta pis, porta, país i abreviatures
     que els cercadors d'OpenStreetMap no sempre entenen. */
  const ABBR = [
    [/^(?:c\/|c\.|cl\.?|calle)\s*/i, 'Carrer '],
    [/^(?:av\.?|avda\.?|avgda\.?)\s+/i, 'Avinguda '],
    [/^(?:pg\.?|pº|ps\.?)\s+/i, 'Passeig '],
    [/^(?:pl\.?|pza\.?|plça\.?)\s+/i, 'Plaça '],
    [/^(?:ctra\.?|crta\.?)\s+/i, 'Carretera '],
    [/^(?:rbla\.?)\s+/i, 'Rambla '],
    [/^(?:tv\.?|trav\.?)\s+/i, 'Travessera ']
  ];
  const COUNTRY = /^(?:espa(?:ñ|n)a|espanya|spain|espagne)$/i;
  // Pis, porta, escala, baixos...: "3r 2a", "2º 1ª", "bajos", "esc. B", "pta 4"
  const FLOOR_PART = /^(?:\d{1,2}\s*[ºªrntdoa]{1,2}\.?(?:\s*\d{1,2}\s*[ºªa]?\.?)?|\d{1,2}\s*-\s*\d{1,2}|(?:pis|piso|planta|porta|puerta|pta|esc|escala|escalera|bloc|bloque|local)\.?\s*\w{0,4}|baixos?|bajos?|entl?o?\.?|entresol|ático|àtic|atic|sobreàtic)$/i;
  const FLOOR_TAIL = /\s+(?:\d{1,2}\s*[ºª]\s*\d{0,2}\s*[ºª]?|\d{1,2}(?:r|n|t|º)\s*\d{1,2}(?:a|ª)?|baixos|bajos|pis\s+\w+|piso\s+\w+)\s*$/i;

  function expandAbbr(s) {
    for (const [re, rep] of ABBR) if (re.test(s)) return s.replace(re, rep);
    return s;
  }

  // Text lliure -> text net per al cercador ('' si no queda res)
  function normalizeQuery(q) {
    if (typeof q !== 'string') return '';
    let parts = q.replace(/[\n;|]+/g, ',').split(',').map(p => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
    parts = parts.filter(p => !COUNTRY.test(p) && !FLOOR_PART.test(p));
    if (parts.length) parts[0] = expandAbbr(parts[0]).replace(FLOOR_TAIL, '').trim();
    // Sense duplicats seguits ("Barcelona, Barcelona")
    parts = parts.filter((p, i) => i === 0 || p.toLowerCase() !== parts[i - 1].toLowerCase());
    return parts.join(', ');
  }

  // Primer codi postal de 5 xifres dins del text (o '')
  function extractPostal(q) {
    const m = typeof q === 'string' && q.match(/(?:^|\D)(\d{5})(?!\d)/);
    return m ? m[1] : '';
  }

  // Parts del text que poden ser el nom del poble, de la més probable a la menys
  function townCandidates(q) {
    const parts = normalizeQuery(q).split(',').map(p => p.replace(/\b\d{5}\b/g, '').trim()).filter(Boolean);
    return parts.slice(1).concat(parts.length === 1 ? parts : []).filter(p => !/\d/.test(p));
  }

  const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  // Variants a provar, de més a menys precisa, sense repetir
  function queryVariants(q) {
    const raw = typeof q === 'string' ? q.replace(/\s+/g, ' ').trim() : '';
    const norm = normalizeQuery(raw);
    const parts = norm.split(',').map(p => p.trim()).filter(Boolean);
    const out = [raw, norm];
    if (parts.length > 2) out.push([parts[0], parts[parts.length - 1]].join(', '));     // carrer + poble
    if (parts.length > 1) out.push([parts[0].replace(/\s+\d+[a-z]?(?:-\d+)?$/i, ''), ...parts.slice(1)].join(', ')); // sense número
    return [...new Set(out.filter(v => v && v.length >= MIN_CHARS))];
  }

  // Segon cercador (Nominatim, també d'OpenStreetMap): només si Photon no troba res
  const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
  function nominatimUrl(q) {
    return `${NOMINATIM}?format=jsonv2&addressdetails=1&countrycodes=es&limit=${MAX_SUGGESTIONS}&q=${encodeURIComponent(q)}`;
  }
  function parseNominatim(json) {
    const rows = Array.isArray(json) ? json : [];
    const out = [], seen = new Set();
    for (const r of rows) {
      if (out.length >= MAX_SUGGESTIONS) break;
      const a = (r && r.address) || {};
      if (a.country_code && String(a.country_code).toLowerCase() !== 'es') continue;
      const lat = parseFloat(r && r.lat), lng = parseFloat(r && r.lon);
      if (!isFinite(lat) || !isFinite(lng)) continue;
      const label = buildLabel({
        street: a.road || a.pedestrian || a.square || a.footway, name: r.name,
        housenumber: a.house_number, postcode: a.postcode,
        city: a.city || a.town || a.village || a.municipality, district: a.suburb, state: a.province || a.state
      });
      if (!label || seen.has(label)) continue;
      seen.add(label);
      out.push({ lat: round4(lat), lng: round4(lng), label, postcode: clean(a.postcode) });
    }
    return out;
  }

  return {
    MIN_CHARS, DEBOUNCE_MS, MAX_SUGGESTIONS, isPostalCode, buildLabel, parsePhoton, photonUrl,
    normalizeQuery, extractPostal, townCandidates, queryVariants, fold, nominatimUrl, parseNominatim
  };
});
