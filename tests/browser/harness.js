/* A small in-browser test runner for the portfolio. Classic script; its one global is T.
   Each test opens the site in a fresh same-origin iframe and inspects it directly. */
(function () {
  'use strict';
  const tests = [];
  let current = null;
  // python -m http.server sends no Cache-Control, so the browser may reuse an old copy of the
  // site's files for minutes after they change. run() fetches these fresh into the cache first.
  const FRESH = ['/css/style.css', '/js/main.js', '/js/scene.js'].concat(
    ...['/index.html', '/how-i-work.html'].map(p => [p, p + '?motion=on', p + '?motion=off']));

  const show = v => (v && v.nodeType === 1)
    ? '<' + v.tagName.toLowerCase() + (v.className ? '.' + String(v.className).trim().split(/\s+/).join('.') : '') + '>'
    : JSON.stringify(v);

  const T = {
    test(name, fn) { tests.push({ name, fn }); },

    async run() {
      await Promise.all(FRESH.map(u => fetch(u, { cache: 'reload' })));
      const out = document.getElementById('results');
      const grep = new RegExp(new URLSearchParams(location.search).get('grep') || '');
      const write = line => { out.textContent += line + '\n'; };
      let passed = 0, failed = 0;
      for (const t of tests.filter(x => grep.test(x.name))) {
        try {
          await t.fn();
          passed += 1;
          write('PASS ' + t.name);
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

    openSite({ page = 'index.html', width = 1280, height = 800, motion = 'on', strip = null } = {}) {
      if (current) current.remove();
      const frame = document.createElement('iframe');
      frame.title = 'site under test';
      frame.style.cssText = 'position:fixed;top:0;left:0;border:0;background:#fff;width:' + width + 'px;height:' + height + 'px;';
      current = frame;
      const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
      frame.src = strip
        ? '/tests/browser/stripped.html?page=' + page + '&strip=' + strip + '&motion=' + motion
        : '/' + page + '?motion=' + motion;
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
