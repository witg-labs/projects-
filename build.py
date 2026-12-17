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
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

OWNER = "witg-labs"
OUT = Path(__file__).parent / "index.html"

ROMAN = ["I", "II", "III", "IV", "V", "VI"]

GROUPS = [
    ("Flagships", [
        ("Genotype-Scout", "https://scout.writteninthegenome.blog/"),
        ("Tidewater-Creole-Family-Archive", None),
    ]),
    ("Standards", [
        ("Verified-Lineage-Genealogy-Standard", None),
    ]),
    ("Systems and Templates", [
        ("little-brother", None),
        ("hard-memory-template", None),
    ]),
    ("Free Tools", [
        ("Haplotype-Scout", None),
        ("DNA-SuperKit-Builder", None),
        ("Chromosome-Phaser-Studio", None),
    ]),
]

DISPLAY_NAMES = {
    "Genotype-Scout": "Genotype Scout",
    "Tidewater-Creole-Family-Archive": "Tidewater Creole Family Archive",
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


def plate(repo, live_url, number):
    name = html.escape(DISPLAY_NAMES.get(repo["name"], repo["name"]))
    desc = html.escape(repo.get("description") or "")
    updated = repo["updated_at"][:10]
    topics = " · ".join(html.escape(t) for t in repo.get("topics", []))
    topics_html = f'<span class="topics">{topics}</span>' if topics else ""
    live = f'<a class="btn ghost" href="{html.escape(live_url)}">Open the app</a>' if live_url else ""
    return f"""      <article class="plate reveal">
        <div class="plate-num" aria-hidden="true">{number:02d}</div>
        <div class="plate-body">
          <h3>{name}</h3>
          <p class="desc">{desc}</p>
          <p class="meta">{topics_html}<span class="updated">Updated {updated}</span></p>
          <p class="links"><a class="btn" href="{html.escape(repo['html_url'])}">Repository</a>{live}</p>
        </div>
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
        if plates:
            sections.append(
                f'    <section class="chapter">\n'
                f'      <header class="chapter-head reveal"><span class="roman">Chapter {ROMAN[idx]}</span>'
                f'<h2>{html.escape(group_name)}</h2></header>\n'
                + "\n".join(plates)
                + "\n    </section>"
            )
    if missing:
        raise SystemExit(f"repos not found on GitHub: {missing}")
    built = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    page = TEMPLATE.replace("<!--SECTIONS-->", "\n".join(sections)).replace("<!--BUILT-->", built)
    OUT.write_text(page, encoding="utf-8")
    print(f"built {OUT} with {number} repos, {built}")


TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Projects · Written In The Genome</title>
<meta name="description" content="The standards, systems, and tools built by Written In The Genome: Genotype Scout, the Tidewater Creole Family Archive, the VLGS evidence standard, Little Brother, and free DNA tools.">
<style>
  :root{
    --bg:#080706; --gold:#c9a227; --gold-soft:#e6c65c; --amber:#8a6d1f;
    --text:#f2ead8; --muted:#a79c86; --glass:rgba(24,21,16,.55); --line:rgba(201,162,39,.28);
  }
  *{box-sizing:border-box}
  html{scroll-behavior:smooth}
  body{margin:0;background:var(--bg);color:var(--text);font-family:Georgia,'Times New Roman',serif;overflow-x:hidden}
  ::selection{background:var(--gold);color:#0a0906}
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
  header.masthead{padding:5.5rem 0 2.5rem;text-align:center}
  .brand{color:var(--gold);letter-spacing:.35em;text-transform:uppercase;font-size:.78rem;margin:0}
  .rule{width:9rem;height:1px;background:linear-gradient(90deg,transparent,var(--gold),transparent);margin:1.4rem auto}
  h1{font-size:clamp(2.6rem,6vw,4.2rem);font-weight:normal;margin:0;letter-spacing:.01em}
  .lede{color:var(--muted);max-width:44rem;margin:1.2rem auto 0;line-height:1.65;font-size:1.06rem}
  .lede::first-letter{color:var(--gold-soft);font-size:1.6em;line-height:1}
  .chapter{margin-top:4rem}
  .chapter-head{display:flex;align-items:baseline;gap:1.1rem;border-bottom:1px solid var(--line);padding-bottom:.7rem}
  .roman{color:var(--gold);letter-spacing:.25em;text-transform:uppercase;font-size:.75rem;white-space:nowrap}
  .chapter-head h2{font-size:clamp(1.5rem,3.4vw,2.1rem);font-weight:normal;margin:0}
  .plate{position:relative;display:flex;gap:clamp(1.2rem,4vw,2.6rem);padding:2.2rem clamp(1rem,3vw,2rem);
    margin-top:1.4rem;background:var(--glass);border:1px solid rgba(242,234,216,.09);border-radius:1.1rem;
    backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);overflow:hidden;
    transition:transform .5s cubic-bezier(.2,.7,.2,1),border-color .5s,box-shadow .5s}
  .plate:hover{transform:translateY(-4px);border-color:var(--line);box-shadow:0 24px 50px -22px rgba(0,0,0,.85),0 0 0 1px rgba(201,162,39,.08)}
  .plate-num{font-size:clamp(2.6rem,6vw,4rem);line-height:1;color:transparent;-webkit-text-stroke:1px rgba(201,162,39,.55);font-style:italic;min-width:2.2ch}
  .plate-body h3{margin:.15rem 0 .6rem;font-size:clamp(1.45rem,3vw,1.9rem);font-weight:normal}
  .desc{color:var(--muted);line-height:1.65;margin:0 0 1rem;max-width:46rem}
  .meta{display:flex;flex-wrap:wrap;gap:.4rem 1.2rem;margin:0 0 1.2rem;font-size:.82rem}
  .topics{color:var(--gold-soft)}
  .updated{color:var(--muted);font-variant-numeric:oldstyle-nums}
  .links{margin:0}
  .btn{display:inline-block;color:var(--gold-soft);text-decoration:none;border:1px solid var(--gold);border-radius:999px;
    padding:.45rem 1.15rem;font-size:.88rem;margin-right:.6rem;transition:background .35s,color .35s,transform .35s;background:rgba(201,162,39,.05)}
  .btn:hover{background:var(--gold);color:#0a0906;transform:translateY(-1px)}
  .btn.ghost{border-color:rgba(242,234,216,.35);color:var(--text);background:transparent}
  .btn.ghost:hover{background:var(--text);color:#0a0906}
  .sheen{position:absolute;inset:0;pointer-events:none;opacity:0;
    background:linear-gradient(105deg,transparent 40%,rgba(230,198,92,.10) 50%,transparent 60%);
    transform:translateX(-60%);transition:transform .9s ease,opacity .4s}
  .plate:hover .sheen{opacity:1;transform:translateX(60%)}
  .reveal{opacity:0;transform:translateY(26px);transition:opacity .9s ease,transform .9s cubic-bezier(.2,.7,.2,1)}
  .reveal.in{opacity:1;transform:none}
  footer{margin-top:5rem;border-top:1px solid var(--line);padding:2.2rem 0 3.5rem;text-align:center;color:var(--muted);font-size:.88rem;line-height:1.7}
  footer a{color:var(--gold-soft);text-decoration:none}
  footer a:hover{text-decoration:underline}
  @media (max-width:640px){.plate{flex-direction:column;gap:.6rem}.plate-num{font-size:2.2rem}}
  @media (prefers-reduced-motion:reduce){.drift{animation:none}.reveal{opacity:1;transform:none;transition:none}.sheen{display:none}html{scroll-behavior:auto}}
</style>
</head>
<body>
<div class="drift" aria-hidden="true"></div>
<div class="grain" aria-hidden="true"></div>
<div class="wrap">
  <header class="masthead">
    <p class="brand">Written In The Genome</p>
    <div class="rule" aria-hidden="true"></div>
    <h1>Projects</h1>
    <p class="lede">The standards, systems, and tools behind the blog, kept as a ledger rather than a showcase. Everything here is built and maintained by one person, and every project lives in the open on GitHub.</p>
  </header>
  <main>
<!--SECTIONS-->
  </main>
  <footer>
    <p>Written In The Genome · <a href="https://writteninthegenome.blog">the blog</a> · <a href="https://github.com/witg-labs">github.com/witg-labs</a></p>
    <p>This page is generated from GitHub, last built <!--BUILT-->. It is never edited by hand, so it cannot drift from the record.</p>
  </footer>
</div>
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
</script>
</body>
</html>
"""

if __name__ == "__main__":
    main()
