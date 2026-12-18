import { identityFromSeed, buildChatEnvelope, verifyEnvelope, decodePayload, signData, signDigestHex, sha256Bytes, ACK_SCHEMA_DIGEST, CHAT_SCHEMA_DIGEST, CHAT_PROTOCOL_DIGEST } from "./acp.mjs";

const TARGET = "agent1qd3j5cjc8p4t3yru9zfnll2k0fm408waw2evryh3t8wckwc3dl4lyh0cugq";
const SUBMIT_URL = "https://agentverse.ai/v1/hosting/submit";

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Daily Science</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:2rem auto;padding:0 1rem;line-height:1.6}
textarea{width:100%;min-height:5rem}button{padding:.6rem 1.2rem}
#out{background:#f7f7f5;border:1px solid #e3e3de;border-radius:12px;padding:1rem 1.25rem;margin-top:1rem;display:none}
#out h2{font-size:1.15rem;margin:.2rem 0 .6rem}#out p{margin:.45rem 0}#out ul,#out ol{margin:.3rem 0 .6rem;padding-left:1.4rem}
#out code{background:#ececea;padding:.1rem .35rem;border-radius:4px;font-size:.85em}</style>
</head><body>
<h1>Daily Science</h1>
<p>Send one daily question or hypothesis. The Daily Science agent on
Agentverse (via ACP) returns a testable hypothesis, data to collect, a
verification method, and live paper-search material.</p>
<textarea id="q" placeholder="Does a 20-minute nap improve afternoon memory for university students?"></textarea>
<p><button id="go">Ask the agent</button> <button id="idea" type="button">Give me an idea</button> <span id="st"></span></p>
<div id="bar" style="display:none;height:6px;background:#e8e8e3;border-radius:3px;overflow:hidden;margin:.5rem 0">
<div id="fill" style="height:100%;width:0;background:#6b5ce7;transition:width .5s"></div></div>
<div id="out"></div>
<p><a href="https://asi1.ai/ai/dailyscience-shipmas">Daily Science on ASI:One</a></p>
<script>
const q=document.getElementById('q'),st=document.getElementById('st'),out=document.getElementById('out');
const IDEAS=['Does a 20-minute nap improve afternoon memory for university students?','Does reviewing notes within 24 hours improve exam scores?','Does walking to campus improve morning concentration vs taking the bus?','Does studying with background music help or hurt recall?','Does a short walk after lunch reduce afternoon sleepiness?','Does writing a daily journal improve sleep quality?','Does morning sunlight improve mood during winter?','Does spacing study sessions improve long-term retention?'];
document.getElementById('idea').onclick=()=>{q.value=IDEAS[Math.floor(Math.random()*IDEAS.length)];q.focus();};
function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function inline(s){return esc(s)
  .replace(/\\[([^\\]]+)\\]\\((https?:[^)\\s]+)\\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>')
  .replace(/\\*\\*([^*]+)\\*\\*/g,'<strong>$1</strong>')
  .replace(/\x60([^\x60]+)\x60/g,'<code>$1</code>');}
function renderMd(md){
  const lines=md.split('\\n');let html='',list=null;
  const close=()=>{if(list){html+='</'+list+'>';list=null;}};
  for(const line of lines){
    const t=line.trim();
    if(!t){close();continue;}
    if(t.startsWith('## ')){close();html+='<h2>'+inline(t.slice(3))+'</h2>';continue;}
    if(t.startsWith('- ')){if(list!=='ul'){close();html+='<ul>';list='ul';}html+='<li>'+inline(t.slice(2))+'</li>';continue;}
    const m=t.match(/^(\\d+)\\.\\s+(.*)$/);
    if(m){if(list!=='ol'){close();html+='<ol>';list='ol';}html+='<li>'+inline(m[2])+'</li>';continue;}
    close();html+='<p>'+inline(t)+'</p>';
  }
  close();return html;
}
document.getElementById('go').onclick=async()=>{
  const btn=document.getElementById('go'),bar=document.getElementById('bar'),fill=document.getElementById('fill');
  const t0=Date.now();
  btn.disabled=true;btn.textContent='Asking...';
  bar.style.display='block';fill.style.width='8%';
  out.style.display='none';out.innerHTML='';
  const tick=setInterval(()=>{
    const s=((Date.now()-t0)/1000).toFixed(1);
    st.textContent='agent working... '+s+'s';
    fill.style.width=Math.min(92,8+ (Date.now()-t0)/200)+'%';
  },200);
  const finish=(label)=>{clearInterval(tick);btn.disabled=false;btn.textContent='Ask the agent';
    fill.style.width='100%';setTimeout(()=>{bar.style.display='none';},600);
    st.textContent=label+' ('+((Date.now()-t0)/1000).toFixed(1)+'s)';};
  st.textContent='sending...';
  const r=await fetch('/api/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question:q.value})});
  const d=await r.json();
  if(!r.ok){finish('error: '+(d.error||r.status));return;}
  for(let i=0;i<40;i++){
    await new Promise(s=>setTimeout(s,1000));
    const j=await (await fetch('/api/jobs/'+d.job_id)).json();
    if(j.status==='acked')fill.style.width='45%';
    if(j.status==='done'){out.innerHTML=renderMd(j.reply);out.style.display='block';finish('done');return;}
    if(j.status==='error'){out.innerHTML=renderMd(j.reply||'error');out.style.display='block';finish('error');return;}
  }
  finish('timeout');
};
</script></body></html>`;

async function ensureSchema(env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS jobs(
       session TEXT PRIMARY KEY, question TEXT, status TEXT,
       reply TEXT, created_at INTEGER, updated_at INTEGER)`
  ).run();
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT)"
  ).run();
}

async function selfRegister(env, inboxUrl) {
  const identity = await identityFromSeed(env.ACP_CLIENT_SEED);
  const headers = {
    "content-type": "application/json",
    authorization: `Bearer ${env.AGENTVERSE_API_KEY}`,
  };
  const agentsApi = "https://agentverse.ai/v2/agents";
  const existing = await fetch(`${agentsApi}/${identity.address}`, { headers });
  if (existing.status === 404) {
    const chalRes = await fetch(
      `https://agentverse.ai/v2/identity/${identity.address}/challenge`, { headers });
    if (!chalRes.ok) throw new Error(`challenge HTTP ${chalRes.status}`);
    const { challenge } = await chalRes.json();
    const proof = {
      address: identity.address,
      challenge,
      challenge_response: await signData(identity, new TextEncoder().encode(challenge)),
    };
    const proofRes = await fetch("https://agentverse.ai/v2/identity", {
      method: "POST", headers, body: JSON.stringify(proof),
    });
    if (!proofRes.ok) throw new Error(`identity proof HTTP ${proofRes.status}: ${await proofRes.text()}`);
  } else if (!existing.ok) {
    throw new Error(`agent lookup HTTP ${existing.status}`);
  }
  const reg = {
    address: identity.address,
    name: "Daily Science Web Client",
    handle: null,
    url: inboxUrl,
    agent_type: "uagent",
    profile: {
      description: "Web client agent that hires Daily Science over ACP.",
      readme: "# Daily Science Web Client\nBrowser front-end client for Daily Science.",
      avatar_url: "",
      banner_url: "",
      starter_prompts: [],
    },
    endpoints: [{ url: "https://agentverse.ai/v2/agents/proxy/submit", weight: 1 }],
    protocols: [CHAT_PROTOCOL_DIGEST],
    metadata: { is_public: "False" },
  };
  const regRes = await fetch(agentsApi, {
    method: "POST", headers, body: JSON.stringify(reg),
  });
  if (!regRes.ok) throw new Error(`register HTTP ${regRes.status}: ${await regRes.text()}`);
  const statusBody = {
    agent_identifier: identity.address,
    is_active: true,
    timestamp: Math.floor(Date.now() / 1000),
  };
  const digest = await sha256Bytes(new TextEncoder().encode(
    `{"agent_identifier":"${statusBody.agent_identifier}","is_active":true,"timestamp":${statusBody.timestamp}}`));
  statusBody.signature = await signDigestHex(identity, digest);
  const statusRes = await fetch(
    `https://agentverse.ai/v1/almanac/agents/${identity.address}/status`,
    { method: "POST", headers, body: JSON.stringify(statusBody) });
  if (!statusRes.ok) throw new Error(`status HTTP ${statusRes.status}: ${await statusRes.text()}`);
  return identity.address;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/" && request.method === "GET")
      return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8" } });
    if (url.pathname === "/api/health")
      return json({ ok: true, service: "daily-science", acp_configured: !!env.ACP_CLIENT_SEED });

    if (url.pathname === "/admin/register" && request.method === "POST") {
      if (!env.ACP_CLIENT_SEED || !env.AGENTVERSE_API_KEY)
        return json({ error: "setup_pending: secrets not set" }, 503);
      await ensureSchema(env);
      try {
        // Idempotency guard: once this seed's client agent is registered,
        // repeat calls (this endpoint is unauthenticated) must not spend
        // Agentverse API calls re-registering the same identity.
        const identity = await identityFromSeed(env.ACP_CLIENT_SEED);
        const stored = await env.DB.prepare(
          "SELECT value FROM meta WHERE key='client_address'"
        ).first();
        if (stored?.value === identity.address)
          return json({ ok: true, already_registered: true, client_address: identity.address });
        const address = await selfRegister(env, `${url.origin}/acp/inbox`);
        await env.DB.prepare(
          "INSERT INTO meta(key,value) VALUES('client_address',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value"
        ).bind(address).run();
        return json({ ok: true, client_address: address });
      } catch (e) {
        return json({ error: String(e.message || e) }, 502);
      }
    }

    if (url.pathname === "/api/ask" && request.method === "POST") {
      if (!env.ACP_CLIENT_SEED) return json({ error: "setup_pending: ACP_CLIENT_SEED not set" }, 503);
      const { question } = await request.json().catch(() => ({}));
      if (!question || !String(question).trim()) return json({ error: "question required" }, 400);
      await ensureSchema(env);
      const active = await env.DB.prepare(
        "SELECT session FROM jobs WHERE status IN ('sent','acked') AND created_at > ?"
      ).bind(Date.now() - 60000).first();
      if (active) return json({ error: "busy: one job at a time" }, 429);
      const session = crypto.randomUUID();
      const identity = await identityFromSeed(env.ACP_CLIENT_SEED);
      const envelope = await buildChatEnvelope({
        identity, target: TARGET, session, text: String(question).slice(0, 2000),
      });
      await env.DB.prepare(
        "INSERT INTO jobs(session,question,status,created_at,updated_at) VALUES(?,?,?, ?,?)"
      ).bind(session, String(question), "sent", Date.now(), Date.now()).run();
      const res = await fetch(SUBMIT_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(envelope),
      });
      if (!res.ok) {
        await env.DB.prepare("UPDATE jobs SET status='error',reply=?,updated_at=? WHERE session=?")
          .bind(`submit HTTP ${res.status}`, Date.now(), session).run();
        return json({ error: `agent submit failed: HTTP ${res.status}`, job_id: session }, 502);
      }
      return json({ job_id: session, status: "sent" });
    }

    if (url.pathname.startsWith("/api/jobs/") && request.method === "GET") {
      await ensureSchema(env);
      const id = url.pathname.slice("/api/jobs/".length);
      const row = await env.DB.prepare("SELECT status,reply FROM jobs WHERE session=?").bind(id).first();
      if (!row) return json({ error: "not found" }, 404);
      return json(row);
    }

    if (url.pathname === "/acp/inbox" && request.method === "POST") {
      const envelope = await request.json().catch(() => null);
      if (!envelope || envelope.sender !== TARGET) return json({ error: "unknown sender" }, 403);
      if (!(await verifyEnvelope(envelope))) return json({ error: "bad signature" }, 403);
      await ensureSchema(env);
      if (envelope.schema_digest === ACK_SCHEMA_DIGEST) {
        await env.DB.prepare("UPDATE jobs SET status='acked',updated_at=? WHERE session=? AND status='sent'")
          .bind(Date.now(), envelope.session).run();
      } else if (envelope.schema_digest === CHAT_SCHEMA_DIGEST) {
        const payload = decodePayload(envelope);
        const text = (payload?.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
        await env.DB.prepare("UPDATE jobs SET status='done',reply=?,updated_at=? WHERE session=?")
          .bind(text, Date.now(), envelope.session).run();
      }
      return json({ ok: true });
    }

    return json({ error: "not found" }, 404);
  },
};
