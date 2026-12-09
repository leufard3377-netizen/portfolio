/* Leufard Vallega, portfolio behaviour. No libraries; the only global is window.__lv.
   Motion is decided by the inline head script: this file only reads it. */
(function () {
  'use strict';
  const root = document.documentElement;
  root.classList.add('js');
  const MOTION = root.classList.contains('anim');
  window.__lv = true;

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  /* ---------- Progress bar, nav backdrop, active section ---------- */
  const nav = $('.nav');
  const toggle = $('.nav__toggle');
  const bar = $('.progress__bar');
  const indicator = $('.nav__indicator');
  const links = $$('.nav__link');
  const sections = links.map(a => $(a.getAttribute('href')));
  const contactIndex = links.findIndex(a => a.getAttribute('href') === '#contact');
  let queued = false;

  function update() {
    queued = false;
    const y = window.scrollY, vh = window.innerHeight, h = root.scrollHeight;
    bar.style.transform = 'scaleX(' + y / Math.max(1, h - vh) + ')';
    nav.classList.toggle('is-scrolled', y > 40);
    let active = 0;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= vh * 0.4) active = i; });
    if (y + vh >= h - 2) active = contactIndex;
    links.forEach((a, i) => {
      a.classList.toggle('is-active', i === active);
      if (i === active) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    const link = links[active];
    indicator.style.transform = 'translateX(' + link.offsetLeft + 'px) scaleX(' + link.offsetWidth / 100 + ')';
    indicator.classList.add('is-ready');
  }
  function schedule() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  document.fonts.ready.then(schedule);
  update();

  /* ---------- Phone menu ---------- */
  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  links.forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setMenu(false);
      toggle.focus();
    }
  });
  // Crossing the 768px line either way leaves the menu closed (it only exists below it).
  window.matchMedia('(min-width: 768px)').addEventListener('change', () => setMenu(false));

  /* ---------- Scroll reveal (motion only) ---------- */
  if (MOTION) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        if (el.classList.contains('card')) {
          const grid = el.parentElement;
          const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
          el.style.setProperty('--delay', (Array.prototype.indexOf.call(grid.children, el) % columns) * 80 + 'ms');
        } else if (el.classList.contains('services')) {
          Array.from(el.children).forEach((li, i) => li.style.setProperty('--delay', i * 120 + 'ms'));
        }
        el.classList.add('is-visible');
        io.unobserve(el);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -10% 0px' });
    $$('.reveal, .services').forEach(el => io.observe(el));
  }

  /* ---------- Hero intro and rotating phrase ---------- */
  const hero = $('.hero');
  const phrases = $$('.rotator__item');
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  let phrase = 0;
  let swapTimer = 0;

  function swap() {
    const old = phrases[phrase];
    phrase = (phrase + 1) % phrases.length;
    old.classList.remove('is-active');
    old.classList.add('is-leaving');
    phrases[phrase].classList.add('is-active');
    setTimeout(() => old.classList.remove('is-leaving'), 500);
    swapTimer = setTimeout(swap, 2500);
  }

  if (MOTION) {
    // Start once Inter is ready (at most 800 ms), one frame later, so the font swap happens while
    // the text is still hidden. The intro takes 1300 ms; the first phrase then holds 2500 ms.
    Promise.race([document.fonts.ready, wait(800)])
      .then(() => new Promise(requestAnimationFrame))
      .then(() => {
        hero.classList.add('is-loaded');
        swapTimer = setTimeout(swap, 3800);
      });
    document.addEventListener('visibilitychange', () => {
      clearTimeout(swapTimer);
      if (document.visibilityState === 'visible') swapTimer = setTimeout(swap, 2500);
    });
  } else {
    hero.classList.add('is-loaded');
  }
})();
