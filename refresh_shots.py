#!/usr/bin/env python3
"""Refresh the plate screenshots from each project's public face.

Uses WordPress.com's mShots service, which renders a page and serves a
JPEG. The first request for a fresh URL returns a small placeholder GIF
while the render is generated; this script requests every target, waits,
then downloads the real renders. Run it, then run build.py and push.

Scout and the archive are shot at their blog pages on purpose: the Scout
app opens behind its legal clickwrap, and the archive's old Vercel
deployment is gone, so the blog pages are their public faces.
"""

import time
import urllib.parse
import urllib.request
from pathlib import Path

OUT = Path(__file__).parent / "assets"

TARGETS = {
    "Genotype-Scout": "https://writteninthegenome.blog/genotype-scout/",
    "Tidewater-Creole-Family-Archive": "https://writteninthegenome.blog/tidewater-creole-family-archive/",
    "Verified-Lineage-Genealogy-Standard": "https://writteninthegenome.blog/vlgs/",
    "little-brother": "https://github.com/witg-labs/little-brother",
    "hard-memory-template": "https://github.com/witg-labs/hard-memory-template",
    "Haplotype-Scout": "https://writteninthegenome.blog/haplotype-scout/",
    "DNA-SuperKit-Builder": "https://merge.writteninthegenome.blog/",
    "Chromosome-Phaser-Studio": "https://writteninthegenome.blog/chromosome-phaser-studio/",
}


def fetch(url):
    api = "https://s0.wp.com/mshots/v1/" + urllib.parse.quote(url, safe="") + "?w=1280"
    req = urllib.request.Request(api, headers={"User-Agent": "Mozilla/5.0"})
    return urllib.request.urlopen(req, timeout=60).read()


def main():
    OUT.mkdir(exist_ok=True)
    for url in TARGETS.values():
        fetch(url)  # prime the render
    print("primed; waiting 75s for renders")
    time.sleep(75)
    for name, url in TARGETS.items():
        data = fetch(url)
        if data[:3] == b"GIF":
            print(f"{name}: still a placeholder, keeping the old shot")
            continue
        (OUT / f"{name}.jpg").write_bytes(data)
        print(f"{name}: {len(data) // 1024} KB")


if __name__ == "__main__":
    main()
