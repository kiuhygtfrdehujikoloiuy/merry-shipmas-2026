#!/usr/bin/env python3
"""Luxor Sandbox client via Connect protocol (tenki.sandbox.v1).

Official SDKs: Python `pip install luxor-ai` (from luxor_ai import Sandbox),
TypeScript `npm install @luxorai/sandbox`, Go `go get go.luxor.ai/sandbox`.
All wrap the same tenki.sandbox.v1 contract and need a raw workspace API key
(lx_...) in LUXOR_API_KEY. Here the key lives in Muse's Secure Vault and is
only available as a surrogate header injection, so this client speaks the
same Connect protocol directly through the connector helper's surrogate.
No raw key is read, printed, or stored.
"""
import base64, json, struct, sys, urllib.request, urllib.error
sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request

BASE = "https://api.luxor.ai"
SVC = "/tenki.sandbox.v1.SandboxService/"

def call(method, payload):
    req = urllib.request.Request(BASE + SVC + method,
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "Connect-Protocol-Version": "1",
                 "User-Agent": "node", "Accept": "*/*"}, method="POST")
    add_surrogate_to_request(req, "custom.luxor", allowed_hosts=["api.luxor.ai"])
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read().decode())

def whoami():
    return call("WhoAmI", {})

def create_session(cpu=2, memory_mb=4096, name=None):
    p = {"ownerType": "SERVICE", "ownerId": "self", "cpuCores": cpu, "memoryMb": memory_mb}
    if name: p["name"] = name
    return call("CreateSession", p)["session"]["id"]

def get_session(sid):
    return call("GetSession", {"sessionId": sid})

def terminate(sid):
    return call("TerminateSession", {"sessionId": sid})

def _credential(sid):
    r = call("CreateSessionCredential", {"sessionId": sid})
    cred = r["credential"]["credential"].strip()
    endpoint = r.get("dataPlaneEndpoint") or r["credential"].get("dataPlaneEndpoint")
    return endpoint, cred

def _frame(obj):
    b = json.dumps(obj).encode()
    return b"\x00" + struct.pack(">I", len(b)) + b

def run(sid, cmd, timeout=600):
    """Exec cmd (list) in sandbox via data plane; returns (stdout, stderr, exit)."""
    endpoint, cred = _credential(sid)
    body = _frame({"frame": {"start": {"sessionId": sid, "cmd": cmd}}}) \
         + _frame({"frame": {"stdinClose": {}}})
    req = urllib.request.Request(
        endpoint.rstrip("/") + "/tenki.sandbox.v1.SandboxSessionDataPlaneService/Run",
        data=body, method="POST",
        headers={"Content-Type": "application/connect+json",
                 "Connect-Protocol-Version": "1", "User-Agent": "node",
                 "x-tenki-session-cert": cred})
    out, err, code = [], [], None
    import http.client
    with urllib.request.urlopen(req, timeout=timeout) as r:
        try:
            data = r.read()
        except http.client.IncompleteRead as e:
            data = e.partial or b""
    i = 0
    while i + 5 <= len(data):
        flags = data[i]; ln = struct.unpack(">I", data[i+1:i+5])[0]
        chunk = data[i+5:i+5+ln]; i += 5 + ln
        if flags & 0x02:  # end stream
            continue
        try: msg = json.loads(chunk)
        except Exception: continue
        f = msg.get("frame", msg)
        for key, acc in (("stdout", out), ("stderr", err)):
            if key in f:
                v = f[key]
                if isinstance(v, dict): v = v.get("data", "")
                try: v = base64.b64decode(v, validate=True).decode(errors="replace")
                except Exception: pass
                acc.append(v)
        if "exit" in f:
            e = f["exit"]; code = e.get("code", e.get("exitCode")) if isinstance(e, dict) else e
    return "".join(out), "".join(err), code

if __name__ == "__main__":
    print(json.dumps(whoami(), ensure_ascii=False))
