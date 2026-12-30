/* Browser tests of the 3D first screen (js/scene.js); loaded by run.html after tests.js. */
const ROOM = {   // window: [the text ends, the buttons begin] in px, measured on the page
  '360x616': [245, 497], '390x664': [256, 543], '390x844': [279, 705], '768x1024': [415, 899],
  '683x650': [189, 553], '960x950': [248, 827],
  '1024x650': [217, 551], '1024x768': [232, 651], '1280x600': [229, 503], '1366x650': [245, 551], '1366x768': [264, 651],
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
  T.eq([[16.7, 1300000], [21, 1300000], [25, 1300000], [40, 1300000], [25, 600000], [25, 500000], [33, 500000], [40, 500000]].map(a => pace(...a)),
    [1300000, 1300000, 936000, 936000, 500000, 500000, 500000, 0]);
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
