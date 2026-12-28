"""Verify discovery files against the built English and Japanese site."""

import re
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import unquote, urlsplit

BUILD = Path("build")
SITE = "https://hi120ki.github.io"
SITEMAPS = {"sitemap.xml", "ja/sitemap.xml"}


def check_target(url):
    if not url.startswith(SITE + "/"):
        raise ValueError(f"Unexpected site URL: {url}")
    path = BUILD / unquote(urlsplit(url).path.lstrip("/"))
    if path.is_dir():
        path /= "index.html"
    if not path.is_file():
        raise FileNotFoundError(f"Missing build output for {url}")


robots = (BUILD / "robots.txt").read_text()
if set(re.findall(r"^Sitemap: (.+)$", robots, re.M)) != {f"{SITE}/{s}" for s in SITEMAPS}:
    raise ValueError("robots.txt must advertise both XML sitemaps")

seen = set()
for name in sorted(SITEMAPS):
    sitemap = BUILD / name
    if sitemap.with_suffix(".txt").exists():
        raise ValueError(f"Unexpected text sitemap beside {name}")
    urls = ET.parse(sitemap).findall("{*}url/{*}loc")
    if not urls:
        raise ValueError(f"Empty sitemap: {name}")
    for loc in urls:
        url = (loc.text or "").strip()
        check_target(url)
        if url in seen or url.startswith(SITE + "/ja/") != name.startswith("ja/"):
            raise ValueError(f"Duplicate or misplaced URL in {name}: {url}")
        seen.add(url)

llms = (BUILD / "llms.txt").read_text()
if not llms.strip() or llms != Path("static/llms.txt").read_text():
    raise ValueError("Generated llms.txt must match the curated source")
for link in re.findall(r"\]\((https?://[^)]+)\)", llms):
    if urlsplit(link).hostname == urlsplit(SITE).hostname:
        check_target(link)
