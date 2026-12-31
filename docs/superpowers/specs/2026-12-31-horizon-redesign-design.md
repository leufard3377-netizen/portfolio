# Horizon redesign: design

Date: 2026-12-31 · Status: approved by Ford on 2026-12-31 · New look for both pages. It replaces the visual
and animation parts of `2026-12-09-portfolio-site-design.md` and the layout colours of
`2026-12-23-how-i-work-design.md`. Whatever this document does not mention stays as it is.

## 1. Intent

Ford sends this site with his job applications. His goal: "increase job finding rate, make website
portfolio as presentable as possible". The white page is replaced by the world of his own showreel: a
night scene with line mountains, a mirror floor and one electric-blue line, in 3D, with his videos
standing in it.

Success: within three seconds someone hiring sees who Ford is, his work and how to reach him. The page
itself is a sample of his craft. Nothing on it makes the work harder to watch.

Ford picked this look from three working samples and answered two rounds of questions. The samples, the
mock-up of the whole page and the full record of decisions are private (`review/2026-12-31/`,
git-ignored).

## 2. Goals, non-goals, anti-goals

**Goals**
- One 3D world on the home page, from the first screen to the contact block. The How I Work page wears
  the same colours and type, without the 3D.
- First screen: name, job, showreel, five chosen videos, and the three facts an employer checks first.
- Every video is visible on the page. It plays silently in its card and opens large with sound.
- A new picture for every video card.
- Visitors decide about motion: an "Effects" switch that is remembered.

**Non-goals:** prices, a phone number, a contact form, a service list, a blog, a new web address, new
text or numbers on the How I Work page, more videos than today.

**Anti-goals** (a failure even if everything works)
- Text that waits for an effect, or an effect that stands in front of text.
- Stutter on an ordinary laptop.
- A video that cannot be reached without 3D, without JavaScript or without a mouse.
- A card picture that shows something other than its video, or letters drawn by AI.
- Two videos playing at once, or sound that nobody asked for.

## 3. Constraints

- Plain HTML, CSS and JavaScript, no build step, no libraries, relative paths, GitHub Pages.
- No request to another server. The web font moves from Google into the site.
- The page's own animations change only `transform` and `opacity`, with the easing
  `cubic-bezier(0.2, 0.7, 0.2, 1)`. The 3D scene is drawn by the graphics chip.
- WCAG AA contrast, visible keyboard focus, touch targets of at least 44 px.
- Originals in `raw/` are never changed and never committed. No file over 50 MB.
- Nothing is committed or pushed without Ford's OK. The live site stays as it is until he approves the
  finished new one.

## 4. Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| A small 3D engine of our own for the first screen, the browser's built-in 3D (CSS) for the rows of cards | Cards stay real links and real text, work without the graphics chip, and stay sharp and light on phones. Reflections in the rows are simpler than in the first screen: no ripples | **Recommended.** Built as a mock-up, it holds 60 frames a second |
| The whole page in one 3D canvas | One floor from top to bottom. Text and links must follow the canvas frame by frame, which shakes; nothing works when the canvas fails; phones run hot | Not chosen |
| A ready-made 3D library (Three.js) | Less code of our own. Several hundred kilobytes for one scene, and a dependency to keep up to date | Not chosen |

## 5. Look

| Token | Value | Use | Contrast on ink |
|---|---|---|---|
| ink | `#05070B` | page background, text on the white button | |
| white | `#F4F7FC` | headings, main button | 18.8 |
| silver | `#C3CCD9` | running text | 12.4 |
| steel | `#7F8CA0` | small text | 5.9 |
| ice | `#8FB0FF` | links in text | 9.4 |
| blue | `#2F6BFF` | the line, glows, the switch; never text | 4.5 |

- **Type:** TikTok Sans (SIL Open Font License 1.1; the licence file lies next to the font). One WOFF
  file of about 76 KB: Latin with accents, weights 400 to 700, widths 100 to 150. The name and headings are wide
  (150), titles 135, running text 100. Fallback: Segoe UI, Arial. Nothing moves when the font arrives.
- **The line** is the thread of the page. It is the horizon of the first screen and of every row, it
  runs behind the portrait and it closes the contact block. The thin reading-progress bar at the very top
  has the same blue.
- Calm where people read: About and How I Work have no moving backgrounds.

## 6. Home page, in page order

**Menu:** Leufard Vallega (back to the top), Work, About, How I Work, Contact, and the switch "Effects".
A dark fade appears behind it after scrolling. On phones the links sit behind the menu button, as
today, and the switch is in the opened menu. The active section stays marked.

**First screen**
- `h1` "Leufard Vallega", "AI Video Editor", "Short-form videos that stop the scroll." The changing
  endings of that sentence go.
- Six screens on the mirror floor. The showreel stands in the middle. Left of it Bathroom Renovation, then Real
  Estate Reel; right of it WashWeb, Zunari, Motivational Reel. All six fit in the window at every computer
  size: the group is measured against the text above and the buttons below, and scaled to fit.
- The screen in the middle plays silently. Under it a button names it: "Play Showreel".
- A click on any screen turns it to the middle and opens it large with sound, with the same videos as its
  card below. Swipe, drag and the arrow keys turn the group without opening anything. It never turns by
  itself.
- On phones and in tall windows the name takes two lines. The screen in the middle fills most of the width, and the
  edges of its neighbours show that there is more to swipe to.
- Buttons "View work" and "Contact".
- Facts: "Full time, 40 hours a week", "Open to US hours", "First cut within 24 hours".
- Scrolling flies over the screens towards the mountains, then the work begins.

**Selected Work.** Each group is one curved row on the mirror floor, with the mountains and the line
behind it. Titles and descriptions stand under the cards and stay word for word as they are today.
1. UGC Ads: Steam Grooming Brush, Hair Peps, Zunari, Luneva, Brightday, Aurelle
2. Social Reels: Bathroom Renovation (3 videos), WashWeb, Real Estate Reel (3 videos), Salmon Recipe
3. One row for two groups. 3D Animation VSLs: Eureka App, BetterBlend. Captioned Shorts: Motivational Reel,
   Podcast Clips

A card under the mouse comes forward, turns with the pointer, gets a blue edge and plays silently after
120 ms; its neighbours grow darker. A click opens it large with sound.

**About**
- The portrait with its white background cut out, the line behind it. Face, hair and suit untouched, shown
  small because the file is 448 x 575 px.
- `h2` "I make the whole video, from hook to final cut."
- "I'm Ford, an AI video editor. I write the hook, make the AI clips, voice and music, and edit them into
  one short video. I also cut footage you already have. For a video of 30 to 90 seconds, the first cut is
  ready within 24 hours after your footage and music arrive."
- "Tools": "Claude Code, Remotion, FFmpeg, MachGen, Wan, MiniMax, Seedance, ElevenLabs, Suno"
- The link to How I Work, with today's words.

**Contact**
- `h2` "Let's work together."
- Buttons "Email Me" and "Copy email". The second one says "Copied" for two seconds and tells screen
  readers so.
- The address as text and the OnlineJobs.ph profile, both with today's links.
- Behind it the mountains and the line as a still picture. The footer keeps its words; the year follows
  the calendar.

**Player:** today's behaviour stays (sound, controls, Esc, Back on phones, arrows and counter for three
videos, focus inside). New: dark, a blue glow, and everything behind it stands still while it is open.

## 7. How I Work page

Same menu, colours, type, player, contact block and footer. The horizon stands as a still picture behind
the title. Texts, numbers, pictures and their order stay exactly as they are. No 3D scene is loaded.

## 8. Behaviour

**Effects switch.** Order of precedence: `?motion=on` or `?motion=off` in the address, then the visitor's
stored choice, then the system setting for reduced motion. It works at once, without a reload.

| | Effects on | Effects off |
|---|---|---|
| First screen | 3D scene moves, middle video plays silently | the same scene as a still picture; a click still opens a video |
| Rows | curved, rise when they come into view, cards answer the mouse | flat, visible at once |
| Silent previews | yes | no |

**Window width.** From 1200 px on, every row shows all its videos. Below that, each group is a swipe row:
the card in the middle stands in front and plays silently, its neighbours turn away, and two round arrow
buttons move it for people who do not swipe. A tap on a neighbour brings it to the middle, a tap on the
middle card opens it.

**Weak or careful devices.** The scene lowers its own sharpness when frames come late. If it still stays
under 30 frames a second it stops and becomes a still picture. With the browser's data saver on, nothing
plays by itself.

**Without 3D or without JavaScript.** The six videos of the first screen are real linked pictures in the
HTML. The scene lifts these same pictures into 3D when it is ready and hides the flat row. Without it, the
flat row stays, over a still picture of the scene. All cards stay links to their MP4 files. The existing
three-second failsafe stays.

**Keyboard and screen readers.** The six links keep their place in the tab order. Focus on one turns its screen
to the middle and rings it, Enter opens it. The canvas is hidden from screen readers. The switch is a real
switch with a name and a state.

**Print:** dark text on white, everything visible, as today.

## 9. Speed

Measured in Edge on the development PC (Intel UHD 620) in a 1920 x 1080 window with one video playing.

| What | Mock-up | Target for the page |
|---|---|---|
| First screen | 60 frames a second | at least 55 |
| Card playing | 60 | at least 55 |
| First scroll through the page in 6 s | 54, longest pause 183 ms | at least 50, no pause above 100 ms |
| Text on screen, empty cache, local server | 0.7 to 2.1 s in three visits | at most 1.0 s every time, before the scene is built |

What the mock-up taught: pictures are unpacked before they come into view; reflections are tiny copies of the
picture (54 px wide), soft without a blur filter; fades are painted into the landscape pictures instead of
masks. This cut the longest pause from 950 to 183 ms. If the last target cannot be met, Ford gets the
number before he approves.

Weight: at most 700 KB before the first video starts. Pictures of a row load shortly before the row comes into view.

## 10. Pictures and videos

- **Card pictures:** 14 new ones, 9:16, made with an image model from a frame of each video. Same person, product
  or place, no captions, no AI letters. Ford approves each one. Two sizes for the web (480 and 720 px wide,
  WebP), about 0.7 and 1.3 MB for all 14. The frames from the videos stay as the player's waiting pictures. The
  showreel keeps its real frame.
- **Silent loops for the first screen:** showreel at 960 x 540, at most 3 MB; the five others 9 seconds at
  432 x 768, at most 0.8 MB each. Only the one in the middle is loaded.
- **Landscape pictures:** taken from the real scene by a script, so they match it: one for rows, one for
  contact and How I Work, one for the first screen without 3D (wide and tall).
- **Link preview (1200 x 630) and icons** in the new look. The browser bar turns ink.
- **Repairs:** a few videos get a corrected version before the release. List and causes are in the private
  record. Ford sees each one first; the original files stay.

## 11. Files

| Path | Change |
|---|---|
| `index.html`, `how-i-work.html` | new order and markup; the inline script also reads the stored choice |
| `css/style.css` | rewritten with the new tokens |
| `js/main.js` | menu, switch, reveal, rows, previews, player, copy button; for both pages |
| `js/scene.js` | new: the 3D first screen. `main.js` loads it only on the home page, with Effects on and WebGL 2 present |
| `assets/font/` | new: the font and its licence |
| `assets/img/thumbs/`, `assets/img/scene/`, `assets/video/loops/` | new pictures and loops |
| `tools/prepare_media.py` | also makes card pictures, loops and the portrait |
| `tools/render_assets.py`, `tools/og-card.html` | link preview, icons and landscape pictures in the new look |
| `README.md` | the new steps for adding a video and changing the first screen |

## 12. Testing

- **Rules that stay:** only transform and opacity, motion only behind the `anim` switch, nothing hidden without
  JavaScript, colours only from the palette, exact texts, alt texts, file sizes, both pages share their common
  parts, every player test, every How I Work text and number.
- **Rules that change:** palette, type scale, font and its host, section order, group order, grid columns, card
  pictures instead of video frames, scripts, hero intro. The tests of the changing sentence go.
- **New tests:** the switch (three sources, stored, works at once), a click, swipe, arrow keys and focus on
  the first screen, never more than one video playing, nothing playing behind the player, swipe rows with
  arrows, the flat row without 3D and without JavaScript, the copy button, loops without sound, no request to
  another server, card pictures complete.
- **By eye:** 390 x 844, 768 x 1024, 1024 x 768, 1366 x 768, 1440 x 900 and 1920 x 1080, Effects on and off.
- **Speed:** the four rows of the table in section 9.
- **Not possible on this PC:** Safari, iPhone, a real Android phone. Before the release Ford opens the finished
  page on his own phone, over his Wi-Fi from this PC, if he agrees to that.

## 13. Order of work and release

1. The nine missing card pictures and the repaired videos. The page can be built while they wait for approval.
2. First screen, rows, About, Contact, then How I Work, link preview and icons.
3. Checks from section 12, then screenshots and the local page for Ford.
4. After his OK, and a separate yes for the push: commit, push, check the live page.
5. Way back: the last version with the white look is commit `17629d5`; one revert restores it.

## 14. Calls made in this design (please check)

- Five videos stand around the showreel, which stays in the middle.
- One click on a screen both turns and opens it.
- The menu follows the new page order, so Work comes before About. "Home" goes; the name leads home.
- Social Reels start with the three that Ford named first.
- The email address stays visible next to the copy button.
- The two 4:5 videos show their full frame only in the player; their cards are 9:16 like all others.
- Cards say what AI made, exactly as today.

## 15. Left to the builder

How the engine is split into functions, class names, the exact angles and distances (the mock-up's values are
the starting point), the order in which pictures are unpacked, how the pictures of the scene are taken.
