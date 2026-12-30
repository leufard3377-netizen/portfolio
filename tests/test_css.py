import re, sys, unittest
from collections import namedtuple
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
from test_media import HORIZON
Rule = namedtuple("Rule", "media selectors decls")
ANIM = re.compile(r"^(html)?\.anim\b")
HOVER = "(hover: hover) and (pointer: fine)"
SWIPE = "(max-width: 1199px)"
COLOUR = re.compile(r"#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch|color|color-mix)a?\(|\b(?:white|black|red|green|blue|gray|grey|navy|silver|gold|orange|pink|purple|yellow|cyan|magenta)\b", re.I)

def parse_css(text: str) -> list:
    """One Rule per style rule in source order: comments stripped, one level of @media nesting, @font-face left out."""
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    rules, media, pos = [], None, 0
    head = re.compile(r"\s*([^{}]*)([{}])")
    while (m := head.match(text, pos)):
        prelude, pos = " ".join(m.group(1).split()), m.end()
        if m.group(2) == "}":                      # closes the open @media block
            media = None
        elif prelude.startswith("@media"):
            media = prelude[len("@media"):].strip()
        else:
            end = text.index("}", pos)
            body, pos = text[pos:end], end + 1
            if prelude == "@font-face":
                continue
            decls = [(p.strip().lower(), v.strip()) for p, sep, v in (d.partition(":") for d in body.split(";")) if sep]
            rules.append(Rule(media, [s.strip() for s in re.split(r",(?![^(]*\))", prelude)], decls))
    return rules

def font_faces(text: str) -> list:
    """The descriptors of each @font-face as a dict, in source order."""
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    return [{k.strip(): " ".join(v.split()) for k, sep, v in (d.partition(":") for d in body.split(";")) if sep}
            for body in re.findall(r"@font-face\s*\{(.*?)\}", text, flags=re.S)]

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
        want = {"--ease": "cubic-bezier(0.2, 0.7, 0.2, 1)", "--dur-fast": "400ms", "--dur": "600ms",
                "--dur-press": "150ms", "--ink": "#05070b", "--white": "#f4f7fc", "--silver": "#c3ccd9",
                "--steel": "#7f8ca0", "--ice": "#8fb0ff", "--blue": "#2f6bff"}
        for name, v in want.items():
            self.assertEqual(self.value(":root", name).lower(), v, name)
        self.assertEqual(self.value(":root", "color-scheme"), "dark")
        used = set(re.findall(r"var\((--[\w-]+)", self.text))
        for gone in ("--bg", "--text", "--muted", "--accent", "--hairline", "--placeholder"):
            self.assertNotIn(gone, used | {p for r in self.rules for p, _ in r.decls}, "a token of the white look")

    def test_literal_colours_only_in_root(self):
        """The print block has a :root of its own: it turns the same tokens to dark on white."""
        for r in self.rules:
            if r.selectors != [":root"]:
                for p, v in r.decls:
                    self.assertIsNone(COLOUR.search(re.sub(r"var\(--[\w-]+", "var(", v)), f"{r.selectors} {{{p}: {v}}}")
        self.assertTrue(any(r.media == "print" and r.selectors == [":root"] for r in self.rules))
        self.assertEqual([bool(COLOUR.search(v)) for v in ("1px solid #fff", "rgba(0, 0, 0, .5)", "white", "0 0 4px Black", "transparent", "currentColor", "whitesmoke-less")],
                         [True, True, True, True, False, False, False])

    def test_blue_is_never_text(self):
        """It has 4.5:1 on ink, at the limit: it belongs to the line, the switch and the glow."""
        self.assertEqual([r.selectors for r, v in self.decls("color") if "--blue" in v], [])
        self.assertEqual(self.value(".progress__bar", "background"), "var(--blue)")

    def test_no_ch_units(self):
        """ch depends on the font, so text would break its lines anew when TikTok Sans arrives."""
        self.assertNotRegex(self.text, r"\d(ch)\b")

    def test_font_faces(self):
        real, *rest = font_faces(self.text)
        self.assertEqual(real, {"font-family": '"TikTok Sans"', "src": 'url("../assets/font/tiktok-sans.woff") format("woff")',
                                "font-weight": "400 700", "font-stretch": "100% 150%", "font-display": "swap"})
        self.assertEqual([f["size-adjust"] for f in rest], ["96.2%", "98%", "126.3%", "135.6%"])
        for f in rest:
            size = float(f["size-adjust"].rstrip("%"))
            self.assertRegex(f["src"], r'^local\("Segoe UI( Semibold)?"\)$')
            self.assertAlmostEqual(float(f["ascent-override"].rstrip("%")), 100 / size * 100, delta=0.06)
            self.assertAlmostEqual(float(f["descent-override"].rstrip("%")), 30 / size * 100, delta=0.06)
            self.assertEqual(f["line-gap-override"], "0%")
        wide = {f["font-family"] for f in rest[2:]}
        self.assertEqual(len(wide | {rest[0]["font-family"]}), 3, "text, titles and headings have their own stand-in")
        for r, v in self.decls("font-stretch"):
            face = dict(r.decls).get("font-family", "")
            want = {"100%": rest[0], "135%": rest[2], "150%": rest[3]}[v]["font-family"]
            self.assertTrue(face.startswith(f'"TikTok Sans", {want}, "Segoe UI"'), f"{r.selectors} at {v}: {face}")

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
        allowed = ("card__video", "card__pill", "nav__indicator", "nav__menu", "lightbox", "::before", "::after")
        for r, v in self.decls("opacity"):
            if v.strip() == "0":
                for s in r.selectors:
                    self.assertTrue(ANIM.match(s) or any(a in s for a in allowed), f"hidden without JS: {s}")

    def test_play_pill_hides_only_on_mouse_devices(self):
        aside = ([".anim .row .card:not(.is-middle) .card__pill"], "screen and " + SWIPE)  # a tap there brings the card to the middle
        for r, v in self.decls("opacity"):
            if v.strip() == "0" and any("card__pill" in s for s in r.selectors) and (r.selectors, r.media) != aside:
                self.assertEqual(r.media, HOVER, r.selectors)

    def test_font_weights(self):
        for r, v in self.decls("font-weight"):
            self.assertIn(v, ("400", "500", "600", "700"), r.selectors)

    def test_type_scale(self):
        stand_in = font_faces(self.text)[1]["font-family"]
        self.assertEqual(self.value("body", "font-family"), f'"TikTok Sans", {stand_in}, "Segoe UI", Arial, sans-serif')
        self.assertEqual((self.value("body", "font-size"), self.value("body", "line-height")), ("16px", "1.5"))
        self.assertEqual([self.value(".section__title", p) for p in ("font-size", "font-weight", "font-stretch", "line-height")],
                         ["clamp(30px, 4vw, 58px)", "500", "150%", "1.08"])
        self.assertEqual((self.value(".card__title", "font-size"), self.value(".card__title", "font-weight")), ("20px", "600"))
        self.assertEqual([self.value(".label", p) for p in ("font-size", "font-weight", "text-transform", "letter-spacing", "color")],
                         ["12px", "600", "uppercase", "0.15em", "var(--steel)"])
        self.assertEqual((self.value(".card__desc", "font-size"), self.value(".card__desc", "color")), ("14px", "var(--steel)"))

    def test_layout(self):
        self.assertEqual(self.value("html", "scroll-padding-top"), "64px")
        self.assertEqual(self.value(".container", "max-width"), "var(--max)")
        self.assertEqual(self.value(".card__media", "aspect-ratio"), "9 / 16")

    def test_rows(self):
        """From 1200px every row shows all its cards side by side; below that each group is a row to swipe."""
        self.assertEqual(self.value(".row__wall", "display"), "flex")
        self.assertEqual([self.value(".row__wall", p, SWIPE) for p in ("overflow-x", "scroll-snap-type")], ["auto", "x mandatory"])
        self.assertEqual(self.value(".row", "--w", SWIPE), "clamp(210px, 60vw, 280px)")
        self.assertEqual(self.value(".row .card", "scroll-snap-align", SWIPE), "center")
        self.assertEqual([r.media for r, _ in self.decls("scroll-snap-type")] + [r.media for r, v in self.decls("overflow-x") if v == "auto"], [SWIPE] * 2, "nowhere else")

    def test_the_line_lies_on_the_picture(self):
        """The blue line of a row stands on the line of its landscape: the picture is moved up by the share where that line lies in it."""
        self.assertEqual(float(self.value(".row__back", "--horizon")), HORIZON)
        self.assertIn("var(--horizon)", self.value(".row__land", "top"))
        self.assertIn("0.50625", self.value(".row__back", "--land"), "972 / 1920, the shape of row.webp")

    def test_focus_is_visible(self):
        focus = [r for r in self.rules if any(":focus-visible" in s for s in r.selectors)]
        self.assertTrue(focus)
        self.assertIn(("outline", "2px solid var(--ice)"), focus[0].decls)
        self.assertIn(("outline-offset", "3px"), focus[0].decls)

