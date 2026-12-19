(() => {
  const timeline = document.querySelector('.career-timeline');
  if (!timeline) return;

  const steps = [...timeline.querySelectorAll('.career-step')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;

  function updateProgress() {
    frame = 0;
    const viewport = window.innerHeight;
    const atPageEnd = window.scrollY + viewport >= document.documentElement.scrollHeight - 2;
    const cutoff = atPageEnd ? viewport : viewport * 0.56;
    const progress = cutoff - timeline.getBoundingClientRect().top;
    const pinOffset = parseFloat(getComputedStyle(timeline).getPropertyValue('--career-pin-top'));
    const pins = steps.map(step => step.offsetTop + pinOffset);

    // One position drives the rail and the markers, so they reach each step together.
    steps.forEach((step, index) => {
      const pin = pins[index];
      const nextPin = pins[index + 1];
      step.toggleAttribute('data-reached', progress >= pin);
      if (nextPin === undefined) return;

      const fraction = reducedMotion.matches
        ? Number(progress >= nextPin)
        : Math.max(0, Math.min(1, (progress - pin) / (nextPin - pin)));
      step.style.setProperty('--career-progress', (fraction * 100) + '%');
    });
  }

  function scheduleUpdate() {
    if (frame) return;
    frame = window.requestAnimationFrame(updateProgress);
  }

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  window.addEventListener('pageshow', scheduleUpdate);
  reducedMotion.addEventListener('change', scheduleUpdate);
  const observer = new ResizeObserver(scheduleUpdate);
  observer.observe(timeline);
  updateProgress();
})();
