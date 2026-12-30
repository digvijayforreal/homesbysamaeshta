// Image-sequence player: preloads every frame and draws the requested one onto
// a canvas.
//
// Landscape screens: "object-fit: cover" so the video fills the viewport.
// Portrait screens (phones): the 16:9 source would be cropped to ~25% of its
// width and heavily upscaled, so instead we draw a sharp "framed" card showing
// most of the shot, over a blurred, darkened copy that fills the screen.
// (Temporary until a dedicated 9:16 frame set exists.)

const PORTRAIT_MAX_ASPECT = 0.8; // width / height below this uses the framed layout
const BLUR_WIDTH = 28; // px – tiny offscreen render, stretched up = cheap blur

export function createFramePlayer(canvas, { count, path }) {
  const ctx = canvas.getContext('2d');
  const images = new Array(count);
  const loaded = new Array(count).fill(false);
  let current = 0;
  let width = 0;
  let height = 0;
  let dpr = 1;

  // ctx.filter isn't supported in Safari, so blur by down- then up-sampling.
  const blur = document.createElement('canvas');
  const blurCtx = blur.getContext('2d');
  let framed = false;
  const card = { x: 0, y: 0, w: 0, h: 0, r: 6 };

  function resize() {
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    // Mobile browsers fire resize while the URL bar shows/hides; skip no-ops so
    // the canvas isn't reallocated (and cleared) mid-scroll.
    if (w === width && h === height && nextDpr === dpr && canvas.width) return;

    dpr = nextDpr;
    width = w;
    height = h;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = 'high';

    framed = height > 0 && width / height < PORTRAIT_MAX_ASPECT;
    if (framed) {
      const inset = Math.round(Math.max(16, Math.min(24, width * 0.055)));
      card.w = width - inset * 2;
      card.h = Math.min(card.w * 0.85, height * 0.5);
      card.x = inset;
      card.y = Math.round(height * 0.45 - card.h / 2);
      blur.width = BLUR_WIDTH;
      blur.height = Math.max(1, Math.round((BLUR_WIDTH * height) / width));
    }
    draw(current, true);
  }

  // Falls back to the closest loaded frame so scrolling never shows a blank.
  function nearestLoaded(index) {
    if (loaded[index]) return index;
    for (let d = 1; d < count; d++) {
      if (index - d >= 0 && loaded[index - d]) return index - d;
      if (index + d < count && loaded[index + d]) return index + d;
    }
    return -1;
  }

  // Draws img into the box using cover maths (fills the box, crops overflow).
  function drawCover(c, img, x, y, w, h) {
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    c.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  function cardPath() {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(card.x, card.y, card.w, card.h, card.r);
    else ctx.rect(card.x, card.y, card.w, card.h);
  }

  function draw(index, force = false) {
    index = Math.max(0, Math.min(count - 1, Math.round(index)));
    if (!force && index === current) return;
    current = index;

    const i = nearestLoaded(index);
    if (i < 0) return;
    const img = images[i];

    if (!framed) {
      drawCover(ctx, img, 0, 0, width, height);
      return;
    }

    // Blurred, darkened fill
    drawCover(blurCtx, img, 0, 0, blur.width, blur.height);
    ctx.drawImage(blur, 0, 0, width, height);
    ctx.fillStyle = 'rgba(11, 42, 82, 0.5)';
    ctx.fillRect(0, 0, width, height);

    // Sharp card
    ctx.save();
    cardPath();
    ctx.clip();
    drawCover(ctx, img, card.x, card.y, card.w, card.h);
    ctx.restore();
    cardPath();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.stroke();
  }

  function preload(onProgress) {
    let done = 0;
    return new Promise((resolve) => {
      const finish = (i, ok) => {
        loaded[i] = ok;
        done++;
        onProgress?.(done / count);
        if (i === current && ok) draw(current, true);
        if (done === count) resolve();
      };

      for (let i = 0; i < count; i++) {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => finish(i, true);
        img.onerror = () => finish(i, false);
        img.src = path(i);
        images[i] = img;
      }
    });
  }

  window.addEventListener('resize', resize);
  resize();

  return { draw, preload, resize };
}
