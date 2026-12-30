import re, subprocess, sys, unittest
from pathlib import Path
from urllib.parse import urlparse
sys.path.insert(0, str(Path(__file__).resolve().parent))
from htmlkit import parse_html, find_all
from test_media import EXPECTED_SIZES
from prepare_media import probe

ROOT = Path(__file__).resolve().parents[1]
PAGES = ("index.html", "how-i-work.html")
GROUPS = [  # the newest work first in each group
    ("UGC Ads", [
        ("Luneva", "AI-generated UGC ad in Polish for a foundation stick.", ["luneva"]),
        ("Steam Grooming Brush", "AI-generated ad for a horse grooming brush.", ["steam-brush"]),
        ("Zunari", "AI-generated UGC ad for a fresh orange juice brand.", ["zunari"]),
        ("Brightday", "AI-generated UGC ad about a morning routine.", ["brightday"]),
        ("Hair Peps", "Hair care UGC ad with an AI-made presenter.", ["hair-peps"]),
        ("Aurelle", "AI-generated UGC ad for the Aurelle diffuser.", ["aurelle"])]),
    ("Social Reels", [
        ("Bathroom Renovation", "Three reels of an AI-made bathroom: before and after, plus tips.", ["bathroom-1", "bathroom-2", "bathroom-3"]),
        ("Real Estate Reel", "Property showcase reels of an AI-made house.", ["real-estate-1", "real-estate-2", "real-estate-3"]),
        ("Salmon Recipe", "One-pan, 35-minute cooking reel with AI-made footage.", ["salmon-recipe"]),
        ("WashWeb", "Car detailing reel: real footage mixed with AI shots.", ["washweb"])]),
    ("Captioned Shorts", [
        ("Motivational Reel", "Psychology-driven edit of AI-made clips with dynamic captions.", ["motivational-reel"]),
        ("Podcast Clips", "Podcast-style clip with an AI-made host and b-roll.", ["podcast-clips"])]),
    ("3D Animation VSLs", [
        ("Eureka App", "3D animated video sales letter for a rewards app.", ["eureka-app"]),
        ("BetterBlend", "AI-generated VSL for a dog supplement, with 3D gut animation.", ["betterblend"])]),
]
NO_AI_FOOTAGE = ["Eureka App"]  # every other card has to say that AI made something in it
ABOUT_LINK = "See how I work: what one reel cost, what failed and how it was fixed."
COPY = [
    "Leufard Vallega", "AI Video Editor", "Short-form videos that stop the scroll.", "tell a story", "sell", "connect",
    "View Work", "Contact", "Your Vision, Creatively Brought to Life",
    "I'm Ford, an AI video editor. I turn ideas into short-form videos — UGC ads, reels and VSLs — built to grab attention and keep it.",
    ABOUT_LINK, "Services", "Selected Work", "A few recent projects.", "Let's work together.", "leufard3377@gmail.com",
    "OnlineJobs.ph profile", "Email Me", "© 2026 Leufard Vallega",
]
SERVICES = ["AI UGC Ads", "Social Reels", "Captioned Shorts", "3D Animation VSLs"]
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
        self.assertEqual([h.text() for h in find_all(self.doc, "h1")], ["Leufard Vallega"])
        self.assertEqual([h.text() for h in find_all(self.doc, "h2")],
                         ["Your Vision, Creatively Brought to Life", "Selected Work", "Let's work together."])
        self.assertEqual([h.text() for h in find_all(self.doc, "h3")], ["Services"] + [g for g, _ in GROUPS])
        self.assertEqual([h.text() for h in find_all(self.doc, "h4")], [t for _, cs in GROUPS for t, _, _ in cs])

    def test_reveal_targets(self):
        targets = (find_all(self.doc, "h2") + find_all(self.doc, "h3") + find_all(self.doc, "li", cls="card")
                   + find_all(self.doc, "p", cls="section__subtitle") + find_all(self.doc, "p", cls="about__body")
                   + find_all(self.doc, "p", cls="about__more")
                   + find_all(self.doc, "p", cls="contact__line") + find_all(self.doc, "p", cls="contact__cta"))
        cards = sum(len(cs) for _, cs in GROUPS)
        self.assertEqual(len(targets), 3 + (1 + len(GROUPS)) + cards + 1 + 1 + 1 + 2 + 1)
        for n in targets:
            self.assertIn("reveal", n.attrs.get("class", "").split(), f"{n.tag}: {n.text()[:30]}")

    def test_about_leads_to_how_i_work(self):
        text = find_all(self.doc, "div", cls="about__text")[0]
        self.assertEqual([(n.tag, n.attrs["class"].split()[0]) for n in text.elements()],
                         [("h2", "section__title"), ("p", "about__body"), ("p", "about__more"), ("h3", "label"), ("ul", "services")])
        [line] = find_all(text, "p", cls="about__more")
        [link] = find_all(line, "a")
        self.assertEqual((link.attrs, link.text(), line.text()), ({"href": "how-i-work.html"}, ABOUT_LINK, ABOUT_LINK))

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

    def test_cards_say_what_ai_made(self):
        """Ford's rule: a video with AI-made footage always says so."""
        silent = [find_all(li, "h4")[0].text() for li in find_all(self.doc, "li", cls="card")
                  if not re.search(r"\bAI\b", find_all(li, "p", cls="card__desc")[0].text())]
        self.assertCountEqual(silent, NO_AI_FOOTAGE)

    def test_showreel_is_in_the_hero(self):
        """The first video on the page: a visitor meets it before the About text and the cards."""
        media = find_all(find_all(self.doc, "section", id="home")[0], "div", cls="hero__media")[0]
        a = find_all(media, "a", cls="card__media")[0]
        self.assertIs(a, find_all(self.doc, "a", cls="card__media")[0])
        w, h = EXPECTED_SIZES["showreel"]
        self.assertEqual((a.attrs["href"], a.attrs["data-videos"]), ("assets/video/showreel.mp4",) * 2)
        self.assertEqual((a.attrs["data-title"], a.attrs["aria-label"]), ("Showreel", "Play Showreel video"))
        self.assertEqual((a.attrs["data-w"], a.attrs["data-h"]), (str(w), str(h)))
        img = find_all(a, "img", cls="card__poster")[0]
        self.assertEqual((img.attrs["src"], img.attrs["alt"]), ("assets/img/posters/showreel.jpg", "Still from the Showreel video"))
        self.assertEqual((img.attrs["width"], img.attrs["height"]), (str(w), str(h)))
        self.assertNotIn("loading", img.attrs, "the first picture on the page is not lazy")
        v = find_all(a, "video", cls="card__video")[0]
        self.assertEqual(v.attrs.get("preload"), "none")
        self.assertNotIn("src", v.attrs)
        self.assertIn("Play showreel", find_all(a, cls="card__pill")[0].text())

    def test_photo_is_in_about(self):
        photos = [i for i in find_all(self.doc, "img") if i.attrs["src"] == "assets/img/photo.jpg"]
        self.assertEqual(photos, find_all(find_all(self.doc, "section", id="about")[0], "img"))
        self.assertEqual(len(photos), 1)

    def test_rotating_tagline(self):
        items = find_all(self.doc, "span", cls="rotator__item")
        self.assertEqual([find_all(i, cls="accent")[0].text() for i in items], ["stop the scroll", "tell a story", "sell", "connect"])
        self.assertTrue(all(i.text().endswith(".") for i in items))
        self.assertEqual(["is-active" in i.attrs.get("class", "").split() for i in items], [True, False, False, False])
        self.assertEqual(find_all(self.doc, "span", cls="hero__line")[0].attrs.get("aria-hidden"), "true")
        tagline = find_all(self.doc, "p", cls="hero__tagline")[0]
        self.assertEqual(find_all(tagline, cls="sr-only")[0].text(), "Short-form videos that stop the scroll.")

    def test_images_have_alt(self):
        for img in find_all(self.doc, "img"):
            self.assertTrue(img.attrs.get("alt"), img.attrs.get("src"))

    def test_images_have_size(self):
        for page in PAGES:
            for img in find_all(parse_html(ROOT / page), "img"):
                self.assertTrue(img.attrs.get("width") and img.attrs.get("height"), (page, img.attrs.get("src")))

    def test_local_references_exist(self):
        docs = {page: parse_html(ROOT / page) for page in PAGES}
        for page, doc in docs.items():
            for n in find_all(doc):
                refs = [n.attrs.get("src"), n.attrs.get("href")] + n.attrs.get("data-videos", "").split()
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
        for name, size in {"favicon-32.png": (32, 32), "apple-touch-icon.png": (180, 180), "og.jpg": (1200, 630)}.items():
            info = probe(ROOT / "assets/img" / name)
            self.assertEqual((info["width"], info["height"]), size, name)
