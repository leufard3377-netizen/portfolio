import re, sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from htmlkit import parse_html, find_all, shape
from test_media import EXPECTED_SIZES
from test_site import meta_map

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://leufard3377-netizen.github.io/portfolio/"
DESCRIPTION = "How Leufard Vallega (Ford) directs AI video: what one reel cost, which AI clips failed the check, and how they were fixed."
# Every text of the page above the contact block, in page order. Numbers and quotes come from project files.
COPY = [
    "How I Work",
    "I set the brief, the budget and the rules. AI makes the clips and runs the edit. Then every piece gets checked, and what fails is fixed.",
    "Every AI image and clip made for my real estate reel",
    "The reel",
    "35 pieces, 3 failed, $2.81",
    "The price covers all 17 images and 18 clips, the failed ones too, and all three versions of the reel. My Claude plan and the music aren't in it.",
    'My limit was $10. My brief also said: "Generate one cheap preview shot first. Check it for warping, flicker and broken architecture, '
    'then batch the rest. Regenerate only the shots that fail, and at most once each."',
    "15 images that passed", "$0.60", "17 clips that passed", "$2.01", "3 that failed", "$0.20", "Total", "$2.81",
    "What failed, and the fix",
    "For the reel, Claude Code looked at stills from the start to the end of every clip, and threw out the pieces that broke my rules. "
    "For the WashWeb ad, I sent the clip back myself.",
    "Two rooms in one", "The AI stacked one living room on top of another. A new prompt turned the whole photo vertical instead.",
    "The pool grew walls", "After one second the water became a raised box. The new clip has a slower camera move.",
    "The dry driveway turned to water", "The new prompt asked for dry concrete the whole time, with no water and no reflections.",
    "My note on the first version of the Eureka ad", '"the 3d text on beats design seems very basic"',
    "I had the words rebuilt: glossy 3D letters with real depth, and one big word on each beat.",
    "One reel, three openings",
    "Only the first 3 seconds change. After that the three reels are the same, frame for frame.",
    "The two extra openings reuse clips I already had, so they cost $0.",
    "A mistake that became a check",
    "In a 10-minute talking-video test, Whisper wrote one line about 30 times over 27 seconds of music. "
    "I ran that part again with other settings and checked it by ear.",
    "Now my transcript tool looks for repeated lines by itself and listens to that part again.",
    "4:10.2", "The last sentence before the music.", "4:14.0", "This line is wrong.", "4:14.9", "This line is wrong.",
    "4:15.8", "This line is wrong.", "27 more times", "4:41.6", "The first sentence after the music.",
    "Re-created example. The real test is confidential.",
]
PLAYERS = [  # in page order: file, name of the link
    ("real-estate-1", "Play the reel"),
    ("pool-failed", "Play the failed pool clip"), ("pool-used", "Play the pool clip that was used"),
    ("driveway-failed", "Play the failed driveway clip"), ("driveway-used", "Play the driveway clip that was used"),
    ("real-estate-1", "Play opening 1: Would you live here?"), ("real-estate-2", "Play opening 2: Could you get used to this?"),
    ("real-estate-3", "Play opening 3: Dream home or too much?"),
]

def classes(node):
    return node.attrs.get("class", "").split()
def lineage(node):
    while node is not None:
        yield node
        node = node.parent

class HowPageTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.doc = parse_html(ROOT / "how-i-work.html")
        cls.home = parse_html(ROOT / "index.html")
        cls.main = find_all(cls.doc, "main")[0]
        cls.sections = find_all(cls.main, "section")

    def test_exact_copy_in_page_order(self):
        text, at = self.main.text(), 0
        for s in COPY:
            found = text.find(s, at)
            self.assertNotEqual(found, -1, f"missing or out of order: {s}")
            at = found + len(s)
        self.assertTrue(text[at:].strip().startswith("Let's work together."), text[at:][:80])

    def test_no_dashes_in_the_text(self):
        self.assertNotRegex(find_all(self.doc, "body")[0].text() + find_all(self.doc, "title")[0].text(), "[\u2013\u2014]")

    def test_landmarks_and_menu(self):
        skip = find_all(self.doc, "a", cls="skip-link")[0]
        self.assertEqual((skip.attrs["href"], self.main.attrs.get("id")), ("#main", "main"))
        self.assertEqual([len(find_all(self.doc, t)) for t in ("header", "main", "footer")], [1, 1, 1])
        self.assertEqual([s.attrs.get("id") for s in self.sections], [None] * 5 + ["contact"])
        nav = find_all(self.doc, "nav")[0]
        self.assertEqual((nav.attrs.get("id"), nav.attrs.get("aria-label")), ("nav-menu", "Main"))
        links = find_all(nav, "a", cls="nav__link")
        self.assertEqual([a.attrs.get("aria-current") for a in links], [None, None, "page", None])
        self.assertEqual(["is-active" in classes(a) for a in links], [False, False, True, False])

    def test_heading_outline(self):
        self.assertEqual([h.text() for h in find_all(self.doc, "h1")], ["How I Work"])
        self.assertEqual([h.text() for h in find_all(self.doc, "h2")],
                         ["35 pieces, 3 failed, $2.81", "What failed, and the fix", "My note on the first version of the Eureka ad",
                          "One reel, three openings", "A mistake that became a check", "Let's work together."])
        self.assertEqual([h.text() for h in find_all(self.doc, "h3")],
                         ["Two rooms in one", "The pool grew walls", "The dry driveway turned to water"])
        self.assertEqual(find_all(self.doc, "h4"), [])

    def test_contact_sheet(self):
        """35 pieces in the order they were made; 1, 2 and 34 failed; the finished reel closes the sheet."""
        figure = find_all(self.sections[0], "figure")[0]
        self.assertEqual(find_all(figure, "figcaption")[0].text(), "Every AI image and clip made for my real estate reel")
        items = find_all(figure, cls="sheet__item")
        pictures = [find_all(i, "img")[0] for i in items]
        self.assertEqual([p.attrs["src"] for p in pictures],
                         [f"assets/img/how/piece-{n:02d}.jpg" for n in range(1, 36)] + ["assets/img/how/reel.jpg"])
        for n, (item, picture) in enumerate(zip(items, pictures), 1):
            failed = n in (1, 2, 34)
            self.assertEqual("sheet__item--failed" in classes(item), failed, n)
            crosses = find_all(item, "svg", cls="sheet__cross")
            self.assertEqual(len(crosses), int(failed), n)
            self.assertTrue(all(c.attrs.get("aria-hidden") == "true" for c in crosses), n)
            self.assertEqual((picture.attrs["width"], picture.attrs["height"]), ("174", "310"), n)
            self.assertNotIn("loading", picture.attrs, f"{n}: the sheet is on the first screen")
            if failed:
                self.assertRegex(picture.attrs["alt"], r"^Failed (image|clip): \w", n)
            elif n < 36:
                self.assertEqual(picture.attrs["alt"], "", n)
        self.assertEqual([n for n, i in enumerate(items, 1) if i.tag == "a"], [36])
        self.assertTrue(pictures[-1].attrs["alt"])

    def test_horizon_behind_the_title(self):
        """One still picture of the scene, a decoration, before the title. No other picture of the page is one."""
        scenes = [i for i in find_all(self.doc, "img") if i.attrs["src"].startswith("assets/img/scene/")]
        self.assertEqual([(i.attrs["src"], i.attrs["alt"], classes(i)) for i in scenes], [("assets/img/scene/contact.webp", "", ["how__land"])])
        self.assertIn(self.sections[0], list(lineage(scenes[0])))
        order = [n for n in find_all(self.sections[0]) if n is scenes[0] or n.tag == "h1"]
        self.assertEqual([n.tag for n in order], ["img", "h1"])

    def test_the_numbers_add_up(self):
        """The heading, the sheet, the text and the price table tell the same story."""
        def cents(s):
            dollars, _, rest = s.strip().lstrip("$").partition(".")
            return int(dollars) * 100 + int(rest)
        pieces, failed, total = re.fullmatch(r"(\d+) pieces, (\d+) failed, (\$\d+\.\d\d)", find_all(self.doc, "h2")[0].text()).groups()
        sheet = find_all(self.sections[0], cls="sheet__item")
        self.assertEqual((int(pieces), int(failed)), (len(sheet) - 1, len(find_all(self.sections[0], cls="sheet__item--failed"))))
        rows = [(find_all(r, "th")[0], find_all(r, "td")[0].text()) for r in find_all(find_all(self.doc, "table", cls="price")[0], "tr")]
        self.assertTrue(all(th.attrs.get("scope") == "row" for th, _ in rows))
        counts = [int(th.text().split()[0]) for th, _ in rows[:-1]]
        self.assertEqual((sum(counts), counts[-1]), (int(pieces), int(failed)))
        self.assertEqual(sum(cents(price) for _, price in rows[:-1]), cents(rows[-1][1]))
        self.assertEqual((rows[-1][0].text(), rows[-1][1]), ("Total", total))
        images, clips = map(int, re.search(r"all (\d+) images and (\d+) clips", self.sections[0].text()).groups())
        self.assertEqual(images + clips, int(pieces))

    def test_tags_name_the_right_picture(self):
        """Failed next to used, before next to after: a swap would turn the evidence around."""
        seen = []
        for tag in find_all(self.main, cls="card__tag"):
            picture = find_all(tag.parent, "img")[0].attrs["src"].rsplit("/", 1)[1]
            seen.append((picture, tag.text(), "card__tag--used" in classes(tag)))
        self.assertEqual(seen, [
            ("living-room-failed.jpg", "Failed", False), ("living-room-used.jpg", "Used", True),
            ("pool-failed.jpg", "Failed", False), ("pool-used.jpg", "Used", True),
            ("driveway-failed.jpg", "Failed", False), ("driveway-used.jpg", "Used", True),
            ("eureka-before.jpg", "Before", False), ("eureka-after.jpg", "After", True)])
        self.assertEqual([len(find_all(p, "img")) for p in find_all(self.main, "li", cls="pair")], [2, 2, 2])

    def test_pictures_below_the_first_screen(self):
        rest = [i for s in self.sections[1:] for i in find_all(s, "img")]
        self.assertEqual(len(rest), 11)
        for i in rest:
            src = i.attrs["src"]
            size = EXPECTED_SIZES[Path(src).stem] if "/posters/" in src else (540, 960)
            self.assertEqual((i.attrs["width"], i.attrs["height"]), tuple(map(str, size)), src)
            self.assertEqual((i.attrs.get("loading"), i.attrs.get("decoding")), ("lazy", "async"), src)
            self.assertTrue(i.attrs["alt"], src)

    def test_players(self):
        links = [a for a in find_all(self.doc, "a") if "data-videos" in a.attrs]
        self.assertEqual([(Path(a.attrs["href"]).stem, a.attrs["aria-label"]) for a in links], PLAYERS)
        for a, (slug, label) in zip(links, PLAYERS):
            self.assertEqual((a.attrs["href"], a.attrs["data-videos"]), (f"assets/video/{slug}.mp4",) * 2)
            self.assertEqual((a.attrs["data-w"], a.attrs["data-h"]), tuple(map(str, EXPECTED_SIZES[slug])), label)
            title = a.attrs["data-title"]
            self.assertEqual("Play " + title[0].lower() + title[1:], label)
        cards = find_all(self.main, "a", cls="card__media")
        self.assertEqual(cards, links[1:], "every player but the reel tile previews like a card")
        for a in cards:
            self.assertIn("card", classes(a.parent))
            video = find_all(a, "video", cls="card__video")[0]
            self.assertEqual((video.attrs.get("preload"), "src" in video.attrs), ("none", False))
            for flag in ("muted", "loop", "playsinline"):
                self.assertIn(flag, video.attrs)
            self.assertIn("Play", find_all(a, cls="card__pill")[0].text())

    def test_the_example_says_that_it_is_one(self):
        figure = [f for f in find_all(self.doc, "figure") if find_all(f, "ul", cls="log")]
        self.assertEqual(len(figure), 1)
        self.assertEqual([c.text() for c in find_all(figure[0], "figcaption")], ["Re-created example. The real test is confidential."])

    def test_shared_parts_match_the_home_page(self):
        """The site has no build step, so these parts stand in both files."""
        def parts(doc):
            head = find_all(doc, "head")[0]
            return {
                "head script": [shape(n) for n in find_all(head, "script")],
                "links": [shape(n) for n in find_all(head, "link") if n.attrs.get("rel") != "canonical"],
                "viewport and colour": [shape(n) for n in find_all(head, "meta") if n.attrs.get("name") in ("viewport", "theme-color") or "charset" in n.attrs],
                "progress bar": [shape(n) for n in find_all(doc, cls="progress")],
                "skip link": [shape(n) for n in find_all(doc, cls="skip-link")],
                "menu button": [shape(n) for n in find_all(doc, cls="nav__toggle")],
                "menu underline": [shape(n) for n in find_all(doc, cls="nav__indicator")],
                "effects switch": [shape(n) for n in find_all(doc, "button", cls="switch")],
                "contact": [shape(n) for n in find_all(doc, "section", id="contact")],
                "footer": [shape(n) for n in find_all(doc, "footer")],
                "player": [shape(n) for n in find_all(doc, id="lightbox")],
            }
        home, page = parts(self.home), parts(self.doc)
        for name, want in home.items():
            self.assertTrue(want, name)
            self.assertEqual(page[name], want, name)

    def test_head(self):
        self.assertEqual(find_all(self.doc, "html")[0].attrs.get("lang"), "en")
        self.assertEqual(find_all(self.doc, "title")[0].text(), "How I Work | Leufard Vallega")
        meta, home = meta_map(self.doc), meta_map(self.home)
        own = {"description": DESCRIPTION, "og:title": "How I Work | Leufard Vallega", "og:description": DESCRIPTION, "og:url": SITE + "how-i-work.html"}
        self.assertEqual(meta, {**home, **own})
        self.assertEqual([l.attrs["href"] for l in find_all(self.doc, "link") if l.attrs.get("rel") == "canonical"], [SITE + "how-i-work.html"])

    def test_only_the_first_section_skips_the_fade_in(self):
        reveals = [n for n in find_all(self.main) if "reveal" in classes(n)]
        self.assertEqual([n for n in reveals if self.sections[0] in lineage(n)], [])
        for s in self.sections[1:]:
            for tag in ("h2", "h3", "p", "img", "li", "figure"):
                for n in find_all(s, tag):
                    self.assertEqual(sum("reveal" in classes(a) for a in lineage(n)), 1, f"{n.tag}: {n.text()[:40]} {n.attrs}")
