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
  const reveals = $$('.reveal');
  const oneLine = window.matchMedia('(min-width: 1200px)'); // from here on a row shows all its cards side by side
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => { if (entry.isIntersecting) reveal(entry.target); });
  }, { threshold: 0.15, rootMargin: '0px 0px -10% 0px' });
  function show(el, place) {
    if (place !== undefined) el.style.setProperty('--delay', place * 80 + 'ms');
    el.classList.add('is-visible');
    io.unobserve(el);
  }
  // Cards come one after the other. A row to swipe comes whole, with the cards outside the window.
  function reveal(el) {
    const wall = el.closest('.row__wall'), grid = el.matches('.card, .pair') && el.parentElement;
    if (wall) {
      const line = $$('.card', oneLine.matches ? wall.closest('.row') : wall);
      $$('.card', wall).forEach(card => {
        const place = line.indexOf(card);
        show(card, place);
        card.classList.add('is-rising'); // the delay belongs to this one movement
        setTimeout(() => card.classList.remove('is-rising'), place * 80 + 700);
      });
    } else if (grid) {
      const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      show(el, Array.prototype.indexOf.call(grid.children, el) % columns);
    } else show(el);
  }
  reveals.forEach(el => io.observe(el));

  /* ---------- The Effects switch ---------- */
  // Everything that moves listens to the event "effects" on the document; its detail is true or false.
  const effects = $('.switch');
  const tellSwitch = () => effects.setAttribute('aria-checked', String(effectsOn()));

  // Runs a change that may alter heights further up, then scrolls what the visitor reads back to its place.
  function keepPlace(change) {
    const top = el => el.getBoundingClientRect().top;
    const here = window.scrollY > 0 && $$('main > section, .row').filter(el => top(el) <= window.innerHeight * 0.4).pop();
    const before = here && top(here);
    change();
    if (here) window.scrollBy({ top: top(here) - before, behavior: 'instant' });
  }
  function setEffects(on) {
    keepPlace(() => {
      if (on) reveals.filter(el => el.getBoundingClientRect().top < window.innerHeight).forEach(reveal);
      root.classList.toggle('anim', on);
      tellSwitch();
      document.dispatchEvent(new CustomEvent('effects', { detail: on }));
    });
  }
  effects.addEventListener('click', () => {
    const on = !effectsOn();
    setEffects(on);
    try { localStorage.setItem('lv-effects', on ? 'on' : 'off'); } catch (e) { /* blocked: the choice lasts for this page */ }
  });
  tellSwitch();

  /* ---------- Where the first screen can stand in 3D (home page) ---------- */
  const view = $('.hero__view');
  const highEnough = window.matchMedia('(min-height: 540px)');
  const savesData = () => !!(navigator.connection && navigator.connection.saveData);
  let tooSlow = false;
  const in3D = () => !!view && effectsOn() && !tooSlow && highEnough.matches && !!window.WebGL2RenderingContext && !/[?&]scene=off\b/.test(location.search);

  /* ---------- Pictures further down (home page) ---------- */
  // The first screen loads first. After that, or with the first scroll, a row gets its pictures when it is one
  // window away; the styles hold them back until then. The printer gets all of them.
  const late = $$('.row, .contact');
  const near = new IntersectionObserver(entries => {
    entries.forEach(entry => { if (entry.isIntersecting) arrive(entry.target); });
  }, { root: document, rootMargin: '100% 0px' });
  function arrive(el) {
    if (el.classList.contains('is-near')) return;
    el.classList.add('is-near');
    near.unobserve(el);
    $$('.card__media', el).forEach(mirror);
  }
  const watch = () => late.forEach(el => { if (!el.classList.contains('is-near')) near.observe(el); });
  const loaded = new Promise(done => {
    if (document.readyState === 'complete') done();
    else window.addEventListener('load', done, { once: true });
  });
  loaded.then(() => setTimeout(watch, in3D() ? 4000 : 0)); // in 3D the first screen gets longer and the rows are far away: 4 s for that
  window.addEventListener('scroll', watch, { once: true, passive: true });
  window.addEventListener('beforeprint', () => late.forEach(arrive));

  /* ---------- Reflections ---------- */
  // The lowest 27 % of a picture or film, fading out upwards. The styles turn it upside down under its picture.
  // A card shows only the middle of a film that is wider than itself.
  function paint(canvas, picture) {
    const width = picture.videoWidth || picture.naturalWidth, height = picture.videoHeight || picture.naturalHeight;
    const part = canvas.closest('.card') ? Math.min(width, height * 9 / 16) : width;
    const x = canvas.getContext('2d'), fade = x.createLinearGradient(0, canvas.height, 0, 0);
    [[0, 0.58], [0.48, 0.13], [1, 0]].forEach(([at, alpha]) => fade.addColorStop(at, 'rgba(0, 0, 0, ' + alpha + ')'));
    x.globalCompositeOperation = 'copy';
    x.drawImage(picture, (width - part) / 2, height * 0.73, part, height * 0.27, 0, 0, canvas.width, canvas.height);
    x.globalCompositeOperation = 'destination-in';
    x.fillStyle = fade;
    x.fillRect(0, 0, canvas.width, canvas.height);
  }
  function mirror(link) {
    const canvas = document.createElement('canvas'), picture = $('.card__poster', link);
    canvas.className = 'mirror';
    canvas.width = 54;
    canvas.height = 26;
    canvas.setAttribute('aria-hidden', 'true');
    link.after(canvas);
    picture.decode().then(() => paint(canvas, picture)).catch(() => {}); // no picture, no reflection
  }
  const screens = $$('.hero__screens .card__media');
  screens.forEach(mirror);

  /* ---------- Films without sound ---------- */
  // The only place that starts or stops one: never more than one plays, and none behind the open player, without
  // Effects or with the browser's data saver on.
  const silent = {
    wanted: null, // plays, or goes on when the player closes
    resting: null, // the film of the first screen: plays when no card does
    held: false,
    play(video) {
      if (video === this.wanted || !effectsOn() || savesData()) return;
      if (this.wanted) this.drop(this.wanted);
      this.wanted = video;
      if (!this.held) run(video);
    },
    drop(video) {
      this.wanted = null;
      halt(video);
      if (video.closest('.card')) setTimeout(() => { if (this.wanted !== video) video.currentTime = 0; }, 400);
    },
    stop(video) {
      if (video !== this.wanted) return;
      this.drop(video);
      if (this.resting) this.play(this.resting);
    },
    rest(video) {
      if (video === this.resting) return;
      const before = this.resting;
      this.resting = video;
      if (video && (!this.wanted || this.wanted === before)) this.play(video);
      else if (!video) this.stop(before);
    },
    hold(on) {
      this.held = on;
      if (this.wanted) (on ? halt : run)(this.wanted);
    },
    wake() { // the browser may have stopped it
      if (this.wanted && !this.held) run(this.wanted);
    },
  };
  function run(video) {
    if (!video.hasAttribute('src')) video.src = video.parentElement.dataset.videos.trim().split(/\s+/)[0];
    video.muted = true;
    video.play().then(() => {
      if (silent.wanted !== video || silent.held) return;
      const card = video.closest('.card');
      if (!card) return; // the first screen shows its films in 3D
      card.classList.add('is-previewing');
      reflect(video);
    }).catch(() => {});
  }
  function halt(video) {
    const card = video.closest('.card'), canvas = card && $('.mirror', card);
    if (card) card.classList.remove('is-previewing');
    video.pause();
    if (canvas) paint(canvas, $('.card__poster', card));
  }
  // While a film plays, its reflection gets every new frame. A paused film keeps its last request, so only the newest loop goes on.
  let reflecting = 0;
  function reflect(video) {
    const canvas = $('.mirror', video.closest('.card')), mine = ++reflecting;
    const step = () => {
      if (mine !== reflecting || video.paused) return;
      paint(canvas, video);
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(step);
      else requestAnimationFrame(step);
    };
    if (canvas) step();
  }

  /* ---------- Back again ---------- */
  // After Back the browser shows this page as it was left. A choice made on the other page counts here too, unless the
  // address fixes it, and the film goes on. It also goes on when a phone returns from another app.
  window.addEventListener('pageshow', e => {
    if (!e.persisted) return;
    let chosen = null;
    try { chosen = localStorage.getItem('lv-effects'); } catch (x) { /* blocked: as it was */ }
    if (/^(on|off)$/.test(chosen) && (chosen === 'on') !== effectsOn() && !/[?&]motion=(on|off)\b/.test(location.search)) setEffects(chosen === 'on');
    silent.wake();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) silent.wake(); });

  /* ---------- Video cards ---------- */
  // One card at most stands in front: the one under the mouse, or in a row to swipe the one in the middle.
  const cardLinks = $$('.card .card__media');
  const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  const filmOf = card => $('.card__video', card);
  let lit = null;
  let home = null; // where the mouse met it
  const isHome = e => e.clientX >= home.left && e.clientX <= home.right && e.clientY >= home.top && e.clientY <= home.bottom;
  let intent = 0; // the pending 120 ms before a film starts
  function light(card) {
    if (lit) {
      lit.classList.remove('is-lit');
      ['--rx', '--ry', '--sx'].forEach(name => lit.style.removeProperty(name));
    }
    lit = card;
    home = null;
    if (card) card.classList.add('is-lit');
  }
  function letGo() {
    clearTimeout(intent);
    if (lit) silent.stop(filmOf(lit));
    light(null);
  }
  cardLinks.forEach(a => {
    const card = a.closest('.card'), inRow = !!card.closest('.row');
    const answers = e => effectsOn() && e.pointerType === 'mouse' && fineHover.matches && (!inRow || oneLine.matches);
    a.addEventListener('pointerenter', e => {
      if (!answers(e)) return;
      letGo();
      light(card);
      home = a.getBoundingClientRect();
      intent = setTimeout(() => silent.play(filmOf(card)), 120);
    });
    a.addEventListener('pointerleave', e => { if (answers(e) && lit === card && !isHome(e)) letGo(); });
    if (inRow) a.addEventListener('pointermove', e => {
      if (!answers(e) || lit !== card) return;
      const b = card.getBoundingClientRect(), part = v => Math.min(0.5, Math.max(-0.5, v - 0.5));
      const x = part((e.clientX - b.left) / b.width), y = part((e.clientY - b.top) / (b.width * 16 / 9));
      card.style.setProperty('--ry', (x * 13).toFixed(2) + 'deg');
      card.style.setProperty('--rx', (y * -9).toFixed(2) + 'deg');
      card.style.setProperty('--sx', (x * 130).toFixed(1) + '%');
    });
  });

  // Forward and turned, a card no longer covers every corner of its old place. It goes back when the mouse leaves that too.
  window.addEventListener('pointermove', e => {
    if (lit && home && !isHome(e) && !lit.contains(e.target)) letGo();
  }, { passive: true });

  /* ---------- The rows ---------- */
  // From 1200px a curved wall: every card knows how far it stands from the middle of its row.
  $$('.row').forEach(row => {
    const cards = $$('.card', row);
    cards.forEach((card, i) => card.style.setProperty('--k', i - (cards.length - 1) / 2));
  });
  // The landscape and the vanishing point give way to the mouse.
  const walls = $$('.row__wall').map(el => ({
    el, cards: $$('.card', el), arrows: $$('.row__arrows button', el.closest('.row__group')),
    middle: 0, aim: null, inView: false, enough: false, queued: false, timer: 0,
  }));
  const giving = [...$$('.row__land'), ...walls.map(wall => wall.el)];
  let mouse = 0, given = 0, gliding = false;
  function glide() {
    given += (mouse - given) * 0.09;
    if (Math.abs(mouse - given) < 0.002) given = mouse;
    giving.forEach(el => el.style.setProperty('--mx', given.toFixed(4)));
    gliding = given !== mouse;
    if (gliding) requestAnimationFrame(glide);
  }
  window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !effectsOn() || !oneLine.matches || !walls.some(wall => wall.inView)) return;
    mouse = e.clientX / window.innerWidth * 2 - 1;
    if (!gliding) {
      gliding = true;
      requestAnimationFrame(glide);
    }
  }, { passive: true });

  // Below 1200px a row to swipe. Its scroll position says which card is in the middle and how far the others are from it.
  const place = (wall, i) => wall.cards[i].offsetLeft - wall.cards[0].offsetLeft;
  function follow(wall) {
    const at = wall.el.scrollLeft, width = wall.cards[0].offsetWidth, last = wall.cards.length - 1;
    const far = wall.cards.map((card, i) => (place(wall, i) - at) / width);
    wall.middle = far.reduce((best, d, i) => (Math.abs(d) < Math.abs(far[best]) ? i : best), 0);
    wall.cards.forEach((card, i) => {
      const d = Math.abs(far[i]) < 0.01 ? 0 : Math.min(1.6, Math.max(-1.6, far[i]));
      card.style.setProperty('--d', d.toFixed(3));
      card.style.setProperty('--a', Math.abs(d).toFixed(3));
      card.classList.toggle('is-middle', i === wall.middle);
    });
    wall.arrows.forEach((arrow, i) => arrow.setAttribute('aria-disabled', String(wall.middle === (i ? last : 0))));
  }
  // While the row moves to a card, the next press of an arrow counts from there; at rest, from the card in the middle.
  function moves(wall) {
    clearTimeout(wall.timer);
    wall.timer = setTimeout(() => { wall.aim = null; }, 160);
  }
  function bring(wall, i) {
    moves(wall);
    wall.aim = Math.min(wall.cards.length - 1, Math.max(0, i));
    wall.el.scrollTo({ left: place(wall, wall.aim), behavior: effectsOn() ? 'smooth' : 'instant' });
  }
  // With Effects on, a tap on a card that stands aside brings it to the middle. Says whether it did.
  function bringToMiddle(a) {
    const wall = effectsOn() && !oneLine.matches && walls.find(w => w.el.contains(a));
    const i = wall ? wall.cards.indexOf(a.closest('.card')) : -1;
    if (!wall || i === wall.middle) return false;
    bring(wall, i);
    return true;
  }
  // The film in the middle of the row plays; with two rows in view, that of the one closer to the middle of the window.
  let settling = 0;
  function settle() {
    clearTimeout(settling);
    if (oneLine.matches || !effectsOn()) return;
    const off = wall => { const b = wall.el.getBoundingClientRect(); return Math.abs(b.top + b.bottom - window.innerHeight); };
    const wall = walls.filter(w => w.enough).sort((a, b) => off(a) - off(b))[0], card = wall ? wall.cards[wall.middle] : null;
    if (card === lit) return;
    letGo();
    light(card);
    if (card) silent.play(filmOf(card));
  }
  function settleSoon() {
    clearTimeout(settling);
    settling = setTimeout(settle, 160);
  }
  const seen = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const wall = walls.find(w => w.el === entry.target);
      wall.inView = entry.isIntersecting;
      wall.enough = entry.intersectionRatio >= 0.6 || entry.intersectionRect.height >= window.innerHeight * 0.6; // a window can be lower than a row
    });
    if (lit && walls.some(wall => !wall.enough && wall.cards.includes(lit))) settle();
    else settleSoon();
  }, { root: document, threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
  walls.forEach(wall => {
    follow(wall);
    seen.observe(wall.el);
    wall.arrows.forEach((arrow, i) => arrow.addEventListener('click', () => bring(wall, (wall.aim === null ? wall.middle : wall.aim) + (i ? 1 : -1))));
    wall.el.addEventListener('scroll', () => {
      if (!wall.queued) {
        wall.queued = true;
        requestAnimationFrame(() => {
          wall.queued = false;
          follow(wall);
        });
      }
      moves(wall);
      settleSoon();
    }, { passive: true });
  });
  window.addEventListener('resize', () => {
    walls.forEach(follow);
    settleSoon();
  }, { passive: true });
  oneLine.addEventListener('change', letGo);
  document.addEventListener('effects', e => {
    if (e.detail) settle();
    else letGo();
  });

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
  let shown = null;  // the link whose videos play
  let opener = null; // what was clicked: the focus goes back there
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
    dialog.setAttribute('aria-label', 'Video: ' + shown.dataset.title + (n > 1 ? ', ' + (index + 1) + ' of ' + n : ''));
    count.textContent = (index + 1) + ' / ' + n;
    [prevBtn, nextBtn, count].forEach(el => { el.hidden = n === 1; });
  }

  function open(a, from) {
    silent.hold(true);
    shown = a;
    opener = from;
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
      opener.focus({ preventScroll: true }); // on a phone turned to watch, the page must not run away
      silent.hold(false);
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

  // Everything with data-videos opens the lightbox: the first screen, the cards, and the reel tile of How I Work.
  // The second click of a double-click on a card lands on the lightbox the first one opened: the
  // rest of that click sequence must not close it, pause the video or turn it fullscreen.
  let openingClicks = false;
  function openByClick(a, from) {
    open(a, from);
    openingClicks = true;
  }
  $$('[data-videos]').forEach(a => a.addEventListener('click', e => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // new tab, download…
    e.preventDefault();
    if (e.detail && bringToMiddle(a)) return; // a key sends a click without a count: it opens at once
    openByClick(a, a);
  }));
  const playButton = $('.hero__play');
  if (playButton) playButton.addEventListener('click', () => {
    openByClick(view.scene ? screens[view.scene.front] : screens.find(a => a.dataset.title === 'Showreel'), playButton);
  });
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

  /* ---------- The first screen in 3D (home page) ---------- */
  // js/scene.js is asked for once the page has loaded and its text is on screen. Until the scene stands, without
  // Effects, in a low window, on paper and on a device that cannot do it, the pictures stand still in a still landscape.
  const painted = new Promise(done => {
    loaded.then(() => setTimeout(done, 1000)); // a browser without a record of the first text
    try {
      new PerformanceObserver(list => { if (list.getEntriesByName('first-contentful-paint').length) done(); }).observe({ type: 'paint', buffered: true });
    } catch (e) { /* see above */ }
  });
  let building = null;
  async function bringScene() {
    if (building || !in3D() || view.scene) return;
    const mine = building = new AbortController();
    try {
      await loaded;
      await painted;
      const { mount } = mine.signal.aborted ? {} : await import('./scene.js?v=2');
      if (!mine.signal.aborted) await mount(view, { silent, open: openByClick, keepPlace, signal: mine.signal, slow() { tooSlow = true; }, back: bringScene });
    } catch (e) { /* the still first screen stays */ }
    if (building === mine) building = null;
  }
  function takeSceneDown() {
    if (building) building.abort();
    building = null;
    if (view && view.scene) view.scene.destroy();
  }
  document.addEventListener('effects', e => (e.detail ? bringScene : takeSceneDown)());
  highEnough.addEventListener('change', () => (highEnough.matches ? bringScene : takeSceneDown)());
  window.addEventListener('beforeprint', takeSceneDown);
  window.addEventListener('afterprint', bringScene);
  bringScene();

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
