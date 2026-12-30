/* Browser tests for the portfolio; run from tests/browser/run.html (add ?grep=word to filter). */
const $ = (doc, s) => doc.querySelector(s);
const $$ = (doc, s) => [...doc.querySelectorAll(s)];
const op = (win, el) => win.getComputedStyle(el).opacity;
const mtx = (win, el, pseudo) => new win.DOMMatrix(win.getComputedStyle(el, pseudo).transform);
const docY = (win, el) => el.getBoundingClientRect().top + win.scrollY;
const key = (win, doc, k, extra = {}) => doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra }));
const WIDE = [[1024, 650], [1024, 768], [1280, 600], [1366, 650], [1366, 768], [1440, 900], [1536, 730], [1920, 950], [1920, 1080], [2560, 1080]];
const TALL = [[360, 616], [390, 664], [390, 844], [768, 1024], [683, 650], [960, 950]];
const NIGHT = { ink: 'rgb(5, 7, 11)', white: 'rgb(244, 247, 252)', silver: 'rgb(195, 204, 217)', steel: 'rgb(127, 140, 160)', ice: 'rgb(143, 176, 255)', blue: 'rgb(47, 107, 255)' };
const nums = s => s.match(/[\d.]+/g).map(Number);
const lum = rgb => rgb.slice(0, 3).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const addMain = (doc, onload) => new Promise(resolve => {
  const s = doc.createElement('script');
  s.src = '/js/main.js'; s.onload = () => { if (onload) onload(); resolve(); };
  doc.body.appendChild(s);
});
const theSwitch = doc => $(doc, '.nav__menu .switch');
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
T.test('failsafe: dropping anim reveals everything, and only the switch sets it again', async () => {
  const { win, doc } = await T.openSite();
  doc.documentElement.classList.remove('anim');
  await T.frames(win);
  for (const el of $$(doc, SHOWN)) T.eq(op(win, el), '1', 'visible: ' + el.className);
  await T.scrollToY(win, 600); await T.wait(300);
  T.assert(!doc.documentElement.classList.contains('anim'), 'scrolling does not bring it back');
  const src = await (await fetch('/js/main.js')).text();
  T.eq((src.match(/classList\.(add|toggle)\([^)]*['"]anim['"]/g) || []).length, 1, 'places in main.js that set it');
});
// A phone on a slow line: the failsafe has already shown the page when the script arrives.
T.test('failsafe: a late main.js leaves the page still, and the switch says so', async () => {
  localStorage.removeItem('lv-effects');
  const { win, doc } = await T.openSite({ strip: 'main' }), c = doc.documentElement.classList;
  await T.wait(3200);
  T.assert(!c.contains('js') && !c.contains('anim'), 'the failsafe has fired');
  await addMain(doc); await T.frames(win);
  T.eq([c.contains('js'), c.contains('anim'), theSwitch(doc).getAttribute('aria-checked')], [true, false, 'false'], 'js, anim, switch');
  T.eq(localStorage.getItem('lv-effects'), null, 'nothing is stored');
  theSwitch(doc).click();
  T.eq([c.contains('anim'), theSwitch(doc).getAttribute('aria-checked')], [true, 'true'], 'a press turns Effects on');
  localStorage.removeItem('lv-effects');
});

/* ---------- The Effects switch ---------- */
T.test('effects: where the choice comes from', async () => {
  const html = await (await fetch('/index.html')).text(), script = /<script>([\s\S]*?)<\/script>/.exec(html)[1];
  const chosen = ({ search = '', stored = null, reduce = false, storage = { getItem: k => (k === 'lv-effects' ? stored : 'on') } }) => {
    const set = new Set(), classList = { add: x => set.add(x), remove: () => {} };
    new Function('location', 'localStorage', 'matchMedia', 'document', 'setTimeout', script)(
      { search }, storage, q => ({ matches: q === '(prefers-reduced-motion: reduce)' && reduce }), { documentElement: { classList } }, () => {});
    T.assert(set.has('js'), 'js is always set');
    return set.has('anim');
  };
  const refused = { getItem() { throw new Error('storage is blocked'); } };
  for (const [want, given] of [
    [true, {}], [false, { reduce: true }],
    [true, { stored: 'on', reduce: true }], [false, { stored: 'off' }],
    [true, { search: '?motion=on', stored: 'off', reduce: true }], [false, { search: '?motion=off', stored: 'on' }], [true, { search: '?a=b&motion=on', reduce: true }],
    [true, { stored: 'maybe' }], [false, { stored: 'maybe', reduce: true }], [true, { search: '?motion=only', stored: null }], [false, { search: '?emotion=on', reduce: true }],
    [true, { storage: refused }], [false, { storage: refused, reduce: true }],
  ]) T.eq(chosen(given), want, JSON.stringify({ ...given, storage: given.storage && 'refused' }));
});
T.test('effects: the switch works at once, and the other page remembers it', async () => {
  localStorage.removeItem('lv-effects');
  const { win, doc } = await T.openSite(), s = theSwitch(doc), c = doc.documentElement.classList, told = [];
  doc.addEventListener('effects', e => told.push(e.detail));
  const at = () => [c.contains('anim'), s.getAttribute('aria-checked'), localStorage.getItem('lv-effects')];
  T.eq(at(), [true, 'true', null], 'before');
  s.click(); T.eq(at(), [false, 'false', 'off'], 'off');
  for (const el of $$(doc, SHOWN)) T.eq(op(win, el), '1', 'visible at once: ' + el.className);
  s.click(); T.eq(at(), [true, 'true', 'on'], 'on');
  s.click(); T.eq(told, [false, true, false], 'the page is told each time');
  const other = await T.openSite({ page: 'how-i-work.html', motion: null });
  T.eq([other.doc.documentElement.classList.contains('anim'), theSwitch(other.doc).getAttribute('aria-checked')], [false, 'false'], 'How I Work starts as chosen');
  localStorage.setItem('lv-effects', 'on');
  T.eq((await T.openSite({ page: 'how-i-work.html', motion: null })).doc.documentElement.classList.contains('anim'), true, 'and the other way round');
  localStorage.removeItem('lv-effects');
});
T.test('effects: turned on, nothing in view disappears', async () => {
  // As high as this window: for an observer in a frame, the lower edge is that of the window around it.
  const { win, doc } = await T.openSite({ motion: 'off', height: innerHeight });
  const heading = $(doc, '#work .section__title');
  await T.scrollToY(win, docY(win, heading) - win.innerHeight + 60); // in the last tenth of the window, where nothing is revealed yet
  T.eq(heading.classList.contains('is-visible'), false, 'not revealed by scrolling');
  theSwitch(doc).click(); await T.wait(700);
  T.eq([op(win, heading), box(heading).top < win.innerHeight], ['1', true], 'the heading at the lower edge');
  T.eq(op(win, $(doc, '.contact__cta')), '0', 'what lies further down waits');
  localStorage.removeItem('lv-effects');
});
T.test('effects: turned off, a running preview stops', async () => {
  const { win, doc } = await T.openSite(), a = card(doc, 'Zunari');
  enter(win, a);
  await T.waitFor(() => a.closest('.card').classList.contains('is-previewing'), 3000, 'previewing');
  theSwitch(doc).click();
  T.eq([$(a, 'video').paused, a.closest('.card').classList.contains('is-previewing')], [true, false], 'stopped');
  leave(win, a); enter(win, a); await T.wait(250);
  T.eq($(a, 'video').paused, true, 'and none starts');
  theSwitch(doc).click(); leave(win, a); enter(win, a);
  await T.waitFor(() => a.closest('.card').classList.contains('is-previewing'), 3000, 'turned on, they work again');
  localStorage.removeItem('lv-effects');
});
T.test('effects: a blocked storage does not stop the switch', async () => {
  const { win, doc } = await T.openSite(), errors = [];
  win.addEventListener('error', e => errors.push(e.message));
  Object.defineProperty(win, 'localStorage', { configurable: true, get() { throw new win.DOMException('blocked', 'SecurityError'); } });
  theSwitch(doc).click();
  T.eq([doc.documentElement.classList.contains('anim'), theSwitch(doc).getAttribute('aria-checked')], [false, 'false'], 'off');
  T.eq(errors, [], 'errors');
});
// The first screen and the rows have other heights with and without Effects. The browser's own scroll
// anchoring is off here, because Safari has none.
T.test('effects: the switch keeps the place', async () => {
  const { win, doc } = await T.openSite();
  const style = doc.createElement('style');
  style.textContent = '* { overflow-anchor: none } html.anim #home { padding-bottom: 700px } html:not(.anim) #work { padding-bottom: 300px }';
  doc.head.appendChild(style);
  for (const [where, y] of [['Contact', () => docY(win, $(doc, '#contact')) - 64], ['the end', () => 1e6], ['the middle of Work', () => docY(win, $(doc, '#work')) + 500]]) {
    await T.scrollToY(win, y());
    const mark = where === 'the middle of Work' ? $$(doc, '#work .grid')[0] : $(doc, '#contact');
    const before = box(mark).top;
    for (const to of ['off', 'on']) {
      theSwitch(doc).click(); await T.frames(win, 2);
      T.near(box(mark).top, before, 2, where + ', turned ' + to);
    }
  }
  await T.scrollToY(win, 0);
  theSwitch(doc).click(); await T.frames(win, 2);
  T.eq(win.scrollY, 0, 'at the top it stays at the top');
  localStorage.removeItem('lv-effects');
});
// main.js that starts and then throws (here like Safari 13, which has no
// MediaQueryList.addEventListener) must leave the failsafe armed, so the page still shows.
T.test('failsafe: main.js that throws during setup still lets the page show', async () => {
  const { win, doc } = await T.openSite({ strip: 'main' });
  Object.defineProperty(win.MediaQueryList.prototype, 'addEventListener', { configurable: true, value: undefined });
  const errors = [];
  win.addEventListener('error', e => { errors.push(e.message); e.preventDefault(); });
  T.assert(doc.documentElement.classList.contains('anim'), 'failsafe not fired yet');
  addMain(doc);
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
  T.eq([theSwitch(doc), $(doc, '.contact__copy')].map(b => win.getComputedStyle(b).display), ['none', 'none'], 'no button that needs the script');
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
T.test('no-JS: the four menu links fit one row on a phone from 360px up', async () => {
  for (const page of ['index.html', 'how-i-work.html']) {
    const { win, doc } = await T.openSite({ page, strip: 'scripts', width: 360 });
    doc.documentElement.style.scrollbarWidth = 'none'; // a phone's scrollbar takes no room
    T.eq(doc.documentElement.clientWidth, 360, 'the whole width');
    const links = $$(doc, '.nav__link').map(a => a.getBoundingClientRect());
    T.eq(links.map(b => b.top), Array(4).fill(links[0].top), page + ', one row');
    T.assert(links[3].right <= 340, page + ', the last link ends at ' + links[3].right);
    T.near(parseFloat(win.getComputedStyle(doc.documentElement).scrollPaddingTop), $(doc, '.nav').getBoundingClientRect().height, 0.5, page + ', anchors land below the bar');
  }
});
T.test('nav: backdrop fades in after 40px of scrolling', async () => {
  const { win, doc } = await T.openSite();
  const nav = $(doc, '.nav'), backdrop = () => win.getComputedStyle(nav, '::before').opacity === win.getComputedStyle(nav, '::after').opacity && win.getComputedStyle(nav, '::before').opacity;
  await T.scrollToY(win, 41); T.assert(nav.classList.contains('is-scrolled'), 'at 41');
  await T.wait(500); T.eq(backdrop(), '1', 'ground and fade shown');
  await T.scrollToY(win, 39); T.assert(!nav.classList.contains('is-scrolled'), 'at 39');
  await T.wait(500); T.eq(backdrop(), '0', 'backdrop hidden');
});
// The links must stay readable (WCAG AA, 4.5:1) with the brightest content, white, scrolled under the menu.
T.test('nav: nothing shines through', async () => {
  for (const page of ['index.html', 'how-i-work.html']) {
    const { win, doc } = await T.openSite({ page });
    await T.scrollToY(win, 300); await T.wait(500);
    const nav = $(doc, '.nav'), ground = win.getComputedStyle(nav, '::before'), fade = win.getComputedStyle(nav, '::after');
    T.eq([box(nav).top, box(nav).height, ground.top, ground.height, ground.backgroundImage], [0, 64, '0px', '64px', 'none'], 'one solid ground from 0 to 64px');
    const [r, g, b, a = 1] = nums(ground.backgroundColor), alpha = a * +ground.opacity;
    T.assert(alpha >= 0.97, 'the ground covers ' + alpha);
    T.eq([fade.top, fade.height, fade.pointerEvents], ['64px', '26px', 'none'], 'the fade below it');
    const worst = [r, g, b].map(c => c * alpha + 255 * (1 - alpha));
    for (const el of $$(doc, '.nav__brand, .nav__link, .switch')) {
      const ratio = contrast(nums(win.getComputedStyle(el).color), worst);
      T.assert(ratio >= 4.5, page + ', ' + el.textContent.trim() + ': ' + ratio.toFixed(2) + ':1');
    }
  }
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
T.test('nav: scrolling marks the sections in page order, never How I Work, and nothing on the first screen', async () => {
  const { win, doc } = await T.openSite({ motion: 'off' });
  const seen = [], end = doc.documentElement.scrollHeight - win.innerHeight;
  for (let y = 0; y < end + 300; y += 300) {
    await T.scrollToY(win, y);
    const active = $$(doc, '.nav__link.is-active').map(a => a.getAttribute('href')).join(' + ');
    if (seen[seen.length - 1] !== active) seen.push(active);
    T.eq($(doc, '.nav__link[href="how-i-work.html"]').getAttribute('aria-current'), null, 'other page at ' + y + 'px');
  }
  T.eq(seen, ['', ...$$(doc, 'main > section[id]').slice(1).map(s => '#' + s.id)], 'active links from top to bottom');
  T.eq([...seen].sort(), ['', '#about', '#contact', '#work'], 'all of them');
});
T.test('nav: the first screen marks nothing', async () => {
  for (const height of [800, 200]) {
    const { win, doc } = await T.openSite({ height });
    T.eq(win.__lv, true, 'main.js ran');
    T.eq($$(doc, '.nav__link.is-active, .nav__link[aria-current]').length, 0, height + 'px high, marked links');
    await T.wait(500); T.eq(op(win, $(doc, '.nav__indicator')), '0', height + 'px high, underline');
  }
  const { win, doc } = await T.openSite();
  await T.scrollToY(win, docY(win, $(doc, '#work'))); await T.wait(500);
  T.eq(op(win, $(doc, '.nav__indicator')), '1', 'the underline comes with Work');
  await T.scrollToY(win, 0); await T.wait(500);
  T.eq(op(win, $(doc, '.nav__indicator')), '0', 'and goes again');
});
T.test('nav: Contact is active at the bottom of a tall window', async () => {
  const { win, doc } = await T.openSite({ height: 1200 });
  await T.scrollToY(win, doc.documentElement.scrollHeight);
  T.assert($(doc, '.nav__link[href="#contact"]').classList.contains('is-active'), 'contact active');
});
T.test('about: the line to How I Work looks like the contact links', async () => {
  const { win, doc } = await T.openSite();
  const color = s => win.getComputedStyle($(doc, s)).color;
  T.eq(color('.about__more a'), NIGHT.ice, 'ice');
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
  let grid = $$(doc, '.grid')[1];
  await T.scrollToY(win, docY(win, grid) - 100);
  await T.waitFor(() => [...grid.children].every(c => c.classList.contains('is-visible')), 1500, '4-up revealed');
  T.eq([...grid.children].map(c => c.style.getPropertyValue('--delay')), ['0ms', '80ms', '160ms', '240ms'], '4 columns');
  ({ win, doc } = await T.openSite({ width: 700 }));
  grid = $$(doc, '.grid')[1];
  await T.scrollToY(win, docY(win, grid) - 100);
  await T.waitFor(() => grid.children[1].classList.contains('is-visible'), 1500, 'row 1');
  await T.scrollToY(win, docY(win, grid.children[2]) - 100);
  await T.waitFor(() => grid.children[3].classList.contains('is-visible'), 1500, 'row 2');
  T.eq([...grid.children].map(c => c.style.getPropertyValue('--delay')), ['0ms', '80ms', '0ms', '80ms'], '2 columns');
});
T.test('services fade in one after another, 120 ms apart', async () => {
  const { win, doc } = await T.openSite();
  const ul = $(doc, '.services');
  await T.scrollToY(win, docY(win, ul) - 300);
  await T.waitFor(() => ul.classList.contains('is-visible'), 1500, 'visible');
  T.eq($$(doc, '.services__item').map(li => li.style.getPropertyValue('--delay')), ['0ms', '120ms', '240ms', '360ms'], 'delays');
});

/* ---------- Contact ---------- */
const clipboard = (win, value) => Object.defineProperty(win.navigator, 'clipboard', { configurable: true, value });
const copyParts = doc => ['.contact__copy', '.contact [role="status"]'].map(s => $(doc, s).textContent.trim());
T.test('contact: Copy email', async () => {
  for (const page of ['index.html', 'how-i-work.html']) {
    const { win, doc } = await T.openSite({ page }), copied = [];
    clipboard(win, { writeText: async text => { copied.push(text); } });
    const width = box($(doc, '.contact__copy')).width;
    $(doc, '.contact__copy').click(); await T.wait(50);
    T.eq(copied, ['leufard3377@gmail.com'], 'the address');
    T.eq(copyParts(doc), ['Copied', 'Email address copied'], 'the button and the message');
    T.near(box($(doc, '.contact__copy')).width, width, 0.5, 'the button keeps its width');
    await T.wait(1200); $(doc, '.contact__copy').click();   // pressed again meanwhile
    await T.wait(1200); T.eq(copyParts(doc)[0], 'Copied', 'two seconds from the last press');
    await T.wait(1000); T.eq(copyParts(doc), ['Copy email', ''], 'back again');
  }
});
T.test('contact: Copy email without a clipboard selects the address', async () => {
  for (const [name, value] of [['missing', undefined], ['refused', { writeText: () => Promise.reject(new Error('no')) }]]) {
    const { win, doc } = await T.openSite(), errors = [];
    win.addEventListener('error', e => errors.push(e.message));
    win.addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
    clipboard(win, value);
    $(doc, '.contact__copy').click(); await T.wait(50);
    T.eq(win.getSelection().toString(), 'leufard3377@gmail.com', name + ': selected');
    T.eq(copyParts(doc), ['Copy email', 'Press Ctrl+C to copy'], name + ': the message');
    const status = $(doc, '.contact [role="status"]');
    T.assert(box(status).width > 100 && win.getComputedStyle(status).clipPath === 'none', name + ': everyone can see it');
    T.eq(errors, [], name + ': errors');
  }
});
T.test('contact: the year follows the calendar', async () => {
  const year = async now => {
    const { win, doc } = await T.openSite({ strip: 'main' });
    if (now) win.Date.prototype.getFullYear = () => now;
    await addMain(doc);
    return $(doc, '[data-year]').textContent;
  };
  T.eq([await year(), await year(2031), await year(1999)], [String(Math.max(2026, new Date().getFullYear())), '2031', '2026'], 'today, 2031, a wrong clock');
});
// The line and its light belong to the picture behind the block.
T.test('contact: every text stands above the bright line', async () => {
  const picture = new Image(); picture.src = '/assets/img/scene/contact.webp'; await picture.decode();
  const c = document.createElement('canvas'); c.width = 1; c.height = 540;
  const x = c.getContext('2d'); x.drawImage(picture, 0, 0, 1, 540);
  const rows = [...Array(540).keys()].map(y => lum(x.getImageData(0, y, 1, 1).data)), line = rows.indexOf(Math.max(...rows)) / 540;
  for (const page of ['index.html', 'how-i-work.html']) for (const [width, height] of [...WIDE, ...TALL]) {
    const { win, doc } = await T.openSite({ page, width, height, motion: 'off' }), at = page + ' ' + width + 'x' + height;
    const b = box($(doc, '#contact')), css = win.getComputedStyle($(doc, '#contact')), scale = Math.max(b.width / 1920, b.height / 1080);
    T.assert(css.backgroundImage.includes('contact.webp') && css.backgroundSize === 'cover' && css.backgroundPosition === '50% 100%', at + ': the picture, ' + css.backgroundPosition);
    const y = b.bottom - (1 - line) * 1080 * scale, low = Math.max(...$$(doc, '#contact h2, #contact a, #contact button').map(el => box(el).bottom));
    T.assert(low < y - 8, at + ': the last text ends at ' + low.toFixed(0) + ', the line at ' + y.toFixed(0));
    T.assert(box($(doc, 'footer p')).bottom <= b.bottom && box($(doc, 'footer p')).top > y + 20, at + ': the footer stands on the floor');
  }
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
});
T.test('print: dark text on white', async () => {
  for (const page of ['index.html', 'how-i-work.html']) {
    const { win, doc } = await T.openSite({ page });
    applyPrintRules(doc);
    T.eq(win.getComputedStyle(doc.body).backgroundColor, 'rgb(255, 255, 255)', 'the paper');
    T.eq(win.getComputedStyle($(doc, '#contact')).backgroundImage, 'none', 'no night picture behind text');
    const weak = $$(doc, 'h1, h2, h3, h4, p, a, li, figcaption, th, td').filter(el => el.textContent.trim() && !el.closest('.lightbox, .btn, .skip-link'))
      .filter(el => contrast(nums(win.getComputedStyle(el).color), [255, 255, 255]) < 4.5).map(el => el.textContent.trim().slice(0, 30));
    T.eq(weak, [], page + ', texts under 4.5:1');
  }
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
T.test('phone menu: the switch is inside it', async () => {
  for (const page of ['index.html', 'how-i-work.html']) {
    const { win, doc } = await T.openSite({ page, width: 390 }), s = theSwitch(doc);
    T.eq(win.getComputedStyle(s).visibility, 'hidden', 'closed: not there');
    $(doc, '.nav__toggle').click(); await T.wait(500);
    T.eq(win.getComputedStyle(s).visibility, 'visible', 'open: there');
    T.assert(box(s).height >= 44, 'high enough for a thumb: ' + box(s).height);
    const hit = doc.elementFromPoint(box(s).left + box(s).width / 2, box(s).top + box(s).height / 2);
    T.assert(s.contains(hit), 'nothing lies on it');
    s.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true })); s.click();
    T.assert($(doc, '.nav').classList.contains('is-open'), 'the menu stays open');
    T.eq(s.getAttribute('aria-checked'), 'false', 'switched');
  }
  localStorage.removeItem('lv-effects');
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
  await T.scrollToY(win, docY(win, $(doc, '#work'))); await T.wait(800);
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
  await addMain(doc, () => { state = 'visible'; doc.dispatchEvent(new win.Event('visibilitychange')); });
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
// Until TikTok Sans arrives, a visitor sees Segoe UI stretched to the same widths. When the real font comes, the
// menu and the first screen must not move, and further down no block may move by more than one line.
T.test('fonts: nothing moves when TikTok Sans arrives', async () => {
  for (const page of ['index.html', 'how-i-work.html']) {
    const { win, doc, frame } = await T.openSite({ page, motion: 'off' });
    doc.documentElement.style.scrollbarWidth = 'none'; // a phone's scrollbar takes no room
    await doc.fonts.ready;
    const real = [...doc.fonts].find(f => /TikTok Sans/.test(f.family));
    T.assert(real && real.status === 'loaded', 'the font is here');
    const top = $$(doc, '.nav__brand, .nav__link, main > section:first-of-type :is(h1, p, li, a, button, img, figure)');
    const blocks = $$(doc, 'main > section, main h2, main h3, main p, main li, footer');
    const look = els => els.map(el => { const b = box(el); return [b.top + win.scrollY, b.height]; });
    const measure = async () => {
      const seen = [];
      for (const [width, height] of [...WIDE, ...TALL]) {
        frame.style.width = width + 'px'; frame.style.height = height + 'px';
        await T.frames(win, 1);
        seen.push([width + 'x' + height + ', first screen', 1, top, look(top)]);
        if ([1440, 1024, 768, 390].includes(width)) seen.push([width + 'x' + height + ', further down', 30, blocks, look(blocks)]);
      }
      return seen;
    };
    const after = await measure(), sheet = $(doc, 'link[rel="stylesheet"]').sheet, wide = box($(doc, '.nav__brand')).width;
    sheet.deleteRule([...sheet.cssRules].findIndex(r => r.type === 5 && /TikTok/.test(r.style.fontFamily)));
    const before = await measure(), narrow = box($(doc, '.nav__brand')).width;
    T.assert(narrow !== wide && Math.abs(narrow - wide) < 8, 'another font of nearly the same width stood there: ' + narrow + ' and ' + wide);
    const moved = [];
    after.forEach(([at, limit, els, b], s) => els.forEach((el, i) => [0, 1].forEach(n => {
      const a = before[s][3];
      if (Math.abs(a[i][n] - b[i][n]) > limit) moved.push(at + ': ' + el.textContent.trim().slice(0, 25) + (n ? ' height ' : ' top ') + a[i][n].toFixed(1) + ' to ' + b[i][n].toFixed(1));
    })));
    T.eq(moved.slice(0, 6), [], page + ', ' + moved.length + ' parts move');
  }
});
T.test('page: no request leaves the site', async () => {
  for (const page of ['index.html', 'how-i-work.html']) {
    const { win, doc } = await T.openSite({ page });
    await T.scrollToY(win, 1500); await T.wait(2000);
    const all = win.performance.getEntriesByType('resource').map(e => e.name);
    T.assert(all.some(u => u.endsWith('tiktok-sans.woff')) && all.length > 5, all.length + ' files, the font among them');
    T.eq(all.filter(u => new URL(u).origin !== location.origin), [], page + ': from somewhere else');
  }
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
});
const named = doc => $(doc, '.lightbox__dialog').getAttribute('aria-label');
T.test('lightbox: its name', async () => {
  const { win, doc } = await T.openSite();
  card(doc, 'Zunari').click(); T.eq(named(doc), 'Video: Zunari', 'one video');
  card(doc, 'Real Estate Reel').click(); T.eq(named(doc), 'Video: Real Estate Reel, 1 of 3', 'the first of three');
  key(win, doc, 'ArrowRight'); T.eq(named(doc), 'Video: Real Estate Reel, 2 of 3', 'the next');
  const how = (await T.openSite({ page: 'how-i-work.html' })).doc;
  $(how, '[href="assets/video/pool-failed.mp4"]').click(); T.eq(named(how), 'Video: The failed pool clip', 'How I Work');
});
// Until the film arrives, the player shows the frame of that very film.
T.test('lightbox: the waiting picture is the frame of its film', async () => {
  const slug = u => u.split('/').pop().replace(/\.\w+$/, ''), posters = new Set();
  const same = doc => { const v = lbv(doc); T.eq(v.getAttribute('poster'), 'assets/img/posters/' + slug(v.getAttribute('src')) + '.jpg', 'poster'); posters.add(v.getAttribute('poster')); };
  for (const page of ['index.html', 'how-i-work.html']) {
    const { win, doc } = await T.openSite({ page });
    for (const a of $$(doc, '[data-videos]')) {
      a.click(); same(doc);
      a.dataset.videos.trim().split(/\s+/).slice(1).forEach(() => { key(win, doc, 'ArrowRight'); same(doc); });
    }
    $(doc, '.lightbox__close').click();
    await T.waitFor(() => lb(doc).hidden, 1000, 'closed');
    T.eq(lbv(doc).hasAttribute('poster'), false, 'gone with the film');
  }
  const missing = (await Promise.all([...posters].map(async p => (await fetch('/' + p)).ok ? null : p))).filter(Boolean);
  T.assert(posters.size >= 22, posters.size + ' films'); T.eq(missing, [], 'missing pictures');
});
T.test('lightbox: a blue glow around the film, painted once', async () => {
  const { win, doc } = await T.openSite();
  card(doc, 'Zunari').click(); await T.wait(500);
  const glow = win.getComputedStyle($(doc, '.lightbox__dialog'), '::before');
  T.assert(/47, 107, 255/.test(glow.boxShadow), 'glow: ' + glow.boxShadow);
  T.eq([glow.pointerEvents, win.getComputedStyle(lbv(doc)).boxShadow], ['none', 'none'], 'a layer of its own');
  const [r, g, b, a] = nums(win.getComputedStyle($(doc, '.lightbox__backdrop')).backgroundColor);
  T.assert(a >= 0.9 && a < 1 && r + g + b < 30, 'the veil: ' + [r, g, b, a]);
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
  T.eq(named(doc), 'Video: Real Estate Reel, 3 of 3', 'the name tells the position');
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
  await addMain(doc); await T.wait(1200);
  T.eq(errors, [], 'errors');
  T.eq(win.__lv, true, 'main.js ran');
});
T.test('how: the menu marks this page, Contact at the bottom, then this page again', async () => {
  const { win, doc } = await T.openSite(HOW);
  const line = $(doc, '.nav__indicator');
  const marked = async (text, contact, at) => {
    const a = menuLink(doc, text);
    T.eq($$(doc, '.nav__link.is-active').map(x => x.textContent), [text], at);
    T.eq($$(doc, '.nav__link').map(x => x.getAttribute('aria-current')), [null, null, 'page', contact], at + ', aria-current');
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
  T.eq([css.outlineStyle, css.outlineColor], ['solid', NIGHT.white], 'outline');
  T.assert(css.boxShadow.includes(NIGHT.blue), 'ring stays: ' + css.boxShadow);
});
