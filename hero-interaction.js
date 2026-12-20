(() => {
  const viewport = document.querySelector('.drift-viewport');
  const canvas = viewport?.querySelector('.drift-trail');
  const context = canvas?.getContext('2d');
  if (!context) return;

  const motion = window.matchMedia('(prefers-reduced-motion: no-preference) and (any-pointer: fine)');
  const pixels = new Map();
  const spacing = 6;
  const radius = 34;
  const lifetime = 660;
  let width = 0;
  let height = 0;
  let pixelRatio = 0;
  let frame = 0;
  let previous = null;

  function resize() {
    const nextWidth = viewport.clientWidth;
    const nextHeight = viewport.clientHeight;
    const nextRatio = Math.min(window.devicePixelRatio || 1, 2);
    if (width === nextWidth && height === nextHeight && pixelRatio === nextRatio) return;

    width = nextWidth;
    height = nextHeight;
    pixelRatio = nextRatio;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    pixels.clear();
    previous = null;
  }

  function stamp(x, y, time) {
    const firstColumn = Math.max(0, Math.ceil((x - radius) / spacing));
    const lastColumn = Math.floor(Math.min(width, x + radius) / spacing);
    const firstRow = Math.max(0, Math.ceil((y - radius) / spacing));
    const lastRow = Math.floor(Math.min(height, y + radius) / spacing);
    const columns = Math.ceil(width / spacing) + 1;

    for (let row = firstRow; row <= lastRow; row++) {
      for (let column = firstColumn; column <= lastColumn; column++) {
        const left = column * spacing;
        const top = row * spacing;
        const distance = ((left - x) ** 2 + (top - y) ** 2) / radius ** 2;
        if (distance >= 1) continue;

        const key = row * columns + column;
        const strength = (1 - distance) ** 1.25;
        const existing = pixels.get(key);
        const remaining = existing ? existing.strength * Math.max(0, 1 - (time - existing.time) / lifetime) ** 2 : 0;
        if (strength >= remaining) pixels.set(key, { left, top, time, strength });
      }
    }
  }

  function draw(now) {
    frame = 0;
    context.clearRect(0, 0, width, height);

    for (const [key, pixel] of pixels) {
      const remaining = Math.max(0, 1 - (now - pixel.time) / lifetime);
      const opacity = pixel.strength * remaining ** 2;
      if (opacity < .02) {
        pixels.delete(key);
        continue;
      }

      const size = 1.1 + opacity * 2.7;
      context.globalAlpha = opacity * .9;
      context.fillStyle = key % 7 === 0 ? '#ffc6d7' : '#fff5ed';
      context.fillRect(pixel.left - size / 2, pixel.top - size / 2, size, size);
    }

    if (pixels.size) frame = requestAnimationFrame(draw);
  }

  function track(event) {
    if (!motion.matches || event.pointerType === 'touch' || event.target.closest('a, button')) {
      previous = null;
      return;
    }

    resize();
    const bounds = viewport.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const time = performance.now();
    const start = previous && time - previous.time < 260 ? previous : { x, y, time };
    const distance = Math.hypot(x - start.x, y - start.y);
    const samples = Math.max(1, Math.min(14, Math.ceil(distance / 9)));

    for (let index = 1; index <= samples; index++) {
      const part = index / samples;
      stamp(
        start.x + (x - start.x) * part,
        start.y + (y - start.y) * part,
        start.time + (time - start.time) * part
      );
    }

    previous = { x, y, time };
    if (!frame) frame = requestAnimationFrame(draw);
  }

  viewport.addEventListener('pointermove', track, { passive: true });
  viewport.addEventListener('pointerleave', () => { previous = null; });
  motion.addEventListener('change', () => {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = null;
    pixels.clear();
    context.clearRect(0, 0, width, height);
  });
})();
