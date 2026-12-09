import re, unittest
from collections import namedtuple
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
Rule = namedtuple("Rule", "media selectors decls")
ANIM = re.compile(r"^(html)?\.anim\b")
HOVER = "(hover: hover) and (pointer: fine)"

def parse_css(text: str) -> list:
    """One Rule per style rule in source order: comments stripped, one level of @media nesting."""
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
            decls = [(p.strip().lower(), v.strip()) for p, sep, v in (d.partition(":") for d in body.split(";")) if sep]
            rules.append(Rule(media, [s.strip() for s in re.split(r",(?![^(]*\))", prelude)], decls))
    return rules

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
