"""Turn the originals in raw/ into web videos, posters and the hero photo.

Usage: python tools/prepare_media.py [--only SLUG ...]

Each video is re-encoded (H.264 High + AAC, at most 1080 px tall, +faststart),
gets a JPG poster (from its 1.0 s frame unless MEDIA says otherwise), and must end up under 8,000,000 bytes:
a file that does not is redone with two-pass, and the script exits 1 naming
any file that is still too big. The showreel has its own quality settings and
limit in MEDIA.
"""
import argparse
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "raw"
VIDEO_DIR = ROOT / "assets" / "video"
POSTER_DIR = ROOT / "assets" / "img" / "posters"
PHOTO_SRC = RAW / "Leufard Vallega.png"
PHOTO_OUT = ROOT / "assets" / "img" / "photo.jpg"

MAX_HEIGHT = 1080
SIZE_LIMIT = 8_000_000
TWO_PASS_TARGET = 7_600_000

# Page order: the showreel in the hero, then the cards. "native" keeps the source frame
# (the 16:9 showreel and the two 4:5 videos). The showreel is full HD at 60 fps with fine lines
# and grain, so it gets a higher quality and a higher size limit; maxrate still caps its busy
# opening, so it starts without stalling.
MEDIA = [
    {"slug": "showreel", "source": "ai-editor-showreel_video_2026-12-23_v01.mp4", "frame": "native",
     "poster": 16.0, "crf": 22, "maxrate": 7500, "audio": 192, "limit": 15_000_000},
    {"slug": "zunari", "source": "zunari.mp4", "frame": "native"},
    {"slug": "brightday", "source": "brightday.mp4", "frame": "9:16"},
    {"slug": "hair-peps", "source": "hair peps.mp4", "frame": "9:16"},
    {"slug": "aurelle", "source": "aurelle.mp4", "frame": "9:16"},
    {"slug": "real-estate-1", "source": "real estate1.mp4", "frame": "9:16"},
    {"slug": "real-estate-2", "source": "reel_estate2.mp4", "frame": "9:16"},
    {"slug": "real-estate-3", "source": "reel_estate3.mp4", "frame": "9:16"},
    {"slug": "salmon-recipe", "source": "coach-wally-salmon_video_2026-11-24_v01.mp4", "frame": "9:16"},
    {"slug": "washweb", "source": "washweb.mp4", "frame": "9:16"},
    {"slug": "motivational-reel", "source": "motivational reel.mp4", "frame": "9:16"},
    {"slug": "podcast-clips", "source": "podcast.mp4", "frame": "native"},
    {"slug": "eureka-app", "source": "eureka.mp4", "frame": "9:16"},
    {"slug": "anime-trailer", "source": "anime trailer.mp4", "frame": "9:16"},
]

FFMPEG = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y"]
X264 = ["-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-pix_fmt", "yuv420p"]
AUDIO = ["-c:a", "aac", "-b:a", "128k", "-ac", "2"]  # a later -b:a overrides this one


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


def video_filter(geom: dict) -> str:
    w, h = geom["size"]
    scale = f"scale={w}:{h},setsar=1"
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
    subprocess.run(FFMPEG + ["-i", str(src), "-vf", vf] + X264
                   + ["-crf", str(crf), "-maxrate", f"{maxrate}k", "-bufsize", f"{2 * maxrate}k"]
                   + AUDIO + ["-b:a", f"{audio}k", "-movflags", "+faststart", str(dst)], check=True)


def encode_two_pass(src: Path, dst: Path, vf: str, kbps: int) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        common = ["-i", str(src), "-vf", vf] + X264 + ["-b:v", f"{kbps}k", "-passlogfile", str(Path(tmp) / "pass")]
        subprocess.run(FFMPEG + common + ["-pass", "1", "-an", "-f", "null", "-"], check=True)
        subprocess.run(FFMPEG + common + ["-pass", "2"] + AUDIO + ["-movflags", "+faststart", str(dst)], check=True)


def poster(video: Path, out: Path, at: float = 1.0) -> None:
    subprocess.run(FFMPEG + ["-ss", str(at), "-i", str(video), "-frames:v", "1", "-q:v", "3", str(out)], check=True)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Compress raw/ videos into assets/.")
    parser.add_argument("--only", nargs="+", metavar="SLUG", help="process only these slugs")
    args = parser.parse_args(argv)
    VIDEO_DIR.mkdir(parents=True, exist_ok=True)
    POSTER_DIR.mkdir(parents=True, exist_ok=True)
    too_big = []
    for m in select(MEDIA, args.only):
        src, dst = RAW / m["source"], VIDEO_DIR / f"{m['slug']}.mp4"
        info = probe(src)
        geom = geometry(info["width"], info["height"], m["frame"])
        vf = video_filter(geom)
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
