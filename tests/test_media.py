import subprocess, sys, tempfile, unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import prepare_media as pm

EXPECTED_SIZES = {
    "showreel": (1920, 1080),
    "zunari": (720, 912), "brightday": (480, 854), "hair-peps": (608, 1080), "aurelle": (608, 1080),
    "real-estate-1": (608, 1080), "real-estate-2": (608, 1080), "real-estate-3": (608, 1080),
    "salmon-recipe": (608, 1080), "washweb": (608, 1080), "motivational-reel": (608, 1080),
    "podcast-clips": (720, 912), "eureka-app": (608, 1080), "anime-trailer": (608, 1080),
}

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
    def test_only_the_showreel_may_pass_8_mb(self):
        self.assertEqual({m["slug"]: pm.size_limit(m) for m in pm.MEDIA if pm.size_limit(m) != 8_000_000}, {"showreel": 15_000_000})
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
    def test_videos_meet_size_codec_and_dimensions(self):
        limits = {m["slug"]: pm.size_limit(m) for m in pm.MEDIA}
        for slug, size in EXPECTED_SIZES.items():
            p = ROOT / "assets/video" / f"{slug}.mp4"
            self.assertTrue(p.is_file(), slug)
            self.assertLess(p.stat().st_size, limits[slug], slug)
            info = pm.probe(p)
            self.assertEqual((info["width"], info["height"]), size, slug)
            self.assertEqual((info["vcodec"], info["acodec"]), ("h264", "aac"), slug)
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
    def test_photo(self):
        info = pm.probe(ROOT / "assets/img/photo.jpg")
        self.assertEqual((info["width"], info["height"]), (448, 575))
