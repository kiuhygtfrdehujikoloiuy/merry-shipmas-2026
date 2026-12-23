# Luxor UI comparison (current branch vs Shelled branch)

Screenshots both UI variants inside a Luxor Sandbox (Playwright Chromium),
pulls PNGs back, pixel-diffs them, writes `runs/<timestamp>/report.md`.

## SDK note

Official SDKs exist and wrap the same `tenki.sandbox.v1` contract
(https://luxor.ai/docs/sandbox/sdk):

- Python: `pip install luxor-ai` → `from luxor_ai import Sandbox`
- TypeScript: `npm install @luxorai/sandbox` → `new LuxorSandbox()`
- Go: `go get go.luxor.ai/sandbox`

They authenticate with a raw workspace API key (`lx_...`) via
`LUXOR_API_KEY`. Here the key is in Muse's Secure Vault and only available
as surrogate header injection, so `luxor_client.py` speaks the same Connect
protocol directly (control plane `api.luxor.ai`, data-plane exec with the
session cert). No raw key is read or stored. If a raw key is ever provided
via environment, swapping to the Python SDK is a drop-in.

Workspace: `meryshipmass2026` (verified via WhoAmI 2026-12-21).
No card added. Sessions auto-time-out in 30 min and are terminated after
each run unless `--keep-session`.

## Run

```bash
cd ~/workspace/shipmas/luxor-compare
# A = current branch, B = Shelled branch preview URL (swap freely)
python3 compare.py \
  --a https://tossbox-merryshipmas2026.c8ev9.workers.dev/ \
  --b https://<shelled-branch-preview>/ \
  --label-a current --label-b shelled
```

Options: `--width/--height` (default 412x915), `--session <id>` reuse,
`--keep-session` don't terminate.

Sequence per variant: load → shots at 0.5s/2s/5s → scroll 50%/100% shots.
First run in a fresh sandbox installs Playwright + Chromium + system libs
(~30s); subsequent runs in the same session skip it.

## Verified 2026-12-21

Real Luxor session (2 CPU / 4 GB, SESSION_NETWORK_MODE_FULL), Tossbox `/`
vs `/judge` as stand-in pair: 5 steps each, report generated with
changed-pixel % (35–39% for that pair), session terminated after.
Sample output: `runs/2026-12-21-070910/report.md`.

## Luxor as a general VM substitute (`luxor_vm.py`)

Direction (user, 2026-12-21): whatever Muse normally does in its own VM
should be doable in Luxor; detail decisions are Muse's. `luxor_vm.py`
wraps that: one session is kept in `.session.json` and reused across
calls (auto-time-out 30 min), recreated when gone.

```bash
cd ~/workspace/shipmas/luxor-compare
python3 luxor_vm.py exec -- bash -lc 'uname -a'      # arbitrary command
python3 luxor_vm.py run-script ./check.py            # upload + run local script
python3 luxor_vm.py fetch https://example.com/       # status/time/title
python3 luxor_vm.py shot https://example.com/ out.png [--width --height --wait --scroll --full]
python3 luxor_vm.py push local.txt /tmp/remote.txt
python3 luxor_vm.py pull /tmp/remote.txt local.txt
python3 luxor_vm.py session   # show/create
python3 luxor_vm.py stop      # terminate
```

### Capability check (measured in a real session, 2026-12-21)

| VM-like task | Result |
|---|---|
| Shell exec, stdout/stderr/exit code | ○ |
| Python 3.12 / Node 24 / git / gcc / make / jq / curl / wget preinstalled | ○ |
| pip install (cowsay) / npm available | ○ |
| sudo (no password), apt-get install (after `apt-get update`) | ○ |
| Outbound HTTPS + DNS (example.com 200, public egress IP present) | ○ |
| git clone from GitHub | ○ |
| Files persist across exec calls within the session | ○ |
| Background process survives across exec calls (nohup + sleep 20) | ○ |
| Playwright Chromium screenshot (install ~30s first time per session) | ○ (102 KB PNG pulled back) |
| File push/pull round-trip (base64) | ○ |
| Bind/listen on a port inside the sandbox | ○ inside only |
| Public inbound endpoint for a listening server | ✕ none exposed (private IP only) |
| Persistence across sessions | ✕ session is ephemeral (30 min auto-time-out); pull results back |
| Resources | 2 CPU / ~3.9 GB RAM / disk 4.9 GB total, ~2.1 GB free |

So: script execution, browser checks/screenshots, installs, builds and
outbound fetches all work like the VM. What it is not: a long-lived host
or a publicly reachable server. Keep state/results on the VM side and
treat the sandbox as disposable compute.
