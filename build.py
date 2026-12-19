#!/usr/bin/env python3
"""Build the Written In The Genome projects hub.

Fetches the public repos of witg-labs from the GitHub API and bakes them
into a single self-contained index.html. Re-run to refresh: the page is
generated, never hand-edited, so it cannot drift from GitHub's truth.

Design: an exhibition ledger, not a card grid. Numbered plates, hairline
gold rules, glass panels over a dark ground with a slow amber drift,
scroll reveals, and a printed-paper grain. Grouping is editorial and
lives here, in one place.
"""

import html
import json
import math
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

OWNER = "witg-labs"
OUT = Path(__file__).parent / "index.html"

ROMAN = ["I", "II", "III", "IV", "V", "VI"]

GROUPS = [
    ("Flagships", [
        ("Genotype-Scout", "https://scout.writteninthegenome.blog/"),
        ("Tidewater-Creole-Archive", "https://familyarchive.writteninthegenome.blog"),
    ]),
    ("Standards", [
        ("Verified-Lineage-Genealogy-Standard", None),
    ]),
    ("Systems and Templates", [
        ("little-brother", None),
        ("hard-memory-template", None),
    ]),
    ("Free Tools", [
        ("Haplotype-Scout", "https://haplotype.writteninthegenome.blog"),
        ("DNA-SuperKit-Builder", "https://merge.writteninthegenome.blog"),
        ("Chromosome-Phaser-Studio", "https://phaser.writteninthegenome.blog"),
    ]),
]

GAME_ASSETS = [
    "grass.png", "grass_tufts.png", "path_straight.png", "path_corner.png",
    "flowers.png", "water.png", "shoreline.png", "fence.png", "mailbox.png",
    "signpost.png", "tree_round.png", "tree_apple.png", "house.png",
    "house_wide.png", "lab.png", "hero_sheet.png", "npcs_sheet.png",
]

DISPLAY_NAMES = {
    "Genotype-Scout": "Genotype Scout",
    "Tidewater-Creole-Archive": "Tidewater Creole Family Archive",
    "Verified-Lineage-Genealogy-Standard": "Verified Lineage Genealogy Standard",
    "little-brother": "Little Brother",
    "hard-memory-template": "Hard Memory Template",
    "Haplotype-Scout": "Haplotype Scout",
    "DNA-SuperKit-Builder": "DNA SuperKit Builder",
    "Chromosome-Phaser-Studio": "Chromosome Phaser Studio",
}


def fetch_repos():
    url = f"https://api.github.com/users/{OWNER}/repos?per_page=100"
    req = urllib.request.Request(url, headers={"User-Agent": "witg-projects-build"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return {r["name"]: r for r in json.load(resp) if not r["private"]}


SHOT_OVERRIDES = {
    "Tidewater-Creole-Archive": "Tidewater-Creole-Family-Archive",
}


def plate(repo, live_url, number):
    shot_name = SHOT_OVERRIDES.get(repo["name"], repo["name"])
    shot_file = Path(__file__).parent / "assets" / f"{shot_name}.jpg"
    shot = ""
    if shot_file.exists():
        alt = html.escape(f"The {DISPLAY_NAMES.get(repo['name'], repo['name'])} home page")
        shot = f'<figure class="shot"><img src="assets/{shot_name}.jpg" alt="{alt}" loading="lazy"></figure>'
    name = html.escape(DISPLAY_NAMES.get(repo["name"], repo["name"]))
    desc = html.escape(repo.get("description") or "")
    updated = repo["updated_at"][:10]
    topics = " · ".join(html.escape(t) for t in repo.get("topics", []))
    topics_html = f'<span class="topics">{topics}</span>' if topics else ""
    live = f'<a class="btn ghost" href="{html.escape(live_url)}">Open the app<span class="arr">&rarr;</span></a>' if live_url else ""
    return f"""      <article class="plate reveal">
        <div class="plate-num" aria-hidden="true">{number:02d}</div>
        <div class="plate-body">
          <h3>{name}</h3>
          <p class="desc">{desc}</p>
          <p class="meta">{topics_html}<span class="updated">Updated {updated}</span></p>
          <p class="links"><a class="btn" href="{html.escape(repo['html_url'])}">Repository<span class="arr">&rarr;</span></a>{live}</p>
        </div>
        <div class="glow" aria-hidden="true"></div>
        {shot}
        <div class="sheen" aria-hidden="true"></div>
      </article>"""

def helix_svg():
    """A thin gold double helix, drawn by stroke animation on scroll."""
    w, h, mid, amp = 600, 56, 28, 15
    def strand(phase):
        pts = []
        for x in range(0, w + 1, 6):
            y = mid + amp * math.sin((x / w) * math.pi * 6 + phase)
            pts.append(f"{x},{y:.1f}")
        return "M" + " L".join(pts)
    rungs = []
    for x in range(24, w, 48):
        y1 = mid + amp * math.sin((x / w) * math.pi * 6)
        y2 = mid + amp * math.sin((x / w) * math.pi * 6 + math.pi)
        rungs.append(f'<line x1="{x}" y1="{y1:.1f}" x2="{x}" y2="{y2:.1f}"/>')
    return (
        '<svg viewBox="0 0 600 56" preserveAspectRatio="none" aria-hidden="true">'
        f'<path class="strand" pathLength="100" d="{strand(0)}"/>'
        f'<path class="strand" pathLength="100" d="{strand(math.pi)}"/>'
        f'<g class="rungs">{"".join(rungs)}</g></svg>'
    )


def static_plate(number, name, desc, topics, primary_label, primary_url, secondary_label=None, secondary_url=None):
    topics_html = f'<span class="topics">{html.escape(topics)}</span>' if topics else ""
    sec = f'<a class="btn ghost" href="{html.escape(secondary_url)}">{html.escape(secondary_label)}<span class="arr">&rarr;</span></a>' if secondary_url else ""
    return f"""      <article class="plate reveal">
        <div class="plate-num" aria-hidden="true">{number:02d}</div>
        <div class="plate-body">
          <h3>{html.escape(name)}</h3>
          <p class="desc">{html.escape(desc)}</p>
          <p class="meta">{topics_html}<span class="updated">Town Directory</span></p>
          <p class="links"><a class="btn" href="{html.escape(primary_url)}">{html.escape(primary_label)}<span class="arr">&rarr;</span></a>{sec}</p>
        </div>
        <div class="glow" aria-hidden="true"></div>
        <div class="sheen" aria-hidden="true"></div>
      </article>"""


def main():
    repos = fetch_repos()
    sections = []
    missing = []
    number = 0
    for idx, (group_name, entries) in enumerate(GROUPS):
        plates = []
        for repo_name, live_url in entries:
            repo = repos.get(repo_name)
            if repo is None:
                missing.append(repo_name)
                continue
            number += 1
            plates.append(plate(repo, live_url, number))
        if group_name == "Free Tools":
            number += 1
            plates.append(static_plate(
                number,
                "GED Scout",
                "A companion genealogy tool in development. It has no public deployment of its own yet.",
                "genealogy · gedcom",
                "Projects Hub",
                "https://projects.writteninthegenome.blog",
            ))
        if plates:
            sections.append(
                f'    <section class="chapter" id="chapter-{idx + 1}">\n'
                f'      <header class="chapter-head reveal"><span class="roman">Chapter {ROMAN[idx]}</span>'
                f'<h2>{html.escape(group_name)}</h2></header>\n'
                + "\n".join(plates)
                + "\n    </section>"
            )
    if missing:
        raise SystemExit(f"repos not found on GitHub: {missing}")
    number += 1
    github_plate = static_plate(
        number,
        "GitHub · witg-labs",
        "All public repositories, specifications, and open-source tools from Written In The Genome live on GitHub.",
        "open source · repositories",
        "Open GitHub",
        "https://github.com/witg-labs",
        "Read the Blog",
        "https://writteninthegenome.blog",
    )
    sections.append(
        '    <section class="chapter" id="chapter-5">\n'
        '      <header class="chapter-head reveal"><span class="roman">Chapter V</span>'
        '<h2>Source &amp; Community</h2></header>\n'
        + github_plate
        + "\n    </section>"
    )
    built = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    helix_div = f'<div class="helix reveal">{helix_svg()}</div>'
    preloads = "\n".join(
        f'<link rel="preload" as="image" href="assets/game/{name}">' for name in GAME_ASSETS
    )
    page = (
        TEMPLATE
        .replace("<!--GAME_PRELOADS-->", preloads)
        .replace("<!--SECTIONS-->", ("\n" + helix_div + "\n").join(sections))
        .replace("<!--BUILT-->", built)
    )
    OUT.write_text(page, encoding="utf-8")
    print(f"built {OUT} with {number} entries, {built}")


TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Projects · Written In The Genome</title>
<meta name="description" content="The standards, systems, and tools built by Written In The Genome: Genotype Scout, the Tidewater Creole Family Archive, the VLGS evidence standard, Little Brother, and free DNA tools.">
<link rel="canonical" href="https://projects.writteninthegenome.blog/">
<meta name="robots" content="index, follow">
<meta name="theme-color" content="#080706">
<meta name="author" content="Jequan Davis">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Written In The Genome">
<meta property="og:title" content="Projects · Written In The Genome">
<meta property="og:description" content="The standards, systems, and tools built by Written In The Genome: Genotype Scout, the Tidewater Creole Family Archive, the VLGS evidence standard, Little Brother, and free DNA tools.">
<meta property="og:url" content="https://projects.writteninthegenome.blog/">
<meta property="og:image" content="https://projects.writteninthegenome.blog/assets/Genotype-Scout.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Projects · Written In The Genome">
<meta name="twitter:description" content="The standards, systems, and tools built by Written In The Genome: Genotype Scout, the Tidewater Creole Family Archive, the VLGS evidence standard, Little Brother, and free DNA tools.">
<meta name="twitter:image" content="https://projects.writteninthegenome.blog/assets/Genotype-Scout.jpg">
<script type="application/ld+json">
{"@context": "https://schema.org", "@type": "CollectionPage", "name": "Projects · Written In The Genome", "url": "https://projects.writteninthegenome.blog/", "description": "The standards, systems, and tools built by Written In The Genome.", "author": {"@type": "Person", "name": "Jequan Davis", "url": "https://writteninthegenome.blog/"}, "hasPart": [{"@type": "SoftwareApplication", "name": "Genotype Scout", "url": "https://scout.writteninthegenome.blog/", "applicationCategory": "UtilitiesApplication"}, {"@type": "WebSite", "name": "Tidewater Creole Family Archive", "url": "https://writteninthegenome.blog/tidewater-creole-family-archive/"}, {"@type": "CreativeWork", "name": "VLGS: Verified Lineage Genealogy Standard", "url": "https://writteninthegenome.blog/vlgs/"}, {"@type": "SoftwareSourceCode", "name": "Little Brother", "url": "https://github.com/witg-labs/little-brother", "codeRepository": "https://github.com/witg-labs/little-brother"}]}
</script>
<script defer src="/_vercel/insights/script.js"></script>
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-3V9VP2FDE1"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-3V9VP2FDE1');
</script>
<script type="speculationrules">
{"prefetch": [{"where": {"selector_matches": ".btn"}, "eagerness": "moderate"}]}
</script>
<link rel="stylesheet" href="assets/game/town.css">
<!--GAME_PRELOADS-->
<style>
  @property --sheen-x { syntax: '<percentage>'; inherits: false; initial-value: -30%; }
  @property --glow-a { syntax: '<color>'; inherits: false; initial-value: #c9a227; }
  @view-transition { navigation: auto; }
  :root{
    --bg:#080706; --gold:#c9a227; --gold-soft:#e6c65c; --amber:#8a6d1f;
    --text:#f2ead8; --muted:#a79c86; --glass:rgba(24,21,16,.55); --line:rgba(201,162,39,.28);
  }
  *{box-sizing:border-box}
  html{scroll-behavior:smooth}
  body{margin:0;background:var(--bg);color:var(--text);font-family:Georgia,'Times New Roman',serif;overflow-x:hidden}
  ::selection{background:var(--gold);color:#0a0906}
  .lamp{position:fixed;width:34rem;height:34rem;left:0;top:0;margin:-17rem 0 0 -17rem;border-radius:50%;pointer-events:none;z-index:1;
    background:radial-gradient(circle,rgba(230,198,92,.09),rgba(201,162,39,.04) 42%,transparent 68%);opacity:0;transition:opacity 1.2s}
  .lamp.on{opacity:1}
  .drift{position:fixed;inset:-20%;z-index:0;pointer-events:none;
    background:
      radial-gradient(42rem 30rem at 18% 8%, rgba(201,162,39,.13), transparent 60%),
      radial-gradient(36rem 26rem at 84% 30%, rgba(138,109,31,.10), transparent 60%),
      radial-gradient(50rem 36rem at 50% 95%, rgba(201,162,39,.07), transparent 60%);
    animation:drift 36s ease-in-out infinite alternate}
  @keyframes drift{from{transform:translate3d(-1.5%,-1%,0) scale(1)}to{transform:translate3d(1.5%,1.5%,0) scale(1.04)}}
  .grain{position:fixed;inset:0;z-index:1;pointer-events:none;opacity:.05;mix-blend-mode:overlay;
    background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E")}
  .wrap{position:relative;z-index:2;max-width:72rem;margin:0 auto;padding:0 1.5rem}
  .progress{position:fixed;top:0;left:0;height:2px;width:0;z-index:50;
    background:linear-gradient(90deg,var(--amber),var(--glow-a),var(--gold-soft));animation:glowpulse 7s ease-in-out infinite alternate}
  @keyframes glowpulse{from{--glow-a:#c9a227}to{--glow-a:#e6c65c}}
  .topbar{position:fixed;top:0;left:0;right:0;z-index:40;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
    background:rgba(8,7,6,.55);border-bottom:1px solid transparent;transition:border-color .4s,background .4s}
  .topbar.scrolled{border-bottom-color:var(--line);background:rgba(8,7,6,.78)}
  .topbar-in{max-width:72rem;margin:0 auto;padding:.8rem 1.5rem;display:flex;align-items:center;justify-content:space-between;gap:1rem}
  .topbar .mark{color:var(--gold);letter-spacing:.28em;text-transform:uppercase;font-size:.72rem;text-decoration:none;white-space:nowrap}
  .topbar nav{display:flex;gap:1.3rem;overflow-x:auto}
  .topbar nav a{color:var(--muted);text-decoration:none;font-size:.85rem;white-space:nowrap;padding:.2rem 0;border-bottom:1px solid transparent;transition:color .3s,border-color .3s}
  .topbar nav a:hover{color:var(--text)}
  .topbar nav a.active{color:var(--gold-soft);border-bottom-color:var(--gold)}
  @media (max-width:640px){.topbar nav{gap:.9rem}.topbar .mark{letter-spacing:.18em}}
  header.masthead{padding:8.5rem 0 2.5rem;text-align:center}
  .masthead .brand,.masthead .rule,.masthead h1,.masthead .lede,.masthead .cue{opacity:0;animation:rise .9s cubic-bezier(.2,.7,.2,1) forwards}
  .masthead .rule{animation-delay:.15s}.masthead h1{animation-delay:.3s}.masthead .lede{animation-delay:.5s}.masthead .cue{animation-delay:.85s}
  @keyframes rise{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}
  .cue{margin-top:2.6rem;color:var(--muted);font-size:.75rem;letter-spacing:.3em;text-transform:uppercase}
  .cue .stem{display:block;width:1px;height:3rem;margin:.7rem auto 0;background:linear-gradient(var(--gold),transparent);animation:stem 2.6s ease-in-out infinite;transform-origin:top}
  @keyframes stem{0%,100%{transform:scaleY(.55);opacity:.5}50%{transform:scaleY(1);opacity:1}}
  .brand{color:var(--gold);letter-spacing:.35em;text-transform:uppercase;font-size:.78rem;margin:0}
  .rule{width:9rem;height:1px;background:linear-gradient(90deg,transparent,var(--gold),transparent);margin:1.4rem auto}
  h1{font-size:clamp(2.6rem,6vw,4.2rem);font-weight:normal;margin:0;letter-spacing:.01em}
  .lede{color:var(--muted);max-width:44rem;margin:1.2rem auto 0;line-height:1.65;font-size:1.06rem}
  .lede::first-letter{color:var(--gold-soft);font-size:1.6em;line-height:1}
  .chapter{margin-top:4rem}
  .chapter-head{display:flex;align-items:baseline;gap:1.1rem;border-bottom:1px solid var(--line);padding-bottom:.7rem}
  .roman{color:var(--gold);letter-spacing:.25em;text-transform:uppercase;font-size:.75rem;white-space:nowrap}
  .chapter-head h2{font-size:clamp(1.5rem,3.4vw,2.1rem);font-weight:normal;margin:0}
  main{perspective:1200px}
  .plate{position:relative;display:flex;gap:clamp(1.2rem,4vw,2.6rem);padding:2.2rem clamp(1rem,3vw,2rem);will-change:transform;
    margin-top:1.4rem;background:var(--glass);border:1px solid rgba(242,234,216,.09);border-radius:1.1rem;
    backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);overflow:hidden;
    transition:transform .5s cubic-bezier(.2,.7,.2,1),border-color .5s,box-shadow .5s}
  .plate:hover{transform:translateY(-4px);border-color:var(--line);box-shadow:0 24px 50px -22px rgba(0,0,0,.85),0 0 0 1px rgba(201,162,39,.08)}
  .shot{margin:0 0 0 auto;flex:0 0 clamp(13rem,26vw,19rem);align-self:flex-start;border:1px solid rgba(201,162,39,.35);border-radius:.6rem;overflow:hidden;
    box-shadow:0 18px 38px -18px rgba(0,0,0,.9);transform:rotate(.6deg);transition:transform .6s cubic-bezier(.2,.7,.2,1)}
  .shot img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;object-position:top;filter:saturate(.88) contrast(1.02);transition:transform .8s cubic-bezier(.2,.7,.2,1),filter .6s}
  .plate:hover .shot{transform:rotate(0deg)}
  .plate:hover .shot img{transform:scale(1.045);filter:saturate(1.05)}
  @media (max-width:760px){.shot{flex:none;width:100%;margin:.4rem 0 0}}
  .plate-num{font-size:clamp(2.6rem,6vw,4rem);line-height:1;color:transparent;-webkit-text-stroke:1px rgba(201,162,39,.55);font-style:italic;min-width:2.2ch;transition:color .6s,-webkit-text-stroke-color .6s}
  .plate:hover .plate-num{color:rgba(201,162,39,.9);-webkit-text-stroke-color:rgba(201,162,39,.9)}
  .plate-body h3{margin:.15rem 0 .6rem;font-size:clamp(1.45rem,3vw,1.9rem);font-weight:normal}
  .desc{color:var(--muted);line-height:1.65;margin:0 0 1rem;max-width:46rem}
  .meta{display:flex;flex-wrap:wrap;gap:.4rem 1.2rem;margin:0 0 1.2rem;font-size:.82rem}
  .topics{color:var(--gold-soft)}
  .updated{color:var(--muted);font-variant-numeric:oldstyle-nums}
  .links{margin:0}
  .btn{display:inline-block;color:var(--gold-soft);text-decoration:none;border:1px solid var(--gold);border-radius:999px;position:relative;overflow:hidden;
    padding:.45rem 1.15rem;font-size:.88rem;margin-right:.6rem;transition:background .35s,color .35s,transform .35s,--sheen-x .7s ease;background:rgba(201,162,39,.05)}
  .btn::after{content:"";position:absolute;inset:0;pointer-events:none;
    background:linear-gradient(105deg,transparent var(--sheen-x),rgba(230,198,92,.22) calc(var(--sheen-x) + 18%),transparent calc(var(--sheen-x) + 36%))}
  .btn:hover{--sheen-x:110%}
  .btn:hover{background:var(--gold);color:#0a0906;transform:translateY(-1px)}
  .btn .arr{display:inline-block;margin-left:.45rem;transition:transform .35s}
  .btn:hover .arr{transform:translateX(3px)}
  .to-top{position:fixed;right:1.4rem;bottom:1.4rem;z-index:40;width:3rem;height:3rem;border-radius:50%;border:1px solid var(--gold);
    background:rgba(8,7,6,.7);backdrop-filter:blur(10px);color:var(--gold-soft);font-size:1.05rem;cursor:pointer;opacity:0;pointer-events:none;
    transform:translateY(10px);transition:opacity .4s,transform .4s,background .3s;font-family:inherit}
  .to-top.show{opacity:1;pointer-events:auto;transform:none}
  .to-top:hover{background:var(--gold);color:#0a0906}
  .btn.ghost{border-color:rgba(242,234,216,.35);color:var(--text);background:transparent}
  .btn.ghost:hover{background:var(--text);color:#0a0906}
  .plate .glow{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .5s;
    background:radial-gradient(260px circle at var(--mx,50%) var(--my,50%),rgba(230,198,92,.13),transparent 65%)}
  .plate:hover .glow{opacity:1}
  .helix{max-width:44rem;margin:3.2rem auto 0;opacity:0}
  .helix svg{width:100%;height:3.2rem;display:block;overflow:visible}
  .helix .strand{fill:none;stroke:rgba(201,162,39,.55);stroke-width:1.3;stroke-dasharray:100;stroke-dashoffset:100;transition:stroke-dashoffset 2.4s ease .1s}
  .helix .rungs line{stroke:rgba(201,162,39,.30);stroke-width:1}
  .helix .rungs{opacity:0;transition:opacity 1.2s ease 1.1s}
  .helix.in{opacity:1}
  .helix.in .strand{stroke-dashoffset:0}
  .helix.in .rungs{opacity:1}
  .sheen{position:absolute;inset:0;pointer-events:none;opacity:0;
    background:linear-gradient(105deg,transparent 40%,rgba(230,198,92,.10) 50%,transparent 60%);
    transform:translateX(-60%);transition:transform .9s ease,opacity .4s}
  .plate:hover .sheen{opacity:1;transform:translateX(60%)}
  .reveal{opacity:0;transform:translateY(30px);filter:blur(5px);transition:opacity .8s ease,transform .8s cubic-bezier(.2,.7,.2,1),filter .8s ease}
  .reveal.in{opacity:1;transform:none;filter:none}
  footer{margin-top:5rem;border-top:1px solid var(--line);padding:2.2rem 0 3.5rem;text-align:center;color:var(--muted);font-size:.88rem;line-height:1.7}
  footer a{color:var(--gold-soft);text-decoration:none}
  footer a:hover{text-decoration:underline}
  @media (max-width:640px){.plate{flex-direction:column;gap:.6rem}.plate-num{font-size:2.2rem}}
  #sky{position:fixed;inset:0;z-index:0;pointer-events:none;width:100%;height:100%}
  @supports (animation-timeline: view()){
    .reveal{opacity:1;transform:none;filter:none;transition:none;animation:rise-in linear both;animation-timeline:view();animation-range:entry 0% entry 55%}
    @keyframes rise-in{from{opacity:0;transform:translateY(30px);filter:blur(5px)}to{opacity:1;transform:none;filter:none}}
    .helix .strand{stroke-dashoffset:100;transition:none;animation:draw linear both;animation-timeline:view();animation-range:entry 0% entry 90%}
    @keyframes draw{to{stroke-dashoffset:0}}
    .helix .rungs{transition:none;animation:fadein linear both;animation-timeline:view();animation-range:entry 40% entry 95%}
    @keyframes fadein{from{opacity:0}to{opacity:1}}
  }
  @media (prefers-reduced-motion:reduce){.drift,.cue .stem,.progress{animation:none}.lamp,#sky{display:none}.helix .strand{stroke-dashoffset:0;transition:none}.helix .rungs{opacity:1;transition:none}.helix{opacity:1}.masthead *{animation:none;opacity:1}.reveal{opacity:1;transform:none;filter:none;transition:none}.sheen{display:none}html{scroll-behavior:auto}}
</style>
</head>
<body>
<div class="progress" id="progress" aria-hidden="true"></div>
<div class="lamp" id="lamp" aria-hidden="true"></div>
<canvas id="sky" aria-hidden="true"></canvas>
<div class="drift" aria-hidden="true"></div>
<div class="grain" aria-hidden="true"></div>
<div class="topbar" id="topbar">
  <div class="topbar-in">
    <a class="mark" href="#top">Written In The Genome</a>
    <nav id="chapnav" aria-label="Navigation">
      <a href="#town">Town</a>
      <a href="#directory">Directory</a>
    </nav>
  </div>
</div>
<div id="top">
  <section class="town-section" id="town" aria-label="Projects Town">
    <div class="town-intro">
      <p class="brand">Written In The Genome</p>
      <h1>Projects Town</h1>
      <p class="town-sub">Explore the town to launch tools, talk with neighbors, check the mailbox, or fish by the pond.</p>
    </div>
    <div class="town-cabinet">
      <div class="town-stage">
        <canvas id="town-canvas" width="768" height="576" aria-label="Interactive pixel-art projects town"></canvas>
        <div class="town-hud">
          <div class="hud-left">
            <span class="hud-chip zone" id="zone-chip">Town Square</span>
            <span class="hud-chip catch" id="catch-chip">Catches: 0</span>
          </div>
          <span class="hud-chip hint" id="action-hint"></span>
        </div>
        <div class="zone-toast" id="zone-toast" role="status" aria-live="polite"></div>
        <div class="rpg-dialog" id="rpg-dialog" role="dialog" aria-live="polite" aria-label="Town dialog">
          <div class="rpg-dialog-head">
            <span class="rpg-speaker" id="rpg-speaker"></span>
            <span class="rpg-page" id="rpg-page"></span>
          </div>
          <p class="rpg-text" id="rpg-text"></p>
          <div class="rpg-footer">
            <div class="rpg-links" id="rpg-links"></div>
            <div class="rpg-actions">
              <button type="button" class="rpg-btn" id="rpg-next">Next (A)</button>
              <button type="button" class="rpg-btn" id="rpg-close">Close (B)</button>
            </div>
          </div>
        </div>
        <div class="journal-panel" id="journal-panel" role="dialog" aria-modal="true" aria-label="Fish Journal">
          <div class="journal-head">
            <span class="journal-title">Fish Journal</span>
            <button type="button" class="rpg-btn" id="journal-close">Close (B)</button>
          </div>
          <ul class="journal-list" id="journal-list"></ul>
          <div class="journal-footer">
            <div class="journal-stats" id="journal-stats"></div>
            <div class="journal-reset-wrap">
              <button type="button" class="journal-reset-btn" id="journal-reset">Reset journal</button>
              <span class="journal-confirm" id="journal-confirm" hidden>
                <span>Clear journal?</span>
                <button type="button" class="rpg-btn journal-confirm-yes" id="journal-confirm-yes">Confirm</button>
                <button type="button" class="rpg-btn" id="journal-confirm-no">Cancel</button>
              </span>
            </div>
          </div>
        </div>
      </div>
      <div class="town-pad" id="town-pad" aria-label="Game controls">
        <div class="stick-well" id="town-stick" role="application" aria-label="Directional stick">
          <div class="stick-knob" id="town-knob"></div>
        </div>
        <div class="pad-center">
          <div class="pad-legend">
            <div><strong>Move:</strong> Stick, Tap/Drag, WASD, Arrows</div>
            <div><strong>Interact:</strong> A (Z / Space / Enter) &middot; <strong>Cancel:</strong> B (X / Esc)</div>
          </div>
          <button type="button" class="pad-journal-btn" id="btn-journal" aria-label="Open Fish Journal">Journal</button>
        </div>
        <div class="pad-buttons">
          <button type="button" class="pad-btn pad-btn-b" id="btn-b" aria-label="B button">B</button>
          <button type="button" class="pad-btn pad-btn-a" id="btn-a" aria-label="A button">A</button>
        </div>
      </div>
    </div>
  </section>
  <div class="wrap">
  <header class="directory-head" id="directory">
    <p class="brand">Town Directory</p>
    <div class="rule" aria-hidden="true"></div>
    <h2>Projects Ledger</h2>
    <p class="lede">The standards, systems, and tools behind the blog, kept as a ledger rather than a showcase. Everything here is built and maintained by one person, and every project lives in the open on GitHub.</p>
    <p class="cue">The Directory<span class="stem" aria-hidden="true"></span></p>
  </header>
  <main>
<!--SECTIONS-->
  </main>
  <footer>
    <p>Written In The Genome · <a href="https://writteninthegenome.blog">the blog</a> · <a href="https://github.com/witg-labs">github.com/witg-labs</a></p>
  </footer>
  </div>
</div>
<button class="to-top" id="toTop" aria-label="Back to top">&uarr;</button>
<script>
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e, i) => {
      if (e.isIntersecting) {
        e.target.style.transitionDelay = (i % 3) * 90 + 'ms';
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));

  const nav = document.getElementById('chapnav');
  nav.addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a || !document.startViewTransition) return;
    const target = document.querySelector(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    document.startViewTransition(() => target.scrollIntoView({ behavior: 'instant', block: 'start' }));
    history.replaceState(null, '', a.getAttribute('href'));
  });

  const chapters = [...document.querySelectorAll('.chapter')];
  chapters.forEach(ch => {
    const a = document.createElement('a');
    a.href = '#' + ch.id;
    a.textContent = ch.querySelector('h2').textContent;
    a.dataset.for = ch.id;
    nav.appendChild(a);
  });
  const spy = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        nav.querySelectorAll('a').forEach(a => a.classList.toggle('active', a.dataset.for === e.target.id));
      }
    });
  }, { rootMargin: '-38% 0px -55% 0px' });
  chapters.forEach(ch => spy.observe(ch));

  const fine = matchMedia('(pointer:fine)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (fine && !calm) {
    const lamp = document.getElementById('lamp');
    let lx = innerWidth / 2, ly = innerHeight / 3, tx = lx, ty = ly, lit = false;
    addEventListener('pointermove', e => {
      tx = e.clientX; ty = e.clientY;
      if (!lit) { lamp.classList.add('on'); lit = true; }
    }, { passive: true });
    (function follow() {
      lx += (tx - lx) * 0.07; ly += (ty - ly) * 0.07;
      lamp.style.transform = 'translate(' + lx + 'px,' + ly + 'px)';
      requestAnimationFrame(follow);
    })();
    document.querySelectorAll('.plate').forEach(pl => {
      pl.addEventListener('pointermove', e => {
        const r = pl.getBoundingClientRect();
        const px = e.clientX - r.left, py = e.clientY - r.top;
        pl.style.setProperty('--mx', (px / r.width) * 100 + '%');
        pl.style.setProperty('--my', (py / r.height) * 100 + '%');
        const rx = ((py / r.height) - 0.5) * -4.5;
        const ry = ((px / r.width) - 0.5) * 4.5;
        pl.style.transform = 'perspective(1100px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateY(-4px)';
      });
      pl.addEventListener('pointerleave', () => { pl.style.transform = ''; });
    });
  }


  // The cluster sky: a WebGPU compute field. Particles are drawn to one of
  // four hubs and wander, so the sky gathers into clusters the way a Leeds
  // chart gathers matches. Pure progressive enhancement: no WebGPU, no sky,
  // and the CSS drift underneath is untouched.
  (async () => {
    const canvas = document.getElementById('sky');
    if (!canvas || !navigator.gpu || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) return;
      const device = await adapter.requestDevice();
      const ctx = canvas.getContext('webgpu');
      const format = navigator.gpu.getPreferredCanvasFormat();
      const resize = () => {
        canvas.width = Math.min(innerWidth * devicePixelRatio, 2560);
        canvas.height = Math.min(innerHeight * devicePixelRatio, 1440);
      };
      resize(); addEventListener('resize', resize);
      ctx.configure({ device, format, alphaMode: 'premultiplied' });

      const N = 620;
      const data = new Float32Array(N * 4); // x, y, vx, vy
      const hubs = new Float32Array([0.22, 0.3, 0.55, 0.62, 0.8, 0.28, 0.42, 0.85]);
      for (let i = 0; i < N; i++) {
        const h = hubs[(i % 4) * 2], k = hubs[(i % 4) * 2 + 1];
        data[i * 4] = h + (Math.random() - 0.5) * 0.22;
        data[i * 4 + 1] = k + (Math.random() - 0.5) * 0.22;
      }
      const buf = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX, mappedAtCreation: true });
      new Float32Array(buf.getMappedRange()).set(data); buf.unmap();
      const hubBuf = device.createBuffer({ size: hubs.byteLength, usage: GPUBufferUsage.STORAGE, mappedAtCreation: true });
      new Float32Array(hubBuf.getMappedRange()).set(hubs); hubBuf.unmap();
      const uni = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });

      const compute = device.createShaderModule({ code: `
        struct P { pos: vec2f, vel: vec2f }
        @group(0) @binding(0) var<storage, read_write> ps: array<P>;
        @group(0) @binding(1) var<storage, read> hubs: array<vec2f>;
        @group(0) @binding(2) var<uniform> u: vec4f; // time, dt, count, aspect
        @compute @workgroup_size(64)
        fn main(@builtin(global_invocation_id) id: vec3u) {
          let i = id.x; if (i >= u32(u.z)) { return; }
          var p = ps[i];
          let hub = hubs[i % 4u];
          let t = u.x * 0.13 + f32(i) * 1.71;
          let wander = vec2f(sin(t * 1.3 + p.pos.y * 5.0), cos(t * 1.1 + p.pos.x * 5.0)) * 0.011;
          let spring = (hub - p.pos) * 0.012;
          p.vel = (p.vel + spring + wander) * 0.94;
          p.pos += p.vel * u.y * 60.0;
          ps[i] = p;
        }`});
      const cpipe = device.createComputePipeline({ layout: 'auto', compute: { module: compute, entryPoint: 'main' } });
      const cbind = device.createBindGroup({ layout: cpipe.getBindGroupLayout(0), entries: [
        { binding: 0, resource: { buffer: buf } }, { binding: 1, resource: { buffer: hubBuf } }, { binding: 2, resource: { buffer: uni } }] });

      const render = device.createShaderModule({ code: `
        struct P { pos: vec2f, vel: vec2f }
        @group(0) @binding(0) var<storage, read> ps: array<P>;
        struct Out { @builtin(position) clip: vec4f, @location(0) local: vec2f, @location(1) seed: f32 }
        @vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Out {
          var o: Out;
          let corner = vec2f(f32(v & 1u) * 2.0 - 1.0, f32((v >> 1u) & 1u) * 2.0 - 1.0);
          let size = 0.006 + 0.004 * fract(f32(i) * 0.618);
          o.local = corner;
          o.seed = fract(f32(i) * 0.318);
          o.clip = vec4f(ps[i].pos * 2.0 - 1.0 + corner * size * vec2f(0.75, 1.0), 0.0, 1.0);
          return o;
        }
        @fragment fn fs(o: Out) -> @location(0) vec4f {
          let d = length(o.local);
          let a = smoothstep(1.0, 0.15, d) * (0.16 + 0.30 * o.seed);
          let gold = mix(vec3f(0.79, 0.64, 0.15), vec3f(0.90, 0.78, 0.36), o.seed);
          return vec4f(gold * a, a);
        }`});
      const rpipe = device.createRenderPipeline({ layout: 'auto',
        vertex: { module: render, entryPoint: 'vs', buffers: [] },
        fragment: { module: render, entryPoint: 'fs', targets: [{ format, blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } } }] },
        primitive: { topology: 'triangle-strip' } });
      const rbind = device.createBindGroup({ layout: rpipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: buf } }] });

      let last = performance.now(), start = last, running = true;
      document.addEventListener('visibilitychange', () => { running = !document.hidden; last = performance.now(); });
      (function frame(now) {
        requestAnimationFrame(frame);
        if (!running) return;
        const dt = Math.min((now - last) / 1000, 0.05); last = now;
        device.queue.writeBuffer(uni, 0, new Float32Array([(now - start) / 1000, dt, N, canvas.width / canvas.height]));
        const enc = device.createCommandEncoder();
        const cp = enc.beginComputePass(); cp.setPipeline(cpipe); cp.setBindGroup(0, cbind); cp.dispatchWorkgroups(Math.ceil(N / 64)); cp.end();
        const rp = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), clearValue: { r: 0, g: 0, b: 0, a: 0 }, loadOp: 'clear', storeOp: 'store' }] });
        rp.setPipeline(rpipe); rp.setBindGroup(0, rbind); rp.draw(4, N); rp.end();
        device.queue.submit([enc.finish()]);
      })(last);
    } catch (e) { /* no sky tonight; the page stands as it was */ }
  })();

  const bar = document.getElementById('topbar');
  const prog = document.getElementById('progress');
  const toTop = document.getElementById('toTop');
  addEventListener('scroll', () => {
    const y = scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    prog.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
    bar.classList.toggle('scrolled', y > 24);
    toTop.classList.toggle('show', y > 600);
  }, { passive: true });
  toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
</script>
<script defer src="assets/game/town.js"></script>
</body>
</html>
"""

if __name__ == "__main__":
    main()
