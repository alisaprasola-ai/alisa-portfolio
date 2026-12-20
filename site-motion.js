(() => {
  const header = document.querySelector('.header');
  if (!header) return;

  const hero = document.querySelector('.drift-scene');
  const projects = document.querySelector('.home-projects');
  const experience = document.querySelector('.career');
  const menu = header.querySelector('.nav-toggle');
  const projectsMenu = header.querySelector('.portfolio-projects');
  const caseNav = document.querySelector('.case-sidebar nav');
  const sectionNav = caseNav || header.querySelector('.header-nav');
  const sections = Array.from(sectionNav?.querySelectorAll('a[href^="#"]') || [])
    .map(link => ({ link, section: document.getElementById(link.hash.slice(1)) }))
    .filter(item => item.section);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let previousY = window.scrollY;
  let accumulated = 0;
  let frame = 0;
  let currentLink = null;

  header.setAttribute('data-motion-header', '');

  function update() {
    frame = 0;
    const y = Math.max(0, window.scrollY);
    const height = header.offsetHeight;
    const delta = y - previousY;
    previousY = y;
    if (delta) accumulated = Math.sign(delta) === Math.sign(accumulated) ? accumulated + delta : delta;

    const overScene = hero && projects && projects.getBoundingClientRect().top > height;
    const overExperience = experience && experience.getBoundingClientRect().top < height;
    header.dataset.headerTone = overScene ? 'scene' : overExperience ? 'dark' : 'light';
    header.toggleAttribute('data-header-scrolled', y > 12);

    const menuOpen = projectsMenu?.open || menu?.getAttribute('aria-expanded') === 'true';
    if (reducedMotion.matches || y <= height || menuOpen || header.contains(document.activeElement)) {
      header.removeAttribute('data-header-hidden');
      accumulated = 0;
    } else if (Math.abs(accumulated) >= 18) {
      header.toggleAttribute('data-header-hidden', accumulated > 0);
      accumulated = 0;
    }

    const readingLine = Math.max(height + 20, Math.min(220, window.innerHeight * .28));
    let nextLink = caseNav ? sections[0]?.link : null;
    for (const { link, section } of sections) {
      if (section.getBoundingClientRect().top > readingLine) break;
      nextLink = link;
    }
    if (nextLink === currentLink) return;

    currentLink?.removeAttribute('aria-current');
    nextLink?.setAttribute('aria-current', 'location');
    currentLink = nextLink;
  }

  function scheduleUpdate() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  window.addEventListener('pageshow', scheduleUpdate);
  window.addEventListener('hashchange', scheduleUpdate);
  reducedMotion.addEventListener('change', scheduleUpdate);
  update();
})();
