"""Render the link preview image, the icons and the landscape pictures with headless Edge.

    python tools/render_assets.py [--scene]

Writes assets/img/og.jpg (1200 x 630, from tools/og-card.html), assets/img/favicon-32.png and
assets/img/apple-touch-icon.png (180 x 180, both from assets/img/favicon.svg). With --scene it writes
only the pictures of the 3D landscape in assets/img/scene/ (from tools/scene.html, which draws them
with js/scene.js). Needs Microsoft Edge, ffmpeg on PATH and a network connection for the Inter web font.
"""
import argparse
import functools
import subprocess
import sys
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from prepare_media import FFMPEG, probe  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
IMG = ROOT / "assets" / "img"
EDGE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
# The landscape: behind the first screen without 3D (wide and tall windows), behind a row, behind Contact, and the stars.
SCENE = {"wide": (2160, 900), "tall": (1750, 1400), "row": (1920, 972), "contact": (1920, 1080), "stars": (1600, 600)}


class _QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):  # noqa: A002 (the base class names it so)
        pass


def serve(root: Path) -> tuple[ThreadingHTTPServer, int]:
    """The project served on a free port from a background thread."""
    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(_QuietHandler, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, server.server_address[1]


def screenshot(url: str, out: Path, width: int, height: int, background: str | None = None, chip: bool = False) -> None:
    """A width x height PNG of url; background is RRGGBBAA (00000000 keeps transparency). chip: draw on the graphics chip."""
    drawing = ["--ignore-gpu-blocklist", "--use-angle=d3d11"] if chip else ["--disable-gpu"]
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        cmd = [str(EDGE), "--headless=new", *drawing, "--no-first-run", "--hide-scrollbars",
               "--force-device-scale-factor=1", f"--user-data-dir={profile}",
               f"--window-size={width},{height}", "--virtual-time-budget=4000", f"--screenshot={out}"]
        if background:
            cmd.append(f"--default-background-color={background}")
        subprocess.run(cmd + [url], check=True, capture_output=True, timeout=120)
    if not out.is_file():
        raise RuntimeError(f"Edge wrote no screenshot of {url}")


def make_scene() -> None:
    folder = IMG / "scene"
    folder.mkdir(exist_ok=True)
    server, port = serve(ROOT)
    try:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            for part, (width, height) in SCENE.items():
                png, out = Path(tmp, f"{part}.png"), folder / f"{part}.webp"
                screenshot(f"http://127.0.0.1:{port}/tools/scene.html?part={part}&width={width}&height={height}", png, width, height, "00000000", chip=True)
                quality = ["-lossless", "1"] if part == "stars" else ["-quality", "72" if part in ("row", "contact") else "80"]
                # contact is not see-through; of row only the sky, which lies over the water of the row above it
                pixels = {"contact": "rgb24,format=bgra", "row": "rgb24,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='min(255,255*Y/(H*0.2-1))',format=bgra"}.get(part, "bgra")
                subprocess.run(FFMPEG + ["-i", str(png), "-vf", f"format={pixels}", "-c:v", "libwebp", *quality,
                                         "-compression_level", "6", str(out)], check=True)
                print(f"scene/{part}.webp: {width}x{height}, {out.stat().st_size:,} bytes", flush=True)
    finally:
        server.shutdown()


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--scene", action="store_true", help="make only the pictures of the 3D landscape")
    if parser.parse_args(argv).scene:
        make_scene()
        return 0
    server, port = serve(ROOT)
    base = f"http://127.0.0.1:{port}"
    try:
        # The temporary PNGs live in the system temp folder and are deleted with it.
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            card, mark, tile = Path(tmp, "og.png"), Path(tmp, "mark.png"), Path(tmp, "tile.png")
            screenshot(f"{base}/tools/og-card.html", card, 1200, 630)
            screenshot(f"{base}/assets/img/favicon.svg", mark, 512, 512, "00000000")
            # iOS paints transparent corners black, so the touch icon is a full square iOS rounds itself.
            screenshot(f"{base}/assets/img/favicon.svg", tile, 512, 512, "111111ff")
            for src, name, args in [(card, "og.jpg", ["-q:v", "2"]),
                                    (mark, "favicon-32.png", ["-vf", "scale=32:32:flags=lanczos"]),
                                    (tile, "apple-touch-icon.png", ["-vf", "scale=180:180:flags=lanczos"])]:
                subprocess.run(FFMPEG + ["-i", str(src), *args, str(IMG / name)], check=True)
    finally:
        server.shutdown()
    for name in ("og.jpg", "favicon-32.png", "apple-touch-icon.png"):
        info = probe(IMG / name)
        print(f"{name}: {info['width']}x{info['height']}, {(IMG / name).stat().st_size:,} bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
