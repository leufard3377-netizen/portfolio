# Portfolio Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Ford's one-page video portfolio as static files, test it locally, and (after his OK) publish it on GitHub Pages.

**Architecture:** One hand-written `index.html` holds every word and all 11 cards; a tiny inline script in `<head>` sets the `js`/`anim` classes before first paint; `css/style.css` styles it; `js/main.js` (one IIFE) only adds behaviour. Media is produced once by `tools/prepare_media.py` (ffmpeg). Tests: Python `unittest` for media, markup, CSS rules and repo hygiene; an in-browser harness (`tests/browser/`) for behaviour, run in the Claude browser pane.

**Tech Stack:** HTML5, CSS (custom properties, grid), vanilla JS (ES2019), Python 3 standard library (`python`, not `python3`), ffmpeg/ffprobe, Microsoft Edge 158 headless (screenshots, reduced-motion check), GitHub CLI 2.106.1 (`C:\Program Files\GitHub CLI\gh.exe`, logged in as `leufard3377-netizen`).

**Spec:** `docs/superpowers/specs/2026-12-09-portfolio-site-design.md`

## Global Constraints

- Colours: background `#FFFFFF`, text `#111111`, muted `#6B6B6B`, accent `#2563EB` (buttons, links, small highlights only), hairline `#EEEEEE` (scrolled nav border only), placeholder `#F2F2F2` (frame before its poster loads). Overlays and shadows may use `rgba()` of `0,0,0`, `17,17,17` or `255,255,255`.
- Font: Inter via `https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap`; weights 400, 600, 700 only.
- Type: name 64px/700, line-height 1.05 (40px below 600px); `h2` 36px/600, line-height 1.15; card titles 20px/600; labels 12px/600, uppercase, letter-spacing 0.15em, muted; body, nav links and buttons 16px/400, line-height 1.5; descriptions 14px/400, muted; hero tagline 20px/400. Nav brand 600; nav links muted, the active and hovered link `#111111`.
- Layout: max content width 1120px; side padding 24px (20px below 600px); about 128px between sections (88px below 600px); no dividers or decorations. Nav 64px tall and sticky, with a hamburger panel below 768px; `html { scroll-padding-top: 64px }` so nav links land below the bar.
- Hero: text left, photo right (up to 420px wide), both vertically centred. At 768px and up it fills the first screen: `min-height: min(calc(100svh - 64px), 900px)` (the cap stops very tall monitors, and tall screenshot windows, from stretching it). Below 768px it stacks, text first, photo up to 320px wide. The photo keeps its grey backdrop inside 16px corners.
- Work: one grid per group; 1 column, 2 at `min-width: 600px`, 4 at `min-width: 1024px`; frames 9:16 with 12px corners, poster and preview `object-fit: cover`; card title 16px below the frame, description 4px below the title.
- Motion: only `transform` and `opacity` are transitioned; durations only through the tokens `--dur-fast: 400ms`, `--dur: 600ms`, `--dur-slow: 700ms`, `--dur-swap: 500ms` (rotating phrase), `--dur-press: 150ms` (button press); easing `--ease: cubic-bezier(0.2, 0.7, 0.2, 1)`; scroll animations play once.
- **Motion switch (plan decision):** the `anim` class on `<html>` is the only switch. Every `transition`, every hidden starting state, every motion-only transform and `scroll-behavior: smooth` sit under `.anim`. The inline head script adds `anim` unless reduced motion is preferred; `?motion=on` / `?motion=off` in the URL overrides the preference. Reason: this PC has Windows animations turned off, so every local browser reports reduced motion, and the override lets tests and previews exercise both paths. This replaces spec §9's CSS block that zeroes durations and smooth scrolling: with no transition or smooth scrolling outside `.anim` there is nothing to zero, and a `prefers-reduced-motion` query in the CSS would make `?motion=on` useless here. So the CSS contains no `prefers-reduced-motion` query.
- Copy: exactly as spec §6, with straight apostrophes ("I'm", "Let's"). Labels are typed in normal case ("UGC Ads", "AI Video Editor", "Services") and uppercased by CSS.
- No frameworks, libraries or build step. Every internal URL is relative. Site address: `https://leufard3377-netizen.github.io/portfolio/`.
- Videos: H.264 High + AAC 128 kbit/s, at most 1080px tall, under 8,000,000 bytes, `+faststart`; posters are JPGs of the 1.0 s frame.
- Git: `raw/`, `.claude/`, `review/`, `__pycache__/` are ignored; nothing over 50 MB is tracked; commits stay local until Ford OKs the push (Task 9). Every commit message ends with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Python: run with `PYTHONUTF8=1`; every file read or write passes `encoding="utf-8"`.

## Review Focus

1. Browser refuses autoplay with sound (Safari/iOS, or no user gesture) → the lightbox still shows the player with controls and no uncaught error. Test: Task 6, "lightbox: refused autoplay leaves a usable player and no errors".
2. `main.js` slow or missing → within 3 s every section is visible, and a late `main.js` never hides anything again. Tests: Task 4, both "failsafe:" tests.
3. Closing the lightbox and at once opening another card → ends open on the new video, not hidden by the old close. Test: Task 6, "lightbox: closing then quickly opening another card ends open on the new video".
4. Mouse sweeping across the grid → nothing loads for a pass under 120 ms; only one preview plays. Tests: Task 6, the "preview:" tests about intent and one-at-a-time.
5. Window resized across 768px with the phone menu open (tablet rotation) → menu resets, underline realigns. Test: Task 4, "resizing to desktop with the phone menu open…".

## Files

```
index.html                    all content (Task 2); head icons and social tags (Task 7)
css/style.css                 all styles (Task 3)
js/main.js                    behaviour: core (Task 4), hero (Task 5), cards and lightbox (Task 6)
assets/img/photo.jpg, assets/img/posters/*.jpg, assets/video/*.mp4      Task 1
assets/img/og.jpg, favicon.svg, favicon-32.png, apple-touch-icon.png   Task 7
tools/prepare_media.py                                                 Task 1
tools/render_assets.py, tools/og-card.html                             Task 7
tests/test_media.py, tests/test_repo.py                                Task 1
tests/htmlkit.py, tests/test_site.py                                   Task 2 (+ Task 7)
tests/test_css.py                                                      Task 3
tests/browser/run.html, harness.js, stripped.html, tests.js            Task 4 (+ Tasks 5, 6)
.gitignore, .nojekyll, .claude/launch.json (ignored)                   Task 1
README.md                                                              Task 8
```

---

### Task 1: Scaffold, git and media pipeline

**Files:**
- Move: the 14 originals in the project root → `raw/`: `anime trailer.mp4`, `aurelle.mp4`, `brightday.mp4`, `coach-wally-salmon_video_2026-11-24_v01.mp4`, `eureka.mp4`, `hair peps.mp4`, `Leufard Vallega.png`, `motivational reel.mp4`, `podcast.mp4`, `real estate1.mp4`, `reel_estate2.mp4`, `reel_estate3.mp4`, `washweb.mp4`, `zunari.mp4`
- Create: `.gitignore`, `.nojekyll` (empty), `.claude/launch.json`, `tools/prepare_media.py`, `tests/test_media.py`, `tests/test_repo.py`
- Generated: `assets/video/<slug>.mp4` ×13, `assets/img/posters/<slug>.jpg` ×13, `assets/img/photo.jpg`

**Interfaces:**
- Produces, in `tools/prepare_media.py`:
  - `MEDIA: list[dict]` — 13 entries `{"slug", "source", "frame"}` in spec §10 order; `frame` is `"9:16"` or `"native"` (native only for `zunari`, `podcast-clips`).
  - `MAX_HEIGHT = 1080`, `SIZE_LIMIT = 8_000_000`, `TWO_PASS_TARGET = 7_600_000`
  - `even(x: float) -> int` — nearest even integer.
  - `geometry(width: int, height: int, frame: str) -> dict` — `{"crop": (w, h) | None, "size": (w, h)}`. 9:16: crop the excess side to the exact ratio (`even`), then scale to height `min(crop_h, MAX_HEIGHT)`, width `even(height * 9 / 16)`; no crop when `w * 16 == h * 9`. Native: no crop; height capped at `MAX_HEIGHT`, width `even(w * out_h / h)`. Never upscales.
  - `video_filter(geom: dict) -> str` — `"crop=W:H,scale=W:H,setsar=1"` or `"scale=W:H,setsar=1"`.
  - `two_pass_kbps(duration: float) -> int` — `int(TWO_PASS_TARGET * 8 / duration / 1000) - 128`.
  - `select(media: list[dict], only: list[str] | None) -> list[dict]` — all when `only` is falsy; `ValueError` naming an unknown slug.
  - `oversized(paths: list[Path]) -> list[Path]` — the paths whose file is `SIZE_LIMIT` bytes or larger.
  - `probe(path: Path) -> dict` — `{"width", "height", "duration", "vcodec", "acodec"}` (`acodec` and `duration` are `None` when absent; works on images).
  - `main(argv=None) -> int` — CLI `python tools/prepare_media.py [--only SLUG ...]`.
- Produces for Tasks 2, 6 and 7: `EXPECTED_SIZES` in `tests/test_media.py` (output size per slug); `probe`.

- [ ] **Step 1: Read the commit identity from GitHub**

Run: `"/c/Program Files/GitHub CLI/gh.exe" api user --jq '"\(.id)+\(.login)@users.noreply.github.com"'`
Expected: `360161662+leufard3377-netizen@users.noreply.github.com`

- [ ] **Step 2: Scaffold folders, move the originals, write config**

`mkdir -p raw assets/video assets/img/posters css js tools tests/browser .claude`, `mv` the 14 files above into `raw/` (quote the names with spaces), `touch .nojekyll`. `.gitignore`:
```
raw/
.claude/
review/
__pycache__/
```
`.claude/launch.json`:
```json
{ "version": "0.0.1", "configurations": [ { "name": "portfolio", "runtimeExecutable": "python", "runtimeArgs": ["-m", "http.server", "8000", "--bind", "127.0.0.1"], "port": 8000 } ] }
```
Then `git init -b main`, `git config user.name "Leufard Vallega"`, `git config user.email "360161662+leufard3377-netizen@users.noreply.github.com"` (repo-local).
Run: `ls raw | wc -l; git check-ignore raw/zunari.mp4`
Expected: `14` and `raw/zunari.mp4`

- [ ] **Step 3: Write the failing tests**

`tests/test_media.py`:
```python
import sys, tempfile, unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import prepare_media as pm

EXPECTED_SIZES = {
    "zunari": (720, 912), "brightday": (480, 854), "hair-peps": (608, 1080), "aurelle": (608, 1080),
    "real-estate-1": (608, 1080), "real-estate-2": (608, 1080), "real-estate-3": (608, 1080),
    "salmon-recipe": (608, 1080), "washweb": (608, 1080), "motivational-reel": (608, 1080),
    "podcast-clips": (720, 912), "eureka-app": (608, 1080), "anime-trailer": (608, 1080),
}

class GeometryTest(unittest.TestCase):
    def test_even_rounds_to_nearest_even(self):
        self.assertEqual([pm.even(853.33), pm.even(607.5), pm.even(702), pm.even(480.375)], [854, 608, 702, 480])
    def test_exact_9_16_scales_down_without_crop(self):
        self.assertEqual(pm.geometry(1080, 1920, "9:16"), {"crop": None, "size": (608, 1080)})
        self.assertEqual(pm.geometry(720, 1280, "9:16"), {"crop": None, "size": (608, 1080)})
    def test_too_wide_crops_width(self):
        self.assertEqual(pm.geometry(720, 1248, "9:16"), {"crop": (702, 1248), "size": (608, 1080)})
    def test_too_tall_crops_height_and_never_upscales(self):
        self.assertEqual(pm.geometry(480, 864, "9:16"), {"crop": (480, 854), "size": (480, 854)})
    def test_native_keeps_ratio_and_caps_height(self):
        self.assertEqual(pm.geometry(720, 912, "native"), {"crop": None, "size": (720, 912)})
        self.assertEqual(pm.geometry(1440, 1824, "native"), {"crop": None, "size": (852, 1080)})
    def test_video_filter(self):
        self.assertEqual(pm.video_filter({"crop": (702, 1248), "size": (608, 1080)}), "crop=702:1248,scale=608:1080,setsar=1")
        self.assertEqual(pm.video_filter({"crop": None, "size": (720, 912)}), "scale=720:912,setsar=1")
    def test_two_pass_bitrate_fits_7_6_mb(self):
        self.assertEqual(pm.two_pass_kbps(30.0), 1898)
        self.assertEqual(pm.two_pass_kbps(34.737), 1622)

class MappingTest(unittest.TestCase):
    def test_thirteen_slugs_in_spec_order(self):
        self.assertEqual([m["slug"] for m in pm.MEDIA], list(EXPECTED_SIZES))
    def test_every_source_is_in_raw(self):
        for m in pm.MEDIA:
            self.assertTrue((ROOT / "raw" / m["source"]).is_file(), m["source"])
    def test_only_zunari_and_podcast_keep_their_frame(self):
        self.assertEqual({m["slug"] for m in pm.MEDIA if m["frame"] == "native"}, {"zunari", "podcast-clips"})
    def test_select(self):
        self.assertEqual(len(pm.select(pm.MEDIA, None)), 13)
        self.assertEqual([m["slug"] for m in pm.select(pm.MEDIA, ["washweb"])], ["washweb"])
        with self.assertRaisesRegex(ValueError, "nope"):
            pm.select(pm.MEDIA, ["nope"])
    def test_oversized_flags_files_of_8_mb_and_up(self):
        with tempfile.TemporaryDirectory() as d:
            under, at = Path(d, "under.mp4"), Path(d, "at.mp4")
            for p, n in ((under, 7_999_999), (at, 8_000_000)):
                with open(p, "wb") as f:
                    f.truncate(n)
            self.assertEqual(pm.oversized([under, at]), [at])

class OutputTest(unittest.TestCase):
    def test_videos_meet_size_codec_and_dimensions(self):
        for slug, size in EXPECTED_SIZES.items():
            p = ROOT / "assets/video" / f"{slug}.mp4"
            self.assertTrue(p.is_file(), slug)
            self.assertLess(p.stat().st_size, 8_000_000, slug)
            info = pm.probe(p)
            self.assertEqual((info["width"], info["height"]), size, slug)
            self.assertEqual((info["vcodec"], info["acodec"]), ("h264", "aac"), slug)
    def test_videos_start_fast(self):
        for slug in EXPECTED_SIZES:
            head = (ROOT / "assets/video" / f"{slug}.mp4").read_bytes()[:2_000_000]
            moov, mdat = head.find(b"moov"), head.find(b"mdat")
            self.assertNotEqual(moov, -1, slug)
            self.assertTrue(mdat == -1 or moov < mdat, slug)
    def test_posters_match_their_video(self):
        for slug, size in EXPECTED_SIZES.items():
            info = pm.probe(ROOT / "assets/img/posters" / f"{slug}.jpg")
            self.assertEqual((info["width"], info["height"]), size, slug)
    def test_photo(self):
        info = pm.probe(ROOT / "assets/img/photo.jpg")
        self.assertEqual((info["width"], info["height"]), (448, 575))
```
`tests/test_repo.py`:
```python
import subprocess, unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
def git(*args): return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)

class RepoTest(unittest.TestCase):
    def test_originals_and_local_config_are_ignored(self):
        for p in ("raw/zunari.mp4", ".claude/launch.json", "review/x.png"):
            self.assertEqual(git("check-ignore", "-q", p).returncode, 0, p)
    def test_pages_skips_jekyll(self):
        self.assertTrue((ROOT / ".nojekyll").is_file())
    def test_no_tracked_file_is_raw_or_over_50_mb(self):
        for name in git("ls-files", "-z").stdout.split("\0"):
            if name:
                self.assertFalse(name.startswith("raw/"), name)
                self.assertLess((ROOT / name).stat().st_size, 50 * 1024 * 1024, name)
```

- [ ] **Step 4: Run the tests to see them fail**

Run: `PYTHONUTF8=1 python -m unittest discover -s tests -v`
Expected: `test_media` errors with `ModuleNotFoundError: No module named 'prepare_media'`; the 3 `test_repo` tests pass.

- [ ] **Step 5: Implement `tools/prepare_media.py`**

Signatures as in Interfaces. Encode per spec §10: `ffmpeg -y -i SRC -vf FILTER -c:v libx264 -profile:v high -preset slow -crf 23 -maxrate 1800k -bufsize 3600k -pix_fmt yuv420p -c:a aac -b:a 128k -ac 2 -movflags +faststart DST`. If `DST` is oversized: two-pass at `two_pass_kbps(duration)` (`-pass 1 -an -f null -`, then `-pass 2` with audio; `-passlogfile` in a temp dir). Poster: `ffmpeg -y -ss 1.0 -i DST -frames:v 1 -q:v 3 POSTER`. Photo: `ffmpeg -y -i "raw/Leufard Vallega.png" -q:v 2 assets/img/photo.jpg`. Paths from `ROOT = Path(__file__).resolve().parents[1]`. `main` prints `slug  WxH  N.NN MB` per video, then names every file `oversized` reports and returns 1 if there is any (spec §10: fail loudly), else 0.

- [ ] **Step 6: Run the unit tests**

Run: `PYTHONUTF8=1 python -m unittest discover -s tests -p "test_media.py" -k Geometry -k Mapping -v`
Expected: 12 tests, `OK`.

- [ ] **Step 7: Encode everything** (about 5–10 minutes; run it in the background)

Run: `python tools/prepare_media.py`
Expected: 13 lines like `zunari  720x912  4.12 MB`, every size below 8.00, exit code 0.

- [ ] **Step 8: Look at three posters** (`zunari`, `real-estate-1`, `eureka-app`) with the image viewer. Expected: clean frames, the same as the 1-second contact sheet from planning.

- [ ] **Step 9: Run all tests**

Run: `PYTHONUTF8=1 python -m unittest discover -s tests -v`
Expected: `OK` (19 tests).

- [ ] **Step 10: Commit**

`git add .gitignore .nojekyll tools tests docs assets && git commit -m "feat: media pipeline, compressed videos and posters" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`

---

### Task 2: Page markup and copy

**Files:**
- Create: `index.html`, `tests/htmlkit.py`, `tests/test_site.py`; placeholder `css/style.css` and `js/main.js` (one comment line each, so the references resolve).

**Interfaces:**
- Consumes: `EXPECTED_SIZES` (Task 1); paths `assets/video/<slug>.mp4`, `assets/img/posters/<slug>.jpg`, `assets/img/photo.jpg`.
- Produces — the DOM contract Tasks 3–6 rely on, in document order:
  - `<html lang="en">`; classes on it: `js`, `anim` (inline script), `is-locked` (Task 6).
  - `div.progress[aria-hidden=true] > div.progress__bar`; `a.skip-link[href="#main"]` "Skip to content".
  - `header.nav > div.nav__inner.container >` `a.nav__brand[href="#home"]` "Leufard Vallega" + `button.nav__toggle[type=button][aria-expanded=false][aria-controls=nav-menu][aria-label=Menu] > span.nav__toggle-bar ×2` + `nav.nav__menu#nav-menu[aria-label=Main] > (ul.nav__links > li > a.nav__link ×4) + span.nav__indicator[aria-hidden=true]`. `.nav__menu` is the positioned ancestor of both the links and the indicator.
  - `main#main` holding `section.hero#home`, `section.section.about#about`, `section.section.work#work`, `section.section.contact#contact`; then `footer.footer > div.container > p`; then `div.lightbox#lightbox[hidden]`.
  - Hero: `div.hero__inner.container > div.hero__text + div.hero__media`; `h1.hero__name > span.hero__word > span.hero__word-inner` ×2 ("Leufard", "Vallega", a space between them); `p.label.hero__label` "AI Video Editor"; `p.hero__tagline`; `div.hero__actions > a.btn.btn--primary.btn--arrow[href="#work"] + a.btn.btn--outline[href="#contact"]`; `img.hero__photo`.
  - About: `h2.section__title.reveal`, `p.about__body.reveal`, `h3.label.reveal` "Services", `ul.services > li.services__item ×5`.
  - Work: `h2.section__title.reveal`, `p.section__subtitle.reveal`, then `div.work__group ×4 > h3.label.reveal + ul.grid > li.card.reveal`. Card: `a.card__media[href][data-title][data-videos][data-w][data-h][aria-label] > img.card__poster + video.card__video + span.card__pill (+ span.card__tag)`, then `h4.card__title`, `p.card__desc`.
  - Contact: `h2.section__title.contact__title.reveal > span.contact__underline` "Let's work together."; `p.contact__line.reveal > a[href^=mailto]`; `p.contact__line.reveal > a[href^="https://www.onlinejobs.ph"]`; `p.contact__cta.reveal > a.btn.btn--primary[href^=mailto]` "Email Me".
  - Lightbox: `div.lightbox__backdrop[data-close]` + `div.lightbox__dialog[role=dialog][aria-modal=true][aria-labelledby=lightbox-title]` whose element children are, in order: `p.sr-only#lightbox-title`, `button.lightbox__close`, `video.lightbox__video[controls][playsinline]`, `button.lightbox__prev[hidden]`, `button.lightbox__next[hidden]`, `p.lightbox__count[aria-live=polite][hidden]`.
- `tests/htmlkit.py`: `parse_html(path: Path) -> Node`; `find_all(node, tag=None, cls=None, id=None) -> list[Node]` (descendants in document order; `cls` matches one class token); `Node.tag`, `Node.attrs: dict[str, str]` (valueless attributes → `""`), `Node.parent`, `Node.elements() -> list[Node]` (element children), `Node.text() -> str` (descendant text, entities decoded, whitespace collapsed and stripped, skipping `script`/`style` unless called on one).

- [ ] **Step 1: Write the failing tests** — `tests/test_site.py`:

```python
import re, sys, unittest
from pathlib import Path
from urllib.parse import urlparse
sys.path.insert(0, str(Path(__file__).resolve().parent))
from htmlkit import parse_html, find_all
from test_media import EXPECTED_SIZES

ROOT = Path(__file__).resolve().parents[1]
GROUPS = [
    ("UGC Ads", [
        ("Zunari", "AI-generated UGC ad for a fresh orange juice brand.", ["zunari"]),
        ("Brightday", "Morning-routine UGC ad.", ["brightday"]),
        ("Hair Peps", "Creator-style UGC ad for a hair care product.", ["hair-peps"]),
        ("Aurelle", "UGC ad for the Aurelle product diffuser.", ["aurelle"])]),
    ("Social Reels", [
        ("Real Estate Reel", "Property showcase reels.", ["real-estate-1", "real-estate-2", "real-estate-3"]),
        ("Salmon Recipe", "One-pan, 35-minute cooking reel.", ["salmon-recipe"]),
        ("WashWeb", "Car detailing reel with bold captions.", ["washweb"])]),
    ("Captioned Shorts", [
        ("Motivational Reel", "Psychology-driven edit with dynamic captions.", ["motivational-reel"]),
        ("Podcast Clips", "Podcast highlights cut for vertical scrolling.", ["podcast-clips"])]),
    ("Animation & Trailers", [
        ("Eureka App", "3D animated video sales letter for a rewards app.", ["eureka-app"]),
        ("Anime Trailer", "Cinematic AI trailer using camera control and Omni reference.", ["anime-trailer"])]),
]
COPY = [
    "Leufard Vallega", "AI Video Editor", "Short-form videos that stop the scroll.", "tell a story", "sell", "connect",
    "View Work", "Contact", "Your Vision, Creatively Brought to Life",
    "I'm Ford, an AI video editor. I turn ideas into short-form videos — UGC ads, reels, VSLs and trailers — built to grab attention and keep it.",
    "Services", "Selected Work", "A few recent projects.", "Let's work together.", "leufard3377@gmail.com",
    "OnlineJobs.ph profile", "Email Me", "© 2026 Leufard Vallega",
]
SERVICES = ["AI UGC Ads", "Social Reels", "Captioned Shorts", "3D Animation VSLs", "AI Trailers"]
DESCRIPTION = ("Leufard Vallega (Ford) is an AI video editor making short-form videos that stop the scroll: "
               "AI UGC ads, social reels, captioned shorts, 3D animation VSLs and AI trailers.")

def meta_map(doc):
    return {m.attrs.get("name") or m.attrs.get("property"): m.attrs.get("content") for m in find_all(doc, "meta")}

class SiteTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.doc = parse_html(ROOT / "index.html")
        cls.text = find_all(cls.doc, "body")[0].text()

    def test_exact_copy_is_on_the_page(self):
        for s in COPY:
            self.assertIn(s, self.text)
        self.assertEqual([li.text() for li in find_all(self.doc, "li", cls="services__item")], SERVICES)

    def test_landmarks_and_nav(self):
        skip = find_all(self.doc, "a", cls="skip-link")[0]
        self.assertEqual((skip.attrs["href"], skip.text()), ("#main", "Skip to content"))
        self.assertEqual([len(find_all(self.doc, t)) for t in ("header", "main", "footer")], [1, 1, 1])
        self.assertEqual(find_all(self.doc, "main")[0].attrs.get("id"), "main")
        self.assertEqual([s.attrs["id"] for s in find_all(self.doc, "section")], ["home", "about", "work", "contact"])
        navs = find_all(self.doc, "nav")
        self.assertEqual([(n.attrs.get("id"), n.attrs.get("aria-label")) for n in navs], [("nav-menu", "Main")])
        self.assertEqual([(a.attrs["href"], a.text()) for a in find_all(navs[0], "a", cls="nav__link")],
                         [("#home", "Home"), ("#about", "About"), ("#work", "Work"), ("#contact", "Contact")])
        brand = find_all(self.doc, "a", cls="nav__brand")[0]
        self.assertEqual((brand.attrs["href"], brand.text()), ("#home", "Leufard Vallega"))
        toggle = find_all(self.doc, "button", cls="nav__toggle")[0]
        self.assertEqual((toggle.attrs["aria-controls"], toggle.attrs["aria-expanded"]), ("nav-menu", "false"))

    def test_heading_outline(self):
        self.assertEqual([h.text() for h in find_all(self.doc, "h1")], ["Leufard Vallega"])
        self.assertEqual([h.text() for h in find_all(self.doc, "h2")],
                         ["Your Vision, Creatively Brought to Life", "Selected Work", "Let's work together."])
        self.assertEqual([h.text() for h in find_all(self.doc, "h3")], ["Services"] + [g for g, _ in GROUPS])
        self.assertEqual([h.text() for h in find_all(self.doc, "h4")], [t for _, cs in GROUPS for t, _, _ in cs])

    def test_reveal_targets(self):
        targets = (find_all(self.doc, "h2") + find_all(self.doc, "h3") + find_all(self.doc, "li", cls="card")
                   + find_all(self.doc, "p", cls="section__subtitle") + find_all(self.doc, "p", cls="about__body")
                   + find_all(self.doc, "p", cls="contact__line") + find_all(self.doc, "p", cls="contact__cta"))
        self.assertEqual(len(targets), 3 + 5 + 11 + 1 + 1 + 2 + 1)
        for n in targets:
            self.assertIn("reveal", n.attrs.get("class", "").split(), f"{n.tag}: {n.text()[:30]}")

    def test_work_groups_and_cards(self):
        groups = find_all(self.doc, "div", cls="work__group")
        self.assertEqual(len(groups), 4)
        for group, (label, cards) in zip(groups, GROUPS):
            self.assertEqual(find_all(group, "h3")[0].text(), label)
            items = find_all(group, "li", cls="card")
            self.assertEqual(len(items), len(cards), label)
            for li, (title, desc, slugs) in zip(items, cards):
                a = find_all(li, "a", cls="card__media")[0]
                videos = [f"assets/video/{s}.mp4" for s in slugs]
                w, h = EXPECTED_SIZES[slugs[0]]
                self.assertEqual(a.attrs["href"], videos[0])
                self.assertEqual(a.attrs["data-videos"].split(), videos)
                self.assertEqual(a.attrs["data-title"], title)
                self.assertEqual((a.attrs["data-w"], a.attrs["data-h"]), (str(w), str(h)))
                self.assertEqual(a.attrs["aria-label"],
                                 f"Play {title} videos ({len(slugs)})" if len(slugs) > 1 else f"Play {title} video")
                img = find_all(a, "img", cls="card__poster")[0]
                self.assertEqual((img.attrs["src"], img.attrs["alt"]),
                                 (f"assets/img/posters/{slugs[0]}.jpg", f"Still from the {title} video"))
                self.assertEqual((img.attrs["width"], img.attrs["height"], img.attrs.get("loading")), (str(w), str(h), "lazy"))
                v = find_all(a, "video", cls="card__video")[0]
                self.assertEqual(v.attrs.get("preload"), "none")
                self.assertNotIn("src", v.attrs)
                for flag in ("muted", "loop", "playsinline"):
                    self.assertIn(flag, v.attrs)
                self.assertIn("Play", find_all(a, cls="card__pill")[0].text())
                self.assertEqual([t.text() for t in find_all(a, cls="card__tag")], ["3 videos"] if len(slugs) > 1 else [])
                self.assertEqual(find_all(li, "h4", cls="card__title")[0].text(), title)
                self.assertEqual(find_all(li, "p", cls="card__desc")[0].text(), desc)

    def test_rotating_tagline(self):
        items = find_all(self.doc, "span", cls="rotator__item")
        self.assertEqual([find_all(i, cls="accent")[0].text() for i in items], ["stop the scroll", "tell a story", "sell", "connect"])
        self.assertTrue(all(i.text().endswith(".") for i in items))
        self.assertEqual(["is-active" in i.attrs.get("class", "").split() for i in items], [True, False, False, False])
        self.assertEqual(find_all(self.doc, "span", cls="hero__line")[0].attrs.get("aria-hidden"), "true")
        tagline = find_all(self.doc, "p", cls="hero__tagline")[0]
        self.assertEqual(find_all(tagline, cls="sr-only")[0].text(), "Short-form videos that stop the scroll.")

    def test_images_have_alt_and_size(self):
        for img in find_all(self.doc, "img"):
            self.assertTrue(img.attrs.get("alt"), img.attrs.get("src"))
            self.assertTrue(img.attrs.get("width") and img.attrs.get("height"), img.attrs.get("src"))

    def test_local_references_exist(self):
        for n in find_all(self.doc):
            refs = [n.attrs.get("src"), n.attrs.get("href")] + n.attrs.get("data-videos", "").split()
            for r in refs:
                if r and not re.match(r"^(https?:|mailto:|#)", r):
                    self.assertTrue((ROOT / r).is_file(), r)

    def test_external_hosts_are_known(self):
        allowed = {"fonts.googleapis.com", "fonts.gstatic.com", "www.onlinejobs.ph", "leufard3377-netizen.github.io"}
        for n in find_all(self.doc):
            for r in (n.attrs.get("src"), n.attrs.get("href")):
                if r and r.startswith("http"):
                    self.assertIn(urlparse(r).hostname, allowed, r)

    def test_scripts(self):
        scripts = find_all(self.doc, "script")
        self.assertEqual(len(scripts), 2)
        inline, ext = scripts
        head = inline.parent
        self.assertEqual(head.tag, "head")
        self.assertNotIn("src", inline.attrs)
        for needle in ("motion=off", "motion=on", "prefers-reduced-motion: reduce", "__lv", "3000", "'anim'", "'js'"):
            self.assertIn(needle, inline.text())
        kids = head.elements()
        sheets = [kids.index(k) for k in kids if k.tag == "link" and k.attrs.get("rel") == "stylesheet"]
        self.assertLess(kids.index(inline), min(sheets), "the inline script runs before any stylesheet")
        self.assertEqual(ext.attrs.get("src"), "js/main.js")
        self.assertIn("defer", ext.attrs)

    def test_contact(self):
        anchors = find_all(self.doc, "a")
        mail = [a.text() for a in anchors if a.attrs.get("href") == "mailto:leufard3377@gmail.com"]
        self.assertEqual(sorted(mail), ["Email Me", "leufard3377@gmail.com"])
        oj = [a for a in anchors if a.attrs.get("href") == "https://www.onlinejobs.ph/jobseekers/info/2432440"][0]
        self.assertEqual(oj.attrs.get("target"), "_blank")
        self.assertIn("noopener", oj.attrs.get("rel", ""))
        self.assertTrue(oj.text().startswith("OnlineJobs.ph profile"))

    def test_lightbox_markup(self):
        lb = find_all(self.doc, id="lightbox")[0]
        self.assertIn("hidden", lb.attrs)
        dialog = find_all(lb, cls="lightbox__dialog")[0]
        self.assertEqual((dialog.attrs.get("role"), dialog.attrs.get("aria-modal"), dialog.attrs.get("aria-labelledby")),
                         ("dialog", "true", "lightbox-title"))
        self.assertEqual([e.attrs.get("id") or e.attrs["class"].split()[0] for e in dialog.elements()],
                         ["lightbox-title", "lightbox__close", "lightbox__video", "lightbox__prev", "lightbox__next", "lightbox__count"])
        video = find_all(lb, "video")[0]
        self.assertIn("controls", video.attrs)
        self.assertIn("playsinline", video.attrs)
        for cls in ("lightbox__prev", "lightbox__next", "lightbox__count"):
            self.assertIn("hidden", find_all(lb, cls=cls)[0].attrs)

    def test_head_basics(self):
        self.assertEqual(find_all(self.doc, "html")[0].attrs.get("lang"), "en")
        self.assertEqual(find_all(self.doc, "title")[0].text(), "Leufard Vallega — AI Video Editor")
        meta = meta_map(self.doc)
        self.assertEqual(meta["description"], DESCRIPTION)
        self.assertEqual(meta["viewport"], "width=device-width, initial-scale=1")
        hrefs = [l.attrs.get("href") for l in find_all(self.doc, "link")]
        self.assertIn("https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap", hrefs)
        self.assertIn("css/style.css", hrefs)
```

- [ ] **Step 2: Run to see it fail**

Run: `PYTHONUTF8=1 python -m unittest discover -s tests -p "test_site.py" -v`
Expected: error — `ModuleNotFoundError: No module named 'htmlkit'`.

- [ ] **Step 3: Implement `tests/htmlkit.py`** on `html.parser.HTMLParser` (`convert_charrefs=True`); void elements `area base br col embed hr img input link meta source track wbr` never take children.

- [ ] **Step 4: Write `index.html`** following the DOM contract and spec §6. Fixed pieces:

Head, in this order: `meta charset="utf-8"`; viewport `width=device-width, initial-scale=1`; `<title>`; meta description (`DESCRIPTION` above); `meta name="theme-color" content="#ffffff"`; the inline script (before any stylesheet, so it never waits for CSS); preconnects to `https://fonts.googleapis.com` and `https://fonts.gstatic.com` (`crossorigin`); the Inter stylesheet; `css/style.css`; `<script src="js/main.js" defer></script>`. Inline script, exactly:
```html
<script>
  (function (w, d) {
    var r = d.documentElement, q = w.location.search;
    var reduce = /[?&]motion=off(&|$)/.test(q) ||
      (!/[?&]motion=on(&|$)/.test(q) && !!w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches);
    r.classList.add('js');
    if (!reduce) r.classList.add('anim');
    w.setTimeout(function () {
      if (!w.__lv) { r.classList.remove('js'); r.classList.remove('anim'); }
    }, 3000);
  })(window, document);
</script>
```
Card pattern (Zunari; the other cards differ only by values from `GROUPS` and `EXPECTED_SIZES`):
```html
<li class="card reveal">
  <a class="card__media" href="assets/video/zunari.mp4" data-title="Zunari" data-videos="assets/video/zunari.mp4"
     data-w="720" data-h="912" aria-label="Play Zunari video">
    <img class="card__poster" src="assets/img/posters/zunari.jpg" alt="Still from the Zunari video"
         width="720" height="912" loading="lazy" decoding="async">
    <video class="card__video" muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video>
    <span class="card__pill" aria-hidden="true">&#9654;&#xFE0E; Play</span>
  </a>
  <h4 class="card__title">Zunari</h4>
  <p class="card__desc">AI-generated UGC ad for a fresh orange juice brand.</p>
</li>
```
Real Estate: `data-videos` lists the three paths, space-separated; `aria-label="Play Real Estate Reel videos (3)"`; plus `<span class="card__tag" aria-hidden="true">3 videos</span>` inside the link. Tagline:
```html
<p class="hero__tagline">
  <span class="sr-only">Short-form videos that stop the scroll.</span>
  <span class="hero__line" aria-hidden="true">Short-form videos that <span class="rotator"><span class="rotator__item is-active"><span class="accent">stop the scroll</span>.</span><span class="rotator__item"><span class="accent">tell a story</span>.</span><span class="rotator__item"><span class="accent">sell</span>.</span><span class="rotator__item"><span class="accent">connect</span>.</span></span></span>
</p>
```
Buttons: "View Work" = `<span class="btn__label">View Work</span><span class="btn__arrow" aria-hidden="true">→</span>`; "Contact" = `<span class="btn__fill" aria-hidden="true"></span><span class="btn__label">Contact</span><span class="btn__label btn__label--invert" aria-hidden="true">Contact</span>`; "Email Me" = primary, label only. The OnlineJobs link ends with `<span class="sr-only"> (opens in a new tab)</span>`. Hero photo: `src="assets/img/photo.jpg" alt="Portrait of Leufard Vallega" width="448" height="575" fetchpriority="high"`. Lightbox buttons are `type="button"` with inline SVG icons (`aria-hidden="true" focusable="false"`) and `aria-label`s "Close video", "Previous video", "Next video".

- [ ] **Step 5: Run the tests**

Run: `PYTHONUTF8=1 python -m unittest discover -s tests -v`
Expected: `OK` (32 tests: Task 1's 19 + 13 site tests).

- [ ] **Step 6: Commit** — `git add index.html css js tests && git commit -m "feat: page markup with exact copy" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`

---

### Task 3: Styles

**Files:**
- Modify: `css/style.css` (was a placeholder)
- Create: `tests/test_css.py`

**Interfaces:**
- Consumes: the DOM contract (Task 2).
- Produces the state classes Tasks 4–6 toggle, and what each shows:
  - `.reveal` → `.is-visible`: fades up 24px over `--dur`, `transition-delay: var(--delay, 0ms)`. `.services` → `.is-visible`: items fade in, each reading `--delay`. `.contact__title.is-visible` draws `.contact__underline::after` (2px accent, `transform-origin: 0 50%`, `scaleX(0)` → `scaleX(1)` over `--dur-slow`, 300ms delay).
  - `.hero` → `.is-loaded`: the intro, with `transition-delay` words `0ms`/`100ms`, label `500ms`, tagline `580ms`, actions `660ms`, photo `100ms`. Starting states: word inners `translateY(100%)` inside an `overflow: hidden` word (room below for the g in "Vallega"); label, tagline, actions `opacity: 0` and `translateY(16px)`; photo `opacity: 0` and `scale(1.04)`.
  - `.rotator__item` → `.is-active` / `.is-leaving`: all items share one grid cell; incoming slides up from below and fades in, outgoing slides up and fades out, over `--dur-swap`.
  - `.nav` → `.is-scrolled`: `.nav::before` is the backdrop (white at about 85%, `backdrop-filter: blur(12px)`, 1px hairline bottom border), opacity 0 → 1 over `--dur-fast`. `.nav` → `.is-open`: the phone panel; below 768px `.js .nav__menu` is `opacity: 0; visibility: hidden` (visibility is never transitioned, so closing is instant). `.nav__link.is-active`: `#111111`. `.nav__indicator`: absolute in `.nav__menu`, `left: 0`, `width: 100px`, `height: 2px`, accent, `transform-origin: 0 50%`, opacity 0 until `.is-ready`; JS writes its `transform`.
  - `.card` → `.is-previewing`: the video fades in over the poster.
  - `.lightbox` → `.is-open`: backdrop fades in; dialog scales 0.96 → 1 and fades in, over `--dur-fast`. The video box is sized from `--rw`/`--rh`, set on `.lightbox` by JS. `html.is-locked`: `overflow: hidden`, and `body { padding-right: var(--scrollbar, 0px) }`.
  - `.progress__bar`: 2px accent, fixed at the very top, `transform-origin: 0 50%`, no transition (JS writes its transform every frame).
- Gating: hidden starting states and every transition sit under `.anim`. End states that carry information — Play pill shown, primary-button overlay, arrow, outline fill, inverted label — also apply without `.anim`, so reduced motion gets them instantly. Card lift, poster scale and button press exist only under `.anim`. Hover effects sit in `@media (hover: hover) and (pointer: fine)`; outside it the Play pill is always shown.

- [ ] **Step 1: Write the failing tests** — `tests/test_css.py`. `parse_css(text) -> list[Rule]` (written in Step 3, at the top of this file): strips comments; returns one `Rule(media, selectors, decls)` per style rule in source order; `media` is the `@media` prelude with whitespace collapsed (for example `"(max-width: 599px)"`), `None` outside a media block; one level of `@media` nesting; `selectors` split at top-level commas and stripped; `decls` are `(property, value)` pairs with the property lowercased and the value stripped.

```python
import re, unittest
from collections import namedtuple
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
Rule = namedtuple("Rule", "media selectors decls")
ANIM = re.compile(r"^(html)?\.anim\b")
HOVER = "(hover: hover) and (pointer: fine)"

def parse_css(text: str) -> list: ...   # Step 3

def layers(value: str) -> list:
    """Split a comma list at top-level commas only, so 'var(--delay, 0ms)' stays whole."""
    return [p.strip() for p in re.split(r",(?![^(]*\))", value)]

class CssTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.text = (ROOT / "css/style.css").read_text(encoding="utf-8")
        cls.rules = parse_css(cls.text)
    def decls(self, prop):
        return [(r, v) for r in self.rules for p, v in r.decls if p == prop]
    def value(self, selector, prop, media=None):
        found = [v for r in self.rules if r.media == media and selector in r.selectors for p, v in r.decls if p == prop]
        self.assertTrue(found, f"{selector} {{{prop}}} in {media}")
        return found[-1]

    def test_tokens(self):
        want = {"--ease": "cubic-bezier(0.2, 0.7, 0.2, 1)", "--dur-fast": "400ms", "--dur": "600ms", "--dur-slow": "700ms",
                "--dur-swap": "500ms", "--dur-press": "150ms", "--max": "1120px", "--bg": "#ffffff", "--text": "#111111",
                "--muted": "#6b6b6b", "--accent": "#2563eb", "--hairline": "#eeeeee", "--placeholder": "#f2f2f2"}
        for name, v in want.items():
            self.assertEqual(self.value(":root", name).lower(), v, name)

    def test_only_transform_and_opacity_are_transitioned(self):
        for r, v in self.decls("transition") + self.decls("transition-property"):
            for part in layers(v):
                self.assertIn(part.split()[0], ("transform", "opacity", "none"), f"{r.selectors}: {v}")

    def test_transition_durations_use_tokens(self):
        for r, v in self.decls("transition"):
            for part in layers(v):
                t = part.split()
                if t[0] != "none":
                    self.assertRegex(t[1], r"^var\(--dur(-fast|-slow|-swap|-press)?\)$", f"{r.selectors}: {v}")

    def test_all_motion_sits_behind_the_anim_switch(self):
        for r, _ in self.decls("transition") + self.decls("scroll-behavior"):
            for s in r.selectors:
                self.assertRegex(s, ANIM)

    def test_anim_class_is_the_only_motion_switch(self):
        self.assertNotIn("prefers-reduced-motion", self.text)

    def test_no_keyframe_animations(self):
        self.assertNotIn("@keyframes", self.text)
        self.assertEqual(self.decls("animation"), [])

    def test_lift_scale_and_press_only_with_motion(self):
        for r, _ in self.decls("transform"):
            for s in r.selectors:
                if ":active" in s or ("card" in s and ":hover" in s):
                    self.assertRegex(s, ANIM, s)

    def test_content_is_never_hidden_without_js(self):
        allowed = ("card__video", "card__pill", "rotator__item", "nav__indicator", "btn__arrow", "btn__label--invert",
                   "nav__menu", "lightbox", "::before", "::after")
        for r, v in self.decls("opacity"):
            if v.strip() == "0":
                for s in r.selectors:
                    self.assertTrue(ANIM.match(s) or any(a in s for a in allowed), f"hidden without JS: {s}")

    def test_play_pill_hides_only_on_mouse_devices(self):
        for r, v in self.decls("opacity"):
            if v.strip() == "0" and any("card__pill" in s for s in r.selectors):
                self.assertEqual(r.media, HOVER, r.selectors)

    def test_font_weights(self):
        for r, v in self.decls("font-weight"):
            self.assertIn(v, ("400", "600", "700"), r.selectors)

    def test_type_scale(self):
        self.assertRegex(self.value("body", "font-family"), r"^['\"]?Inter\b")
        self.assertEqual((self.value("body", "font-size"), self.value("body", "line-height")), ("16px", "1.5"))
        self.assertEqual([self.value(".hero__name", p) for p in ("font-size", "font-weight", "line-height")], ["64px", "700", "1.05"])
        self.assertEqual(self.value(".hero__name", "font-size", "(max-width: 599px)"), "40px")
        self.assertEqual([self.value(".section__title", p) for p in ("font-size", "font-weight", "line-height")], ["36px", "600", "1.15"])
        self.assertEqual((self.value(".card__title", "font-size"), self.value(".card__title", "font-weight")), ("20px", "600"))
        self.assertEqual([self.value(".label", p) for p in ("font-size", "font-weight", "text-transform", "letter-spacing", "color")],
                         ["12px", "600", "uppercase", "0.15em", "var(--muted)"])
        self.assertEqual((self.value(".card__desc", "font-size"), self.value(".card__desc", "color")), ("14px", "var(--muted)"))
        self.assertEqual(self.value(".hero__tagline", "font-size"), "20px")

    def test_layout(self):
        self.assertEqual(self.value("html", "scroll-padding-top"), "64px")
        self.assertEqual(self.value(".container", "max-width"), "var(--max)")
        self.assertEqual(self.value(".grid", "grid-template-columns"), "1fr")
        self.assertEqual(self.value(".grid", "grid-template-columns", "(min-width: 600px)"), "repeat(2, minmax(0, 1fr))")
        self.assertEqual(self.value(".grid", "grid-template-columns", "(min-width: 1024px)"), "repeat(4, minmax(0, 1fr))")
        self.assertEqual(self.value(".card__media", "aspect-ratio"), "9 / 16")

    def test_focus_is_visible(self):
        focus = [r for r in self.rules if any(":focus-visible" in s for s in r.selectors)]
        self.assertTrue(focus)
        self.assertIn(("outline", "2px solid var(--accent)"), focus[0].decls)
        self.assertIn(("outline-offset", "3px"), focus[0].decls)

    def test_colours_come_from_the_palette(self):
        palette = {"#fff", "#ffffff", "#111", "#111111", "#6b6b6b", "#2563eb", "#eee", "#eeeeee", "#f2f2f2"}
        for c in re.findall(r"#[0-9a-fA-F]{3,8}\b", self.text):
            self.assertIn(c.lower(), palette)
        for args in re.findall(r"rgba?\(([^)]*)\)", self.text):
            rgb = tuple(int(x) for x in re.split(r"[\s,/]+", args.strip())[:3])
            self.assertIn(rgb, {(0, 0, 0), (17, 17, 17), (255, 255, 255)}, args)
```

- [ ] **Step 2: Run to see it fail** — `PYTHONUTF8=1 python -m unittest discover -s tests -p "test_css.py" -v` → errors (`parse_css` returns `None`).

- [ ] **Step 3: Implement `parse_css`, then write `css/style.css`** in this order: tokens and base; skip link (shown on focus); progress bar; nav (desktop; phone panel under the bar; without `.js` the links wrap in a row and the toggle is `display: none`); hero; about and services (dot separators via `.services__item + .services__item::before { content: "·" / "" }`); work groups and cards (the "3 videos" tag is a dark pill at the frame's top-left, styled like the Play pill at the bottom-left; only the frame lifts on hover, the text under it stays); buttons ("View Work": the arrow is hidden at rest and slides 4px into view while the label shifts slightly left; dark overlay on `::after`. "Contact": `.btn__fill` grows from the left and the white `.btn__label--invert` fades in over the label. Press: `scale(0.97)` over `--dur-press`); contact; footer; lightbox (backdrop `rgba(17, 17, 17, 0.9)`; video `aspect-ratio: var(--rw) / var(--rh)` and `height: min(calc(100dvh - 128px), calc((100vw - 32px) * var(--rh) / var(--rw)))`; close top-right, prev/next beside the video); focus styles; then the `.anim` block with the starting states and transitions above.

- [ ] **Step 4: Run the CSS tests** — same command → `OK` (14 tests).

- [ ] **Step 5: Visual check.** `preview_start` with name `portfolio`; open `http://localhost:8000/?motion=off` in the pane at 1440×900 and 390×844 (`resize_window`). Expected: matches spec §7 — two-column hero filling the first screen with the photo right (stacked on the phone), 4 cards per row (1 on the phone), labels uppercase, no overflow. At 1440 the Play pill shows only on hover; at 390 (the pane emulates a touch phone) it always shows.

- [ ] **Step 6: Commit** — `git add css tests/test_css.py && git commit -m "feat: styles" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`

---

### Task 4: Browser test harness and core behaviour

**Files:**
- Create: `tests/browser/run.html`, `tests/browser/harness.js`, `tests/browser/stripped.html`, `tests/browser/tests.js`
- Modify: `js/main.js`

**Interfaces:**
- Produces, `tests/browser/harness.js` (classic script, one global `T`):
  - `T.test(name, asyncFn)`; `T.run()` runs the tests in order (only names containing the `?grep=` value when given) and writes `PASS name` / `FAIL name — message` lines into `#results` (a thrown error or rejected promise is a FAIL with its message), ending with `DONE <p> passed, <f> failed`.
  - `T.assert(cond, msg)`; `T.eq(actual, expected, msg)` — arrays compare by `JSON.stringify`, anything else by `Object.is` (so two different elements never compare equal); `T.near(actual, expected, tolerance, msg)`.
  - `T.wait(ms)`; `T.frames(win, n = 2)` (n `requestAnimationFrame`s of that window); `T.waitFor(fn, timeoutMs = 3000, msg)` (polls every 25ms, rejects with `msg` on timeout); `T.scrollToY(win, y)` (`win.scrollTo({ top: y, behavior: 'instant' })`, then 2 frames and 50ms).
  - `T.openSite({ width = 1280, height = 800, motion = 'on', strip = null })` → `Promise<{ win, doc, frame }>`. Removes any earlier test iframe and adds one fixed at the top-left at that size. `strip: null` loads `/index.html?motion=<motion>` and resolves after its `load` event and 2 frames. `strip: 'scripts' | 'main'` loads `/tests/browser/stripped.html?strip=<strip>&motion=<motion>` and resolves once the written page has `#main` and `readyState === 'complete'`, then 2 frames.
- `tests/browser/stripped.html`: fetches `/index.html`, parses it with `DOMParser` (nothing runs), removes every `<script>` (`strip=scripts`) or only `script[src="js/main.js"]` (`strip=main`), inserts `<base href="/">` first in `<head>`, then `document.open()`, `document.write('<!DOCTYPE html>' + doc.documentElement.outerHTML)` (`outerHTML` drops the doctype, and without it the page renders in quirks mode), `document.close()`. Whatever script is left runs with this page's own `?motion=`. It doubles as the no-JS preview for people (`?strip=scripts`); fragment links resolve against `/` and leave the preview, so scroll instead.
- `tests/browser/run.html`: loads `harness.js` and `tests.js`, then calls `T.run()`; results go in `<main><pre id="results"></pre></main>`, a fixed panel on the right, above the iframe.
- Produces, `js/main.js` (one IIFE; its only global is `window.__lv = true`). It starts by adding `js` to `<html>` and reading `MOTION = root.classList.contains('anim')`; it never adds `anim`.
  - Scroll: passive `scroll` and `resize` listeners feed one rAF-batched `update()`: progress bar `transform = scaleX(p)` with `p = scrollY / max(1, scrollHeight - innerHeight)`; `.nav.is-scrolled` when `scrollY > 40`; the active section is the last one whose top is at or above 40% of the viewport height, or `#contact` when `scrollY + innerHeight >= scrollHeight - 2`.
  - Active link: `.is-active` and `aria-current="true"` on exactly one `.nav__link`; indicator `transform = translateX(<offsetLeft>px) scaleX(<offsetWidth / 100>)` and `.is-ready`; recomputed on resize and after `document.fonts.ready`.
  - Phone menu: the toggle flips `.nav.is-open` and `aria-expanded`; a link click closes it; `Escape` closes it and focuses the toggle; crossing to `min-width: 768px` (`matchMedia` change) closes it.
  - Reveal, only when `MOTION`: one IntersectionObserver (`threshold: 0.15`, `rootMargin: '0px 0px -10% 0px'`) over `.reveal` and `.services`. A `.card` gets `--delay: <column × 80>ms`, its column being its index in its grid modulo the grid's column count (`getComputedStyle(grid).gridTemplateColumns.split(' ').length`); `.services` items get `--delay: <i × 120>ms`; then `.is-visible`; then unobserve.

- [ ] **Step 1: Write the harness files** (`run.html`, `harness.js`, `stripped.html`) per Interfaces, and start `tests/browser/tests.js` with these helpers (no helper may be called `top`: it is a read-only global of every window, and redeclaring it is a SyntaxError):

```js
const $ = (doc, s) => doc.querySelector(s);
const $$ = (doc, s) => [...doc.querySelectorAll(s)];
const op = (win, el) => win.getComputedStyle(el).opacity;
const mtx = (win, el, pseudo) => new win.DOMMatrix(win.getComputedStyle(el, pseudo).transform);
const docY = (win, el) => el.getBoundingClientRect().top + win.scrollY;
const key = (win, doc, k, extra = {}) => doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra }));
const SHOWN = '.reveal, .hero__label, .hero__tagline, .hero__actions, .hero__photo';
```

- [ ] **Step 2: Write the failing core tests** (append to `tests.js`):

```js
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
T.test('no-JS: complete page, MP4 links, nav links in a row on phones', async () => {
  const { win, doc } = await T.openSite({ strip: 'scripts', width: 375 });
  const root = doc.documentElement;
  T.assert(!root.classList.contains('js'), 'no js class');
  const links = $$(doc, '.card__media');
  T.eq(links.length, 11, 'cards');
  for (const a of links) T.assert(/^assets\/video\/[a-z0-9-]+\.mp4$/.test(a.getAttribute('href')), 'mp4 href');
  for (const el of $$(doc, SHOWN)) T.eq(op(win, el), '1', 'visible: ' + el.className);
  T.eq(win.getComputedStyle($(doc, '.nav__toggle')).display, 'none', 'no hamburger');
  T.assert($(doc, '.nav__link[href="#contact"]').getBoundingClientRect().width > 0, 'links shown');
  T.eq(root.scrollWidth, root.clientWidth, 'no horizontal overflow');
});
T.test('nav: backdrop fades in after 40px of scrolling', async () => {
  const { win, doc } = await T.openSite();
  const nav = $(doc, '.nav'), backdrop = () => win.getComputedStyle(nav, '::before').opacity;
  await T.scrollToY(win, 41); T.assert(nav.classList.contains('is-scrolled'), 'at 41');
  await T.wait(500); T.eq(backdrop(), '1', 'backdrop shown');
  await T.scrollToY(win, 39); T.assert(!nav.classList.contains('is-scrolled'), 'at 39');
  await T.wait(500); T.eq(backdrop(), '0', 'backdrop hidden');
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
T.test('nav: Contact is active at the bottom of a tall window', async () => {
  const { win, doc } = await T.openSite({ height: 1200 });
  await T.scrollToY(win, doc.documentElement.scrollHeight);
  T.assert($(doc, '.nav__link[href="#contact"]').classList.contains('is-active'), 'contact active');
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
```

- [ ] **Step 3: Run to see them fail.** `preview_start` name `portfolio`; in the pane, `resize_window` 1440×1300, open `http://localhost:8000/tests/browser/run.html`, wait until the results end with `DONE`, read them with `get_page_text`.
Expected: `classes: motion=off…`, both `failsafe:` tests and `no-JS:` pass already (they rest on Tasks 2–3); the other 11 `FAIL`.

- [ ] **Step 4: Implement the core of `js/main.js`** per Interfaces.

- [ ] **Step 5: Run the harness again** → `DONE 15 passed, 0 failed`.

- [ ] **Step 6: Commit** — `git add js tests/browser && git commit -m "feat: nav, progress, reveal and browser test harness" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`

---

### Task 5: Hero intro and rotating phrase

**Files:** Modify `js/main.js`, `tests/browser/tests.js`.

**Interfaces:**
- Consumes: `MOTION`; the hero and rotator DOM (Task 2) and their CSS states (Task 3).
- Produces: `.hero.is-loaded` — when `MOTION`, after `Promise.race([document.fonts.ready, wait(800)])` and one animation frame (the font swap happens while the text is still hidden); otherwise at once. Rotator, only when `MOTION`: the intro needs 1300ms after `is-loaded` and the first phrase then holds 2500ms, so the first swap comes 3800ms after `is-loaded` and the next ones every 2500ms, as a `setTimeout` chain. A swap moves `is-active` to the next item (wrapping) and gives the old one `is-leaving` for 500ms. On `visibilitychange`, `document.visibilityState === 'hidden'` clears the pending timeout and `'visible'` schedules the next swap 2500ms later.

- [ ] **Step 1: Write the failing tests** (append):

```js
const phrase = doc => $(doc, '.rotator__item.is-active .accent').textContent;
const loaded = doc => T.waitFor(() => $(doc, '.hero').classList.contains('is-loaded'), 1500, 'is-loaded');
T.test('hero: starting states while main.js is held back', async () => {
  const { win, doc } = await T.openSite({ strip: 'main' });
  const label = $(doc, '.hero__label'), photo = $(doc, '.hero__photo'), word = $(doc, '.hero__word-inner');
  T.eq([op(win, label), op(win, photo)], ['0', '0'], 'hidden');
  T.near(mtx(win, label).f, 16, 0.5, 'label 16px lower');
  T.near(mtx(win, photo).a, 1.04, 0.001, 'photo at 1.04');
  T.assert(mtx(win, word).f >= word.offsetHeight - 1, 'word below its mask');
});
T.test('hero: intro plays to its final state after load', async () => {
  const { win, doc } = await T.openSite(); await loaded(doc); await T.wait(1500);
  for (const s of ['.hero__label', '.hero__tagline', '.hero__actions', '.hero__photo']) T.eq(op(win, $(doc, s)), '1', s);
  T.near(mtx(win, $(doc, '.hero__label')).f, 0, 0.01, 'label in place');
  T.near(mtx(win, $(doc, '.hero__photo')).a, 1, 0.001, 'photo at 1');
  for (const w of $$(doc, '.hero__word-inner')) T.near(mtx(win, w).f, 0, 0.01, 'word in place');
});
T.test('hero: words 100 ms apart; label, tagline, buttons at 500/580/660 ms; photo at 100 ms', async () => {
  const { win, doc } = await T.openSite(); await loaded(doc);
  const d = el => win.getComputedStyle(el).transitionDelay.split(',')[0].trim();
  T.eq($$(doc, '.hero__word-inner').map(d), ['0s', '0.1s'], 'words');
  T.eq(['.hero__label', '.hero__tagline', '.hero__actions', '.hero__photo'].map(s => d($(doc, s))), ['0.5s', '0.58s', '0.66s', '0.1s'], 'sequence');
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
T.test('rotator: reduced motion shows "stop the scroll" only', async () => {
  const { win, doc } = await T.openSite({ motion: 'off' });
  T.assert($(doc, '.hero').classList.contains('is-loaded'), 'loaded at once');
  await T.wait(3500);
  T.eq(phrase(doc), 'stop the scroll', 'static');
  T.eq($$(doc, '.rotator__item').filter(el => win.getComputedStyle(el).opacity !== '0').length, 1, 'one phrase visible');
});
```

- [ ] **Step 2: Run with `?grep=hero` and `?grep=rotator`.** Expected: `hero: starting states…` passes already (it checks Task 3's CSS); the other 6 fail.
- [ ] **Step 3: Implement** the intro and the rotator in `js/main.js` per Interfaces.
- [ ] **Step 4: Full harness run** → `DONE 22 passed, 0 failed`.
- [ ] **Step 5: Look at it.** Pane at 1440×900, `http://localhost:8000/?motion=on`, reload twice. Expected: the name slides up word by word, then label, tagline and buttons; the photo eases in; no flash of the final layout first; no font jump; the phrase swaps without moving anything around it.
- [ ] **Step 6: Commit** — `git commit -am "feat: hero intro and rotating phrase" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`

---

### Task 6: Video cards and lightbox

**Files:** Modify `js/main.js`, `tests/browser/tests.js`.

**Interfaces:**
- Consumes: card and lightbox DOM (Task 2); `.card.is-previewing`, `.lightbox.is-open`, `html.is-locked`, `--rw`/`--rh` (Task 3).
- Produces:
  - Previews, only when `MOTION && matchMedia('(hover: hover) and (pointer: fine)').matches`: `pointerenter` (pointerType `mouse`) on `.card__media` starts a 120ms timer; when it fires, every other card stops, this card's video gets `src` = the first of `data-videos` (once), `muted = true`, `play()`, and on resolve `.card.is-previewing`. `pointerleave` clears the timer, removes the class, pauses, and 400ms later (if still not previewing) sets `currentTime = 0`.
  - A click on `.card__media` with button 0 and no Ctrl/Meta/Shift/Alt → `preventDefault()` and open the lightbox; otherwise the browser follows the MP4 link.
  - Open: stop previews; `videos = data-videos.split(/\s+/)`; set `--rw`/`--rh` on `.lightbox` from `data-w`/`data-h`; lock scroll (`html.is-locked`, `--scrollbar` = `innerWidth - clientWidth` + `px`); cancel any pending close; `hidden = false`, force a reflow, add `.is-open`; load index 0; focus `.lightbox__close`.
  - Load `i`: `src = videos[i]`, `muted = false`, `play().catch(() => {})`; title `"<title> video"`, or `"<title> video <i+1> of <n>"` when n > 1; prev, next and count `hidden` when n = 1; count text `"<i+1> / <n>"`. Next and prev wrap around; `ArrowRight`/`ArrowLeft` step only when n > 1.
  - Close (Esc, the close button, or a `[data-close]` backdrop click): remove `.is-open`; after `MOTION ? 400 : 0` ms — unless an open happened meanwhile — `hidden = true`, `pause()`, remove `src`, `load()`, unlock scroll, focus the card that opened it.
  - Focus trap on `Tab` / `Shift+Tab` keydown: the focusables are the visible ones of close, video, prev, next, in DOM order; Tab on the last goes to the first, Shift+Tab on the first goes to the last (`preventDefault`).

- [ ] **Step 1: Write the failing tests** (append):

```js
const card = (doc, title) => $$(doc, '.card__media').find(a => a.dataset.title === title);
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
T.test('lightbox: backdrop click closes', async () => {
  const { doc } = await T.openSite();
  card(doc, 'Brightday').click(); $(doc, '.lightbox__backdrop').click();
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
T.test('lightbox: closing then quickly opening another card ends open on the new video', async () => {
  const { win, doc } = await T.openSite();
  card(doc, 'Zunari').click(); key(win, doc, 'Escape'); card(doc, 'Brightday').click();
  await T.wait(700);
  T.assert(isOpen(doc), 'open');
  T.assert(lbv(doc).getAttribute('src').endsWith('brightday.mp4'), 'new video');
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
```

- [ ] **Step 2: Run with `?grep=lightbox`, `?grep=preview`, `?grep=cards`.** Expected: `preview: none with reduced motion` and `cards: Ctrl-click…` pass already (they pin what must stay true once the handlers exist); the other 10 fail.
- [ ] **Step 3: Implement** previews and the lightbox in `js/main.js` per Interfaces.
- [ ] **Step 4: Full harness run** → `DONE 34 passed, 0 failed`.
- [ ] **Step 5: Look at it** at 1440×900 with `?motion=on`: hover a card (frame lifts, poster scales, muted preview, pill), click it (backdrop fades, video scales in, plays with sound), Esc (it reverses). Expected: smooth, nothing jumps; `read_console_messages` with `onlyErrors` → none.
- [ ] **Step 6: Commit** — `git commit -am "feat: hover previews and video lightbox" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`

---

### Task 7: Link preview image, icons and social tags

**Files:**
- Create: `assets/img/favicon.svg`, `tools/og-card.html`, `tools/render_assets.py`; generated `assets/img/og.jpg`, `assets/img/favicon-32.png`, `assets/img/apple-touch-icon.png`
- Modify: `index.html` (head), `tests/test_site.py`

**Interfaces:**
- Consumes: `probe` from `tools/prepare_media.py`; `assets/img/photo.jpg`.
- Produces, `tools/render_assets.py`:
  - `EDGE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")`
  - `serve(root: Path) -> tuple[ThreadingHTTPServer, int]` — the project served on a free port from a background thread.
  - `screenshot(url: str, out: Path, width: int, height: int, background: str | None = None) -> None` — headless Edge with `--headless=new --disable-gpu --no-first-run --hide-scrollbars --force-device-scale-factor=1 --user-data-dir=<temp dir> --window-size=W,H --virtual-time-budget=4000 --screenshot=OUT`, plus `--default-background-color=<background>` (RRGGBBAA) when given.
  - `main() -> int` — renders `tools/og-card.html` at 1200×630 → `og.jpg` (ffmpeg `-q:v 2`); `favicon.svg` at 512×512 on `00000000` → `favicon-32.png`; `favicon.svg` at 512×512 on `111111ff` → `apple-touch-icon.png` (iOS paints transparent corners black, so the touch icon is a full square that iOS rounds itself); scaling with ffmpeg `scale=N:N:flags=lanczos`; deletes its temporary PNGs.
- `favicon.svg`, exactly:
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#111111"/><text x="32" y="42.5" text-anchor="middle" font-family="Inter, 'Segoe UI', Arial, sans-serif" font-size="28" font-weight="700" letter-spacing="-0.5" fill="#ffffff">LV</text></svg>
```
- `og-card.html`: a 1200×630 white page using Inter (the same stylesheet link as the site). Left column at x = 96, vertically centred: "Leufard Vallega" 76px/700 `#111111`; 16px below it "AI VIDEO EDITOR" 18px/600, uppercase, 0.15em, `#6B6B6B`; 24px below that "Short-form videos that stop the scroll." 30px/400 with "stop the scroll" in `#2563EB`. Right: `../assets/img/photo.jpg` at 366×470 with 16px corners, right edge at x = 1104, vertically centred.
- Head additions, after the description: `<link rel="canonical" href="https://leufard3377-netizen.github.io/portfolio/">`; `<link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">`, `<link rel="icon" href="assets/img/favicon-32.png" sizes="32x32" type="image/png">`, `<link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png">`; Open Graph and Twitter tags with the values in the test below.

- [ ] **Step 1: Write the failing tests** — in `tests/test_site.py`, add `from prepare_media import probe` after the `test_media` import (that import puts `tools/` on the path), and append to `SiteTest`:

```python
    SITE = "https://leufard3377-netizen.github.io/portfolio/"
    def test_social_preview_tags(self):
        m = meta_map(self.doc)
        want = {"og:type": "website", "og:site_name": "Leufard Vallega", "og:title": "Leufard Vallega — AI Video Editor",
                "og:description": "Short-form videos that stop the scroll: AI UGC ads, social reels, captioned shorts, 3D animation VSLs and AI trailers.",
                "og:url": self.SITE, "og:image": self.SITE + "assets/img/og.jpg", "og:image:width": "1200",
                "og:image:height": "630", "og:image:alt": "Leufard Vallega, AI video editor",
                "twitter:card": "summary_large_image"}
        for k, v in want.items():
            self.assertEqual(m.get(k), v, k)
        canonical = [l for l in find_all(self.doc, "link") if l.attrs.get("rel") == "canonical"]
        self.assertEqual(canonical[0].attrs["href"], self.SITE)
    def test_icons(self):
        links = {(l.attrs.get("rel"), l.attrs.get("href"), l.attrs.get("sizes")) for l in find_all(self.doc, "link")}
        for want in [("icon", "assets/img/favicon.svg", None), ("icon", "assets/img/favicon-32.png", "32x32"),
                     ("apple-touch-icon", "assets/img/apple-touch-icon.png", None)]:
            self.assertIn(want, links)
        for name, size in {"favicon-32.png": (32, 32), "apple-touch-icon.png": (180, 180), "og.jpg": (1200, 630)}.items():
            info = probe(ROOT / "assets/img" / name)
            self.assertEqual((info["width"], info["height"]), size, name)
```
- [ ] **Step 2: Run** `PYTHONUTF8=1 python -m unittest discover -s tests -p "test_site.py" -v` → the 2 new tests fail.
- [ ] **Step 3: Implement** `favicon.svg`, `og-card.html` and `render_assets.py`; run `python tools/render_assets.py` → it prints the three files with their sizes; add the head tags.
- [ ] **Step 4: Look at** `og.jpg`, `apple-touch-icon.png` and `favicon-32.png` with the image viewer. Expected: crisp Inter text, the photo on the right, "LV" legible at 32px.
- [ ] **Step 5: Run all Python tests** → `OK` (48 tests). Re-run the browser harness → `DONE 34 passed, 0 failed` (the head changes must not break behaviour).
- [ ] **Step 6: Commit** — `git add assets/img tools index.html tests && git commit -m "feat: link preview image, favicon and social tags" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`

---

### Task 8: Local QA, screenshots and Ford's OK

**Files:** Create `README.md`; fixes wherever QA finds a problem (each fix re-runs both suites); screenshots go to `review/` (ignored).

For the commands below: `E="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"`, `P="--headless=new --disable-gpu --no-first-run --user-data-dir=<a throwaway folder outside the repo>"`; the server is `preview_start` name `portfolio`.

- [ ] **Step 1: Both suites.** `PYTHONUTF8=1 python -m unittest discover -s tests -v` → `OK` (48 tests); harness → `DONE 34 passed, 0 failed`.
- [ ] **Step 2: The real reduced-motion path (no URL override).**
Run: `"$E" $P --force-prefers-reduced-motion --virtual-time-budget=5000 --dump-dom http://localhost:8000/ | grep -oE '<html[^>]*>|is-active"><span class="accent">[^<]*'`
Expected: `<html lang="en" class="js">` and `is-active"><span class="accent">stop the scroll`.
- [ ] **Step 3: Widths and overflow.** In the pane with `?motion=off`, at 1440×900, 1024×768, 768×1024, 390×844 and 320×640: run `[document.documentElement.scrollWidth, document.documentElement.clientWidth, getComputedStyle(document.querySelector('.grid')).gridTemplateColumns.split(' ').length]` with `javascript_tool` and take a screenshot. Expected: the first two numbers are equal; columns 4, 4, 2, 1, 1; no overlapping text, buttons or nav items.
- [ ] **Step 4: Motion and keyboard pass** at 1440×900 and 390×844 with `?motion=on`: intro, rotation, reveals while scrolling, nav backdrop and underline, progress bar, card hover, both button hovers and presses, lightbox open and close, services, contact underline, phone menu. Then keyboard only at 1440: Tab from the top through the skip link, nav, buttons and every card (the focus ring is visible on each), Enter opens the lightbox, Tab stays inside it, Esc returns focus to the card. Expected: smooth, no flash or jump on load; `read_console_messages` (`onlyErrors`) → none.
- [ ] **Step 5: First-load weight.** A fresh load at 1440×900; `read_network_requests` with `urlPattern: ".mp4"` → no requests before any hover or click.
- [ ] **Step 6: No-JS look.** Open `http://localhost:8000/tests/browser/stripped.html?strip=scripts` at 1440×900 and 390×844 and scroll through. Expected: every section complete and readable, the nav links in a row on the phone.
- [ ] **Step 7: README.md** — what the site is; run it locally (`python -m http.server 8000`); preview the animations on a PC with Windows animations off (`?motion=on`); add a video (put it in `raw/`, add a `MEDIA` entry, run `tools/prepare_media.py`, copy a card block, update `GROUPS` and `EXPECTED_SIZES` in the tests); run the tests (the unittest command; `tests/browser/run.html`); deploy (push to `main`).
- [ ] **Step 8: Screenshots for Ford.** In the pane, read `document.documentElement.scrollHeight` at 1440×900 and at 390×844 (`?motion=off`). Then, from the project root:
`"$E" $P --force-prefers-reduced-motion --hide-scrollbars --window-size=1440,<height at 1440 + 200> --virtual-time-budget=4000 --screenshot=review/desktop-full.png http://localhost:8000/`
and the same for `mobile-full.png` (390 × the 390 height + 200), `desktop-hero.png` (1440×900) and `mobile-hero.png` (390×844). The extra 200px covers the hero growing to its 900px cap in a tall window; it shows as white below the footer. Expected: four PNGs in `review/`.
- [ ] **Step 9: Commit** `README.md` and any QA fixes ("docs: README and QA fixes", with the co-author line). Send the four screenshots to Ford (SendUserFile) with a short summary, mention `?motion=on` for his PC, and **wait for his OK**.

---

### Task 9: Deploy (only after Ford's OK)

- [ ] **Step 1: Final checks.** `PYTHONUTF8=1 python -m unittest discover -s tests -v` → `OK` (this includes: nothing over 50 MB tracked, nothing from `raw/`). `git status --short` → empty.
- [ ] **Step 2: Ask Ford before pushing**, naming the exact command of Step 3. Wait for a yes.
- [ ] **Step 3: Create the repo and push.**
Run: `"/c/Program Files/GitHub CLI/gh.exe" repo create portfolio --public --source . --remote origin --push`
Expected: `✓ Created repository leufard3377-netizen/portfolio on github.com`, the remote added and the branch pushed.
- [ ] **Step 4: Turn on Pages from `main`, root.**
Run: `"/c/Program Files/GitHub CLI/gh.exe" api -X POST repos/leufard3377-netizen/portfolio/pages -f "source[branch]=main" -f "source[path]=/"`
Expected: JSON containing `"html_url":"https://leufard3377-netizen.github.io/portfolio/"`.
- [ ] **Step 5: Wait for the first build** (a Monitor until-loop, at most 5 minutes) on `gh api repos/leufard3377-netizen/portfolio/pages/builds/latest --jq .status` → `built`.
- [ ] **Step 6: Verify live.** `curl -s -o /dev/null -w '%{http_code}\n'` for `/`, `/assets/img/og.jpg` and `/assets/video/zunari.mp4` under the site URL → `200` each. Open the site in the pane: the page renders, and a card opens and plays.
- [ ] **Step 7: Give Ford the live URL:** `https://leufard3377-netizen.github.io/portfolio/`
