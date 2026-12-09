"""Render the link preview image and the icons with headless Edge.

    python tools/render_assets.py

Writes assets/img/og.jpg (1200 x 630, from tools/og-card.html), assets/img/favicon-32.png and
assets/img/apple-touch-icon.png (180 x 180, both from assets/img/favicon.svg). Needs Microsoft
Edge, ffmpeg on PATH and a network connection for the Inter web font.
"""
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


class _QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):  # noqa: A002 (the base class names it so)
        pass


def serve(root: Path) -> tuple[ThreadingHTTPServer, int]:
    """The project served on a free port from a background thread."""
    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(_QuietHandler, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, server.server_address[1]


def screenshot(url: str, out: Path, width: int, height: int, background: str | None = None) -> None:
    """A width x height PNG of url; background is RRGGBBAA (00000000 keeps transparency)."""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        cmd = [str(EDGE), "--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars",
               "--force-device-scale-factor=1", f"--user-data-dir={profile}",
               f"--window-size={width},{height}", "--virtual-time-budget=4000", f"--screenshot={out}"]
        if background:
            cmd.append(f"--default-background-color={background}")
        subprocess.run(cmd + [url], check=True, capture_output=True, timeout=120)
    if not out.is_file():
        raise RuntimeError(f"Edge wrote no screenshot of {url}")


def main() -> int:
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
