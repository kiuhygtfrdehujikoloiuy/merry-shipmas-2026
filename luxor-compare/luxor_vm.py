#!/usr/bin/env python3
"""Luxor Sandbox as a general-purpose VM substitute.

Whatever Muse would normally do in its own VM — run scripts, check a URL,
take browser screenshots, move files — can be done inside a Luxor Sandbox
through this wrapper. One session is kept in `.session.json` and reused
across calls (sessions auto-time-out in 30 min); a fresh one is created
when needed.

Usage:
  python3 luxor_vm.py exec -- uname -a
  python3 luxor_vm.py exec --timeout 300 -- bash -lc 'curl -sI https://example.com'
  python3 luxor_vm.py run-script ./check.py [-- args...]   # upload + run local script
  python3 luxor_vm.py fetch https://example.com/           # status/time/title check
  python3 luxor_vm.py shot https://example.com/ out.png [--width 412 --height 915 --wait 2]
  python3 luxor_vm.py push local.txt /tmp/remote.txt
  python3 luxor_vm.py pull /tmp/remote.txt local.txt
  python3 luxor_vm.py session                              # show/create session
  python3 luxor_vm.py stop                                 # terminate session

Auth: Secure Vault surrogate via luxor_client.py; no raw key handled here.
"""
import argparse, base64, json, os, sys, time
import luxor_client as L

HERE = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HERE, ".session.json")

def _load_state():
    try: return json.load(open(STATE))
    except Exception: return {}

def _save_state(d):
    json.dump(d, open(STATE, "w"))

def session(create=True):
    sid = _load_state().get("session_id")
    if sid:
        try:
            st = L.get_session(sid).get("session", {}).get("state", "")
            if "RUNNING" in st: return sid
        except Exception:
            pass
    if not create: return None
    sid = L.create_session(name="luxor-vm")
    for _ in range(60):
        st = L.get_session(sid).get("session", {}).get("state", "")
        if "RUNNING" in st: break
        time.sleep(2)
    _save_state({"session_id": sid})
    return sid

def sh(sid, cmd, timeout=600):
    out, err, code = L.run(sid, ["bash", "-lc", cmd], timeout=timeout)
    return out, err, code

def ensure_playwright(sid):
    out, _, _ = sh(sid, "python3 -c 'import playwright' 2>/dev/null && ls ~/.cache/ms-playwright >/dev/null 2>&1 && echo READY || echo NEED")
    if "READY" not in out:
        print("installing playwright + chromium in sandbox...", file=sys.stderr)
        out, err, _ = sh(sid,
            "pip install -q playwright && python3 -m playwright install chromium >/dev/null 2>&1 && sudo apt-get update -qq >/dev/null 2>&1 && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2t64 libpango-1.0-0 libcairo2 libnss3 >/dev/null 2>&1; echo INSTALLED")
        assert "INSTALLED" in out, err[:500]

def cmd_exec(args):
    sid = session()
    cmd = args.cmd[1:] if args.cmd[:1] == ["--"] else args.cmd
    out, err, code = L.run(sid, cmd, timeout=args.timeout)
    sys.stdout.write(out); sys.stderr.write(err)
    return code or 0

def cmd_run_script(args):
    sid = session()
    data = open(args.script, "rb").read()
    remote = "/tmp/" + os.path.basename(args.script)
    b64 = base64.b64encode(data).decode()
    interp = "python3" if args.script.endswith(".py") else "bash"
    extra = " ".join(args.rest[1:] if args.rest[:1] == ["--"] else args.rest)
    out, err, code = sh(sid, f"echo {b64} | base64 -d > {remote} && {interp} {remote} {extra}",
                        timeout=args.timeout)
    sys.stdout.write(out); sys.stderr.write(err)
    return code or 0

def cmd_fetch(args):
    sid = session()
    out, err, code = sh(sid,
        f"curl -s -o /tmp/_body -w 'status=%{{http_code}} time=%{{time_total}}s size=%{{size_download}}\\n' "
        f"--max-time 30 '{args.url}'; grep -oi '<title>[^<]*</title>' /tmp/_body | head -1")
    sys.stdout.write(out); sys.stderr.write(err)
    return code or 0

SHOT_PY = r'''
import json, sys
from playwright.sync_api import sync_playwright
cfg = json.loads(sys.argv[1])
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": cfg["w"], "height": cfg["h"]})
    pg.goto(cfg["url"], wait_until="domcontentloaded", timeout=30000)
    pg.wait_for_timeout(int(cfg["wait"] * 1000))
    if cfg["scroll"]:
        pg.evaluate(f"window.scrollTo(0, document.body.scrollHeight*{cfg['scroll']})")
        pg.wait_for_timeout(800)
    pg.screenshot(path="/tmp/_shot.png", full_page=cfg["full"])
    print(json.dumps({"title": pg.title(), "url": pg.url}))
    b.close()
'''

def cmd_shot(args):
    sid = session()
    ensure_playwright(sid)
    cfg = json.dumps({"url": args.url, "w": args.width, "h": args.height,
                      "wait": args.wait, "scroll": args.scroll, "full": args.full})
    b64 = base64.b64encode(SHOT_PY.encode()).decode()
    out, err, code = sh(sid, f"echo {b64} | base64 -d > /tmp/_shot.py && python3 /tmp/_shot.py '{cfg}'",
                        timeout=180)
    if not out.strip():
        sys.stderr.write(err); return 1
    print(out.strip().splitlines()[-1])
    o, _, _ = sh(sid, "base64 -w0 /tmp/_shot.png")
    open(args.out, "wb").write(base64.b64decode(o.strip()))
    print("saved", args.out)
    return 0

def cmd_push(args):
    sid = session()
    b64 = base64.b64encode(open(args.local, "rb").read()).decode()
    out, err, code = sh(sid, f"echo {b64} | base64 -d > '{args.remote}' && wc -c < '{args.remote}'")
    sys.stdout.write(out); sys.stderr.write(err)
    return code or 0

def cmd_pull(args):
    sid = session()
    out, err, code = sh(sid, f"base64 -w0 '{args.remote}'")
    if not out.strip():
        sys.stderr.write(err); return 1
    open(args.local, "wb").write(base64.b64decode(out.strip()))
    print("saved", args.local)
    return 0

def cmd_session(args):
    print(session())
    return 0

def cmd_stop(args):
    sid = _load_state().get("session_id")
    if sid:
        L.terminate(sid); _save_state({})
        print("terminated", sid)
    else:
        print("no session")
    return 0

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="op", required=True)
    p = sub.add_parser("exec"); p.add_argument("--timeout", type=int, default=600)
    p.add_argument("cmd", nargs=argparse.REMAINDER); p.set_defaults(fn=cmd_exec)
    p = sub.add_parser("run-script"); p.add_argument("script")
    p.add_argument("--timeout", type=int, default=600)
    p.add_argument("rest", nargs=argparse.REMAINDER); p.set_defaults(fn=cmd_run_script)
    p = sub.add_parser("fetch"); p.add_argument("url"); p.set_defaults(fn=cmd_fetch)
    p = sub.add_parser("shot"); p.add_argument("url"); p.add_argument("out")
    p.add_argument("--width", type=int, default=412); p.add_argument("--height", type=int, default=915)
    p.add_argument("--wait", type=float, default=2.0); p.add_argument("--scroll", type=float, default=0)
    p.add_argument("--full", action="store_true"); p.set_defaults(fn=cmd_shot)
    p = sub.add_parser("push"); p.add_argument("local"); p.add_argument("remote"); p.set_defaults(fn=cmd_push)
    p = sub.add_parser("pull"); p.add_argument("remote"); p.add_argument("local"); p.set_defaults(fn=cmd_pull)
    p = sub.add_parser("session"); p.set_defaults(fn=cmd_session)
    p = sub.add_parser("stop"); p.set_defaults(fn=cmd_stop)
    args = ap.parse_args()
    sys.exit(args.fn(args))

if __name__ == "__main__":
    main()
