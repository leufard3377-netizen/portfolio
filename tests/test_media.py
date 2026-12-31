import contextlib, io, re, subprocess, sys, tempfile, unittest
from pathlib import Path
from unittest import mock
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import prepare_media as pm

EXPECTED_SIZES = {
    "showreel": (1920, 1080),
    "luneva": (608, 1080), "steam-brush": (608, 1080),
    "zunari": (720, 912), "brightday": (480, 854), "hair-peps": (608, 1080), "aurelle": (608, 1080),
    "bathroom-1": (608, 1080), "bathroom-2": (608, 1080), "bathroom-3": (608, 1080),
    "real-estate-1": (608, 1080), "real-estate-2": (608, 1080), "real-estate-3": (608, 1080),
    "salmon-recipe": (608, 1080), "washweb": (608, 1080), "motivational-reel": (608, 1080),
    "podcast-clips": (720, 912), "eureka-app": (608, 1080), "betterblend": (608, 1080),
    "pool-failed": (480, 854), "pool-used": (480, 854), "driveway-failed": (608, 1080), "driveway-used": (608, 1080),
}
# AI clips of the How I Work page, straight from the generator: played without sound, and without a colour tag of their own.
AI_CLIPS = {"pool-failed", "pool-used", "driveway-failed", "driveway-used"}
# Everything in BT.601 without a colour tag: those clips, and three films whose edit left the tag out.
UNTAGGED = AI_CLIPS | {"steam-brush", "betterblend", "salmon-recipe"}
# Three films had black bars in some shots. One moment in each of those shots, in seconds.
HAD_BARS = {"brightday": (12, 14), "aurelle": (15, 20, 29), "hair-peps": (16, 18, 21.5)}
RED = (200, 60, 60)
# The page's own pictures and films: one approved picture per card, in page order, and six silent loops for the first screen.
CARDS = ["steam-brush", "hair-peps", "zunari", "luneva", "brightday", "aurelle", "bathroom", "washweb", "real-estate", "salmon-recipe",
         "eureka-app", "betterblend", "motivational-reel", "podcast-clips"]
LOOPS = ["showreel", "bathroom-1", "real-estate-1", "washweb", "zunari", "motivational-reel"]
THUMBS, LOOP_DIR = ROOT / "assets/img/thumbs", ROOT / "assets/video/loops"
SCENE, HORIZON = ROOT / "assets/img/scene", 0.7006  # where the blue line lies in row.webp, as a share of its height

def ffmpeg(*args):
    subprocess.run(pm.FFMPEG + [str(a) for a in args], check=True)
def colour_tags(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=color_space,color_primaries,color_transfer",
                          "-of", "default=noprint_wrappers=1:nokey=1", str(path)], capture_output=True, text=True, check=True).stdout
    return out.split()
def shown(path, x=0.5, matrix="bt709", colours="tv"):
    """RGB in the middle row of the first frame, x of the width from the left, as a browser shows it:
    it reads the site's videos as BT.709 and every JPG as full-range BT.601."""
    if Path(path).suffix == ".jpg":
        matrix, colours = "bt601", "pc"
    vf = f"scale=in_color_matrix={matrix}:in_range={colours},format=rgb24,crop=2:2:(iw-2)*{x}:ih/2"
    return tuple(subprocess.run(pm.FFMPEG + ["-i", str(path), "-frames:v", "1", "-vf", vf, "-f", "rawvideo", "-"],
                                capture_output=True, check=True).stdout[:3])
def frame(path, size, at=None, channels=1, matrix=None):
    """One picture filled into size, grey or RGB, as numbers. matrix: how to read a film that does not say it itself."""
    import numpy as np
    w, h = size
    seek = [] if at is None else ["-ss", str(at)]
    exact = "accurate_rnd+full_chroma_int"  # the fast conversion rounds down, by up to 2 of 255 in dark pictures
    read = f"in_color_matrix={matrix}:in_range=tv:" if matrix else ""
    vf = f"scale={read}flags=bicubic+{exact},format=rgb24,scale={w}:{h}:force_original_aspect_ratio=increase:flags=area+{exact},crop={w}:{h}"
    vf += ",format=gray" if channels == 1 else ""
    out = subprocess.run(pm.FFMPEG + seek + ["-i", str(path), "-frames:v", "1", "-vf", vf, "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(out, np.uint8).reshape(h, w, channels).astype(float)
def differ(a, b):
    return float(abs(a - b).mean())
def off(got, want):
    return max(abs(g - w) for g, w in zip(got, want))
def red_then_blue(path):
    ffmpeg("-f", "lavfi", "-i", "color=red:s=54x96:d=1", "-f", "lavfi", "-i", "color=blue:s=54x96:d=1",
           "-filter_complex", "[0][1]concat", "-c:v", "libx264", path)
def plain_clip(path, tagged):
    """A short clip of plain RED, stored as BT.709 with its tags, or as BT.601 without any."""
    matrix, tag = ("bt709", "bt709") if tagged else ("bt601", "unknown")
    ffmpeg("-f", "lavfi", "-i", "color=0xC83C3C:s=96x170:d=0.3:r=30,format=rgb24", "-vf",
           f"scale=out_color_matrix={matrix}:out_range=tv,format=yuv420p,setparams=colorspace={tag}:color_primaries={tag}:color_trc={tag}",
           "-c:v", "libx264", path)

class GeometryTest(unittest.TestCase):
    def test_even_rounds_to_nearest_even(self):
        self.assertEqual([pm.even(853.33), pm.even(607.5), pm.even(702), pm.even(480.375)], [854, 608, 702, 480])
    def test_exact_9_16_scales_down_without_crop(self):
        self.assertEqual(pm.geometry(1080, 1920, "9:16"), {"crop": None, "size": (608, 1080)})
        self.assertEqual(pm.geometry(720, 1280, "9:16"), {"crop": None, "size": (608, 1080)})
    def test_too_wide_crops_width(self):
        self.assertEqual(pm.geometry(720, 1248, "9:16"), {"crop": (702, 1248), "size": (608, 1080)})
    def test_too_tall_crops_height_and_never_upscales(self):
        self.assertEqual(pm.geometry(480, 864, "9:16"), {"crop": (480, 854), "size": (480, 854)})
    def test_native_keeps_ratio_and_caps_height(self):
        self.assertEqual(pm.geometry(720, 912, "native"), {"crop": None, "size": (720, 912)})
        self.assertEqual(pm.geometry(1440, 1824, "native"), {"crop": None, "size": (852, 1080)})
    def test_video_filter(self):
        self.assertEqual(pm.video_filter({"crop": (702, 1248), "size": (608, 1080)}), "crop=702:1248,scale=608:1080,setsar=1")
        self.assertEqual(pm.video_filter({"crop": None, "size": (720, 912)}), "scale=720:912,setsar=1")
    def test_two_pass_bitrate_fits_7_6_mb(self):
        self.assertEqual(pm.two_pass_kbps(30.0), 1898)
        self.assertEqual(pm.two_pass_kbps(34.737), 1622)

class RotationTest(unittest.TestCase):
    def test_probe_gives_the_size_a_rotated_clip_is_shown_at(self):
        """Phone clips are often stored on their side with a rotation flag. ffmpeg turns them
        upright when it encodes, so the crop and scale must be worked out on the upright size."""
        with tempfile.TemporaryDirectory() as d:
            flat, turned = Path(d, "flat.mp4"), Path(d, "turned.mp4")
            subprocess.run(pm.FFMPEG + ["-f", "lavfi", "-i", "color=black:s=64x36:d=0.2", "-c:v", "libx264", str(flat)], check=True)
            subprocess.run(pm.FFMPEG + ["-display_rotation", "90", "-i", str(flat), "-c", "copy", str(turned)], check=True)
            self.assertEqual([(i["width"], i["height"]) for i in map(pm.probe, (flat, turned))], [(64, 36), (36, 64)])

class ColourTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.dir = Path(folder.name)
    def test_an_untagged_ai_clip_keeps_its_colours(self):
        """Without a tag a player guesses, and shows this clip too bright (211, 73, 57)."""
        src, out, plain = (self.dir / n for n in ("src.mp4", "out.mp4", "plain.mp4"))
        plain_clip(src, tagged=False)
        geom = {"crop": None, "size": (96, 170)}
        pm.encode(src, out, pm.video_filter(geom, untagged=True))
        self.assertEqual(colour_tags(out), ["bt709"] * 3)
        self.assertLessEqual(off(shown(out), RED), 4, shown(out))
        pm.encode(src, plain, pm.video_filter(geom))
        self.assertGreater(off(shown(plain), RED), 8, "this clip cannot tell right from wrong")
    def test_a_poster_shows_the_colours_of_its_clip(self):
        """The poster and the preview swap places under the pointer."""
        src, out = self.dir / "src.mp4", self.dir / "out.jpg"
        plain_clip(src, tagged=True)
        self.assertLessEqual(off(shown(src), RED), 4, shown(src))
        pm.poster(src, out, 0.1)
        self.assertLessEqual(off(shown(out), RED), 4, shown(out))
    def test_a_still_shows_the_colours_of_its_source(self):
        picture, untagged, tagged = (self.dir / n for n in ("p.png", "u.mp4", "t.mp4"))
        ffmpeg("-f", "lavfi", "-i", "color=0xC83C3C:s=96x170,format=rgb24", "-frames:v", "1", picture)
        plain_clip(untagged, tagged=False)
        plain_clip(tagged, tagged=True)
        for src in (picture, untagged, tagged):
            out = self.dir / f"{src.stem}.jpg"
            pm.still(src, out, (54, 96))
            self.assertLessEqual(off(shown(out), RED), 4, (src.name, shown(out)))
    def test_the_web_copies_of_untagged_films_carry_the_tags(self):
        for slug in UNTAGGED:
            self.assertEqual(colour_tags(ROOT / "assets/video" / f"{slug}.mp4"), ["bt709"] * 3, slug)

class BarsTest(unittest.TestCase):
    def test_the_corrected_films_fill_their_frame(self):
        for slug, moments in HAD_BARS.items():
            for at in moments:
                picture = frame(ROOT / "assets/video" / f"{slug}.mp4", EXPECTED_SIZES[slug], at)[..., 0]
                sides = {"top": picture[1], "bottom": picture[-2], "left": picture[:, 1], "right": picture[:, -2]}
                for side, line in sides.items():
                    with self.subTest(film=slug, at=at, side=side):
                        self.assertGreater(line.mean(), 20, "a black bar")

class SoundTest(unittest.TestCase):
    def test_audio_0_leaves_the_sound_out(self):
        with tempfile.TemporaryDirectory() as d:
            src, out = Path(d, "src.mp4"), Path(d, "out.mp4")
            ffmpeg("-f", "lavfi", "-i", "color=black:s=96x170:d=0.3", "-f", "lavfi", "-i", "sine=d=0.3", "-c:v", "libx264", "-c:a", "aac", src)
            self.assertEqual(pm.probe(src)["acodec"], "aac")
            pm.encode(src, out, "scale=96:170", audio=0)
            self.assertIsNone(pm.probe(out)["acodec"])
            pm.encode(src, out, "scale=96:170")
            self.assertEqual(pm.probe(out)["acodec"], "aac")

class StillsTest(unittest.TestCase):
    """The pictures of the How I Work page."""
    def test_the_folder_holds_exactly_the_stills(self):
        names = [s["out"] for s in pm.STILLS]
        self.assertEqual(len(names), len(set(names)), "two stills with the same name")
        self.assertEqual(sorted(p.name for p in (ROOT / "assets/img/how").glob("*")), sorted(f"{n}.jpg" for n in names))
        for name in names:
            info = pm.probe(ROOT / "assets/img/how" / f"{name}.jpg")
            on_the_sheet = name == "reel" or name.startswith("piece-")
            self.assertEqual((info["width"], info["height"]), (174, 310) if on_the_sheet else (540, 960), name)
    def test_the_35_pieces_keep_the_order_they_were_made_in(self):
        pieces = [(s["out"], s["source"]) for s in pm.STILLS if s["out"].startswith("piece-")]
        self.assertEqual(pieces, [(f"piece-{n:02d}", f"how-i-work/piece-{n:02d}.{'png' if n <= 17 else 'mp4'}") for n in range(1, 36)])
    def test_the_contact_sheet_stays_under_600_kb(self):
        sheet = [p.stat().st_size for p in (ROOT / "assets/img/how").glob("*.jpg") if p.stem == "reel" or p.stem.startswith("piece-")]
        self.assertEqual(len(sheet), 36)
        self.assertLess(sum(sheet), 600_000)
    def test_every_source_is_in_raw(self):
        if not (ROOT / "raw").is_dir():
            self.skipTest("no raw/ folder: it is git-ignored, so a fresh clone has none")
        for s in pm.STILLS:
            self.assertTrue((ROOT / "raw" / s["source"]).is_file(), s["source"])
    def test_a_still_is_cut_not_squashed(self):
        with tempfile.TemporaryDirectory() as d:
            src, out = Path(d, "wide.png"), Path(d, "out.jpg")
            ffmpeg("-f", "lavfi", "-i", "color=red:s=400x100,drawbox=x=0:w=60:h=100:color=blue:t=fill,drawbox=x=340:w=60:h=100:color=blue:t=fill",
                   "-frames:v", "1", src)
            pm.still(src, out, (54, 96))
            self.assertEqual((pm.probe(out)["width"], pm.probe(out)["height"]), (54, 96))
            for x in (0, 1):  # squashed, the blue ends would still be in the picture
                r, g, b = shown(out, x)
                self.assertTrue(r > 200 and b < 60, (x, r, g, b))
    def test_a_still_is_taken_at_its_second(self):
        with tempfile.TemporaryDirectory() as d:
            src, first, later = Path(d, "src.mp4"), Path(d, "first.jpg"), Path(d, "later.jpg")
            red_then_blue(src)
            pm.still(src, first, (54, 96))
            pm.still(src, later, (54, 96), at=1.5)
            self.assertGreater(shown(first)[0], 200)
            self.assertGreater(shown(later)[2], 200)

class CardPicturesTest(unittest.TestCase):
    """The 14 approved pictures of the cards, and the showreel's own frame."""
    def setUp(self):
        self.has_raw = (ROOT / "raw").is_dir()
    def test_the_folder_holds_exactly_the_card_pictures(self):
        self.assertEqual(pm.CARDS, CARDS)
        self.assertEqual({p.name for p in THUMBS.glob("*")}, {f"{s}-{w}.webp" for s in CARDS for w in (480, 720)} | {"showreel-960.webp"})
    def test_sizes_and_weight(self):
        weight = {480: 0, 720: 0}
        for slug in CARDS:
            for size in ((480, 853), (720, 1280)):
                p = THUMBS / f"{slug}-{size[0]}.webp"
                info = pm.probe(p)
                self.assertEqual((info["width"], info["height"]), size, p.name)
                self.assertLessEqual(p.stat().st_size, 170_000, p.name)
                weight[size[0]] += p.stat().st_size
        self.assertLessEqual(weight[480], 750_000)
        self.assertLessEqual(weight[720], 1_300_000)
        reel = pm.probe(THUMBS / "showreel-960.webp")
        self.assertEqual((reel["width"], reel["height"]), (960, 540))
    def test_each_shows_its_own_source(self):
        if not self.has_raw:
            self.skipTest("no raw/ folder: it is git-ignored, so a fresh clone has none")
        sources = {s: frame(ROOT / "raw/thumbs" / f"{s}.png", (90, 160), channels=3) for s in CARDS}
        for slug in CARDS:
            for w in (480, 720):
                made = frame(THUMBS / f"{slug}-{w}.webp", (90, 160), channels=3)
                self.assertLessEqual(differ(made, sources[slug]), 5, (slug, w))
                for other in set(CARDS) - {slug}:
                    self.assertGreaterEqual(differ(made, sources[other]), 25, (slug, w, other))
        reel = frame(THUMBS / "showreel-960.webp", (160, 90), channels=3)
        self.assertLessEqual(differ(reel, frame(ROOT / "assets/img/posters/showreel.jpg", (160, 90), channels=3)), 4, "the showreel's picture is its poster's moment")

class LoopsTest(unittest.TestCase):
    """The silent films of the first screen."""
    def test_exactly_these_six(self):
        self.assertEqual(list(pm.LOOPS), LOOPS)
        self.assertEqual({p.name for p in LOOP_DIR.glob("*")}, {f"{s}.mp4" for s in LOOPS})
    def test_size_length_weight(self):
        for slug in LOOPS:
            p = LOOP_DIR / f"{slug}.mp4"
            info, reel = pm.probe(p), slug == "showreel"
            self.assertEqual((info["width"], info["height"]), (960, 540) if reel else (432, 768), slug)
            self.assertAlmostEqual(info["duration"], 25 if reel else 9, delta=0.1, msg=slug)
            self.assertLessEqual(p.stat().st_size, 3_000_000 if reel else 800_000, slug)
    def test_silent_tagged_and_fast_start(self):
        for slug in LOOPS:
            p = LOOP_DIR / f"{slug}.mp4"
            self.assertIsNone(pm.probe(p)["acodec"], slug)
            self.assertEqual(colour_tags(p), ["bt709"] * 3, slug)
            data = p.read_bytes()
            self.assertLess(data.find(b"moov"), data.find(b"mdat"), slug)
    def test_a_loop_starts_at_its_second(self):
        if not (ROOT / "raw").is_dir():
            self.skipTest("no raw/ folder: it is git-ignored, so a fresh clone has none")
        for slug in LOOPS:
            size = (240, 135) if slug == "showreel" else (108, 192)
            source, start = ROOT / "raw" / pm.LOOPS[slug]["source"], pm.LOOPS[slug]["start"]
            length = pm.probe(source)["duration"]
            for at in (2.0, 20.0) if slug == "showreel" else (2.0,):  # at 20 s the showreel has gone on from its beginning
                made = frame(LOOP_DIR / f"{slug}.mp4", size, at)
                self.assertLessEqual(differ(made, frame(source, size, (start + at) % length)), 6, (slug, at))
                self.assertGreaterEqual(differ(made, frame(source, size, (start + at + 1.5) % length)), 20, (slug, at))
    def test_a_loop_keeps_the_colours_of_its_film(self):
        """A visitor sees the loop, clicks, and sees the film. A film without a colour tag is shown as BT.709 by browsers."""
        with tempfile.TemporaryDirectory() as d:
            tagged, bare, full = (Path(d, f"{n}.mp4") for n in ("tagged", "bare", "full"))
            red = ("-f", "lavfi", "-i", "color=0xC83C3C:s=96x170:d=1:r=30,format=rgb24")
            for path, matrix, colours, tag in ((tagged, "bt709", "tv", "bt709"), (bare, "bt709", "tv", "unknown"), (full, "bt601", "pc", "bt470bg")):
                ffmpeg(*red, "-vf", f"scale=out_color_matrix={matrix}:out_range={colours},format=yuv420p,setparams=colorspace={tag}:range={colours}", "-c:v", "libx264", path)
            small = {"start": 0, "seconds": 1, "size": (54, 96), "crf": 20, "cap": 600}
            table = {"tagged": small | {"source": "tagged.mp4"}, "full": small | {"source": "full.mp4"},
                     "bare": small | {"source": "bare.mp4", "read_as": "bt709"}, "wrong": small | {"source": "bare.mp4"}}
            with mock.patch.multiple(pm, RAW=Path(d), LOOP_DIR=Path(d, "out"), LOOPS=table):
                pm.LOOP_DIR.mkdir()
                for slug in table:
                    pm.loop(slug)
                got = {slug: shown(pm.LOOP_DIR / f"{slug}.mp4") for slug in table}
            for slug in ("tagged", "full", "bare"):
                self.assertLessEqual(off(got[slug], RED), 4, (slug, got[slug]))
            self.assertGreater(off(got["wrong"], RED), 8, "this clip cannot tell right from wrong")
    def test_a_loop_is_as_bright_as_its_film(self):
        """ffmpeg's fast conversion rounds down: the Motivational Reel came out up to 2 of 255 darker."""
        for slug in LOOPS:
            size, film = (96, 54) if slug == "showreel" else (54, 96), ROOT / "assets/video" / f"{slug}.mp4"
            matrix = "bt709" if colour_tags(film)[0] == "unknown" else None
            for at in (2.0, 7.0):
                loop = frame(LOOP_DIR / f"{slug}.mp4", size, at, 3)
                shown_film = frame(film, size, (pm.LOOPS[slug]["start"] + at) % pm.probe(film)["duration"], 3, matrix)
                self.assertLessEqual(abs(float(loop.mean() - shown_film.mean())), 0.7, (slug, at))
    def test_the_showreel_starts_with_its_picture(self):
        """The picture gives way to the loop in the middle of the first screen: nothing may jump."""
        first = frame(LOOP_DIR / "showreel.mp4", (160, 90), 0, 3)
        self.assertLessEqual(differ(first, frame(THUMBS / "showreel-960.webp", (160, 90), channels=3)), 4)
    def test_only_the_film_without_a_tag_is_told_how_to_read_it(self):
        bare = {s for s in LOOPS if colour_tags(ROOT / "assets/video" / f"{s}.mp4")[0] == "unknown"}
        self.assertEqual({s for s, m in pm.LOOPS.items() if m.get("read_as") == "bt709"}, bare)
    def test_ffmpeg_says_what_is_wrong(self):
        with tempfile.TemporaryDirectory() as d:
            Path(d, "broken.mp4").write_text("this is not a film", encoding="utf-8")
            code = ("import sys; from pathlib import Path; sys.path.insert(0, sys.argv[1]); import prepare_media as pm; "
                    "pm.RAW = pm.LOOP_DIR = Path(sys.argv[2]); "
                    "pm.LOOPS = {'x': {'source': 'broken.mp4', 'start': 0, 'seconds': 9, 'size': (432, 768), 'crf': 26, 'cap': 600}}; pm.loop('x')")
            run = subprocess.run([sys.executable, "-c", code, str(ROOT / "tools"), d], capture_output=True, text=True)
            self.assertNotEqual(run.returncode, 0)
            self.assertIn("Invalid data found", run.stderr)

class ScenePicturesTest(unittest.TestCase):
    """The landscape of the first screen as still pictures: for pages and devices without 3D, for the rows and for Contact."""
    INK = (5, 7, 11)
    def rgba(self, name):
        from PIL import Image
        import numpy as np
        return np.asarray(Image.open(SCENE / f"{name}.webp").convert("RGBA")).astype(float)
    def test_sizes_and_weight(self):
        for name, size, most in (("wide", (2160, 900), 110_000), ("tall", (1750, 1400), 100_000), ("row", (1920, 972), 70_000),
                                 ("contact", (1920, 1080), 75_000), ("stars", (1600, 600), 5_000)):
            info = pm.probe(SCENE / f"{name}.webp")
            self.assertEqual((info["width"], info["height"]), size, name)
            self.assertLessEqual((SCENE / f"{name}.webp").stat().st_size, most, name)
    def test_wide_and_tall_have_a_see_through_sky(self):
        for name in ("wide", "tall"):
            p = self.rgba(name)
            self.assertEqual((p[0, p.shape[1] // 2, 3], p[-1, p.shape[1] // 2, 3]), (0, 255), name)
    def test_contact_is_not_see_through(self):
        self.assertEqual(self.rgba("contact")[..., 3].min(), 255)
    def test_row_begins_see_through_and_ends_in_ink(self):
        """The sky of a row lies over the water of the row above it, and must not cut it off."""
        import numpy as np
        p = self.rgba("row")
        self.assertEqual(np.ptp(p[..., 3], axis=1).max(), 0, "the same from left to right")
        a, full = p[:, 0, 3], round(len(p) * 0.2)
        self.assertEqual((a[0], a[full:].min()), (0, 255))
        self.assertTrue(((np.diff(a) >= 0) & (np.diff(a) <= 3)).all(), "without a step")
        self.assertLessEqual(abs(p[-1, :, :3] - self.INK).max(), 3)
    def test_the_line_in_row(self):
        """The rows of the page put their own blue line on the line of this picture."""
        p = self.rgba("row")[..., :3].mean((1, 2))
        self.assertAlmostEqual(p.argmax() / len(p), HORIZON, delta=0.003)
    def test_the_stars_are_few_and_see_through(self):
        p = self.rgba("stars")
        self.assertGreater((p[..., 3] > 20).sum(), 100)
        self.assertLess((p[..., 3] > 0).mean(), 0.003)

class PortraitTest(unittest.TestCase):
    def test_cut_out_and_untouched(self):
        """Only the white studio wall is gone. Face, hair and suit are the photo's own."""
        import cv2
        p = ROOT / "assets/img/portrait.webp"
        made = cv2.imread(str(p), cv2.IMREAD_UNCHANGED)
        self.assertEqual(made.shape, (575, 448, 4))
        self.assertEqual([int(made[y, x, 3]) for x, y in ((0, 0), (447, 0), (224, 300))], [0, 0, 255])
        self.assertLessEqual(p.stat().st_size, 30_000)
        if not (ROOT / "raw").is_dir():
            self.skipTest("no raw/ folder: it is git-ignored, so a fresh clone has none")
        grey = lambda bgr: cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(float)
        photo, solid = cv2.imread(str(ROOT / "raw/Leufard Vallega.png")), made[..., 3] == 255
        self.assertGreater(solid.mean(), 0.4)
        self.assertLessEqual(float(abs(grey(made[..., :3]) - grey(photo))[solid].mean()), 2)

class FontTest(unittest.TestCase):
    def test_size_axes_letters_licence(self):
        from fontTools.ttLib import TTFont
        p = ROOT / "assets/font/tiktok-sans.woff"
        self.assertLessEqual(p.stat().st_size, 80_000)
        font = TTFont(p)
        self.assertEqual({a.axisTag: (a.minValue, a.maxValue) for a in font["fvar"].axes}, {"wght": (400, 700), "wdth": (100, 150)})
        letters = set()
        for page in ("index.html", "how-i-work.html"):
            html = (ROOT / page).read_text(encoding="utf-8")
            letters |= set(re.sub(r"<(script|style).*?</\1>|<!--.*?-->|<[^>]*>", "", html, flags=re.S))
        missing = {c for c in letters if not c.isspace()} - {chr(c) for c in font.getBestCmap()}
        self.assertEqual(missing, set())
        self.assertTrue((ROOT / "assets/font/OFL.txt").read_text(encoding="utf-8").startswith("Copyright 2024 TikTok Inc."))

class MainTest(unittest.TestCase):
    """The tool as it is run, on a small project of its own."""
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = root = Path(folder.name)
        (root / "raw").mkdir()
        plain_clip(root / "raw/clip.mp4", tagged=True)
        plain_clip(root / "raw/ai.mp4", tagged=False)
        red_then_blue(root / "raw/turns.mp4")
        ffmpeg("-f", "lavfi", "-i", "color=red:s=40x50", "-frames:v", "1", root / "raw/photo.png")
        for name, value in {
            "make_page": lambda: (root / "page-files").touch(),
            "ROOT": root, "RAW": root / "raw", "VIDEO_DIR": root / "video", "POSTER_DIR": root / "posters", "HOW_DIR": root / "how",
            "PHOTO_SRC": root / "raw/photo.png",
            "MEDIA": [{"slug": "clip", "source": "clip.mp4", "frame": "9:16", "poster": 0.1},
                      {"slug": "ai", "source": "ai.mp4", "frame": "9:16", "poster": 0.1, "audio": 0, "untagged": True}],
            "STILLS": [{"out": "still", "source": "turns.mp4", "size": (54, 96), "at": 1.5}],
        }.items():
            patch = mock.patch.object(pm, name, value)
            patch.start()
            self.addCleanup(patch.stop)
    def made(self, *args):
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(pm.main(list(args)), 0)
        return sorted(p.relative_to(self.root).as_posix() for p in self.root.rglob("*") if p.is_file() and "raw" not in p.parts)
    def test_stills_makes_only_the_stills(self):
        self.assertEqual(self.made("--stills"), ["how/still.jpg"])
    def test_only_leaves_the_stills_alone(self):
        self.assertEqual(self.made("--only", "clip"), ["posters/clip.jpg", "video/clip.mp4"])
    def test_without_arguments_it_makes_everything(self):
        self.assertEqual(self.made(), ["how/still.jpg", "page-files", "posters/ai.jpg", "posters/clip.jpg", "video/ai.mp4", "video/clip.mp4"])
    def test_the_settings_in_the_tables_reach_the_files(self):
        self.made()
        self.assertGreater(shown(self.root / "how/still.jpg")[2], 200, "the still is not from its second")
        self.assertLessEqual(off(shown(self.root / "video/ai.mp4"), RED), 4, "the AI clip was not read as BT.601")
    def calls(self, *args):
        """What the tool would do, on the real tables."""
        mock.patch.stopall()
        names = ("card_picture", "showreel_picture", "loop", "portrait", "font", "encode", "encode_two_pass", "still", "poster")
        with contextlib.ExitStack() as stack:
            spies = {n: stack.enter_context(mock.patch.object(pm, n)) for n in names}
            stack.enter_context(mock.patch.object(pm.subprocess, "run", side_effect=AssertionError("no program may start")))
            stack.enter_context(contextlib.redirect_stdout(io.StringIO()))
            self.assertEqual(pm.main(list(args)), 0)
            return {n: s.call_count for n, s in spies.items() if s.call_count}
    def test_page_makes_only_the_page_files(self):
        self.assertEqual(self.calls("--page"), {"card_picture": len(CARDS), "showreel_picture": 1, "loop": len(LOOPS), "portrait": 1, "font": 1})
    def test_posters_makes_only_the_posters(self):
        self.assertEqual(self.calls("--posters"), {"poster": len(pm.MEDIA)})
    def test_only_and_stills_together_are_refused(self):
        err = io.StringIO()
        with contextlib.redirect_stderr(err), self.assertRaises(SystemExit):
            pm.main(["--stills", "--only", "clip"])
        self.assertIn("not allowed with", err.getvalue())

class MappingTest(unittest.TestCase):
    def test_slugs_in_spec_order(self):
        self.assertEqual([m["slug"] for m in pm.MEDIA], list(EXPECTED_SIZES))
    def test_every_source_is_in_raw(self):
        if not (ROOT / "raw").is_dir():
            self.skipTest("no raw/ folder: it is git-ignored, so a fresh clone has none")
        for m in pm.MEDIA:
            self.assertTrue((ROOT / "raw" / m["source"]).is_file(), m["source"])
    def test_only_the_showreel_zunari_and_podcast_keep_their_frame(self):
        self.assertEqual({m["slug"] for m in pm.MEDIA if m["frame"] == "native"}, {"showreel", "zunari", "podcast-clips"})
    def test_only_the_ai_clips_lose_their_sound(self):
        self.assertEqual({m["slug"] for m in pm.MEDIA if m.get("audio") == 0}, AI_CLIPS)
    def test_only_the_untagged_films_get_colour_tags(self):
        self.assertEqual({m["slug"] for m in pm.MEDIA if m.get("untagged")}, UNTAGGED)
    def test_only_the_showreel_and_the_long_ad_may_pass_8_mb(self):
        self.assertEqual({m["slug"]: pm.size_limit(m) for m in pm.MEDIA if pm.size_limit(m) != 8_000_000},
                         {"showreel": 15_000_000, "luneva": 15_000_000})
    def test_select(self):
        self.assertEqual(pm.select(pm.MEDIA, None), pm.MEDIA)
        self.assertEqual([m["slug"] for m in pm.select(pm.MEDIA, ["washweb"])], ["washweb"])
        with self.assertRaisesRegex(ValueError, "nope"):
            pm.select(pm.MEDIA, ["nope"])
    def test_oversized_flags_files_of_8_mb_and_up(self):
        with tempfile.TemporaryDirectory() as d:
            under, at = Path(d, "under.mp4"), Path(d, "at.mp4")
            for p, n in ((under, 7_999_999), (at, 8_000_000)):
                with open(p, "wb") as f:
                    f.truncate(n)
            self.assertEqual(pm.oversized([under, at]), [at])
            self.assertEqual(pm.oversized([under, at], 15_000_000), [])

class OutputTest(unittest.TestCase):
    def test_the_folders_hold_exactly_the_videos_and_their_posters(self):
        """A video that is taken off the page does not stay on the site."""
        for folder, suffix in (("assets/video", "mp4"), ("assets/img/posters", "jpg")):
            files = sorted(p.name for p in (ROOT / folder).glob("*") if p.is_file())
            self.assertEqual(files, sorted(f"{slug}.{suffix}" for slug in EXPECTED_SIZES), folder)
    def test_videos_meet_size_codec_and_dimensions(self):
        limits = {m["slug"]: pm.size_limit(m) for m in pm.MEDIA}
        for slug, size in EXPECTED_SIZES.items():
            p = ROOT / "assets/video" / f"{slug}.mp4"
            self.assertTrue(p.is_file(), slug)
            self.assertLess(p.stat().st_size, limits[slug], slug)
            info = pm.probe(p)
            self.assertEqual((info["width"], info["height"]), size, slug)
            self.assertEqual((info["vcodec"], info["acodec"]), ("h264", None if slug in AI_CLIPS else "aac"), slug)
    def test_videos_start_fast(self):
        for slug in EXPECTED_SIZES:
            head = (ROOT / "assets/video" / f"{slug}.mp4").read_bytes()[:2_000_000]
            moov, mdat = head.find(b"moov"), head.find(b"mdat")
            self.assertNotEqual(moov, -1, slug)
            self.assertTrue(mdat == -1 or moov < mdat, slug)
    def test_posters_match_their_video(self):
        for slug, size in EXPECTED_SIZES.items():
            info = pm.probe(ROOT / "assets/img/posters" / f"{slug}.jpg")
            self.assertEqual((info["width"], info["height"]), size, slug)
