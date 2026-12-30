/* A small in-browser test runner for the portfolio. Classic script; its one global is T.
   Each test opens the site in a fresh same-origin iframe and inspects it directly. */
(function () {
  'use strict';
  const tests = [];
  let current = null;
  // python -m http.server sends no Cache-Control, so the browser may reuse an old copy of the
  // site's files for minutes after they change. run() fetches these fresh into the cache first:
  // every address that openSite uses, and the scripts and styles that stand in the pages.
  const PAGES = ['index.html', 'how-i-work.html'];
  const query = (motion, scene) => [motion && 'motion=' + motion, !scene && 'scene=off'].filter(Boolean).join('&');
  const address = (page, motion, scene) => '/' + page + (query(motion, scene) && '?' + query(motion, scene));
  const fresh = u => fetch(u, { cache: 'reload' });
  async function freshen() {
    const pages = PAGES.flatMap(p => ['on', 'off', null].flatMap(m => [true, false].map(s => address(p, m, s))));
    const texts = await Promise.all(pages.map(async u => (await fresh(u)).text()));
    const files = texts.join().match(/\b(css|js)\/[\w.-]+\?v=\d+/g) || [];
    const mark = (files[0] || '?').split('?')[1];
    await Promise.all([...new Set(files)].concat('js/scene.js?' + mark, 'js/scene.js').map(u => fresh('/' + u)));
  }

  const show = v => (v && v.nodeType === 1)
    ? '<' + v.tagName.toLowerCase() + (v.className ? '.' + String(v.className).trim().split(/\s+/).join('.') : '') + '>'
    : JSON.stringify(v);

  const T = {
    test(name, fn) { tests.push({ name, fn }); },

    async run() {
      await freshen();
      const out = document.getElementById('results');
      const params = new URLSearchParams(location.search), grep = new RegExp(params.get('grep') || '');
      const [part, parts] = (params.get('part') || '1/1').split('/').map(Number); // ?part=2/3 runs every third test, from the second on
      const write = line => { out.textContent += line + '\n'; };
      let passed = 0, failed = 0;
      for (const t of tests.filter(x => grep.test(x.name)).filter((x, i) => i % parts === part - 1)) {
        const t0 = performance.now(), took = () => ', ' + Math.round(performance.now() - t0) + ' ms';
        try {
          await t.fn();
          passed += 1;
          write('PASS ' + t.name + took());
        } catch (e) {
          failed += 1;
          write('FAIL ' + t.name + ' — ' + (e && e.message ? e.message : String(e)));
        }
      }
      write('DONE ' + passed + ' passed, ' + failed + ' failed');
    },

    assert(cond, msg) {
      if (!cond) throw new Error(msg || 'assertion failed');
    },
    eq(actual, expected, msg) {
      const same = (Array.isArray(actual) || Array.isArray(expected))
        ? JSON.stringify(actual) === JSON.stringify(expected)
        : Object.is(actual, expected);
      if (!same) throw new Error((msg || 'eq') + ': expected ' + show(expected) + ', got ' + show(actual));
    },
    near(actual, expected, tolerance, msg) {
      if (!(Math.abs(actual - expected) <= tolerance)) {
        throw new Error((msg || 'near') + ': expected ' + expected + ' ± ' + tolerance + ', got ' + actual);
      }
    },

    wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); },
    frames(win, n = 2) {
      return new Promise(resolve => {
        const step = k => (k <= 0 ? resolve() : win.requestAnimationFrame(() => step(k - 1)));
        step(n);
      });
    },
    waitFor(fn, timeoutMs = 3000, msg) {
      return new Promise((resolve, reject) => {
        const t0 = performance.now();
        const tick = () => {
          let v;
          try { v = fn(); } catch (e) { reject(e); return; }
          if (v) { resolve(v); return; }
          if (performance.now() - t0 >= timeoutMs) {
            reject(new Error((msg || 'waitFor') + ': timed out after ' + timeoutMs + 'ms'));
            return;
          }
          setTimeout(tick, 25);
        };
        tick();
      });
    },
    async scrollToY(win, y) {
      win.scrollTo({ top: y, behavior: 'instant' });
      await T.frames(win, 2);
      await T.wait(50);
    },

    // motion: the choice in the address, null for none. scene: false leaves the first screen standing
    // still although Effects are on, so that a test of something else does not wait for the 3D scene.
    // unseen: the browser has none of the page's files yet. What an earlier test has loaded comes from its
    // memory without waiting for anything, so this address has more slashes; the server ignores them.
    openSite({ page = 'index.html', width = 1280, height = 800, motion = 'on', scene = false, hash = '', strip = null, unseen = false } = {}) {
      if (current) current.remove();
      const frame = document.createElement('iframe');
      frame.title = 'site under test';
      frame.style.cssText = 'position:fixed;top:0;left:0;border:0;background:#fff;width:' + width + 'px;height:' + height + 'px;';
      current = frame;
      const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
      frame.src = strip
        ? '/tests/browser/stripped.html?page=' + page + '&strip=' + strip + '&' + query(motion, scene) + hash
        : (unseen ? location.origin + '/'.repeat(1 + Date.now() % 90) : '') + address(page, motion, scene) + hash;
      document.body.appendChild(frame);
      // The preview writes the page into a document that is already "complete", so readyState says
      // nothing about the new page's stylesheet: ask for the sheet itself.
      const written = doc => doc.getElementById('main') && doc.readyState === 'complete'
        && [...doc.querySelectorAll('link[href^="css/"]')].every(link => link.sheet);
      const ready = strip
        ? loaded.then(() => T.waitFor(() => written(frame.contentDocument), 10000, 'stripped page ready'))
        : loaded;
      return ready
        .then(() => T.frames(frame.contentWindow, 2))
        // When that sheet comes after the first drawing, the page fades from its plain look into its
        // starting state: wait for the end of that too.
        .then(() => strip && Promise.all(frame.contentDocument.getAnimations().map(a => a.finished.catch(() => {}))))
        .then(() => ({ win: frame.contentWindow, doc: frame.contentDocument, frame }));
    },
  };

  window.T = T;
})();
