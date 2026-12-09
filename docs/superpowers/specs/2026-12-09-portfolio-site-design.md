# Portfolio site: design

Date: 2026-12-09 · Status: awaiting approval · For: Leufard Vallega ("Ford"), AI video editor

## 1. Intent

A one-page portfolio Ford sends with job applications. The people opening it are hiring managers and
clients who decide in a minute or two whether to reach out, often on a phone. Success: they watch two
or three videos and email Ford. So the site must load fast, show the work at its best, feel calm and
professional, and never get in the way of the videos.

## 2. Goals, non-goals, anti-goals

**Goals**
- Ford's exact copy (section 6) in a white, minimal layout with one blue accent.
- 13 videos on 11 cards in 4 groups, each playable with sound in a lightbox.
- The ten subtle animations in section 8.
- Static files only, served by GitHub Pages from `main`, root folder.

**Non-goals:** CMS, analytics, contact form, blog, extra pages, dark mode, custom domain. No
frameworks, animation libraries or build step.

**Anti-goals** (a failure even if everything "works")
- Motion that distracts, flashes, or makes content jump while the page loads.
- Content that stays hidden when JavaScript fails or reduced motion is on.
- A heavy first load: videos download only when a visitor asks for them.
- Ford's originals (`raw/`) or any file over 50 MB reaching git.

## 3. Constraints

- Plain HTML + CSS + vanilla JS, served as-is from `https://<github-user>.github.io/portfolio/`, so
  every internal path is relative.
- Inter from Google Fonts, weights 400, 600 and 700 only.
- Animate only `transform` and `opacity`. Durations 400–700 ms, easing
  `cubic-bezier(0.2, 0.7, 0.2, 1)`. Scroll animations play once (IntersectionObserver).
- Videos: H.264 MP4 with AAC audio, at most 1080 px tall, under 8 MB each, JPG poster from about 1 s in.
- WCAG AA contrast, visible keyboard focus, semantic HTML, alt text on images.
- Ask Ford before pushing anything. Never commit `raw/` or a file over 50 MB.

## 4. Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| All 11 cards written in `index.html`; one CSS file; one JS file that only adds behaviour | Works without JS; card markup repeats 11 times | **Chosen** |
| Cards built by JS from a data list | Easier to add work, but the Work section is empty without JS | Rejected: breaks the no-JS rule |
| Static site generator or framework | Card templates, but needs a build step | Rejected: no build step allowed |

Video prep is a re-runnable script, `tools/prepare_media.py`, that drives ffmpeg over `raw/`. It was
chosen over one-off commands so Ford can add new work later the same way.

## 5. Files

```
index.html
css/style.css
js/main.js
assets/img/photo.jpg              hero photo, from raw/Leufard Vallega.png (448×575)
assets/img/og.jpg                 1200×630 link-preview card
assets/img/favicon.svg            "LV" icon, plus favicon-32.png and apple-touch-icon.png (180×180)
assets/img/posters/<slug>.jpg     one poster per video
assets/video/<slug>.mp4           13 compressed videos
tools/prepare_media.py            raw/ → assets/video/ + assets/img/posters/
docs/superpowers/specs/, plans/   this design and the build plan (committed)
raw/                              Ford's 14 originals, moved here from the project root (gitignored)
.gitignore  .nojekyll  README.md
```

## 6. Content (exact text, in page order)

**Nav** (sticky): "Leufard Vallega" on the left, links to `#home`. Right: Home, About, Work, Contact.

**1. Home** (`#home`). Photo on the right. On the left:
- `h1` "Leufard Vallega"
- label "AI VIDEO EDITOR"
- tagline "Short-form videos that [stop the scroll / tell a story / sell / connect]." (rotating phrase, section 8)
- buttons "View Work" (solid accent, → `#work`) and "Contact" (outline, → `#contact`)

**2. About** (`#about`)
- `h2` "Your Vision, Creatively Brought to Life"
- "I'm Ford, an AI video editor. I turn ideas into short-form videos — UGC ads, reels, VSLs and trailers — built to grab attention and keep it."
- label "SERVICES", then "AI UGC Ads · Social Reels · Captioned Shorts · 3D Animation VSLs · AI Trailers"

**3. Work** (`#work`): `h2` "Selected Work", subtitle "A few recent projects.", then four groups.
Each card shows the video frame, then the title, then the description.

| Group label | Card title | Description | Output slug(s) |
|---|---|---|---|
| UGC ADS | Zunari | AI-generated UGC ad for a fresh orange juice brand. | `zunari` |
| | Brightday | Morning-routine UGC ad. | `brightday` |
| | Hair Peps | Creator-style UGC ad for a hair care product. | `hair-peps` |
| | Aurelle | UGC ad for the Aurelle product diffuser. | `aurelle` |
| SOCIAL REELS | Real Estate Reel | Property showcase reels. | `real-estate-1`, `-2`, `-3` (one card) |
| | Salmon Recipe | One-pan, 35-minute cooking reel. | `salmon-recipe` |
| | WashWeb | Car detailing reel with bold captions. | `washweb` |
| CAPTIONED SHORTS | Motivational Reel | Psychology-driven edit with dynamic captions. | `motivational-reel` |
| | Podcast Clips | Podcast highlights cut for vertical scrolling. | `podcast-clips` |
| ANIMATION & TRAILERS | Eureka App | 3D animated video sales letter for a rewards app. | `eureka-app` |
| | Anime Trailer | Cinematic AI trailer using camera control and Omni reference. | `anime-trailer` |

The Real Estate card carries a small "3 videos" tag; its lightbox steps through all three.

**4. Contact** (`#contact`)
- `h2` "Let's work together."
- leufard3377@gmail.com as a `mailto:` link
- "OnlineJobs.ph profile" → https://www.onlinejobs.ph/jobseekers/info/2432440 (new tab)
- button "Email Me" → `mailto:leufard3377@gmail.com`

**5. Footer**: "© 2026 Leufard Vallega"

## 7. Visual design

**Colour**
| Token | Value | Use |
|---|---|---|
| background | `#FFFFFF` | page |
| text | `#111111` | headings, body |
| muted | `#6B6B6B` | secondary text, labels, descriptions |
| accent | `#2563EB` | buttons, links, small highlights only |
| hairline | `#EEEEEE` | nav bottom border once scrolled, nothing else |
| placeholder | `#F2F2F2` | video frame before its poster loads |

Contrast on white: muted 5.3:1, accent 5.2:1; white on accent 5.2:1. All pass AA.

**Type** (Inter)
| Role | Size / weight | Notes |
|---|---|---|
| Name (`h1`) | 64px / 700 (40px below 600px) | line-height 1.05 |
| Section headings (`h2`) | 36px / 600 | line-height 1.15 |
| Project titles | 20px / 600 | |
| Category labels | 12px / 600, uppercase, letter-spacing 0.15em, muted | also "AI VIDEO EDITOR", "SERVICES" |
| Body | 16px / 400, line-height 1.5 | nav links and buttons use 16px too |
| Project descriptions | 14px / 400, muted | |
| Hero tagline | 20px / 400 | not in the given scale; see section 14 |

**Layout**
- Content max width 1120px, side padding 24px (20px below 600px). Generous whitespace: about 128px
  between sections on desktop, 88px on mobile. No dividers or decorations.
- Nav: 64px tall, sticky. Brand at 600 weight; links muted, the active and hovered link `#111`.
  Below 768px the links fold into a hamburger that opens a panel under the bar.
- Hero: fills the first screen on desktop (text column left, photo up to 420px wide right, both
  vertically centred). Below 768px it stacks: text first, then the photo (up to 320px wide).
  The photo keeps its light-grey backdrop inside 16px rounded corners.
- Work grid: 4 cards per row at 1024px and up, 2 from 600px to 1023px, 1 below 600px.
  Each group starts a new row. Frames are 9:16 with 12px corners; posters and previews fill the frame
  (`object-fit: cover`), so the two 4:5 videos are cropped on their cards only.

## 8. Animations

Shared rules: transform and opacity only; easing `cubic-bezier(0.2, 0.7, 0.2, 1)`; 400–700 ms unless
noted in section 14; scroll-triggered ones play once.

| # | What | Trigger | Motion |
|---|---|---|---|
| 1 | Hero intro | Page load, after Inter is ready (wait at most 800 ms) | Name words slide up from behind a mask, 700 ms, 100 ms apart. Then label, tagline, buttons fade up 16px, 600 ms, 80 ms apart, starting at 500 ms. Photo fades in while scaling 1.04 → 1, 700 ms, from 100 ms. |
| 2 | Rotating phrase | Starts after the intro, every 2.5 s | Outgoing phrase slides up and fades out, incoming slides up from below and fades in, 500 ms, accent colour. Paused while the tab is hidden. All phrases share one grid cell, so the box is as wide as the longest phrase and nothing around it moves. The full stop stays `#111`. |
| 3 | Scroll reveal | Element enters the viewport | Section headings, text blocks and cards fade up 24px, 600 ms. Cards in the same row are staggered 80 ms by column. |
| 4 | Nav on scroll | Scroll position past 40px | A white, blurred backdrop with a 1px `#EEE` bottom border fades in (opacity on a pseudo-element, 400 ms). The active section's link gets a 2px accent underline that slides between links (transform). |
| 5 | Progress bar | Scroll | 2px accent line fixed at the very top, `scaleX` = scroll progress. |
| 6 | Card hover (mouse devices only) | Pointer over the card | Card lifts 4px with a soft shadow (shadow fades in via opacity). Poster scales to 1.03 in its frame. A muted, looping preview plays over the poster (fades in once playing). "▶ Play" pill fades in at the bottom-left. 400 ms. |
| 7 | Buttons | Hover / press | "View Work": a dark overlay fades in (slightly darker) and a → slides 4px into view. "Contact": an accent fill grows left → right and the text turns white. All buttons scale to 0.97 when pressed. |
| 8 | Lightbox | Open / close | Backdrop fades in; video scales 0.96 → 1 while fading in, 400 ms. Closing reverses it. |
| 9 | Services | About section enters | Each service fades in, 120 ms apart. |
| 10 | Contact underline | Contact heading enters | A 2px accent underline draws left → right under "Let's work together.", 700 ms. |

Hover previews reuse the card's own MP4: on first hover (after a 120 ms hover-intent delay) the
`<video preload="none">` gets its `src`, plays muted, and pauses and rewinds when the pointer leaves.

## 9. Without JavaScript, and with reduced motion

**Starting states are added by JavaScript.** A tiny inline script in `<head>` adds `js` and (unless
reduced motion is on) `anim` classes to `<html>` before first paint, so hidden starting states never
flash. Every hidden state is scoped under `.anim`. If `main.js` has not started within 3 s, the
inline script removes both classes and the page shows fully, un-animated.

Without JS:
- All text, posters and buttons are visible; the tagline shows "stop the scroll".
- Each card is a real link to its MP4, which the browser plays on its own.
- On phones the nav shows its links in a row (wrapping if needed) instead of the hamburger.

With `prefers-reduced-motion: reduce`:
- No `anim` class: everything is visible immediately. No intro, reveals, rotation (tagline fixed on
  "stop the scroll"), lift, scale, underline drawing or hover previews.
- CSS also zeroes transition and animation durations and turns off smooth scrolling.
- Still works, without motion: nav background, active link, progress bar, lightbox, Play pill.

## 10. Video pipeline

`tools/prepare_media.py` reads a mapping table, encodes each video, extracts a poster, and fails
loudly if any output is 8 MB or larger.

| Source in `raw/` | Size / length | Treatment | Output |
|---|---|---|---|
| zunari.mp4 | 720×912, 28.0 s | keep 4:5 frame | `zunari` 720×912 |
| brightday.mp4 | 480×864, 26.0 s | trim 5px top and bottom to 9:16 | `brightday` 480×854 |
| hair peps.mp4 | 720×1248, 31.5 s | trim 9px each side to 9:16, scale | `hair-peps` 608×1080 |
| aurelle.mp4 | 720×1280, 31.9 s | scale | `aurelle` 608×1080 |
| real estate1.mp4 | 1080×1920, 30.0 s | scale | `real-estate-1` 608×1080 |
| reel_estate2.mp4 | 1080×1920, 30.0 s | scale | `real-estate-2` 608×1080 |
| reel_estate3.mp4 | 1080×1920, 30.0 s | scale | `real-estate-3` 608×1080 |
| coach-wally-salmon_video_2026-11-24_v01.mp4 | 1080×1920, 30.0 s | scale | `salmon-recipe` 608×1080 |
| washweb.mp4 | 1080×1920, 29.6 s | scale | `washweb` 608×1080 |
| motivational reel.mp4 | 1080×1920, 18.7 s | scale | `motivational-reel` 608×1080 |
| podcast.mp4 | 720×912, 32.0 s | keep 4:5 frame | `podcast-clips` 720×912 |
| eureka.mp4 | 1080×1920, 18.0 s | scale | `eureka-app` 608×1080 |
| anime trailer.mp4 | 720×1248, 34.7 s | trim 9px each side to 9:16, scale | `anime-trailer` 608×1080 |

Encoding: libx264 High profile, `yuv420p`, 30 fps kept, CRF 23 with a 1.8 Mbit/s cap (`-maxrate`,
`-bufsize` 3.6M), preset slow, AAC 128 kbit/s stereo, `-movflags +faststart` so playback starts
before the download ends. A file that still reaches 8 MB is redone with two-pass at the bitrate that
fits 7.6 MB. Posters: the encoded video's frame at 1.0 s, JPG at quality 3, same size as the video.
Expected sizes: about 3–7 MB per video, 60–150 KB per poster.

## 11. Meta, icons, accessibility

- `<title>` "Leufard Vallega — AI Video Editor".
- Meta description: "Leufard Vallega (Ford) is an AI video editor making short-form videos that stop
  the scroll: AI UGC ads, social reels, captioned shorts, 3D animation VSLs and AI trailers."
- Open Graph and Twitter card tags with `og.jpg` (1200×630, white, Ford's photo on the right, his name
  and "AI VIDEO EDITOR" on the left in Inter). `og:url` and `og:image` need absolute URLs; they are
  filled in at deploy, once the GitHub username is known.
- Favicon: white "LV" on a `#111111` rounded square (SVG, plus 32px PNG and 180px Apple touch icon).
- Landmarks: `header`/`nav`, `main`, `section`s with headings, `footer`. Skip link to `#main`.
- Headings: `h1` name, `h2` sections, `h3` group labels, `h4` card titles.
- Cards are links with accessible names ("Play Zunari video"); posters have alt text
  ("Still from the Zunari video").
- The rotating phrase is hidden from screen readers; they get one static sentence instead.
- Lightbox: `role="dialog"`, `aria-modal`, focus moves to Close, Tab stays inside, Esc and the
  backdrop close it, focus returns to the card. Prev/next (buttons and arrow keys) only for
  Real Estate, with a "1 / 3" counter. Native video controls; plays with sound; page scroll locked.
- Focus: 2px accent outline, 3px offset, on every interactive element (`:focus-visible`).
- No layout shift: images carry width/height, the rotating phrase has a fixed box, the intro waits
  for Inter so the font swap happens while the hero text is still hidden.

## 12. Testing (local, `python -m http.server`)

- Widths 1440, 1024, 768, 390 and 320: no horizontal overflow (`scrollWidth` equals the viewport),
  nothing overlapping; grid shows 4 / 2 / 1 per row.
- Load: no flash of hidden-then-visible content, no font jump in the hero, intro order and timings
  right.
- Each animation in section 8 checked in the browser; transitions only touch transform and opacity
  (checked in the CSS).
- Reduced motion (browser forced into reduced-motion mode) and JavaScript off: every section shows
  instantly and completely.
- Every card opens the right video with sound; Esc, Close and backdrop close it; Real Estate steps
  through three; keyboard-only run through the whole page.
- Every video under 8 MB and nothing over 50 MB outside `raw/`.
- Screenshots (desktop and mobile) sent to Ford, then wait for his OK.

## 13. Deploy (only after Ford's OK)

1. `git init` on `main`; `.gitignore` holds `raw/`; local git identity "Leufard Vallega" with
   GitHub's no-reply address (`<id>+<login>@users.noreply.github.com`, read with `gh api user`).
2. Fill in the absolute `og:url`/`og:image` URLs. Check that no file over 50 MB is staged. Commit.
3. Ask Ford before the push. Then `gh repo create portfolio --public --source . --push`.
4. Enable Pages from `main`, `/` (root) via the GitHub API; wait for the first build; open the live
   URL and check it plays.
5. Give Ford the live URL.

Ford logs in to the GitHub CLI himself (`gh auth login`) before step 1.

## 14. Calls made in this design (please check)

1. Hero tagline at 20px: the given scale has no hero line, and 16px looks weak beside a 64px name.
2. Hero on phones: text first, photo below it (up to 320px wide).
3. "View Work" arrow: hidden at rest; on hover it slides 4px into view inside the button's right
   padding while the label shifts slightly left, so the label stays centred at rest.
4. Button press uses 150 ms, not 400–700 ms: a press that lags the click feels broken.
5. On touch devices the "▶ Play" pill is always shown, since there is no hover.
6. Hover previews wait 120 ms before loading, so sweeping the mouse across the grid doesn't start
   eleven downloads.
7. Group labels and "AI VIDEO EDITOR" are typed in normal case and uppercased by CSS (looks
   identical; screen readers read the words instead of letters).
8. Contact shows the email and the OnlineJobs.ph link as plain lines, without "Email:"/"Links:" labels.
9. Lightbox backdrop is near-black (`#111` at 90%), which suits video better than white.
10. Card text: title 16px below the frame, description 4px below the title.
11. On hover the video frame lifts (with its shadow); the title and description under it stay put,
    because a shadow around plain text on white would read as a box.
12. The Real Estate card previews and opens on its first video. Its "3 videos" tag is a small dark
    pill at the frame's top-left, styled like the Play pill.
13. Lightbox videos stop at their end (no loop, no auto-advance to the next Real Estate video).
    Hover previews loop.
14. The phone menu closes when a link is tapped, on Esc, and on a second tap of the menu button.
15. The lightbox has a visually hidden title ("Zunari video") so screen readers announce what opened.

## 15. Left to the builder

Exact pixel spacing within these rules, hamburger icon drawing, shadow values, the OG card's exact
composition, and how the build plan orders the work.
