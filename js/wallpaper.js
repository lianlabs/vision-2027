(function () {
  'use strict';

  async function render({
    width = 1440, height = 3120, image, focus = {}, lines,
    backlight, ink, month, theme
  }) {
    if (image?.decode) await image.decode();
    const iw = image?.naturalWidth || image?.width;
    const ih = image?.naturalHeight || image?.height;
    if (!iw || !ih) throw new Error('Choose a photo that has finished loading.');
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const scale = Math.max(width / iw, height / ih);
    const sw = width / scale, sh = height / scale;
    function crop(size, span, point) {
      return Math.max(0, Math.min(size - span, size * (point ?? 0.5) - span / 2));
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, crop(iw, sw, focus?.x), crop(ih, sh, focus?.y),
      sw, sh, 0, 0, width, height);

    const margin = Math.round(width * 0.055);
    const panelWidth = width - margin * 2;
    const top = Math.round(height * 0.644 - LCD.heightFor(panelWidth) / 2);
    const bottom = top + LCD.draw(ctx, margin, top, panelWidth, lines, {backlight, ink});
    const caption = [month, theme].filter(Boolean).join('   /   ');
    if (caption) {
      const size = width * 0.026;
      const pad = Math.round(size * 0.8);
      const font = '500 ' + size + 'px Archivo, sans-serif';
      if (document.fonts) await document.fonts.load(font, caption).catch(() => {});
      ctx.font = font;
      ctx.textBaseline = 'middle';
      const textWidth = Math.min(panelWidth - 2 * pad, Math.ceil(ctx.measureText(caption).width));
      const tabHeight = Math.round(size * 2.05);
      ctx.fillStyle = '#191c1a';
      ctx.fillRect(margin, Math.floor(bottom), textWidth + 2 * pad, tabHeight);
      ctx.fillStyle = '#f6f0e2';
      ctx.fillText(caption, margin + pad, Math.floor(bottom) + tabHeight / 2, textWidth);
    }
    return canvas;
  }

  async function save(canvas, filename) {
    let blob;
    try {
      blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    } catch (error) {
      if (error.name !== 'SecurityError') throw error;
      throw new Error('Your browser blocked the photo export. Open the website through its web address instead of opening the HTML file directly, then try again.');
    }
    if (!blob) throw new Error('Could not create the PNG. Try a smaller wallpaper size.');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    try {
      document.body.append(link);
      link.click();
    } finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }
  }

  window.Wallpaper = {render, save};
})();
