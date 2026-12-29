/* Saved changes: rewritten text, logged proof and photo positions. Lives in localStorage only. */
(function () {
  'use strict';

  const KEY = 'thirty-two-characters.v1';
  const IDS = window.SCENES.map(scene => scene.id);
  // Slot 0 is the lead position; see the .slot-n rules in style.css.
  const DEFAULT_ORDER = ['career', 'bench', 'ai', 'sleep', 'money', 'trip', 'dinner'];
  const LIMITS = {passes: 140, first: 140, note: 160};

  const clip = (value, max) => typeof value === 'string' ? value.slice(0, max) : '';

  /* Returns a clean state from anything, so an old or hand-edited backup can't break the page. */
  function clean(raw) {
    const state = {order: DEFAULT_ORDER.slice(), text: {}, proof: {}};
    if (!raw || typeof raw !== 'object') return state;
    if (Array.isArray(raw.order) && raw.order.length === IDS.length && IDS.every(id => raw.order.includes(id))) {
      state.order = raw.order.slice();
    }
    for (const id of IDS) {
      const text = raw.text?.[id];
      if (text && Array.isArray(text.lines)) {
        state.text[id] = {
          lines: [clip(text.lines[0], 16), clip(text.lines[1], 16)],
          passes: clip(text.passes, LIMITS.passes),
          first: clip(text.first, LIMITS.first)
        };
      }
      const proof = raw.proof?.[id];
      if (proof && /^\d{4}-\d{2}-\d{2}$/.test(proof.date) && !isNaN(new Date(proof.date)) && clip(proof.note, 1)) {
        state.proof[id] = {date: proof.date, note: clip(proof.note, LIMITS.note)};
      }
    }
    return state;
  }

  function load() {
    try {
      return clean(JSON.parse(localStorage.getItem(KEY)));
    } catch {
      return clean();
    }
  }

  /* Returns false when the browser refuses to store (private mode, full storage). */
  function save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }

  /* Throws unless every part of the file survives cleaning, so a damaged backup never replaces good data. */
  function parseBackup(json) {
    const raw = JSON.parse(json);
    const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
    if (!isObject(raw) || !Array.isArray(raw.order) || !isObject(raw.text) || !isObject(raw.proof)) throw new Error('Not a backup');
    const state = clean(raw);
    const same = (x, y) => Object.keys(x).length === Object.keys(y).length;
    if (state.order.join() !== raw.order.join() || !same(state.text, raw.text) || !same(state.proof, raw.proof)) throw new Error('Damaged backup');
    return state;
  }

  window.Store = {LIMITS, clean, load, save, parseBackup};
})();
