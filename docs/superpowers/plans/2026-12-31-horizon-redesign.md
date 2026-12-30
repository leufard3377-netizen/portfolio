# Horizon Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give both pages of Ford's portfolio the night look of his showreel, with a 3D first screen, curved rows of videos that play silently, and new card pictures.

**Architecture:** The pages are complete as plain HTML and CSS first: six linked pictures standing in a still picture of the scene, flat rows, everything readable without JavaScript. `js/main.js` adds the Effects switch, the 3D rows (CSS) and the player. `js/scene.js`, an own small WebGL 2 engine, is fetched after the text is on screen and lifts the same six links into 3D, starting from the places where they already stand. The still pictures of the landscape are taken from that same engine.

**Tech Stack:** HTML5, CSS, vanilla JS (one classic script, one ES module), WebGL 2, Python 3.12, ffmpeg 9.1, Microsoft Edge headless. Making the portrait and the font also needs OpenCV and fontTools (both installed).

**Spec:** `docs/superpowers/specs/2026-12-31-horizon-redesign-design.md`

**Execution:** starts after Ford's yes to this plan. Native in one session is recommended (superpowers:executing-plans): Tasks 3 to 7 all work on the same two files, `css/style.css` and `js/main.js`.

## Global Constraints

- Plain HTML, CSS and JavaScript, no build step, no libraries, relative paths. No request to another server.
- The page's own animations change only `transform` and `opacity`, easing `cubic-bezier(0.2, 0.7, 0.2, 1)`, durations from the `--dur-*` tokens, all behind `.anim`. The 3D scene is drawn by the graphics chip.
- WCAG AA contrast, visible keyboard focus, touch targets of at least 44 px.
- Never more than one video playing. Sound only in the player.
- All texts word for word from section 6 of the spec, card texts as they are today. Straight quotes, no dashes as punctuation in new text.
- Files in `raw/` are never changed and never committed (new sources may be added there). No file over 50 MB.
- No confidential project or client is named in pages, code, tests, documents or commits. The private scan runs on every changed file before each commit.
- No paid generation. No push. Card pictures and repaired videos go into the site only after Ford has approved each one.
- Commits: local, on the branch `horizon`, by path, only if Ford agrees to that with this plan. Messages end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Without his yes, each task ends with copies of its files under `.superpowers/sdd/2026-12-31-horizon/task-N/`.
- A guard that comes up while implementing gets its own failing test first. Each task ends with three lines in the ledger: "guards mutated: N of N", "new tests seen failing: N of N", "files changed during the test run: none".
- Window sizes of the tests. The low ones are real: a browser takes 100 to 180 px off the screen's height.
  - WIDE: 1024x650, 1024x768, 1280x600, 1366x650, 1366x768, 1440x900, 1536x730, 1920x950, 1920x1080, 2560x1080
  - TALL: 360x616, 390x664, 390x844, 768x1024, and a window on half of the screen: 683x650, 960x950
  - "Tall" always means the media query `(max-aspect-ratio: 5/4)`, in CSS and in JavaScript.

## Trial results (2026-12-31, on the real files and this PC)

| Value | Result |
|---|---|
| Tests of today's site | 87 Python in 38 s; 74 browser in 89 s, in 93 s on the graphics chip. All pass at `17629d5` |
| 14 card pictures as WebP, quality 82, effort 6 | 480x853: 0.68 MB in all, largest 85 KB. 720x1280: 1.19 MB, largest 153 KB. Grey difference to the source at most 2.2, to any other card at least 46.7 |
| Loops of 9 s, 432x768, CRF 26, `maxrate` and `bufsize` 600k | 0.27 to 0.71 MB. Without the hard cap two of five were over the 0.8 MB limit (0.99 and 1.10 MB) |
| Showreel loop 25 s, 960x540, CRF 24, cap 900k | 1.93 MB, no visible loss beside the original |
| Loop against its original, 2 s after its start | grey difference 0.8 to 3.1; against a moment 1.5 s later 26.4 to 87.0 |
| Portrait with transparency, WebP quality 90 | 24 KB, grey difference to the photo 1.2. Softened skin would give 3.4, 4 % more light 3.6 |
| Font cut to Latin, weights 400 to 700, widths 100 to 150 | 76,432 bytes as WOFF. The licence reserves no font name, so the cut font may keep its name. It has every character of both pages except ▶ and → |
| Stand-in font Segoe UI, `size-adjust` | text 96.2 %, semibold 98.0 %, titles (width 135) 126.3 %, headings (width 150) 135.6 %. Menu and first screen do not move when the real font arrives. Further down, 55 of 66 window widths from 360 to 1920 px stay identical, at the other 11 the About text gets one line more or less. Text widths in px or em, never in `ch` (that unit depends on the font) |
| First screen in 3D: `stage` and `places` (Task 2), all WIDE and TALL sizes, each of the six videos in the middle | neighbours at least 8 px apart, every screen at least 12 px from every text, "Play ..." at least 12 px above the buttons and 3 px from the screens beside it. The mock-up's engine draws the calculated corners within 0.4 px sideways |
| First screen without 3D, placed by CSS (Task 4) | WIDE: each corner within 0.64 % of the window's width of the 3D scene. WIDE and TALL: all six inside the window, at least 12 px from every text, none narrower than 44 px, "Play Showreel" at least 20 px above the buttons |
| Name behind the mountains | at most 1.1 % of the letters' box covered. A still picture of 16:9 instead of 2.4:1 covers 3.1 to 3.8 % on low windows and cuts the last letter |
| Faults of the mock-up on real window sizes | 1280x600: "Play Showreel" overlaps the buttons by 4 px. 390x844: an upright video in the middle takes only 23 % of the width. See-through gap under the mountains, up to 48 rows of 900 at the sides |
| Row pictures with `loading="lazy"` alone | Edge loads rows up to 950 px below the window at once, about 0.5 MB before the first video. With the gate of Task 4: none. They still load through the failsafe and for print |
| Still pictures, WebP quality 80 | wide 2160x900 96 KB, tall 1750x1400 88 KB, landscape strips on ink 55 and 59 KB, stars 1 KB |
| Weight before the first video | six pictures 281 KB, still picture 96 KB, font 76 KB, HTML, CSS and scripts about 100 KB unpacked: about 555 KB of 700 |
| First text, cache emptied, browser settled, 4 visits | 0.21 to 0.44 s when the scene is fetched after the first drawing, 0.24 to 0.63 s when it is fetched with the page, today's live version 0.37 to 0.86 s |
| WebGL 2 in the headless test browser | present with every flag set tried; the events for a lost and a returned context both arrive. After 30 scenes that were not given back the first one is lost, after 30 given back it lives |

## Review Focus

1. A laptop window with browser bars (1366x650), a phone with its address bar (390x664), a window on half of the screen (960x950): name readable, nothing overlaps, every picture big enough to tap. Tests: Task 4, "first screen: everything fits"; Task 6, "scene: all six fit".
2. The visitor was here before, and the browser keeps the old style sheet or script for ten minutes: new page with new files, never a mix. Test: Task 3, `test_version_marks`.
3. A slow line, the loop of the middle screen takes seconds: its picture stays, nothing turns black, a click opens the film all the same. Test: Task 6, "scene: the picture stays until the loop has a frame".
4. Someone comes from How I Work straight to Contact, or has already scrolled, while the scene still loads: what they read stays in its place. Test: Task 6, "scene: whoever is further down stays there".
5. A phone is turned, or a window is dragged across 1200 px, while a card plays: right layout, at most one video, no card left turned or hidden. Test: Task 5, "rows: crossing 1200 px while a card plays".

## Files

```
tools/prepare_media.py        Task 1, 9
assets/img/thumbs/  assets/video/loops/  assets/img/portrait.webp  assets/font/     Task 1 (generated)
js/scene.js                   Task 2 (drawing), 6 (life on the page)
tools/scene.html              Task 2, new: the scene alone, for its still pictures
tools/render_assets.py        Task 2 (--scene), 8
assets/img/scene/             Task 2 (generated): wide, tall, row, contact, stars
index.html                    Task 3 (shared parts), 4 (content)
how-i-work.html               Task 3 (shared parts), 7
css/style.css                 Task 3 to 7
js/main.js                    Task 3 to 6
tools/og-card.html, assets/img/og.jpg, icons     Task 8
tests/test_*.py, tests/browser/harness.js, tests.js     every task; tests/browser/tests-scene.js new in Task 2
README.md                     Task 10
```

**State between tasks.** After 1 and 2 no page uses the new files; the old tests stay green. After 3 both pages have the new colours, font, menu, contact block and player, while the home page still shows its old hero, services and grid. After 4 the home page is complete and stands still. After 5 the rows move. After 6 the home page is done, after 7 the other one. `test_shared_parts_match_the_home_page` compares the head script, menu, contact block, footer and player of both pages, so every change to them is made in both files in the same task. Nothing is published in between.

**Carried over from earlier work.** Done here: the player announces "The failed pool clip video" (Task 3), one long comment line in `prepare_media.py` (Task 1), posters of 13 older videos that are slightly off in colour (Task 1; left alone until now because nobody saw them next to the film, but the player now shows them right before it), corrected colours of one film (Task 9), Esc in the browser's own full screen (Task 10, Ford tries it). Reversed by the spec: "a changed motion setting needs a reload", "the player has no waiting picture".

**Starting point for all looks and movements:** the approved mock-up and the still first screen (private, `review/2026-12-31/samples/`: `page.html`, `page-top.js`, `page-kit.js`, `kit.css`, `still.html`) and the tested placement (`review/2026-12-31/trial/places.mjs`). Their values hold unless this plan names another.

---

### Task 1: Card pictures, loops, portrait and font

**Files:**
- Modify: `tools/prepare_media.py`, `tests/test_media.py`
- Create (generated): `assets/img/thumbs/` (29 files), `assets/video/loops/` (6), `assets/img/portrait.webp`, `assets/font/tiktok-sans.woff`, `assets/font/OFL.txt`; 13 posters again

**Interfaces:**
- Consumes: `raw/thumbs/<slug>.png` (14 approved pictures, 720x1280) and `raw/font/TikTokSans-Variable.ttf`, copied there first; the originals in `raw/`.
- Produces: `CARDS: list[str]` in page order: `steam-brush, hair-peps, zunari, luneva, brightday, aurelle, bathroom, washweb, real-estate, salmon-recipe, eureka-app, betterblend, motivational-reel, podcast-clips`; `LOOPS: dict[str, dict]` with keys `showreel, bathroom-1, real-estate-1, washweb, zunari, motivational-reel`; files `assets/img/thumbs/<slug>-480.webp`, `<slug>-720.webp`, `showreel-960.webp`, `assets/video/loops/<slug>.mp4`.

- [ ] **Step 1: Write the failing tests** in `tests/test_media.py`

```python
class CardPicturesTest(unittest.TestCase):
    def test_the_folder_holds_exactly_the_card_pictures(self):   # names == {f"{s}-{w}.webp" for s in CARDS for w in (480, 720)} | {"showreel-960.webp"}
    def test_sizes_and_weight(self):      # 480x853, 720x1280, 960x540; all 480 together <= 750_000 bytes, all 720 <= 1_300_000, none over 170_000
    def test_each_shows_its_own_source(self):   # grey difference to raw/thumbs/<slug>.png <= 5, to each other card >= 25 (skipped without raw/)
class LoopsTest(unittest.TestCase):
    def test_exactly_these_six(self):
    def test_size_length_weight(self):    # showreel 960x540, 25.0 s, <= 3_000_000 bytes; others 432x768, 9.0 s, <= 800_000; length within 0.1 s
    def test_silent_tagged_and_fast_start(self):   # no audio stream; primaries, transfer and matrix all bt709; moov before mdat
    def test_a_loop_starts_at_its_second(self):    # at 2.0 s: grey difference to the original at start + 2.0 <= 6, at start + 3.5 >= 20 (skipped without raw/)
    def test_ffmpeg_says_what_is_wrong(self):      # loop() on a text file named .mp4: exit code not 0 and "Invalid data found" on stderr
class PortraitTest(unittest.TestCase):
    def test_cut_out_and_untouched(self): # 448x575; alpha 0 in both top corners, 255 at (224, 300); grey difference to the photo where alpha is 255 <= 2; <= 30_000 bytes
class FontTest(unittest.TestCase):
    def test_size_axes_letters_licence(self):   # <= 80_000 bytes; wght 400..700, wdth 100..150; every character of both pages' text is in it (▶ and → excepted until Task 3); OFL.txt starts with "Copyright 2024 TikTok Inc."
class MainTest:  # existing class
    def test_page_makes_only_the_page_files(self):   # main(["--page"]): card_picture() 14 times, loop() 6 times, portrait() and font() once, encode() and still() never
    def test_posters_makes_only_the_posters(self):   # main(["--posters"]): poster() once per MEDIA entry, encode() never
```

`test_the_folders_hold_exactly_the_videos_and_their_posters` looks at files only, so the folder `loops/` does not count as a stray video.

- [ ] **Step 2: Run them and see them fail.** Run: `python -m unittest tests.test_media -v`. Expected: the new tests error (`CARDS`, `LOOPS`, `--page` missing), every older test passes.

- [ ] **Step 3: Extend `tools/prepare_media.py`**

- `card_picture(slug: str) -> None`: both sizes with lanczos, `libwebp`, quality 82, compression level 6. `showreel-960.webp` comes from the original at 16.0 s, like its poster.
- `loop(slug: str) -> None`: `LOOPS[slug]` = `{"source", "start", "seconds", "size", "crf", "cap"}`. Showreel: start 15.5, wraps to the beginning, 25 s, 960x540, CRF 24, 900k. Others: 9 s, 432x768, filled and centre-cropped, CRF 26, 600k; starts: real-estate-1 5.0, the rest 0.0. All: 30 fps, `maxrate` = `bufsize` = cap, keyframe every 60 frames, BT.709 tags, `+faststart`, no sound. Films without colour tags use `video_filter(…, untagged=True)`.
- `portrait() -> None`: removes the white studio background from `raw/Leufard Vallega.png`: near-white area connected to the border, only the 3 px edge band is unmixed from the white, every pixel inside stays as it is (method: private `cutout.py`). WebP quality 90.
- `font() -> None`: subset (Basic Latin, Latin-1, Latin Extended-A, general punctuation, currency) and limited axes; copies the licence.
- `main`: `--page` and `--posters` join the exclusive group; without arguments everything. Break the long comment line.

- [ ] **Step 4: Make the files.** Copy the sources, then run `python tools/prepare_media.py --page` and `--posters`. Expected: sizes as in the trial table, exit 0. `git status` shows no change in `assets/video/*.mp4`.

- [ ] **Step 5: Run the media tests** → all pass. Look at the 14 pictures, the portrait on ink, and the first, middle and last frame of each loop on one sheet; compare six of the new posters with the first frames of their films.

- [ ] **Step 6: Mutate each guard:** swap two card sources (nearest other becomes 0), loop start + 1.5 s (difference 26.4 or more), keep the sound, loose cap (1.10 MB), drop the colour tags, portrait corners left white (alpha 255), portrait softened (3.4), font without `é`. Each time a test fails. Restore.

- [ ] **Step 7: Commit** `feat: card pictures, silent loops, portrait and font`

---

### Task 2: The scene engine and its still pictures

**Files:**
- Create: `js/scene.js`, `tools/scene.html`, `tests/browser/tests-scene.js` (loaded by `run.html`), `assets/img/scene/{wide,tall,row,contact,stars}.webp` (generated)
- Modify: `tools/render_assets.py`, `tests/test_media.py`, `tests/browser/harness.js` (`FRESH` gets `/js/scene.js`), `review/run_browser_tests.mjs` (private: Edge on the graphics chip instead of `--disable-gpu`)

**Interfaces:**
- Produces:

```js
export function pace(mean, pixels)                              // mean frame gap in ms, pixels drawn now → pixels from now on; 0 = give up
export function stage(textEnd, buttons, width, height, tall)    // px → { feet, room }: where the middle screen stands and how high it may be, as shares of the window's height
export function places(front, { aspect, tall, room })           // → six { slot, x, z, ry, h, near } in link order
export function createScene(canvas, screens)                    // screens: [{ picture, video, ratio }] or [] → Scene, or null without WebGL 2
// Scene: resize(pixels) · start(boxes) · frame({ t, dt, progress, mouse: [x, y], front, hover, feet, room }) · boxes() · dispose()
// start: the screens begin in these boxes of the window, facing the camera, and ease to their places. A frame with dt 9 puts everything in its place
// boxes() → [{ x, y, width, height, depth, source }] in CSS px, source "picture" or "video"
```

- Link order: Real Estate Reel, Bathroom Renovation, Showreel, WashWeb, Zunari, Motivational Reel. The showreel (index 2) starts in the middle.
- `stage`, wide: `feet` is .742, `room` = `feet` less the end of the text and 12 px. Tall: `room` = the space between text and buttons less 68 px, at most .711 of the width; `feet` = end of the text + 12 px + `room`.

- [ ] **Step 1: Write the failing tests**

```js
const ROOM = {   // window: [the text ends, the buttons begin] in px, measured in the trial
  '360x616': [245, 497], '390x664': [256, 543], '390x844': [279, 705], '768x1024': [415, 899], '683x650': [189, 553], '960x950': [248, 827], '1024x650': [217, 551], '1024x768': [232, 651],
  '1280x600': [229, 503], '1366x650': [245, 551], '1366x768': [264, 651], '1440x900': [290, 779], '1536x730': [275, 615], '1920x950': [342, 827], '1920x1080': [360, 953], '2560x1080': [381, 953] };
```

```
scene: pace                  pace(16.7, 1300000) 1300000 · pace(25, 1300000) 936000 · pace(40, 1300000) 936000 (sharpness first) · pace(25, 500000) 500000 · pace(40, 500000) 0
scene: stage                 (264, 651, 1366, 768, false) → feet .742, room .383 · (279, 705, 390, 844, true) → .673, .329 · (256, 543, 390, 664, true) → .733, .330 · (248, 827, 960, 950, true) → .812, .538
scene: places                all sizes of ROOM, all six fronts: slots -2..3, x grows with the slot, near is 1 for the front one only; edges of neighbours inside the window are at least 7px apart.
                             WIDE: all six at least 8px inside the window. TALL: the showreel in the middle takes 70 to 80 % of the width, an upright one is as high as its room (within 4 %), both neighbours show at least 24px
scene: start                 six flat boxes at 390x844, a frame with dt 0: boxes() within 4px of them; after 1.2 s of frames within 2px of their places
scene: draws the landscape   640x360, no screens, t 2: alpha 0 at the top middle, 255 at the bottom middle, the brightest row lies between 70 and 76 % of the height with a blue above 200
scene: no hole in the land   1366x650 and 960x950: in every column at most 2 see-through rows below the mountains' edge (mock-up at 2160x900: up to 41 at the left side, 48 at the right)
scene: a screen shows its picture   red, green, blue, yellow, cyan and magenta pictures, 1280x720: in the middle of each box the full channels are at least 180, the empty ones at most 40
scene: no WebGL 2            a canvas whose getContext returns null → null, no error
scene: dispose frees the chip       a first scene, then 30 more made and disposed: the first one is not lost and still draws
```

`tests/test_media.py`:

```python
class ScenePicturesTest(unittest.TestCase):
    def test_sizes_and_weight(self):      # wide 2160x900 <= 110_000 bytes, tall 1750x1400 <= 100_000, row 1920x972 <= 70_000, contact 1920x1080 <= 75_000, stars 1600x600 <= 5_000
    def test_wide_and_tall_have_a_see_through_sky(self):   # alpha 0 at the top middle, 255 at the bottom middle
    def test_row_fades_into_ink(self):    # first and last pixel row within 3 of (5, 7, 11)
    def test_the_line_in_row(self):       # brightest row at HORIZON of the height, within 0.3 %. HORIZON is measured in this task; in the mock-up the foot of the mountains lies at 68.9 %, the mirrored line at 70.3 %
```

- [ ] **Step 2: Run them and see them fail** (`node review/run_browser_tests.mjs "http://localhost:8000/tests/browser/run.html?grep=scene:"`: module not found; `python -m unittest tests.test_media.ScenePicturesTest`: files missing).

- [ ] **Step 3: Write the drawing half of `js/scene.js`** from the mock-up's engine: mountains, floor with reflections, blue line, screens. `stage` and `places` come from the tested `places.mjs`. Camera 9 away and .72 high, fields of view .70 (wide) and .92 (tall), screens .16 above the floor. New against the mock-up:
  - The camera's pitch follows `feet`: `atan(-.56 / 9) - atan((1 - 2 * feet) * tan(fov / 2))`. The easing towards the places stays in `frame`.
  - `pace` steps by 0.72 when the mean gap is above 21 ms, never below 500,000 pixels, and gives up above 33.3 ms at that floor.
  - The land mesh is made for the widest view it has met and made again when a resize needs more. Its front edge reaches down to the floor.
  - All floating and swaying grows from zero during the first 2 s.
  - `dispose` gives the context back (`WEBGL_lose_context`).

- [ ] **Step 4: Write `tools/scene.html` and `python tools/render_assets.py --scene`.** `?part=wide|tall|row|contact|stars` draws one frame at t 2, mouse in the middle, no screens; `tall` with the tall camera and `feet` .656. `row`: on ink, fade over the height 10 / 46 / 78 / 99 % (0, 1, 1, 0), top 10 % cut off. `contact`: with the night sky. `stars`: the mock-up's 190 points on a see-through ground. WebP quality 80, stars lossless.

- [ ] **Step 5: Run the tests** → pass. Compare `wide` and `tall` with the mock-up at the same size, side by side.

- [ ] **Step 6: Mutate:** swap two slots, the mock-up's gap of .015 on the right side (neighbours overlap by 1px at 1280x600), `stage` without the 68px, drop the 0.72 step (`pace(25, 1300000)` returns 1300000), `start` without effect, draw the sky (alpha 255), land without its lower edge, exchange two pictures (red where green belongs), skip `dispose` (first scene lost). Restore.

- [ ] **Step 7: Commit** `feat: the scene engine and its still pictures`

---

### Task 3: What both pages share

New colours, font, menu with the Effects switch, contact block, footer and player, on both pages.

**Files:** `index.html`, `how-i-work.html`, `css/style.css`, `js/main.js`, `tests/test_css.py`, `tests/test_site.py`, `tests/test_how.py`, `tests/test_media.py`, `tests/browser/harness.js`, `tests/browser/tests.js`

**Interfaces:**
- Consumes: `assets/font/`, `assets/img/scene/contact.webp`.
- Produces:
  - CSS tokens in `:root`: `--ink #05070B, --white #F4F7FC, --silver #C3CCD9, --steel #7F8CA0, --ice #8FB0FF, --blue #2F6BFF`; for the scene only: `--sky-1 #1D315F, --sky-2 #101C38, --sky-3 #080D18, --line-1 #7FA4FF, --line-2 #E9F0FF, --name-1 #D7DFEC, --name-2 #7F9BE0`; see-through mixes `--edge, --edge-on, --chip, --veil, --glow`. The five `--dur-*` tokens and `--ease` stay.
  - Root classes: `js`, `anim` (Effects on). Event `effects` on `document`, `detail` = true or false. Storage key `lv-effects`, values `on` and `off`.
  - `const effectsOn = () => root.classList.contains('anim')` replaces the constant `MOTION` everywhere.
  - `keepPlace(change)`: runs `change()` and scrolls so that the section at the top of the window does not move.
  - `T.openSite({ page, width, height, motion: 'on' | 'off' | null, scene: false | true, hash: '', strip })`; without `scene: true` the address carries `scene=off`, which leaves the first screen standing still although Effects are on. `FRESH` holds exactly the addresses that `openSite` uses, version marks included.

Menu on both pages: brand (home page `#home`, other page `index.html`), `Work`, `About`, `How I Work`, `Contact`, then `button.switch[type=button][role=switch][aria-checked]` with the word "Effects", inside `nav.nav__menu`, shown only with `.js`. The link "Home" goes.

Head script of both pages, exactly (the comparison test reads it):

```html
<script>
  (function (d) {
    var q = /[?&]motion=(on|off)\b/.exec(location.search), s = null;
    try { s = localStorage.getItem('lv-effects'); } catch (e) {}
    var on = q ? q[1] === 'on' : s === 'on' || s === 'off' ? s === 'on' : !matchMedia('(prefers-reduced-motion: reduce)').matches;
    d.classList.add('js');
    if (on) d.classList.add('anim');
    setTimeout(function () { if (!window.__lv) d.classList.remove('js', 'anim'); }, 3000);
  })(document.documentElement);
</script>
```

- [ ] **Step 1: Write the failing Python tests**

```python
# test_css.py
test_tokens                       # the six colours, --ease, the five durations
test_literal_colours_only_in_root # no #hex, rgb() or named colour outside :root (transparent and currentColor may); the print block changes the tokens in its own :root
test_font_faces                   # "TikTok Sans": ../assets/font/tiktok-sans.woff, weight 400 700, stretch 100% 150%, display swap; four stand-ins on local("Segoe UI") or local("Segoe UI Semibold")
                                  # with size-adjust 96.2%, 98%, 126.3%, 135.6%, ascent-override and descent-override of TikTok Sans (100 %, 30 %) divided by their size-adjust, line-gap-override 0%
test_font_weights                 # 400, 500, 600, 700; parse_css leaves @font-face out
test_type_scale                   # body 16px/1.5 "TikTok Sans", stand-in, Segoe UI, Arial, sans-serif; .section__title weight 500, stretch 150%, clamp(30px, 4vw, 58px), 1.08
test_no_ch_units
test_focus_is_visible             # 2px solid var(--ice), offset 3px
test_blue_is_never_text           # no "color: var(--blue)"; the progress bar's ground is var(--blue)
# test_site.py, both pages
test_landmarks_and_nav            # the four links and the switch as above
test_scripts                      # exactly the inline one and js/main.js, deferred
test_version_marks                # style.css, main.js and the import of scene.js carry the same ?v=N in both pages and in main.js; N differs from the one in origin/main as soon as one of the three files does
test_nothing_comes_from_another_server   # no src, srcset, link[href] or url() with a host, the canonical address excepted; preload of the font with type and crossorigin
test_head_basics                  # theme-color #05070B
test_contact                      # h2, "Email Me" with today's mailto, button "Copy email" (type button, hidden without .js), span[role=status], address and OnlineJobs.ph links as today, footer "© 2026 Leufard Vallega" with the year in span[data-year]
# test_media.py
test_size_axes_letters_licence    # the exception for ▶ and → goes: both leave the pages, the play mark is drawn with CSS borders
```

- [ ] **Step 2: Write the failing browser tests**

```
effects: where the choice comes from       runs the head script with stand-ins for location, localStorage, matchMedia: query beats stored beats system; storage that throws or holds "maybe" counts as no choice
effects: the switch works at once          on → off → on without reload: class, aria-checked, stored value; the other page then starts with the stored choice when opened without ?motion
effects: a blocked storage                 localStorage throws: the switch still works, no error
effects: the switch keeps the place        at Contact, off and on: the block's top moves by at most 2px
failsafe: a late main.js                   main.js runs after 3.2 s: the page stays still, .js is back, the switch says off, nothing is stored; a press turns Effects on
nav: nothing shines through                scrolled so that a white block lies under the menu: the ground is solid from 0 to 64px (alpha >= .97), every link has at least 4.5:1 against the worst mix
nav: the first screen marks nothing        at the top and in a 200px high window: no .is-active, no underline
nav: marks Work, About, Contact while scrolling, never How I Work
phone menu: the switch is inside it        390px: not visible when closed, at least 44px high when open, pressing it does not close the menu
fonts: nothing moves when TikTok Sans arrives   stand-in, then the font: tops and heights of the menu and the first screen at most 1px apart at WIDE and TALL; further down no block moves by more than one line (30px) at 1440, 1024, 768 and 390
page: no request leaves the site           performance entries of both pages after 2 s: one origin
contact: Copy email                        a clipboard stand-in gets leufard3377@gmail.com, the button says "Copied" and the status "Email address copied", after 2 s "Copy email" again; pressed twice it still returns
contact: Copy email without a clipboard    navigator.clipboard missing and refused: the visible address is selected, the status says "Press Ctrl+C to copy"
contact: the year                          max(2026, this year)
lightbox: waiting picture                  every player's video has poster = the film's frame in assets/img/posters/, changed by the arrows too
lightbox: its name                         aria-label "Video: The failed pool clip"
```

Existing tests that change: "failsafe: dropping anim …" (may be set again only by the switch), "no-JS: the five menu links …" (four links, 360px), "nav: muted links …", "nav: … marks the four sections", "nav: … Home is active", "about: the line to How I Work …" (ice), "hero: nothing moves when Inter …" (replaced above), How I Work: menu and colours. "contact: underline draws …" goes: the line of the scene takes its place.

- [ ] **Step 3: Run them and see them fail.** Expected: each new test for its own reason (missing switch, missing token, hosts of Google Fonts found).

- [ ] **Step 4: Implement.** Values: menu ground `::before` 64px high, ink at .97; a fade of 26px below it; both fade in after 40px of scrolling. Player: veil over the page, glow in blue at the player's edge as an opacity layer. Contact: `contact.webp` behind it, its top fading into ink. Print: tokens turned to dark on white. Old blocks of the home page only get the new tokens.

- [ ] **Step 5: Run everything** (`python -m unittest discover -s tests`, all browser tests) → all pass. Look at both pages at 390, 768 and 1440.

- [ ] **Step 6: Mutate:** stored choice before the query, storage without try, `is-scrolled` ground as in the mock-up (gradient, alpha 0 at 64px), headings without their stand-in, `?v=` changed in one page only, the copy button without the fallback, poster not changed by the arrows, no `keepPlace`. Each time a test fails. Restore.

- [ ] **Step 7: Commit** `feat: night look, own font, Effects switch and copy button on both pages`

---

### Task 4: The home page, standing still

Everything is there and works without motion, without 3D and without JavaScript. Ford's own PC starts with this version, because its Windows animations are off.

**Files:** `index.html`, `css/style.css`, `js/main.js` (rotator and hero intro go), `tests/test_site.py`, `tests/test_css.py`, `tests/browser/tests.js`; `assets/img/photo.jpg` goes with its test and its line in `prepare_media.py`

**Interfaces:**
- Consumes: Task 1 and 2 files, `createScene(…).boxes()` (for one test), Task 3 tokens and `openSite`.
- Produces this structure:

```
section.hero#home > .hero__view
  h1.hero__name > span "Leufard", span "Vallega"
  picture.hero__land                      tall.webp when tall, else wide.webp, alt=""
  .hero__text > p.hero__role, p.hero__tag
  .hero__stage > ul.hero__screens > li > a.card__media     six, in the link order of Task 2: data-title, data-videos (same list as its card), data-w, data-h, aria-label "Play <title>",
                                          draggable="false" > img.card__poster, video.card__video[src=assets/video/loops/…]
  button.hero__play[type=button] "Play Showreel"      hidden without .js, where the showreel's own link does the same; 34px high, its touch area 44px
  .hero__foot > p.hero__cta (View work, Contact), ul.hero__facts
section.work#work > h2.section__title, three .row[style="--n:6|4|4"]
  .row > .row__group (the third row has two) > .row__back[aria-hidden] (img.row__land row.webp lazy, i.row__line), .row__head (h3.row__title, p.row__arrows with two buttons), ul.row__wall > li.card.reveal
  li.card > a.card__media (as today; img.card__poster[src=…-480.webp][srcset 480w, 720w][sizes][width=720][height=1280][loading=lazy][alt="Cover of the <title> video"]), .card__text > h4.card__title, p.card__desc
section.about#about > .about__portrait (i.about__line, img portrait.webp 448x575, alt "Portrait of Leufard Vallega"), div (h2, p, p.about__tools, p with today's link)
section.contact#contact, footer, #lightbox      from Task 3
```

**The six screens in wide windows** (fitted to `places(2, …)`), with `H = 100cqh`, `W = min(100cqw, 200cqh)`, `q = .0656 W + .01853 H`: perspective 1.325 H, origin 50% 65.5%. Each screen is `h q` high, its lower edge .085 H below the origin, then `translate3d(a W + b H, …, z q) rotateY(r)`. The play button stands 10 px under the showreel.

| slot | -2 | -1 | 0 | 1 | 2 | 3 |
|---|---|---|---|---|---|---|
| a | -.23801 | -.16116 | 0 | .16056 | .24569 | .33160 |
| b | -.20846 | -.13533 | -.03805 | .02822 | .06054 | .08872 |
| h | 2.35 | 2.3 | 2.12 | 2.3 | 2.25 | 2.2 |
| z | .8 | .3 | 0 | .3 | .6 | 1 |
| r in rad | .40 | .30 | 0 | -.56 | -.74 | -.90 |

**In tall windows** the showreel is on top and the five others stand in one line below it. `.hero__stage` takes the free height (`flex: 1 0 254px`, a size container), the group is `clamp(252px, (100cqh - 24px) / .918, 88cqw)` wide, the play button lies inside the showreel. The first screen is as high as its content, at least 100svh. The name takes two lines up to a shape of 4/5, one line above that.

**Row pictures wait for the first screen.** `.js .row:not(.is-near) .card__poster` and `.row__land` are `display: none` on screens. `main.js` begins at the first scroll or after the window's `load` event, and then sets `is-near` on a row that is one window away or closer. From Task 6 on, while a 3D scene is coming, it waits for the first frame of the middle loop instead of `load`, at the latest until 4 s after `load`.

- [ ] **Step 1: Write the failing tests**

```python
# test_site.py
test_exact_copy_is_on_the_page    # spec section 6: tagline, facts, About heading, paragraph, tools; "Services", "Hi, I'm Ford" block and "A few recent projects." are gone
test_no_price_and_no_phone_number # home page: no $, ₱, "per hour", no run of 7 or more digits
test_landmarks_order              # home, work, about, contact
test_heading_outline              # h1; h2 Selected Work, I make the whole video …, Let's work together.; h3 the four groups; h4 14 titles
test_first_screen                 # the six links in order; each data-videos equals the one of its card, the showreel's is its film; each video is a loop, muted, loop, playsinline, preload none
test_work_groups_and_cards        # GROUPS in the new order; --n of each row equals its number of cards; pictures as above; every card link leads to its first MP4
test_cards_say_what_ai_made       # unchanged
test_portrait_is_in_about
# test_css.py
test_rows                         # from 1200px one line without scrolling, below a swipe row: overflow-x auto, scroll-snap-type x mandatory, card clamp(210px, 60vw, 280px)
test_the_line_lies_on_the_picture # the share that places .row__line on .row__land equals HORIZON of test_media
```

```
first screen: everything fits      motion off, WIDE and TALL: six pictures inside the window, at least 10px from every text and button, none narrower than 44px; order text, screens, buttons, facts;
                                   name on one line when wide and in half-screen windows, on two up to a shape of 4/5; never higher than the window except 360x616 (at most 10px more)
first screen: the name stays readable     WIDE and TALL, from the picture's alpha: mountains cover at most 2 % of its letters' box
first screen: same places as the scene    WIDE: each corner at most 1 % of the window's width away from createScene(…).boxes() at t 0
first screen: a low window         844x390: the first screen is 560px high and scrolls, nothing is cut off
first screen: opens its film       motion off: a click on each of the six and on "Play Showreel" opens the player with the film of its card, with sound
no-JS: complete page               20 links to MP4 files, all pictures shown, all texts at opacity 1, no switch, no arrows, no copy button, no play button, no sideways scroll at 390 and 1280
rows: all cards of a row side by side from 1200px, group titles above their first card      1200, 1366, 1440, 1920
rows: a swipe row below 1200px     390, 768, 1024, 1199: only the wall scrolls sideways, never the page; each stop puts a card in the middle (within 2px)
rows: a text ten times as long     the description of one card repeated ten times: cards keep their size and place, the page gets no sideways scroll
pictures: the first screen comes first    1440x900: no request for a row picture before the load event, at most 700 KB until then; at the top the third row stays unloaded; scrolled to, it loads
pictures: without main.js and in print    main.js stripped: after the failsafe the rows' pictures load; print: all are shown
about: the portrait                its shape is 448:575 within 1 %, at most 448px wide, the blue line runs behind it and shows on both sides
print: as today
```

Go: `test_rotating_tagline`, `test_photo_is_in_about`, services (1), hero intro (3), rotator (5), "showreel: on the first screen …" (replaced), the grid part of `test_layout`.

- [ ] **Step 2: Run them and see them fail.**

- [ ] **Step 3: Write the markup and styles.** The name stands behind the see-through mountains, uppercase by CSS. `.hero__view` is a size container when wide. Windows lower than 700 px: buttons 44 px high, 10 px above the facts. The line behind the portrait lies at 59 % of its height. Reflections under the screens are painted by the same function as in the rows and lie behind the play button. Rows: card width from `--n` as in the mock-up; `--turn: calc(-5deg - 12deg / var(--n))` and the depth `352 / n²` px are prepared for Task 5.

- [ ] **Step 4: Run everything** → all pass. Look at all WIDE and TALL sizes next to the mock-up and `still.html`.

- [ ] **Step 5: Mutate:** still picture of 16:9 (name covered 3.1 % or more), `W` without its limit (at 2560x1080 a screen touches the name), the wide arrangement in half-screen windows (at 960x950 the outer screens leave the window), the group without its least width of 252px (small ones 42px wide at 360x616), wrong film behind one screen, `--n` 5 for six cards, no gate (two rows load at once, about 0.5 MB more), gate without `.js` (no pictures without JavaScript), wall without `overflow-x`, portrait without `height: auto`, one MP4 link without its file. Restore.

- [ ] **Step 6: Commit** `feat: the new home page, complete without motion`

---

### Task 5: Rows in 3D

**Files:** `css/style.css`, `js/main.js`, `tests/browser/tests.js`

**Interfaces:**
- Consumes: `effectsOn`, event `effects`, the markup of Task 4.
- Produces, used by Task 6:

```js
const silent = {            // the only place that starts or stops a silent video
  play(video),              // stops the one that plays; nothing while held, without Effects or with the data saver on
  stop(video),              // only if it is the one that plays; then the first screen may go on (see rest)
  hold(on),                 // true while the player is open; afterwards the last wanted video goes on if it is still in view
  rest: null,               // function set by the first screen: called when nothing else wants to play
};
```

- [ ] **Step 1: Write the failing browser tests**

```
rows: rise card by card            before: each picture lies 70px lower, tilted, opacity 0; 80 ms apart, counted over both groups of the third row (0, 80, 160, 240); below 1200px a whole group rises when it comes into view
rows: one curved wall              1440: the outer cards stand nearer than the middle ones and are turned towards it; both walls of the third row share one vanishing point (within 1px)
rows: the card under the mouse     after 120 ms it plays its film without sound, stands 118px forward and has the blue edge; the neighbours' shade is .42; the turn follows the pointer (right side: --ry above 0)
rows: leaving a card               film stops and rewinds, card, edge and neighbours go back
rows: only one video               ten cards crossed in 1 s: never more than one plays, at most the entered ones have loaded
rows: reflections                  each card has one 54x26 canvas with paint in its lower part and none at the top; while a film plays it changes; when none plays no frame is requested
rows: swipe row                    390, touch: the middle card plays 160 ms after the scroll ends, the neighbours are turned away; when less than 60 % of the wall is in view its film stops
rows: arrows                       44px, move one card, the outer one is disabled at each end
rows: tap                          a neighbour comes to the middle without opening, the middle one opens; Enter on any focused card opens it at once
rows: from 1200px a tap opens at once, also without a mouse
rows: crossing 1200 px while a card plays     1440 → 1024 → 1440 and 844x390 → 390x844: right layout, at most one film, no inline transform left from the other layout, all cards at opacity 1
rows: Effects off                  flat, nothing plays, no inline transform; on again: works without reload
rows: data saver                   navigator.connection.saveData true: nothing plays by itself, a click still opens the player with sound
lightbox: everything behind stands still     a playing card, then the player: the card's film is paused, and goes on after closing if the pointer is still on it
```

Existing tests that stay as they are: every "preview:" and "lightbox:" test, "cards: Ctrl-click …", "reveal: … staggered 80 ms per column".

- [ ] **Step 2: Run them and see them fail.**

- [ ] **Step 3: Implement.** `main.js` numbers the cards (`--k` from the middle, `--i` from the left) and sets each wall's vanishing point from the middle of its row, so adding a video needs only the card and `--n`. Values of the mock-up: perspective 1500px (900px in swipe rows), origin 42 % high, tilt 13deg and 9deg, swipe row 34deg, -130px and 6 % per card, land parallax 16px. Edge, shade, sheen and pill are opacity or transform layers. When a row gets `is-near` its pictures are unpacked (`decode()`) and the reflections painted.

- [ ] **Step 4: Run everything** → all pass. Watch the rows by eye with Effects on at 1440 and with touch at 390. Measure with the private speed script at 1920x1080: a playing card at least 55 frames a second.

- [ ] **Step 5: Mutate:** second `play()` without stopping the first (two playing), no `stop` when the wall leaves, vanishing point left at 50 % of each wall (360px or more apart), inline transforms kept when crossing 1200px, tap handler of the swipe row active at 1440 without a mouse (nothing opens), mirror loop always running. Restore.

- [ ] **Step 6: Commit** `feat: curved rows that play under the mouse and on a swipe`

---

### Task 6: The first screen in 3D

**Files:** `js/scene.js` (adds `mount`), `js/main.js`, `css/style.css`, `tests/browser/tests-scene.js`

**Interfaces:**
- Consumes: `createScene`, `stage`, `places`, `pace` (Task 2), `silent`, `keepPlace`, event `effects`.
- Produces: `mount(view, { silent, open }) → handle | null`, kept as `view.scene`: `{ front, frames, pixels, turn(i), settle(), feed(mean), destroy() }`. `frames` counts drawn frames, `settle` finishes all easing at once (also used after a resize), `feed` takes a mean frame gap (the loop calls it every 50 frames). Root class `has-scene` while the scene stands.

- [ ] **Step 1: Write the failing browser tests** (all with `scene: true`)

```
scene: text first                  scene.js is requested after the first-contentful-paint entry, once, and only on the home page with Effects on, WebGL 2 present and a window at least 560px high; no row picture is requested before the middle loop plays, and with a loop that never comes 4 s after load
scene: takes over without a jump   when has-scene is set: WIDE each link's box moves by at most 1.5 % of the window's width, TALL by at most 4px, the text not at all (360x616: buttons and facts rise by at most 10px);
                                   in tall windows the five small ones are in the ring 1.2 s later
scene: the links stay links        has-scene: the flat pictures are invisible, their six links stay in the tab order and lie over their screens (within 2px, also after a resize to 1024x768 and 390x844); the canvas is aria-hidden and not focusable
scene: all six fit                 WIDE and TALL, each of the six in the middle: no screen overlaps another inside the window, at least 6px from every text, the play button at least 8px above the buttons and clear of the screens beside it, name covered at most 2 %
scene: a click turns and opens     a link at the side: front changes at once, the player opens after 520 ms (within 80) with its film and sound; on the middle one at once; Ctrl-click leaves the page alone
scene: swipe, drag and arrow keys  turn by one, wrap at both ends, never open; the arrow keys do nothing while the player is open or the first screen is out of view
scene: keyboard                    Tab to a link turns it to the middle and rings it, Enter opens it at once
scene: the button                  "Play Showreel", after one turn to the right "Play WashWeb"; opens the middle one
scene: never turns by itself       6 s without input: front unchanged
scene: one video                   the middle loop plays; a card under the mouse takes over; leaving it gives the loop its turn back if the first screen is in view; counted over the whole document
scene: the picture stays until the loop has a frame    a loop address that does not exist: source stays "picture", no error, the click opens the film
scene: the player freezes it       frames does not change for 500 ms while the player is open, and grows again after closing
scene: out of view                 scrolled to About: frames stands still, the loop is paused
scene: the flight                  scrolled by half a window: the text is gone (opacity 0, not clickable), at 1.1 windows the work begins
scene: whoever is further down stays there      openSite({ hash: '#contact' }): the block's top moves by at most 2px while the scene arrives; scrolled 300px before it is ready: it waits until the top or until the first screen is out of view
scene: the switch                  off: still version at once, the frame loop ends, place kept at About; on: 3D again; 20 times: still draws
scene: slow device                 feed(25) lowers pixels; feed(40) until the floor and once more: still version, switch still on, rows still move
scene: a lost graphics chip        loseContext(): still version, six links work; restoreContext(): 3D again
scene: data saver                  the scene moves, no loop is loaded
scene: turned phone                390x844 → 844x390 → 390x844: still version in the low window, then 3D again with the right size
```

- [ ] **Step 2: Run them and see them fail.**

- [ ] **Step 3: Implement `mount`.** Loop, pointer, scroll progress, easing and the 210vh stage of the mock-up. New against it:
  - It measures the text with `stage`, gives `feet` and `room` to `frame`, and measures again after a resize and when the font arrives.
  - Wide windows: the screens begin in their places, where the flat pictures stand. Tall windows: they `start` in the flat boxes with the camera of the still picture (`feet` .656), then screens and camera ease into the ring.
  - The six links are moved over their screens each frame, so clicks, Ctrl-click, focus and screen readers use real links. Loops are the `video.card__video` elements of these links.
  - The play button stands still, 10px under the place of the middle screen.
  - The wait for the first text uses the browser's paint entry, at the latest 1 s after `load`. The stage gets its height only through `keepPlace`.
  - `touch-action: pan-y`; a drag of more than 40px is a swipe, less than 8px a click.

- [ ] **Step 4: Run everything** → all pass, twice in a row.

- [ ] **Step 5: Measure** with the private speed script (1920x1080, one video playing): first screen at least 55 frames a second, first scroll through the page in 6 s at least 50 and no pause above 100 ms, first text at most 1.0 s in five visits with an emptied cache. A missed target is worked on here, and if it stays, Ford gets the number.

- [ ] **Step 6: Mutate:** import with the page (request before the paint entry), `keepPlace` left out (Contact moves by more than one window), no `start` in tall windows (the five jump), play button 16px under its screen and no rule for low windows (overlaps the buttons at 1280x600), no handler for the lost context, pause of the player counted as slow frames, focus turning on mouse clicks too (opens without the 520 ms turn), loop started by `mount` itself instead of `silent`. Restore.

- [ ] **Step 7: Commit** `feat: the first screen in 3D`

---

### Task 7: The How I Work page

**Files:** `how-i-work.html`, `css/style.css`, `tests/test_how.py`, `tests/browser/tests.js`

**Interfaces:** Consumes: Task 3's shared parts, `assets/img/scene/contact.webp`. Produces: nothing for later tasks.

- [ ] **Step 1: Write the failing tests**

```
test_exact_copy_in_page_order, test_the_numbers_add_up, test_players, test_contact_sheet     unchanged: every text, number, picture and its order stays
test_horizon_behind_the_title      one img[alt=""] of the scene in section.how, before the title
how: colours                       title white, running text silver, small text steel, links ice; every text at least 4.5:1 on its ground, also on the tiles and the re-created example
how: no 3D here                    motion on: no request for scene.js, no canvas
how: the horizon never sits behind small text     390, 768, 1440: its line lies between the lead and the sheet or above it, contrast of lead and label at least 4.5:1
```

- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Restyle its own blocks** (sheet, prices, pairs, note, log, covers) with the tokens; crosses and the reel's ring in white, tags as chips. No text or number is touched: `git diff how-i-work.html` shows only shared parts, the picture and classes.
- [ ] **Step 4: Run everything** → all pass. Look at 390, 1024 and 1440.
- [ ] **Step 5: Mutate:** one price changed, tag text in steel on a light picture (contrast below 4.5), scene import without the check for the first screen. Restore.
- [ ] **Step 6: Commit** `feat: How I Work in the night look`

---

### Task 8: Link preview and icons

**Files:** `tools/og-card.html`, `tools/render_assets.py`, `assets/img/og.jpg`, `assets/img/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `tests/test_site.py`

- [ ] **Step 1: Write the failing tests:** `test_icons` (sizes as today; the ground, an eighth in from the corner, within 3 of ink, today it is 17, 17, 17; at least 3 % of the pixels lighter than 195, today 4.0 and 6.3 %), `test_social_preview_picture` (1200x630, at most 200 KB, corners darker than 60, the blue line present: at least 300 pixels in one row with blue above 200).
- [ ] **Step 2: Run them and see them fail** (ground 17 instead of 5, 7, 11; white corners of the preview).
- [ ] **Step 3: Restyle the card** (name, "AI Video Editor", the scene with the real showreel frame in the middle) and the icon ("LV" and the line on ink); run `python tools/render_assets.py`.
- [ ] **Step 4: Run the tests** → pass. Look at the icon at 16, 32 and 180px and at the card at 300px wide, the size it has in a chat.
- [ ] **Step 5: Mutate:** white ground, 1200x600. Restore.
- [ ] **Step 6: Commit** `feat: link preview and icons in the night look`

---

### Task 9: Repaired videos

Which films and how: private record `review/2026-12-31/video-repairs.md`. The page can be built while they wait.

**Files:** new sources in `raw/` beside the originals (names end in `_repaired_v01`), `tools/prepare_media.py` (source names, one `"untagged": True`), `tests/test_media.py` (`UNTAGGED`), the web copies, posters and loops of these films

- [ ] **Step 1: Repair one film at a time** with the method of the record, sound copied from the original bit for bit. Check each with the private measuring script (control: a painted bar of 10 px is found) and frame by frame at each cut.
- [ ] **Step 2: Show Ford each one:** the original and the repaired film side by side. Stop here until he has said yes to it. A film without his yes keeps its present version.
- [ ] **Step 3: Failing test first:** add the film without colour tags to `UNTAGGED` in `tests/test_media.py` and see `test_only_the_untagged_films_get_colour_tags` fail.
- [ ] **Step 4: Make the web copies** (`--only <slugs>`), posters and, where a loop shows the film, the loop.
- [ ] **Step 5: Run the media tests and "lightbox: every card opens …"** → pass. Length of each film as before (within one frame).
- [ ] **Step 6: Commit** `fix: corrected versions of some videos`

---

### Task 10: Checks, hand-over, release

**Files:** `README.md`, screenshots and results in `review/2026-12-31/`

- [ ] **Step 1: README:** new files, adding a video (card picture, loop only for the first screen, `--n`), changing the first screen (`places` in `scene.js` and the table in the CSS belong together, a test compares them), `?motion=on|off` and `?scene=off`, remaking the scene pictures, raising `?v=`. Follow it once with a pretend 15th video on a copy of the site.
- [ ] **Step 2: Run all tests twice in a row**, all pass, and the private scan on every changed file.
- [ ] **Step 3: Measure** the four speed rows of the spec and the weight before the first video; write down results and way of measuring.
- [ ] **Step 4: Look** at both pages at 390x844, 768x1024, 1024x768, 1366x768, 1440x900 and 1920x1080, and at 390x664, 960x950, 1366x650 and 1920x950, Effects on and off, and at every video opened with a real tap (private tap script).
- [ ] **Step 5: Show Ford** screenshots, the numbers and the local address. He tries: the switch, Esc in the browser's own full screen, and, if he agrees to open the page on his Wi-Fi, his phone. Not tested by anyone: Safari and iPhone. Say so.
- [ ] **Step 6: Wait for his OK, then ask for a separate yes for the push.** Before it: `git log main..horizon` and `git diff --stat main..horizon`.
- [ ] **Step 7: After that yes:** merge `horizon` into `main`, push, wait until the live files equal the local ones, open every video on the live page once.
- [ ] **Step 8: Way back:** `git revert` of the merge restores `17629d5`; name the exact command in the hand-over.

---

## Calls made in this plan (please check)

- With Effects off, the six videos stand exactly where the 3D scene puts them, only still. On phones, upright tablets and in a window on half of the screen the showreel is on top, as large as fits, and the five others stand in one line below it. The name takes two lines on phones and upright tablets, one line in the half-screen window.
- With Effects on, those narrower windows show the same arrangement first. When the 3D scene is ready, the five fly to both sides of the showreel.
- An upright video in the middle becomes larger on phones than in the mock-up: 41 % of the width instead of 23 % at 390x844.
- In wide windows the screens on the right stand a little further apart than in the mock-up, because two of them touched in some windows. The showreel gets about 3 % smaller.
- The pictures of the rows load only after the first screen is complete, or as soon as someone scrolls.
- Text on the first screen stands at once; the old fade-in of the name and the line drawn under "Let's work together." go.
- "A few recent projects." goes, as in the approved mock-up.
- In windows lower than 560px (a phone on its side) the first screen does not turn 3D, because its text would be cut off.
- When the font arrives a moment after the text, the first screen does not move. Further down, a paragraph may get one line more or less at some window widths.
- `?scene=off` in the address shows the page without the 3D first screen. It is there for tests and for a quick look at what people without a graphics chip see.
- The old photo file goes, because the cut-out portrait replaces it.
