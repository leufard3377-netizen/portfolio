/* Leufard Vallega, portfolio behaviour. No libraries; the only global is window.__lv.
   The inline head script decides whether Effects start on; after that only the switch changes it. */
(function () {
  'use strict';
  const root = document.documentElement;
  root.classList.add('js');
  const effectsOn = () => root.classList.contains('anim');

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  /* ---------- Progress bar, nav backdrop, active section ---------- */
  const nav = $('.nav');
  const toggle = $('.nav__toggle');
  const bar = $('.progress__bar');
  const indicator = $('.nav__indicator');
  const links = $$('.nav__link');
  // The part of this page that a link leads to. A link to another page has none (null), so
  // scrolling never activates it.
  const sections = links.map(a => document.getElementById(a.getAttribute('href').replace('#', '')));
  const contactIndex = links.findIndex(a => a.getAttribute('href') === '#contact');
  // The link marked as this page is active while no part is, and it stays marked. The home page has
  // none (-1), so its first screen marks nothing.
  const pageIndex = links.findIndex(a => a.getAttribute('aria-current') === 'page');
  let queued = false;

  function update() {
    queued = false;
    const y = window.scrollY, vh = window.innerHeight, h = root.scrollHeight;
    bar.style.transform = 'scaleX(' + y / Math.max(1, h - vh) + ')';
    nav.classList.toggle('is-scrolled', y > 40);
    let active = pageIndex, lowest = -Infinity;
    sections.forEach((s, i) => {
      const top = s ? s.getBoundingClientRect().top : Infinity;
      if (top <= vh * 0.4 && top > lowest) { lowest = top; active = i; }
    });
    if (y + vh >= h - 2) active = contactIndex;
    links.forEach((a, i) => {
      a.classList.toggle('is-active', i === active);
      if (i === pageIndex) return;
      if (i === active) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    const link = links[active];
    if (link) indicator.style.transform = 'translateX(' + link.offsetLeft + 'px) scaleX(' + link.offsetWidth / 100 + ')';
    indicator.classList.toggle('is-ready', !!link);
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
  // A tap anywhere but the menu (the brand, the page below) closes it too. iOS sends no click for
  // a tap on plain content, so a touch closes it on pointerdown.
  const outside = e => {
    if (nav.classList.contains('is-open') && !e.target.closest('.nav__menu, .nav__toggle')) setMenu(false);
  };
  document.addEventListener('pointerdown', outside);
  document.addEventListener('click', outside);
  // Crossing the 768px line either way leaves the menu closed (it only exists below it).
  window.matchMedia('(min-width: 768px)').addEventListener('change', () => setMenu(false));

  /* ---------- Scroll reveal ---------- */
  // Marks what has come into view with Effects off too: only the styles behind .anim hide anything.
  const reveals = $$('.reveal, .services');
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => { if (entry.isIntersecting) reveal(entry.target); });
  }, { threshold: 0.15, rootMargin: '0px 0px -10% 0px' });
  function reveal(el) {
    if (el.matches('.card, .pair')) {
      const grid = el.parentElement;
      const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      el.style.setProperty('--delay', (Array.prototype.indexOf.call(grid.children, el) % columns) * 80 + 'ms');
    } else if (el.classList.contains('services')) {
      Array.from(el.children).forEach((li, i) => li.style.setProperty('--delay', i * 120 + 'ms'));
    }
    el.classList.add('is-visible');
    io.unobserve(el);
  }
  reveals.forEach(el => io.observe(el));

  /* ---------- The Effects switch ---------- */
  // Everything that moves listens to the event "effects" on the document; its detail is true or false.
  const effects = $('.switch');
  const tellSwitch = () => effects.setAttribute('aria-checked', String(effectsOn()));

  // Runs a change that may alter heights further up, then scrolls what the visitor reads back to its place.
  function keepPlace(change) {
    const top = el => el.getBoundingClientRect().top;
    const here = window.scrollY > 0 && $$('main > section, .grid').filter(el => top(el) <= window.innerHeight * 0.4).pop();
    const before = here && top(here);
    change();
    if (here) window.scrollBy({ top: top(here) - before, behavior: 'instant' });
  }
  effects.addEventListener('click', () => {
    const on = !effectsOn();
    keepPlace(() => {
      if (on) reveals.filter(el => el.getBoundingClientRect().top < window.innerHeight).forEach(reveal);
      root.classList.toggle('anim', on);
      tellSwitch();
      document.dispatchEvent(new CustomEvent('effects', { detail: on }));
    });
    try { localStorage.setItem('lv-effects', on ? 'on' : 'off'); } catch (e) { /* blocked: the choice lasts for this page */ }
  });
  tellSwitch();

  /* ---------- Hero intro and rotating phrase (home page) ---------- */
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

  if (hero && effectsOn()) {
    // Start once the font is ready (at most 800 ms), one frame later, so the font swap happens while
    // the text is still hidden. The intro takes 1300 ms; the first phrase then holds 2500 ms.
    Promise.race([document.fonts.ready, wait(800)])
      .then(() => new Promise(requestAnimationFrame))
      .then(() => {
        hero.classList.add('is-loaded');
        swapTimer = setTimeout(swap, 3800);
      });
    // A page opened in a background tab turns visible before its intro (animation frames wait
    // while hidden); the intro then starts the rotation, so only a loaded hero resumes here.
    document.addEventListener('visibilitychange', () => {
      clearTimeout(swapTimer);
      if (document.visibilityState === 'visible' && hero.classList.contains('is-loaded')) swapTimer = setTimeout(swap, 2500);
    });
  } else if (hero) {
    hero.classList.add('is-loaded');
  }
  document.addEventListener('effects', e => {
    clearTimeout(swapTimer);
    if (hero && e.detail) swapTimer = setTimeout(swap, 2500);
  });

  /* ---------- Video cards: hover previews ---------- */
  const cardLinks = $$('.card__media');
  const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  let previewing = null; // the card link whose preview is playing or starting
  let intent = 0;        // the pending 120 ms hover-intent timer

  function startPreview(a) {
    if (previewing && previewing !== a) stopPreview(previewing);
    previewing = a;
    const v = $('.card__video', a);
    if (!v.hasAttribute('src')) v.src = a.dataset.videos.trim().split(/\s+/)[0];
    v.muted = true;
    v.play().then(() => {
      if (previewing === a) a.closest('.card').classList.add('is-previewing');
    }).catch(() => {});
  }
  function stopPreview(a) {
    if (previewing === a) previewing = null;
    const v = $('.card__video', a);
    a.closest('.card').classList.remove('is-previewing');
    v.pause();
    setTimeout(() => { if (previewing !== a) v.currentTime = 0; }, 400);
  }
  function stopPreviews() {
    clearTimeout(intent);
    if (previewing) stopPreview(previewing);
  }

  cardLinks.forEach(a => {
    a.addEventListener('pointerenter', e => {
      if (!effectsOn() || e.pointerType !== 'mouse' || !fineHover.matches) return;
      clearTimeout(intent);
      intent = setTimeout(() => startPreview(a), 120);
    });
    a.addEventListener('pointerleave', () => {
      clearTimeout(intent);
      stopPreview(a);
    });
  });
  document.addEventListener('effects', e => { if (!e.detail) stopPreviews(); });

  /* ---------- Lightbox ---------- */
  const lightbox = $('#lightbox');
  const player = $('.lightbox__video', lightbox);
  const closeBtn = $('.lightbox__close', lightbox);
  const prevBtn = $('.lightbox__prev', lightbox);
  const nextBtn = $('.lightbox__next', lightbox);
  const count = $('.lightbox__count', lightbox);
  const dialog = $('.lightbox__dialog', lightbox);
  // Everything but the lightbox goes inert while it is open: no focus, clicks or screen-reader
  // browsing behind the dialog.
  const background = Array.from(document.body.children).filter(el => el !== lightbox);
  let videos = [];
  let index = 0;
  let opener = null;
  let closeTimer = 0;
  let watcher = null; // the open lightbox's CloseWatcher, where the browser has one
  const isOpen = () => lightbox.classList.contains('is-open');

  function load(i) {
    const n = videos.length;
    index = (i + n) % n;
    player.poster = videos[index].replace(/^assets\/video\/(.+)\.mp4$/, 'assets/img/posters/$1.jpg'); // the film's own frame while it loads
    player.src = videos[index];
    player.muted = false;
    player.play().catch(() => {}); // refused autoplay leaves the paused player and its controls
    dialog.setAttribute('aria-label', 'Video: ' + opener.dataset.title + (n > 1 ? ', ' + (index + 1) + ' of ' + n : ''));
    count.textContent = (index + 1) + ' / ' + n;
    [prevBtn, nextBtn, count].forEach(el => { el.hidden = n === 1; });
  }

  function open(a) {
    stopPreviews();
    opener = a;
    videos = a.dataset.videos.trim().split(/\s+/);
    lightbox.style.setProperty('--rw', a.dataset.w);
    lightbox.style.setProperty('--rh', a.dataset.h);
    // Opened during a close's fade, the page is still locked (no scrollbar): keep the gap measured then.
    if (!root.classList.contains('is-locked')) root.style.setProperty('--scrollbar', window.innerWidth - root.clientWidth + 'px');
    root.classList.add('is-locked');
    clearTimeout(closeTimer);
    lightbox.hidden = false;
    void lightbox.offsetWidth; // reflow, so the opening transition starts from the closed state
    lightbox.classList.add('is-open');
    background.forEach(el => { el.inert = true; });
    // A close request (Android Back, or Esc while focus is inside the player's own controls,
    // where no key reaches the page) closes the video instead of leaving the site.
    if ('CloseWatcher' in window) { watcher = new CloseWatcher(); watcher.onclose = close; }
    load(0);
    closeBtn.focus();
  }

  function close() {
    if (!isOpen()) return;
    if (watcher) { watcher.destroy(); watcher = null; } // the next Back leaves the page as usual
    lightbox.classList.remove('is-open');
    background.forEach(el => { el.inert = false; });
    player.pause(); // the sound stops the moment it is dismissed; the frame fades out still
    closeTimer = setTimeout(() => {
      lightbox.hidden = true;
      player.removeAttribute('src');
      player.removeAttribute('poster');
      player.load();
      root.classList.remove('is-locked');
      root.style.removeProperty('--scrollbar');
      opener.focus();
    }, effectsOn() ? 400 : 0);
  }

  // Tab wraps between the dialog's first and last stops. A Tab from the video itself is left to
  // the browser: its own controls (seek bar, volume, fullscreen) are Tab stops inside it, and
  // with the page inert, focus that leaves after them can only come back into the dialog.
  function trap(e) {
    const stops = [closeBtn, player, prevBtn, nextBtn].filter(el => !el.hidden);
    const at = stops.indexOf(document.activeElement);
    const wrap = e.shiftKey ? at <= 0 : at === -1 || (at === stops.length - 1 && stops[at] !== player);
    if (wrap) {
      e.preventDefault();
      stops[e.shiftKey ? stops.length - 1 : 0].focus();
    }
  }

  // Everything with data-videos opens the lightbox: the cards, and the reel tile of How I Work.
  // The second click of a double-click on a card lands on the lightbox the first one opened: the
  // rest of that click sequence must not close it, pause the video or turn it fullscreen.
  let openingClicks = false;
  $$('[data-videos]').forEach(a => a.addEventListener('click', e => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // new tab, download…
    e.preventDefault();
    open(a);
    openingClicks = true;
  }));
  lightbox.addEventListener('click', e => {
    if (e.detail < 2) openingClicks = false; // a new click sequence belongs to the dialog again
    else if (openingClicks) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  lightbox.addEventListener('dblclick', e => {
    if (openingClicks) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  closeBtn.addEventListener('click', close);
  $$('[data-close]', lightbox).forEach(el => el.addEventListener('click', close));
  prevBtn.addEventListener('click', () => load(index - 1));
  nextBtn.addEventListener('click', () => load(index + 1));
  document.addEventListener('keydown', e => {
    if (!isOpen()) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'Tab') trap(e);
    else if (e.key === 'ArrowRight' && videos.length > 1) load(index + 1);
    else if (e.key === 'ArrowLeft' && videos.length > 1) load(index - 1);
  });

  /* ---------- Contact ---------- */
  const copy = $('.contact__copy');
  const address = $('.contact__address');
  const copyStatus = $('.contact__status');
  let copied = 0;
  function tellCopy(label, message, visible) {
    copy.textContent = label;
    copyStatus.textContent = message;
    copyStatus.classList.toggle('sr-only', !visible);
  }
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(address.textContent);
      tellCopy('Copied', 'Email address copied', false);
      clearTimeout(copied);
      copied = setTimeout(() => tellCopy('Copy email', '', false), 2000);
    } catch (e) { // no clipboard here, or it was refused: select the address, so that the keys copy it
      window.getSelection().selectAllChildren(address);
      tellCopy('Copy email', 'Press Ctrl+C to copy', true);
    }
  });
  $('[data-year]').textContent = Math.max(2026, new Date().getFullYear());

  // Last: if anything above throws, __lv stays unset and the head script's 3 s failsafe still
  // shows the page.
  window.__lv = true;
})();
