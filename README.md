# Leufard Vallega: portfolio

The portfolio of Leufard Vallega (Ford), AI video editor: a home page, and a page that shows how he
works. It is plain HTML, CSS and JavaScript with no build step, served by GitHub Pages at
https://leufard3377-netizen.github.io/portfolio/.

| Path | What it is |
|---|---|
| `index.html` | the home page: the 3D first screen with six videos, the work in three rows, about, contact |
| `how-i-work.html` | the How I Work page: what one reel cost, what failed and how it was fixed |
| `css/style.css` | the styles of both pages |
| `js/main.js` | the menu, the Effects switch, the rows and the video player (no libraries) |
| `js/scene.js` | the 3D first screen: a small WebGL 2 engine, loaded after the text is on screen |
| `assets/video/`, `assets/img/posters/` | the web videos and their poster frames |
| `assets/video/loops/` | the six short silent films of the first screen |
| `assets/img/thumbs/` | the card pictures, two sizes each, and the showreel's picture |
| `assets/img/scene/` | still pictures of the 3D landscape |
| `assets/img/how/` | the pictures of the How I Work page |
| `assets/img/` | portrait, link preview picture (`og.jpg`) and icons |
| `assets/font/` | the font TikTok Sans, cut to the letters in use, with its licence |
| `tools/prepare_media.py` | makes videos, posters, card pictures, loops, portrait, font and How I Work pictures from `raw/` |
| `tools/render_assets.py` | draws `og.jpg`, the PNG icons and the pictures of the landscape |
| `raw/` | the original files; git ignores this folder, so it is never committed |
| `tests/` | Python checks and the browser test page |

You need Python 3.12 and ffmpeg (with ffprobe) on your PATH. Making the portrait and the font again also
needs OpenCV and fontTools.

## Run it locally

```
python -m http.server 8000 --bind 127.0.0.1
```

Then open http://localhost:8000/. (`--bind 127.0.0.1` keeps the server private to this PC.)

## Effects on and off

The menu has a switch, Effects. Until someone uses it, the site follows the system: when Windows animation
effects are off (Settings > Accessibility > Visual effects), the browser asks for reduced motion and the
site starts with Effects off. Then everything stands still and is complete all the same.

Two additions to the address help when looking at the site:

- `?motion=on` or `?motion=off` starts with Effects on or off, whatever the system says:
  http://localhost:8000/?motion=on
- `?scene=off` leaves out the 3D first screen and keeps the other effects. People whose device cannot
  draw 3D see this version: http://localhost:8000/?motion=on&scene=off

## Add a video

1. Put the original file in `raw/`, and an upright cover picture of 9:16, at least 720 x 1280, in
   `raw/thumbs/my-video.png`.
2. Add an entry to `MEDIA` in `tools/prepare_media.py`: `{"slug": "my-video", "source": "my video.mp4", "frame": "9:16"}`.
   `"9:16"` crops to 9:16; `"native"` keeps the source frame (as for the 4:5 videos).
   Three more settings when a film needs them: `"poster": 4.2` takes the poster frame from that second
   instead of 1.0; `"untagged": True` is for an original without colour tags (`ffprobe` shows
   `color_space=unknown`) whose colours are BT.601, which browsers would show slightly wrong; and a film
   of more than about a minute gets a `limit` of its own, as `luneva` has.
3. Add the slug to `CARDS` in the same file, at the place the card has on the page.
4. Run `python tools/prepare_media.py --only my-video`. It writes `assets/video/my-video.mp4`
   and `assets/img/posters/my-video.jpg` and prints the size. A file that comes out at 8 MB or
   more is redone in two passes; if it is still too big, the script names it and stops with an error.
   Then run `python tools/prepare_media.py --page`. It makes the card pictures. It also makes the loops, the
   portrait and the font again: they look the same, but git sees new files. This brings the old ones back:
   `git checkout -- assets/video/loops assets/font assets/img/portrait.webp`.
   Careful: it also throws away a loop you have just changed on purpose. Commit that one first.
5. In `index.html`, copy a whole card (`<li class="card reveal">` to `</li>`) into the right
   row. Change the slug in every path, the title, the description, the `aria-label`, the
   picture's `alt`, and `data-w`/`data-h` to the size the script printed. For several videos on one
   card, list them all in `data-videos`, separated by spaces, as the Real Estate Reel card does. The
   description always says what AI made.
6. Raise the number in `style="--n: 6"` of that row by one: it is the number of cards, and the width of the
   cards and their curve follow from it. In `sizes` of every card of the row, the number of gaps times 20px
   and the number of cards change with it: `(... - 100px) / 6` for six cards, `(... - 120px) / 7` for seven.
7. Tell the tests: in `tests/test_media.py` add the slug and its size to `EXPECTED_SIZES` (in the order of
   `MEDIA`) and the slug to `CARDS`, and in `tests/test_site.py` the card to `GROUPS`. When nothing in the
   video is AI-made, add its title to `NO_AI_FOOTAGE` there too.
8. Run the tests (below).

## Change the first screen

The six screens stand in `<ul class="hero__screens">` in `index.html`, from left to right, and the showreel is
the third. To swap one of the videos:

1. In `LOOPS` in `tools/prepare_media.py`, give the new film an entry: its source, and with `start` the
   second its nine silent seconds begin at. `python tools/prepare_media.py --page` makes the loop.
2. In `index.html`, change the link, the picture, the loop and the title of that screen.
3. In the tests, change `LOOPS` in `tests/test_media.py`, and `SCREENS` and `LOOPS_IN_LINK_ORDER` in
   `tests/test_site.py`. Delete the old loop.
4. The link preview picture shows the same six. Change the picture in `tools/og-card.html` too, then run
   `python tools/render_assets.py` (see "Remake the link preview picture and icons").

Where the screens stand is written down twice, and the two belong together: `SLOT` in `js/scene.js` for the 3D
scene, and the six lines `.hero__screens li:nth-child(...)` in `css/style.css` for the page without 3D. The test
"first screen: same places as the scene" compares them.

After a change to the landscape in `js/scene.js`, make its still pictures again:

```
python tools/render_assets.py --scene
```

## Raise the version number

Browsers keep the styles and scripts for ten minutes, so someone who comes back could get the new page with the
old styles. When `css/style.css`, `js/main.js` or `js/scene.js` has changed since the last push, raise the number
in `?v=2`. It stands in both pages (twice each) and once in `js/main.js`, and it is the same number everywhere. A
test fails when it was forgotten.

## Replace the showreel

The showreel is the film in the middle of the first screen. It is the first entry of `MEDIA`, with settings of
its own: `poster` (the second its picture is taken from), `crf`, `maxrate` and `audio` (quality), and
`limit` (15 MB instead of 8 MB). Put a copy of the new film in `raw/` and change `source` and `poster` there, and
`source` and `start` of `showreel` in `LOOPS`; `start` is the same second as `poster`, so the silent loop begins with the
picture. Then run `python tools/prepare_media.py --only showreel` and `python tools/prepare_media.py --page`,
and `python tools/render_assets.py` for the link preview picture, which shows the showreel too.
Keep it 16:9 and at 1920 x 1080. The loop shows the whole film once; if the new
film is not 25 seconds long, `test_size_length_weight` in `tests/test_media.py` needs its length.

## Change the How I Work page

The page shows real numbers and real mistakes. Change a number only when its source has changed.

1. `tests/test_how.py` holds the whole text in `COPY` and every video link in `PLAYERS`. Change them
   there too.
2. The menu, the contact block, the footer, the video player and the script in the `<head>`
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
the tests whose names contain it, `?grep=how:` for the How I Work page or `?grep=scene:` for the 3D first screen.

## Remake the link preview picture and icons

```
python tools/render_assets.py
```

It renders `assets/img/og.jpg` from `tools/og-card.html` and the PNG icons from
`assets/img/favicon.svg`. It needs Microsoft Edge. The link preview shows the first screen, drawn with
`js/scene.js`. Chat apps may keep the old picture for some days.

## Deploy

GitHub Pages publishes the `main` branch. Commit and push to `main`, and the site updates within
a few minutes. Never commit `raw/` or any file over 50 MB.

A large change is made on a branch of its own. Merge it as one step, so that one command can take it back:

```
git merge --no-ff my-branch
```

To bring back the page as it was before, undo that merge and push. `git log --merges -1` shows its id:

```
git revert -m 1 <id of the merge>
```
