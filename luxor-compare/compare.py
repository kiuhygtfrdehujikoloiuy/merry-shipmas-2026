#!/usr/bin/env python3
"""Compare two UI variants (branches/URLs) with screenshots taken inside a
Luxor Sandbox, and emit a Markdown comparison report.

Usage:
  python3 compare.py --a https://tossbox-merryshipmas2026.c8ev9.workers.dev/ \
                     --b https://<shelled-branch-preview>/ \
                     --label-a current --label-b shelled
  python3 compare.py --a URL --b URL --session <existing-session-id>
  python3 compare.py --a URL --b URL --keep-session   # reuse for next run

Sequence per variant (same for both): load, then screenshots at
0.5s / 2s / 5s after load, then scroll to 50% and 100% with a shot each.
PNGs are pulled back from the sandbox, pixel-diffed locally (Pillow),
and runs/<timestamp>/report.md is written with side-by-side images.
Session is terminated at the end unless --keep-session.
"""
import argparse, base64, datetime, json, os, sys, time
import luxor_client as L

SHOT_PY = r'''
import json, sys, time
from playwright.sync_api import sync_playwright
cfg = json.loads(sys.argv[1])
shots = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": cfg["w"], "height": cfg["h"]})
    t0 = time.time()
    try:
        pg.goto(cfg["url"], wait_until="domcontentloaded", timeout=30000)
    except Exception as e:
        print(json.dumps({"error": str(e)})); sys.exit(0)
    for name, wait in [("t0.5s", 0.5), ("t2s", 1.5), ("t5s", 3.0)]:
        pg.wait_for_timeout(int(wait * 1000))
        path = f"/tmp/{cfg['label']}-{name}.png"
        pg.screenshot(path=path); shots.append((name, path))
    for name, frac in [("scroll50", 0.5), ("scroll100", 1.0)]:
        pg.evaluate(f"window.scrollTo(0, document.body.scrollHeight*{frac})")
        pg.wait_for_timeout(800)
        path = f"/tmp/{cfg['label']}-{name}.png"
        pg.screenshot(path=path); shots.append((name, path))
    title = pg.title()
    b.close()
print(json.dumps({"title": title, "shots": shots, "elapsed": round(time.time()-t0,1)}))
'''

def ensure_playwright(sid):
    out, _, _ = L.run(sid, ["bash", "-lc",
        "python3 -c 'import playwright' 2>/dev/null && ls ~/.cache/ms-playwright >/dev/null 2>&1 && echo READY || echo NEED"])
    if "READY" not in out:
        print("installing playwright + chromium in sandbox...")
        out, err, _ = L.run(sid, ["bash", "-lc",
            "pip install -q playwright && python3 -m playwright install chromium >/dev/null 2>&1 && sudo apt-get update -qq >/dev/null 2>&1 && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2t64 libpango-1.0-0 libcairo2 libnss3 >/dev/null 2>&1; echo INSTALLED"], timeout=600)
        assert "INSTALLED" in out, err[:500]

def shoot(sid, url, label, w, h, outdir):
    cfg = json.dumps({"url": url, "label": label, "w": w, "h": h})
    # write shot script via base64 to avoid quoting issues
    b64 = base64.b64encode(SHOT_PY.encode()).decode()
    out, err, _ = L.run(sid, ["bash", "-lc",
        f"echo {b64} | base64 -d > /tmp/shot.py && python3 /tmp/shot.py '{cfg}'"], timeout=180)
    if not out.strip(): raise RuntimeError(f"{label} shot failed: {err[:800]}")
    meta = json.loads(out.strip().splitlines()[-1])
    if "error" in meta:
        raise RuntimeError(f"{label}: {meta['error']}")
    files = {}
    for name, path in meta["shots"]:
        o, _, _ = L.run(sid, ["bash", "-lc", f"base64 -w0 {path}"])
        local = os.path.join(outdir, f"{label}-{name}.png")
        open(local, "wb").write(base64.b64decode(o.strip()))
        files[name] = local
    return meta, files

def diff_pct(pa, pb):
    from PIL import Image, ImageChops
    a, b = Image.open(pa).convert("RGB"), Image.open(pb).convert("RGB")
    if a.size != b.size:
        b = b.resize(a.size)
    d = ImageChops.difference(a, b).convert("L")
    px = list(d.getdata())
    changed = sum(1 for v in px if v > 16)
    return round(100.0 * changed / len(px), 2), round(sum(px) / len(px), 2)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--a", required=True); ap.add_argument("--b", required=True)
    ap.add_argument("--label-a", default="current"); ap.add_argument("--label-b", default="shelled")
    ap.add_argument("--width", type=int, default=412); ap.add_argument("--height", type=int, default=915)
    ap.add_argument("--session"); ap.add_argument("--keep-session", action="store_true")
    args = ap.parse_args()

    ts = datetime.datetime.now().strftime("%Y-%m-%d-%H%M%S")
    outdir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "runs", ts)
    os.makedirs(outdir, exist_ok=True)

    sid = args.session or L.create_session(name="luxor-compare")
    print("session", sid)
    try:
        for _ in range(60):
            st = L.get_session(sid).get("session", {}).get("state", "")
            if "RUNNING" in st: break
            time.sleep(2)
        ensure_playwright(sid)
        meta_a, files_a = shoot(sid, args.a, args.label_a, args.width, args.height, outdir)
        meta_b, files_b = shoot(sid, args.b, args.label_b, args.width, args.height, outdir)
    finally:
        if not args.keep_session and not args.session:
            try: L.terminate(sid); print("session terminated")
            except Exception as e: print("terminate failed:", e)

    lines = [f"# UI comparison {ts}", "",
             f"- A ({args.label_a}): {args.a} — title: {meta_a['title']}",
             f"- B ({args.label_b}): {args.b} — title: {meta_b['title']}",
             f"- viewport: {args.width}x{args.height}, screenshots taken inside Luxor Sandbox (Playwright Chromium)",
             "", "| step | changed pixels % | mean abs diff | A | B |", "|---|---|---|---|---|"]
    for name in files_a:
        pct, mean = diff_pct(files_a[name], files_b[name])
        lines.append(f"| {name} | {pct} | {mean} | ![A]({os.path.basename(files_a[name])}) | ![B]({os.path.basename(files_b[name])}) |")
    report = os.path.join(outdir, "report.md")
    open(report, "w").write("\n".join(lines) + "\n")
    print("report:", report)

if __name__ == "__main__":
    main()
