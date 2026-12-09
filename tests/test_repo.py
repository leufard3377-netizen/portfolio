import subprocess, unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
def git(*args): return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)

class RepoTest(unittest.TestCase):
    def test_originals_and_local_config_are_ignored(self):
        for p in ("raw/zunari.mp4", ".claude/launch.json", "review/x.png"):
            self.assertEqual(git("check-ignore", "-q", p).returncode, 0, p)
    def test_pages_skips_jekyll(self):
        self.assertTrue((ROOT / ".nojekyll").is_file())
    def test_no_tracked_file_is_raw_or_over_50_mb(self):
        for name in git("ls-files", "-z").stdout.split("\0"):
            if name:
                self.assertFalse(name.startswith("raw/"), name)
                self.assertLess((ROOT / name).stat().st_size, 50 * 1024 * 1024, name)
