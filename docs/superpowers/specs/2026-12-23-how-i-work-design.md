# How I Work page: design

Date: 2026-12-23 · Status: approved by Ford (option 1 of three, chosen from mockups) · Adds a second
page to the site described in `2026-12-09-portfolio-site-design.md`

## 1. Intent

Employers who hire an AI video editor ask how the work gets done. The site shows finished videos and
says nothing about that. This page answers with evidence from real projects: what one reel cost, which
AI pieces failed, how they were fixed. Ford can link straight to it from a job reply.

Success: someone hiring sees within a few seconds that Ford directs the AI and that its output gets
checked, and can look closer at any claim.

## 2. Goals, non-goals, anti-goals

**Goals**
- A page of its own, `how-i-work.html`, in the look of the existing site, for desktop and phone.
- Five pieces of evidence: every AI piece of one reel with its price, three mistakes next to their
  fix, one correction with before and after, one reel with three openings, one tool mistake that
  became a check.
- A menu link on both pages and one line in the About section that leads here.

**Non-goals:** a service list, prices for clients, a process diagram, a blog, a link-preview picture of
its own. The home page keeps its order and content apart from the two links.

**Anti-goals** (a failure even if everything works)
- A number or quote without a source file. The source table is private and lives in the git-ignored
  `review/` folder.
- The name, topic, clip or words of a confidential project anywhere in this repo.
- A promise of views or sales, or a claim that Ford did something Claude Code did.
- The re-created transcript shown without the label that says so.
- Slower or changed behaviour on the home page.

## 3. Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| A page of its own | All five pieces fit, and a job reply can link to it. One more click from the home page | **Chosen by Ford** on 2026-12-23 |
| A section on the home page | Every visitor sees it, but only three short proofs fit, and on a phone the first video would start 1,428 px lower | Not chosen |
| A "Behind this ad" panel on some video cards | The proof sits next to the video, but only 3 of 11 cards would have one, behind a small link | Not chosen |

The first design listed "extra pages" as a non-goal. This page replaces that line; the rest of that
document stays in force (static files, no libraries, relative paths, videos download only when a
visitor asks, transform and opacity only, WCAG AA contrast, everything readable without JavaScript).

## 4. Content (exact text, in page order)

**Menu on both pages:** Home, About, Work, How I Work, Contact.

**About section of the home page**, a new line under the paragraph, as a link to the page:
"See how I work: what one reel cost, what failed and how it was fixed."

**1. Top**
- `h1` "How I Work"
- "I set the brief, the budget and the rules. AI makes the clips and runs the edit. Then every piece gets checked, and what fails is fixed."
- label "Every AI image and clip made for my real estate reel", above the contact sheet: the 35 pieces
  in the order they were made. Pieces 1, 2 and 34 failed: they are grey and faded and carry a cross.
  The last tile is the finished reel, with an accent ring and "▶ The reel".
- `h2` "35 pieces, 3 failed, $2.81"
- "The price covers all 17 images and 18 clips, the failed ones too, and all three versions of the reel. My Claude plan and the music aren't in it."
- "My limit was $10. My brief also said: "Generate one cheap preview shot first. Check it for warping, flicker and broken architecture, then batch the rest. Regenerate only the shots that fail, and at most once each.""
- price table: 15 images that passed $0.60 · 17 clips that passed $2.01 · 3 that failed $0.20 · Total $2.81

**2. What failed, and the fix** (`h2`)
- "For the reel, Claude Code looked at stills from the start to the end of every clip, and threw out the pieces that broke my rules. For the WashWeb ad, I sent the clip back myself."

| Pair (`h3`) | Text | Pictures |
|---|---|---|
| Two rooms in one | The AI stacked one living room on top of another. A new prompt turned the whole photo vertical instead. | two images |
| The pool grew walls | After one second the water became a raised box. The new clip has a slower camera move. | two clips, still at 2.8 s |
| The dry driveway turned to water | The new prompt asked for dry concrete the whole time, with no water and no reflections. | two clips, still at 4.5 s |

Each pair has a dark tag "Failed" and an accent tag "Used".

**3. A correction**
- label "My note on the first version of the Eureka ad"
- quote, word for word: "the 3d text on beats design seems very basic"
- "I had the words rebuilt: glossy 3D letters with real depth, and one big word on each beat."
- the same moment of both versions (11.8 s), tagged "Before" and "After"

**4. One reel, three openings** (`h2`)
- "Only the first 3 seconds change. After that the three reels are the same, frame for frame."
- "The two extra openings reuse clips I already had, so they cost $0."
- the three covers

**5. A mistake that became a check** (`h2`)
- "In a 10-minute talking-video test, Whisper wrote one line about 30 times over 27 seconds of music. I ran that part again with other settings and checked it by ear."
- "Now my transcript tool looks for repeated lines by itself and listens to that part again."
- a transcript: 4:10.2 "The last sentence before the music." · 4:14.0, 4:14.9 and 4:15.8 "This line is wrong." · "27 more times" · 4:41.6 "The first sentence after the music."
- under it: "Re-created example. The real test is confidential."

**6. Contact and footer:** the same block and footer as on the home page.

**Head:** title "How I Work | Leufard Vallega"; description "How Leufard Vallega (Ford) directs AI
video: what one reel cost, which AI clips failed the check, and how they were fixed."; canonical and
`og:url` are the page's own address; the link-preview picture is the site's `og.jpg`.

## 5. Layout

The site's tokens, type scale and spacing. New measures:

| Part | Desktop (1024px and up) | Tablet | Phone (below 768px) |
|---|---|---|---|
| Title | 64px / 700, 56px below the menu | same | 40px (below 600px), 32px below the menu |
| Contact sheet | 12 columns, 3 rows, 8px gap, 6px corners, 9:16 tiles | same | 6 columns, 6 rows, 6px gap |
| Text beside media | text left; right column 340px (prices), 520px (Eureka, transcript), 640px (covers) | text above media | text above media |
| Pairs | 3 per row, 48px by 32px gap | 3 per row | 1 per row |
| Frames | 9:16, 12px corners, 8px between the two of a pair | same | same |

At 1440 x 900 the title, the lead and the whole contact sheet fit on the first screen.

## 6. Behaviour

- **Playing.** The reel tile and the three covers open their reel in the site's video player. The four
  clips of the pool and the driveway open there too, each one alone, without sound. On a computer with
  a mouse they also play in place when the pointer rests on them, like the cards on the home page. The
  living room and Eureka frames are pictures and do nothing.
- **Play sign.** The same as on the home page: "▶ Play" shows on hover with a mouse and always on
  touch screens. The reel tile always shows its sign.
- **Menu.** "How I Work" is the active link on this page (`aria-current="page"`), until the contact
  block takes over at the bottom. On the home page the link has no section, so scrolling never
  activates it.
- **First screen.** The top part shows at once, without an entrance animation. From section 2 on,
  headings, texts, pairs and frames fade up on scroll like on the home page; pairs and covers in one
  row follow each other by 80 ms.
- **Without JavaScript** everything is readable, clips and reels are plain links to their MP4, and on
  phones the five menu links still fit in one row from 360px up.
- **Accessibility.** Passed tiles are decoration (`alt=""`); the three failed tiles, the reel tile and
  every frame have a text. The failed tiles are marked by shape and not by colour alone. The accent
  ring of the reel tile and its keyboard focus look different.
- **Loading.** The sheet pictures together stay under 600 KB. Pictures below the first screen load
  lazily and all carry their size. No clip or reel loads before a visitor asks for it.

## 7. Files

```
how-i-work.html                     the page
css/style.css, js/main.js           new blocks; main.js no longer needs a hero or section links
assets/img/how/piece-01…35.jpg      contact sheet stills, 174x310
assets/img/how/*.jpg                reel tile, living room, Eureka and cover pictures
assets/video/pool-failed|used.mp4, driveway-failed|used.mp4   plus their posters
tools/prepare_media.py              makes all of these from raw/how-i-work/
tests/                              Python tests for the page, browser tests for its behaviour
```

The head script, contact block, footer and player markup stand in both pages, because the site has no
build step. A test keeps them identical.

The AI clips come from the generator without a colour tag. Compared with the picture each was made
from, BT.601 is the closer reading, so the web copies are converted to tagged BT.709. Their sound is
dropped.

## 8. Testing

- Python: exact text, headings, menu, tiles (35, failed 1, 2 and 34), the numbers add up, tags, links
  and sizes, the example label, shared parts identical, local files exist, known hosts only.
- Browser: active link, sheet columns at each width, no sideways scroll at 1440, 1024, 768, 390 and
  320, players open the right file, preview in place, no script errors, no JavaScript, reduced motion,
  and all existing home page tests.
- By hand: screenshots at desktop and phone width; every number and quote against its source file;
  every link opened in a signed-out browser.

## 9. Calls made in this design (Ford checks them on the screenshots)

1. What plays, and that the clips have no sound.
2. The wording of the About line.
3. Three text changes since the mockup. The driveway text now credits the new prompt, because only the
   second prompt asked for dry concrete. "The first Eureka ad" became "the first version of the Eureka
   ad", because there is one ad. The sentence about who checked the reel names Ford's rules.
4. The link-preview picture is shared with the home page.

## 10. Left to the builder

Class names, exact breakpoints inside the rules above, picture quality settings, and the order of the
work. The push is not part of the build: it waits for Ford's yes.
