"""Build the site with and without sample content and check the homepage.

Needs Docker. Run: python3 -m unittest tests.test_homepage
"""
import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IMAGE = "jekyll/jekyll:3.8"
SKIP = shutil.ignore_patterns(".git", "node_modules", ".venv", ".wrangler", ".claude")
BUILD = "for s in empty full; do cp -r /w/$s /tmp/$s && jekyll build -q -s /tmp/$s -d /tmp/out/$s >&2; done && tar -C /tmp/out -cf - ."

POST = "---\ntitle: 测试文章\nexcerpt: 测试摘要\n---\n正文\n"
HERO = "---\ntitle: 主图组\nhero: true\nimages:\n  - src: /a.webp\n    alt: 主图说明\n---\n"
ALBUM = "---\ntitle: 第二组\nimages:\n  - src: /b.webp\n    alt: 第二组说明\n---\n"


@unittest.skipUnless(shutil.which("docker"), "Docker is required to build the site")
class HomepageTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        work, cls.out = Path(tmp.name) / "src", Path(tmp.name) / "out"
        cls.out.mkdir()
        for name in ("empty", "full"):
            shutil.copytree(ROOT, work / name, ignore=SKIP)
            for d in ("_posts", "_photos"):
                shutil.rmtree(work / name / d, ignore_errors=True)
        for path, text in {"_posts/2026-01-02-sample.md": POST, "_photos/hero.md": HERO, "_photos/second.md": ALBUM}.items():
            target = work / "full" / path
            target.parent.mkdir(exist_ok=True)
            target.write_text(text, encoding="utf-8")
        built = subprocess.run(
            ["docker", "run", "--rm", "--platform", "linux/amd64", "-v", f"{work}:/w:ro", IMAGE, "sh", "-c", BUILD],
            check=True, stdout=subprocess.PIPE, timeout=300)
        subprocess.run(["tar", "-C", str(cls.out), "-xf", "-"], input=built.stdout, check=True)

    def page(self, build, path="index.html"):
        return (self.out / build / path).read_text(encoding="utf-8")

    def test_empty_site_hides_writing_and_photos(self):
        html = self.page("empty")
        self.assertIn("hero-plain", html)
        for hidden in ('href="/writing/"', 'href="/photos/"', "<h2>文章</h2>", "<h2>摄影</h2>"):
            self.assertNotIn(hidden, html)

    def test_content_appears_when_added(self):
        html = self.page("full")
        self.assertNotIn("hero-plain", html)
        for shown in ('alt="主图说明"', 'href="/writing/sample/"', "测试摘要", 'href="/photos/second/"'):
            self.assertIn(shown, html)
        self.assertNotIn('href="/photos/hero/"', html)
        self.assertIn("正文", self.page("full", "writing/sample/index.html"))
        self.assertIn('alt="第二组说明"', self.page("full", "photos/second/index.html"))

    def test_header_is_text_only_and_favicon_exists(self):
        html = self.page("empty")
        header = re.search(r"<header class=\"site-header\">.*?</header>", html, re.S).group()
        self.assertNotIn("<img", header)
        icon = re.search(r'<link rel="icon" href="/([^"]+)"', html).group(1)
        self.assertTrue((self.out / "empty" / icon).is_file())

    def test_homepage_links_and_existing_pages_resolve(self):
        links = set(re.findall(r'href="/([^"#]*)(?:#[^"]*)?"', self.page("empty")))
        links |= {"cv-cn/", "cv-en/", "care-guide-bart/", "wedding/"}
        for link in links:
            target = self.out / "empty" / link
            self.assertTrue(target.is_file() or (target / "index.html").is_file(), link)
        self.assertNotIn('href="/wedding/"', self.page("empty"))

    def test_care_guides_keep_the_same_structure(self):
        shape = lambda path: re.findall(r"<(h1|h2|dt|dd|section)\b", self.page("empty", path).split("<main", 1)[1])
        chinese, english = shape("care-guide-bart-cn/index.html"), shape("care-guide-bart/index.html")
        self.assertEqual(chinese, english)
        self.assertEqual(chinese.count("section"), 4)


if __name__ == "__main__":
    unittest.main()
