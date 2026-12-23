/* Browser tests for the portfolio; run from tests/browser/run.html (add ?grep=word to filter). */
const $ = (doc, s) => doc.querySelector(s);
const $$ = (doc, s) => [...doc.querySelectorAll(s)];
const op = (win, el) => win.getComputedStyle(el).opacity;
const mtx = (win, el, pseudo) => new win.DOMMatrix(win.getComputedStyle(el, pseudo).transform);
const docY = (win, el) => el.getBoundingClientRect().top + win.scrollY;
const key = (win, doc, k, extra = {}) => doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra }));
const SHOWN = '.reveal, .hero__label, .hero__tagline, .hero__actions, .hero__media';

T.test('classes: js and anim are set when motion is on', async () => {
  const { win, doc } = await T.openSite();
  T.assert(doc.documentElement.classList.contains('js') && doc.documentElement.classList.contains('anim'), 'classes');
  T.eq(win.__lv, true, 'main.js ran');
});
T.test('classes: motion=off has no anim class and shows everything', async () => {
  const { win, doc } = await T.openSite({ motion: 'off' });
  T.assert(!doc.documentElement.classList.contains('anim'), 'no anim');
  for (const el of $$(doc, SHOWN)) T.eq(op(win, el), '1', 'visible: ' + el.className);
});
T.test('failsafe: without main.js the page shows fully after 3 s', async () => {
  const { win, doc } = await T.openSite({ strip: 'main' });
  T.assert(doc.documentElement.classList.contains('anim'), 'anim was on');
  await T.wait(3300);
  const c = doc.documentElement.classList;
  T.assert(!c.contains('js') && !c.contains('anim'), 'classes removed');
  for (const el of $$(doc, SHOWN)) T.eq(op(win, el), '1', 'visible: ' + el.className);
  for (const el of $$(doc, '.hero__word-inner')) T.eq(win.getComputedStyle(el).transform, 'none', 'name shown');
});
T.test('failsafe: dropping anim reveals everything, and main.js never re-adds it', async () => {
  const { win, doc } = await T.openSite();
  doc.documentElement.classList.remove('anim');
  await T.frames(win);
  for (const el of $$(doc, SHOWN)) T.eq(op(win, el), '1', 'visible: ' + el.className);
  const src = await (await fetch('/js/main.js')).text();
  T.assert(!/classList\.(add|toggle)\([^)]*['"]anim['"]/.test(src), 'main.js never adds anim');
});
// main.js that starts and then throws (here like Safari 13, which has no
// MediaQueryList.addEventListener) must leave the failsafe armed, so the page still shows.
T.test('failsafe: main.js that throws during setup still lets the page show', async () => {
  const { win, doc } = await T.openSite({ strip: 'main' });
  Object.defineProperty(win.MediaQueryList.prototype, 'addEventListener', { configurable: true, value: undefined });
  const errors = [];
  win.addEventListener('error', e => { errors.push(e.message); e.preventDefault(); });
  T.assert(doc.documentElement.classList.contains('anim'), 'failsafe not fired yet');
  const s = doc.createElement('script'); s.src = '/js/main.js'; doc.body.appendChild(s);
  await T.waitFor(() => errors.length > 0, 2000, 'main.js threw');
  await T.wait(3300);
  T.assert(!doc.documentElement.classList.contains('anim'), 'anim removed by the failsafe');
  for (const el of $$(doc, SHOWN)) T.eq(op(win, el), '1', 'visible: ' + el.className);
  for (const el of $$(doc, '.hero__word-inner')) T.eq(win.getComputedStyle(el).transform, 'none', 'name shown');
});
T.test('no-JS: complete page, MP4 links, nav links in a row on phones', async () => {
  const { win, doc } = await T.openSite({ strip: 'scripts', width: 375 });
  const root = doc.documentElement;
  T.assert(!root.classList.contains('js'), 'no js class');
  const links = $$(doc, '.card__media');
  const cards = $$(doc, '.card');
  T.assert(cards.length > 0 && links.length === cards.length, 'an MP4 link on each of the ' + cards.length + ' cards');
  for (const a of links) T.assert(/^assets\/video\/[a-z0-9-]+\.mp4$/.test(a.getAttribute('href')), 'mp4 href');
  for (const el of $$(doc, SHOWN)) T.eq(op(win, el), '1', 'visible: ' + el.className);
  T.eq(win.getComputedStyle($(doc, '.nav__toggle')).display, 'none', 'no hamburger');
  T.assert($(doc, '.nav__link[href="#contact"]').getBoundingClientRect().width > 0, 'links shown');
  T.eq(root.scrollWidth, root.clientWidth, 'no horizontal overflow');
});
// Without JS (or when the 3 s failsafe fires) the phone bar wraps into two rows: brand, then links.
T.test('no-JS: on a phone the two-row nav bar has room above the brand', async () => {
  const { win, doc } = await T.openSite({ strip: 'scripts', width: 375 });
  const r = doc.createRange(); r.selectNodeContents($(doc, '.nav__brand'));
  const top = r.getBoundingClientRect().top;
  T.assert(top >= 8, 'brand text starts ' + top.toFixed(1) + 'px from the top');
  const nav = $(doc, '.nav').getBoundingClientRect();
  const rows = ['.nav__brand', '.nav__menu'].map(s => s + ' ' + Math.round($(doc, s).getBoundingClientRect().top) + '-' + Math.round($(doc, s).getBoundingClientRect().bottom)).join(', ');
  T.assert($(doc, '.nav__link[href="#work"]').getBoundingClientRect().bottom <= nav.bottom + 0.5, 'links inside the bar');
  T.near(parseFloat(win.getComputedStyle(doc.documentElement).scrollPaddingTop), nav.height, 0.5, 'anchors land below the bar (' + rows + ')');
});
T.test('no-JS: where the nav fits one row the bar stays 64px', async () => {
  const { doc } = await T.openSite({ strip: 'scripts', width: 700 });
  const mid = s => { const b = $(doc, s).getBoundingClientRect(); return (b.top + b.bottom) / 2; };
  T.near(mid('.nav__link[href="#work"]'), mid('.nav__brand'), 2, 'brand and links share one row');
  T.near($(doc, '.nav').getBoundingClientRect().height, 64, 0.5, 'bar height');
});
// tests/ is published with the site, so the preview must not show a page from another address there.
T.test('stripped preview: writes only pages of this folder', async () => {
  const frame = document.createElement('iframe');
  frame.src = '/tests/browser/stripped.html?strip=main&page=' + encodeURIComponent('//' + location.host + '/index.html');
  const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
  document.body.appendChild(frame);
  await loaded; await T.wait(1000);
  const title = frame.contentDocument.title;
  frame.remove();
  T.eq(title, 'Portfolio without scripts', 'the empty preview stays');
});
T.test('no-JS: the five menu links fit one row on a phone from 360px up', async () => {
  for (const page of ['index.html', 'how-i-work.html']) {
    const { win, doc } = await T.openSite({ page, strip: 'scripts', width: 360 });
    doc.documentElement.style.scrollbarWidth = 'none'; // a phone's scrollbar takes no room
    T.eq(doc.documentElement.clientWidth, 360, 'the whole width');
    const links = $$(doc, '.nav__link').map(a => a.getBoundingClientRect());
    T.eq(links.map(b => b.top), Array(5).fill(links[0].top), page + ', one row');
    T.assert(links[4].right <= 340, page + ', the last link ends at ' + links[4].right);
    T.near(parseFloat(win.getComputedStyle(doc.documentElement).scrollPaddingTop), $(doc, '.nav').getBoundingClientRect().height, 0.5, page + ', anchors land below the bar');
  }
});
T.test('nav: backdrop fades in after 40px of scrolling', async () => {
  const { win, doc } = await T.openSite();
  const nav = $(doc, '.nav'), backdrop = () => win.getComputedStyle(nav, '::before').opacity;
  await T.scrollToY(win, 41); T.assert(nav.classList.contains('is-scrolled'), 'at 41');
  await T.wait(500); T.eq(backdrop(), '1', 'backdrop shown');
  await T.scrollToY(win, 39); T.assert(!nav.classList.contains('is-scrolled'), 'at 39');
  await T.wait(500); T.eq(backdrop(), '0', 'backdrop hidden');
});
// The muted links must stay readable (WCAG AA, 4.5:1) with the darkest content, black, scrolled
// under the frosted backdrop.
T.test('nav: muted links keep 4.5:1 contrast over black content', async () => {
  const { win, doc } = await T.openSite();
  const nums = s => s.match(/[\d.]+/g).map(Number);
  const lum = rgb => rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [r, g, b, a = 1] = nums(win.getComputedStyle($(doc, '.nav'), '::before').backgroundColor);
  const back = lum([r, g, b].map(c => c * a));
  const text = lum(nums(win.getComputedStyle($(doc, '.nav__link:not(.is-active)')).color).slice(0, 3));
  const ratio = (back + 0.05) / (text + 0.05);
  T.assert(ratio >= 4.5, 'contrast ' + ratio.toFixed(2) + ':1');
});
T.test('progress bar follows the scroll position', async () => {
  const { win, doc } = await T.openSite();
  const bar = $(doc, '.progress__bar'), max = doc.documentElement.scrollHeight - win.innerHeight;
  await T.scrollToY(win, 0); T.near(mtx(win, bar).a, 0, 0.01, 'top');
  await T.scrollToY(win, max / 2); T.near(mtx(win, bar).a, 0.5, 0.02, 'middle');
  await T.scrollToY(win, max); T.near(mtx(win, bar).a, 1, 0.01, 'bottom');
});
T.test('nav: active link and underline follow the section in view', async () => {
  const { win, doc } = await T.openSite();
  await T.scrollToY(win, docY(win, $(doc, '#work')));
  const link = $(doc, '.nav__link[href="#work"]');
  T.assert(link.classList.contains('is-active') && link.getAttribute('aria-current') === 'true', 'work active');
  T.eq($$(doc, '.nav__link.is-active').length, 1, 'only one');
  await T.wait(800);
  const ind = $(doc, '.nav__indicator');
  T.assert(ind.classList.contains('is-ready') && op(win, ind) === '1', 'underline shown');
  T.near(mtx(win, ind).e, link.offsetLeft, 1, 'underline x');
  T.near(mtx(win, ind).a, link.offsetWidth / 100, 0.02, 'underline width');
});
T.test('nav: scrolling marks the four sections and never the link to another page', async () => {
  const { win, doc } = await T.openSite({ motion: 'off' });
  const seen = [], end = doc.documentElement.scrollHeight - win.innerHeight;
  for (let y = 0; y < end + 300; y += 300) {
    await T.scrollToY(win, y);
    const active = $$(doc, '.nav__link.is-active').map(a => a.getAttribute('href')).join(' + ');
    if (seen[seen.length - 1] !== active) seen.push(active);
    T.eq($(doc, '.nav__link[href="how-i-work.html"]').getAttribute('aria-current'), null, 'other page at ' + y + 'px');
  }
  T.eq(seen, ['#home', '#about', '#work', '#contact'], 'active links from top to bottom');
});
// So low that the first section starts below the line where a section becomes active.
T.test('nav: in a very low window the script still runs and Home is active', async () => {
  const { win, doc } = await T.openSite({ height: 120 });
  T.assert($(doc, '#home').getBoundingClientRect().top > win.innerHeight * 0.4, 'Home starts below the line');
  T.eq(win.__lv, true, 'main.js ran');
  T.eq($$(doc, '.nav__link.is-active').map(a => a.textContent), ['Home'], 'active link');
});
T.test('nav: Contact is active at the bottom of a tall window', async () => {
  const { win, doc } = await T.openSite({ height: 1200 });
  await T.scrollToY(win, doc.documentElement.scrollHeight);
  T.assert($(doc, '.nav__link[href="#contact"]').classList.contains('is-active'), 'contact active');
});
T.test('about: the line to How I Work looks like the contact links', async () => {
  const { win, doc } = await T.openSite();
  const color = s => win.getComputedStyle($(doc, s)).color;
  T.eq(color('.about__more a'), 'rgb(37, 99, 235)', 'accent');
  T.eq(color('.about__more a'), color('.contact__line a'), 'same as the contact links');
});
T.test('reveal: elements reveal once and stay revealed', async () => {
  const { win, doc } = await T.openSite();
  const h = $(doc, '#work .section__title');
  T.eq(op(win, h), '0', 'hidden before');
  T.near(mtx(win, h).f, 24, 0.5, 'starts 24px lower');
  await T.scrollToY(win, docY(win, h) - 200);
  await T.waitFor(() => h.classList.contains('is-visible'), 1500, 'revealed');
  await T.scrollToY(win, 0); await T.wait(100);
  T.assert(h.classList.contains('is-visible'), 'still revealed');
});
T.test('reveal: cards in one row are staggered 80 ms per column', async () => {
  let { win, doc } = await T.openSite({ width: 1280 });
  let grid = $$(doc, '.grid')[0];
  await T.scrollToY(win, docY(win, grid) - 100);
  await T.waitFor(() => [...grid.children].every(c => c.classList.contains('is-visible')), 1500, '4-up revealed');
  T.eq([...grid.children].map(c => c.style.getPropertyValue('--delay')), ['0ms', '80ms', '160ms', '240ms'], '4 columns');
  ({ win, doc } = await T.openSite({ width: 700 }));
  grid = $$(doc, '.grid')[1];
  await T.scrollToY(win, docY(win, grid) - 100);
  await T.waitFor(() => grid.children[1].classList.contains('is-visible'), 1500, 'row 1');
  await T.scrollToY(win, docY(win, grid.children[2]) - 100);
  await T.waitFor(() => grid.children[2].classList.contains('is-visible'), 1500, 'row 2');
  T.eq([...grid.children].map(c => c.style.getPropertyValue('--delay')), ['0ms', '80ms', '0ms'], '2 columns');
});
T.test('services fade in one after another, 120 ms apart', async () => {
  const { win, doc } = await T.openSite();
  const ul = $(doc, '.services');
  await T.scrollToY(win, docY(win, ul) - 300);
  await T.waitFor(() => ul.classList.contains('is-visible'), 1500, 'visible');
  T.eq($$(doc, '.services__item').map(li => li.style.getPropertyValue('--delay')), ['0ms', '120ms', '240ms', '360ms', '480ms'], 'delays');
});
T.test('contact: underline draws from the left when the heading enters', async () => {
  const { win, doc } = await T.openSite();
  const u = $(doc, '.contact__underline');
  T.near(mtx(win, u, '::after').a, 0, 0.01, 'not drawn yet');
  T.eq(win.getComputedStyle(u, '::after').transformOrigin.split(' ')[0], '0px', 'from the left');
  await T.scrollToY(win, doc.documentElement.scrollHeight);
  await T.wait(1500);
  T.near(mtx(win, u, '::after').a, 1, 0.01, 'drawn');
});
// Print / Save as PDF must include every section, scrolled to or not: the page's print rules,
// applied on screen, take a fresh page to its final state.
const applyPrintRules = doc => {
  const print = [...doc.styleSheets]
    .flatMap(s => { try { return [...s.cssRules]; } catch (e) { return []; } }) // cross-origin font CSS
    .filter(r => r.media && r.media.mediaText === 'print');
  T.assert(print.length > 0, 'print rules');
  const style = doc.createElement('style');
  style.textContent = print.map(r => [...r.cssRules].map(x => x.cssText).join('\n')).join('\n');
  doc.head.appendChild(style);
};
T.test('print: sections not yet scrolled to still print', async () => {
  const { win, doc } = await T.openSite();
  T.eq(op(win, $(doc, '.contact__cta')), '0', 'hidden on screen before scrolling');
  applyPrintRules(doc);
  for (const el of $$(doc, '.reveal, .services__item')) {
    T.eq(op(win, el), '1', 'shown: ' + el.className);
    T.eq(win.getComputedStyle(el).transform, 'none', 'in place: ' + el.className);
  }
  T.near(mtx(win, $(doc, '.contact__underline'), '::after').a, 1, 0.01, 'underline drawn');
});
T.test('phone menu: opens, and closes on a link tap, a second tap and Esc', async () => {
  const { win, doc } = await T.openSite({ width: 375 });
  const nav = $(doc, '.nav'), btn = $(doc, '.nav__toggle');
  btn.click();
  T.assert(nav.classList.contains('is-open') && btn.getAttribute('aria-expanded') === 'true', 'open');
  $(doc, '.nav__link[href="#about"]').click();
  T.eq(btn.getAttribute('aria-expanded'), 'false', 'closed by link');
  btn.click(); btn.click();
  T.assert(!nav.classList.contains('is-open'), 'closed by a second tap');
  btn.click(); key(win, doc, 'Escape');
  T.assert(!nav.classList.contains('is-open'), 'closed by Esc');
  T.eq(doc.activeElement, btn, 'focus back on the button');
});
// iOS sends no click for a tap on plain content, so a touch outside closes the menu on pointerdown.
T.test('phone menu: a tap on the brand or outside the menu closes it', async () => {
  const { win, doc } = await T.openSite({ width: 375 });
  const nav = $(doc, '.nav'), btn = $(doc, '.nav__toggle'), isMenuOpen = () => nav.classList.contains('is-open');
  const down = el => el.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true }));
  btn.click(); $(doc, '.nav__brand').click();
  T.assert(!isMenuOpen(), 'closed by a tap on the brand');
  btn.click(); down($(doc, '#about'));
  T.assert(!isMenuOpen(), 'closed by a touch outside');
  btn.click(); down($(doc, '.nav__links')); $(doc, '.nav__links').click();
  T.assert(isMenuOpen(), 'a tap inside the menu leaves it open');
});
T.test('resizing to desktop with the phone menu open resets it and realigns the underline', async () => {
  const { win, doc, frame } = await T.openSite({ width: 375 });
  $(doc, '.nav__toggle').click();
  frame.style.width = '1280px';
  await T.frames(win, 3); await T.wait(800);
  T.assert(!$(doc, '.nav').classList.contains('is-open'), 'menu reset');
  T.eq($(doc, '.nav__toggle').getAttribute('aria-expanded'), 'false', 'aria reset');
  const link = $(doc, '.nav__link.is-active'), ind = $(doc, '.nav__indicator');
  T.near(mtx(win, ind).e, link.offsetLeft, 1, 'underline x');
  T.near(mtx(win, ind).a, link.offsetWidth / 100, 0.02, 'underline width');
});
const phrase = doc => $(doc, '.rotator__item.is-active .accent').textContent;
const loaded = doc => T.waitFor(() => $(doc, '.hero').classList.contains('is-loaded'), 1500, 'is-loaded');
T.test('hero: starting states while main.js is held back', async () => {
  const { win, doc } = await T.openSite({ strip: 'main' });
  const label = $(doc, '.hero__label'), photo = $(doc, '.hero__media'), word = $(doc, '.hero__word-inner');
  T.eq([op(win, label), op(win, photo)], ['0', '0'], 'hidden');
  T.near(mtx(win, label).f, 16, 0.5, 'label 16px lower');
  T.near(mtx(win, photo).a, 1.04, 0.001, 'photo at 1.04');
  T.assert(mtx(win, word).f >= word.offsetHeight - 1, 'word below its mask');
});
T.test('hero: intro plays to its final state after load', async () => {
  const { win, doc } = await T.openSite(); await loaded(doc); await T.wait(1500);
  for (const s of ['.hero__label', '.hero__tagline', '.hero__actions', '.hero__media']) T.eq(op(win, $(doc, s)), '1', s);
  T.near(mtx(win, $(doc, '.hero__label')).f, 0, 0.01, 'label in place');
  T.near(mtx(win, $(doc, '.hero__media')).a, 1, 0.001, 'photo at 1');
  for (const w of $$(doc, '.hero__word-inner')) T.near(mtx(win, w).f, 0, 0.01, 'word in place');
});
T.test('hero: words 100 ms apart; label, tagline, buttons at 500/580/660 ms; photo at 100 ms', async () => {
  const { win, doc } = await T.openSite(); await loaded(doc);
  const d = el => win.getComputedStyle(el).transitionDelay.split(',')[0].trim();
  T.eq($$(doc, '.hero__word-inner').map(d), ['0s', '0.1s'], 'words');
  T.eq(['.hero__label', '.hero__tagline', '.hero__actions', '.hero__media'].map(s => d($(doc, s))), ['0.5s', '0.58s', '0.66s', '0.1s'], 'sequence');
});
T.test('rotator: stop the scroll → tell a story → sell → connect → wraps, every 2.5 s', async () => {
  const { win, doc } = await T.openSite();
  T.eq(phrase(doc), 'stop the scroll', 'first');
  T.eq(win.getComputedStyle($(doc, '.rotator__item.is-active .accent')).color, 'rgb(37, 99, 235)', 'phrase in accent');
  T.eq(win.getComputedStyle($(doc, '.rotator__item.is-active')).color, 'rgb(17, 17, 17)', 'full stop stays #111');
  await T.waitFor(() => phrase(doc) === 'tell a story', 6000, 'second');
  const t0 = performance.now();
  await T.waitFor(() => phrase(doc) === 'sell', 4000, 'third');
  T.near(performance.now() - t0, 2500, 300, 'interval');
  await T.waitFor(() => phrase(doc) === 'connect', 4000, 'fourth');
  await T.waitFor(() => phrase(doc) === 'stop the scroll', 4000, 'wraps');
});
T.test('rotator: the box keeps its width, and the old phrase leaves', async () => {
  const { doc } = await T.openSite();
  const box = $(doc, '.rotator'), w0 = box.getBoundingClientRect().width;
  await T.waitFor(() => phrase(doc) === 'tell a story', 6000, 'swapped');
  T.assert($$(doc, '.rotator__item')[0].classList.contains('is-leaving'), 'old phrase leaving');
  await T.wait(600);
  T.eq($$(doc, '.rotator__item.is-leaving').length, 0, 'leaving cleared after 500 ms');
  T.near(box.getBoundingClientRect().width, w0, 0.5, 'width');
});
T.test('rotator: pauses while the tab is hidden', async () => {
  const { win, doc } = await T.openSite();
  await T.waitFor(() => phrase(doc) === 'tell a story', 6000, 'running');
  const vis = v => { Object.defineProperty(doc, 'visibilityState', { configurable: true, get: () => v }); doc.dispatchEvent(new win.Event('visibilitychange')); };
  vis('hidden'); await T.wait(3200);
  T.eq(phrase(doc), 'tell a story', 'paused');
  vis('visible');
  await T.waitFor(() => phrase(doc) === 'sell', 3500, 'resumed');
});
// A page opened in a background tab turns visible before its intro (animation frames are paused
// while hidden), so the visibility handler must not start a second rotation of its own.
T.test('rotator: a page loaded hidden rotates once every 2.5 s after the intro', async () => {
  const { win, doc } = await T.openSite({ strip: 'main' });
  let state = 'hidden';
  Object.defineProperty(doc, 'visibilityState', { configurable: true, get: () => state });
  const s = doc.createElement('script'); s.src = '/js/main.js';
  s.onload = () => { state = 'visible'; doc.dispatchEvent(new win.Event('visibilitychange')); };
  doc.body.appendChild(s);
  await loaded(doc);
  const t0 = performance.now(), swaps = [];
  let last = phrase(doc);
  await T.waitFor(() => {
    const p = phrase(doc);
    if (p !== last) { swaps.push(performance.now() - t0); last = p; }
    return performance.now() - t0 > 6600;
  }, 7000, 'watching');
  T.eq(swaps.length, 2, 'swaps in 6.6 s (at ' + swaps.map(Math.round).join(', ') + ' ms)');
  T.near(swaps[0], 3800, 300, 'first swap after the intro');
  T.near(swaps[1] - swaps[0], 2500, 300, 'then every 2.5 s');
});
T.test('rotator: reduced motion shows "stop the scroll" only', async () => {
  const { win, doc } = await T.openSite({ motion: 'off' });
  T.assert($(doc, '.hero').classList.contains('is-loaded'), 'loaded at once');
  await T.wait(3500);
  T.eq(phrase(doc), 'stop the scroll', 'static');
  T.eq($$(doc, '.rotator__item').filter(el => win.getComputedStyle(el).opacity !== '0').length, 1, 'one phrase visible');
});
// A slow phone shows the page in its own font until Inter arrives, and that font is narrower. The hero must
// break its lines at the same places in both, or the buttons and the showreel jump down.
T.test('hero: nothing moves when Inter replaces the font of the device', async () => {
  const { win, doc, frame } = await T.openSite({ motion: 'off' });
  doc.documentElement.style.scrollbarWidth = 'none'; // a phone's scrollbar takes no room
  await doc.fonts.ready;
  T.assert([...doc.fonts].some(f => f.family.includes('Inter') && f.status === 'loaded'), 'Inter is here (needs the internet)');
  const inter = win.getComputedStyle(doc.body).fontFamily, device = inter.replace(/^"?Inter"?, /, '');
  const look = font => {
    doc.body.style.fontFamily = font;
    return [box($(doc, '.nav__brand')).width, ...['.hero__actions', '.hero__media', '#about'].map(s => Math.round(docY(win, $(doc, s))))];
  };
  const moved = [];
  for (const width of [320, 331, 360, 375, 390, 405, 412, 430, 768, 1024, 1055, 1280]) {
    frame.style.width = width + 'px';
    const [narrow, ...before] = look(device), [wide, ...after] = look(inter);
    T.assert(win.innerWidth === width && wide > narrow + 1, width + 'px: Inter is the wider font (' + narrow + ', ' + wide + ')');
    if (before.join() !== after.join()) moved.push(width + 'px ' + before.join('/') + ' > ' + after.join('/'));
  }
  T.eq(moved, [], 'buttons/showreel/About');
});
const card =(doc, title) => $$(doc, '.card__media').find(a => a.dataset.title === title);
const lb = doc => $(doc, '#lightbox');
const lbv = doc => $(doc, '.lightbox__video');
const isOpen = doc => !lb(doc).hidden && lb(doc).classList.contains('is-open');
const enter = (win, el) => el.dispatchEvent(new win.PointerEvent('pointerenter', { pointerType: 'mouse' }));
const leave = (win, el) => el.dispatchEvent(new win.PointerEvent('pointerleave', { pointerType: 'mouse' }));

T.test('lightbox: a card opens its video with sound and controls', async () => {
  const { win, doc } = await T.openSite();
  card(doc, 'Zunari').click();
  T.assert(isOpen(doc), 'open');
  T.assert(lbv(doc).getAttribute('src').endsWith('assets/video/zunari.mp4'), 'src');
  T.eq([lbv(doc).muted, lbv(doc).controls, lbv(doc).loop], [false, true, false], 'sound, controls, stops at the end');
  T.eq([lb(doc).style.getPropertyValue('--rw'), lb(doc).style.getPropertyValue('--rh')], ['720', '912'], 'uncropped 4:5 frame');
  T.eq(doc.activeElement, $(doc, '.lightbox__close'), 'focus on close');
  T.assert(doc.documentElement.classList.contains('is-locked'), 'scroll locked');
  T.assert(['.lightbox__prev', '.lightbox__next', '.lightbox__count'].every(s => $(doc, s).hidden), 'no stepping for one video');
  key(win, doc, 'ArrowRight');
  T.assert(lbv(doc).getAttribute('src').endsWith('zunari.mp4'), 'arrow keys do nothing for one video');
  T.eq($(doc, '#lightbox-title').textContent, 'Zunari video', 'dialog title');
});
T.test('showreel: on the first screen, whole, on a desktop and on a phone', async () => {
  for (const [width, height] of [[1440, 900], [1280, 720], [1024, 768], [390, 844], [375, 667]]) {
    const { win, doc } = await T.openSite({ width, height, motion: 'off' });
    const r = card(doc, 'Showreel').getBoundingClientRect(), at = width + 'x' + height + ': ';
    T.assert(r.top >= $(doc, '.nav').getBoundingClientRect().bottom && r.bottom <= win.innerHeight, at + 'film at ' + Math.round(r.top) + '-' + Math.round(r.bottom));
    T.near(r.width / r.height, 16 / 9, 0.02, at + 'uncropped 16:9');
    T.eq(op(win, $(doc, '.hero .card__pill')), '1', at + 'Play button shown without hovering');
    T.eq(doc.documentElement.scrollWidth, doc.documentElement.clientWidth, at + 'no horizontal overflow');
  }
});
T.test('showreel: plays with sound in the lightbox', async () => {
  const { win, doc } = await T.openSite();
  card(doc, 'Showreel').click();
  T.assert(isOpen(doc) && lbv(doc).getAttribute('src').endsWith('assets/video/showreel.mp4'), 'open');
  T.eq(lbv(doc).muted, false, 'sound');
  // A scripted click is no user gesture, so some browsers refuse sound here: mute to prove the file plays.
  lbv(doc).muted = true;
  await lbv(doc).play();
  await T.waitFor(() => lbv(doc).currentTime > 0.3, 8000, 'playing');
  T.eq([lbv(doc).videoWidth, lbv(doc).videoHeight], [1920, 1080], 'frame');
});
T.test('lightbox: every card opens its own video with sound', async () => {
  const { win, doc } = await T.openSite();
  for (const a of $$(doc, '.card__media')) {
    a.click();
    T.assert(isOpen(doc) && lbv(doc).getAttribute('src') === a.getAttribute('href') && !lbv(doc).muted, a.dataset.title);
    key(win, doc, 'Escape');
    await T.waitFor(() => lb(doc).hidden, 1000, 'closed: ' + a.dataset.title);
  }
});
T.test('lightbox: Esc closes, clears the video and returns focus to the card', async () => {
  const { win, doc } = await T.openSite();
  const a = card(doc, 'Zunari'); a.click(); key(win, doc, 'Escape');
  await T.waitFor(() => lb(doc).hidden, 1000, 'hidden');
  T.assert(!lbv(doc).hasAttribute('src'), 'src cleared');
  T.eq(doc.activeElement, a, 'focus returned');
  T.assert(!doc.documentElement.classList.contains('is-locked'), 'scroll unlocked');
});
// A close request (Android Back, or Esc while focus is inside the player's own controls, where no
// key event reaches the page) closes the video instead of leaving the site. Closing it any other
// way gives the request back, so the next Back leaves the page as usual.
T.test('lightbox: a close request (phone Back) closes it; closing otherwise releases Back', async () => {
  const { win, doc } = await T.openSite();
  T.assert('CloseWatcher' in win, 'this browser has CloseWatcher');
  const made = [];
  win.CloseWatcher = class extends win.CloseWatcher {
    constructor(...args) { super(...args); this.destroyed = false; made.push(this); }
    destroy() { this.destroyed = true; super.destroy(); }
  };
  const a = card(doc, 'Zunari');
  a.click();
  T.eq(made.length, 1, 'a close watcher while open');
  made[0].requestClose();
  await T.waitFor(() => lb(doc).hidden, 1000, 'closed by the request');
  T.eq(doc.activeElement, a, 'focus back on the card');
  card(doc, 'Brightday').click();
  T.eq(made.length, 2, 'a new watcher for the next video');
  $(doc, '.lightbox__close').click();
  T.assert(made[1].destroyed, 'closing with the button gives Back back');
});
T.test('lightbox: backdrop click closes', async () => {
  const { doc } = await T.openSite();
  card(doc, 'Brightday').click();
  T.assert(isOpen(doc), 'open first');
  $(doc, '.lightbox__backdrop').click();
  await T.waitFor(() => lb(doc).hidden, 1000, 'hidden');
});
T.test('lightbox: Real Estate steps through three videos and wraps', async () => {
  const { win, doc } = await T.openSite();
  card(doc, 'Real Estate Reel').click();
  const at = (n, msg) => T.assert(lbv(doc).getAttribute('src').endsWith(`real-estate-${n}.mp4`) && $(doc, '.lightbox__count').textContent === `${n} / 3`, msg);
  at(1, 'first');
  $(doc, '.lightbox__next').click(); at(2, 'next button');
  key(win, doc, 'ArrowRight'); at(3, 'arrow right');
  key(win, doc, 'ArrowRight'); at(1, 'wraps forward');
  key(win, doc, 'ArrowLeft'); at(3, 'wraps back');
  T.assert(!$(doc, '.lightbox__prev').hidden && !$(doc, '.lightbox__next').hidden, 'arrows shown');
  T.eq($(doc, '#lightbox-title').textContent, 'Real Estate Reel video 3 of 3', 'title names the position');
});
T.test('lightbox: Tab and Shift+Tab stay inside the dialog', async () => {
  const { win, doc } = await T.openSite();
  card(doc, 'Real Estate Reel').click();
  $(doc, '.lightbox__close').focus(); key(win, doc, 'Tab', { shiftKey: true });
  T.eq(doc.activeElement, $(doc, '.lightbox__next'), 'shift+tab from first → last');
  key(win, doc, 'Tab');
  T.eq(doc.activeElement, $(doc, '.lightbox__close'), 'tab from last → first');
});
// Chrome's own player controls are Tab stops inside the video (seek bar, volume, fullscreen), so a
// Tab from the video is left to the browser even when the video is the last stop in the dialog.
T.test('lightbox: with one video, Tab on the player is left to its own controls', async () => {
  const { win, doc } = await T.openSite();
  card(doc, 'Zunari').click();
  T.assert(isOpen(doc), 'open');
  lbv(doc).focus();
  T.eq(key(win, doc, 'Tab'), true, 'Tab not cancelled');
  T.eq(doc.activeElement, lbv(doc), 'focus left to the player');
});
T.test('lightbox: the page behind the open dialog cannot take focus', async () => {
  const { doc } = await T.openSite();
  card(doc, 'Zunari').click();
  T.assert(isOpen(doc), 'open');
  $(doc, '.skip-link').focus();
  T.eq(doc.activeElement, $(doc, '.lightbox__close'), 'still on Close');
});
T.test('lightbox: closing then quickly opening another card ends open on the new video', async () => {
  const { win, doc } = await T.openSite();
  card(doc, 'Zunari').click(); key(win, doc, 'Escape'); card(doc, 'Brightday').click();
  await T.wait(700);
  T.assert(isOpen(doc), 'open');
  T.assert(lbv(doc).getAttribute('src').endsWith('brightday.mp4'), 'new video');
});
// The lightbox fades out for 400 ms after closing; a click in that time is meant for the page.
T.test('lightbox: while it fades out, a click reaches the page underneath', async () => {
  const { win, doc } = await T.openSite();
  const b = card(doc, 'Brightday');
  await T.scrollToY(win, docY(win, b) - 100);
  card(doc, 'Zunari').click(); key(win, doc, 'Escape');
  const r = b.getBoundingClientRect(), hit = doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  T.assert(b.contains(hit), 'the card gets it, not ' + (hit && hit.className));
});
// Opening during the fade happens while the page is still scroll-locked (no scrollbar), so the
// gap measured at the first open must stay, or the page shifts sideways.
T.test('lightbox: opening another card during the fade keeps the scrollbar gap', async () => {
  const { win, doc } = await T.openSite();
  const gap = () => doc.documentElement.style.getPropertyValue('--scrollbar');
  card(doc, 'Zunari').click();
  const first = gap();
  T.assert(parseFloat(first) > 0, 'the page has a scrollbar (' + first + ')');
  key(win, doc, 'Escape'); card(doc, 'Brightday').click();
  T.eq(gap(), first, 'gap kept');
});
// The second click of a double-click on a card lands on the lightbox the first one opened: it must
// not close it (backdrop), pause it or turn it fullscreen (video). A later double-click is the player's.
T.test('lightbox: a double-click on a card leaves the video open and playing', async () => {
  const { win, doc } = await T.openSite();
  const click = (el, detail, type = 'click') => {
    const e = new win.MouseEvent(type, { bubbles: true, cancelable: true, detail });
    el.dispatchEvent(e);
    return e;
  };
  click(card(doc, 'Brightday'), 1);
  T.assert(isOpen(doc), 'open');
  click($(doc, '.lightbox__backdrop'), 2);
  T.assert(isOpen(doc), 'still open after the second click');
  T.assert(click(lbv(doc), 2).defaultPrevented, 'second click kept from the player');
  T.assert(click(lbv(doc), 2, 'dblclick').defaultPrevented, 'no fullscreen from the opening double-click');
  click(lbv(doc), 1);
  T.assert(!click(lbv(doc), 2).defaultPrevented, 'a later double-click is left to the player');
});
T.test('lightbox: refused autoplay leaves a usable player and no errors', async () => {
  const { win, doc } = await T.openSite();
  const errors = [];
  win.addEventListener('error', e => errors.push(e.message));
  win.addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
  win.HTMLMediaElement.prototype.play = () => Promise.reject(new win.DOMException('blocked', 'NotAllowedError'));
  card(doc, 'Zunari').click(); await T.wait(300);
  T.assert(isOpen(doc) && lbv(doc).controls, 'player with controls');
  T.eq(errors.length, 0, 'no uncaught errors: ' + errors.join('; '));
});
T.test('preview: loads only after the 120 ms hover intent, muted', async () => {
  const { win, doc } = await T.openSite();
  const a = card(doc, 'Zunari'), v = a.querySelector('.card__video');
  enter(win, a); await T.wait(60); leave(win, a); await T.wait(200);
  T.assert(!v.hasAttribute('src'), 'quick pass loads nothing');
  enter(win, a); await T.wait(250);
  T.assert((v.getAttribute('src') || '').endsWith('assets/video/zunari.mp4'), 'loads after intent');
  T.eq(v.muted, true, 'muted');
});
T.test('preview: only one card previews at a time, it rewinds on leave, and opening stops it', async () => {
  const { win, doc } = await T.openSite();
  const a = card(doc, 'Zunari'), b = card(doc, 'Brightday');
  enter(win, a); await T.waitFor(() => a.closest('.card').classList.contains('is-previewing'), 3000, 'a previewing');
  leave(win, a); enter(win, b);
  await T.waitFor(() => b.closest('.card').classList.contains('is-previewing'), 3000, 'b previewing');
  T.assert(!a.closest('.card').classList.contains('is-previewing') && a.querySelector('.card__video').paused, 'a stopped');
  await T.wait(500);
  T.eq(a.querySelector('.card__video').currentTime, 0, 'a rewound');
  b.click();
  T.assert(b.querySelector('.card__video').paused && !b.closest('.card').classList.contains('is-previewing'), 'opening the lightbox stops the preview');
});
T.test('preview: none with reduced motion', async () => {
  const { win, doc } = await T.openSite({ motion: 'off' });
  const a = card(doc, 'Zunari'); enter(win, a); await T.wait(300);
  T.assert(!a.querySelector('.card__video').hasAttribute('src'), 'no preview');
});
T.test('cards: Ctrl-click falls through to the MP4 link', async () => {
  const { win, doc } = await T.openSite();
  let preventedByUs = null;
  doc.addEventListener('click', e => { preventedByUs = e.defaultPrevented; e.preventDefault(); }, { once: true });
  card(doc, 'Zunari').dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
  T.eq(preventedByUs, false, 'default left alone');
  T.assert(lb(doc).hidden, 'lightbox stays closed');
});

/* ---------- How I Work page ---------- */
const HOW = { page: 'how-i-work.html' };
const PLAYERS = 8; // the reel tile, four clips, three openings
const box = el => el.getBoundingClientRect();
const players = doc => $$(doc, '[data-videos]');
const player = (doc, file) => players(doc).find(a => a.getAttribute('href') === 'assets/video/' + file);
const menuLink = (doc, text) => $$(doc, '.nav__link').find(a => a.textContent === text);

// main.js is added by hand, so that the test also hears errors that come later (the home page's intro
// starts up to 800 ms after the script).
T.test('how: the script runs to its end, and no error follows', async () => {
  const { win, doc } = await T.openSite({ ...HOW, strip: 'main' });
  const errors = [];
  win.addEventListener('error', e => errors.push(e.message));
  win.addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
  const s = doc.createElement('script'); s.src = '/js/main.js';
  const loaded = new Promise(resolve => { s.onload = resolve; });
  doc.body.appendChild(s);
  await loaded; await T.wait(1200);
  T.eq(errors, [], 'errors');
  T.eq(win.__lv, true, 'main.js ran');
});
T.test('how: the menu marks this page, Contact at the bottom, then this page again', async () => {
  const { win, doc } = await T.openSite(HOW);
  const line = $(doc, '.nav__indicator');
  const marked = async (text, contact, at) => {
    const a = menuLink(doc, text);
    T.eq($$(doc, '.nav__link.is-active').map(x => x.textContent), [text], at);
    T.eq($$(doc, '.nav__link').map(x => x.getAttribute('aria-current')), [null, null, null, 'page', contact], at + ', aria-current');
    await T.wait(800);
    T.near(mtx(win, line).e, a.offsetLeft, 1, at + ', underline x');
    T.near(mtx(win, line).a, a.offsetWidth / 100, 0.02, at + ', underline width');
  };
  await marked('How I Work', null, 'at the top');
  await T.scrollToY(win, doc.documentElement.scrollHeight);
  await marked('Contact', 'true', 'at the bottom');
  await T.scrollToY(win, 0);
  await marked('How I Work', null, 'back at the top');
});
T.test('how: the sheet has 12 columns, 6 on a phone, and fits the first screen of a laptop', async () => {
  for (const [width, columns] of [[1440, 12], [768, 12], [767, 6], [390, 6], [320, 6]]) {
    const { win, doc } = await T.openSite({ ...HOW, width, height: 900, motion: 'off' });
    const sheet = $(doc, '.sheet');
    T.eq(win.getComputedStyle(sheet).gridTemplateColumns.split(' ').length, columns, width + 'px, columns');
    if (width === 1440) T.assert(box(sheet).bottom <= 900, 'the sheet ends at ' + box(sheet).bottom);
  }
});
T.test('how: the sign on the reel tile stays inside the tile', async () => {
  for (const width of [1440, 1168, 1167, 1024, 768, 767, 390, 320]) {
    const { win, doc } = await T.openSite({ ...HOW, width, motion: 'off' });
    const tile = box($(doc, '.sheet__item--reel')), sign = box($(doc, '.sheet__play'));
    T.assert(sign.width > 0 && sign.left >= tile.left && sign.right <= tile.right && sign.bottom <= tile.bottom,
      width + 'px: sign ' + sign.width.toFixed(1) + ' wide, tile ' + tile.width.toFixed(1));
    if (width >= 1168) T.assert(win.getComputedStyle($(doc, '.sheet__word')).display !== 'none', width + 'px: the word shows');
  }
});
T.test('how: no sideways scroll', async () => {
  for (const width of [1440, 1024, 768, 390, 320]) {
    const { doc } = await T.openSite({ ...HOW, width, motion: 'off' });
    T.eq(doc.documentElement.scrollWidth, doc.documentElement.clientWidth, width + 'px');
  }
});
T.test('how: text stands beside its media, and above it below 1024px', async () => {
  for (const width of [1440, 1024, 1023, 390]) {
    const { doc } = await T.openSite({ ...HOW, width, motion: 'off' });
    const splits = $$(doc, '.split');
    T.eq(splits.length, 4, 'text and media pairs');
    for (const s of splits) {
      const text = box(s.firstElementChild), media = box(s.lastElementChild);
      const at = width + 'px, ' + $(s, 'h2').textContent + ': ';
      if (width >= 1024) T.assert(text.right <= media.left && text.top < media.bottom && media.top < text.bottom, at + 'side by side');
      else T.assert(text.bottom <= media.top, at + 'text first');
    }
  }
});
T.test('how: every player opens its own video', async () => {
  const { win, doc } = await T.openSite(HOW);
  T.eq(players(doc).length, PLAYERS, 'players');
  for (const a of players(doc)) {
    a.click();
    T.assert(isOpen(doc) && lbv(doc).getAttribute('src') === a.getAttribute('href'), a.dataset.title);
    T.eq($(doc, '.lightbox__count').hidden, true, 'one video: ' + a.dataset.title);
    key(win, doc, 'Escape');
    await T.waitFor(() => lb(doc).hidden, 1000, 'closed: ' + a.dataset.title);
    T.eq(doc.activeElement, a, 'focus back: ' + a.dataset.title);
  }
});
T.test('how: the failed pool clip plays', async () => {
  const { doc } = await T.openSite(HOW);
  player(doc, 'pool-failed.mp4').click();
  T.assert(isOpen(doc), 'open');
  lbv(doc).muted = true; // a scripted click is no user gesture
  await lbv(doc).play();
  await T.waitFor(() => lbv(doc).currentTime > 0.3, 8000, 'playing');
  T.eq([lbv(doc).videoWidth, lbv(doc).videoHeight], [480, 854], 'frame');
});
T.test('how: a clip plays in place under the pointer', async () => {
  const { win, doc } = await T.openSite(HOW);
  const a = player(doc, 'pool-failed.mp4'), v = $(a, '.card__video'), on = () => a.closest('.card').classList.contains('is-previewing');
  enter(win, a);
  await T.waitFor(on, 3000, 'previewing');
  T.assert(v.getAttribute('src') === 'assets/video/pool-failed.mp4' && v.muted && !v.paused, 'its own clip, muted');
  leave(win, a);
  T.assert(!on() && v.paused, 'stopped');
});
T.test('how: the reel tile has no preview, and the pointer on it raises no error', async () => {
  const { win, doc } = await T.openSite(HOW);
  T.eq(win.__lv, true, 'main.js ran');
  const errors = [], tile = $(doc, '.sheet__item--reel');
  win.addEventListener('error', e => errors.push(e.message));
  enter(win, tile); await T.wait(300); leave(win, tile); await T.wait(50);
  T.eq(errors, [], 'script errors');
  T.eq($$(doc, 'video[src]').length, 0, 'nothing loads');
});
T.test('how: pairs and openings in one row follow each other by 80 ms', async () => {
  let win, doc;
  const delays = async s => {
    const list = $(doc, s);
    for (const li of list.children) {
      await T.scrollToY(win, docY(win, li) - 100);
      await T.waitFor(() => li.classList.contains('is-visible'), 1500, s + ' shown');
    }
    return [...list.children].map(li => li.style.getPropertyValue('--delay'));
  };
  ({ win, doc } = await T.openSite(HOW));
  T.eq(await delays('.pairs'), ['0ms', '80ms', '160ms'], 'pairs, three in a row');
  T.eq(await delays('.covers'), ['0ms', '80ms', '160ms'], 'openings');
  ({ win, doc } = await T.openSite({ ...HOW, width: 390 }));
  T.eq(await delays('.pairs'), ['0ms', '0ms', '0ms'], 'pairs, one below the other');
});
T.test('how: the first section never waits for the script', async () => {
  const { win, doc } = await T.openSite({ ...HOW, strip: 'main' });
  T.assert(doc.documentElement.classList.contains('anim'), 'motion on, failsafe not fired yet');
  for (const s of ['.how__title', '.how__lead', '.how__sheet', '.sheet', '.sheet__item--reel', '.split--price', '.price']) {
    T.eq([op(win, $(doc, s)), win.getComputedStyle($(doc, s)).transform], ['1', 'none'], s);
  }
});
const allShown = (win, doc) => {
  const all = $$(doc, '.reveal');
  T.assert(all.length > 10, all.length + ' parts that fade in');
  for (const el of all) T.eq([op(win, el), win.getComputedStyle(el).transform], ['1', 'none'], 'shown: ' + el.className);
};
T.test('how: without main.js the failsafe shows the page', async () => {
  const { win, doc } = await T.openSite({ ...HOW, strip: 'main' });
  T.eq(op(win, $(doc, '.pair')), '0', 'hidden at first');
  await T.wait(3300);
  allShown(win, doc);
});
T.test('how: without scripts the page is complete and every player is a link to its MP4', async () => {
  const { win, doc } = await T.openSite({ ...HOW, strip: 'scripts', width: 375 });
  T.assert(!doc.documentElement.classList.contains('js'), 'no js class');
  allShown(win, doc);
  T.eq(players(doc).filter(a => /^assets\/video\/[a-z0-9-]+\.mp4$/.test(a.getAttribute('href'))).length, PLAYERS, 'MP4 links');
  T.eq(doc.documentElement.scrollWidth, doc.documentElement.clientWidth, 'no sideways scroll');
});
T.test('how: reduced motion shows everything and plays nothing by itself', async () => {
  const { win, doc } = await T.openSite({ ...HOW, motion: 'off' });
  T.eq(win.__lv, true, 'main.js ran');
  allShown(win, doc);
  enter(win, player(doc, 'pool-failed.mp4')); await T.wait(300);
  T.eq($$(doc, 'video[src]').length, 0, 'no preview');
});
T.test('how: sections not yet scrolled to still print', async () => {
  const { win, doc } = await T.openSite(HOW);
  T.eq(op(win, $(doc, '.pair')), '0', 'hidden on screen before scrolling');
  applyPrintRules(doc);
  allShown(win, doc);
});
// A slow connection: the page stands, then its pictures arrive.
T.test('how: nothing moves while the pictures load', async () => {
  for (const width of [1280, 390]) {
    const { win, doc } = await T.openSite({ ...HOW, width, strip: 'pictures', motion: 'off' });
    await doc.fonts.ready;
    const pictures = $$(doc, 'img');
    const places = () => $$(doc, 'main *').map(el => { const b = box(el); return [b.left, b.top, b.width, b.height].map(Math.round).join(' '); });
    T.assert(pictures.length > 45 && pictures.every(i => i.naturalWidth === 0), pictures.length + ' pictures, none here yet');
    const before = places();
    await Promise.all(pictures.map(i => new Promise(done => { i.onload = i.onerror = done; i.loading = 'eager'; i.src = i.dataset.src; })));
    T.assert(pictures.every(i => i.naturalWidth > 0), 'all pictures here');
    await T.frames(win, 2);
    T.eq(places().filter((p, n) => p !== before[n]).length, 0, width + 'px, parts that moved');
  }
});
T.test('how: the menu leads to the sections of the home page, below the bar', async () => {
  for (const [text, id] of [['About', '#about'], ['Work', '#work']]) {
    const { doc, frame } = await T.openSite(HOW);
    const arrived = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    menuLink(doc, text).click();
    await arrived;
    const win = frame.contentWindow;
    T.eq(win.location.pathname + win.location.hash, '/index.html' + id, 'address');
    await T.waitFor(() => Math.abs(box($(win.document, id)).top - 64) <= 2, 3000, text + ' starts right below the bar');
  }
});
// The accent ring is part of the tile's look, so focus must not look like it.
T.test('how: keyboard focus on the reel tile is not its ring', async () => {
  const { win, doc } = await T.openSite(HOW);
  const tile = $(doc, '.sheet__item--reel'), css = win.getComputedStyle(tile);
  T.eq(css.outlineStyle, 'none', 'no outline without focus');
  tile.focus({ focusVisible: true });
  T.assert(tile.matches(':focus-visible'), 'focus shows (this window has to be in front)');
  T.eq([css.outlineStyle, css.outlineColor], ['solid', 'rgb(17, 17, 17)'], 'outline');
  T.assert(css.boxShadow.includes('rgb(37, 99, 235)'), 'ring stays: ' + css.boxShadow);
});
