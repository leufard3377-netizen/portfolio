/* Browser tests for the portfolio; run from tests/browser/run.html (add ?grep=word to filter). */
const $ = (doc, s) => doc.querySelector(s);
const $$ = (doc, s) => [...doc.querySelectorAll(s)];
const op = (win, el) => win.getComputedStyle(el).opacity;
const mtx = (win, el, pseudo) => new win.DOMMatrix(win.getComputedStyle(el, pseudo).transform);
const box = el => el.getBoundingClientRect();
const docY = (win, el) => el.getBoundingClientRect().top + win.scrollY;
const key = (win, doc, k, extra = {}) => doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra }));
const WIDE = [[1280, 540], [1024, 650], [1024, 768], [1280, 600], [1366, 650], [1366, 768], [1440, 900], [1536, 730], [1920, 950], [1920, 1080], [2560, 1080]];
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
const SHOWN = '.reveal, .hero__name, .hero__text, .hero__stage, .hero__foot';
const screens = doc => $$(doc, '.hero__screens .card__media');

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
T.test('effects: a choice made on the other page counts after Back', async () => {   // the browser shows the page as it was left
  const back = (win, persisted = true) => win.dispatchEvent(new win.PageTransitionEvent('pageshow', { persisted })), at = doc => [doc.documentElement.classList.contains('anim'), theSwitch(doc).getAttribute('aria-checked')];
  localStorage.setItem('lv-effects', 'on'); const { win, doc } = await T.openSite({ motion: null }), told = [], errors = []; doc.addEventListener('effects', e => told.push(e.detail)); win.addEventListener('error', e => errors.push(e.message));
  back(win); T.eq([at(doc), told], [[true, 'true'], []], 'nothing chosen anew: nothing happens');
  localStorage.setItem('lv-effects', 'off'); back(win, false); T.eq(at(doc), [true, 'true'], 'a page that has just loaded knows its choice'); back(win); T.eq(at(doc), [false, 'false'], 'off');
  localStorage.setItem('lv-effects', 'on'); back(win); T.eq([at(doc), told], [[true, 'true'], [false, true]], 'on, and the page is told');
  localStorage.removeItem('lv-effects'); back(win); T.eq(at(doc), [true, 'true'], 'no choice: as it was');
  Object.defineProperty(win, 'localStorage', { configurable: true, get() { throw new win.DOMException('blocked', 'SecurityError'); } }); back(win); T.eq([at(doc), errors], [[true, 'true'], []], 'nor with a blocked storage');
  localStorage.setItem('lv-effects', 'off'); const fixed = await T.openSite({ motion: 'on' }); back(fixed.win); T.eq(at(fixed.doc), [true, 'true'], '?motion= in the address wins'); localStorage.removeItem('lv-effects');
});
T.test('effects: turned on, nothing in view disappears', async () => {
  // As high as this window: for an observer in a frame, the lower edge is that of the window around it.
  const { win, doc } = await T.openSite({ motion: 'off', height: innerHeight });
  const heading = $(doc, '#work .section__title');
  await T.scrollToY(win, docY(win, heading) - win.innerHeight + 60); // in the last tenth of the window, where nothing is revealed yet
  T.eq(heading.classList.contains('is-visible'), false, 'not revealed by scrolling');
  theSwitch(doc).click(); await T.wait(700);
  T.eq([op(win, heading), box(heading).top < win.innerHeight], ['1', true], 'the heading at the lower edge');
  await T.waitFor(() => op(win, $(doc, '.contact__cta')) === '0', 1000, 'what lies further down waits');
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
    const mark = where === 'the middle of Work' ? $$(doc, '#work .row').find(row => box(row).bottom > win.innerHeight / 2) : $(doc, '#contact');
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
});
T.test('no-JS: complete page', async () => {
  for (const width of [390, 1280]) {
    const { win, doc } = await T.openSite({ strip: 'scripts', width }), root = doc.documentElement, at = width + 'px: ';
    const shown = el => win.getComputedStyle(el).display !== 'none';
    T.assert(!root.classList.contains('js'), 'no js class');
    const links = $$(doc, '.card__media');
    T.eq(links.length, $$(doc, '.card').length + 6, at + 'links: every card and the six screens');
    for (const a of links) T.assert(/^assets\/video\/[a-z0-9-]+\.mp4$/.test(a.getAttribute('href')), at + 'a link to its film');
    const missing = (await Promise.all(links.map(async a => (await fetch('/' + a.getAttribute('href'), { method: 'HEAD' })).ok ? null : a.href))).filter(Boolean);
    T.eq(missing, [], at + 'films that are not there');
    for (const img of $$(doc, 'main img').filter(i => width < 1200 || !i.matches('.row__group + .row__group .row__land'))) T.assert(shown(img) && box(img).width > 20, at + 'shown: ' + img.getAttribute('src'));
    for (const el of $$(doc, SHOWN)) T.eq(op(win, el), '1', at + 'visible: ' + el.className);
    for (const s of ['.switch', '.contact__copy', '.hero__play', '.row__arrows', '.nav__toggle']) T.assert($$(doc, s).length && !$$(doc, s).some(shown), at + s + ' needs the script');
    T.assert(box($(doc, '.nav__link[href="#contact"]')).width > 0, at + 'the menu is shown');
    T.eq(root.scrollWidth, root.clientWidth, at + 'no sideways scroll');
  }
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
  await T.scrollToY(win, 0);
  await T.waitFor(() => op(win, $(doc, '.nav__indicator')) === '0', 3000, 'and goes again');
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
T.test('about: the title breaks well at every width', async () => {
  const { win, doc, frame } = await T.openSite({ motion: 'off' }), words = $(doc, '.about .section__title').firstChild, r = doc.createRange();
  const lines = () => { const L = []; for (const m of words.data.matchAll(/\S+/g)) { r.setStart(words, m.index); r.setEnd(words, m.index + m[0].length); const b = r.getBoundingClientRect(), l = L.at(-1); if (l && Math.abs(b.top - l.top) < 5) { l.right = b.right; l.text += ' ' + m[0]; } else L.push({ top: b.top, left: b.left, right: b.right, text: m[0] }); } return L; };
  for (const width of [360, 390, 412, 430, 540, 600, 700, 740, 768, 800, 820, 1024, 1366, 1440, 1920]) {
    frame.style.width = width + 'px'; await T.frames(win, 2);
    const got = lines(), long = got.map(l => l.right - l.left), at = width + 'px: ' + got.map(l => l.text).join(' | ');
    T.assert(got.length === 2 || got.length === 3, at + ': two or three lines');
    if (got.length === 2) T.assert(long[0] < long[1] * 1.35 && long[1] < long[0] * 1.35, at + ': two lines of about one length'); else T.assert(long[1] > long[2] && long[2] > long[0] * 0.4, at + ': the middle one is not the shortest, the last is no single word');
  }
});
T.test('reveal: cards in one row are staggered 80 ms per column', async () => {
  const delays = async (width, n, group, what) => {
    const { win, doc } = await T.openSite({ width }), row = $$(doc, '.row')[n], cards = $$(group ? $$(row, '.row__group')[group] : row, '.card');
    await T.scrollToY(win, docY(win, cards[0]) - 100);
    await T.waitFor(() => cards.every(c => c.classList.contains('is-visible')), 1500, width + 'px, row ' + n + ' revealed');
    T.eq(cards.map(c => c.style.getPropertyValue('--delay')), cards.map((_, i) => i * 80 + 'ms'), what); T.assert(cards.length > 1, what + ': more than one card');
  };
  await delays(1280, 1, undefined, 'one group');
  await delays(1280, 2, undefined, 'counted over both groups of the third row');
  await delays(700, 2, 1, 'a row to swipe: counted from its own first card');
  await delays(700, 0, undefined, 'the whole group, also what stands outside the window');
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
T.test('touch: everything to tap on a phone is 44px high', async () => {
  for (const page of ['index.html', 'how-i-work.html']) {
    const { win, doc } = await T.openSite({ page, width: 390, height: 844, motion: 'off' }), small = [];
    for (const el of $$(doc, 'a, button').filter(e => !e.closest('#lightbox') && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.matches('.skip-link'))) {
      el.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = box(el), x = b.left + b.width / 2, y = b.top + b.height / 2;
      if (b.height < 44 && ![-21.5, 21.5].every(d => el.contains(doc.elementFromPoint(x, y + d)))) small.push(el.textContent.trim() + ' ' + b.height.toFixed(0));
    }
    T.eq(small, [], page);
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
T.test('contact: the links stand out from the mountains', async () => {   // against the brightest 2 % of the picture behind them; 4.5 is the limit of WCAG AA
  const picture = new Image(); picture.src = '/assets/img/scene/contact.webp'; await picture.decode();
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), low = [];
  for (const [width, height] of [...WIDE, [1920, 700], ...TALL]) {
    const { win, doc } = await T.openSite({ width, height, motion: 'off' }), b = box($(doc, '#contact')), k = Math.max(b.width / 1920, b.height / 1080);
    for (const a of $$(doc, '.contact__line a')) {
      const t = letters(a); c.width = Math.round(t.width); c.height = Math.round(t.height);
      x.drawImage(picture, b.left + (b.width - 1920 * k) / 2 - t.left, b.bottom - 1080 * k - t.top, 1920 * k, 1080 * k);
      const d = x.getImageData(0, 0, c.width, c.height).data, all = []; for (let i = 0; i < d.length; i += 4) all.push(lum([d[i], d[i + 1], d[i + 2]]));
      const ratio = (lum(win.getComputedStyle(a).color.match(/\d+/g).map(Number)) + 0.05) / (all.sort((p, q) => p - q)[Math.floor(all.length * 0.98)] + 0.05);
      if (ratio < 4.9) low.push(width + 'x' + height + ' ' + a.textContent.slice(0, 10) + ' ' + ratio.toFixed(1));
    }
  }
  T.eq(low, []);
});
T.test('contact: every text stands above the bright line', async () => {
  const picture = new Image(); picture.src = '/assets/img/scene/contact.webp'; await picture.decode();
  const c = document.createElement('canvas'); c.width = 1; c.height = 540;
  const x = c.getContext('2d'); x.drawImage(picture, 0, 0, 1, 540);
  const rows = [...Array(540).keys()].map(y => lum(x.getImageData(0, y, 1, 1).data)), line = rows.indexOf(Math.max(...rows)) / 540;
  for (const page of ['index.html', 'how-i-work.html']) for (const [width, height] of [...WIDE, [1920, 700], ...TALL]) {
    const { win, doc } = await T.openSite({ page, width, height, motion: 'off' }), at = page + ' ' + width + 'x' + height;
    win.dispatchEvent(new win.Event('beforeprint')); // loads the picture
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
  const rules = [...doc.styleSheets].flatMap(s => { try { return [...s.cssRules]; } catch (e) { return []; } }).filter(r => r.media); // cross-origin font CSS
  const print = rules.filter(r => r.media.mediaText === 'print');
  rules.filter(r => /screen/.test(r.media.mediaText)).forEach(r => { r.media.mediaText = 'not all'; });
  T.assert(print.length > 0, 'print rules');
  const style = doc.createElement('style');
  style.textContent = print.map(r => [...r.cssRules].map(x => x.cssText).join('\n')).join('\n');
  doc.head.appendChild(style);
};
T.test('print: sections not yet scrolled to still print', async () => {
  const { win, doc } = await T.openSite();
  T.eq(op(win, $(doc, '.contact__cta')), '0', 'hidden on screen before scrolling');
  applyPrintRules(doc);
  for (const el of $$(doc, '.reveal')) {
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
    const weak = $$(doc, 'h1, h2, h3, h4, p, a, li, figcaption, th, td').filter(el => el.textContent.trim() && !el.closest('.lightbox, .skip-link'))
      .filter(el => contrast(nums(win.getComputedStyle(el).color), [255, 255, 255]) < 4.5).map(el => el.textContent.trim().slice(0, 30));
    T.eq(weak, [], page + ', texts under 4.5:1');
    if (page !== 'index.html') T.eq(win.getComputedStyle($(doc, '.how__land')).display, 'none', 'no landscape behind its title');
    if (page === 'index.html') {
      for (const span of $$(doc, '.hero__name span')) T.assert(contrast(nums(win.getComputedStyle(span).color), [255, 255, 255]) > 4.5 && win.getComputedStyle(span).backgroundImage === 'none', 'the name is ink on paper');
      T.eq([win.getComputedStyle($(doc, '.hero__view')).backgroundImage, ...['.hero__land', '.row__back'].map(s => win.getComputedStyle($(doc, s)).display)], ['none', 'none', 'none'], 'no landscape behind text');
      T.eq(win.getComputedStyle($(doc, '.row__wall')).flexWrap, 'wrap', 'no card outside the paper');
    }
  }
});
T.test('print: whole cards, and nothing on top of them', async () => {
  const { win, doc } = await T.openSite({ width: 718, height: 1040 }); // an A4 sheet with its margins
  applyPrintRules(doc);
  const css = (s, name) => win.getComputedStyle($(doc, s))[name], cards = $$($$(doc, '.row')[0], '.card').map(box);
  const full = cards.length - cards.length % 3;
  T.eq(cards.map(b => cards.filter(o => Math.abs(o.top - b.top) < 1).length), cards.map((_, i) => (i < full ? 3 : cards.length % 3)), 'three beside each other');
  T.assert(cards.every(b => b.left >= 0 && b.right <= 718), 'on the paper');
  T.eq([css('.row__wall', 'marginTop'), css('.row__wall', 'paddingTop')], ['0px', '0px'], 'no room for a glow on paper');
  T.eq(css('.row .card', 'breakInside'), 'avoid', 'no card is cut by the end of a page');
  T.eq(css('.row__head', 'breakAfter'), 'avoid', 'and no title stands alone at the end of one');
  T.eq(['.skip-link', '.contact__copy', '.hero__play', '.about__line'].map(s => css(s, 'display')), ['none', 'none', 'none', 'none'], 'nothing that only works on a screen');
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

/* ---------- The first screen ---------- */
const TALL_AT = (w, h) => w / h <= 1.25;
const letters = el => { const r = el.ownerDocument.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
const gapOf = (a, b) => Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.bottom, b.top - a.bottom));
const pictureOf = async (win, el) => { await T.waitFor(() => el.complete && el.naturalWidth, 5000, 'picture'); return el; };
T.test('first screen: everything fits', async () => {
  const { win, doc, frame } = await T.openSite({ motion: 'off' });
  for (const [w, h] of [...WIDE, ...TALL]) {
    frame.style.width = w + 'px'; frame.style.height = h + 'px'; await T.frames(win, 2);
    const at = w + 'x' + h + ': ', view = box($(doc, '.hero__view')), all = screens(doc).map(box), bar = box($(doc, '.nav')).bottom;
    const texts = $$(doc, '.hero__name span, .hero__role, .hero__tag, .hero__facts li').map(letters), buttons = [...$$(doc, '.hero__cta .btn'), $(doc, '.hero__play')].map(box);
    T.near(view.height, h, w === 360 ? 10 : 0.5, at + 'as high as the window'); T.eq(view.top, 0, at + 'it begins at the top');
    all.forEach((b, i) => {
      const is = at + 'screen ' + (i + 1) + ' ';
      T.assert(b.left >= 0 && b.right <= w && b.top >= bar && b.bottom <= view.bottom, is + 'inside the window: ' + [b.left, b.right].map(Math.round));
      T.assert(b.width >= 44, is + 'wide enough to tap: ' + b.width.toFixed(1));
      texts.forEach((t, k) => T.assert(gapOf(b, t) >= 10, is + 'keeps away from text ' + k + ': ' + gapOf(b, t).toFixed(1)));
      buttons.slice(0, 2).forEach(t => T.assert(gapOf(b, t) >= 10, is + 'keeps away from the buttons: ' + gapOf(b, t).toFixed(1)));
      all.slice(i + 1).forEach((o, k) => T.assert(gapOf(b, o) >= 4, is + 'and ' + (i + k + 2) + ' stand apart: ' + gapOf(b, o).toFixed(1)));
    });
    const [work, contact, play] = buttons, reel = all[2], low = Math.max(...all.map(b => b.bottom));
    T.assert(gapOf(play, work) >= 10 && gapOf(play, contact) >= 10, at + 'the play button keeps away from the buttons');
    if (TALL_AT(w, h)) T.assert(play.top > reel.top && Math.abs(reel.bottom - play.bottom - 10) <= 3, at + 'the play button lies in the showreel: ' + (reel.bottom - play.bottom).toFixed(1));
    else T.near(play.top - reel.bottom, 10, 1.5, at + 'the play button stands under the showreel');
    T.near((play.left + play.right) / 2, (reel.left + reel.right) / 2, 1.5, at + 'in the middle of it');
    const [first, second] = texts, order = [bar, box($(doc, '.hero__name')).top, box($(doc, '.hero__role')).top, box($(doc, '.hero__tag')).top, Math.min(...all.map(b => b.top)), low, work.top, box($(doc, '.hero__facts')).top, view.bottom];
    T.assert(order.every((y, i) => !i || y >= order[i - 1] - 0.5), at + 'name, job, sentence, screens, buttons, facts: ' + order.map(Math.round));
    T.eq(second.top > first.top + 10, w / h <= 0.8, at + 'the name in two lines');
    T.assert(Math.min(first.left, second.left) >= 8 && Math.max(first.right, second.right) <= w - 8, at + 'the whole name');
    T.assert([work, contact].every(b => b.height >= 44), at + 'buttons high enough for a thumb');
    T.eq(doc.elementFromPoint((play.left + play.right) / 2, play.bottom + 4), $(doc, '.hero__play'), at + 'the play button feels a thumb 4px beside it');
    T.eq(doc.documentElement.scrollWidth, doc.documentElement.clientWidth, at + 'no sideways scroll');
  }
});
// The name stands behind the mountains. Their picture is see-through above them, so its alpha says what they cover.
T.test('first screen: the name stays readable', async () => {
  for (const [w, h] of [...WIDE, ...TALL]) {
    const { win, doc } = await T.openSite({ width: w, height: h, motion: 'off' }), land = await pictureOf(win, $(doc, '.hero__land'));
    T.assert(land.currentSrc.endsWith(TALL_AT(w, h) ? 'tall.webp' : 'wide.webp'), w + 'x' + h + ': ' + land.currentSrc);
    const b = box(land), css = win.getComputedStyle(land), [px, py] = css.objectPosition.split(' ').map(v => parseFloat(v) / 100), k = Math.max(b.width / land.naturalWidth, b.height / land.naturalHeight);
    T.eq(css.objectFit, 'cover', 'object-fit');
    const canvas = document.createElement('canvas'); canvas.width = b.width; canvas.height = b.height;
    const x = canvas.getContext('2d', { willReadFrequently: true });
    x.drawImage(land, (b.width - land.naturalWidth * k) * px, (b.height - land.naturalHeight * k) * py, land.naturalWidth * k, land.naturalHeight * k);
    let all = 0, covered = 0;
    for (const r of $$(doc, '.hero__name span').map(letters)) {
      const d = x.getImageData(Math.round(r.left - b.left), Math.round(r.top - b.top + r.height * 0.12), Math.round(r.width), Math.round(r.height * 0.72)).data;
      for (let i = 3; i < d.length; i += 4) { all++; covered += d[i] > 100; }
    }
    T.assert(covered / all <= 0.02, w + 'x' + h + ': the mountains cover ' + (covered / all * 100).toFixed(1) + ' % of the name');
  }
});
// Where the blue line runs: the brightest of 200 rows, as a share of the height.
function lineIn(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d', { willReadFrequently: true }); draw(x);
  const d = x.getImageData(0, 0, 200, 200).data, rows = Array.from({ length: 200 }, (_, y) => { let sum = 0; for (let i = y * 800; i < y * 800 + 800; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) * d[i + 3]; return sum; });
  return rows.indexOf(Math.max(...rows)) / 200;
}
// Switched on, the 3D scene takes over from these pictures: they stand where it will show them.
T.test('first screen: same places as the scene', async () => {
  const { createScene, stage, places } = await import('/js/scene.js');
  const { win, doc, frame } = await T.openSite({ motion: 'off' });
  // Seen from the middle, a side screen looks as wide at one angle as at another: the angles are compared themselves.
  T.eq($$(doc, '.hero__screens li').map(li => parseFloat(win.getComputedStyle(li).getPropertyValue('--r'))), places(2, { aspect: 1.6, tall: false, room: 0.45 }).map(p => p.ry || 0), 'their angles');
  const canvas = document.createElement('canvas'), none = new Image(); canvas.style.cssText = 'position:fixed;left:0;top:0'; document.body.append(canvas);
  const scene = createScene(canvas, screens(doc).map(a => ({ picture: none, video: null, ratio: a.dataset.title === 'Showreel' ? 16 / 9 : 9 / 16 })));
  try {
    for (const [w, h] of [...WIDE, [1920, 700], [2560, 1000]]) { // the last two are wider than the picture of the mountains
      frame.style.width = w + 'px'; frame.style.height = canvas.style.height = h + 'px'; await T.frames(win, 2);
      const wide = doc.documentElement.clientWidth, { feet, room } = stage(letters($(doc, '.hero__tag')).bottom, box($(doc, '.hero__cta')).top, wide, h, false);
      canvas.style.width = wide + 'px'; // without the scroll bar
      scene.resize(40000); scene.frame({ t: 0, dt: 9, progress: 0, mouse: [0, 0], front: 2, hover: -1, feet, room });
      scene.boxes().forEach((b, i) => { const f = box(screens(doc)[i]); [['left', b.x], ['right', b.x + b.width], ['top', b.y], ['bottom', b.y + b.height]].forEach(([k, v]) => T.near(f[k], v, w / 140, w + 'x' + h + ', screen ' + (i + 1) + ' ' + k)); });
      const line = lineIn(x => x.drawImage(canvas, 0, 0, 200, 200)), land = await pictureOf(win, $(doc, '.hero__land')), at = box(land), k = Math.max(at.width / 2160, at.height / 900);
      const still = lineIn(x => x.drawImage(land, (at.width - 2160 * k) * 0.5 * 200 / wide, ((at.height - 900 * k) * parseFloat(win.getComputedStyle(land).objectPosition.split(' ')[1]) / 100 + at.top) * 200 / h, 2160 * k * 200 / wide, 900 * k * 200 / h));
      T.near(still, line, 0.035, w + 'x' + h + ', the shore, as a share of the height');
    }
  } finally { scene.dispose(); canvas.remove(); }
});
T.test('first screen: a low window', async () => {
  const { win, doc } = await T.openSite({ width: 844, height: 390, motion: 'off' }), view = box($(doc, '.hero__view'));
  T.eq([view.top, view.height], [0, 540], 'its top and height');
  for (const el of $$(doc, '.hero__name, .hero__text, .hero__cta, .hero__play, .hero__facts, .hero__screens .card__media')) {
    const b = box(el); T.assert(b.top >= 0 && b.bottom <= 540 && b.left >= 0 && b.right <= 844, 'whole: ' + el.className + ' ' + [b.left, b.top, b.right, b.bottom].map(Math.round));
  }
  T.assert(box($(doc, '#work')).top >= 540, 'the work begins below it'); T.assert(doc.documentElement.scrollHeight > 1000, 'the page scrolls');
});
T.test('first screen: opens its film', async () => {
  const { win, doc } = await T.openSite({ motion: 'off' });
  for (const a of [...screens(doc), $(doc, '.hero__play')]) {
    const title = a.dataset.title || 'Showreel', film = title === 'Showreel' ? 'assets/video/showreel.mp4' : card(doc, title).getAttribute('href');
    a.click();
    T.eq([isOpen(doc), lbv(doc).getAttribute('src'), lbv(doc).muted], [true, film, false], title + ': open, film, sound');
    T.assert(named(doc).startsWith('Video: ' + title), named(doc));
    key(win, doc, 'Escape'); await T.waitFor(() => lb(doc).hidden, 1000, 'closed');
    T.eq(doc.activeElement, a, title + ': the focus comes back');
  }
});
const paintOf = canvas => { const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data, rows = []; for (let y = 0; y < canvas.height; y++) { let a = 0; for (let x = 0; x < canvas.width; x++) a += d[(y * canvas.width + x) * 4 + 3]; rows.push(a / canvas.width); } return rows; };
T.test('first screen: the floor mirrors the screens', async () => {
  const { win, doc, frame } = await T.openSite({ motion: 'off' }), mirrors = () => $$(doc, '.hero__screens canvas');
  await T.waitFor(() => mirrors().length === 6 && mirrors().every(c => Math.max(...paintOf(c)) > 0), 4000, 'six painted reflections');
  for (const [i, c] of mirrors().entries()) {
    const rows = paintOf(c), b = box(c), s = box(screens(doc)[i]);
    T.assert(rows[rows.length - 1] > 120 && rows[0] < 6, 'screen ' + (i + 1) + ': strong at the screen, gone further away: ' + [rows[rows.length - 1], rows[0]].map(Math.round));
    T.assert(b.top >= s.bottom - 12 && Math.abs(b.width - s.width) < 4, 'screen ' + (i + 1) + ': it lies under its screen');
    T.eq([c.getAttribute('aria-hidden'), win.getComputedStyle(c).pointerEvents], ['true', 'none'], 'only to look at');
  }
  const play = box($(doc, '.hero__play')); T.eq(doc.elementFromPoint((play.left + play.right) / 2, play.top + 5), $(doc, '.hero__play'), 'the play button lies on top');
  frame.style.width = '390px'; frame.style.height = '844px'; await T.frames(win, 2);
  T.eq(mirrors().filter(c => box(c).height > 0).length, 0, 'none between the small pictures of a phone');
});

/* ---------- The rows ---------- */
T.test('rows: all cards of a row side by side from 1200px, group titles above their first card', async () => {
  const { win, doc, frame } = await T.openSite({ motion: 'off' });
  win.dispatchEvent(new win.Event('beforeprint')); // loads the pictures of all rows
  for (const width of [1200, 1366, 1440, 1920]) {
    frame.style.width = width + 'px'; frame.style.height = '900px'; await T.frames(win, 2);
    T.eq($$(doc, '.row').length, 3, 'rows');
    $$(doc, '.row').forEach((row, r) => {
      const at = width + 'px, row ' + (r + 1) + ': ', cards = $$(row, '.card__media').map(box), gaps = cards.slice(1).map((b, i) => b.left - cards[i].right);
      T.eq(+win.getComputedStyle(row).getPropertyValue('--n'), cards.length, at + '--n is the number of its cards');
      T.assert(cards.every(b => Math.abs(b.top - cards[0].top) < 0.5 && b.left >= 0 && b.right <= doc.documentElement.clientWidth), at + 'one line inside the window');
      T.assert(Math.min(...gaps) >= 15 && Math.max(...gaps) - Math.min(...gaps) < 1, at + 'even gaps: ' + gaps.map(Math.round));
      for (const group of $$(row, '.row__group')) {
        const title = box($(group, '.row__title')), first = box($(group, '.card__media'));
        T.near(title.left, first.left, 1, at + 'title and first card'); T.assert(title.bottom <= first.top - 10 && title.bottom >= first.top - 60, at + 'the title stands above it');
        T.eq(win.getComputedStyle($(group, '.row__wall')).overflowX, 'visible', at + 'nothing to scroll');
      }
      T.eq($$(row, '.row__land').filter(l => box(l).width > 0).length, 1, at + 'one landscape');
      const line = box($$(row, '.row__line').find(l => box(l).width > 0));
      T.assert(line.left <= 0 && line.right >= doc.documentElement.clientWidth && line.top > cards[0].top && line.top < cards[0].bottom, at + 'the line runs behind them through the whole window');
    });
    T.eq(doc.documentElement.scrollWidth, doc.documentElement.clientWidth, width + 'px, no sideways scroll');
  }
});
T.test('rows: a swipe row below 1200px', async () => {
  const { win, doc, frame } = await T.openSite({ motion: 'off' });
  for (const [width, height] of [[390, 844], [768, 1024], [1024, 768], [1199, 800]]) {
    frame.style.width = width + 'px'; frame.style.height = height + 'px'; await T.frames(win, 2);
    const walls = $$(doc, '.row__wall'); T.eq(walls.length, 4, 'one row for each group');
    walls.forEach((wall, g) => {
      const at = width + 'px, group ' + (g + 1) + ': ', cards = [...wall.children], mid = el => { const b = box(el); return (b.left + b.right) / 2; };
      cards.forEach((c, i) => {
        wall.scrollTo({ left: (box(cards[1]).left - box(cards[0]).left) * i + 18, behavior: 'instant' });
        T.near(mid(c), mid(wall), 2, at + 'stop ' + (i + 1));
      });
      T.assert(box(cards[1]).left - box(cards[0]).right >= 8, at + 'the cards stand apart');
      wall.scrollTo({ left: 0, behavior: 'instant' });
    });
    T.eq(doc.documentElement.scrollWidth, doc.documentElement.clientWidth, width + 'px, the page does not move sideways');
    T.eq(new Set($$(doc, '.row__group').map(g => Math.round(box(g).top))).size, 4, width + 'px, the groups stand below each other');
  }
});
T.test('rows: a text ten times as long', async () => {
  for (const width of [1280, 390]) {
    const { win, doc } = await T.openSite({ width, motion: 'off' }), boxes = () => $$($$(doc, '.row')[0], '.card__media').map(el => { const b = box(el); return [b.left, b.top, b.width, b.height].map(Math.round); });
    const before = boxes(), text = card(doc, 'Hair Peps').closest('.card').querySelector('.card__desc');
    text.textContent = (text.textContent + ' ').repeat(10) + 'x'.repeat(80); await T.frames(win, 2);
    T.eq(boxes(), before, width + 'px, cards of the row');
    T.eq(doc.documentElement.scrollWidth, doc.documentElement.clientWidth, width + 'px, no sideways scroll');
  }
});

/* ---------- The rows with Effects on ---------- */
const media = c => $(c, '.card__media');
const film = c => $(c, '.card__video');
const cardsOf = el => $$(el, '.card');
const playing = doc => $$(doc, '.card__video').filter(v => !v.paused);
const layer = (win, el, pseudo) => +win.getComputedStyle(el, pseudo).opacity;
const degrees = m => Math.asin(m.m31) * 180 / Math.PI; // of a card turned around its upright axis
const middleOf = el => { const b = box(el); return (b.left + b.right) / 2; };
const point = (win, el, type, [x, y] = type === 'pointerleave' ? [-0.2, 0.5] : [0.5, 0.5], pointerType = 'mouse') => {
  const b = box(el);
  el.dispatchEvent(new win.PointerEvent(type, { pointerType, bubbles: !/enter|leave/.test(type), clientX: b.left + b.width * x, clientY: b.top + b.height * y }));
};
const tap = (win, el) => el.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
const calm = async (win, el) => { // until nothing in it moves any more
  await T.frames(win, 2);
  await T.waitFor(() => !el.getAnimations({ subtree: true }).some(a => a.playState === 'running'), 4000, 'it comes to rest');
};
async function bringUp(win, el) {
  el.scrollIntoView({ block: 'center', behavior: 'instant' });
  await T.waitFor(() => cardsOf(el).every(c => c.classList.contains('is-visible')), 2000, 'the cards rise');
  await T.waitFor(() => cardsOf(el).every(c => win.getComputedStyle(media(c)).opacity === '1'), 3000, 'all cards are there');
  await calm(win, el);
}
const WALL = { width: 1440, height: 900 }, PHONE = { width: 390, height: 844 };

T.test('rows: rise card by card', async () => {
  let { win, doc } = await T.openSite(WALL);
  const row = $$(doc, '.row')[2], cards = cardsOf(row), delays = () => cards.map(c => win.getComputedStyle(media(c)).transitionDelay.split(',')[0]);
  cards.forEach((c, i) => {
    const m = mtx(win, media(c)), at = 'card ' + (i + 1) + ' before: ';
    T.near(m.m42, 70, 0.5, at + 'lower'); T.near(m.m22, Math.cos(38 * Math.PI / 180), 0.02, at + 'tilted');
    T.eq([op(win, media(c)), op(win, $(c, '.card__text'))], ['0', '0'], at + 'picture and text are hidden');
  });
  await T.scrollToY(win, docY(win, row) - 1500); await T.waitFor(() => $$(row, '.mirror').length === cards.length, 2000, 'the reflections come one window before');
  T.eq($$(row, '.mirror').map(m => op(win, m)), cards.map(() => '0'), 'and are hidden too');
  row.scrollIntoView({ block: 'center', behavior: 'instant' });
  await T.waitFor(() => cards.every(c => c.classList.contains('is-visible')), 1500, 'they come into view');
  T.eq(delays().map(d => Math.round(parseFloat(d) * 1000)), cards.map((_, i) => i * 80), 'one after the other, over both groups');
  await T.waitFor(() => cards.every(c => op(win, media(c)) === '1' && op(win, $(c, '.card__text')) === '1'), 2000, 'all are there');
  await calm(win, row);
  cards.forEach(c => { const m = mtx(win, media(c)); T.near(m.m42, 0, 0.5, 'in its place'); T.near(m.m22, 1, 0.001, 'upright'); });
  await T.waitFor(() => delays().every(d => d === '0s'), 1500, 'afterwards they answer the mouse without a delay');
  ({ win, doc } = await T.openSite(PHONE));
  const group = $$(doc, '.row__group')[0];
  T.eq(cardsOf(group).map(c => op(win, media(c))), cardsOf(group).map(() => '0'), 'a row to swipe, before');
  await bringUp(win, group);
  T.assert(box(cardsOf(group).at(-1)).left > 390, 'it rises whole, also with the cards outside the window');
});
T.test('rows: one curved wall', async () => {
  const { win, doc, frame } = await T.openSite(WALL);
  const vanishing = wall => { const b = box(wall), [x, y] = win.getComputedStyle(wall).perspectiveOrigin.split(' ').map(parseFloat); return [b.left + x, b.top + y]; };
  for (const n of [0, 2]) { // six cards, and four in two groups
    const row = $$(doc, '.row')[n], cards = cardsOf(row), count = cards.length; await bringUp(win, row);
    cards.forEach((c, i) => {
      const k = i - (count - 1) / 2, at = 'row ' + (n + 1) + ', card ' + (i + 1) + ': ';
      T.near(mtx(win, c).m43, k * k * 352 / count ** 2, 0.5, at + 'the outer cards stand nearer');
      T.near(degrees(mtx(win, media(c))), -k * (5 + 12 / count), 0.2, at + 'turned towards the middle');
    });
    for (const [width, height] of [[1200, 650], [1440, 900], [1920, 1080]]) {
      frame.style.width = width + 'px'; frame.style.height = height + 'px'; await calm(win, row);
      const at = width + 'px, row ' + (n + 1) + ': ', b = cards.map(c => box(media(c))), points = $$(row, '.row__wall').map(vanishing);
      T.assert(b[0].height > b[count >> 1].height * 1.03, at + 'the outer ones look larger');
      T.assert(b.every(r => r.left >= 0 && r.right <= doc.documentElement.clientWidth), at + 'all inside the window: ' + [b[0].left, b[count - 1].right].map(Math.round));
      T.assert(b.slice(1).every((r, i) => r.left - b[i].right >= 8), at + 'they stand apart: ' + b.slice(1).map((r, i) => Math.round(r.left - b[i].right)));
      T.near(box($(row, '.row__title')).left, b[0].left, 14, at + 'the title stands over the first card');
      points.forEach(([x, y]) => { T.near(x, middleOf(row), 1, at + 'the vanishing point is the middle of the row'); T.near(y, points[0][1], 1, at + 'for all its groups on one height'); });
      T.eq(doc.documentElement.scrollWidth, doc.documentElement.clientWidth, at + 'no sideways scroll');
    }
    frame.style.width = '1440px'; frame.style.height = '900px'; await calm(win, row);
  }
});
T.test('rows: the landscape gives way to the mouse', async () => {
  const { win, doc } = await T.openSite(WALL), row = $$(doc, '.row')[0]; await bringUp(win, row);
  const land = $(row, '.row__land'), at = () => box(land).left, before = at();
  const move = (x, pointerType = 'mouse') => win.document.body.dispatchEvent(new win.PointerEvent('pointermove', { pointerType, bubbles: true, clientX: x, clientY: 400 }));
  move(1440, 'touch'); await T.wait(200); T.eq(at(), before, 'not to a finger');
  move(1440); await T.waitFor(() => Math.abs(at() - before + 16) < 0.3, 3000, 'mouse on the right: 16px to the left');
  T.assert(box(land).right >= doc.documentElement.clientWidth, 'no gap at the side');
  move(0); await T.waitFor(() => Math.abs(at() - before - 16) < 0.3, 3000, 'mouse on the left: 16px to the right');
  T.assert(box(land).left <= 0, 'no gap at the other side');
  const mx = () => land.style.getPropertyValue('--mx'); await T.waitFor(() => +mx() === -1, 3000, 'it arrives');
  const wall = $(land.closest('.row'), '.row__wall'), value = el => +win.getComputedStyle(el).getPropertyValue('--mx');
  T.eq([value(wall), value(wall.firstElementChild)], [-1, 0], 'the cards do not inherit it: that would cost 19 ms for every picture');
  let asked = 0; await T.wait(100); const real = win.requestAnimationFrame; win.requestAnimationFrame = f => { asked++; return real.call(win, f); };
  await T.wait(300); T.eq(asked, 0, 'then no frame is asked for');
});
T.test('rows: the card under the mouse', async () => {
  const { win, doc } = await T.openSite(WALL), row = $$(doc, '.row')[2], cards = cardsOf(row), c = cards[1], link = media(c), v = film(c); await bringUp(win, row);
  point(win, link, 'pointerenter'); point(win, link, 'pointermove', [0.9, 0.2]); await T.wait(50);
  T.eq(v.hasAttribute('src'), false, 'its film waits 120 ms');
  await T.waitFor(() => !v.paused && c.classList.contains('is-previewing'), 3000, 'then it plays');
  await calm(win, row);
  T.eq([v.muted, v.getAttribute('src')], [true, link.getAttribute('href')], 'its own film, without sound');
  T.near(mtx(win, c).m43, 118 + (1 - (cards.length - 1) / 2) ** 2 * 352 / cards.length ** 2, 0.5, 'it stands 118px further in front');
  T.eq(cards.map(x => layer(win, x, '::before')), cards.map((_, i) => +(i === 1)), 'blue edge');
  T.eq(cards.map(x => layer(win, media(x), '::after')), cards.map((_, i) => (i === 1 ? 0 : 0.42)), 'the others of the row are darker, in both groups');
  const angle = name => parseFloat(c.style.getPropertyValue(name));
  T.assert(angle('--ry') > 3 && angle('--ry') <= 6.5 && angle('--rx') > 1 && angle('--rx') <= 4.5, 'pointer at the upper right: ' + [angle('--ry'), angle('--rx')]);
  T.near(degrees(mtx(win, link)), angle('--ry'), 0.2, 'the card turns with it');
  const gleam = () => new win.DOMMatrix(win.getComputedStyle(link, '::before').transform).m41 / link.offsetWidth; T.near(gleam(), 0.4 * 1.3, 0.05, 'a gleam wanders with it');
  point(win, link, 'pointermove', [0.1, 0.9]); await calm(win, row); T.near(gleam(), -0.4 * 1.3, 0.05, 'to the other side');
  T.assert(angle('--ry') < -3 && angle('--rx') < -1, 'lower left: ' + [angle('--ry'), angle('--rx')]);
  T.near(degrees(mtx(win, link)), angle('--ry'), 0.2, 'and back');
});
// Half of a turned card leans back, behind the plane of its own list item. That must not catch the mouse.
T.test('rows: every part of a card answers', async () => {
  for (const [shape, sel] of [[WALL, '.row'], [PHONE, '.row__group']]) {
    const { win, doc } = await T.openSite(shape), row = $$(doc, sel)[0]; await bringUp(win, row);
    for (const c of cardsOf(row)) {
      const b = box(media(c));
      for (const x of [0.06, 0.5, 0.94]) for (const y of [0.1, 0.5, 0.9]) {
        const at = [b.left + b.width * x, b.top + b.height * y]; if (at[0] < 0 || at[0] >= win.innerWidth) continue;
        T.eq(doc.elementFromPoint(...at).closest('.card__media'), media(c), shape.width + 'px, ' + media(c).dataset.title + ' at ' + [x, y]);
      }
    }
    const words = box($(cardsOf(row)[0], '.card__desc')); T.assert(doc.elementFromPoint(middleOf($(cardsOf(row)[0], '.card__desc')), words.top + 5).matches('.card__desc'), 'its text can be selected');
  }
});
// Forward and turned, a card no longer covers every corner of its old place. A mouse there would send it back, meet it
// again, and make it flicker: so it stays while the mouse is where it met the card.
T.test('rows: a card does not slip away from under the mouse', async () => {
  let covered = 0, slipped = 0; const { win, doc, frame } = await T.openSite(WALL), done = el => el.getAnimations({ subtree: true }).forEach(a => a.finish());
  for (const [width, height] of [[1200, 650], [1440, 900]]) for (const n of [0, 2]) {
    frame.style.width = width + 'px'; frame.style.height = height + 'px'; const row = $$(doc, '.row')[n], cards = cardsOf(row); await bringUp(win, row);
    for (const c of cards) for (const share of [[0.02, 0.05], [0.98, 0.05], [0.02, 0.5], [0.98, 0.5], [0.5, 0.01], [0.5, 0.99], [0.02, 0.95], [0.98, 0.95]]) {
      const b = box(media(c)), at = [b.left + b.width * share[0], b.top + b.height * share[1]], under = () => (doc.elementFromPoint(...at) || doc.body).closest('.card__media');
      if (under() !== media(c)) continue; // a corner that the turned card does not reach
      const e = type => media(c).dispatchEvent(new win.PointerEvent(type, { pointerType: 'mouse', clientX: at[0], clientY: at[1] }));
      e('pointerenter'); done(row); e('pointermove'); done(row); if (under() === media(c)) covered++; else { slipped++; e('pointerleave'); }
      T.eq(c.classList.contains('is-lit'), true, width + 'px, ' + media(c).dataset.title + ' at ' + share);
      doc.body.dispatchEvent(new win.PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true, clientX: at[0], clientY: 5 }));
      T.eq(c.classList.contains('is-lit'), false, 'the mouse is gone: it goes back'); done(row);
    }
  }
  T.assert(covered > 100 && slipped < covered / 4, 'corners that it covers and that it leaves: ' + [covered, slipped]);
});
// A row to swipe cuts off what reaches out of it.
T.test('rows: the glow of the middle card has room', async () => {
  const { win, doc } = await T.openSite(PHONE), group = $$(doc, '.row__group')[0], wall = $(group, '.row__wall'); await bringUp(win, group);
  const c = cardsOf(group)[0], glow = win.getComputedStyle(c, '::before').boxShadow.split(/,(?![^(]*\))/).map(s => s.match(/-?[\d.]+px/g).map(parseFloat));
  const reach = Math.max(...glow.map(([, y, blur, spread]) => blur + spread - y)); T.assert(reach > 30, 'it glows: ' + reach);
  T.assert(box(media(c)).top - box(wall).top >= reach, 'above the card: room ' + (box(media(c)).top - box(wall).top) + 'px, glow ' + reach + 'px');
  T.assert(box(wall).bottom - box(media(c)).bottom >= reach, 'below it too');
  const on = $$(group, '.row__arrows button')[1], b = box(on); T.eq(doc.elementFromPoint(b.left + b.width / 2, b.bottom - 4).closest('button'), on, 'the arrows stay free');
  T.near(box(media(c)).top - box(on).bottom, 18, 1, 'the card stands 18px below them');
});
T.test('rows: leaving a card', async () => {
  const { win, doc } = await T.openSite(WALL), row = $$(doc, '.row')[1], cards = cardsOf(row), c = cards[3], link = media(c), v = film(c); await bringUp(win, row);
  const look = () => JSON.stringify(cards.map(x => [mtx(win, x).m43, degrees(mtx(win, media(x))), layer(win, x, '::before'), layer(win, media(x), '::after')].map(n => Math.round(n * 10)))), before = look();
  point(win, link, 'pointerenter'); point(win, link, 'pointermove', [0.8, 0.8]);
  await T.waitFor(() => v.currentTime > 0.2, 4000, 'it plays'); await calm(win, row);
  T.assert(look() !== before, 'it looks different');
  point(win, link, 'pointerleave');
  const stopped = v.currentTime; T.eq(v.paused, true, 'the film stops at once'); await T.wait(150); T.eq(v.currentTime, stopped, 'it fades out on its last frame');
  await calm(win, row); await T.wait(450);
  T.eq(v.currentTime, 0, 'and rewinds'); T.eq(look(), before, 'card, edge and the others are as before');
  T.eq(c.getAttribute('style').match(/--(rx|ry|sx)/g), null, 'nothing of the pointer is left');
});
T.test('rows: only one video', async () => {
  const { win, doc } = await T.openSite(WALL), cards = $$(doc, '.row .card').slice(0, 10); await bringUp(win, $$(doc, '.row')[0]);
  let most = 0; const look = setInterval(() => { most = Math.max(most, playing(doc).length); }, 5);
  const quick = [], cross = async (list, pause) => { for (const c of list) { const t0 = win.performance.now(); point(win, media(c), 'pointerenter'); await T.wait(pause); point(win, media(c), 'pointerleave'); if (win.performance.now() - t0 < 110) quick.push(c); } };
  try {
    await cross(cards, 80);
    T.assert(quick.length > 2 && quick.every(c => !film(c).hasAttribute('src')), 'ten cards crossed in a second load nothing, ' + quick.length + ' of them quick enough to count');
    await cross(cards.slice(0, 4), 320); point(win, media(cards[4]), 'pointerenter'); point(win, media(cards[5]), 'pointerenter');
    await T.waitFor(() => !film(cards[5]).paused, 3000, 'the last one plays'); await T.wait(200);
    T.eq([most, playing(doc).length], [1, 1], 'never two at a time');
  } finally { clearInterval(look); }
});
T.test('rows: reflections', async () => {
  const { win, doc } = await T.openSite(WALL), row = $$(doc, '.row')[2], cards = cardsOf(row); await bringUp(win, row);
  const mirrors = cards.map(c => $$(c, 'canvas')), print = c => [...c.getContext('2d').getImageData(0, 0, 54, 26).data].join();
  T.eq(mirrors.map(m => m.length), cards.map(() => 1), 'one each');
  await T.waitFor(() => mirrors.every(([m]) => Math.max(...paintOf(m)) > 0), 3000, 'painted');
  mirrors.forEach(([m], i) => {
    const rows = paintOf(m), a = box(m), b = box(media(cards[i]));
    T.eq([m.width, m.height], [54, 26], 'size'); T.assert(rows[25] > 120 && rows[0] < 6, 'strong at the card, gone further away: ' + [rows[25], rows[0]].map(Math.round));
    T.assert(Math.abs(a.width - b.width) < 6 && a.top > b.top + b.height * 0.9 && a.top < b.bottom + 6 && a.height > b.height * 0.2, 'it lies under its card: ' + [b.bottom, a.top, a.height, b.width, a.width].map(Math.round));
  });
  let asked = 0, late = false; const drawn = [], shown = []; // late: a request that is still open when the film pauses is answered when it goes on await T.wait(300);
  for (const [on, name] of [[win, 'requestAnimationFrame'], [win.HTMLVideoElement.prototype, 'requestVideoFrameCallback']]) { const real = on[name]; on[name] = function (f) { asked++; const step = (now, frame) => { if (late && this.paused) { real.call(this, step); return; } if (frame) shown.push(frame.presentedFrames); f(now, frame); }; return real.call(this, step); }; }
  const draw = win.CanvasRenderingContext2D.prototype.drawImage; win.CanvasRenderingContext2D.prototype.drawImage = function (...a) { if (a[0].tagName === 'VIDEO') drawn.push(a.slice(1, 5).map(Math.round)); return draw.apply(this, a); };
  await T.wait(300); T.eq(asked, 0, 'no frame is asked for while nothing plays');
  const which = cards.findIndex(x => /podcast-clips/.test(media(x).href)), c = cards[which], [m] = mirrors[which], still = print(m), like = (a, b) => { b = b.split(','); a = a.split(','); return a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0) / a.length < 2; }; // Podcast Clips, a film of 720x912: its card shows the middle 513px
  point(win, media(c), 'pointerenter'); await T.waitFor(() => drawn.length > 3, 4000, 'it follows the film'); const first = print(m); await T.wait(700);
  T.assert(!like(first, still) && print(m) !== first, 'and changes with it');
  T.eq(drawn[3], [104, 666, 513, 246], 'the same part of the film that the card shows');
  late = true;
  for (let i = 0; i < 3; i++) { shown.length = 0; await T.waitFor(() => shown.length > 1, 4000, 'it plays, round ' + i); point(win, media(c), 'pointerleave'); point(win, media(c), 'pointerenter'); }
  await T.waitFor(() => !film(c).paused, 2000, 'left and entered three times: it plays');
  await T.waitFor(() => shown.length > 6, 4000, 'the old requests are answered'); shown.length = 0;
  await T.waitFor(() => shown.length > 8, 4000, 'the reflection follows again'); T.eq(new Set(shown).size, shown.length, 'every frame is drawn once, in one loop'); late = false;
  point(win, media(c), 'pointerleave'); await T.wait(150); asked = 0; await T.wait(300);
  T.eq([asked, like(print(m), still)], [0, true], 'then the picture again, and rest');
});
T.test('rows: swipe row', async () => {
  const { win, doc, frame } = await T.openSite(PHONE), groups = $$(doc, '.row__group'), wall = $(groups[0], '.row__wall'), cards = cardsOf(wall); await bringUp(win, groups[0]);
  const pose = c => mtx(win, media(c)), only = c => playing(doc).length === 1 && !film(c).paused;
  await T.waitFor(() => only(cards[0]), 3000, 'the card in the middle plays');
  const far = (box(cards[1]).left - box(cards[0]).left) / cards[0].offsetWidth, m = pose(cards[1]);
  T.assert(pose(cards[0]).isIdentity, 'it stands straight in front');
  T.near(degrees(m), -34 * far, 0.5, 'the next one is turned away'); T.near(m.m43, -130 * far, 1, 'stands further back'); T.near(m.m41, -0.06 * far * far * cards[1].offsetWidth, 1, 'and closer');
  T.assert(layer(win, media(cards[1]), '::after') > 0.4 && layer(win, media(cards[0]), '::after') === 0 && layer(win, $(cards[1], '.card__text')) < 0.5, 'and is darker');
  T.eq([layer(win, cards[0], '::before'), layer(win, $(cards[0], '.card__pill')), layer(win, $(cards[1], '.card__pill'))], [1, 1, 0], 'edge and Play are at the one in the middle');
  wall.scrollTo({ left: cards[1].offsetLeft - cards[0].offsetLeft, behavior: 'instant' });
  for (let i = 0; i < 5; i++) { wall.dispatchEvent(new win.Event('scroll')); await T.wait(90); }
  T.eq(film(cards[1]).hasAttribute('src'), false, 'while the finger moves nothing new starts');
  T.near(degrees(pose(cards[0])), 34 * far, 0.5, 'the cards follow the finger');
  await T.waitFor(() => only(cards[1]), 2000, 'after that the new one plays');
  const cut = async share => { await T.scrollToY(win, docY(win, wall) + box(wall).height * share); await T.wait(120); };
  await cut(0.2); T.assert(only(cards[1]), '80 % in view: it plays on');
  await cut(0.45); T.eq(film(cards[1]).paused, true, '55 % in view: it stops');
  await T.waitFor(() => only(cardsOf(groups[1])[0]), 2000, 'the next row plays');
  frame.style.height = '1000px'; await cut(0.35); await T.waitFor(() => only(cardsOf(groups[1])[0]), 2000, 'two rows in view: only the one closer to the middle');
  frame.style.width = '844px'; frame.style.height = '390px'; await T.frames(win, 2); // a phone on its side is lower than a row
  await T.scrollToY(win, docY(win, wall) - 60); await T.waitFor(() => only(cards[1]), 2000, 'a low window: enough when the row fills most of it');
});
T.test('rows: arrows', async () => {
  for (const motion of ['on', 'off']) {
    const { win, doc, frame } = await T.openSite({ ...PHONE, motion }), group = $$(doc, '.row__group')[0], cards = cardsOf(group), last = cards.length - 1, wall = $(group, '.row__wall'), [back, on] = $$(group, '.row__arrows button'); await bringUp(win, group);
    const at = 'Effects ' + motion + ': ', inMiddle = i => T.waitFor(() => Math.abs(middleOf(cards[i]) - middleOf(wall)) < 2, 3000, at + 'card ' + (i + 1) + ' in the middle');
    [back, on].forEach(b => T.assert(box(b).width >= 44 && box(b).height >= 44 && box(b).right <= 390, at + 'large enough for a thumb'));
    const ends = b => b.getAttribute('aria-disabled') === 'true';
    T.eq([ends(back), ends(on)], [true, false], at + 'at the start');
    on.click(); await inMiddle(1); await T.waitFor(() => !ends(back), 1000, at + 'one card further');
    for (let i = 0; i < 3; i++) on.click(); await inMiddle(4); // faster than the row moves: every press counts
    for (let i = 4; i < last; i++) on.click(); await inMiddle(last); await T.waitFor(() => ends(on), 1000, at + 'the end'); T.eq(ends(back), false, at + 'back is open');
    on.focus(); on.click(); await T.wait(100); T.eq(doc.activeElement, on, at + 'at the end the focus stays on it'); await inMiddle(last);
    back.click(); await inMiddle(last - 1); await T.waitFor(() => !ends(on), 1000, at + 'on is open again');
    wall.scrollTo({ left: cards[1].offsetLeft - cards[0].offsetLeft, behavior: 'instant' }); await inMiddle(1); await T.wait(250); on.click(); await inMiddle(2); // it goes on from where the finger left the row
    if (motion === 'off') { on.click(); T.near(middleOf(cards[3]), middleOf(wall), 2, at + 'without gliding'); on.click(); on.click(); }
    wall.scrollTo({ left: cards[last - 1].offsetLeft - cards[0].offsetLeft, behavior: 'instant' }); await inMiddle(last - 1); await T.waitFor(() => !ends(on) && !ends(back), 1000, at + 'between the ends both are open');
    T.eq($$(doc, '.row__arrows').map(a => $$(a, 'button').map(ends).join()), ['false,false', 'true,false', 'true,false', 'true,false'], at + 'each row has its own');
    frame.style.width = '1440px'; await T.frames(win, 2); T.eq($$(doc, '.row__arrows').filter(a => box(a).height).length, 0, at + 'none beside a whole row');
  }
});
// A press sets the card that the next press counts from. The row's own look at where it stands, 160 ms after the last scroll, must not undo that.
T.test('rows: two fast presses just after the row has moved', async () => {
  const { win, doc } = await T.openSite({ ...PHONE, motion: 'off' }), group = $$(doc, '.row__group')[0], cards = cardsOf(group), wall = $(group, '.row__wall'), on = $$(group, '.row__arrows button')[1]; await bringUp(win, group);
  for (let round = 1; round <= 6; round++) {
    const moved = new Promise(done => wall.addEventListener('scroll', done, { once: true }));
    wall.scrollTo({ left: cards[1].offsetLeft - cards[0].offsetLeft, behavior: 'instant' }); await moved; await T.wait(135);
    on.click(); for (const until = performance.now() + 40; performance.now() < until;); // the look is due now, before the row can report its new place
    await T.wait(0); on.click(); await T.wait(60);
    T.near(middleOf(cards[3]), middleOf(wall), 2, 'round ' + round + ': two cards further'); await T.wait(200);
    wall.scrollTo({ left: 0, behavior: 'instant' }); await T.wait(200);
  }
  // A press at the end moves nothing. It must not count once a finger has moved the row.
  wall.scrollTo({ left: 9999, behavior: 'instant' }); await T.wait(250); on.click(); await T.wait(250);
  wall.scrollTo({ left: cards[2].offsetLeft - cards[0].offsetLeft, behavior: 'instant' }); await T.wait(60); $$(group, '.row__arrows button')[0].click(); await T.wait(60);
  T.near(middleOf(cards[1]), middleOf(wall), 2, 'one card back from where the finger left the row');
});
T.test('rows: tap', async () => {
  const { win, doc } = await T.openSite(PHONE), group = $$(doc, '.row__group')[0], cards = cardsOf(group), wall = $(group, '.row__wall'); await bringUp(win, group);
  tap(win, media(cards[1]));
  T.eq(isOpen(doc), false, 'a neighbour does not open');
  await T.waitFor(() => Math.abs(middleOf(cards[1]) - middleOf(wall)) < 2, 3000, 'it comes to the middle');
  await T.wait(250); tap(win, media(cards[1]));
  T.eq([isOpen(doc), lbv(doc).getAttribute('src'), lbv(doc).muted], [true, 'assets/video/hair-peps.mp4', false], 'the one in the middle opens');
  key(win, doc, 'Escape'); await T.waitFor(() => lb(doc).hidden, 1000, 'closed');
  media(cards[2]).click(); // Enter sends a click without a count
  T.eq([isOpen(doc), lbv(doc).getAttribute('src')], [true, 'assets/video/zunari.mp4'], 'Enter opens any card at once');
  const flat = await T.openSite({ ...PHONE, motion: 'off' });
  tap(flat.win, card(flat.doc, 'Hair Peps')); T.eq(isOpen(flat.doc), true, 'Effects off: flat cards all open at once');
});
T.test('rows: from 1200px a tap opens at once, also without a mouse', async () => {
  const { win, doc } = await T.openSite({ width: 1200, height: 800 }), c = cardsOf(doc)[4]; await bringUp(win, $$(doc, '.row')[0]);
  point(win, media(c), 'pointerenter', [0.5, 0.5], 'touch'); await T.wait(250);
  T.eq([c.classList.contains('is-lit'), film(c).hasAttribute('src')], [false, false], 'a finger is no mouse');
  tap(win, media(c)); T.eq([isOpen(doc), lbv(doc).getAttribute('src')], [true, 'assets/video/brightday.mp4'], 'the player opens');
});
T.test('rows: crossing 1200 px while a card plays', async () => {
  const { win, doc, frame } = await T.openSite(WALL), group = $$(doc, '.row__group')[0], cards = cardsOf(group); await bringUp(win, group);
  const clean = () => $$(doc, '.row, .row *').filter(el => el.style.transform || el.style.opacity || el.style.perspectiveOrigin).length;
  const resize = async (w, h) => { frame.style.width = w + 'px'; frame.style.height = h + 'px'; await T.frames(win, 3); group.scrollIntoView({ block: 'center', behavior: 'instant' }); await T.wait(500); await calm(win, group); };
  const wall = at => { cards.forEach((c, i) => { const n = cards.length, k = i - (n - 1) / 2; T.near(mtx(win, c).m43, k * k * 352 / n ** 2, 0.5, at + 'nearness'); T.near(degrees(mtx(win, media(c))), -k * (5 + 12 / n), 0.2, at + 'turn'); }); };
  const swipe = at => { const i = cards.findIndex(c => Math.abs(middleOf(c) - middleOf(group)) < 3); T.assert(i >= 0, at + 'one card in the middle'); T.assert(mtx(win, media(cards[i])).isIdentity && mtx(win, cards[i]).m43 === 0, at + 'it stands straight'); T.assert(Math.abs(degrees(mtx(win, media(cards[i ? i - 1 : 1])))) > 30, at + 'its neighbour is turned'); };
  const good = at => { T.assert(playing(doc).length <= 1, at + 'at most one film'); T.eq(clean(), 0, at + 'nothing left behind'); T.eq(cards.map(c => op(win, media(c))), cards.map(() => '1'), at + 'every card is there'); };
  point(win, media(cards[4]), 'pointerenter'); point(win, media(cards[4]), 'pointermove', [0.9, 0.9]); await T.waitFor(() => !film(cards[4]).paused, 3000, 'one plays');
  await resize(1024, 900); swipe('1024px: '); good('1024px: '); T.eq([film(cards[4]).paused, cards[4].classList.contains('is-lit')], [true, false], 'the one of the mouse is let go');
  await resize(1440, 900); wall('1440px again: '); good('1440px again: '); T.eq(playing(doc).length, 0, 'no mouse, no film');
  await resize(844, 390); swipe('844x390: '); good('844x390: ');
  await resize(390, 844); swipe('390x844: '); good('390x844: ');
});
T.test('rows: Effects off', async () => {
  let { win, doc } = await T.openSite(WALL), row = $$(doc, '.row')[0], cards = cardsOf(row), c = cards[1]; await bringUp(win, row);
  const flat = () => [...cards, ...cards.map(media)].every(el => win.getComputedStyle(el).transform === 'none');
  point(win, media(c), 'pointerenter'); point(win, media(c), 'pointermove', [0.9, 0.9]); await T.waitFor(() => !film(c).paused, 3000, 'it plays');
  theSwitch(doc).click(); await T.frames(win, 2);
  T.eq([flat(), playing(doc).length, layer(win, c, '::before'), c.classList.contains('is-lit')], [true, 0, 0, false], 'flat, still, no edge');
  T.eq(cards.map(x => layer(win, media(x), '::after')), cards.map(() => 0), 'none is darker');
  const m = box($(c, '.mirror')), b = box(media(c)); T.assert(Math.abs(m.top - b.bottom - 4) < 2 && Math.abs(m.width - b.width) < 1, 'the reflection stays under its card');
  point(win, media(c), 'pointerleave'); point(win, media(c), 'pointerenter'); await T.wait(300); T.eq([flat(), playing(doc).length], [true, 0], 'the mouse changes nothing');
  point(win, media(c), 'pointerleave'); theSwitch(doc).click(); await calm(win, row);
  T.near(degrees(mtx(win, media(cards[0]))), (cards.length - 1) / 2 * (5 + 12 / cards.length), 0.2, 'on again: the wall is back');
  point(win, media(c), 'pointerenter'); await T.waitFor(() => !film(c).paused, 3000, 'and plays under the mouse');
  ({ win, doc } = await T.openSite(PHONE)); row = $$(doc, '.row__group')[0]; cards = cardsOf(row); await bringUp(win, row);
  await T.waitFor(() => !film(cards[0]).paused, 3000, 'a row to swipe plays'); theSwitch(doc).click(); await T.frames(win, 2);
  T.eq([flat(), playing(doc).length], [true, 0], 'flat and still'); T.eq(layer(win, $(cards[1], '.card__text')), 1, 'every text is clear');
  theSwitch(doc).click(); await T.waitFor(() => !film(cards[0]).paused, 3000, 'on again: the middle plays without a touch');
  localStorage.removeItem('lv-effects');
});
T.test('rows: data saver', async () => {
  const saver = win => Object.defineProperty(win.navigator, 'connection', { configurable: true, value: { saveData: true } });
  let { win, doc } = await T.openSite(WALL); saver(win); const c = cardsOf(doc)[1]; await bringUp(win, $$(doc, '.row')[0]);
  point(win, media(c), 'pointerenter'); await T.wait(400);
  T.eq([film(c).hasAttribute('src'), c.classList.contains('is-lit')], [false, true], 'the card comes forward, its film stays away');
  tap(win, media(c)); T.eq([isOpen(doc), lbv(doc).getAttribute('src'), lbv(doc).muted], [true, 'assets/video/hair-peps.mp4', false], 'a click still opens the player with sound');
  ({ win, doc } = await T.openSite(PHONE)); saver(win); await bringUp(win, $$(doc, '.row__group')[0]); await T.wait(500);
  T.eq($$(doc, '.row .card__video[src]').length, 0, 'a row to swipe loads no film');
});
T.test('lightbox: everything behind stands still', async () => {
  let { win, doc } = await T.openSite(WALL), c = cardsOf(doc)[1], v = film(c); await bringUp(win, $$(doc, '.row')[0]);
  const shut = async () => { key(win, doc, 'Escape'); await T.waitFor(() => lb(doc).hidden, 1500, 'closed'); };
  point(win, media(c), 'pointerenter'); await T.waitFor(() => v.currentTime > 0.3, 4000, 'a card plays');
  tap(win, media(c)); const at = v.currentTime; await T.wait(500);
  T.eq([isOpen(doc), v.paused, playing(doc).length], [true, true, 0], 'behind the player nothing plays'); T.near(v.currentTime, at, 0.05, 'the film of the card waits');
  await shut(); await T.waitFor(() => !v.paused, 1500, 'the pointer is still on it: it goes on'); T.assert(v.currentTime >= at - 0.05, 'from there');
  tap(win, media(c)); point(win, media(c), 'pointerleave'); await shut(); await T.wait(300);
  T.eq(playing(doc).length, 0, 'the pointer has left: nothing goes on');
  point(win, media(c), 'pointerenter'); tap(win, media(c)); await T.wait(400); T.eq(playing(doc).length, 0, 'a click before the film has begun: it does not begin behind the player');
  await shut(); await T.waitFor(() => !v.paused, 1500, 'but afterwards');
  ({ win, doc } = await T.openSite(PHONE)); c = cardsOf(doc)[0]; v = film(c); await bringUp(win, $$(doc, '.row__group')[0]);
  await T.waitFor(() => !v.paused, 3000, 'the middle card plays'); tap(win, media(c)); T.eq([isOpen(doc), v.paused], [true, true], 'the player opens, the card stops');
  $(doc, '.row__wall').dispatchEvent(new win.Event('scroll')); await T.wait(300); T.eq(playing(doc).length, 0, 'nothing starts behind it');
  await shut(); await T.waitFor(() => !v.paused, 1500, 'then it goes on');
});

// The film of the first screen comes before pictures that nobody sees yet.
const ONLY_IN_ROWS = /scene\/(row|contact)|thumbs\/((steam-brush|hair-peps|luneva|brightday|aurelle|salmon-recipe|eureka-app|betterblend|podcast-clips)-|.*-720)/;
T.test('pictures: the first screen comes first', async () => {
  const { win, doc } = await T.openSite({ width: 1440, height: 900, unseen: true });
  const files = () => win.performance.getEntriesByType('resource'), third = $$(doc, '.row')[2];
  const page = await T.waitFor(() => win.performance.getEntriesByType('navigation').find(e => e.loadEventEnd > 0), 1000, 'the record of the load event'), early = files().filter(e => e.startTime < page.loadEventStart);
  T.eq(early.filter(e => ONLY_IN_ROWS.test(e.name)).map(e => e.name.split('/').pop()), [], 'pictures of the rows before the load event');
  T.assert(early.some(e => /showreel-960/.test(e.name)) && early.length > 9, early.length + ' of ' + files().length + ' files before ' + Math.round(page.loadEventStart) + ' ms, those of the first screen among them');
  const weight = page.encodedBodySize + early.reduce((n, e) => n + e.encodedBodySize, 0);
  T.assert(weight > 300000 && weight <= 700000, 'until then: ' + Math.round(weight / 1000) + ' KB');
  await T.waitFor(() => files().some(e => /thumbs\/steam-brush/.test(e.name)), 3000, 'the first row loads after that');
  await T.wait(500);
  T.eq(files().filter(e => /eureka-app|betterblend|podcast-clips/.test(e.name)).length, 0, 'the third row waits');
  const parts = $$(doc, '.row, .contact'), near = parts.map(el => box(el).top < 2 * win.innerHeight);
  T.assert(near[0] && !near.at(-1), 'the first row is one window away, Contact is not');
  T.eq(parts.map(el => el.classList.contains('is-near')), near, 'only what is one window away is marked');
  await T.scrollToY(win, docY(win, third) - 1700);
  await T.waitFor(() => $$(third, '.card__poster').every(i => i.complete && i.naturalWidth > 0), 5000, 'it loads one window before it comes');
});
T.test('pictures: whoever scrolls before the first screen has loaded gets them too', async () => {
  let early = null;
  for (let i = 0; i < 6 && !early; i++) { // the script runs before the load event; here that can be a matter of milliseconds
    const opening = T.openSite({ unseen: true }), win = document.querySelector('iframe').contentWindow;
    await T.waitFor(() => win.__lv, 5000, 'the script');
    if (win.document.readyState !== 'complete') early = win; else await opening;
  }
  T.assert(early, 'caught before the load event');
  const watched = [], real = early.IntersectionObserver.prototype.observe;
  early.IntersectionObserver.prototype.observe = function (el) { watched.push(el.className.split(' ')[0]); real.call(this, el); };
  early.dispatchEvent(new early.Event('scroll'));
  T.eq(watched, ['row', 'row', 'row', 'contact'], 'watched from the first scroll on');
});
T.test('pictures: without main.js and in print', async () => {
  const loaded = doc => $$(doc, '.row .card__poster, .row__group:first-child .row__land').every(i => i.getBoundingClientRect().width > 0);
  let { win, doc } = await T.openSite({ strip: 'main' });
  T.eq(loaded(doc), false, 'they wait for the script');
  await T.waitFor(() => loaded(doc), 4000, 'after the failsafe they are there');
  await T.scrollToY(win, docY(win, $$(doc, '.row')[2])); await T.waitFor(() => $$($$(doc, '.row')[2], 'img').every(i => i.naturalWidth > 0), 5000, 'and load');
  ({ win, doc } = await T.openSite());
  T.eq(loaded(doc), false, 'the third row waits');
  win.dispatchEvent(new win.Event('beforeprint'));
  T.eq(loaded(doc), true, 'for the printer all of them come');
  const gates = [...$(doc, 'link[rel="stylesheet"]').sheet.cssRules].filter(r => r.media && /is-near/.test(r.cssText)).map(r => r.media.mediaText);
  T.eq(gates, ['screen'], 'and the rule that holds them back is for screens only');
});
T.test('about: the portrait', async () => {
  const { win, doc, frame } = await T.openSite({ motion: 'off' }), img = $(doc, '.about__portrait img');
  img.scrollIntoView(); await pictureOf(win, img);
  for (const width of [390, 768, 1280, 1920]) {
    frame.style.width = width + 'px'; await T.frames(win, 2);
    const b = box(img), frameBox = box($(doc, '.about__portrait')), line = box($(doc, '.about__line')), at = width + 'px: ';
    T.near(b.width / b.height / (448 / 575), 1, 0.01, at + 'shape'); T.assert(b.width >= 180 && b.width <= 448, at + 'width ' + b.width);
    T.assert(line.left <= frameBox.left + 1 && line.right >= frameBox.right - 1, at + 'the line goes from side to side');
    const c = document.createElement('canvas'); c.width = 448; c.height = 575; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const alpha = share => x.getImageData(Math.round(447 * share), Math.round(((line.top + line.bottom) / 2 - b.top) / b.height * 574), 1, 1).data[3];
    T.eq([0.01, 0.5, 0.99].map(alpha), [0, 255, 0], at + 'the line shows on both sides and runs behind him');
  }
  T.eq(doc.elementFromPoint(...(b => [(b.left + b.right) / 2, (b.top + b.bottom) / 2])(box($(doc, '.about__line')))), img, 'the picture lies on top');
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
const card = (doc, title) => $$(doc, '#work .card__media').find(a => a.dataset.title === title);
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
T.test('showreel: plays with sound in the lightbox', async () => {
  const { win, doc } = await T.openSite();
  screens(doc)[2].click();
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
const players = doc => $$(doc, '[data-videos]');
const player = (doc, file) => players(doc).find(a => a.getAttribute('href') === 'assets/video/' + file);
const menuLink = (doc, text) => $$(doc, '.nav__link').find(a => a.textContent === text);

// main.js is added by hand, so that the test also hears errors that come later (the home page's intro
// starts up to 800 ms after the script).
T.test('how: the script runs to its end, and no error follows', async () => {
  const { win, doc } = await T.openSite({ ...HOW, strip: 'main', scene: true });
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
T.test('how: colours', async () => {
  const { win, doc } = await T.openSite({ ...HOW, width: 1440, motion: 'off' }), colour = el => win.getComputedStyle(el).color;
  for (const [name, list] of [['white', 'h1, h2:not(.label), h3, .note, .price tr:last-child > *, .log__line--wrong > :last-child'], ['silver', '.how__lead, .text, .price tr:first-child > *, .log__line:first-child > :last-child'],
    ['steel', '.label, .card__desc, .log__time, .log__more'], ['ice', '.contact__line a']]) {
    const all = $$($(doc, 'main'), list); T.assert(all.length >= list.split(', ').length, name); for (const el of all) T.eq(colour(el), NIGHT[name], el.textContent.trim().slice(0, 30));
  }
  // Tags lie on pictures: the worst that can be under them is white.
  for (const el of $$(doc, '.card__tag, .sheet__play, .card__pill')) {
    const [r, g, b, a = 1] = nums(win.getComputedStyle(el).backgroundColor), ground = [r, g, b].map(v => v * a + 255 * (1 - a));
    T.assert(contrast(nums(colour(el)), ground) >= 4.5, el.textContent + ' on a white picture: ' + contrast(nums(colour(el)), ground).toFixed(2));
  }
  for (const [text, tile] of [['.log__time', '.log'], ['.log__more', '.log'], ['.card__desc', 'body']]) { const c = contrast(nums(colour($(doc, text))), nums(win.getComputedStyle($(doc, tile)).backgroundColor)); T.assert(c >= 4.5, text + ': ' + c.toFixed(2)); }
});
T.test('how: no 3D here', async () => {
  const { win, doc } = await T.openSite({ ...HOW, scene: true }); await T.wait(1500);
  T.eq([win.performance.getEntriesByType('resource').filter(e => e.name.includes('scene.js')).length, $$(doc, '.hero__canvas').length, doc.documentElement.classList.contains('has-scene')], [0, 0, false]);
});
T.test('how: the horizon never sits behind small text', async () => {
  for (const [width, height] of [[390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 950], [2560, 1080]]) {
    const { win, doc } = await T.openSite({ ...HOW, width, height, motion: 'off' }), at = width + 'px, ', land = $(doc, '.how__land'); await land.decode();
    const b = box(land), wide = doc.documentElement.clientWidth, css = win.getComputedStyle(land), c = document.createElement('canvas'); c.width = Math.round(b.width); c.height = Math.round(b.height);
    // The picture as the page shows it: faded to the left by its mask, on the ink of the page.
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(land, 0, 0, c.width, c.height);
    if (css.maskImage !== 'none') {
      const fade = x.createLinearGradient(0, 0, c.width, 0), stops = [...css.maskImage.match(/^linear-gradient\(90deg, (.*)\)$/)[1].matchAll(/(rgba?\([^)]*\)) ([\d.]+)%/g)];
      T.assert(stops.length > 1, at + 'the mask is read'); for (const [, colour, share] of stops) fade.addColorStop(share / 100, colour);
      x.globalCompositeOperation = 'destination-in'; x.fillStyle = fade; x.fillRect(0, 0, c.width, c.height);
    }
    x.globalCompositeOperation = 'destination-over'; x.fillStyle = NIGHT.ink; x.fillRect(0, 0, c.width, c.height);
    const right = Math.min(c.width, Math.round(wide - b.left)), rows = Array.from({ length: c.height }, (_, y) => { const d = x.getImageData(right - 200, y, 200, 1).data; let most = 0; for (let i = 0; i < 800; i += 4) most = Math.max(most, lum(d.subarray(i, i + 3))); return most; }), line = b.top + rows.indexOf(Math.max(...rows));
    const lead = $(doc, '.how__lead'), label = $(doc, '.how__sheet .label');
    T.assert(line > box(lead).bottom - 40 && line < box($(doc, '.sheet')).top, at + 'the line runs between lead and sheet: ' + [box(lead).bottom, line, box(label).top].map(Math.round));
    T.assert(Math.max(...rows) > 0.12, at + 'it can be seen: ' + Math.max(...rows).toFixed(2)); T.assert(b.right >= wide - 1, at + 'as far as the edge');
    for (const el of [$(doc, '.how__title'), lead, label, ...$$(doc, '.nav__link, .nav__menu .switch').filter(el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))]) {
      const range = doc.createRange(); range.selectNodeContents(el); let worst = 99;
      for (const r of range.getClientRects()) {
        const [l, t, w, h] = [r.left - b.left, r.top - b.top, r.width, r.height].map(Math.round); if (w < 1 || h < 1 || t + h <= 0 || l + w <= 0) continue;
        const d = x.getImageData(l, t, w, h).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) worst = Math.min(worst, contrast(nums(win.getComputedStyle(el).color), d.subarray(i, i + 3)));
      }
      T.assert(worst >= 4.5, at + el.textContent.trim().slice(0, 20) + ': ' + worst.toFixed(2) + ':1');
    }
  }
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
