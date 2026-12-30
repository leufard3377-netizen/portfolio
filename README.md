# Leufard Vallega: portfolio

The portfolio of Leufard Vallega (Ford), AI video editor: a home page, and a page that shows how he
works. It is plain HTML, CSS and JavaScript with no build step, served by GitHub Pages at
https://leufard3377-netizen.github.io/portfolio/.

| Path | What it is |
|---|---|
| `index.html` | the home page: hero with the showreel, about, work, contact |
| `how-i-work.html` | the How I Work page: what one reel cost, what failed and how it was fixed |
| `css/style.css`, `js/main.js` | styles and behaviour (no libraries) |
| `assets/video/`, `assets/img/posters/` | the web videos and their poster frames |
| `assets/img/how/` | the pictures of the How I Work page |
| `assets/img/` | photo, link preview image (`og.jpg`) and icons |
| `tools/prepare_media.py` | makes the web videos, posters, photo and How I Work pictures from `raw/` |
| `tools/render_assets.py` | renders `og.jpg` and the PNG icons |
| `raw/` | the original files; git ignores this folder, so it is never committed |
| `tests/` | Python checks and the browser test page |

You need Python 3.12 and ffmpeg (with ffprobe) on your PATH.

## Run it locally

```
python -m http.server 8000 --bind 127.0.0.1
```

Then open http://localhost:8000/. (`--bind 127.0.0.1` keeps the server private to this PC.)

## See the animations when Windows animations are off

The site follows the system's reduced-motion setting. When Windows animation effects are off
(Settings > Accessibility > Visual effects), the browser asks for reduced motion and the site
shows everything without animating. To preview the animations anyway, add `?motion=on`:
http://localhost:8000/?motion=on. `?motion=off` does the opposite.

## Add a video

1. Put the original file in `raw/`.
2. Add an entry to `MEDIA` in `tools/prepare_media.py`, in the order the cards appear:
   `{"slug": "my-video", "source": "my video.mp4", "frame": "9:16"}`.
   `"9:16"` crops to 9:16; `"native"` keeps the source frame (as for the 4:5 videos).
   Three more settings when a film needs them: `"poster": 4.2` takes the poster frame from that second
   instead of 1.0; `"untagged": True` is for an original without colour tags (`ffprobe` shows
   `color_space=unknown`) whose colours are BT.601, which browsers would show slightly wrong; and a film
   of more than about a minute gets a `limit` of its own, as `luneva` has.
3. Run `python tools/prepare_media.py --only my-video`. It writes `assets/video/my-video.mp4`
   and `assets/img/posters/my-video.jpg` and prints the size. A file that comes out at 8 MB or
   more is redone in two passes; if it is still too big, the script names it and stops with an error.
4. In `index.html`, copy a whole card (`<li class="card reveal">` to `</li>`) into the right
   group. Change the slug in every path, the title, the description, the `aria-label`, the
   poster's `alt`, and `data-w`/`data-h` plus the poster's `width`/`height` to the size the
   script printed. For several videos on one card, list them all in `data-videos`, separated
   by spaces, as the Real Estate Reel card does. The description always says what AI made.
5. Tell the tests: add the slug and its size to `EXPECTED_SIZES` in `tests/test_media.py` (in the
   same order as `MEDIA`), and the card to `GROUPS` in `tests/test_site.py`. When nothing in the video
   is AI-made, add its title to `NO_AI_FOOTAGE` there too.
6. Run the tests (below).

## Replace the showreel

The showreel is the film in the hero. It is the first entry of `MEDIA`, with settings of its own:
`poster` (the second its poster frame is taken from), `crf`, `maxrate` and `audio` (quality), and
`limit` (15 MB instead of 8 MB). Put a copy of the new film in `raw/`, change `source` and `poster`,
and run `python tools/prepare_media.py --only showreel`. Keep it 16:9; the page and the tests
expect 1920 x 1080.

## Change the How I Work page

The page shows real numbers and real mistakes. Change a number only when its source has changed.

1. `tests/test_how.py` holds the whole text in `COPY` and every video link in `PLAYERS`. Change them
   there too.
2. The menu button, the contact block, the footer, the video player and the script in the `<head>`
   stand in both pages. Change them in both files; a test compares them.
3. The pictures are listed in `STILLS` in `tools/prepare_media.py`: the source in `raw/`, the size,
   and for a clip the second the picture is taken from. `python tools/prepare_media.py --stills`
   makes them all again. The clips are the last four entries of `MEDIA`.

## Run the tests

```
python -m unittest discover -s tests -v
```

This checks the media files, the page's text, links, cards and tags.

For the behaviour and animations, start the local server and open
http://localhost:8000/tests/browser/run.html in a full-size window. Keep that tab in front:
browsers slow down background tabs and the timing tests then fail. A run takes about two minutes,
and the results list on the right ends with `DONE`. Add `?grep=lightbox` (any word) to run only
the tests whose names contain it, or `?grep=how:` for the How I Work page.

## Remake the link preview image and icons

```
python tools/render_assets.py
```

It renders `assets/img/og.jpg` from `tools/og-card.html` and the PNG icons from
`assets/img/favicon.svg`. It needs Microsoft Edge.

## Deploy

GitHub Pages publishes the `main` branch. Commit and push to `main`, and the site updates within
a few minutes. Never commit `raw/` or any file over 50 MB.
