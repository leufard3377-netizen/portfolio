/* Browser tests of the 3D first screen (js/scene.js); loaded by run.html after tests.js. */
const ROOM = {   // window: [the text ends, the buttons begin] in px, measured on the page
  '360x616': [245, 497], '390x664': [256, 543], '390x844': [279, 705], '768x1024': [415, 899],
  '683x650': [189, 553], '960x950': [248, 827],
  '1280x540': [221, 443], '1024x650': [217, 551], '1024x768': [232, 651], '1280x600': [229, 503], '1366x650': [245, 551], '1366x768': [264, 651],
  '1440x900': [290, 779], '1536x730': [275, 615], '1920x950': [342, 827], '1920x1080': [360, 953], '2560x1080': [381, 953],
};
const RATIOS = [9 / 16, 9 / 16, 16 / 9, 9 / 16, 9 / 16, 9 / 16];
const REEL = 2;
const engine = () => import('/js/scene.js');
const windows = () => Object.entries(ROOM).map(([size, [textEnd, buttons]]) => {
  const [w, h] = size.split('x').map(Number);
  return { size, w, h, textEnd, buttons, tall: w / h <= 1.25 };
});

/* Where a camera 9 away and 0.72 high sees the screens: calculated here a second time, without the engine. The camera looks
   so far up that a point 0.16 above the floor, 9 away, stands at the share `feet` of the window's height. */
function seen(list, feet, w, h, tall) {
  const T = Math.tan((tall ? 0.92 : 0.70) / 2), pitch = Math.atan(-0.56 / 9) - Math.atan((1 - 2 * feet) * T);
  return list.map((s, i) => {
    const across = Math.cos(s.ry) * s.h * RATIOS[i] / 2, deep = -Math.sin(s.ry) * s.h * RATIOS[i] / 2;
    const corners = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([a, up]) => {
      const y = 0.16 + up * s.h - 0.72, d = 9 - (s.z + a * deep);
      const far = y * Math.sin(pitch) + d * Math.cos(pitch), rise = y * Math.cos(pitch) - d * Math.sin(pitch);
      return [w / 2 + (s.x + a * across) / far / T * h / 2, h / 2 - rise / far / T * h / 2];
    });
    const X = corners.map(p => p[0]), Y = corners.map(p => p[1]);
    return { x: Math.min(...X), y: Math.min(...Y), width: Math.max(...X) - Math.min(...X), height: Math.max(...Y) - Math.min(...Y) };
  });
}
const right = b => b.x + b.width;

/* A canvas of w x h px on this page with a scene in it; pixels() reads what was drawn in the same step. */
async function onCanvas(w, h, screens, work) {
  const { createScene } = await engine();
  const canvas = document.createElement('canvas');
  canvas.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px`;
  document.body.append(canvas);
  const scene = createScene(canvas, screens);
  T.assert(scene, 'a scene');
  const pixels = () => {
    const gl = canvas.getContext('webgl2'), W = canvas.width, H = canvas.height, all = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, all);
    return { W, H, at: (x, y) => { const i = ((H - 1 - y) * W + x) * 4; return [...all.subarray(i, i + 4)]; } };   // y from the top
  };
  try { return await work(scene, pixels, canvas); } finally { scene.dispose(); canvas.remove(); }
}
const STILL = { t: 2, dt: 9, progress: 0, mouse: [0, 0], front: REEL, hover: -1, feet: 0.742, room: 0.4 };
async function plain(colour) {
  const c = document.createElement('canvas');
  c.width = 90; c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = colour; x.fillRect(0, 0, 90, 160);
  const picture = new Image();
  picture.src = c.toDataURL();
  await picture.decode();
  return picture;
}
const screensOf = async colours => (await Promise.all(colours.map(plain))).map((picture, i) => ({ picture, video: null, ratio: RATIOS[i] }));
const GREY = Array(6).fill('#808080');

T.test('scene: pace lowers the sharpness first and gives up last', async () => {
  const { pace } = await engine();
  T.eq([[16.7, 1300000], [21, 1300000], [25, 1300000], [36, 1300000], [25, 600000], [25, 500000], [36, 500000], [40, 500000]].map(a => pace(...a)),
    [1300000, 1300000, 936000, 936000, 500000, 500000, 500000, 0]);
  T.eq([1300000, 700000, 500000].map(pixels => pace(1000 / 30, pixels) > 0), [true, true, true], 'an even 30 pictures a second, as phones and laptops draw when they save energy, are enough');
  T.eq([pace(40, 1300000), pace(81, 1300000), pace(81, 500000)], [500000, 0, 0], 'far too slow: to the floor at once, or away');
});
T.test('scene: stage finds the room between the text and the buttons', async () => {
  const { stage } = await engine();
  for (const [args, feet, room] of [[[264, 651, 1366, 768, false], 0.742, 0.383], [[279, 705, 390, 844, true], 0.673, 0.329],
    [[256, 543, 390, 664, true], 0.733, 0.330], [[248, 827, 960, 950, true], 0.812, 0.538]]) {
    const got = stage(...args);
    T.near(got.feet, feet, 0.001, args + ' feet');
    T.near(got.room, room, 0.001, args + ' room');
  }
});
T.test('scene: places puts every video in the middle at every window size', async () => {
  const { stage, places } = await engine();
  for (const { size, w, h, textEnd, buttons, tall } of windows()) {
    const { feet, room } = stage(textEnd, buttons, w, h, tall);
    for (let front = 0; front < 6; front++) {
      const list = places(front, { aspect: w / h, tall, room }), name = size + ' front ' + front;
      const order = list.map((s, i) => ({ ...s, i })).sort((a, b) => a.slot - b.slot);
      T.eq(order.map(s => s.slot), [-2, -1, 0, 1, 2, 3], name);
      T.eq(order.map(s => s.i), [-2, -1, 0, 1, 2, 3].map(k => (front + k + 6) % 6), name + ' link order');
      T.eq(list.map(s => s.near), list.map((_, i) => (i === front ? 1 : 0)), name + ' near');
      order.slice(1).forEach((s, k) => T.assert(s.x > order[k].x, name + ' x grows'));
      const boxes = seen(list, feet, w, h, tall), row = order.map(s => boxes[s.i]), middle = row[2];
      row.slice(1).forEach((b, k) => {
        if (right(row[k]) > 0 && b.x < w) T.assert(b.x - right(row[k]) >= 7, name + ': ' + (b.x - right(row[k])).toFixed(1) + 'px between ' + k + ' and ' + (k + 1));
      });
      T.assert(middle.y >= textEnd + 11, name + ' under the text');
      if (!tall) {
        T.assert(row[0].x >= 8 && right(row[5]) <= w - 8, name + ' inside: ' + row[0].x.toFixed(0) + ' to ' + right(row[5]).toFixed(0));
      } else {
        if (front === REEL) T.assert(middle.width >= 0.7 * w && middle.width <= 0.8 * w, name + ' reel ' + (middle.width / w).toFixed(2));
        else T.near(middle.height / h, room, 0.04 * room, name + ' as high as its room');
        T.assert(right(row[1]) >= 24 && row[3].x <= w - 24, name + ' the neighbours show');
      }
    }
  }
});
T.test('scene: boxes are where the camera sees the places', async () => {
  const { stage, places } = await engine(), screens = await screensOf(GREY);
  for (const { size, w, h, textEnd, buttons, tall } of windows().filter(x => ['390x844', '960x950', '1366x650', '2560x1080'].includes(x.size))) {
    const { feet, room } = stage(textEnd, buttons, w, h, tall);
    await onCanvas(w, h, screens, async scene => {
      scene.resize(60000);
      scene.frame({ ...STILL, t: 0, feet, room, front: 4 });
      const want = seen(places(4, { aspect: w / h, tall, room }), feet, w, h, tall);
      scene.boxes().forEach((b, i) => ['x', 'y', 'width', 'height'].forEach(k => T.near(b[k], want[i][k], 1, size + ' screen ' + i + ' ' + k)));
    });
  }
});
T.test('scene: start', async () => {
  const [w, h] = [390, 844], { stage } = await engine(), { feet, room } = stage(279, 705, w, h, true), screens = await screensOf(GREY);
  const small = 62, reel = { x: 23, y: 291, width: 344, height: 193.5 };
  const flat = [0, 1, 2, 3, 4].map(k => ({ x: 23 + k * 70.5, y: 494.5, width: small, height: small * 16 / 9 }));
  flat.splice(REEL, 0, reel);
  const moving = { ...STILL, feet, room };
  await onCanvas(w, h, screens, async scene => {
    scene.resize(60000);
    scene.start(flat);
    scene.frame({ ...moving, t: 0, dt: 0 });
    scene.boxes().forEach((b, i) => ['x', 'y', 'width', 'height'].forEach(k => T.near(b[k], flat[i][k], 4, 'begins in its flat box, screen ' + i + ' ' + k)));
    for (let n = 1; n <= 72; n++) scene.frame({ ...moving, t: n / 60, dt: 1 / 60 });
    const after = scene.boxes();
    await onCanvas(w, h, screens, async settled => {
      settled.resize(60000);
      settled.frame({ ...moving, t: 1.2 });
      settled.boxes().forEach((b, i) => ['x', 'y', 'width', 'height'].forEach(k => T.near(after[i][k], b[k], 2, 'has arrived after 1.2 s, screen ' + i + ' ' + k)));
    });
  });
});
T.test('scene: floating grows from nothing', async () => {
  await onCanvas(1280, 720, await screensOf(GREY), async scene => {
    scene.resize(60000);
    const tops = t => { scene.frame({ ...STILL, t }); return scene.boxes().map(b => b.y); };
    const rest = tops(0), soon = tops(0.1), later = [2, 3, 4, 5, 6].map(tops);
    soon.forEach((y, i) => T.near(y, rest[i], 0.2, 'screen ' + i + ' after 0.1 s'));
    rest.forEach((y, i) => T.assert(Math.max(...later.map(l => Math.abs(l[i] - y))) > 1, 'screen ' + i + ' floats later'));
  });
});
T.test('scene: turning goes around the back, never across the middle', async () => {
  await onCanvas(1280, 720, await screensOf(GREY), async scene => {
    scene.resize(60000);
    scene.frame({ ...STILL, t: 0 });
    const before = scene.boxes();
    scene.frame({ ...STILL, t: 0, dt: 1 / 60, front: 3 });
    const after = scene.boxes(), centre = b => b.x + b.width / 2;
    T.assert(centre(before[0]) < 200 && centre(after[0]) > 1080, 'the outer left one is at the right end now: ' + centre(after[0]).toFixed(0));
    [1, 2, 3, 4, 5].forEach(i => T.assert(centre(after[i]) < centre(before[i]) && centre(after[i]) > centre(before[i]) - 60, 'screen ' + i + ' glides'));
  });
});
T.test('scene: the screen under the mouse comes forward', async () => {
  await onCanvas(1280, 720, await screensOf(GREY), async scene => {
    scene.resize(60000);
    const widths = hover => { scene.frame({ ...STILL, t: 0, hover }); return scene.boxes().map(b => b.width); };
    const rest = widths(-1), over = widths(4);
    T.assert(over[4] > rest[4] * 1.03, 'wider: ' + rest[4].toFixed(0) + ' to ' + over[4].toFixed(0));
    [0, 1, 2, 3, 5].forEach(i => T.near(over[i], rest[i], 0.01, 'screen ' + i + ' stays'));
  });
});
T.test('scene: the flight leaves the screens behind and ends over the mountains', async () => {
  await onCanvas(1280, 720, await screensOf(GREY), async (scene, pixels) => {
    scene.resize(Infinity);
    scene.frame({ ...STILL, progress: 1 });
    T.eq(scene.boxes().map(b => b.width), Array(6).fill(0), 'all behind the camera');
    const { W, H, at } = pixels();
    T.eq([at(W / 2, 2)[3], at(W / 2, H - 1)[3]], [0, 255], 'sky above, land below');
  });
});
T.test('scene: draws the landscape', async () => {
  await onCanvas(640, 360, [], async (scene, pixels) => {
    scene.resize(Infinity);
    scene.frame(STILL);
    const { W, H, at } = pixels();
    T.eq([W, H], [640 * Math.min(1, devicePixelRatio), 360 * Math.min(1, devicePixelRatio)], 'sharpness');
    T.eq(at(W / 2, 0)[3], 0, 'the sky is see-through');
    T.eq(at(W / 2, H - 1)[3], 255, 'the floor is not');
    let best = 0, row = 0;
    for (let y = 0; y < H; y++) { let sum = 0; for (let x = 0; x < W; x += 4) sum += at(x, y)[2]; if (sum > best) { best = sum; row = y; } }
    T.assert(row / H >= 0.70 && row / H <= 0.76, 'the line at ' + (100 * row / H).toFixed(1) + ' %');
    T.assert(best / (W / 4) > 200, 'its blue ' + (best / (W / 4)).toFixed(0));
  });
});
T.test('scene: no hole in the land', async () => {
  for (const [w, h, feet] of [[1366, 650, 0.742], [960, 950, 0.812], [2160, 900, 0.742]]) {
    await onCanvas(w, h, [], async (scene, pixels) => {
      scene.resize(Infinity);
      scene.frame({ ...STILL, feet });
      const { W, H, at } = pixels(), bad = [];
      for (let x = 0; x < W; x++) {
        let y = 0, open = 0;
        while (y < H && at(x, y)[3] < 255) y++;
        T.assert(y > 0 && y < H, w + 'x' + h + ': column ' + x + ' has sky and land');
        for (; y < H; y++) if (at(x, y)[3] < 255) open++;
        if (open > 2) bad.push(x + ':' + open);
      }
      T.assert(!bad.length, w + 'x' + h + ': ' + bad.length + ' columns with a hole, first ' + bad.slice(0, 3));
    });
  }
});
T.test('scene: a wider window gets more land', async () => {
  await onCanvas(800, 600, [], async (scene, pixels, canvas) => {
    scene.resize(Infinity);
    scene.frame(STILL);
    canvas.style.width = '1400px'; canvas.style.height = '450px';
    scene.resize(Infinity);
    scene.frame(STILL);
    const { W, H, at } = pixels(), foot = Math.round(H * 0.66);
    T.eq([W / H > 3, at(0, foot)[3], at(W - 1, foot)[3]], [true, 255, 255], 'mountains to both edges');
  });
});
T.test('scene: a screen shows its picture', async () => {
  const colours = { '#ff0000': [1, 0, 0], '#00ff00': [0, 1, 0], '#0000ff': [0, 0, 1], '#ffff00': [1, 1, 0], '#00ffff': [0, 1, 1], '#ff00ff': [1, 0, 1] };
  await onCanvas(1280, 720, await screensOf(Object.keys(colours)), async (scene, pixels) => {
    scene.resize(Infinity);
    scene.frame(STILL);
    const { W, at } = pixels(), k = W / 1280;
    scene.boxes().forEach((b, i) => {
      const got = at(Math.round((b.x + b.width / 2) * k), Math.round((b.y + b.height / 2) * k));
      Object.values(colours)[i].forEach((full, c) => T.assert(full ? got[c] >= 180 : got[c] <= 40, 'screen ' + i + ' shows ' + got));
      T.eq(b.source, 'picture');
    });
  });
});
T.test('scene: the floor mirrors the screens', async () => {
  let under = null;                                // the middle of each screen, a tenth of the window's height below its feet
  const reds = async (scene, pixels) => {
    scene.resize(Infinity);
    scene.frame(STILL);
    const { W, at } = pixels(), k = W / 1280;
    under = under || scene.boxes().map(b => [Math.round((b.x + b.width / 2) * k), Math.round((b.y + b.height + 72) * k)]);
    return under.map(([x, y]) => at(x, y)[0]);
  };
  const red = await onCanvas(1280, 720, await screensOf(Array(6).fill('#ff0000')), reds), bare = await onCanvas(1280, 720, [], reds);
  red.forEach((r, i) => T.assert(r > bare[i] + 15, 'under screen ' + i + ' it is redder: ' + bare[i] + ' to ' + r));
});
// Sentence, facts: their colour against the brightest 2 % of what is drawn behind them, whatever stands in the middle. 4.5 is the limit of WCAG AA.
T.test('scene: the texts stay readable on every video', async () => {
  const { win, doc, frame } = await T.openSite({ motion: 'off' }), pictures = await Promise.all($$(doc, '.hero__screens .card__poster').map(img => pictureOf(win, img))), { createScene, stage } = await engine();
  const canvas = document.createElement('canvas'), copy = document.createElement('canvas'); canvas.style.cssText = 'position:fixed;left:0;top:0'; document.body.append(canvas);
  const scene = createScene(canvas, pictures.map((picture, i) => ({ picture, video: null, ratio: RATIOS[i] }))), light = (r, g, b) => [r, g, b].map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((sum, v, k) => sum + v * [0.2126, 0.7152, 0.0722][k], 0);
  try {
    for (const [w, h] of [[1280, 600], [1366, 650], [1920, 950], [390, 664], [390, 844], [960, 950]]) {
      frame.style.width = w + 'px'; frame.style.height = h + 'px'; await T.frames(win, 2); canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; scene.resize(500000);
      const texts = $$(doc, '.hero__tag, .hero__facts li').map(el => ({ text: el.textContent, b: letters(el), own: light(...win.getComputedStyle(el).color.match(/\d+/g).slice(0, 3).map(Number)) }));
      const { feet, room } = stage(letters($(doc, '.hero__tag')).bottom, box($(doc, '.hero__cta')).top, w, h, w / h <= 1.25), low = [];
      for (let front = 0; front < 6; front++) for (const t of [0, 1.7, 3.4, 5.1]) {
        scene.frame({ t, dt: 9, progress: 0, mouse: [0, 0], front, hover: -1, feet, room, quiet: [letters($(doc, '.hero__tag')).bottom / h, box($(doc, '.hero__cta')).bottom / h] });
        copy.width = w; copy.height = h; const x = copy.getContext('2d', { willReadFrequently: true }); x.fillStyle = NIGHT.ink; x.fillRect(0, 0, w, h); x.drawImage(canvas, 0, 0, w, h);
        for (const { text, b, own } of texts) {
          const d = x.getImageData(b.left, b.top + 3, b.width, b.height - 6).data, all = []; for (let p = 0; p < d.length; p += 4) all.push(light(d[p], d[p + 1], d[p + 2]));
          const behind = all.sort((a, c) => a - c)[Math.floor(all.length * 0.98)], ratio = (own + 0.05) / (behind + 0.05); if (ratio < 4.9) low.push(ratio.toFixed(1) + ' "' + text.slice(0, 12) + '" with ' + front + ' at ' + t + ' s');
        }
      }
      T.eq(low, [], w + 'x' + h);
    }
  } finally { scene.dispose(); canvas.remove(); }
});
T.test('scene: a loop replaces its picture once it has a frame, and hands back', async () => {
  const screens = await screensOf(GREY), film = src => Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, src });
  screens[REEL].video = film('/assets/video/loops/showreel.mp4');
  screens[3].video = film('/assets/video/loops/there-is-none.mp4');
  await onCanvas(1280, 720, screens, async (scene, pixels) => {
    scene.resize(Infinity);
    const now = () => { scene.frame(STILL); return scene.boxes().map(b => b.source); };
    T.eq(now(), Array(6).fill('picture'), 'before');
    screens[3].video.play().catch(() => {});
    await screens[REEL].video.play();
    await T.waitFor(() => now()[REEL] === 'video', 4000, 'the loop is shown');
    T.eq(now().filter(s => s === 'video').length, 1, 'only that one');
    const { W, at } = pixels(), b = scene.boxes()[REEL], k = W / 1280;
    T.assert(at(Math.round((b.x + b.width * 0.1) * k), Math.round((b.y + b.height * 0.1) * k))[0] < 100, 'the dark sky of the showreel, not the grey picture');
    screens[REEL].video.pause();
    T.eq(now()[REEL], 'video', 'a paused loop keeps its frame');
    const spot = () => { const q = scene.boxes()[REEL]; return pixels().at(Math.round((q.x + q.width * 0.1) * k), Math.round((q.y + q.height * 0.1) * k))[0]; }, dark = spot();
    const around = () => { const q = scene.boxes()[REEL], a = pixels().at, [x, y] = [q.x + q.width / 2, q.y + q.height]; return [a(Math.round(x * k), Math.round((y + 72) * k))[0], a(Math.round((q.x - 14) * k), Math.round((y - q.height * 0.8) * k))[0]]; }, night = around();
    scene.frame({ ...STILL, front: 3 }); T.eq(scene.boxes()[REEL].source, 'picture', 'beside the middle it shows its picture again, not a frozen frame'); T.assert(spot() > 100, 'grey: ' + spot());
    T.eq(now()[REEL], 'picture', 'back in the middle: no old frame before the loop goes on'); const grey = spot(), day = around(); T.assert(day.every((v, i) => v > night[i] + 8), 'reflection and glow follow what the screen shows: ' + night + ' to ' + day);
    await screens[REEL].video.play(); await T.wait(300); const steps = []; for (let i = 0; i < 40; i++) { scene.frame({ ...STILL, dt: 1 / 60 }); steps.push(spot()); }
    T.assert(steps[0] > dark + 40 && steps[39] < dark + 15 && steps.filter(v => v > dark + 15 && v < grey - 15).length >= 5, 'the loop fades in, from ' + grey + ' to ' + dark + ': ' + steps); screens[REEL].video.pause();
    screens[REEL].video.removeAttribute('src'); screens[REEL].video.load();
    T.eq(now()[REEL], 'picture', 'without its film the picture is back');
  });
});
T.test('scene: begins as its still picture', async () => {
  // The 3D scene takes the place of assets/img/scene/wide.webp: the light on the line must stand where it stood.
  const still = new Image();
  still.src = '/assets/img/scene/wide.webp';
  await still.decode();
  const coarse = source => {                       // so coarse that ripples do not count
    const c = document.createElement('canvas');
    c.width = 96; c.height = 40;
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.fillRect(0, 0, 96, 40); x.drawImage(source, 0, 0, 96, 40);
    return x.getImageData(0, 0, 96, 40).data;
  };
  const want = coarse(still);
  await onCanvas(2160, 900, [], async (scene, pixels, canvas) => {   // the size of the picture: a line is always 1px thin
    scene.resize(Infinity);
    const off = t => { scene.frame({ ...STILL, t }); const got = coarse(canvas); return got.reduce((sum, v, i) => sum + Math.abs(v - want[i]), 0) / (96 * 40 * 3); };
    const first = off(0), later = off(1);
    T.assert(first < 2 && later > first * 2, 'at 0 s off by ' + first.toFixed(2) + ' of 255, at 1 s by ' + later.toFixed(2));
  });
});
T.test('scene: without WebGL 2 there is none, and no error', async () => {
  const { createScene } = await engine();
  T.eq(createScene({ getContext: () => null }, []), null);
});
T.test('scene: dispose frees the chip', async () => {
  await onCanvas(320, 180, [], async (first, pixels, canvas) => {
    for (let n = 0; n < 30; n++) await onCanvas(320, 180, [], async scene => { scene.resize(20000); scene.frame(STILL); });
    await T.wait(100);
    T.eq(canvas.getContext('webgl2').isContextLost(), false, 'the first one lives');
    first.resize(Infinity);
    first.frame(STILL);
    const { W, H, at } = pixels();
    T.eq(at(W / 2, H - 1)[3], 255, 'and still draws');
  });
});

/* ---------- The scene on the page ---------- */
const COMPUTER = { width: 1280, height: 720, scene: true }, PHONE_3D = { width: 390, height: 844, scene: true };
const hero = doc => $(doc, '.hero__view'), asked = (win, part) => win.performance.getEntriesByType('resource').filter(e => e.name.includes(part));
const middleOfBox = b => [b.left + b.width / 2, b.top + b.height / 2];
/* The page with its scene. seen(site) runs right after loading, while the first screen still stands. */
async function withScene(options = COMPUTER, early = () => {}) {
  const site = await T.openSite(options), view = hero(site.doc), links = $$(view, '.hero__screens a');
  Object.assign(site, { view, links, means: [], play: $(view, '.hero__play'), loop: i => $(links[i], 'video') });
  T.eq(view.scene || null, null, 'the first screen stands before the scene comes');
  await early(site);
  site.scene = await T.waitFor(() => view.scene, 8000, 'the scene');
  site.feed = site.scene.feed; site.scene.feed = mean => site.means.push(mean);   // how fast this PC draws is no part of these tests
  return site;
}
const press = (win, el, options = {}) => el.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...options }));
const drag = (win, el, dx, pointerType = 'touch', dy = 0) => {
  const send = (type, x, y = 400) => el.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerType, isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }));
  send('pointerdown', 600); for (const k of [0.3, 0.7, 1]) send('pointermove', 600 + dx * k, 400 + dy * k); send('pointerup', 600 + dx, 400 + dy);
};
const typed = (win, key, options = {}) => win.document.dispatchEvent(new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options }));
const unhelped = ({ doc }) => { doc.documentElement.style.overflowAnchor = 'none'; };   // Edge keeps the place by itself, Safari does not
const styled = view => $$(view, '[style]').filter(el => el.style.length).length;   // Edge leaves an empty attribute behind
const flat = link => $(link, '.card__poster').checkVisibility({ opacityProperty: true, visibilityProperty: true });

T.test('scene: text first', async () => {
  const { win, doc } = await withScene({ ...COMPUTER, unseen: true }), file = asked(win, 'js/scene.js');
  T.eq(file.length, 1, 'asked for once');
  const drawn = win.performance.getEntriesByName('first-contentful-paint')[0], loaded = win.performance.timing.loadEventEnd - win.performance.timeOrigin;
  T.assert(file[0].startTime >= Math.min(drawn ? drawn.startTime : Infinity, loaded + 950), 'after the first text, or a second after loading: ' + file[0].startTime + ', text at ' + (drawn && drawn.startTime));
  T.assert(asked(win, 'js/scene.js')[0].name.includes('?v='), 'with the version mark of the page');
  for (const [why, options, change] of [['How I Work', { page: 'how-i-work.html' }], ['Effects off', { motion: 'off' }], ['a low window', { height: 530 }], ['switched off in the address', { scene: false }],
    ['no WebGL 2', { motion: 'off' }, site => { site.win.WebGL2RenderingContext = undefined; theSwitch(site.doc).click(); }]]) {
    const site = await T.openSite({ ...COMPUTER, ...options });
    if (change) change(site);
    await T.wait(1300);
    T.eq([asked(site.win, 'js/scene.js').length, site.doc.documentElement.classList.contains('has-scene')], [0, false], why);
    localStorage.removeItem('lv-effects');
  }
});
T.test('scene: the pictures of the rows wait for the first screen', async () => {
  const rows = doc => $$(doc, '.row.is-near').length;
  const { win, doc, loop } = await withScene(COMPUTER, site => T.eq(rows(site.doc), 0, 'none at first'));
  await T.waitFor(() => !loop(REEL).paused && loop(REEL).readyState > 1, 5000, 'the film in the middle plays'); T.eq(rows(doc), 0, 'before any of them is asked for');
  await T.scrollToY(win, 500); await T.waitFor(() => rows(doc) === 1, 1000, 'with the first scroll the first row comes');
  // A scene that is never ready: here the pictures of its screens are never unpacked.
  const site = await T.openSite(COMPUTER), t0 = performance.now(); site.win.HTMLImageElement.prototype.decode = () => new Promise(() => {});
  await T.wait(3300 - (performance.now() - t0)); T.eq([rows(site.doc), hero(site.doc).scene || null], [0, null], '3.3 s after loading they still wait');
  await T.waitFor(() => rows(site.doc) === 1, 1500, 'but not for ever');
});
T.test('scene: takes over without a jump', async () => {
  const all = '.hero__name, .hero__text p, .hero__foot .btn, .hero__facts';
  for (const [width, height] of [[1366, 650], [1920, 950], [390, 844], [360, 616], [960, 950]]) {
    const at = width + 'x' + height + ' ', tall = width / height <= 1.25; let before, text, after, textAfter;
    const { win, scene, links } = await withScene({ width, height, scene: true }, site => {
      const boxes = () => site.links.map(box), texts = () => $$(site.view, all).map(box);
      before = boxes(); text = texts();
      new site.win.MutationObserver((_, me) => { if (!site.doc.documentElement.classList.contains('has-scene')) return; me.disconnect(); after = boxes(); textAfter = texts(); }).observe(site.doc.documentElement, { attributes: true });
    });
    before.forEach((b, i) => ['left', 'right', 'top', 'bottom'].forEach(k => T.near(after[i][k], b[k], tall ? 4 : width * 0.015, at + 'screen ' + i + ' ' + k)));
    text.forEach((b, i) => { T.near(textAfter[i].left, b.left, 1, at + 'text ' + i + ' left'); T.near(textAfter[i].top, b.top, height === 616 && i > 2 ? 10 : 1, at + 'text ' + i + ' top'); });
    T.eq(win.scrollX, 0, at + 'nothing beside the window');
    if (!tall) continue;
    // On a busy computer the scene moves on by 50 ms a frame at most, so frames count too, not only the clock.
    const n = scene.frames; await T.wait(1250); await T.waitFor(() => scene.frames - n >= 40, 9000, at + '40 frames');
    const ring = links.map(box); scene.settle();
    links.map(box).forEach((b, i) => { if (b.right > 0 && b.left < width) T.near(ring[i].left, b.left, 12, at + 'screen ' + i + ' stands in the ring after 1.2 s'); });
    T.assert(Math.max(...ring.map((b, i) => Math.abs(b.left - before[i].left))) > 60, at + 'and that is another place');
  }
});
T.test('scene: the links stay links', async () => {
  const { win, doc, frame, view, scene, links } = await withScene(), canvas = $(view, 'canvas.hero__canvas');
  T.eq([canvas.getAttribute('aria-hidden'), canvas.tabIndex, $$(view, 'canvas.hero__canvas').length], ['true', -1, 1], 'the canvas is for the eyes only');
  T.eq([links.map(flat), links.map(a => a.tabIndex)], [Array(6).fill(false), Array(6).fill(0)], 'flat pictures gone, links in the tab order');
  T.eq($$(view, '.hero__land, .hero__screens .mirror').some(el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true })), false, 'so are the still landscape and its reflections');
  for (const [outer, h] of [[1280, 720], [1024, 768], [390, 844]]) {
    frame.style.width = outer + 'px'; frame.style.height = h + 'px'; await T.frames(win, 3); scene.settle(); const w = doc.documentElement.clientWidth;   // without the scroll bar
    scene.boxes().forEach((b, i) => { const l = box(links[i]); T.assert(b.width > 20, 'it has a size'); [[l.left, b.x], [l.top, b.y], [l.width, b.width], [l.height, b.height]].forEach(([got, want], k) => T.near(got, want, 2, w + 'x' + h + ', link ' + i + ' ' + 'left top width height'.split(' ')[k])); });
    T.near(box(links[REEL]).left + box(links[REEL]).width / 2, w / 2 - (w / h > 1.25 ? 0.03805 * h : 0), 4, w + 'x' + h + ': the showreel stands in the middle');
    T.eq([Math.round(box(canvas).width), Math.round(box(canvas).height)], [w, h], 'the canvas fills the window');
    for (const i of [1, REEL, 3]) { const [x, y] = middleOfBox(box(links[i])); if (x > 0 && x < w) T.eq(doc.elementFromPoint(x, y).closest('a'), links[i], w + 'x' + h + ': the mouse finds link ' + i); }
  }
});
T.test('scene: all six fit', async () => {
  const { win, doc, frame, view, scene, links, play } = await withScene(), canvas = $(view, '.hero__canvas'), copy = document.createElement('canvas'), x = copy.getContext('2d', { willReadFrequently: true });
  const words = el => { const r = doc.createRange(); r.selectNodeContents(el); return el.matches('.btn') ? box(el) : r.getBoundingClientRect(); };
  const apart = (a, b) => Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.bottom, b.top - a.bottom));
  for (const { size, w, h, tall } of windows()) {
    frame.style.width = w + 'px'; frame.style.height = h + 'px'; await T.frames(win, 3);
    const texts = $$(view, '.hero__text p, .hero__foot .btn, .hero__facts li').map(el => [el.textContent, words(el)]);
    T.assert(texts.every(([, b]) => b.left >= 0 && b.right <= w && b.bottom <= h), size + ': every text inside the window');
    for (let i = 0; i < 6; i++) {
      scene.turn(i); scene.settle(); const at = size + ' front ' + i + ': ', boxes = links.map(box), row = [-2, -1, 0, 1, 2, 3].map(k => boxes[(i + k + 6) % 6]);
      if (i === 0 || i === REEL) {   // the mountains in front of the name
        copy.width = w; copy.height = h; x.drawImage(canvas, 0, 0, w, h); let n = 0, covered = 0;
        for (const span of $$(view, '.hero__name span')) { const b = words(span), d = x.getImageData(Math.round(b.left), Math.round(b.top + b.height * 0.12), Math.round(b.width), Math.round(b.height * 0.72)).data; for (let p = 3; p < d.length; p += 4) { n++; if (d[p] > 100) covered++; } }
        T.assert(n > 1000 && covered / n <= 0.02, at + 'name covered ' + (100 * covered / n).toFixed(1) + ' %');
      }
      row.slice(1).forEach((b, k) => { if (row[k].right > 0 && b.left < w) T.assert(b.left - row[k].right >= 4, at + 'gap ' + k + ' is ' + (b.left - row[k].right).toFixed(1)); });
      if (!tall) T.assert(row[0].left >= 4 && row[5].right <= w - 4, at + 'inside the window');
      for (const [text, b] of texts) boxes.forEach((s, k) => T.assert(apart(s, b) >= 6, at + 'screen ' + k + ' is ' + apart(s, b).toFixed(1) + 'px from "' + text + '"'));
      const p = box(play); T.assert(p.top - boxes[i].bottom >= 4 && p.top - boxes[i].bottom <= 18, at + 'the play button ' + (p.top - boxes[i].bottom).toFixed(1) + 'px under its screen');
      T.assert($$(view, '.hero__foot .btn').every(b => box(b).top - p.bottom >= 8), at + 'and above the buttons'); T.assert(boxes.every(s => apart(s, p) > 0), at + 'and clear of all screens');
    }
  }
});
T.test('scene: a click turns and opens', async () => {
  const { win, doc, scene, links } = await withScene();
  const t0 = performance.now(); press(win, links[4]); T.eq([scene.front, isOpen(doc)], [4, false], 'it turns first');
  await T.wait(150); press(win, links[3]); T.eq(scene.front, 4, 'the second click of a double-click changes nothing');
  await T.waitFor(() => isOpen(doc), 1500, 'then it opens'); const took = performance.now() - t0; T.assert(took >= 440 && took <= 720, 'after 520 ms: ' + took.toFixed(0));
  T.eq([lbv(doc).getAttribute('src'), lbv(doc).muted], ['assets/video/zunari.mp4', false], 'its film, with sound');
  $(doc, '.lightbox__close').click(); await T.waitFor(() => $(doc, '#lightbox').hidden, 1500, 'closed'); T.eq(doc.activeElement, links[4], 'the focus is back');
  press(win, links[4]); T.eq(isOpen(doc), true, 'the middle one opens at once');
  $(doc, '.lightbox__close').click(); await T.waitFor(() => $(doc, '#lightbox').hidden, 1500, 'closed again');
  let left = null; win.addEventListener('click', e => { left = !e.defaultPrevented; e.preventDefault(); }, { once: true });
  press(win, links[1], { ctrlKey: true }); await T.wait(600); T.eq([left, scene.front, isOpen(doc)], [true, 4, false], 'Ctrl-click is the browser\'s');
});
T.test('scene: a tap with an unsteady finger counts', async () => {   // up to 15px the browser calls it a tap
  const { win, doc, view, scene, links, play } = await withScene(PHONE_3D), buttons = $$(view, '.hero__foot .btn'), went = [];
  win.addEventListener('click', e => { went.push(!e.defaultPrevented); if (buttons.includes(e.target)) e.preventDefault(); });
  const closed = async () => { $(doc, '.lightbox__close').click(); await T.waitFor(() => $(doc, '#lightbox').hidden, 1500, 'closed'); };
  for (const el of buttons) for (const dx of [9, 15]) { drag(win, el, dx); press(win, el); }
  T.eq(went, [true, true, true, true], 'View work and Contact lead on');
  drag(win, play, 14); press(win, play); T.eq(isOpen(doc), true, 'the play button opens'); await closed();
  drag(win, links[REEL], 14); press(win, links[REEL]); T.eq(isOpen(doc), true, 'the screen in the middle too'); await closed();
  went.length = 0; drag(win, buttons[0], 30, 'mouse'); press(win, buttons[0]); T.eq(went, [true], 'a mouse that slides on the button');
  went.length = 0; drag(win, buttons[0], -60, 'mouse'); press(win, buttons[0]); T.eq([scene.front, went], [REEL + 1, []], 'whoever turns the group clicks nothing');
});
T.test('scene: two fingers belong to the browser', async () => {
  const { win, view, scene } = await withScene(PHONE_3D), send = (type, id, x, target = view) => target.dispatchEvent(new win.PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId: id, isPrimary: id === 1, button: 0, buttons: 1, clientX: x, clientY: 400 }));
  for (const [where, target] of [['on the first screen', view], ['beside it', win.document.body]]) {
    send('pointerdown', 1, 100); send('pointerdown', 2, 300, target); send('pointermove', 2, 360, target); send('pointermove', 1, 20); T.eq(scene.front, REEL, 'the second finger ' + where + ': no swipe'); send('pointercancel', 1, 20); send('pointercancel', 2, 360, target);
  }
  send('pointerdown', 1, 300); send('pointermove', 1, 200); T.eq(scene.front, REEL + 1, 'one finger swipes again');
});
T.test('scene: swipe, drag and arrow keys', async () => {
  const { win, doc, view, scene, links } = await withScene();
  drag(win, links[REEL], -60); T.eq(scene.front, 3, 'swiped to the left: the next one');
  drag(win, view, 60, 'mouse'); T.eq(scene.front, 2, 'dragged to the right: the one before');
  drag(win, view, -60, 'touch', 90); T.eq(scene.front, 2, 'a finger that scrolls turns nothing'); const hand = win.getComputedStyle(view); T.eq([hand.touchAction, hand.userSelect], ['pan-y pinch-zoom', 'none'], 'sideways belongs to the scene, two fingers enlarge, and no text gets marked');
  drag(win, links[1], 25); press(win, links[1]); await T.wait(600); T.eq([scene.front, isOpen(doc)], [2, false], 'a small drag is neither a swipe nor a click');
  for (const want of [1, 0, 5]) { typed(win, 'ArrowLeft'); T.eq(scene.front, want, 'arrow left'); }
  for (const want of [0, 1, 2]) { typed(win, 'ArrowRight'); T.eq(scene.front, want, 'arrow right'); }
  for (const held of ['ctrlKey', 'altKey', 'metaKey', 'shiftKey']) T.eq([typed(win, 'ArrowLeft', { [held]: true }), scene.front], [true, 2], held + ' belongs to the browser');
  links[2].focus(); typed(win, 'ArrowRight'); T.eq(doc.activeElement, links[3], 'the focus goes along'); typed(win, 'ArrowLeft'); doc.activeElement.blur();
  drag(win, links[4], 4); press(win, links[4]); T.eq(scene.front, 4, 'a trembling finger still clicks'); await T.waitFor(() => isOpen(doc), 1500, 'and opens');
  typed(win, 'ArrowRight'); await T.wait(50); T.eq(scene.front, 4, 'not behind the player');
  $(doc, '.lightbox__close').click(); await T.waitFor(() => $(doc, '#lightbox').hidden, 1500, 'closed');
  await T.scrollToY(win, 720 * 1.3); typed(win, 'ArrowRight'); T.eq(scene.front, 4, 'nor out of view');
});
T.test('scene: keyboard', async () => {
  const { win, doc, scene, links } = await withScene();
  doc.body.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true })); links[1].focus(); T.eq(scene.front, REEL, 'the focus of a mouse click does not turn it');
  typed(win, 'Tab'); links[4].focus(); T.eq([scene.front, isOpen(doc)], [4, false], 'the focus of the Tab key does');
  const ring = win.getComputedStyle(links[4]); T.assert(ring.outlineStyle !== 'none' && parseFloat(ring.outlineWidth) >= 2, 'and rings it: ' + ring.outline);
  press(win, links[4], { detail: 0 }); T.eq([isOpen(doc), lbv(doc).getAttribute('src')], [true, 'assets/video/zunari.mp4'], 'Enter opens at once');
  $(doc, '.lightbox__close').click(); await T.waitFor(() => $(doc, '#lightbox').hidden, 1500, 'closed');
  doc.body.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true })); links[1].focus(); press(win, links[1], { detail: 0 }); T.eq([scene.front, isOpen(doc)], [4, true], 'also on one that stands at the side'); $(doc, '.lightbox__close').click(); await T.waitFor(() => $(doc, '#lightbox').hidden, 1500, 'closed');
  doc.activeElement.blur(); await T.scrollToY(win, 720 * 0.9); typed(win, 'Tab'); links[3].focus(); await T.waitFor(() => win.scrollY < 8, 1500, 'coming back with the keyboard brings the first screen back');
});
T.test('scene: the button', async () => {
  const { win, doc, scene, play } = await withScene();
  T.eq(play.textContent, 'Play Showreel'); typed(win, 'ArrowRight'); T.eq(play.textContent, 'Play WashWeb', 'after one turn');
  play.click(); T.eq([isOpen(doc), lbv(doc).getAttribute('src'), scene.front], [true, 'assets/video/washweb.mp4', 3], 'opens the one in the middle');
  $(doc, '.lightbox__close').click(); await T.waitFor(() => $(doc, '#lightbox').hidden, 1500, 'closed'); T.eq(doc.activeElement, play, 'the focus is back');
  theSwitch(doc).click(); T.eq(play.textContent, 'Play Showreel', 'standing still, the showreel is in the middle again'); localStorage.removeItem('lv-effects');
});
T.test('scene: never turns by itself', async () => {
  const { win, scene } = await withScene(); await T.wait(6000); T.eq(scene.front, REEL);
});
T.test('scene: one video', async () => {
  const { win, doc, scene, links, loop } = await withScene(), names = () => playing(doc).map(v => v.getAttribute('src'));
  await T.waitFor(() => names().length, 4000, 'the middle one plays'); T.eq([names(), loop(REEL).muted], [['assets/video/loops/showreel.mp4'], true]);
  scene.turn(4); const t0 = performance.now(); await T.wait(330); if (performance.now() - t0 < 560) T.eq(loop(4).paused, true, 'not while the ring still turns'); await T.waitFor(() => names()[0] === 'assets/video/loops/zunari.mp4', 3000, 'after a turn the new one'); T.eq(names().length, 1, 'and only that'); await T.waitFor(() => loop(4).currentTime > 0.3, 4000, 'it moves');
  const c = cardsOf($(doc, '.row'))[1], film1 = film(c); point(win, media(c), 'pointerenter');
  await T.waitFor(() => !film1.paused, 3000, 'a card under the mouse takes over'); T.eq(names().length, 1, 'alone');
  const stopped = loop(4).currentTime; scene.turn(5); await T.wait(900); T.eq([film1.paused, names().length], [false, 1], 'it keeps its turn when the first screen turns'); scene.turn(4); await T.wait(700); T.eq([stopped > 0, loop(4).currentTime], [true, stopped], 'the loop waits where it was');
  point(win, media(c), 'pointerleave'); T.eq(film1.paused, true); await T.waitFor(() => !loop(4).paused, 3000, 'then the first screen goes on'); T.eq(names().length, 1);
});
T.test('scene: the picture stays until the loop has a frame', async () => {
  const { win, doc, scene, links, loop } = await withScene(); let errors = 0; win.addEventListener('unhandledrejection', () => errors++); win.addEventListener('error', () => errors++);
  loop(3).setAttribute('src', 'assets/video/loops/there-is-none.mp4'); loop(3).load(); scene.turn(3); await T.wait(700); scene.settle();
  T.eq([scene.boxes()[3].source, errors], ['picture', 0], 'nothing turns black'); press(win, links[3]); T.eq([isOpen(doc), lbv(doc).getAttribute('src')], [true, 'assets/video/washweb.mp4'], 'the film opens all the same');
});
T.test('scene: its film goes on after a stop by the browser', async () => {   // Back from How I Work, or from another app on a phone
  const { win, doc, links, loop } = await withScene(), reel = loop(REEL), runs = () => T.waitFor(() => !reel.paused, 1500, 'it plays'); await T.waitFor(() => !reel.paused, 4000, 'plays');
  reel.pause(); win.dispatchEvent(new win.PageTransitionEvent('pageshow', { persisted: true })); await runs();
  reel.pause(); Object.defineProperty(doc, 'hidden', { value: true, configurable: true }); doc.dispatchEvent(new win.Event('visibilitychange')); await T.wait(200); T.eq(reel.paused, true, 'not when the page goes out of sight'); delete doc.hidden;
  doc.dispatchEvent(new win.Event('visibilitychange')); await runs();
  press(win, links[REEL]); win.dispatchEvent(new win.PageTransitionEvent('pageshow', { persisted: true })); doc.dispatchEvent(new win.Event('visibilitychange')); await T.wait(200); T.eq([isOpen(doc), reel.paused], [true, true], 'but not behind the player');
});
T.test('scene: the player freezes it', async () => {
  const { win, doc, scene, links, loop, means } = await withScene(); await T.waitFor(() => !loop(REEL).paused && means.length, 6000, 'plays'); press(win, links[REEL]); await T.frames(win, 2);
  const still = scene.frames, n = means.length; await T.wait(2500); T.eq([scene.frames - still, loop(REEL).paused], [0, true], 'nothing moves behind it');
  $(doc, '.lightbox__close').click(); await T.waitFor(() => scene.frames > still + 5 && !loop(REEL).paused, 2500, 'afterwards it goes on');
  await T.waitFor(() => means.length > n, 6000, '50 frames later'); T.assert(means[n] < means[n - 1] + 30, 'the pause does not count as a slow frame: ' + means.map(m => m.toFixed(1)));
});
T.test('scene: out of view', async () => {
  const { win, doc, scene, loop } = await withScene(); await T.waitFor(() => !loop(REEL).paused, 4000, 'plays');
  await T.scrollToY(win, docY(win, $(doc, '#about'))); await T.waitFor(() => loop(REEL).paused, 1000, 'the loop rests'); await T.frames(win, 3);
  const still = scene.frames; await T.wait(400); T.eq(scene.frames, still, 'nothing is drawn');
  await T.scrollToY(win, 0); await T.waitFor(() => scene.frames > still + 5 && !loop(REEL).paused, 2000, 'back again: it goes on');
});
T.test('scene: the flight', async () => {
  const { win, doc, view, scene } = await withScene(), H = 720, parts = ['.hero__text', '.hero__foot', '.hero__play'].map(s => $(view, s)), b = box($(view, '.btn')), first = scene.boxes()[REEL].width;
  T.eq(parts.map(el => op(win, el)), ['1', '1', '1'], 'at the top everything is there');
  await T.scrollToY(win, H * 0.5); await T.frames(win, 2); T.near(box(view).top, 0, 1, 'the first screen stands still');
  T.eq(parts.map(el => op(win, el)), ['0', '0', '0'], 'the text is gone'); T.eq(!!doc.elementFromPoint(b.left + 5, b.top + 5).closest('.btn'), false, 'and cannot be clicked'); T.eq(['.btn', '.hero__play'].map(q => win.getComputedStyle($(view, q)).pointerEvents), ['none', 'none'], 'at no window size');
  await T.waitFor(() => scene.boxes()[REEL].width > first * 1.3, 2000, 'the camera flies up to the screens');
  await T.scrollToY(win, H); await T.waitFor(() => scene.boxes()[REEL].width === 0, 2000, 'and past them');
  await T.scrollToY(win, H * 1.1); T.near(box($(doc, '.hero')).bottom, H, 3, 'after 1.1 windows the first screen begins to leave'); T.assert(box($(doc, '#work')).top <= H + 100, 'and the work comes');
  const fade = win.getComputedStyle($(doc, '.hero'), '::after'), ink = win.getComputedStyle(doc.body).backgroundColor;
  T.assert(fade.content !== 'none' && fade.backgroundImage.endsWith(ink + ')') && parseFloat(fade.height) >= H * 0.2, 'the land ends softly in the colour of the page: ' + fade.backgroundImage + ' ' + fade.height);
  T.eq([fade.position, fade.bottom, fade.pointerEvents, +fade.zIndex > +win.getComputedStyle($(view, 'canvas')).zIndex], ['absolute', '0px', 'none', true], 'over the canvas, at its foot');
  T.near(parseFloat(fade.top) + parseFloat(fade.height), box($(doc, '.hero')).height, 1, 'it hangs from the first screen, not from the page');
  await T.scrollToY(win, 0); await T.frames(win, 2); T.eq(parts.map(el => op(win, el)), ['1', '1', '1'], 'and back');
});
T.test('scene: a hitch on the way is not the end of it', async () => {   // a busy computer stops for a moment in the middle of a glide
  const { win, doc } = await T.openSite(COMPUTER), root = doc.documentElement, end = performance.now() + 5000; let y = 1500, n = 0, cut = null, rolling = true;
  (function roll() {
    if (root.classList.contains('has-scene') && cut === null) cut = n;
    win.scrollTo({ top: y += 2, behavior: 'instant' });
    if (++n % 5 === 0) { const t = performance.now(); while (performance.now() - t < 250); }
    if (performance.now() < end) win.requestAnimationFrame(roll); else rolling = false;
  })();
  await T.waitFor(() => !rolling, 9000, 'on the way'); T.eq(cut, null, 'the scene does not come in between'); await T.waitFor(() => hero(doc).scene, 4000, 'afterwards it comes');
});
T.test('scene: whoever is further down stays there', async () => {
  // A busy computer pauses in the middle of the glide. So this waits until Contact is in its place, and looks again later.
  const top = doc => box($(doc, '#contact')).top, lands = async ({ win, doc }, want) => { const t0 = performance.now(); while (Math.abs(top(doc) - want) > 2 && performance.now() - t0 < 8000) await T.wait(50); await T.wait(700); return top(doc); };
  const plain = await T.openSite({ ...COMPUTER, scene: false, hash: '#contact' }), want = parseFloat(plain.win.getComputedStyle(plain.doc.documentElement).scrollPaddingTop) || 0;
  T.assert(want > 40, 'room for the menu: ' + want); T.near(await lands(plain, want), want, 2, 'Contact stands under the menu');
  for (let round = 1; round <= 3; round++) {   // the scene comes while the page still glides there
    const site = await withScene({ ...COMPUTER, hash: '#contact' }, unhelped); T.near(await lands(site, want), want, 2, 'round ' + round + ': and stands there with the scene too'); T.assert(site.doc.documentElement.classList.contains('has-scene'), 'with the scene');
  }
  const { win, doc, frame } = await T.openSite(COMPUTER); await T.scrollToY(win, 300); await T.wait(2200);
  T.eq([doc.documentElement.classList.contains('has-scene'), win.scrollY], [false, 300], 'someone is on their way: it waits');
  await T.scrollToY(win, 0); await T.waitFor(() => hero(doc).scene, 1500, 'at the top it comes');
});
T.test('scene: the switch', async () => {
  const { win, doc, view, scene, links } = await withScene(COMPUTER, unhelped), root = doc.documentElement, chip = $(view, '.hero__canvas').getContext('webgl2'); let frames = 0, errors = 0;
  const ask = win.requestAnimationFrame; win.requestAnimationFrame = f => { frames++; return ask.call(win, f); }; win.addEventListener('error', () => errors++);
  await T.waitFor(() => scene.frames > 5, 2000, 'it draws');
  theSwitch(doc).click(); T.eq([view.style.length, chip.isContextLost()], [0, true], 'nothing left behind, the chip given back'); frames = 0; T.eq([root.classList.contains('has-scene'), view.scene || null, $$(view, '.hero__canvas').length, links.every(flat), styled(view)], [false, null, 0, true, 0], 'off: the still version at once');
  const n = scene.frames; await T.wait(200); T.eq([scene.frames, frames, errors], [n, 0, 0], 'nothing is drawn any more');
  await T.scrollToY(win, docY(win, $(doc, '#about')) - 40); const y = box($(doc, '#about')).top; theSwitch(doc).click(); await T.waitFor(() => view.scene, 3000, 'on: 3D again');
  await T.frames(win, 2); T.near(box($(doc, '#about')).top, y, 2, 'About stays in its place'); theSwitch(doc).click(); T.near(box($(doc, '#about')).top, y, 2, 'also when it goes');
  await T.scrollToY(win, 0); if (root.classList.contains('anim')) theSwitch(doc).click();
  for (let i = 0; i < 10; i++) { theSwitch(doc).click(); if (i % 3) await T.wait(20 * i); else await T.waitFor(() => view.scene, 3000, 'on again, round ' + i); theSwitch(doc).click(); T.eq(view.scene || null, null, 'off, round ' + i); }
  await T.wait(300); T.eq([view.scene || null, $$(view, '.hero__canvas').length], [null, 0], 'none comes after the last "off"');
  theSwitch(doc).click(); const last = await T.waitFor(() => view.scene, 3000, 'after 20 times'), m = last.frames;
  await T.waitFor(() => last.frames > m + 5, 2000, 'it still draws'); T.eq([$$(view, '.hero__canvas').length, $(view, '.hero__canvas').getContext('webgl2').isContextLost()], [1, false], 'on one canvas'); localStorage.removeItem('lv-effects');
});
T.test('scene: slow device', async () => {
  const { win, doc, frame, view, scene, links, feed } = await withScene(), before = scene.pixels, canvas = $(view, '.hero__canvas'), sharp = canvas.width;
  feed(16.7); T.eq(scene.pixels, before, 'fast enough: as sharp as before'); feed(25); T.assert(scene.pixels < before, 'less sharp');
  for (let i = 0; i < 12 && scene.pixels > 500000; i++) feed(40); T.eq([scene.pixels, !!view.scene], [500000, true], 'down to the floor'); T.assert(canvas.width < sharp && Math.abs(canvas.width * canvas.height - 500000) < 3000, 'the canvas too: ' + canvas.width);
  feed(40); T.eq([view.scene || null, links.every(flat), theSwitch(doc).getAttribute('aria-checked'), doc.documentElement.classList.contains('anim')], [null, true, 'true', true], 'then the still version, and the rest goes on moving');
  frame.style.height = '500px'; await T.wait(200); frame.style.height = '720px'; await T.wait(1100); T.eq(view.scene || null, null, 'it does not come back with a new window size');
});
T.test('scene: a very slow device', async () => {   // two pictures a second: seconds count, not pictures
  const { win, view, scene, links, feed } = await withScene();
  win.requestAnimationFrame = f => win.setTimeout(() => f(win.performance.now()), 500); scene.feed = feed; const t0 = performance.now(); await T.waitFor(() => !view.scene, 7000, 'the still version'); T.assert(performance.now() - t0 > 2000, 'not after the first hitch'); T.eq(links.every(flat), true, 'with its pictures');
});
T.test('scene: none without a real graphics chip', async () => {   // a browser that draws in software says so, if asked
  const wanted = [], errors = [], { win, doc } = await T.openSite(COMPUTER), own = win.HTMLCanvasElement.prototype.getContext;
  win.addEventListener('error', e => errors.push(e.message)); win.addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
  win.HTMLCanvasElement.prototype.getContext = function (type, options) { if (type !== 'webgl2') return own.call(this, type, options); wanted.push(!!(options && options.failIfMajorPerformanceCaveat)); return wanted[wanted.length - 1] ? null : own.call(this, type, options); };
  await T.waitFor(() => wanted.length, 6000, 'asked'); await T.wait(1200);
  T.eq([wanted, hero(doc).scene || null, $$(doc, '.hero__screens a').every(flat), errors], [[true], null, true, []], 'the still version, and no second try');
});
T.test('scene: a lost graphics chip', async () => {
  const { win, doc, view, scene, links } = await withScene(COMPUTER, unhelped), chip = $(view, '.hero__canvas').getContext('webgl2').getExtension('WEBGL_lose_context');
  chip.loseContext(); await T.waitFor(() => !view.scene, 2000, 'the still version'); T.eq([links.every(flat), $$(view, '.hero__canvas').length], [true, 0]); press(win, links[1]); T.eq(isOpen(doc), true, 'its links work');
  $(doc, '.lightbox__close').click(); await T.waitFor(() => $(doc, '#lightbox').hidden, 1500, 'closed'); chip.restoreContext(); const again = await T.waitFor(() => view.scene, 4000, '3D again'); T.assert(again !== scene, 'a new one');
  const n = again.frames; await T.waitFor(() => again.frames > n + 3, 1500, 'that draws');
  const about = $(doc, '#about'), other = $(view, '.hero__canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); await T.scrollToY(win, docY(win, about) - 40); const y = box(about).top;
  other.loseContext(); await T.waitFor(() => !view.scene, 2000, 'lost again, further down'); T.near(box(about).top, y, 2, 'what is being read stays in its place'); other.restoreContext(); await T.waitFor(() => view.scene, 4000, 'and back'); T.near(box(about).top, y, 2, 'also then');
});
T.test('scene: data saver', async () => {
  const { win, doc, view, loop } = await T.openSite({ ...COMPUTER, motion: 'off' }).then(s => ({ ...s, view: hero(s.doc), loop: i => $$(s.doc, '.hero__screens video')[i] }));
  Object.defineProperty(win.navigator, 'connection', { value: { saveData: true }, configurable: true }); theSwitch(doc).click(); const scene = await T.waitFor(() => view.scene, 8000, 'the scene'), n = scene.frames;
  await T.wait(600); await T.waitFor(() => scene.frames > n + 5, 5000, 'the scene moves'); T.eq([0, 1, 2, 3, 4, 5].map(i => loop(i).readyState + loop(i).paused), Array(6).fill(1), 'no loop is loaded'); T.eq(scene.boxes()[REEL].source, 'picture'); localStorage.removeItem('lv-effects');
});
T.test('scene: turned phone', async () => {
  const { win, doc, frame, view, links } = await withScene(PHONE_3D), turn = (w, h) => { frame.style.width = w + 'px'; frame.style.height = h + 'px'; };
  turn(844, 390); await T.waitFor(() => !view.scene, 1500, 'the low window stands still'); T.eq(links.every(flat), true, 'with its pictures');
  turn(390, 844); await T.waitFor(() => view.scene, 4000, 'upright again: 3D'); const c = $(view, '.hero__canvas'); const w = doc.documentElement.clientWidth; T.eq([c.clientWidth, c.clientHeight], [w, 844], 'in the right size'); T.near(c.width / c.height, w / 844, 0.01, 'not stretched');
});
T.test('scene: a phone turned to watch the showreel', async () => {
  const { win, doc, frame, view, play } = await withScene(PHONE_3D), turn = async (w, h) => { frame.style.width = w + 'px'; frame.style.height = h + 'px'; await T.frames(win, 3); };
  press(win, play); T.eq(isOpen(doc), true); await turn(844, 390); $(doc, '.lightbox__close').click(); await T.waitFor(() => $(doc, '#lightbox').hidden, 1500, 'closed'); T.eq([doc.activeElement, win.scrollY], [play, 0], 'the focus is back, and the page has not moved');
  await turn(390, 844); await T.waitFor(() => view.scene, 4000, 'upright again: 3D'); T.eq(win.scrollY, 0, 'still at the top');
});
T.test('scene: answers the mouse', async () => {
  const { win, view, scene, links } = await withScene(), name = $(view, '.hero__name'), move = (x, y, pointerType) => view.dispatchEvent(new win.PointerEvent('pointermove', { bubbles: true, pointerType, clientX: x, clientY: y }));
  const shift = () => new win.DOMMatrix(win.getComputedStyle(name).transform).m41;
  move(1270, 360, 'touch'); await T.wait(700); T.assert(shift() > -6, 'not a finger: ' + shift()); move(1270, 360, 'mouse'); await T.waitFor(() => shift() < -12, 2500, 'the name moves against it: ' + shift());
  scene.settle(); const rest = scene.boxes()[4].width; links[4].dispatchEvent(new win.PointerEvent('pointerenter', { pointerType: 'mouse' })); scene.settle(); T.assert(scene.boxes()[4].width > rest * 1.03, 'the screen under it comes forward');
  links[4].dispatchEvent(new win.PointerEvent('pointerleave', { pointerType: 'mouse' })); scene.settle(); T.near(scene.boxes()[4].width, rest, 1, 'and goes back');
});
T.test('scene: the chip works in the background', async () => {
  // A program asked for before it is ready holds up the whole page, 0.3 to 0.6 s on the development PC.
  const READY = 0x91B1, asked = new Map(), wrong = []; let frames = 0, meanwhile = -1, clock = 0;
  const { doc, win } = await withScene(COMPUTER, site => {
    const gl = site.win.WebGL2RenderingContext.prototype, real = gl.getProgramParameter;
    gl.getProgramParameter = function (p, what) { const got = real.call(this, p, what); if (what === READY) { asked.set(p, got); if (meanwhile < 0) meanwhile = frames; } else if (!asked.get(p)) wrong.push(what); return got; };
    // A clock on which every look takes a millisecond: the land is worked off in many short pieces, however fast the PC is.
    const ask = site.win.requestAnimationFrame; site.win.requestAnimationFrame = f => { frames++; return ask.call(site.win, f); }; site.win.performance.now = () => clock++;
  });
  T.assert(meanwhile >= 20, 'the land grows in between frames: ' + meanwhile);
  if (!document.createElement('canvas').getContext('webgl2').getExtension('KHR_parallel_shader_compile')) return;
  T.eq([asked.size, wrong.length], [5, 0], 'five programs, none asked for its state before it was ready');
});
T.test('scene: measures again when the font arrives', async () => {
  let arrive; const { win, view } = await withScene(PHONE_3D, site => Object.defineProperty(site.doc.fonts, 'ready', { value: new site.win.Promise(done => { arrive = done; }) }));
  const feet = () => parseFloat(view.style.getPropertyValue('--feet')), before = feet(); $(view, '.hero__text').style.paddingTop = '40px'; await T.frames(win, 3); T.eq(feet(), before, 'not before');
  arrive(); await T.frames(win, 3); T.near(feet(), before + 40, 1, 'the text ends lower, so the screens stand lower');
});
T.test('scene: waits until the page has loaded', async () => {
  let doc = null, frame, opening;
  for (let round = 0; round < 10 && !doc; round++) {   // catches the page while it is still being read
    opening = T.openSite(COMPUTER); frame = [...document.querySelectorAll('iframe')].pop();
    await new Promise(done => { const look = setInterval(() => {
      const d = frame.contentDocument; if (!d || d.URL === 'about:blank' || !d.body) return;
      if (d.readyState !== 'complete') doc = d; clearInterval(look); done();
    }, 1); });
  }
  T.assert(doc, 'caught in time');
  const late = doc.body.appendChild(doc.createElement('iframe')); late.contentDocument.open();   // never finished: the page goes on loading
  await T.wait(1500); T.eq([doc.readyState, !!hero(doc), asked(frame.contentWindow, 'js/scene.js').length], ['interactive', true, 0], 'not yet');
  late.contentDocument.close(); await T.waitFor(() => hero(doc).scene, 5000, 'then it comes'); await opening;
});
T.test('scene: on paper the still version', async () => {
  const { win, doc, view, links } = await withScene();
  win.dispatchEvent(new win.Event('beforeprint')); T.eq([view.scene || null, links.every(flat), styled(view)], [null, true, 0], 'for the printer');
  win.dispatchEvent(new win.Event('afterprint')); await T.waitFor(() => view.scene, 3000, 'then 3D again');
});
