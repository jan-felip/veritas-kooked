/* Veritas Kooked: formats de producte (kit per cuinar / ja cuinat). Funcions pures, sense DOM.
   El bloc entre KINDS:BEGIN i KINDS:END es copia tal qual dins assets/js/app.js perquè l'aplicació
   funcioni sense carregar aquest fitxer; tests/kinds.test.js comprova que les dues còpies són iguals.
   Ús al navegador (opcional): <script src="assets/js/kinds.js"></script> abans d'app.js crea window.VAP_KINDS. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VAP_KINDS = api;
})(typeof self !== 'undefined' ? self : this, function () {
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
  return { KINDS, KIT_MIN, KIT_OFF, DAY_KEYS, KIND_LABEL, supportedKinds, pickKind, normalizeKinds, kindAt, addDish, removeDish, setKind, clearDay, countKinds, kitSaving };
});
