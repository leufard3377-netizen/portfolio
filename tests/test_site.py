import re, subprocess, sys, unittest
from pathlib import Path
from urllib.parse import urlparse
sys.path.insert(0, str(Path(__file__).resolve().parent))
from htmlkit import parse_html, find_all
from test_media import EXPECTED_SIZES, LOOPS
from prepare_media import probe

ROOT = Path(__file__).resolve().parents[1]
PAGES = ("index.html", "how-i-work.html")
GROUPS = [
    ("UGC Ads", [
        ("Steam Grooming Brush", "AI-generated ad for a horse grooming brush.", ["steam-brush"]),
        ("Hair Peps", "Hair care UGC ad with an AI-made presenter.", ["hair-peps"]),
        ("Zunari", "AI-generated UGC ad for a fresh orange juice brand.", ["zunari"]),
        ("Luneva", "AI-generated UGC ad in Polish for a foundation stick.", ["luneva"]),
        ("Brightday", "AI-generated UGC ad about a morning routine.", ["brightday"]),
        ("Aurelle", "AI-generated UGC ad for the Aurelle diffuser.", ["aurelle"])]),
    ("Social Reels", [
        ("Bathroom Renovation", "Three reels of an AI-made bathroom: before and after, plus tips.", ["bathroom-1", "bathroom-2", "bathroom-3"]),
        ("WashWeb", "Car detailing reel: real footage mixed with AI shots.", ["washweb"]),
        ("Real Estate Reel", "Property showcase reels of an AI-made house.", ["real-estate-1", "real-estate-2", "real-estate-3"]),
        ("Salmon Recipe", "One-pan, 35-minute cooking reel with AI-made footage.", ["salmon-recipe"])]),
    ("3D Animation VSLs", [
        ("Eureka App", "3D animated video sales letter for a rewards app.", ["eureka-app"]),
        ("BetterBlend", "AI-generated VSL for a dog supplement, with 3D gut animation.", ["betterblend"])]),
    ("Captioned Shorts", [
        ("Motivational Reel", "Psychology-driven edit of AI-made clips with dynamic captions.", ["motivational-reel"]),
        ("Podcast Clips", "Podcast-style clip with an AI-made host and b-roll.", ["podcast-clips"])]),
]
ROWS = [["UGC Ads"], ["Social Reels"], ["3D Animation VSLs", "Captioned Shorts"]]  # the last row holds two groups
CARD_PICTURES = {slugs[0]: slugs[0].removesuffix("-1") for _, cards in GROUPS for _, _, slugs in cards}
SCREENS = ["Bathroom Renovation", "Real Estate Reel", "Showreel", "WashWeb", "Zunari", "Motivational Reel"]  # from left to right
LOOPS_IN_LINK_ORDER = ["bathroom-1", "real-estate-1", "showreel", "washweb", "zunari", "motivational-reel"]
assert sorted(LOOPS_IN_LINK_ORDER) == sorted(LOOPS)
NO_AI_FOOTAGE = ["Eureka App"]  # every other card has to say that AI made something in it
ABOUT_LINK = "See how I work: what one reel cost, what failed and how it was fixed."
COPY = [  # section 6 of the design, word for word
    "Leufard Vallega", "AI Video Editor", "Short-form videos that stop the scroll.", "Play Showreel", "View work", "Contact",
    "Full time, 40 hours a week", "Open to US hours", "First cut within 24 hours", "Selected Work",
    "I make the whole video, from hook to final cut.",
    "I'm Ford, an AI video editor. I write the hook, make the AI clips, voice and music, and edit them into one short video. "
    "I also cut footage you already have. For a video of 30 to 90 seconds, the first cut is ready within 24 hours after your "
    "footage and music arrive.",
    "Claude Code, Remotion, FFmpeg, MachGen, Wan, MiniMax, Seedance, ElevenLabs, Suno",
    ABOUT_LINK, "Let's work together.", "leufard3377@gmail.com", "OnlineJobs.ph profile", "Email Me", "© 2026 Leufard Vallega",
]
GONE = ["Services", "Your Vision", "A few recent projects", "I turn ideas into", "tell a story", "View Work"]
DESCRIPTION = ("Leufard Vallega (Ford) is an AI video editor making short-form videos that stop the scroll: "
               "AI UGC ads, social reels, captioned shorts and 3D animation VSLs.")

HEAD_SCRIPT = """
  (function (d) {
    var q = /[?&]motion=(on|off)\\b/.exec(location.search), s = null;
    try { s = localStorage.getItem('lv-effects'); } catch (e) {}
    var on = q ? q[1] === 'on' : s === 'on' || s === 'off' ? s === 'on' : !matchMedia('(prefers-reduced-motion: reduce)').matches;
    d.classList.add('js');
    if (on) d.classList.add('anim');
    setTimeout(function () { if (!window.__lv) d.classList.remove('js', 'anim'); }, 3000);
  })(document.documentElement);
"""
MENU = {"index.html": [("#work", "Work"), ("#about", "About"), ("how-i-work.html", "How I Work"), ("#contact", "Contact")],
        "how-i-work.html": [("index.html#work", "Work"), ("index.html#about", "About"), ("how-i-work.html", "How I Work"), ("#contact", "Contact")]}
VERSIONED = ("css/style.css", "js/main.js", "js/scene.js")

def meta_map(doc):
    return {m.attrs.get("name") or m.attrs.get("property"): m.attrs.get("content") for m in find_all(doc, "meta")}

def pixels(path):
    """All pixels of a picture as (r, g, b); what is see-through counts as black."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vf", "format=rgba,premultiply=inplace=1,format=rgb24", "-f", "rawvideo", "-"], check=True, capture_output=True).stdout
    return list(zip(raw[0::3], raw[1::3], raw[2::3]))

class SiteTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.doc = parse_html(ROOT / "index.html")
        cls.text = find_all(cls.doc, "body")[0].text()

    def test_exact_copy_is_on_the_page(self):
        for s in COPY:
            self.assertIn(s, self.text)
        for s in GONE:
            self.assertNotIn(s, self.text)
        self.assertEqual([li.text() for li in find_all(find_all(self.doc, "ul", cls="hero__facts")[0], "li")],
                         ["Full time, 40 hours a week", "Open to US hours", "First cut within 24 hours"])
        [tools] = find_all(self.doc, "p", cls="about__tools")
        self.assertEqual(tools.text(), "Tools Claude Code, Remotion, FFmpeg, MachGen, Wan, MiniMax, Seedance, ElevenLabs, Suno")

    def test_no_price_and_no_phone_number(self):
        """Ford's choice: neither stands on the page."""
        self.assertNotRegex(self.text, r"[$₱]|(?i:per hour|/ ?hour|hourly)")
        self.assertNotRegex(re.sub(r"[ ().+-]", "", self.text), r"\d{7}")

    def test_landmarks_and_nav(self):
        skip = find_all(self.doc, "a", cls="skip-link")[0]
        self.assertEqual((skip.attrs["href"], skip.text()), ("#main", "Skip to content"))
        self.assertEqual([len(find_all(self.doc, t)) for t in ("header", "main", "footer")], [1, 1, 1])
        self.assertEqual(find_all(self.doc, "main")[0].attrs.get("id"), "main")
        self.assertEqual([s.attrs["id"] for s in find_all(self.doc, "section")], ["home", "work", "about", "contact"])
        for page, home in (("index.html", "#home"), ("how-i-work.html", "index.html")):
            doc = parse_html(ROOT / page)
            [nav] = find_all(doc, "nav")
            self.assertEqual((nav.attrs.get("id"), nav.attrs.get("aria-label")), ("nav-menu", "Main"))
            self.assertEqual([(a.attrs["href"], a.text()) for a in find_all(nav, "a")], MENU[page])
            [switch] = find_all(nav, "button")
            self.assertEqual([switch.attrs.get(k) for k in ("class", "type", "role", "aria-checked")], ["switch", "button", "switch", "false"])
            self.assertEqual(switch.text().strip(), "Effects")
            [brand] = find_all(doc, "a", cls="nav__brand")
            self.assertEqual((brand.attrs["href"], brand.text()), (home, "Leufard Vallega"))
            [toggle] = find_all(doc, "button", cls="nav__toggle")
            self.assertEqual((toggle.attrs["aria-controls"], toggle.attrs["aria-expanded"]), ("nav-menu", "false"))

    def test_heading_outline(self):
        self.assertEqual([(h.tag, h.text()) for h in find_all(self.doc) if re.fullmatch(r"h\d", h.tag)],
                         [("h1", "Leufard Vallega"), ("h2", "Selected Work")]
                         + [x for g, cards in GROUPS for x in [("h3", g)] + [("h4", title) for title, _, _ in cards]]
                         + [("h2", "I make the whole video, from hook to final cut."), ("h2", "Let's work together.")])

    def test_reveal_targets(self):
        """What rises when it comes into view. The first screen is not among it: it stands there at once."""
        targets = [n for n in find_all(self.doc) if "reveal" in n.attrs.get("class", "").split()]
        self.assertEqual([(n.tag, n.attrs["class"].split()[0]) for n in targets],
                         [("h2", "section__title")]
                         + [x for _, cards in GROUPS for x in [("h3", "row__title")] + [("li", "card")] * len(cards)]
                         + [("div", "about__portrait"), ("h2", "section__title"), ("p", "about__body"), ("p", "about__tools"), ("p", "about__more"),
                            ("h2", "section__title"), ("p", "contact__cta"), ("p", "contact__line"), ("p", "contact__line")])

    def test_first_screen(self):
        """Six linked pictures from left to right, each with the same films as its card."""
        [view] = find_all(find_all(self.doc, "section", id="home")[0], "div", cls="hero__view")
        self.assertEqual([(n.tag, n.attrs.get("class", "")) for n in view.elements()],
                         [("h1", "hero__name"), ("picture", ""), ("div", "hero__text"), ("div", "hero__stage"), ("div", "hero__foot")])
        source, land = view.elements()[1].elements()
        self.assertEqual((source.attrs, land.attrs["src"], land.attrs["alt"]),
                         ({"media": "(max-aspect-ratio: 5/4)", "srcset": "assets/img/scene/tall.webp"}, "assets/img/scene/wide.webp", ""))
        cards = {a.attrs["data-title"]: a for a in find_all(find_all(self.doc, "section", id="work")[0], "a", cls="card__media")}
        links = find_all(find_all(view, "ul", cls="hero__screens")[0], "a")
        self.assertEqual([a.attrs["data-title"] for a in links], SCREENS)
        for a, title, loop in zip(links, SCREENS, LOOPS_IN_LINK_ORDER):
            films = ["assets/video/showreel.mp4"] if title == "Showreel" else cards[title].attrs["data-videos"].split()
            size = EXPECTED_SIZES[films[0].split("/")[-1].removesuffix(".mp4")]
            self.assertEqual((a.attrs["href"], a.attrs["data-videos"].split()), (films[0], films), title)
            self.assertEqual((a.attrs["data-w"], a.attrs["data-h"]), tuple(map(str, size)), title)
            self.assertEqual((a.attrs["aria-label"], a.attrs["draggable"]), (f"Play {title}", "false"))
            [img], [v] = find_all(a, "img", cls="card__poster"), find_all(a, "video", cls="card__video")
            picture, w, h = ("showreel-960", 960, 540) if title == "Showreel" else (CARD_PICTURES[loop] + "-480", 480, 853)
            self.assertEqual((img.attrs["src"], img.attrs["width"], img.attrs["height"], img.attrs["alt"]),
                             (f"assets/img/thumbs/{picture}.webp", str(w), str(h), f"Cover of the {title} video"))
            self.assertNotIn("loading", img.attrs, "the first screen is not lazy")
            self.assertEqual((v.attrs["src"], v.attrs["preload"], v.attrs["aria-hidden"], v.attrs["tabindex"]), (f"assets/video/loops/{loop}.mp4", "none", "true", "-1"))
            for flag in ("muted", "loop", "playsinline"):
                self.assertIn(flag, v.attrs)
        [play] = find_all(view, "button")
        self.assertEqual((play.attrs["class"], play.attrs["type"], play.text()), ("hero__play", "button", "Play Showreel"))
        self.assertEqual([(a.attrs["href"], a.text()) for a in find_all(find_all(view, "p", cls="hero__cta")[0], "a")], [("#work", "View work"), ("#contact", "Contact")])

    def test_about_leads_to_how_i_work(self):
        [line] = find_all(find_all(self.doc, "section", id="about")[0], "p", cls="about__more")
        [link] = find_all(line, "a")
        self.assertEqual((link.attrs, link.text(), line.text()), ({"href": "how-i-work.html"}, ABOUT_LINK, ABOUT_LINK))

    def test_work_groups_and_cards(self):
        groups, rows = dict(GROUPS), find_all(find_all(self.doc, "section", id="work")[0], "div", cls="row")
        self.assertEqual([[h.text() for h in find_all(r, "h3")] for r in rows], ROWS)
        for row, labels in zip(rows, ROWS):
            self.assertEqual(row.attrs["style"].replace(" ", ""), f"--n:{len(find_all(row, 'li', cls='card'))}", labels)
            self.assertEqual([n.attrs["class"] for n in row.elements()], ["row__group"] * len(labels))
            for group, label in zip(row.elements(), labels):
                back, head, wall = group.elements()
                self.assertEqual((back.attrs, [n.attrs["class"] for n in back.elements()]), ({"class": "row__back", "aria-hidden": "true"}, ["row__land", "row__line"]))
                land = back.elements()[0].attrs
                self.assertEqual([land[k] for k in ("src", "alt", "width", "height", "loading")], ["assets/img/scene/row.webp", "", "1920", "972", "lazy"])
                self.assertEqual([(b.attrs["type"], b.attrs["aria-label"]) for b in find_all(find_all(head, "p", cls="row__arrows")[0], "button")],
                                 [("button", "Previous video"), ("button", "Next video")])
                self.assertEqual((wall.tag, wall.attrs["class"], len(wall.elements())), ("ul", "row__wall", len(groups[label])), label)
                for li, (title, desc, slugs) in zip(wall.elements(), groups[label]):
                    [a], [words] = find_all(li, "a", cls="card__media"), find_all(li, "div", cls="card__text")
                    videos = [f"assets/video/{s}.mp4" for s in slugs]
                    self.assertEqual((a.attrs["href"], a.attrs["data-videos"].split(), a.attrs["data-title"]), (videos[0], videos, title))
                    self.assertEqual((a.attrs["data-w"], a.attrs["data-h"]), tuple(map(str, EXPECTED_SIZES[slugs[0]])))
                    self.assertEqual(a.attrs["aria-label"], f"Play {title} videos ({len(slugs)})" if len(slugs) > 1 else f"Play {title} video")
                    [img], [v], name = find_all(a, "img", cls="card__poster"), find_all(a, "video", cls="card__video"), f"assets/img/thumbs/{CARD_PICTURES[slugs[0]]}"
                    self.assertEqual((img.attrs["src"], img.attrs["srcset"], img.attrs["alt"]),
                                     (f"{name}-480.webp", f"{name}-480.webp 480w, {name}-720.webp 720w", f"Cover of the {title} video"))
                    self.assertEqual([img.attrs[k] for k in ("width", "height", "loading")], ["720", "1280", "lazy"])
                    self.assertTrue(img.attrs["sizes"].startswith("(min-width: 1200px) "), title)
                    self.assertEqual(v.attrs.get("preload"), "none")
                    self.assertNotIn("src", v.attrs)
                    for flag in ("muted", "loop", "playsinline"):
                        self.assertIn(flag, v.attrs)
                    self.assertEqual(find_all(a, cls="card__pill")[0].text(), "Play")
                    self.assertEqual([x.text() for x in find_all(a, cls="card__tag")], ["3 videos"] if len(slugs) > 1 else [])
                    self.assertEqual([(n.tag, n.attrs["class"], n.text()) for n in words.elements()], [("h4", "card__title", title), ("p", "card__desc", desc)])

    def test_cards_say_what_ai_made(self):
        """Ford's rule: a video with AI-made footage always says so."""
        silent = [find_all(li, "h4")[0].text() for li in find_all(self.doc, "li", cls="card")
                  if not re.search(r"\bAI\b", find_all(li, "p", cls="card__desc")[0].text())]
        self.assertCountEqual(silent, NO_AI_FOOTAGE)

    def test_portrait_is_in_about(self):
        [box] = find_all(find_all(self.doc, "section", id="about")[0], "div", cls="about__portrait")
        line, img = box.elements()
        self.assertEqual((line.tag, line.attrs["class"], line.attrs["aria-hidden"]), ("i", "about__line", "true"))
        self.assertEqual([img.attrs[k] for k in ("src", "width", "height", "alt")], ["assets/img/portrait.webp", "448", "575", "Portrait of Leufard Vallega"])
        self.assertFalse((ROOT / "assets/img/photo.jpg").exists(), "the photo with the white wall is not needed any more")

    def test_images_have_alt(self):
        """Only the landscapes behind the first screen and the rows are decoration."""
        for img in find_all(self.doc, "img"):
            self.assertEqual(img.attrs.get("alt", None) == "", "/scene/" in img.attrs["src"], img.attrs["src"])

    def test_images_have_size(self):
        for page in PAGES:
            for img in find_all(parse_html(ROOT / page), "img"):
                self.assertTrue(img.attrs.get("width") and img.attrs.get("height"), (page, img.attrs.get("src")))

    def test_local_references_exist(self):
        docs = {page: parse_html(ROOT / page) for page in PAGES}
        for page, doc in docs.items():
            for n in find_all(doc):
                refs = [n.attrs.get("src"), n.attrs.get("href")] + n.attrs.get("data-videos", "").split() + [p.split()[0] for p in n.attrs.get("srcset", "").split(",") if p.strip()]
                for r in refs:
                    if r and not re.match(r"^(https?:|mailto:)", r):
                        path, _, fragment = r.partition("#")
                        path = path.partition("?")[0]
                        self.assertTrue((ROOT / (path or page)).is_file(), (page, r))
                        if fragment:
                            self.assertTrue(find_all(docs[path or page], id=fragment), (page, r))

    def test_nothing_comes_from_another_server(self):
        """Links may lead away; what a page loads by itself may not."""
        for page in PAGES:
            doc = parse_html(ROOT / page)
            for n in find_all(doc):
                loads = [n.attrs.get(k) for k in ("src", "poster", "data-videos")] + [p.split()[0] for p in (n.attrs.get("srcset") or "").split(",") if p.strip()]
                if n.tag == "link" and n.attrs.get("rel") != "canonical":
                    loads.append(n.attrs.get("href"))
                for r in filter(None, loads):
                    self.assertFalse(urlparse(r).netloc, (page, n.tag, r))
            hosts = {urlparse(n.attrs["href"]).hostname for n in find_all(doc, "a") if n.attrs.get("href", "").startswith("http")}
            self.assertEqual(hosts, {"www.onlinejobs.ph"}, page)
            preload = [l.attrs for l in find_all(doc, "link") if l.attrs.get("rel") == "preload" and l.attrs.get("as") == "font"]
            self.assertEqual([(a["href"], a["type"], "crossorigin" in a) for a in preload], [("assets/font/tiktok-sans.woff", "font/woff", True)], page)
        for u in re.findall(r"url\(([^)]*)\)", (ROOT / "css/style.css").read_text(encoding="utf-8")):
            self.assertRegex(u.strip("\"' "), r"^\.\./assets/", "the style sheet")
        for script in ("js/main.js", "js/scene.js"):
            self.assertNotRegex((ROOT / script).read_text(encoding="utf-8"), r"https?://", script)

    def test_scripts(self):
        for page in PAGES:
            doc = parse_html(ROOT / page)
            inline, ext = find_all(doc, "script")
            head = inline.parent
            self.assertEqual((head.tag, inline.attrs), ("head", {}))
            self.assertEqual(inline.text().split(), HEAD_SCRIPT.split(), page)
            kids = head.elements()
            sheets = [kids.index(k) for k in kids if k.tag == "link" and k.attrs.get("rel") == "stylesheet"]
            self.assertLess(kids.index(inline), min(sheets), "the inline script runs before any stylesheet")
            self.assertRegex(ext.attrs.get("src"), r"^js/main\.js\?v=\d+$")
            self.assertIn("defer", ext.attrs)

    def test_version_marks(self):
        """A returning visitor's browser keeps the old style sheet and scripts for ten minutes: a new page asks for new ones."""
        pages = [(ROOT / p).read_text(encoding="utf-8") for p in PAGES]
        found = [m for page in pages for f in VERSIONED[:2] for m in re.findall(re.escape(f) + r"(?:\?v=(\d+))?\"", page)]
        found += re.findall(r"scene\.js(?:\?v=(\d+))?['\"`]", (ROOT / "js/main.js").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(found), 4)
        [mark] = set(found)
        self.assertTrue(mark, "every address carries the mark")
        def published(path):
            shown = subprocess.run(["git", "show", f"origin/main:{path}"], cwd=ROOT, capture_output=True)
            return shown.stdout.replace(b"\r\n", b"\n") if shown.returncode == 0 else None
        old = published("index.html")
        if old is None:
            self.skipTest("no origin/main here")
        if any(published(f) != (ROOT / f).read_bytes().replace(b"\r\n", b"\n") for f in VERSIONED):
            self.assertNotIn(f"style.css?v={mark}\"".encode(), old, "a changed file needs a new mark")

    def test_contact(self):
        block = find_all(self.doc, "section", id="contact")[0]
        anchors = find_all(block, "a")
        mail = [a.text() for a in anchors if a.attrs.get("href") == "mailto:leufard3377@gmail.com"]
        self.assertEqual(mail, ["Email Me", "leufard3377@gmail.com"])
        [copy] = find_all(block, "button")
        self.assertEqual((copy.attrs.get("type"), copy.text()), ("button", "Copy email"))
        [status] = [s for s in find_all(block, "span") if s.attrs.get("role") == "status"]
        self.assertEqual(status.text(), "")
        for page in PAGES:
            [footer] = find_all(parse_html(ROOT / page), "footer")
            self.assertEqual(footer.text().strip(), "© 2026 Leufard Vallega")
            self.assertEqual([s.text() for s in find_all(footer, "span") if "data-year" in s.attrs], ["2026"])
        oj = [a for a in anchors if a.attrs.get("href") == "https://www.onlinejobs.ph/jobseekers/info/2432440"][0]
        self.assertEqual(oj.attrs.get("target"), "_blank")
        self.assertIn("noopener", oj.attrs.get("rel", ""))
        self.assertTrue(oj.text().startswith("OnlineJobs.ph profile"))

    def test_lightbox_markup(self):
        lb = find_all(self.doc, id="lightbox")[0]
        self.assertIn("hidden", lb.attrs)
        dialog = find_all(lb, cls="lightbox__dialog")[0]
        self.assertEqual((dialog.attrs.get("role"), dialog.attrs.get("aria-modal"), dialog.attrs.get("aria-label")), ("dialog", "true", "Video"))
        self.assertEqual([e.attrs["class"].split()[0] for e in dialog.elements()],
                         ["lightbox__close", "lightbox__video", "lightbox__prev", "lightbox__next", "lightbox__count"])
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
        self.assertEqual(meta["theme-color"].upper(), "#05070B")

    SITE = "https://leufard3377-netizen.github.io/portfolio/"
    def test_social_preview_tags(self):
        m = meta_map(self.doc)
        want = {"og:type": "website", "og:site_name": "Leufard Vallega", "og:title": "Leufard Vallega — AI Video Editor",
                "og:description": "Short-form videos that stop the scroll: AI UGC ads, social reels, captioned shorts and 3D animation VSLs.",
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
        for name, size in {"favicon-32.png": 32, "apple-touch-icon.png": 180}.items():
            info = probe(ROOT / "assets/img" / name)
            self.assertEqual((info["width"], info["height"]), (size, size), name)
            px, eighth = pixels(ROOT / "assets/img" / name), size // 8
            for x, y in [(eighth, eighth), (size - 1 - eighth, eighth)]:
                for got, ink in zip(px[y * size + x], (5, 7, 11)):
                    self.assertAlmostEqual(got, ink, delta=3, msg=f"{name}: ground at {x}, {y}")
            light = sum(min(p) > 195 for p in px) / len(px)
            self.assertGreaterEqual(light, 0.03, f"{name}: the letters")
            blue = sum(b > 180 and b > r + 60 for r, g, b in px) / len(px)
            self.assertGreaterEqual(blue, 0.01, f"{name}: the line")
        svg = (ROOT / "assets/img/favicon.svg").read_text("utf-8")
        self.assertNotIn("<text", svg, "letters as shapes: an icon cannot load the page's font")

    def test_social_preview_picture(self):
        """Seen 300 px wide in a chat: night to the corners, the name in white, the blue line."""
        card = ROOT / "assets/img/og.jpg"
        info = probe(card)
        self.assertEqual((info["width"], info["height"]), (1200, 630))
        self.assertLessEqual(card.stat().st_size, 200_000)
        px = pixels(card)
        for x, y in [(5, 5), (1194, 5), (5, 624), (1194, 624)]:
            self.assertLess(max(px[y * 1200 + x]), 60, f"corner {x}, {y}")
        rows = [px[y * 1200:(y + 1) * 1200] for y in range(630)]
        self.assertGreaterEqual(max(sum(b > 200 and b > r + 40 for r, g, b in row) for row in rows[315:]), 300, "the line, below the name")
        name = [y for y, row in enumerate(rows[:300]) if sum(min(p) > 185 for p in row) > 60]
        self.assertGreaterEqual(len(name), 45, "the name: at least 11 px high in a chat")
