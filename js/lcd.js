(function () {
  'use strict';

  const COLS = 16, ROWS = 2;
  const PAD = 2.5, PITCH = 9.5;
  const WIDTH = COLS * 6 - 1 + 2 * PAD;
  const DEFAULT_LIGHT = '#234e46';

  // Printable ASCII in order. Each byte is a vertical column, bit 0 at the top.
  const glyphs = [
    // space through /
    '0000000000','00005f0000','0007000700','147f147f14',
    '242a7f2a12','2313086462','3649552250','0005030000',
    '001c224100','0041221c00','14083e0814','08083e0808',
    '0050300000','0808080808','0060600000','2010080402',
    // 0 through ?
    '3e5149453e','00427f4000','4261514946','2141454b31',
    '1814127f10','2745454539','3c4a494930','0171090503',
    '3649494936','064949291e','0036360000','0056360000',
    '0814224100','1414141414','0041221408','0201510906',
    // @ through O
    '3e415d551e','7e1111117e','7f49494936','3e41414122',
    '7f4141221c','7f49494941','7f09090901','3e4149497a',
    '7f0808087f','00417f4100','2040413f01','7f08142241',
    '7f40404040','7f020c027f','7f0408107f','3e4141413e',
    // P through _
    '7f09090906','3e4151215e','7f09192946','4649494931',
    '01017f0101','3f4040403f','1f2040201f','3f4038403f',
    '6314081463','0708700807','6151494543','007f414100',
    '0204081020','0041417f00','0402010204','4040404040',
    // grave accent through o
    '0001020400','2054545478','7f48444438','3844444420',
    '384444487f','3854545418','087e090102','18a4a4a47c',
    '7f08040478','00447d4000','4080847d00','007f102844',
    '00417f4000','7c04180478','7c08040478','3844444438',
    // p through ~
    'fc24242418','18242428fc','7c08040408','4854545420',
    '043f444020','3c4040207c','1c2040201c','3c4030403c',
    '4428102844','1ca0a0a07c','4464544c44','0008364100',
    '00007f0000','0041360800','0804081008'
  ].map(hex => hex.match(/../g).map(byte => parseInt(byte, 16)));

  function supports(char) {
    return typeof char === 'string' && char.length === 1 &&
      char.charCodeAt(0) >= 32 && char.charCodeAt(0) <= 126;
  }

  function panel(lines) {
    return Array.from({length: ROWS}, (_, row) =>
      Array.from(String(lines?.[row] ?? '')).slice(0, COLS)
        .map(c => supports(c) ? c : ' ').join('').padEnd(COLS));
  }

  function heightFor(width) {
    return width * (2 * PAD + PITCH + 8) / WIDTH;
  }

  function draw(ctx, x, y, width, lines, {
    backlight = DEFAULT_LIGHT, ink = '#f6f0e2', cursor = -1
  } = {}) {
    const height = heightFor(width);
    const u = width / WIDTH;
    const text = panel(lines);
    ctx.save();
    const {a, d, e, f} = ctx.getTransform();
    // Round centers independently to avoid accumulating error across the panel.
    function axis(scale, offset) {
      const size = Math.max(1, Math.round(u * scale * 0.88));
      return {
        size: size / scale,
        start: center => (Math.round(center * scale + offset - size / 2) - offset) / scale
      };
    }
    const horizontal = axis(Math.abs(a) || 1, e);
    const vertical = axis(Math.abs(d) || 1, f);
    ctx.fillStyle = backlight;
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = ink;
    const alpha = ctx.globalAlpha;
    // Cursor is a zero-based position in row-major order.
    for (let pos = 0; pos < COLS * ROWS; pos++) {
      const row = Math.floor(pos / COLS), col = pos % COLS;
      const glyph = glyphs[text[row].charCodeAt(col) - 32];
      for (let i = 0; i < 5; i++) {
        const left = horizontal.start(x + (PAD + col * 6 + i + 0.5) * u);
        for (let j = 0; j < 8; j++) {
          const top = vertical.start(y + (PAD + row * PITCH + j + 0.5) * u);
          ctx.globalAlpha = pos === cursor || (glyph[i] & (1 << j)) ? alpha : alpha * 0.055;
          ctx.fillRect(left, top, horizontal.size, vertical.size);
        }
      }
    }
    ctx.restore();
    return height;
  }

  function create(canvas) {
    const ctx = canvas.getContext('2d');
    const swatch = document.createElement('canvas');
    swatch.width = swatch.height = 1;
    const colorCtx = swatch.getContext('2d', {willReadFrequently: true});
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let lines = panel(), light = DEFAULT_LIGHT, cursor = -1;
    let width = 0, frame = null, destroyed = false;
    let target = lines, destination = light;
    let ink = '#f6f0e2';

    function paint() {
      if (width) draw(ctx, 0, 0, width, lines, {backlight: light, ink, cursor});
    }

    function relayout() {
      if (destroyed) return;
      width = parseFloat(getComputedStyle(canvas).width) || 0;
      if (!width) return;
      const height = heightFor(width);
      const ratio = window.devicePixelRatio || 1;
      canvas.style.height = height + 'px';
      const w = Math.max(1, Math.round(width * ratio));
      const h = Math.max(1, Math.round(height * ratio));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
      paint();
    }

    function stop() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    }

    function finish() {
      stop();
      lines = target;
      light = destination;
      cursor = -1;
      paint();
    }

    function write(next, {backlight = destination, ink: nextInk = ink, animate = false} = {}) {
      if (destroyed) return;
      stop();
      target = panel(next);
      destination = backlight;
      ink = nextInk;
      if (!animate || reduced.matches) return finish();

      // Resolve CSS colors once per write, including an interrupted transition.
      function rgb(color) {
        colorCtx.fillStyle = color;
        colorCtx.fillRect(0, 0, 1, 1);
        return colorCtx.getImageData(0, 0, 1, 1).data;
      }
      const from = rgb(light), to = rgb(destination);
      const start = performance.now();
      function step(now) {
        const t = Math.max(0, (now - start) / 528);
        if (t >= 1) return finish();
        cursor = Math.floor(t * COLS * ROWS);
        lines = panel(target.map((line, row) =>
          line.slice(0, Math.max(0, cursor - row * COLS))));
        light = 'rgb(' + [0, 1, 2].map(i => Math.round(from[i] + (to[i] - from[i]) * t)).join(',') + ')';
        paint();
        frame = requestAnimationFrame(step);
      }
      step(start);
    }

    const observer = new ResizeObserver(relayout);
    observer.observe(canvas);
    window.addEventListener('resize', relayout);
    reduced.addEventListener('change', finish);
    relayout();

    function destroy() {
      destroyed = true;
      stop();
      observer.disconnect();
      window.removeEventListener('resize', relayout);
      reduced.removeEventListener('change', finish);
    }
    return {write, relayout, destroy};
  }

  window.LCD = {COLS, ROWS, supports, heightFor, draw, create};
})();
