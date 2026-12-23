import { classify, keywords, rankCandidates, parseExtraction, maskMechanical, confirmationReply, askReply, whatNowReply, matchPage, memoryReply, memoryFullReply, verifiedSourceLine, isUntimed, boldBestSpan, parseDeadline } from "./core.mjs";
import { identityFromSeed, buildChatEnvelope, verifyEnvelope, decodePayload, signData, signDigestHex, sha256Bytes, ACK_SCHEMA_DIGEST, CHAT_SCHEMA_DIGEST, CHAT_PROTOCOL_DIGEST } from "./acp.mjs";

const LINQ_NUMBER = "+14152945550";
const SUBMIT_URL = "https://agentverse.ai/v1/hosting/submit";
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Tossbox</title>
<style>
body{font-family:-apple-system,system-ui,sans-serif;max-width:560px;margin:0 auto;padding:1rem;line-height:1.5;background:#fff;color:#111}
h1{font-size:1.6rem;margin:.5rem 0}
a.start{display:inline-block;background:#34c759;color:#fff;padding:.8rem 1.4rem;border-radius:999px;text-decoration:none;font-weight:600}
.thread{display:flex;flex-direction:column;gap:.45rem;margin:1rem 0;height:340px;overflow-y:auto;padding:.6rem;border:1px solid #e5e5ea;border-radius:16px;box-sizing:border-box}
#pane-demo{display:flex;flex-direction:column}
.scen-row{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:.4rem;margin:.6rem 0}
.typing{opacity:.6;letter-spacing:.2em}
button:disabled{opacity:.45}
.bubble{max-width:78%;padding:.55rem .85rem;border-radius:20px;white-space:pre-wrap;word-break:break-word}
.me{align-self:flex-end;background:#0b84ff;color:#fff;border-bottom-right-radius:6px;position:relative;margin-bottom:.6rem}
.react{position:absolute;bottom:-.8em;right:-.2em;background:#fff;border:1px solid #ddd;border-radius:999px;padding:0 .3em;font-size:.85em;line-height:1.4}
.them{align-self:flex-start;background:#e9e9eb;color:#111;border-bottom-left-radius:6px}
.composer{display:flex;gap:.5rem;align-items:flex-end;position:sticky;bottom:0;background:#fff;padding:.5rem 0;z-index:2}
textarea{flex:1;border:1px solid #d1d1d6;border-radius:20px;padding:.6rem .9rem;font:inherit;resize:none;min-height:2.6rem}
button{background:#0b84ff;color:#fff;border:0;border-radius:999px;padding:.65rem 1.1rem;font:inherit;font-weight:600}
.turn{margin:.3rem 0}
</style></head><body>
<h1>Tossbox</h1>
<p><b>Don't think, Toss. Don't think, Ask.</b></p>
<p>Toss text into the thread — notes, tasks, deadlines. Get light.
Ask later in plain words, or ask "what should I do now?" and Tossbox answers
from what you tossed, with the source shown.</p>
<ol style="font-size:.9rem;color:#333;margin:.4rem 0">
<li>Toss anything: a task, a note, an idea. You get an immediate "Recorded:" reply.</li>
<li>Ask in plain words, or "what should I do now?" Timed tasks rank first; untimed info sits in its own frame.</li>
<li>Every answer shows its source from your own toss. Reactions: 👀 seen, 🤔 thinking, ✅ recorded.</li>
</ol>
<p style="font-size:.85rem;color:#555">Posts are deleted after 30 days. This page is a public demo: the "Everyone's conversation" mirror below is visible to anyone with this link, with proper nouns masked. A masked version of tossed text can appear there, so do not toss secrets.</p>
<p><a class="start" id="start-btn" href="sms:${LINQ_NUMBER}?&body=START">START</a></p>
<p style="font-size:.9rem"><a href="/api/health">/api/health</a> · <a href="/api/turns">/api/turns</a> · <a href="#" id="link-turns">Everyone's conversation</a> · <a href="/changelog">Version history v1.x</a></p>
<div style="display:flex;gap:.5rem;margin:.8rem 0">
<button id="tab-demo" type="button">Demo</button>
<button id="tab-turns" type="button" style="background:#e9e9eb;color:#111">Everyone's conversation</button>
</div>
<div id="pane-demo">
<div class="thread" id="thread"><div class="bubble them">Toss me a note, or ask: what should I do now?</div></div>
<div class="scen-row">
<button type="button" class="scen" data-text="Email the report to Alex by tomorrow 10:00 AM. Also book the dentist by Friday 3:00 PM. Buy milk and eggs on the way home.">1. Email the report to Alex by tomorrow 10:00 AM. Also book the dentist by Friday 3:00 PM. Buy milk and eggs on the way home.</button>
<button type="button" class="scen" data-text="Alex report: add the appendix, and the deadline moved to tomorrow noon">2. Alex report: add the appendix, and the deadline moved to tomorrow noon</button>
<button type="button" class="scen" data-text="ship v1 today, it takes about 2 hours">3. ship v1 today, it takes about 2 hours</button>
<button type="button" class="scen" data-text="I already booked the dentist">4. I already booked the dentist</button>
<button type="button" class="scen" data-text="get rid of the milk and eggs note">5. get rid of the milk and eggs note</button>
<button type="button" class="scen" data-text="what should I do now?">6. what should I do now?</button>
</div>
<div class="composer"><textarea id="q" placeholder="iMessage"></textarea><button id="go">Send</button></div>
<div style="font-size:.85rem;color:#555;display:flex;gap:.5rem;align-items:center;flex-wrap:wrap">
<label>Send key:
<select id="sendkey">
<option value="enter">Enter</option>
<option value="ctrl">Ctrl+Enter</option>
</select></label>
<span id="sendkey-hint"></span>
</div>
</div>
<div id="pane-turns" style="display:none">
<p style="font-size:.85rem;color:#555">Public mirror: anyone with this link can read these turns. Proper nouns are masked with emoji, and a masked version of tossed text can appear here.</p>
<div class="thread" id="turns">loading...</div>
</div>
<script>
function bubble(text,cls){var d=document.createElement('div');d.className='bubble '+cls;d.textContent=text;var th=document.getElementById('thread');th.appendChild(d);th.scrollTop=th.scrollHeight;return d;}
function loadTurns(){
  fetch('/api/turns').then(r=>r.json()).then(d=>{
    var el=document.getElementById('turns');el.innerHTML='';
    (d.turns||[]).slice().reverse().forEach(function(t){var d2=document.createElement('div');d2.className='bubble '+(t.kind==='ask'?'me':'them');d2.textContent=t.public_text;el.appendChild(d2);});
    if(!el.children.length)el.textContent='(none yet)';
  }).catch(()=>{document.getElementById('turns').textContent='(unavailable)';});
}
loadTurns(); setInterval(loadTurns,15000);
function showTab(which){
  document.getElementById('pane-demo').style.display=which==='demo'?'':'none';
  document.getElementById('pane-turns').style.display=which==='turns'?'':'none';
  document.getElementById('tab-demo').style.background=which==='demo'?'#0b84ff':'#e9e9eb';
  document.getElementById('tab-demo').style.color=which==='demo'?'#fff':'#111';
  document.getElementById('tab-turns').style.background=which==='turns'?'#0b84ff':'#e9e9eb';
  document.getElementById('tab-turns').style.color=which==='turns'?'#fff':'#111';
}
document.getElementById('tab-demo').onclick=()=>showTab('demo');
document.getElementById('tab-turns').onclick=()=>{showTab('turns');loadTurns();};
document.getElementById('link-turns').onclick=(e)=>{e.preventDefault();showTab('turns');loadTurns();};
var scenBtns=[].slice.call(document.querySelectorAll('.scen'));var scenIdx=0;
function showScen(){scenBtns.forEach(function(b,i){b.style.display=i===scenIdx?'':'none';});}
showScen();
scenBtns.forEach(function(b){b.onclick=function(){document.getElementById('q').value=b.dataset.text;scenIdx=Math.min(scenIdx+1,scenBtns.length);showScen();document.getElementById('go').click();};});
var sendChain=Promise.resolve();
// Send key: user-selectable. Default by client locale: IME locales
// (ja/zh/ko) default to Ctrl+Enter so Enter can confirm conversion;
// other locales default to Enter. Choice persists in localStorage.
var sendKeySel=document.getElementById('sendkey');
function sendKeyHint(){document.getElementById('sendkey-hint').textContent=sendKeySel.value==='ctrl'?'(Enter = new line)':'(Shift+Enter = new line)';}
try{
  var savedKey=localStorage.getItem('tossbox-sendkey');
  if(savedKey==='enter'||savedKey==='ctrl')sendKeySel.value=savedKey;
  else sendKeySel.value=/^(ja|zh|ko)/i.test(navigator.language||'')?'ctrl':'enter';
}catch(e){sendKeySel.value=/^(ja|zh|ko)/i.test(navigator.language||'')?'ctrl':'enter';}
sendKeyHint();
sendKeySel.onchange=function(){try{localStorage.setItem('tossbox-sendkey',sendKeySel.value);}catch(e){}sendKeyHint();};
document.getElementById('q').addEventListener('keydown',function(e){
  if(e.key!=='Enter'||e.isComposing)return;
  var send=sendKeySel.value==='ctrl'?(e.ctrlKey||e.metaKey):!e.shiftKey;
  if(send){e.preventDefault();document.getElementById('go').click();}
});
document.getElementById('go').onclick=function(){var q=document.getElementById('q');var text=q.value.trim();if(!text)return;q.value='';var mine=bubble(text,'me');var react=document.createElement('span');react.className='react';react.textContent='';mine.appendChild(react);sendChain=sendChain.then(function(){return doSend(text,mine,react);});};
async function doSend(text,mine,react){
  var go=document.getElementById('go');
  
  
  setTimeout(function(){if(!react.textContent)react.textContent='👀';},700);var askLike=/[?？]\s*$|\b(what|when|where|who|which|find|search|memory|done)\b|何をしたら|何すれば|教えて|探して|完了|未完了一覧/i.test(text);
  if(askLike)react.textContent='🤔';
  var typing=bubble('…','them typing');
  // No response for a while: show the full MEMORY instead of silence.
  var memTimer=setTimeout(function(){
    fetch('/api/memory',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({demo_id:(window.tossboxDemoId||(window.tossboxDemoId=crypto.randomUUID()))})})
      .then(r=>r.json()).then(m=>{if(m.reply)bubble(m.reply,'them');}).catch(()=>{});
  },12000);
  try{
  var d=null;
  for(var attempt=0;attempt<2&&!d;attempt++){
    try{
      const r=await fetch('/api/brain',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({text:text,sent_at:Date.now(),demo_id:(window.tossboxDemoId||(window.tossboxDemoId=crypto.randomUUID()))})});
      d=await r.json();
    }catch(e){ if(attempt===1) throw e; await new Promise(function(res){setTimeout(res,1000);}); }
  }
  clearTimeout(memTimer);
  typing.remove();
  react.textContent=d.kind==='dump'?'✅':'👀';
  // Dump confirmation is shown too: what was recorded, right away.
  if(d.reply)bubble(d.reply,'them');loadTurns();
  }catch(e){clearTimeout(memTimer);typing.remove();react.textContent='👀';bubble('Something went wrong. Try again.','them');}
  
  
};
</script></body></html>`;

let schemaPromise = null;
async function schema(env) {
  if (!schemaPromise)
    schemaPromise = schemaOnce(env).catch((e) => { schemaPromise = null; throw e; });
  return schemaPromise;
}
async function schemaOnce(env) {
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
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS posts(
      id INTEGER PRIMARY KEY AUTOINCREMENT, person TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '', public_text TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS pages(
      id INTEGER PRIMARY KEY AUTOINCREMENT, person TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'open',
      deadline TEXT NOT NULL DEFAULT '', effort_minutes INTEGER NOT NULL DEFAULT 0,
      cycle TEXT NOT NULL DEFAULT '', keywords TEXT NOT NULL DEFAULT '[]',
      proper_nouns TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS page_posts(
      page_id INTEGER NOT NULL, post_id INTEGER NOT NULL, span TEXT NOT NULL DEFAULT '',
      PRIMARY KEY(page_id, post_id))`),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS processed_events(event_key TEXT PRIMARY KEY, at TEXT NOT NULL)"),
  ]);
  try { await env.DB.prepare("ALTER TABLE turns ADD COLUMN item_id INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE turns ADD COLUMN post_id INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE items ADD COLUMN post_id INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE posts ADD COLUMN sent_at INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE posts ADD COLUMN aggregated_at INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE posts ADD COLUMN deleted_at INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE items ADD COLUMN deleted_at INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE turns ADD COLUMN deleted_at INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE pages ADD COLUMN remind_at INTEGER").run(); } catch {}
  try { await env.DB.prepare("ALTER TABLE pages ADD COLUMN prev_status TEXT").run(); } catch {}
  // Backfill (2026-12-18): posts written before aggregated_at existed (or
  // already linked into items/pages) stayed NULL forever and inflated the
  // "still being aggregated" count. They are long since aggregated.
  try {
    await env.DB.prepare(
      `UPDATE posts SET aggregated_at=created_at WHERE aggregated_at IS NULL AND (
         created_at < ?
         OR EXISTS (SELECT 1 FROM items WHERE items.post_id=posts.id)
         OR EXISTS (SELECT 1 FROM page_posts WHERE page_posts.post_id=posts.id))`
    ).bind(Date.now() - 3600e3).run();
  } catch {}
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

const RETENTION_MS = 30 * 86400e3;
// 30-day retention: opportunistic, batch-limited purge on each request.
let lastPurgeAt = 0;
async function purgeOld(env, now = Date.now()) {
  if (now - lastPurgeAt < 10 * 60e3) return;
  lastPurgeAt = now;
  const cutoff = now - RETENTION_MS;
  try {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM page_posts WHERE post_id IN (SELECT id FROM posts WHERE created_at<? LIMIT 100)").bind(cutoff),
      env.DB.prepare("DELETE FROM page_posts WHERE page_id IN (SELECT id FROM pages WHERE updated_at<? LIMIT 100)").bind(cutoff),
      env.DB.prepare("DELETE FROM turns WHERE id IN (SELECT id FROM turns WHERE created_at<? LIMIT 100)").bind(cutoff),
      env.DB.prepare("DELETE FROM items WHERE id IN (SELECT id FROM items WHERE created_at<? LIMIT 100)").bind(cutoff),
      env.DB.prepare("DELETE FROM posts WHERE id IN (SELECT id FROM posts WHERE created_at<? LIMIT 100)").bind(cutoff),
      env.DB.prepare("DELETE FROM pages WHERE id IN (SELECT id FROM pages WHERE updated_at<? LIMIT 100)").bind(cutoff),
    ]);
  } catch {}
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


async function reactLinq(env, messageId, emoji, operation = "add") {
  if (!env.LINQ_API_KEY || !messageId) return false;
  try {
    const res = await fetch(`https://api.linqapp.com/api/partner/v3/messages/${messageId}/reactions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.LINQ_API_KEY}` },
      body: JSON.stringify({ operation, type: "custom", custom_emoji: emoji }),
    });
    await res.text();
    return res.ok;
  } catch { return false; }
}

async function acpSend(env, text, session = crypto.randomUUID()) {
  const identity = await identityFromSeed(env.ACP_CLIENT_SEED);
  const envelope = await buildChatEnvelope({ identity, target: env.BRAIN_ADDRESS, session, text });
  const res = await fetch(SUBMIT_URL, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(envelope), signal: AbortSignal.timeout(5000),
  });
  await res.text().catch(() => "");
  if (!res.ok) throw new Error(`submit HTTP ${res.status}`);
  return session;
}


const CLEAR_COMMAND = /^(memory|メモリ|未完了一覧|undo|restore|元に戻して|取り消して|復元して)$|show (me )?(everything|all|my list)|list (everything|all)|全部(見せて|教えて)|一覧|何が残って|何をしたら|何すれば|what should i do|^(?:done|delete|remove|archive|merge|split|remind|edit|correct|change|完了|終わった)[:：\s]/i;
async function recordAsk(env, ctx, person, text) {
  const clear = CLEAR_COMMAND.test(String(text || "").trim());
  const ins = await env.DB.prepare("INSERT INTO turns(person,kind,public_text,created_at) VALUES(?,?,?,?)")
    .bind(person, "ask", clear ? maskMechanical(text).slice(0, 280) : "❓", Date.now()).run();
  if (clear) return;
  const turnId = ins.meta.last_row_id;
  if (env.BRAIN_ADDRESS && env.ACP_CLIENT_SEED) {
    ctx.waitUntil((async () => {
      for (let attempt = 0; attempt < 1; attempt++) {
        try {
          const session = crypto.randomUUID();
          await env.DB.prepare(
            "INSERT INTO acp_jobs(session,person,chat_id,job_kind,item_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
          ).bind(session, person, "", "mask", turnId, Date.now(), Date.now()).run();
          await acpSend(env, `EXTRACT\n${text}`, session);
          for (let i = 0; i < 8; i++) {
            await new Promise((r) => setTimeout(r, 500));
            const job = await env.DB.prepare("SELECT status,reply FROM acp_jobs WHERE session=?").bind(session).first();
            if (job?.status === "done" && job.reply) {
              const ex = parseExtraction(job.reply, text);
              if (ex.publicText && ex.publicText !== "📥")
                await env.DB.prepare("UPDATE turns SET public_text=? WHERE id=?").bind(ex.publicText.replace(/^❓\s*/,""), turnId).run();
              return;
            }
          }
        } catch {}
      }
    })());
  }
}


async function openPages(env, person) {
  const rows = (await env.DB.prepare(
    "SELECT * FROM pages WHERE person=? AND status='open' ORDER BY updated_at DESC LIMIT 200"
  ).bind(person).all()).results || [];
  return rows.map(r => ({ ...r, keywords: JSON.parse(r.keywords || "[]"), proper_nouns: JSON.parse(r.proper_nouns || "[]") }));
}

// Source stage 1+2: attach each page's latest linked original; the
// exact span is located and verified in core (verifiedSourceLine).
async function attachSources(env, pages) {
  for (const pg of pages) {
    const src = await env.DB.prepare(
      "SELECT posts.body AS body FROM page_posts JOIN posts ON posts.id=page_posts.post_id WHERE page_posts.page_id=? AND posts.deleted_at IS NULL ORDER BY posts.id DESC LIMIT 1"
    ).bind(pg.id).first();
    if (src?.body) pg.sourceBody = src.body;
  }
  return pages;
}
async function memoryFullFor(env, person, japanese) {
  const pages = await attachSources(env, await openPages(env, person));
  return memoryFullReply(pages, japanese);
}
// Source stage for free-form CHAT replies: the brain no longer quotes;
// code selects the relevant pages and appends verified source lines.
async function appendVerifiedSources(env, person, message, reply, japanese) {
  try {
    const pages = await openPages(env, person);
    const ranked = rankCandidates(message, pages.map(pg => ({ ...pg, body: pg.title, createdAt: pg.updated_at }))).slice(0, 2);
    if (!ranked.length) return reply;
    const chosen = await attachSources(env, ranked.map(r => r.item));
    const lines = [];
    for (const pg of chosen) {
      if (!pg.sourceBody) continue;
      const line = verifiedSourceLine(message, pg.sourceBody, japanese);
      const span = line.replace(/^(出典|Source): \*\*|\*\*$/g, "");
      if (line && span && !reply.includes(span)) lines.push(line);
    }
    return lines.length ? reply + "\n" + lines.join("\n") : reply;
  } catch { return reply; }
}

async function upsertPages(env, person, postId, extraction, now) {
  const pages = await openPages(env, person);
  const touched = [];
  for (const it of extraction.items) {
    it.deadline = it.deadline || it.when || "";
    const match = matchPage(it, pages);
    if (match) {
      const kw = [...new Set([...match.keywords, ...it.keywords])].slice(0, 32);
      const pn = [...match.proper_nouns];
      for (const x of extraction.properNouns || []) if (!pn.some(y => y.text === x.text)) pn.push(x);
      await env.DB.prepare(
        "UPDATE pages SET deadline=CASE WHEN ?<>'' THEN ? ELSE deadline END, effort_minutes=CASE WHEN ?>0 THEN ? ELSE effort_minutes END, cycle=CASE WHEN ?<>'' THEN ? ELSE cycle END, keywords=?, proper_nouns=?, updated_at=? WHERE id=?"
      ).bind(it.deadline || "", it.deadline || "", it.effortMinutes || 0, it.effortMinutes || 0,
        it.cycle || "", it.cycle || "", JSON.stringify(kw), JSON.stringify(pn), now, match.id).run();
      Object.assign(match, { keywords: kw, deadline: it.deadline || match.deadline });
      // Related info links into the existing task page, even when the
      // new info itself has no time set.
      touched.push({ ...match, linked: true, untimed: isUntimed(match) && isUntimed(it) });
    } else {
      const ins = await env.DB.prepare(
        "INSERT INTO pages(person,title,status,deadline,effort_minutes,cycle,keywords,proper_nouns,created_at,updated_at) VALUES(?,?,'open',?,?,?,?,?,?,?)"
      ).bind(person, it.title, it.deadline || "", it.effortMinutes || 0, it.cycle || "",
        JSON.stringify(it.keywords), JSON.stringify(extraction.properNouns || []), now, now).run();
      const pg = { id: ins.meta.last_row_id, title: it.title, keywords: it.keywords, deadline: it.deadline || "", effort_minutes: it.effortMinutes || 0, cycle: it.cycle || "", proper_nouns: extraction.properNouns || [] };
      pages.unshift(pg);
      // No time and no related existing task: separate untimed frame.
      touched.push({ ...pg, linked: false, untimed: isUntimed(pg) });
    }
    await env.DB.prepare("INSERT OR IGNORE INTO page_posts(page_id,post_id,span) VALUES(?,?,?)")
      .bind(touched[touched.length - 1].id, postId, it.body || "").run();
  }
  return touched;
}

async function waitPending(env, person, sentAt) {
  const deadline = Date.now() + 12000;
  while (true) {
    const row = await env.DB.prepare(
      // Only recent posts can still be aggregating; anything older is a
      // leftover NULL (pre-column or failed job), not live work.
      "SELECT COUNT(*) AS c FROM posts WHERE person=? AND aggregated_at IS NULL AND deleted_at IS NULL AND COALESCE(sent_at,created_at)<=? AND COALESCE(sent_at,created_at)>=?"
    ).bind(person, sentAt, Date.now() - 10 * 60e3).first();
    const c = row?.c || 0;
    if (!c || Date.now() >= deadline) return c;
    await new Promise((r) => setTimeout(r, 500));
  }
}


// Free-form intent via Brain INTENT job. Returns {intent,target} or
// null (old brain without INTENT, timeout, bad JSON) -> caller falls
// back to regex classify. Long notes skip this (clearly dump).
async function brainIntent(env, person, text) {
  if (!env.BRAIN_ADDRESS || !env.ACP_CLIENT_SEED) return null;
  try {
    const session = crypto.randomUUID();
    const now = Date.now();
    await env.DB.prepare(
      "INSERT INTO acp_jobs(session,person,chat_id,job_kind,item_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
    ).bind(session, person, "", "intent", null, now, now).run();
    await acpSend(env, `INTENT\n${text}`, session);
    for (let i = 0; i < 8; i++) {
      await new Promise((r) => setTimeout(r, 500));
      const job = await env.DB.prepare("SELECT status,reply FROM acp_jobs WHERE session=?").bind(session).first();
      if (job?.status === "done" && job.reply) {
        const parsed = JSON.parse(String(job.reply).replace(/^```(?:json)?\s*|\s*```$/g, ""));
        if (["dump","ask","what_now","memory","done","delete","edit","merge","split","archive","undo","remind"].includes(parsed.intent))
          return { intent: parsed.intent, target: String(parsed.target || "").slice(0, 120),
                   target2: String(parsed.target2 || "").slice(0, 120),
                   value: String(parsed.value || "").slice(0, 500) };
        return null;
      }
    }
  } catch {}
  return null;
}

async function findPost(env, person, targetText, includeDeleted = false) {
  const posts = (await env.DB.prepare(
    `SELECT * FROM posts WHERE person=? AND deleted_at IS ${includeDeleted ? "NOT NULL" : "NULL"} ORDER BY id DESC LIMIT 200`
  ).bind(person).all()).results || [];
  if (!targetText) return posts[0] || null;
  const ranked = rankCandidates(targetText,
    posts.map(po => ({ ...po, title: po.body, keywords: keywords(po.body), createdAt: po.created_at })));
  return ranked[0]?.item || posts.find(po => po.body.toLowerCase().includes(targetText.toLowerCase())) || null;
}
async function findPage(env, person, targetText) {
  const pages = await openPages(env, person);
  return matchPage({ title: targetText, keywords: keywords(targetText) }, pages)
    || pages.find(pg => pg.title.toLowerCase().includes(String(targetText).toLowerCase()))
    || pages.find(pg => keywords(targetText).some(k => k.length >= 3 && pg.title.toLowerCase().includes(k)))
    || null;
}
async function fetchUrlNote(text) {
  const m = String(text).match(/https:\/\/[^\s)]+/);
  if (!m) return "";
  try {
    const res = await fetch(m[0], { headers: { "user-agent": "Tossbox/0.1" },
      signal: AbortSignal.timeout(5000) });
    if (!res.ok) return "";
    const html = (await res.text()).slice(0, 200000);
    const title = (html.match(/<title[^>]*>([^<]+)<\/title>/i) || [])[1] || "";
    const excerpt = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 500);
    return `\n[URL] ${title.trim()}${excerpt ? " — " + excerpt : ""}`;
  } catch { return ""; }
}


// Hybrid CHAT: DB stays truth. Worker selects relevant context (open
// pages + recent originals, capped), Brain converses and proposes ops;
// Worker validates and applies ops mechanically. Returns null on any
// failure (old brain without CHAT, timeout, bad JSON) -> caller falls
// back to INTENT/regex routing. Masking/retention/order unchanged.
const CHAT_OPS = ["done","delete","archive","undo","edit","merge","split","remind"];
async function brainChat(env, person, text) {
  if (!env.BRAIN_ADDRESS || !env.ACP_CLIENT_SEED) return null;
  try {
    const m = await env.DB.prepare("SELECT value FROM meta WHERE key='old_brain_until'").first();
    if (m && Number(m.value) > Date.now()) return { oldBrain: true };
  } catch {}
  try {
    // Demo decision: pass ALL open pages + recent posts, no relevance
    // filtering. Only a transport-size guard trims oldest post bodies
    // (keeping valid JSON) if the payload would exceed Brain limits.
    const pages = (await openPages(env, person)).map(pg => ({
      title: pg.title, deadline: pg.deadline, effort_minutes: pg.effort_minutes,
      cycle: pg.cycle, frame: isUntimed(pg) ? "untimed" : "timed",
      keywords: pg.keywords.slice(0, 8) }));
    let posts = ((await env.DB.prepare(
      "SELECT body,created_at FROM posts WHERE person=? AND deleted_at IS NULL ORDER BY id DESC LIMIT 50"
    ).bind(person).all()).results || []).reverse()
      .map(po => ({ body: po.body.slice(0, 300), at: new Date(po.created_at).toISOString() }));
    const build = () => JSON.stringify({
      message: text, now: new Date(Date.now() + 9 * 3600e3).toISOString().replace("Z", "+09:00"),
      pages, posts });
    let payload = build();
    while (payload.length > 8500 && posts.length > 1) { posts.shift(); payload = build(); }
    if (payload.length > 8500) { posts = posts.map(po => ({ ...po, body: po.body.slice(0, 80) })); payload = build(); }
    const session = crypto.randomUUID();
    const now = Date.now();
    await env.DB.prepare(
      "INSERT INTO acp_jobs(session,person,chat_id,job_kind,item_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
    ).bind(session, person, "", "chat", null, now, now).run();
    await acpSend(env, `CHAT\n${payload}`, session);
    for (let i = 0; i < 18; i++) {
      await new Promise((r) => setTimeout(r, 500));
      const job = await env.DB.prepare("SELECT status,reply FROM acp_jobs WHERE session=?").bind(session).first();
      if (job?.status === "done" && job.reply) {
        const parsed = JSON.parse(String(job.reply).replace(/^```(?:json)?\s*|\s*```$/g, ""));
        if (!parsed || typeof parsed.reply !== "string") {
          if (/unknown job/.test(String(parsed?.error||""))) {
            try { await env.DB.prepare("INSERT INTO meta(key,value) VALUES('old_brain_until',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(String(Date.now()+120000)).run(); } catch {}
            return { oldBrain: true };
          }
          return null;
        }
        const ops = (Array.isArray(parsed.ops) ? parsed.ops : []).slice(0, 5)
          .filter(o => o && CHAT_OPS.includes(o.op))
          .map(o => ({ op: o.op, target: String(o.target || "").slice(0, 120),
                       value: String(o.value || "").slice(0, 500) }));
        return { reply: parsed.reply.slice(0, 1500), ops, store: !!parsed.store };
      }
    }
  } catch {}
  return null;
}

// Mechanically validate + apply Brain-proposed ops. Returns
// {applied:[confirmations], failed:[notes]}; never trusts Brain text.
async function applyOps(env, person, ops, japanese) {
  const applied = [], failed = [];
  const now = Date.now();
  for (const o of ops) {
    try {
      if (o.op === "undo") {
        const post = await findPost(env, person, o.target, true);
        if (!post) { failed.push(japanese ? "復元対象なし" : "nothing to restore"); continue; }
        await env.DB.batch([
          env.DB.prepare("UPDATE posts SET deleted_at=NULL WHERE id=?").bind(post.id),
          env.DB.prepare("UPDATE items SET deleted_at=NULL WHERE post_id=?").bind(post.id),
          env.DB.prepare("UPDATE turns SET deleted_at=NULL WHERE post_id=?").bind(post.id),
          env.DB.prepare("UPDATE pages SET status=COALESCE(prev_status,'open'),prev_status=NULL,updated_at=? WHERE status='deleted' AND id IN (SELECT page_id FROM page_posts WHERE post_id=?)").bind(now, post.id),
        ]);
        applied.push(japanese ? `復元した: ${post.body.slice(0, 80)}` : `Restored: ${post.body.slice(0, 80)}`);
      } else if (o.op === "delete") {
        const post = await findPost(env, person, o.target);
        if (!post) { failed.push(japanese ? `削除対象なし: ${o.target}` : `no post matching: ${o.target}`); continue; }
        await env.DB.batch([
          env.DB.prepare("UPDATE posts SET deleted_at=? WHERE id=? AND person=?").bind(now, post.id, person),
          env.DB.prepare("UPDATE items SET deleted_at=? WHERE post_id=?").bind(now, post.id),
          env.DB.prepare("UPDATE turns SET deleted_at=? WHERE post_id=?").bind(now, post.id),
        ]);
        const linked = (await env.DB.prepare("SELECT page_id FROM page_posts WHERE post_id=?").bind(post.id).all()).results || [];
        for (const { page_id } of linked) {
          const left = await env.DB.prepare(
            "SELECT COUNT(*) AS c FROM page_posts JOIN posts ON posts.id=page_posts.post_id WHERE page_posts.page_id=? AND posts.deleted_at IS NULL"
          ).bind(page_id).first();
          if (!left?.c)
            await env.DB.prepare("UPDATE pages SET prev_status=status,status='deleted',updated_at=? WHERE id=? AND status<>'deleted'").bind(now, page_id).run();
        }
        applied.push(japanese ? `削除した: ${post.body.slice(0, 80)}` : `Deleted: ${post.body.slice(0, 80)}`);
      } else if (o.op === "edit") {
        const post = await findPost(env, person, o.target);
        if (!post || !o.value) { failed.push(japanese ? `訂正対象なし: ${o.target}` : `no post matching: ${o.target}`); continue; }
        const newBody = o.target && post.body.includes(o.target)
          ? post.body.replace(o.target, o.value) : o.value;
        const pub = maskMechanical(newBody).slice(0, 280);
        await env.DB.batch([
          env.DB.prepare("UPDATE posts SET body=?,public_text=?,aggregated_at=? WHERE id=?").bind(newBody, pub, now, post.id),
          env.DB.prepare("UPDATE items SET body=?,keywords=? WHERE post_id=? AND deleted_at IS NULL").bind(newBody, JSON.stringify(keywords(newBody)), post.id),
          env.DB.prepare("UPDATE turns SET public_text=? WHERE post_id=?").bind(pub, post.id),
        ]);
        applied.push(japanese ? `訂正した: ${newBody.slice(0, 120)}` : `Edited: ${newBody.slice(0, 120)}`);
      } else if (o.op === "merge") {
        const a = await findPage(env, person, o.target);
        const b = await findPage(env, person, o.value);
        if (!a || !b || a.id === b.id) { failed.push(japanese ? "統合できる2ページなし" : "could not find two pages to merge"); continue; }
        const kw = [...new Set([...a.keywords, ...b.keywords])].slice(0, 32);
        await env.DB.batch([
          env.DB.prepare("INSERT OR IGNORE INTO page_posts(page_id,post_id,span) SELECT ?,post_id,span FROM page_posts WHERE page_id=?").bind(a.id, b.id),
          env.DB.prepare("DELETE FROM page_posts WHERE page_id=?").bind(b.id),
          env.DB.prepare("UPDATE pages SET keywords=?,deadline=CASE WHEN deadline='' THEN ? ELSE deadline END,updated_at=? WHERE id=?").bind(JSON.stringify(kw), b.deadline || "", now, a.id),
          env.DB.prepare("DELETE FROM pages WHERE id=?").bind(b.id),
        ]);
        applied.push(japanese ? `統合した: ${b.title} → ${a.title}` : `Merged: ${b.title} into ${a.title}`);
      } else if (o.op === "split") {
        const pg = await findPage(env, person, o.target);
        const links = pg ? ((await env.DB.prepare(
          "SELECT posts.* FROM page_posts JOIN posts ON posts.id=page_posts.post_id WHERE page_posts.page_id=? AND posts.deleted_at IS NULL ORDER BY posts.id DESC"
        ).bind(pg.id).all()).results || []) : [];
        if (!pg || links.length < 2) { failed.push(japanese ? `分割できない: ${o.target}` : `cannot split: ${o.target}`); continue; }
        const post = links[0];
        const ins = await env.DB.prepare(
          "INSERT INTO pages(person,title,status,deadline,effort_minutes,cycle,keywords,proper_nouns,created_at,updated_at) VALUES(?,?,'open','',0,'',?,'[]',?,?)"
        ).bind(person, post.body.slice(0, 80), JSON.stringify(keywords(post.body)), now, now).run();
        await env.DB.batch([
          env.DB.prepare("DELETE FROM page_posts WHERE page_id=? AND post_id=?").bind(pg.id, post.id),
          env.DB.prepare("INSERT OR IGNORE INTO page_posts(page_id,post_id,span) VALUES(?,?,?)").bind(ins.meta.last_row_id, post.id, ""),
        ]);
        applied.push(japanese ? `分割した: ${pg.title}` : `Split: ${pg.title}`);
      } else { // done | archive | remind: page ops
        const pg = await findPage(env, person, o.target);
        if (!pg) { failed.push(japanese ? `該当ページなし: ${o.target}` : `no open page matching: ${o.target}`); continue; }
        if (o.op === "remind") {
          const at = parseDeadline(o.value || "", now) || parseDeadline(pg.deadline || "", now) || now + 86400e3;
          await env.DB.prepare("UPDATE pages SET remind_at=?,updated_at=? WHERE id=?").bind(at, now, pg.id).run();
          applied.push(japanese ? `リマインダーを保存した: ${pg.title}（能動送信は未実装）`
                                 : `Reminder saved: ${pg.title} (proactive sending not implemented yet)`);
        } else {
          await env.DB.prepare("UPDATE pages SET status=?,updated_at=? WHERE id=?")
            .bind(o.op === "done" ? "done" : "archived", now, pg.id).run();
          applied.push(o.op === "done"
            ? (japanese ? `完了にした: ${pg.title}` : `Marked done: ${pg.title}`)
            : (japanese ? `アーカイブした: ${pg.title}` : `Archived: ${pg.title}`));
        }
      }
    } catch { failed.push(`${o.op}: ${o.target}`); }
  }
  return { applied, failed };
}

async function handleText(env, ctx, person, chatId, rawText, sentAt = Date.now(), out = {}) {
  const pendingNote = async () => {
    const c = await waitPending(env, person, sentAt);
    return c ? `\n(${c} earlier post(s) still being aggregated)` : "";
  };
  let { kind, text } = classify(rawText);
  const japanese = /[぀-ヿ㐀-鿿]/.test(text);
  await schema(env);
  // Free-form intent: short or question-like texts go to the Brain;
  // long notes are clearly dump and keep the fast path. Explicit
  // save/find prefixes and empty text skip intent too.
  let intent = null;
  const trimmed = String(rawText || "").trim();
  let chatReplyOverride = null;
  const opsLike = /\b(sorted|done|finished|complete[d]?|delete|remove|forget|archive|undo|restore|get rid|no longer|already)\b|完了|終わっ|消し|削除|アーカイブ|元に戻|取り消/i.test(trimmed);
  if (kind !== "empty" && !CLEAR_COMMAND.test(trimmed)
      && (kind === "ask" || (trimmed.length <= 80 && opsLike))
      && !/^(save|memo|note|保存|メモ|find|search|探す|検索)[:：]/i.test(trimmed)) {
    await pendingNote(); // context must include earlier aggregated posts
    const chat = await brainChat(env, person, trimmed);
    if (chat?.oldBrain) {
      // Hosted brain predates CHAT/INTENT: skip INTENT round-trip too
      // (it would only return the same unknown-job error and add ~6s,
      // which stacked with EXTRACT caused client timeouts/500s).
    } else if (chat) {
      const { applied, failed } = chat.ops.length
        ? await applyOps(env, person, chat.ops, japanese) : { applied: [], failed: [] };
      const failNote = failed.length
        ? `\n(${japanese ? "適用できなかった" : "could not apply"}: ${failed.join("; ")})` : "";
      if (!chat.store && (chat.reply || applied.length || failed.length)) {
        out.kind = chat.ops[0]?.op || "ask";
        await recordAsk(env, ctx, person, text);
        let reply = (chat.reply || applied.join("\n")) + failNote;
        // Separate source stage (code-located, verbatim-verified).
        if (chat.reply && !chat.ops.length)
          reply = await appendVerifiedSources(env, person, trimmed, reply, japanese);
        return reply + await pendingNote();
      }
      // Pure dump (or dump + ops): store via the mechanical path below.
      kind = "dump";
      intent = { intent: "dump", target: "" }; // sentinel: skip regex branches
      if (applied.length || failed.length) {
        out.kind = chat.ops[0]?.op || "ask";
        chatReplyOverride = (chat.reply || applied.join("\n")) + failNote;
      }
    } else {
      // CHAT timed out / failed: Brain is busy; regex fallback now
      // instead of stacking an INTENT round-trip on top.
      intent = null;
    }
  }
  // Old hosted brain may call new commands "dump"; explicit command
  // shapes win over a dump verdict so regex fallback still applies.
  if (intent?.intent === "dump" && /^(undo|restore|元に戻して|取り消して|復元して)$|^(?:edit|correct|change|archive|merge|split|remind|delete|remove|done)[:：\s]|を(?:アーカイブ|削除|分割)|に(?:訂正|修正|変更)|を(?:統合|合体)/i.test(trimmed))
    intent = null;
  if (intent && !chatReplyOverride) kind = intent.intent === "dump" ? "dump" : "ask";
  if (!chatReplyOverride) out.kind = intent ? intent.intent : kind;
  if (intent?.intent === "memory" || (!intent && /^(memory|メモリ|未完了一覧)$|show (me )?(everything|all|my list)|list (everything|all)|全部(見せて|教えて)|一覧(見せて|ちょうだい)?|何が残って/i.test(rawText))) {
    out.kind = "memory";
    await recordAsk(env, ctx, person, text);
    const note = await pendingNote(); return memoryReply(await openPages(env, person), japanese) + note;
  }
  const delM = intent?.intent === "delete" ? [text, intent.target || text]
    : (!intent ? (text.match(/^(?:delete|remove)[:：\s]+(.+)$/i)
        || text.match(/^(.+?)(?:を|は)?(?:削除|消して|消去)(?:して)?$/)) : null);
  if (delM) {
    out.kind = "delete";
    await pendingNote();
    await recordAsk(env, ctx, person, text);
    const post = await findPost(env, person, delM[1].trim());
    if (!post) return (japanese ? "削除対象の原本が見つからなかった。" : "No matching post to delete.") + await pendingNote();
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare("UPDATE posts SET deleted_at=? WHERE id=? AND person=?").bind(now, post.id, person),
      env.DB.prepare("UPDATE items SET deleted_at=? WHERE post_id=?").bind(now, post.id),
      env.DB.prepare("UPDATE turns SET deleted_at=? WHERE post_id=?").bind(now, post.id),
    ]);
    // Pages left with no live posts are hidden (prev_status kept for undo).
    const linked = (await env.DB.prepare("SELECT page_id FROM page_posts WHERE post_id=?").bind(post.id).all()).results || [];
    const hiddenPages = [];
    for (const { page_id } of linked) {
      const left = await env.DB.prepare(
        "SELECT COUNT(*) AS c FROM page_posts JOIN posts ON posts.id=page_posts.post_id WHERE page_posts.page_id=? AND posts.deleted_at IS NULL"
      ).bind(page_id).first();
      if (!left?.c) {
        const pg = await env.DB.prepare("SELECT title,status FROM pages WHERE id=?").bind(page_id).first();
        if (pg && pg.status !== "deleted") {
          await env.DB.prepare("UPDATE pages SET prev_status=status,status='deleted',updated_at=? WHERE id=?").bind(now, page_id).run();
          hiddenPages.push(pg.title);
        }
      }
    }
    const excerpt = post.body.length > 80 ? post.body.slice(0, 80) + "…" : post.body;
    let reply = japanese ? `削除した（「元に戻して」で復元可）: ${excerpt}` : `Deleted (say "undo" to restore): ${excerpt}`;
    if (hiddenPages.length)
      reply += japanese ? `\nページも非表示: ${hiddenPages.join(", ")}` : `\nPage also hidden: ${hiddenPages.join(", ")}`;
    return reply;
  }
  // undo delete
  if (intent?.intent === "undo" || (!intent && /^(undo|restore|元に戻して|取り消して|復元して)$/i.test(text))) {
    out.kind = "undo";
    await recordAsk(env, ctx, person, text);
    const post = await findPost(env, person, intent?.target || "", true);
    if (!post) return japanese ? "復元できる削除済み原本がない。" : "Nothing deleted to restore.";
    await env.DB.batch([
      env.DB.prepare("UPDATE posts SET deleted_at=NULL WHERE id=?").bind(post.id),
      env.DB.prepare("UPDATE items SET deleted_at=NULL WHERE post_id=?").bind(post.id),
      env.DB.prepare("UPDATE turns SET deleted_at=NULL WHERE post_id=?").bind(post.id),
      env.DB.prepare("UPDATE pages SET status=COALESCE(prev_status,'open'),prev_status=NULL,updated_at=? WHERE status='deleted' AND id IN (SELECT page_id FROM page_posts WHERE post_id=?)").bind(Date.now(), post.id),
    ]);
    const excerpt = post.body.length > 80 ? post.body.slice(0, 80) + "…" : post.body;
    return japanese ? `復元した: ${excerpt}` : `Restored: ${excerpt}`;
  }
  // edit / correct original
  const editM = intent?.intent === "edit" ? [text, intent.target || "", intent.value || ""]
    : (!intent ? (text.match(/^(?:edit|correct|change)[:：\s]+(.+?)\s+(?:to|->|→)\s+(.+)$/i)
        || text.match(/^(.+?)を(.+?)に(?:訂正|修正|変更)(?:して)?$/)) : null);
  if (editM) {
    out.kind = "edit";
    await pendingNote();
    await recordAsk(env, ctx, person, text);
    const post = await findPost(env, person, editM[1].trim());
    if (!post || !editM[2]) return japanese ? "訂正対象が見つからなかった。" : "No matching post to edit.";
    const newBody = post.body.includes(editM[1].trim())
      ? post.body.replace(editM[1].trim(), editM[2].trim()) : editM[2].trim();
    const pub = maskMechanical(newBody).slice(0, 280);
    await env.DB.batch([
      env.DB.prepare("UPDATE posts SET body=?,public_text=?,aggregated_at=? WHERE id=?").bind(newBody, pub, Date.now(), post.id),
      env.DB.prepare("UPDATE items SET body=?,keywords=? WHERE post_id=? AND deleted_at IS NULL").bind(newBody, JSON.stringify(keywords(newBody)), post.id),
      env.DB.prepare("UPDATE turns SET public_text=? WHERE post_id=?").bind(pub, post.id),
    ]);
    return japanese ? `訂正した: ${newBody.slice(0, 120)}` : `Edited: ${newBody.slice(0, 120)}`;
  }
  // archive page
  const archM = intent?.intent === "archive" ? [text, intent.target || text]
    : (!intent ? (text.match(/^archive[:：\s]+(.+)$/i) || text.match(/^(.+?)をアーカイブ(?:して)?$/)) : null);
  if (archM) {
    out.kind = "archive";
    await pendingNote();
    await recordAsk(env, ctx, person, text);
    const pg = await findPage(env, person, archM[1].trim());
    if (!pg) return japanese ? "該当ページが見つからなかった。" : "No matching open page.";
    await env.DB.prepare("UPDATE pages SET status='archived',updated_at=? WHERE id=?").bind(Date.now(), pg.id).run();
    return japanese ? `アーカイブした: ${pg.title}` : `Archived: ${pg.title}`;
  }
  // merge pages
  const mergeM = intent?.intent === "merge" ? [text, intent.target || "", intent.target2 || ""]
    : (!intent ? (text.match(/^merge[:：\s]+(.+?)\s+(?:and|with|into)\s+(.+)$/i)
        || text.match(/^(.+?)と(.+?)を(?:統合|合体|まとめて)(?:して)?$/)) : null);
  if (mergeM && mergeM[1] && mergeM[2]) {
    out.kind = "merge";
    await pendingNote();
    await recordAsk(env, ctx, person, text);
    const a = await findPage(env, person, mergeM[1].trim());
    const b = await findPage(env, person, mergeM[2].trim());
    if (!a || !b || a.id === b.id) return japanese ? "統合できる2ページが見つからなかった。" : "Could not find two distinct pages to merge.";
    const kw = [...new Set([...a.keywords, ...b.keywords])].slice(0, 32);
    await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO page_posts(page_id,post_id,span) SELECT ?,post_id,span FROM page_posts WHERE page_id=?").bind(a.id, b.id),
      env.DB.prepare("DELETE FROM page_posts WHERE page_id=?").bind(b.id),
      env.DB.prepare("UPDATE pages SET keywords=?,deadline=CASE WHEN deadline='' THEN ? ELSE deadline END,updated_at=? WHERE id=?").bind(JSON.stringify(kw), b.deadline || "", Date.now(), a.id),
      env.DB.prepare("DELETE FROM pages WHERE id=?").bind(b.id),
    ]);
    return japanese ? `統合した: ${b.title} → ${a.title}` : `Merged: ${b.title} into ${a.title}`;
  }
  // split page (basic: move latest post to a new page)
  const splitM = intent?.intent === "split" ? [text, intent.target || text]
    : (!intent ? (text.match(/^split[:：\s]+(.+)$/i) || text.match(/^(.+?)を(?:分割|分けて)(?:して)?$/)) : null);
  if (splitM) {
    out.kind = "split";
    await pendingNote();
    await recordAsk(env, ctx, person, text);
    const pg = await findPage(env, person, splitM[1].trim());
    if (!pg) return japanese ? "該当ページが見つからなかった。" : "No matching open page.";
    const links = (await env.DB.prepare(
      "SELECT posts.* FROM page_posts JOIN posts ON posts.id=page_posts.post_id WHERE page_posts.page_id=? AND posts.deleted_at IS NULL ORDER BY posts.id DESC"
    ).bind(pg.id).all()).results || [];
    if (links.length < 2) return japanese ? "原本が1件だけなので分割できない。" : "Only one post on that page; nothing to split.";
    const post = links[0];
    const now = Date.now();
    const ins = await env.DB.prepare(
      "INSERT INTO pages(person,title,status,deadline,effort_minutes,cycle,keywords,proper_nouns,created_at,updated_at) VALUES(?,?,'open','',0,'',?,'[]',?,?)"
    ).bind(person, post.body.slice(0, 80), JSON.stringify(keywords(post.body)), now, now).run();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM page_posts WHERE page_id=? AND post_id=?").bind(pg.id, post.id),
      env.DB.prepare("INSERT OR IGNORE INTO page_posts(page_id,post_id,span) VALUES(?,?,?)").bind(ins.meta.last_row_id, post.id, ""),
    ]);
    return japanese ? `分割した: 最新の原本を新ページへ（${pg.title}）` : `Split: latest post moved to a new page from ${pg.title}`;
  }
  // reminder (stored only; no proactive send yet)
  const remM = intent?.intent === "remind" ? [text, intent.target || text, intent.value || ""]
    : (!intent ? (text.match(/^remind(?: me)?(?: about)?[:：\s]+(.+)$/i)
        || text.match(/^(.+?)(?:を|について)?(?:リマインド|提醒|知らせて)(?:して)?$/)) : null);
  if (remM) {
    out.kind = "remind";
    await pendingNote();
    await recordAsk(env, ctx, person, text);
    const pg = await findPage(env, person, remM[1].trim());
    if (!pg) return japanese ? "該当ページが見つからなかった。" : "No matching open page.";
    const whenText = remM[2] || remM[1];
    const at = parseDeadline(whenText, Date.now()) || parseDeadline(pg.deadline || "", Date.now())
      || Date.now() + 86400e3;
    await env.DB.prepare("UPDATE pages SET remind_at=?,updated_at=? WHERE id=?").bind(at, Date.now(), pg.id).run();
    const whenStr = new Date(at).toISOString().slice(0, 16).replace("T", " ") + " UTC";
    return japanese
      ? `リマインダーを保存した: ${pg.title}（${whenStr}）。能動送信はまだ未実装です。`
      : `Reminder saved: ${pg.title} (${whenStr}). Proactive sending is not implemented yet.`;
  }
  const doneM = intent?.intent === "done" ? [text, intent.target || text]
    : (!intent ? text.match(/^(?:done|完了|終わった)[:：\s]+(.+)$/i) : null);
  if (doneM) {
    out.kind = "done";
    await pendingNote();
    await recordAsk(env, ctx, person, text);
    const target = await findPage(env, person, doneM[1].trim());
    if (!target) return (japanese ? "該当する未完了ページが見つからなかった。" : "No matching open page.") + await pendingNote();
    await env.DB.prepare("UPDATE pages SET status='done',updated_at=? WHERE id=?").bind(Date.now(), target.id).run();
    return japanese ? `完了にした: ${target.title}` : `Marked done: ${target.title}`;
  }
  if (kind === "empty") return japanese ? "何か投げてみて。" : "Toss something in.";
  if (kind === "dump") {
    const now = Date.now();
    // Dedupe: identical text from the same person is not stored again;
    // 👀 only, aggregation skipped. (Re-toss after delete stores anew.)
    const recentBodies = (await env.DB.prepare(
      "SELECT body FROM posts WHERE person=? AND deleted_at IS NULL ORDER BY id DESC LIMIT 50"
    ).bind(person).all()).results || [];
    const dup = recentBodies.some(r => r.body === text || r.body.startsWith(text + "\n[URL]"));
    if (dup) {
      out.kind = "dump";
      return japanese ? `記録済み（重複のため再保存なし）: ${text.slice(0, 200)}`
                      : `Already recorded (not stored again): ${text.slice(0, 200)}`;
    }
    const urlNote = await fetchUrlNote(text);
    if (urlNote) text = text + urlNote;
    const postIns = await env.DB.prepare(
      "INSERT INTO posts(person,body,public_text,created_at,sent_at) VALUES(?,?,?,?,?)"
    ).bind(person, text, "📥", now, sentAt).run();
    const postId = postIns.meta.last_row_id;
    await env.DB.prepare("INSERT INTO turns(person,kind,public_text,created_at,post_id) VALUES(?,?,?,?,?)")
      .bind(person, "dump", "📥", now, postId).run();
    // Immediate recorded reply: as soon as the original is stored,
    // before extraction/aggregation finishes.
    if (out.onRecorded) {
      out.immediateRecorded = true;
      try { await out.onRecorded(japanese ? `記録した: ${text.slice(0, 500)}` : `Recorded: ${text.slice(0, 500)}`); } catch {}
    }
    let extraction = null;
    if (env.BRAIN_ADDRESS && env.ACP_CLIENT_SEED) {
      for (let attempt = 0; attempt < 1 && !extraction; attempt++) {
        try {
          const session = crypto.randomUUID();
          await env.DB.prepare(
            "INSERT INTO acp_jobs(session,person,chat_id,job_kind,item_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
          ).bind(session, person, chatId || "", "extract", postId, now, now).run();
          await acpSend(env, `EXTRACT\n${text}`, session);
          for (let i = 0; i < 18; i++) {
            await new Promise((r) => setTimeout(r, 500));
            const job = await env.DB.prepare("SELECT status,reply FROM acp_jobs WHERE session=?").bind(session).first();
            if (job?.status === "done" && job.reply) { extraction = parseExtraction(job.reply, text); break; }
          }
        } catch {}
      }
    }
    if (!extraction) extraction = parseExtraction("", text);
    // Insert one item per extracted entry, linked to the post. Guard
    // against duplicate inserts for the same post (retries/races).
    const existing = await env.DB.prepare("SELECT COUNT(*) AS c FROM items WHERE post_id=?").bind(postId).first();
    if (!existing?.c) {
      for (const it of extraction.items) {
        await env.DB.prepare(
          `INSERT INTO items(person,post_id,kind,title,body,keywords,when_text,where_text,deadline,effort_minutes,public_text,research_memo,source_url,created_at)
           VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
        ).bind(person, postId, "text", it.title, it.body || text, JSON.stringify(it.keywords),
          it.when, it.where, it.deadline, it.effortMinutes, extraction.publicText,
          extraction.researchMemo, extraction.sourceUrl, now).run();
      }
    }
    const touched = await upsertPages(env, person, postId, extraction, now);
    await env.DB.prepare("UPDATE posts SET aggregated_at=? WHERE id=?").bind(Date.now(), postId).run();
    if (extraction.publicText && extraction.publicText !== "📥") {
      await env.DB.prepare("UPDATE posts SET public_text=? WHERE id=?").bind(extraction.publicText, postId).run();
      await env.DB.prepare("UPDATE turns SET public_text=? WHERE post_id=?").bind(extraction.publicText, postId).run();
    }
    let hl = text;
    for (const it of extraction.items) {
      if (it.deadline && hl.includes(it.deadline)) hl = hl.replace(it.deadline, `**${it.deadline}**`);
    }
    if (chatReplyOverride) return chatReplyOverride;
    const titles = touched.map((pg, i) => {
      const frame = pg.linked
        ? (japanese ? `（既存タスク「${pg.title}」に紐付け）` : ` (linked to existing task "${pg.title}")`)
        : pg.untimed
          ? (japanese ? "（時間未定・別枠）" : " (no time set, separate frame)")
          : "";
      return `${i + 1}. ${extraction.items[i]?.title || pg.title}${frame}`;
    }).join("\n");
    if (out.immediateRecorded)
      return `${japanese ? "整理した" : "Filed"}:\n${titles}`;
    return `${japanese ? "記録した" : "Recorded"}: ${text.slice(0, 500)}\n${japanese ? "整理した" : "Filed"}:\n${titles}`;
  }
  // ask
  const askNote = await pendingNote();
  const pages = await openPages(env, person);
  if ((intent?.intent === "what_now" || (!intent && /何をしたら|何すれば|what should i do/i.test(text))) && pages.length) {
    await recordAsk(env, ctx, person, text);
    out.kind = "what_now";
    return whatNowReply(await attachSources(env, pages), Date.now(), japanese) + askNote;
  }
  if (pages.length && intent?.intent !== "what_now" && (intent || !/何をしたら|何すれば|what should i do/i.test(rawText))) {
    const rankedPages = rankCandidates(text, pages.map(pg => ({ ...pg, body: pg.title, createdAt: pg.updated_at })));
    if (rankedPages.length) {
      await recordAsk(env, ctx, person, text);
      const pg = rankedPages[0].item;
      const src = await env.DB.prepare(
        "SELECT posts.body AS body FROM page_posts JOIN posts ON posts.id=page_posts.post_id WHERE page_posts.page_id=? AND posts.deleted_at IS NULL ORDER BY posts.id DESC LIMIT 1"
      ).bind(pg.id).first();
      const bits = [pg.deadline, pg.effort_minutes ? `約${pg.effort_minutes}分` : "", pg.cycle].filter(Boolean).join(" / ");
      let reply = `${pg.title}${bits ? ` (${bits})` : ""}`;
      const srcLine = src?.body ? verifiedSourceLine(text, src.body, japanese) : "";
      if (srcLine) reply += `\n${srcLine}`;
      return reply + askNote;
    }
  }
  const rows = (await env.DB.prepare(
    "SELECT * FROM items WHERE person=? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 200"
  ).bind(person).all()).results || [];
  const items = rows.map((r) => ({ ...r, keywords: JSON.parse(r.keywords || "[]"), createdAt: r.created_at }));
  if (intent?.intent === "what_now" || (!intent && /何をしたら|何すれば|what should i do/i.test(rawText))) {
    await recordAsk(env, ctx, person, text);
    out.kind = "what_now"; return whatNowReply(items, Date.now(), japanese) + askNote;
  }
  const ranked = rankCandidates(text, items);
  await recordAsk(env, ctx, person, text);
  let reply = askReply(text, ranked, japanese);
  const top = ranked[0]?.item;
  if (top?.research_memo) {
    reply += `\n\n${japanese ? "調べたメモ" : "Research note"}: ${top.research_memo}`;
    if (top.source_url) reply += `\n${top.source_url}`;
  }
  return reply + askNote;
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
   try { return await handleFetch(request, env, ctx); }
   catch (e) {
     const u = new URL(request.url);
     if (u.pathname.startsWith("/api/"))
       return json({ reply: "Still catching up — ask again in a few seconds.", kind: "ask", intent: "error" });
     return new Response("error", { status: 500 });
   }
  },
};

const CHANGELOG=[["v1.2","2026-12-21","Feedback fixes, all of them: purpose lead and reaction legend (arabella); send state visible and public-mirror privacy note (duc-34); immediate Recorded reply, not eyes only, and verified sources on every answer (royxzyz8393); resolved dates shown so ordering is checkable, untimed info/Ideas in a separate frame linked to related tasks, Enter/Ctrl+Enter send-key choice with locale default (era). Source workflow split: code selects, locates and verbatim-verifies the span; the AI never quotes. No response for a while shows the full MEMORY first."],["v1.1","2026-12-19","Version-history page added; fine-grained v1.x updates recorded here as they ship."],["v1.0","2026-12-18","First shipped version: toss text in the thread, ask later in plain words, what-should-I-do-now ranking with source shown; URL toss and media placeholder intake."]];
const CHANGELOG_PAGE="<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>Tossbox version history</title><style>body{font-family:system-ui;max-width:760px;margin:2rem auto;padding:0 1rem;line-height:1.6}li{margin:.8rem 0}</style><h1>Tossbox — version history</h1><p>Fine-grained v1.x updates are recorded here as they ship.</p><ul>"+CHANGELOG.map(x=>"<li><b>"+x[0]+"</b> ("+x[1]+") — "+x[2]+"</li>").join("")+"</ul><p><a href='/'>Back</a></p>";
async function handleFetch(request, env, ctx) {
    const url = new URL(request.url);
    ctx.waitUntil((async () => { await schema(env); await purgeOld(env); })());
    if (url.pathname==="/changelog") return new Response(CHANGELOG_PAGE,{headers:{"content-type":"text/html; charset=utf-8"}});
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
        "SELECT kind,public_text FROM turns WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 5"
      ).all()).results || [];
      return json({ turns: rows.reverse() });
    }
    if (url.pathname === "/api/brain" && request.method === "POST") {
      const body = await request.json().catch(() => ({})); const { text } = body;
      if (!text) return json({ error: "text required" }, 400);
      const demoId = /^[a-zA-Z0-9-]{8,64}$/.test(body.demo_id || "") ? body.demo_id : "demo";
      const out = {};
      try {
        const reply = await handleText(env, ctx, "demo_" + demoId, "", String(text).slice(0, 2000), Number(body.sent_at) || Date.now(), out);
        return json({ reply, kind: out.kind === "dump" ? "dump" : "ask", intent: out.kind || null });
      } catch (e) {
        try { await env.DB.prepare("INSERT INTO meta(key,value) VALUES('last_brain_error',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(String(e?.stack || e).slice(0, 500)).run(); } catch {}
        return json({ reply: "Still catching up with earlier posts — ask again in a few seconds.", kind: "ask", intent: "error" });
      }
    }
    if (url.pathname === "/api/memory" && request.method === "POST") {
      // Demo-only full MEMORY, shown when a reply takes too long.
      const body = await request.json().catch(() => ({}));
      const demoId = /^[a-zA-Z0-9-]{8,64}$/.test(body.demo_id || "") ? body.demo_id : "demo";
      await schema(env);
      const reply = await memoryFullFor(env, "demo_" + demoId, /[぀-ヿ㐀-鿿]/.test(String(body.text || "")));
      return json({ reply, kind: "memory" });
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
          // item_id carries post_id for extract jobs; handleText inserts
          // items. Here only refresh the public mirror.
          const post = await env.DB.prepare("SELECT body FROM posts WHERE id=?").bind(job.item_id).first();
          const ex = parseExtraction(text, post?.body || "");
          if (ex.publicText && ex.publicText !== "📥") {
            await env.DB.prepare("UPDATE posts SET public_text=? WHERE id=?").bind(ex.publicText, job.item_id).run();
            await env.DB.prepare("UPDATE turns SET public_text=? WHERE post_id=?").bind(ex.publicText, job.item_id).run();
          }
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
      const mediaParts = (data.parts || []).filter((p) => p.type && p.type !== "text");
      const chatId = data.chat?.id;
      const handle = data.sender_handle?.handle || "unknown";
      if (!text && mediaParts.length && chatId) {
        // Media (image/voice/link): 👀 ack + placeholder post. Content
        // reading (OCR/transcription) is not implemented yet.
        const person = await hashPerson(env, handle);
        const seen = await reactLinq(env, data.id || data.message_id, "👀");
        const now = Date.now();
        const kinds = mediaParts.map((p) => p.type).join(", ");
        const postIns = await env.DB.prepare(
          "INSERT INTO posts(person,body,public_text,created_at,sent_at,aggregated_at) VALUES(?,?,?,?,?,?)"
        ).bind(person, `[media: ${kinds}]`, "📥", now, now, now).run();
        await env.DB.prepare("INSERT INTO turns(person,kind,public_text,created_at,post_id) VALUES(?,?,?,?,?)")
          .bind(person, "dump", "📥", now, postIns.meta.last_row_id).run();
        // Immediate recorded reply (content reading not implemented).
        ctx.waitUntil(sendLinq(env, chatId, `Recorded: [media: ${kinds}] (content reading not implemented yet)`));
      }
      if (text && chatId) {
        const person = await hashPerson(env, handle);
        const { kind } = classify(text);
        const maybeAsk = kind === "ask" || text.trim().length <= 160;
        const messageId = data.id || data.message_id;
        // Immediate 👀 ("seen"), before any AI work.
        const seen = await reactLinq(env, messageId, "👀");
        if (maybeAsk && seen) {
          // Thinking: swap 👀 -> 🤔 while judging/searching (best-effort).
          await reactLinq(env, messageId, "👀", "remove");
          await reactLinq(env, messageId, "🤔");
        }
        const japanese = /[぀-ヿ㐀-鿿]/.test(text);
        const out = {
          // Immediate recorded reply the moment the original is stored.
          onRecorded: async (msg) => { await sendLinq(env, chatId, msg); },
        };
        const task = (async () => {
          let reply;
          try { reply = await handleText(env, ctx, person, chatId, text, Date.now(), out); }
          catch (e) { out.kind = "ask"; reply = japanese ? "処理が追いついていない。少し待って聞き直して。" : "Still catching up — ask again in a few seconds."; }
          // Dump confirmations are sent too (what was recorded/filed),
          // not 👀 only.
          if (reply) await sendLinq(env, chatId, reply);
          if (seen) {
            await reactLinq(env, messageId, "🤔", "remove");
            await reactLinq(env, messageId, out.kind === "dump" ? "✅" : "👀");
          }
        })();
        // No response for 15s: present the full MEMORY, then the real
        // reply still follows when processing finishes.
        const raced = await Promise.race([
          task.then(() => "done"),
          new Promise((r) => setTimeout(() => r("timeout"), 15000)),
        ]);
        if (raced === "timeout") {
          ctx.waitUntil(task);
          ctx.waitUntil((async () => {
            const head = japanese ? "返答に時間がかかっているので、MEMORY全文を先に出す:\n" : "Taking a while, so here is the full MEMORY first:\n";
            await sendLinq(env, chatId, head + await memoryFullFor(env, person, japanese));
          })());
        }
      }
      return json({ ok: true });
    }
    return json({ error: "not found" }, 404);
  }
