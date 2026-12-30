"""Turn the originals in raw/ into web videos, posters, card pictures, silent loops, the portrait and the font.

Usage: python tools/prepare_media.py [--only SLUG ... | --stills | --posters | --page]

--only makes the named videos and the photo, --stills only the pictures of the How I Work page,
--posters only the posters (from the web videos), --page only the card pictures, the silent loops of the
first screen, the cut-out portrait and the font. Portrait and font need OpenCV and fontTools.

Each video is re-encoded (H.264 High + AAC, at most 1080 px tall, +faststart),
gets a JPG poster (from its 1.0 s frame unless MEDIA says otherwise), and must end up under 8,000,000 bytes:
a file that does not is redone with two-pass, and the script exits 1 naming
any file that is still too big. The showreel and the long Luneva ad have their own
quality settings and limit in MEDIA. The four AI clips of the How I Work page lose their sound.
"""
import argparse
import json
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "raw"
VIDEO_DIR = ROOT / "assets" / "video"
POSTER_DIR = ROOT / "assets" / "img" / "posters"
HOW_DIR = ROOT / "assets" / "img" / "how"
THUMB_DIR = ROOT / "assets" / "img" / "thumbs"
LOOP_DIR = VIDEO_DIR / "loops"
PORTRAIT_OUT = ROOT / "assets" / "img" / "portrait.webp"
FONT_DIR = ROOT / "assets" / "font"
PHOTO_SRC = RAW / "Leufard Vallega.png"
PHOTO_OUT = ROOT / "assets" / "img" / "photo.jpg"

MAX_HEIGHT = 1080
SIZE_LIMIT = 8_000_000
TWO_PASS_TARGET = 7_600_000

# Page order: the showreel in the hero, the cards, then the clips of the How I Work page. "native"
# keeps the source frame (the 16:9 showreel and the two 4:5 videos). The showreel is full HD at 60 fps
# with fine lines and grain, so it gets a higher quality and a higher size limit; maxrate still caps its
# busy opening, so it starts without stalling. Luneva runs 106 s: 8 MB would leave it 445 kbit/s.
MEDIA = [
    {"slug": "showreel", "source": "ai-editor-showreel_video_2026-12-23_v01.mp4", "frame": "native",
     "poster": 16.0, "crf": 22, "maxrate": 7500, "audio": 192, "limit": 15_000_000},
    {"slug": "luneva", "source": "luneva-name-mark_video_2026-12-30_v01.mp4", "frame": "9:16",
     "poster": 18.1, "crf": 27, "limit": 15_000_000},
    {"slug": "steam-brush", "source": "horse-steam-brush_video_2026-12-02_v01.mp4", "frame": "9:16", "poster": 4.2, "untagged": True},
    {"slug": "zunari", "source": "zunari.mp4", "frame": "native"},
    {"slug": "brightday", "source": "brightday.mp4", "frame": "9:16"},
    {"slug": "hair-peps", "source": "hair peps.mp4", "frame": "9:16"},
    {"slug": "aurelle", "source": "aurelle.mp4", "frame": "9:16"},
    {"slug": "bathroom-1", "source": "Reel 1 - Small bathroom, big change.mp4", "frame": "9:16"},
    {"slug": "bathroom-2", "source": "Reel 2 - 3 mistakes people make when they choose tiles.mp4", "frame": "9:16"},
    {"slug": "bathroom-3", "source": "Reel 3 - Walk-in shower, what nobody tells you.mp4", "frame": "9:16"},
    {"slug": "real-estate-1", "source": "real estate1.mp4", "frame": "9:16"},
    {"slug": "real-estate-2", "source": "reel_estate2.mp4", "frame": "9:16"},
    {"slug": "real-estate-3", "source": "reel_estate3.mp4", "frame": "9:16"},
    {"slug": "salmon-recipe", "source": "coach-wally-salmon_video_2026-11-24_v01.mp4", "frame": "9:16"},
    {"slug": "washweb", "source": "washweb.mp4", "frame": "9:16"},
    {"slug": "motivational-reel", "source": "motivational reel.mp4", "frame": "9:16"},
    {"slug": "podcast-clips", "source": "podcast.mp4", "frame": "native"},
    {"slug": "eureka-app", "source": "eureka.mp4", "frame": "9:16"},
    {"slug": "betterblend", "source": "betterblend_video_2026-11-21_v03.mp4", "frame": "9:16", "poster": 14.2, "untagged": True},
    # straight from the AI generator, each poster at the moment that shows the mistake or its fix
    {"slug": "pool-failed", "source": "how-i-work/piece-34.mp4", "frame": "9:16", "poster": 2.8, "audio": 0, "untagged": True},
    {"slug": "pool-used", "source": "how-i-work/piece-35.mp4", "frame": "9:16", "poster": 2.8, "audio": 0, "untagged": True},
    {"slug": "driveway-failed", "source": "how-i-work/driveway-failed.mp4", "frame": "9:16", "poster": 4.5, "audio": 0, "untagged": True},
    {"slug": "driveway-used", "source": "how-i-work/driveway-used.mp4", "frame": "9:16", "poster": 4.5, "audio": 0, "untagged": True},
]

# Pictures of the How I Work page. The contact sheet shows the 35 AI pieces of the real estate reel
# in the order they were made (17 images, then 18 clips with the second of their still), and the
# finished reel. "at" is the second a still is taken from a clip.
TILE, FRAME = (174, 310), (540, 960)
CLIP_SECONDS = [1.2, 1.2, 1.8, 2.4, 1.8, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.8, 1.8, 2.8, 2.8]
STILLS = [{"out": f"piece-{n:02d}", "source": f"how-i-work/piece-{n:02d}.png", "size": TILE} for n in range(1, 18)] + [
    {"out": f"piece-{n:02d}", "source": f"how-i-work/piece-{n:02d}.mp4", "size": TILE, "at": at}
    for n, at in enumerate(CLIP_SECONDS, 18)] + [
    {"out": "reel", "source": "how-i-work/cover_main.jpg", "size": TILE},
    {"out": "living-room-failed", "source": "how-i-work/piece-02.png", "size": FRAME},
    {"out": "living-room-used", "source": "how-i-work/piece-03.png", "size": FRAME},
    {"out": "eureka-before", "source": "how-i-work/eureka-first-version.mp4", "size": FRAME, "at": 11.8},
    {"out": "eureka-after", "source": "eureka.mp4", "size": FRAME, "at": 11.8},
    {"out": "opening-1", "source": "how-i-work/cover_main.jpg", "size": FRAME},
    {"out": "opening-2", "source": "how-i-work/cover_hookB.jpg", "size": FRAME},
    {"out": "opening-3", "source": "how-i-work/cover_hookC.jpg", "size": FRAME},
]

# The cards in page order. Each has one approved picture, raw/thumbs/<slug>.png.
CARDS = ["steam-brush", "hair-peps", "zunari", "luneva", "brightday", "aurelle",
         "bathroom", "washweb", "real-estate", "salmon-recipe",
         "eureka-app", "betterblend", "motivational-reel", "podcast-clips"]

# The silent films of the first screen. "start" is the second they begin at. "around": the whole
# film, its end first and then its beginning. "cap" is a hard limit in kbit/s.
# "read_as": WashWeb carries no colour tag, and browsers show its web copy as BT.709.
SMALL = {"start": 0.0, "seconds": 9, "size": (432, 768), "crf": 26, "cap": 600}
LOOPS = {
    "showreel": {"source": "ai-editor-showreel_video_2026-12-23_v01.mp4",
                 "start": 16.0, "seconds": 25, "around": True, "size": (960, 540), "crf": 24, "cap": 900},
    "bathroom-1": SMALL | {"source": "Reel 1 - Small bathroom, big change.mp4"},
    "real-estate-1": SMALL | {"source": "real estate1.mp4", "start": 5.0},
    "washweb": SMALL | {"source": "washweb.mp4", "read_as": "bt709"},
    "zunari": SMALL | {"source": "zunari.mp4"},
    "motivational-reel": SMALL | {"source": "motivational reel.mp4"},
}

# Latin with accents and the punctuation of the pages.
LETTERS = [*range(0x20, 0x7F), *range(0xA0, 0x180), 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026]

FFMPEG = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y"]
X264 = ["-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-pix_fmt", "yuv420p"]
AUDIO = ["-c:a", "aac", "-b:a", "128k", "-ac", "2"]  # a later -b:a overrides this one
JPG = "out_color_matrix=bt601:out_range=pc"  # how browsers read every JPG, whatever the video was


def even(x: float) -> int:
    """Nearest even integer (halves round up)."""
    return int(math.floor(x / 2 + 0.5)) * 2


def geometry(width: int, height: int, frame: str) -> dict:
    """Crop (if any) and output size for one video. Never upscales."""
    crop = None
    w, h = width, height
    if frame == "9:16" and w * 16 != h * 9:
        if w * 16 > h * 9:  # too wide: trim the sides
            w = even(h * 9 / 16)
        else:  # too tall: trim top and bottom
            h = even(w * 16 / 9)
        crop = (w, h)
    out_h = min(h, MAX_HEIGHT)
    out_w = even(out_h * 9 / 16) if frame == "9:16" else even(w * out_h / h)
    return {"crop": crop, "size": (out_w, out_h)}


def video_filter(geom: dict, untagged: bool = False) -> str:
    """untagged: a film without a colour tag whose colours are BT.601. Players would guess BT.709."""
    w, h = geom["size"]
    scale = f"scale={w}:{h},setsar=1"
    if untagged:
        scale = (f"scale={w}:{h}:in_color_matrix=bt601:out_color_matrix=bt709:out_range=tv,"
                 "setparams=color_primaries=bt709:color_trc=bt709,setsar=1")
    if geom["crop"]:
        cw, ch = geom["crop"]
        return f"crop={cw}:{ch},{scale}"
    return scale


def two_pass_kbps(duration: float) -> int:
    """Video bitrate that, with 128 kbit/s audio, fits TWO_PASS_TARGET bytes."""
    return int(TWO_PASS_TARGET * 8 / duration / 1000) - 128


def select(media: list, only) -> list:
    if not only:
        return list(media)
    known = {m["slug"] for m in media}
    unknown = [s for s in only if s not in known]
    if unknown:
        raise ValueError("unknown slug(s): " + ", ".join(unknown))
    return [m for m in media if m["slug"] in only]


def size_limit(item: dict) -> int:
    return item.get("limit", SIZE_LIMIT)


def oversized(paths: list, limit: int = SIZE_LIMIT) -> list:
    return [p for p in paths if Path(p).stat().st_size >= limit]


def probe(path: Path) -> dict:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries",
         "stream=codec_type,codec_name,width,height:stream_side_data=rotation:format=duration",
         "-of", "json", str(path)],
        capture_output=True, text=True, encoding="utf-8", check=True).stdout
    data = json.loads(out)
    streams = data.get("streams", [])
    video = next(s for s in streams if s.get("codec_type") == "video")
    audio = next((s for s in streams if s.get("codec_type") == "audio"), None)
    duration = data.get("format", {}).get("duration")
    width, height = int(video["width"]), int(video["height"])
    # Phone clips are often stored on their side with a rotation flag. ffmpeg turns them upright
    # when it encodes, so report the size as shown: a quarter turn swaps width and height.
    if any(int(sd.get("rotation", 0)) % 180 for sd in video.get("side_data_list", [])):
        width, height = height, width
    return {
        "width": width,
        "height": height,
        "duration": float(duration) if duration is not None else None,
        "vcodec": video.get("codec_name"),
        "acodec": audio.get("codec_name") if audio else None,
    }


def encode(src: Path, dst: Path, vf: str, crf: int = 23, maxrate: int = 1800, audio: int = 128) -> None:
    """audio: kbit/s, 0 leaves the sound out."""
    sound = AUDIO + ["-b:a", f"{audio}k"] if audio else ["-an"]
    subprocess.run(FFMPEG + ["-i", str(src), "-vf", vf] + X264
                   + ["-crf", str(crf), "-maxrate", f"{maxrate}k", "-bufsize", f"{2 * maxrate}k"]
                   + sound + ["-movflags", "+faststart", str(dst)], check=True)


def encode_two_pass(src: Path, dst: Path, vf: str, kbps: int) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        common = ["-i", str(src), "-vf", vf] + X264 + ["-b:v", f"{kbps}k", "-passlogfile", str(Path(tmp) / "pass")]
        subprocess.run(FFMPEG + common + ["-pass", "1", "-an", "-f", "null", "-"], check=True)
        subprocess.run(FFMPEG + common + ["-pass", "2"] + AUDIO + ["-movflags", "+faststart", str(dst)], check=True)


def poster(video: Path, out: Path, at: float = 1.0) -> None:
    subprocess.run(FFMPEG + ["-ss", str(at), "-i", str(video), "-frames:v", "1", "-vf", f"scale={JPG},format=yuv420p",
                             "-q:v", "3", str(out)], check=True)


def still(src: Path, dst: Path, size: tuple, at: float = None) -> None:
    """A picture that fills size: the longer side is cut at both ends, nothing is squashed."""
    w, h = size
    seek = [] if at is None else ["-ss", str(at)]
    subprocess.run(FFMPEG + seek + ["-i", str(src), "-frames:v", "1", "-vf",
                                    f"scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos:{JPG},crop={w}:{h},format=yuv420p",
                                    "-q:v", "5", str(dst)], check=True)


def make_stills() -> None:
    HOW_DIR.mkdir(parents=True, exist_ok=True)
    for s in STILLS:
        still(RAW / s["source"], HOW_DIR / f"{s['out']}.jpg", s["size"], s.get("at"))
    print(f"{len(STILLS)} stills  {HOW_DIR.relative_to(ROOT).as_posix()}", flush=True)


def webp(src: Path, dst: Path, size: tuple, at: float = None) -> None:
    w, h = size
    seek = [] if at is None else ["-ss", str(at)]
    subprocess.run(FFMPEG + seek + ["-i", str(src), "-frames:v", "1", "-vf", f"scale={w}:{h}:flags=lanczos,format=bgra",
                                    "-c:v", "libwebp", "-quality", "82", "-compression_level", "6", str(dst)], check=True)


def card_picture(slug: str) -> None:
    for size in ((480, 853), (720, 1280)):
        webp(RAW / "thumbs" / f"{slug}.png", THUMB_DIR / f"{slug}-{size[0]}.webp", size)


def showreel_picture() -> None:
    """The showreel keeps its own frame, the one of its poster."""
    reel = next(m for m in MEDIA if m["slug"] == "showreel")
    webp(RAW / reel["source"], THUMB_DIR / "showreel-960.webp", (960, 540), reel["poster"])


def loop(slug: str) -> None:
    """A short film without sound that fills its size: the longer side is cut at both ends."""
    m = LOOPS[slug]
    source, start = str(RAW / m["source"]), m["start"]
    (w, h), read_as = m["size"], m.get("read_as")
    vf = (f"crop='min(iw,ih*{w}/{h})':'min(ih,iw*{h}/{w})',scale={w}:{h}:"
          + (f"in_color_matrix={read_as}:in_range=tv:" if read_as else "")
          + "out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd+full_chroma_int,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709,fps=30,setsar=1")
    if m.get("around"):  # the end of the film first, then its beginning
        read = ["-ss", str(start), "-i", source, "-t", str(start), "-i", source]
        vf = f"[0:v]{vf}[end];[1:v]{vf}[beginning];[end][beginning]concat=n=2:v=1"
    else:
        read = ["-ss", str(start), "-t", str(m["seconds"]), "-i", source]
    cap = f"{m['cap']}k"
    subprocess.run(FFMPEG + read + ["-an", "-filter_complex", vf] + X264
                   + ["-crf", str(m["crf"]), "-maxrate", cap, "-bufsize", cap, "-g", "60", "-movflags", "+faststart",
                      str(LOOP_DIR / f"{slug}.mp4")], check=True)


def portrait() -> None:
    """The photo without its white studio wall. Only the soft edge is unmixed from the white, no other pixel changes."""
    import cv2
    import numpy as np
    photo = cv2.imread(str(PHOTO_SRC)).astype(np.float32)
    wall = np.median(np.concatenate([photo[:40, :60].reshape(-1, 3), photo[:40, -60:].reshape(-1, 3)]), 0)
    away = np.abs(photo - wall).max(2)
    # the wall is every near-white area that touches the top or a side: the white shirt does not
    _, areas = cv2.connectedComponents((away < 26).astype(np.uint8), connectivity=4)
    border = set(np.unique(np.concatenate([areas[0], areas[:, 0], areas[:, -1]]))) - {0}
    empty = np.isin(areas, list(border)).astype(np.uint8)
    square = np.ones((3, 3), np.uint8)
    edge = cv2.dilate(empty, square, iterations=3) - cv2.erode(empty, square, iterations=1)
    inner = cv2.erode(photo, np.ones((7, 7)))  # the darkest colour nearby stands for the real colour of the edge
    share = np.clip((wall - photo).max(2) / np.maximum((wall - inner).max(2), 30), 0, 1)
    alpha = np.where(edge > 0, share, 1.0 - empty)
    alpha[(empty == 1) & (away < 5)] = 0
    soft = (alpha > .02) & (alpha < .995)
    photo[soft] = np.clip((photo[soft] - (1 - alpha[soft, None]) * wall) / alpha[soft, None], 0, 255)
    cut = np.dstack([photo, alpha * 255]).round().astype(np.uint8)
    PORTRAIT_OUT.write_bytes(cv2.imencode(".webp", cut, [cv2.IMWRITE_WEBP_QUALITY, 90])[1].tobytes())


def font() -> None:
    """TikTok Sans, cut to the letters, weights and widths the pages use, with its licence."""
    from fontTools import subset
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    cut = instancer.instantiateVariableFont(TTFont(RAW / "font" / "TikTokSans-Variable.ttf"),
                                            {"opsz": 36, "slnt": 0, "wght": (400, 700), "wdth": (100, 150)})
    options = subset.Options()
    options.flavor = "woff"
    options.layout_features = ["calt", "ccmp", "kern", "locl", "mark", "mkmk"]  # no fractions: 4 KB for nothing
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=LETTERS)
    subsetter.subset(cut)
    subset.save_font(cut, str(FONT_DIR / "tiktok-sans.woff"), options)
    shutil.copyfile(RAW / "font" / "OFL.txt", FONT_DIR / "OFL.txt")


def make_page() -> None:
    for folder in (THUMB_DIR, LOOP_DIR, FONT_DIR):
        folder.mkdir(parents=True, exist_ok=True)
    for slug in CARDS:
        card_picture(slug)
    showreel_picture()
    print(f"{len(CARDS)} card pictures", flush=True)
    for slug in LOOPS:
        loop(slug)
        print(f"loop {slug}", flush=True)
    portrait()
    font()


def make_posters() -> None:
    for m in MEDIA:
        poster(VIDEO_DIR / f"{m['slug']}.mp4", POSTER_DIR / f"{m['slug']}.jpg", m.get("poster", 1.0))
    print(f"{len(MEDIA)} posters", flush=True)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Compress raw/ videos into assets/.")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--only", nargs="+", metavar="SLUG", help="process only these slugs")
    group.add_argument("--stills", action="store_true", help="make only the pictures of the How I Work page")
    group.add_argument("--posters", action="store_true", help="make only the posters, from the web videos")
    group.add_argument("--page", action="store_true", help="make only card pictures, loops, portrait and font")
    args = parser.parse_args(argv)
    if args.posters:
        make_posters()
        return 0
    if not args.only and not args.stills:
        make_page()
    if args.page:
        return 0
    if not args.only:
        make_stills()
    if args.stills:
        return 0
    VIDEO_DIR.mkdir(parents=True, exist_ok=True)
    POSTER_DIR.mkdir(parents=True, exist_ok=True)
    too_big = []
    for m in select(MEDIA, args.only):
        src, dst = RAW / m["source"], VIDEO_DIR / f"{m['slug']}.mp4"
        info = probe(src)
        geom = geometry(info["width"], info["height"], m["frame"])
        vf = video_filter(geom, m.get("untagged", False))
        encode(src, dst, vf, **{k: m[k] for k in ("crf", "maxrate", "audio") if k in m})
        if "limit" not in m and oversized([dst]):  # two-pass aims at the usual 8 MB
            encode_two_pass(src, dst, vf, two_pass_kbps(info["duration"]))
        poster(dst, POSTER_DIR / f"{m['slug']}.jpg", m.get("poster", 1.0))
        w, h = geom["size"]
        print(f"{m['slug']}  {w}x{h}  {dst.stat().st_size / 1_000_000:.2f} MB", flush=True)
        too_big += [(p, size_limit(m)) for p in oversized([dst], size_limit(m))]
    subprocess.run(FFMPEG + ["-i", str(PHOTO_SRC), "-q:v", "2", str(PHOTO_OUT)], check=True)
    for p, limit in too_big:
        print(f"TOO BIG ({limit // 1_000_000} MB or more): {p.relative_to(ROOT)}", file=sys.stderr)
    return 1 if too_big else 0


if __name__ == "__main__":
    sys.exit(main())
