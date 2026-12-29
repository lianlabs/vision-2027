/* The board: photographs, the display, the panel beside it, and moving photographs around. */
(function () {
  'use strict';

  const SCENES = window.SCENES;
  const $ = id => document.getElementById(id);
  const byId = Object.fromEntries(SCENES.map(scene => [scene.id, scene]));
  const phone = matchMedia('(max-width: 699px)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const wall = $('wall'), panel = $('panel'), status = $('status'), canvas = $('lcd');
  const lcd = LCD.create(canvas);
  const cards = {};            // scene id -> {article, button, tab, image, detail}
  let state = Store.load();
  let selected = 'career';
  let mode = 'read';           // 'read', 'proof' or 'rewrite'

  /* ---------- helpers ---------- */

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(child => child != null));
    return node;
  }

  const words = id => state.text[id] || byId[id];
  const shortDate = iso => new Date(iso + 'T12:00').toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
  const longDate = iso => new Date(iso + 'T12:00').toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric'});

  function today() {
    const now = new Date();
    return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  function say(message) {
    status.textContent = '';
    requestAnimationFrame(() => { status.textContent = message; });
  }

  function persist(message) {
    say(Store.save(state) ? message : 'This browser is blocking storage, so changes will be lost when you close the page.');
  }

  /* ---------- the display ---------- */

  function show(lines, {light, ink}, animate) {
    document.documentElement.style.setProperty('--light', light);
    document.documentElement.style.setProperty('--on-light', ink);
    canvas.setAttribute('aria-label', 'Display reads: ' + lines.join(' '));
    lcd.write(lines, {backlight: light, ink, animate});
  }

  const showScene = animate => show(words(selected).lines, byId[selected], animate);

  /* ---------- photographs ---------- */

  function buildCard(scene) {
    const image = el('img', {
      alt: scene.alt, draggable: false, decoding: 'async',
      sizes: '(max-width: 699px) 100vw, 46vw',
      srcset: `img/${scene.id}-720.webp 720w, img/${scene.id}-1536.webp 1536w`,
      src: `img/${scene.id}-1536.webp`
    });
    image.style.objectPosition = `${scene.focus.x * 100}% ${scene.focus.y * 100}%`;
    const tab = el('span', {className: 'tab'});
    const button = el('button', {type: 'button', className: 'photo'}, image, tab);
    const detail = el('div', {className: 'detail'});
    const article = el('article', {className: 'scene'}, button, detail);
    article.dataset.id = scene.id;
    button.addEventListener('click', () => { if (!dragged) select(scene.id); });
    button.addEventListener('pointerdown', event => startDrag(event, scene.id));
    button.addEventListener('keydown', event => onKey(event, scene.id));
    wall.append(article);
    cards[scene.id] = {article, button, tab, image, detail};
  }

  function paintCards() {
    for (const scene of SCENES) {
      const {article, button, tab} = cards[scene.id];
      const proof = state.proof[scene.id];
      article.className = `scene slot-${state.order.indexOf(scene.id)}`;
      article.classList.toggle('selected', scene.id === selected);
      article.style.setProperty('--light', scene.light);
      article.style.setProperty('--on-light', scene.ink);
      button.setAttribute('aria-pressed', scene.id === selected);
      tab.replaceChildren(el('b', {textContent: scene.theme}), ' ' + (proof ? 'Proven ' + shortDate(proof.date) : scene.month));
    }
    const done = Object.keys(state.proof).length;
    $('tally').textContent = `${done} of ${SCENES.length} proven`;
  }

  /* ---------- the panel ---------- */

  const action = (label, onclick, className = 'text-button') => el('button', {type: 'button', className, textContent: label, onclick});

  function readView(id) {
    const scene = byId[id], text = words(id), proof = state.proof[id];
    const lead = state.order[0] === id;
    const facts = el('dl', {},
      el('dt', {textContent: 'Done when'}), el('dd', {className: 'passes', textContent: text.passes}),
      proof
        ? el('dt', {textContent: 'Proven ' + longDate(proof.date)})
        : el('dt', {textContent: 'First step'}),
      el('dd', {textContent: proof ? proof.note : text.first}));
    return [
      el('h2', {}, scene.theme, el('span', {textContent: scene.month})),
      facts,
      el('div', {className: 'row'},
        proof ? removeButton(id) : action('Log proof', () => open(id, 'proof'), 'button'),
        action('Rewrite', () => open(id, 'rewrite')),
        lead ? null : el('button', {type: 'button', className: 'text-button lead-button', textContent: 'Make lead', onclick: () => swap(id, state.order[0])}),
        action('Wallpaper', event => wallpaper(id, event.currentTarget))),
      el('p', {className: 'message'})
    ];
  }

  /* Removing proof takes a second press, because the note can't be recovered. */
  function removeButton(id) {
    const button = action('Remove proof', () => {
      if (button.textContent === 'Remove proof') button.textContent = 'Delete this proof?';
      else removeProof(id);
    }, 'button');
    button.addEventListener('blur', () => { button.textContent = 'Remove proof'; });
    return button;
  }

  function field(label, input, hint) {
    return el('label', {}, el('span', {textContent: label}), input, hint ? el('small', {textContent: hint}) : null);
  }

  function proofView(id) {
    const date = el('input', {type: 'date', required: true, value: today()});
    const note = el('textarea', {required: true, rows: 2, maxLength: Store.LIMITS.note});
    const form = el('form', {},
      el('h2', {textContent: 'Log proof'}),
      el('p', {className: 'quiet', textContent: words(id).passes}),
      field('Date', date),
      field('What shows it?', note, 'A photo name, a link, a number. Saved in this browser only.'),
      el('div', {className: 'row'}, el('button', {className: 'button', textContent: 'Save proof'}), action('Cancel', () => close(id))));
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!note.value.trim()) { note.value = ''; note.reportValidity(); return; }
      state.proof[id] = {date: date.value, note: note.value.trim()};
      persist('Proof saved.');
      close(id);
      // My Arduino sketch prints "It's nice" when the reading is in range.
      if (Object.keys(state.proof).length === SCENES.length) show(["It's nice.", '7 of 7. My year.'], byId[id], true);
    });
    return [form];
  }

  function rewriteView(id) {
    const text = words(id);
    const row = value => el('input', {type: 'text', maxLength: 16, value, spellcheck: true, autocomplete: 'off'});
    const rows = text.lines.map(row);
    const left = el('small', {});
    const passes = el('textarea', {rows: 2, required: true, maxLength: Store.LIMITS.passes, value: text.passes});
    const first = el('textarea', {rows: 2, maxLength: Store.LIMITS.first, value: text.first});

    // Phone keyboards type curly quotes and dashes, which the display's character set doesn't have.
    const plain = value => value.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '.');
    const unsupported = () => [...new Set(rows.map(input => input.value).join(''))].filter(char => !LCD.supports(char));
    function preview() {
      for (const input of rows) {
        const fixed = plain(input.value);
        if (fixed !== input.value) input.value = fixed;
      }
      const values = rows.map(input => input.value);
      const missing = unsupported();
      left.textContent = missing.length
        ? `The display can’t show ${missing.join(' ')}. Try a plain letter.`
        : `${32 - values.join('').length} of 32 characters left`;
      if (selected === id) show(values, byId[id], false);
    }
    rows.forEach(input => input.addEventListener('input', preview));

    const form = el('form', {},
      el('h2', {textContent: 'Rewrite'}),
      el('fieldset', {className: 'lines'}, el('legend', {textContent: 'On the display, as if it just happened'}), ...rows, left),
      field('Done when', passes), field('First step', first),
      el('div', {className: 'row'},
        el('button', {className: 'button', textContent: 'Save'}),
        action('Cancel', () => close(id)),
        state.text[id] ? action('Use the original', () => { delete state.text[id]; persist('Original text restored.'); close(id); }) : null));
    rows[0].setAttribute('aria-label', 'Top line');
    rows[1].setAttribute('aria-label', 'Bottom line');
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!rows.some(input => input.value.trim())) { rows[0].focus(); left.textContent = 'Write at least one line.'; return; }
      const wrong = unsupported();
      if (wrong.length) { rows.find(input => input.value.includes(wrong[0])).focus(); return; }
      state.text[id] = {lines: rows.map(input => input.value.trimEnd()), passes: passes.value.trim(), first: first.value.trim()};
      persist('Saved.');
      close(id);
    });
    preview();
    return [form];
  }

  function paintDetail(id, host) {
    const view = id === selected && mode !== 'read' ? {proof: proofView, rewrite: rewriteView}[mode] : readView;
    host.classList.toggle('editing', view !== readView);
    host.replaceChildren(...view(id));
  }

  /* The phone layout shows every scene's text under its photograph; larger screens share one panel. */
  function paintDetails() {
    if (phone.matches) {
      panel.replaceChildren();
      for (const scene of SCENES) paintDetail(scene.id, cards[scene.id].detail);
    } else {
      for (const scene of SCENES) cards[scene.id].detail.replaceChildren();
      paintDetail(selected, panel);
    }
  }

  const host = id => phone.matches ? cards[id].detail : panel;

  function paint() {
    paintCards();
    paintDetails();
  }

  /* ---------- actions ---------- */

  function select(id, animate = true) {
    if (id === selected && mode === 'read') return;
    selected = id;
    mode = 'read';
    paint();
    showScene(animate);
  }

  function open(id, nextMode) {
    selected = id;
    mode = nextMode;
    paint();
    showScene(false);
    host(id).querySelector(nextMode === 'proof' ? 'textarea' : 'input').focus({preventScroll: !phone.matches});
  }

  function close(id) {
    mode = 'read';
    paint();
    showScene(false);
    host(id).querySelector('.button').focus({preventScroll: true});
  }

  function removeProof(id) {
    delete state.proof[id];
    persist('Proof removed.');
    close(id);
  }

  function swap(a, b) {
    if (a === b) return;
    const i = state.order.indexOf(a), j = state.order.indexOf(b);
    const apply = () => {
      [state.order[i], state.order[j]] = [state.order[j], state.order[i]];
      persist(`${byId[a].theme} and ${byId[b].theme} swapped places.`);
      paint();
    };
    if (document.startViewTransition && !calm.matches) document.startViewTransition(apply);
    else apply();
  }

  async function wallpaper(id, button) {
    const scene = byId[id], message = host(id).querySelector('.message');
    button.disabled = true;
    message.textContent = 'Making the wallpaper…';
    try {
      const image = new Image();
      image.src = `img/${id}-1536.webp`;
      const picture = await Wallpaper.render({
        width: 1440, height: 3120, image, focus: scene.focus, lines: words(id).lines,
        backlight: scene.light, ink: scene.ink, month: scene.month, theme: scene.theme
      });
      await Wallpaper.save(picture, `2027-${scene.theme.toLowerCase()}.png`);
      message.textContent = 'Saved to your downloads.';
    } catch (error) {
      message.textContent = error.message;
    }
    button.disabled = false;
  }

  /* ---------- keyboard and drag ---------- */

  function onKey(event, id) {
    const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
    if (!step || event.ctrlKey || event.altKey || event.metaKey || phone.matches) return;
    event.preventDefault();
    const index = SCENES.findIndex(scene => scene.id === id);
    const next = SCENES[(index + step + SCENES.length) % SCENES.length].id;
    if (event.shiftKey) swap(id, next);
    else { select(next); cards[next].button.focus(); }
  }

  let dragged = false;

  function startDrag(event, id) {
    dragged = false;
    if (event.pointerType === 'touch' || event.button !== 0 || phone.matches) return;
    const {article, button} = cards[id];
    const from = {x: event.clientX, y: event.clientY};
    let over = null;

    function move(e) {
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (!dragged && Math.hypot(dx, dy) < 8) return;
      if (!dragged) {
        dragged = true;
        button.setPointerCapture(event.pointerId);
        article.classList.add('dragging');
      }
      article.style.translate = `${dx}px ${dy}px`;
      const target = document.elementsFromPoint(e.clientX, e.clientY)
        .map(node => node.closest('.scene')).find(node => node && node !== article);
      if (target !== over) {
        over?.classList.remove('target');
        target?.classList.add('target');
        over = target;
      }
    }

    function end(e) {
      button.removeEventListener('pointermove', move);
      button.removeEventListener('pointerup', end);
      button.removeEventListener('pointercancel', end);
      article.classList.remove('dragging');
      article.style.translate = '';
      over?.classList.remove('target');
      if (dragged && over && e.type === 'pointerup') swap(id, over.dataset.id);
      setTimeout(() => { dragged = false; });
    }

    button.addEventListener('pointermove', move);
    button.addEventListener('pointerup', end);
    button.addEventListener('pointercancel', end);
  }

  /* ---------- phone: the display follows the scroll ---------- */

  const watcher = new IntersectionObserver(entries => {
    if (!phone.matches || mode !== 'read') return;
    const entry = entries.find(item => item.isIntersecting);
    if (entry) {
      const id = entry.target.dataset.id;
      if (id === selected) return;
      selected = id;
      paintCards();
      showScene(true);
    }
  }, {rootMargin: '-45% 0px -54% 0px'});

  function relayout() {
    if (phone.matches && mode === 'read' && scrollY < 200) selected = SCENES[0].id;
    paint();
    showScene(false);
  }

  /* ---------- about and backup ---------- */

  const about = $('about'), backupMessage = $('backup-message'), reset = $('reset');
  $('open-about').addEventListener('click', () => { backupMessage.textContent = ''; about.showModal(); });
  about.addEventListener('click', event => { if (event.target === about) about.close(); });
  about.addEventListener('close', () => { reset.textContent = 'Erase my changes'; });

  $('export').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], {type: 'application/json'}));
    el('a', {href: url, download: `vision-2027-backup-${today()}.json`}).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    backupMessage.textContent = 'Backup saved to your downloads.';
  });

  $('import').addEventListener('change', async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      const backup = Store.parseBackup(await file.text());
      replaceState(backup, 'Backup restored.');
    } catch {
      backupMessage.textContent = 'That file isn’t a backup from this board. Nothing was changed.';
    }
  });

  reset.addEventListener('click', () => {
    if (reset.textContent === 'Erase my changes') { reset.textContent = 'Erase text, proof and positions?'; return; }
    replaceState(Store.clean(), 'Back to the original board.');
    reset.textContent = 'Erase my changes';
  });

  function replaceState(next, message) {
    state = next;
    mode = 'read';
    paint();
    showScene(false);
    backupMessage.textContent = Store.save(state) ? message : 'This browser is blocking storage, so the change won’t be kept.';
  }

  /* ---------- start ---------- */

  SCENES.forEach(buildCard);
  if (phone.matches) selected = SCENES[0].id;
  paint();
  showScene(true);
  SCENES.forEach(scene => watcher.observe(cards[scene.id].article));
  phone.addEventListener('change', relayout);
})();
