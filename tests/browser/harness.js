/* A small in-browser test runner for the portfolio. Classic script; its one global is T.
   Each test opens the site in a fresh same-origin iframe and inspects it directly. */
(function () {
  'use strict';
  const tests = [];
  let current = null;
  // python -m http.server sends no Cache-Control, so the browser may reuse an old copy of the
  // site's files for minutes after they change. run() fetches these fresh into the cache first.
  const FRESH = ['/index.html', '/index.html?motion=on', '/index.html?motion=off', '/css/style.css', '/js/main.js'];

  const show = v => (v && v.nodeType === 1)
    ? '<' + v.tagName.toLowerCase() + (v.className ? '.' + String(v.className).trim().split(/\s+/).join('.') : '') + '>'
    : JSON.stringify(v);

  const T = {
    test(name, fn) { tests.push({ name, fn }); },

    async run() {
      await Promise.all(FRESH.map(u => fetch(u, { cache: 'reload' })));
      const out = document.getElementById('results');
      const grep = new URLSearchParams(location.search).get('grep') || '';
      const write = line => { out.textContent += line + '\n'; };
      let passed = 0, failed = 0;
      for (const t of tests.filter(x => x.name.includes(grep))) {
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

    openSite({ width = 1280, height = 800, motion = 'on', strip = null } = {}) {
      if (current) current.remove();
      const frame = document.createElement('iframe');
      frame.title = 'site under test';
      frame.style.cssText = 'position:fixed;top:0;left:0;border:0;background:#fff;width:' + width + 'px;height:' + height + 'px;';
      current = frame;
      const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
      frame.src = strip
        ? '/tests/browser/stripped.html?strip=' + strip + '&motion=' + motion
        : '/index.html?motion=' + motion;
      document.body.appendChild(frame);
      const ready = strip
        ? loaded.then(() => T.waitFor(() => frame.contentDocument.getElementById('main')
            && frame.contentDocument.readyState === 'complete', 10000, 'stripped page ready'))
        : loaded;
      return ready
        .then(() => T.frames(frame.contentWindow, 2))
        .then(() => ({ win: frame.contentWindow, doc: frame.contentDocument, frame }));
    },
  };

  window.T = T;
})();
