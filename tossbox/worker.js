import { classify, keywords, rankCandidates, parseExtraction, maskMechanical, confirmationReply, askReply, whatNowReply } from "./core.mjs";
import { identityFromSeed, buildChatEnvelope, verifyEnvelope, decodePayload, signData, signDigestHex, sha256Bytes, ACK_SCHEMA_DIGEST, CHAT_SCHEMA_DIGEST, CHAT_PROTOCOL_DIGEST } from "./acp.mjs";

const LINQ_NUMBER = "+14152945550";
const SUBMIT_URL = "https://agentverse.ai/v1/hosting/submit";
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Tossbox</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:2rem auto;padding:0 1rem;line-height:1.6}
a.start{display:inline-block;background:#111;color:#fff;padding:.8rem 1.4rem;border-radius:999px;text-decoration:none}
textarea{width:100%;min-height:4rem}pre{white-space:pre-wrap;background:#f7f7f5;padding:1rem;border-radius:12px}</style>
</head><body>
<h1>Tossbox</h1>
<p>Toss anything into the thread — text, photos, URLs, documents. Get light.
Ask later in plain words, or ask "what should I do now?" and Tossbox answers
from what you tossed, with the source shown.</p>
<p><a class="start" href="sms:${LINQ_NUMBER}?&body=START">Text START to Tossbox</a></p>
<h2>Try the brain (no phone needed)</h2>
<textarea id="q" placeholder="Toss a note, or ask: what should I do now?"></textarea>
<p><button id="go">Send</button></p><pre id="out"></pre>
<h2>Recent turns (redacted)</h2>
<pre id="turns">loading...</pre>
<script>
function loadTurns(){
  fetch('/api/turns').then(r=>r.json()).then(d=>{
    document.getElementById('turns').textContent=
      (d.turns||[]).map(t=>t.kind+': '+t.public_text).join('\\n')||'(none yet)';
  }).catch(()=>{document.getElementById('turns').textContent='(unavailable)';});
}
loadTurns(); setInterval(loadTurns,15000);
document.getElementById('go').onclick=async()=>{
  const r=await fetch('/api/brain',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({text:document.getElementById('q').value,demo_id:(localStorage.tossboxDemoId||(localStorage.tossboxDemoId=crypto.randomUUID()))})});
  const d=await r.json();
  document.getElementById('out').textContent=d.reply||d.error||'';
};
</script></body></html>`;

async function schema(env) {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS items(
      id INTEGER PRIMARY KEY AUTOINCREMENT, person TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'text', title TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '', keywords TEXT NOT NULL DEFAULT '[]',
      when_text TEXT NOT NULL DEFAULT '', where_text TEXT NOT NULL DEFAULT '',
      deadline TEXT NOT NULL DEFAULT '', effort_minutes INTEGER NOT NULL DEFAULT 0,
      public_text TEXT NOT NULL DEFAULT '', research_memo TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '', kv_key TEXT,
      bytes INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS acp_jobs(
      session TEXT PRIMARY KEY, person TEXT NOT NULL, chat_id TEXT NOT NULL,
      job_kind TEXT NOT NULL, item_id INTEGER, query TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'sent', reply TEXT,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS turns(
      id INTEGER PRIMARY KEY AUTOINCREMENT, person TEXT NOT NULL,
      kind TEXT NOT NULL, public_text TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL)`),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS processed_events(event_key TEXT PRIMARY KEY, at TEXT NOT NULL)"),
  ]);
  try { await env.DB.prepare("ALTER TABLE turns ADD COLUMN item_id INTEGER").run(); } catch {}
  // One-time cleanup (2026-12-17): turns written before this fix could carry
  // raw text in the public mirror. Replace every pre-fix public_text with a
  // placeholder; from now on only brain-emoji public_text is ever stored.
  const claim = await env.DB.prepare(
    "INSERT OR IGNORE INTO meta(key,value) VALUES('public_mirror_v2','1')").run();
  if (claim?.meta?.changes) {
    await env.DB.batch([
      env.DB.prepare("UPDATE turns SET public_text=CASE kind WHEN 'ask' THEN '❓' ELSE '📥' END"),
      env.DB.prepare("UPDATE items SET public_text='📥'"),
    ]);
  }
  // One-time cleanup (2026-12-17): last_send held the raw Linq send
  // response and was exposed via /api/health. Drop the stored row.
  const claim2 = await env.DB.prepare(
    "INSERT OR IGNORE INTO meta(key,value) VALUES('health_v2','1')").run();
  if (claim2?.meta?.changes) {
    await env.DB.prepare("DELETE FROM meta WHERE key='last_send'").run();
  }
}

async function hashPerson(env, handle) {
  const key = await crypto.subtle.importKey("raw",
    new TextEncoder().encode(env.LINQ_WEBHOOK_SECRET || "tossbox"),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(handle));
  return "u_" + [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 24);
}

async function sendLinq(env, chatId, text) {
  if (!env.LINQ_API_KEY) return;
  const res = await fetch(`https://api.linqapp.com/api/partner/v3/chats/${chatId}/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${env.LINQ_API_KEY}` },
    body: JSON.stringify({ message: { parts: [{ type: "text", value: text }] } }),
  });
  await res.text(); // drain; never store the Linq response body (chat/message IDs)
  await schema(env);
  await env.DB.prepare("INSERT INTO meta(key,value) VALUES('last_send_status',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
    .bind(String(res.status)).run();
}

async function acpSend(env, text, session = crypto.randomUUID()) {
  const identity = await identityFromSeed(env.ACP_CLIENT_SEED);
  const envelope = await buildChatEnvelope({ identity, target: env.BRAIN_ADDRESS, session, text });
  const res = await fetch(SUBMIT_URL, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(envelope),
  });
  if (!res.ok) throw new Error(`submit HTTP ${res.status}`);
  return session;
}

async function handleText(env, ctx, person, chatId, rawText) {
  const { kind, text } = classify(rawText);
  const japanese = /[぀-ヿ㐀-鿿]/.test(text);
  await schema(env);
  if (kind === "empty") return japanese ? "何か投げてみて。" : "Toss something in.";
  if (kind === "dump") {
    const now = Date.now();
    const ins = await env.DB.prepare(
      "INSERT INTO items(person,kind,title,body,keywords,public_text,created_at) VALUES(?,?,?,?,?,?,?)"
    ).bind(person, "text", text.slice(0, 40), text, JSON.stringify(keywords(text)),
      "📥", now).run();
    const itemId = ins.meta.last_row_id;
    await env.DB.prepare("INSERT INTO turns(person,kind,public_text,created_at,item_id) VALUES(?,?,?,?,?)")
      .bind(person, "dump", "📥", now, itemId).run();
    if (env.BRAIN_ADDRESS && env.ACP_CLIENT_SEED) {
      ctx.waitUntil((async () => {
        try {
          const session = crypto.randomUUID();
          await env.DB.prepare(
            "INSERT INTO acp_jobs(session,person,chat_id,job_kind,item_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
          ).bind(session, person, chatId || "", "extract", itemId, now, now).run();
          await acpSend(env, `EXTRACT\n${text}`, session);
        } catch {}
      })());
    }
    return confirmationReply(parseExtraction("", text), japanese);
  }
  // ask
  const rows = (await env.DB.prepare(
    "SELECT * FROM items WHERE person=? ORDER BY created_at DESC LIMIT 200"
  ).bind(person).all()).results || [];
  const items = rows.map((r) => ({ ...r, keywords: JSON.parse(r.keywords || "[]"), createdAt: r.created_at }));
  if (/何をしたら|何すれば|what should i do/i.test(text)) {
    await env.DB.prepare("INSERT INTO turns(person,kind,public_text,created_at) VALUES(?,?,?,?)")
      .bind(person, "ask", "❓", Date.now()).run();
    return whatNowReply(items, Date.now(), japanese);
  }
  const ranked = rankCandidates(text, items);
  await env.DB.prepare("INSERT INTO turns(person,kind,public_text,created_at) VALUES(?,?,?,?)")
    .bind(person, "ask", "❓", Date.now()).run();
  let reply = askReply(text, ranked, japanese);
  const top = ranked[0]?.item;
  if (top?.research_memo) {
    reply += `\n\n${japanese ? "調べたメモ" : "Research note"}: ${top.research_memo}`;
    if (top.source_url) reply += `\n${top.source_url}`;
  }
  return reply;
}

async function selfRegister(env, inboxUrl) {
  const identity = await identityFromSeed(env.ACP_CLIENT_SEED);
  const headers = { "content-type": "application/json", authorization: `Bearer ${env.AGENTVERSE_API_KEY}` };
  const agentsApi = "https://agentverse.ai/v2/agents";
  const existing = await fetch(`${agentsApi}/${identity.address}`, { headers });
  if (existing.status === 404) {
    const chalRes = await fetch(`https://agentverse.ai/v2/identity/${identity.address}/challenge`, { headers });
    if (!chalRes.ok) throw new Error(`challenge HTTP ${chalRes.status}`);
    const { challenge } = await chalRes.json();
    const proof = { address: identity.address, challenge,
      challenge_response: await signData(identity, new TextEncoder().encode(challenge)) };
    const proofRes = await fetch("https://agentverse.ai/v2/identity",
      { method: "POST", headers, body: JSON.stringify(proof) });
    if (!proofRes.ok) throw new Error(`identity proof HTTP ${proofRes.status}`);
  }
  const reg = {
    address: identity.address, name: "Tossbox Web Client", handle: null,
    url: inboxUrl, agent_type: "uagent",
    profile: { description: "Linq client agent for the Tossbox brain.",
      readme: "# Tossbox Web Client", avatar_url: "", banner_url: "", starter_prompts: [] },
    endpoints: [{ url: "https://agentverse.ai/v2/agents/proxy/submit", weight: 1 }],
    protocols: [CHAT_PROTOCOL_DIGEST], metadata: { is_public: "False" },
  };
  const regRes = await fetch(agentsApi, { method: "POST", headers, body: JSON.stringify(reg) });
  if (!regRes.ok) throw new Error(`register HTTP ${regRes.status}: ${await regRes.text()}`);
  const ts = Math.floor(Date.now() / 1000);
  const digest = await sha256Bytes(new TextEncoder().encode(
    `{"agent_identifier":"${identity.address}","is_active":true,"timestamp":${ts}}`));
  const statusBody = { agent_identifier: identity.address, is_active: true, timestamp: ts,
    signature: await signDigestHex(identity, digest) };
  await fetch(`https://agentverse.ai/v1/almanac/agents/${identity.address}/status`,
    { method: "POST", headers, body: JSON.stringify(statusBody) });
  return identity.address;
}

// Standard Webhooks verification (guide requirement): whsec_ secret,
// HMAC-SHA256 of `${id}.${timestamp}.${body}`, 300s replay guard.
// Fails closed: without LINQ_WEBHOOK_SECRET no webhook is accepted, so a
// forged POST cannot inject turns or trigger Linq replies.
async function verifyWebhook(env, request, rawBody) {
  const secret = env.LINQ_WEBHOOK_SECRET;
  if (!secret) return false;
  const id = request.headers.get("webhook-id");
  const ts = request.headers.get("webhook-timestamp");
  const sigHeader = request.headers.get("webhook-signature");
  if (!id || !ts || !sigHeader) return false;
  const age = Math.abs(Date.now() / 1000 - Number(ts));
  if (!Number.isFinite(age) || age > 300) return false;
  let keyBytes;
  try { keyBytes = Uint8Array.from(atob(secret.replace(/^whsec_/, "")), (c) => c.charCodeAt(0)); }
  catch { return false; }
  const key = await crypto.subtle.importKey(
    "raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign(
    "HMAC", key, new TextEncoder().encode(`${id}.${ts}.${rawBody}`));
  const expected = btoa(String.fromCharCode(...new Uint8Array(mac)));
  return sigHeader.split(" ").some((part) => part.replace(/^v1,/, "") === expected);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/" && request.method === "GET")
      return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8" } });
    if (url.pathname === "/api/health") {
      // Public endpoint: status only. Send diagnostics (Linq chat/message
      // IDs, handles) must never be returned here.
      return json({ ok: true, service: "tossbox", brain_configured: !!env.BRAIN_ADDRESS });
    }
    if (url.pathname === "/api/turns") {
      await schema(env);
      const rows = (await env.DB.prepare(
        "SELECT person,kind,public_text,created_at FROM turns ORDER BY id DESC LIMIT 5"
      ).all()).results || [];
      return json({ turns: rows.reverse() });
    }
    if (url.pathname === "/api/brain" && request.method === "POST") {
      const body = await request.json().catch(() => ({})); const { text } = body;
      if (!text) return json({ error: "text required" }, 400);
      const demoId = /^[a-zA-Z0-9-]{8,64}$/.test(body.demo_id || "") ? body.demo_id : "demo";
      const reply = await handleText(env, ctx, "demo_" + demoId, "", String(text).slice(0, 2000));
      return json({ reply });
    }
    if (url.pathname === "/admin/register" && request.method === "POST") {
      if (!env.ACP_CLIENT_SEED || !env.AGENTVERSE_API_KEY)
        return json({ error: "setup_pending: secrets not set" }, 503);
      try {
        return json({ ok: true, client_address: await selfRegister(env, `${url.origin}/acp/inbox`) });
      } catch (e) { return json({ error: String(e.message || e) }, 502); }
    }
    if (url.pathname === "/acp/inbox" && request.method === "POST") {
      const envelope = await request.json().catch(() => null);
      if (!envelope || envelope.sender !== env.BRAIN_ADDRESS) return json({ error: "unknown sender" }, 403);
      if (!(await verifyEnvelope(envelope))) return json({ error: "bad signature" }, 403);
      await schema(env);
      if (envelope.schema_digest === CHAT_SCHEMA_DIGEST) {
        const payload = decodePayload(envelope);
        const text = (payload?.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
        const job = await env.DB.prepare("SELECT * FROM acp_jobs WHERE session=?")
          .bind(envelope.session).first();
        if (job?.job_kind === "extract" && job.item_id) {
          const item = await env.DB.prepare("SELECT body FROM items WHERE id=?").bind(job.item_id).first();
          const ex = parseExtraction(text, item?.body || "");
          await env.DB.prepare(
            `UPDATE items SET title=?,keywords=?,when_text=?,where_text=?,deadline=?,
             effort_minutes=?,public_text=?,research_memo=?,source_url=? WHERE id=?`
          ).bind(ex.title, JSON.stringify(ex.keywords), ex.when, ex.where, ex.deadline,
            ex.effortMinutes, ex.publicText, ex.researchMemo, ex.sourceUrl, job.item_id).run();
          await env.DB.prepare("UPDATE turns SET public_text=? WHERE item_id=?")
            .bind(ex.publicText, job.item_id).run();
        }
        await env.DB.prepare("UPDATE acp_jobs SET status='done',reply=?,updated_at=? WHERE session=?")
          .bind(text, Date.now(), envelope.session).run();
      }
      return json({ ok: true });
    }
    if (url.pathname === "/webhook/linq" && request.method === "POST") {
      const rawBody = await request.text();
      if (!(await verifyWebhook(env, request, rawBody)))
        return json({ error: "unverified" }, 401);
      let event = null;
      try { event = JSON.parse(rawBody); } catch {}
      if (!event || event.event_type !== "message.received") return json({ ok: true });
      await schema(env);
      const eventKey = request.headers.get("webhook-id");
      if (eventKey) {
        const marked = await env.DB.prepare(
          "INSERT OR IGNORE INTO processed_events(event_key,at) VALUES(?,?)")
          .bind(eventKey, new Date().toISOString()).run();
        if (marked?.meta?.changes === 0) return json({ ok: true, duplicate: true });
      }
      const data = event.data || {};
      const text = (data.parts || []).filter((p) => p.type === "text").map((p) => p.value).join("\n");
      const chatId = data.chat?.id;
      const handle = data.sender_handle?.handle || "unknown";
      if (text && chatId) {
        const person = await hashPerson(env, handle);
        const reply = await handleText(env, ctx, person, chatId, text);
        ctx.waitUntil(sendLinq(env, chatId, reply));
      }
      return json({ ok: true });
    }
    return json({ error: "not found" }, 404);
  },
};
