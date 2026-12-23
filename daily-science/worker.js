import { identityFromSeed, buildChatEnvelope, verifyEnvelope, decodePayload, signData, signDigestHex, sha256Bytes, ACK_SCHEMA_DIGEST, CHAT_SCHEMA_DIGEST, CHAT_PROTOCOL_DIGEST } from "./acp.mjs";
import { handleV11 } from "./v11.mjs";

const TARGET = "agent1qd3j5cjc8p4t3yru9zfnll2k0fm408waw2evryh3t8wckwc3dl4lyh0cugq";
// Comparison agents, called by the Worker in parallel with the
// Daily Science ask. Measured 2026-12-20: calling them from
// inside the hosted agent deadlocks -- outbound envelopes only
// dispatch after the handler returns, and pending state does
// not survive to the reply handler invocation, so replies
// arrived but could never be routed into the reply. The Worker
// has the ACP client identity and a durable session map.
const COMPARISON_AGENTS = [
  {key:"scholarmatch", name:"ScholarMatch", handle:"@scholarmatch",
   address:"agent1qf0w3d00f303emqz9wt4r68y2fzyt743k9hh5ezk38v9hm3zj3q07czxqj9",
   note_jp:"同じ問いを、arXivとOpenAlexを検索する別agent ScholarMatch（@scholarmatch）に送り、返答をそのまま並置しています。性能比較用です。正しさは保証されておらず、引用前に検証が必要です（同agentのプロフィールにも明記）。",
   note_en:"The same question was sent to ScholarMatch (@scholarmatch), a separate agent that searches arXiv and OpenAlex; its reply is shown verbatim alongside, for performance comparison. Its correctness is not guaranteed; verify before citing (its profile says the same)."},
  {key:"deepresearcher", name:"DeepResearcher", handle:"@deepresearcher",
   address:"agent1qtqz92v6ef3fc35rhm3htwvy96nmdx3xgu6u68pdtgk86lygvu9jc4ka90a",
   note_jp:"同じ問いを、Web検索して出典付きレポートを作る別agent DeepResearcher（@deepresearcher）に送り、返答をそのまま並置しています。性能比較用です。学術データベースではなくWeb検索が基盤で、正しさは保証されていません。",
   note_en:"The same question was sent to DeepResearcher (@deepresearcher), a separate agent that searches the live web and synthesises a source-cited report; its reply is shown verbatim alongside, for performance comparison. It is web-search based, not an academic database, and its correctness is not guaranteed."},
];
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
and a verification method.</p>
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
</script><script src="https://app.merryshipmas.com/u.js" data-project="app1-xryqoq-9c0ef6" defer></script></body></html>`;

let schemaReady = null;
async function ensureSchema(env) {
  if (schemaReady) return schemaReady;
  schemaReady = (async () => {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS jobs(
       session TEXT PRIMARY KEY, question TEXT, status TEXT,
       reply TEXT, created_at INTEGER, updated_at INTEGER)`
  ).run();
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT)"
  ).run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS qa_cache(hash TEXT PRIMARY KEY, question TEXT, reply TEXT, created_at INTEGER)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS comparison_sessions(session TEXT PRIMARY KEY, job_id TEXT, agent TEXT, texts TEXT, created_at INTEGER)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS best_votes(id TEXT PRIMARY KEY, job_id TEXT, best TEXT, comment TEXT, created_at INTEGER)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS evaluations(id TEXT PRIMARY KEY, job_id TEXT, agent TEXT, rating INTEGER, comment TEXT, created_at INTEGER)").run();
  const cols = await env.DB.prepare("PRAGMA table_info(jobs)").all();
  if (!(cols.results||[]).some(c=>c.name==="frames"))
    await env.DB.prepare("ALTER TABLE jobs ADD COLUMN frames TEXT").run();
  })();
  return schemaReady;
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


// Fixed frames, shown first; the Worker routes each incoming
// keyed delta block into its frame. Display order is conclusion
// -> grounds, independent of arrival order.
const FRAME_ORDER = ["hypothesis","design","theories","related_searches",
  "originality","related_card_1","related_card_2","related_card_3",
  "related_card_4","related_card_5","related_card_6","scholarmatch",
  "deepresearcher","graph","measurement","watch"];
// Progress counts Our Agent (Daily Science) only; comparison
// agents are not progress stages and carry no seconds.
const PROGRESS_STAGES = ["hypothesis","graph","measurement","theories",
  "design","watch"];
function parseFrames(reply){
  const frames={};
  for(const m of String(reply||"").matchAll(/<!--block:([a-z0-9_]+)-->\n([\s\S]*?)(?=\n\n<!--block:|$)/g))
    frames[m[1]]=m[2].replace(/\n\nStatus: working$/,"");
  delete frames.working;
  return frames;
}

// Parse the agent's final Markdown (the same md ASI:One receives
// verbatim) into frames by heading, so the web page can place
// each section into its fixed frame. Delta blocks fill frames
// during work; the final md is authoritative on completion and
// for cache hits (which have no delta blocks at all -- that gap
// made the frames vanish right after appearing).
function parseMarkdownFrames(md){
  const frames={};
  const headKey=(h)=>{
    if(/検証できる仮説|Testable hypothesis/.test(h))return"hypothesis";
    if(/検証のしかた|判定ルール|次の15分|How to verify|Decision rule|Next 15 minutes/.test(h))return"design";
    if(/関連する理論|Related theories/.test(h))return"theories";
    if(/ScholarMatch/.test(h))return"scholarmatch";
    if(/DeepResearcher/.test(h))return"deepresearcher";
    if(/オリジナリティ|Originality score/.test(h))return"originality";
    if(/関連研究|Related research/.test(h))return"related";
    if(/変数と因果グラフ|Variables and causal-graph/.test(h))return"graph";
    if(/集めるデータ|Data to collect/.test(h))return"measurement";
    if(/^(注意|Watch out)(\s*\/\s*(注意|Watch out))?$/.test(h.trim()))return"watch";
    return null;
  };
  const sections=[];let cur=null;
  for(const line of String(md||"").split("\n")){
    const m=line.match(/^#{2,4}\s+(.*)$/);
    if(m){cur={head:m[1].trim(),lines:[]};sections.push(cur);}
    else if(cur)cur.lines.push(line);
  }
  let cardN=0;
  for(const sec of sections){
    const key=headKey(sec.head);if(!key)continue;
    const body=sec.lines.join("\n").trim();
    if(key==="related"){
      // Searches first, then one card per list paragraph that
      // starts with a bold title; no heading separates cards.
      const paras=body.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean);
      for(const p of paras){
        if(/^- \*\*/.test(p)&&cardN<6){cardN++;frames["related_card_"+cardN]=p;}
        else frames.related_searches=((frames.related_searches||"")+"\n\n"+p).trim();
      }
      if(!frames.related_searches)frames.related_searches="#### "+sec.head;
      else frames.related_searches="#### "+sec.head+"\n\n"+frames.related_searches;
      frames.related_searches=tidySearchFailures(frames.related_searches);
      continue;
    }
    const chunk="### "+sec.head+(body?"\n\n"+body:"");
    frames[key]=frames[key]?frames[key]+"\n\n"+chunk:chunk;
  }
  return frames;
}

// Organise repeated search failures for display: one summary
// line per API instead of the failure tag repeated on every
// search line. When every search on an API failed the per-line
// tag is dropped (the summary covers it); partial failures keep
// the tag so failed queries stay identified. Query + API
// pairing is kept on every line. The agent emits this shape
// itself; this also tidies older/cached Markdown on the web.
function tidySearchFailures(text){
  const lines=String(text||"").split("\n");
  const totals={},failures={};
  for(const line of lines){
    const m=line.match(/-- (OpenAlex|Crossref|Semantic Scholar)(（取得失敗）| \(failed\))?\s*$/);
    if(!m)continue;
    totals[m[1]]=(totals[m[1]]||0)+1;
    if(m[2])failures[m[1]]=(failures[m[1]]||0)+1;
  }
  const apis=Object.keys(failures);
  if(!apis.length)return text;
  const jp=/取得失敗/.test(text);
  const summaries=[];
  for(const api of apis){
    if(lines.some(l=>l.includes(api+": ")&&(l.includes("取得失敗（")||l.includes("failed ("))))continue;
    const all=failures[api]===totals[api];
    summaries.push(jp
      ? "- "+api+": 取得失敗（"+failures[api]+"/"+totals[api]+"件）"+(all?" -- 下記の"+api+"検索はすべて失敗しています":"")
      : "- "+api+": failed ("+failures[api]+"/"+totals[api]+")"+(all?" -- every "+api+" search below failed":""));
  }
  const out=lines.map(line=>{
    const m=line.match(/-- (OpenAlex|Crossref|Semantic Scholar)(（取得失敗）| \(failed\))\s*$/);
    if(m&&failures[m[1]]===totals[m[1]])return line.replace(/(（取得失敗）| \(failed\))\s*$/,"");
    return line;
  });
  if(!summaries.length)return out.join("\n");
  const strat=out.findIndex(l=>/検索戦略|Search strategy/.test(l));
  const head=out.findIndex(l=>/^#{1,4} /.test(l));
  out.splice(strat>=0?strat+1:(head>=0?head+1:0),0,...summaries);
  return out.join("\n");
}

function progressOf(frames,status){
  const filled=PROGRESS_STAGES.filter(k=>frames[k]);
  const cards=FRAME_ORDER.filter(k=>k.startsWith("related_card")&&frames[k]).length;
  const done=status==="done";
  const total=PROGRESS_STAGES.length+1; // + related cards / completion
  const count=done?total:Math.min(total-1,filled.length+(cards?1:0));
  const next=done?"done":(PROGRESS_STAGES.find(k=>!frames[k])||"related_cards");
  return {count,total,percent:Math.round(count/total*100),stage:next,
    filled:Object.keys(frames)};
}
async function routeFrame(env,session,key,block){
  if(key==="related_searches")block=tidySearchFailures(block);
  // Atomic per-key merge: concurrent delta deliveries must not
  // read-modify-write over each other (a watch frame was lost
  // that way). Key is restricted to [a-z0-9_] by the delta regex.
  await env.DB.prepare(
    "UPDATE jobs SET frames=json_set(COALESCE(NULLIF(frames,''),'{}'),'$."+key+"',?) WHERE session=?")
    .bind(block,session).run();
}


function comparisonBlock(info, texts, jp, elapsedS){
  const head="### Comparison: "+info.name+" ("+info.handle+") / 比較対象："+info.name;
  const lines=[head,"",jp?info.note_jp:info.note_en];
  const text=texts.join("\n\n").replace(/Status: working/g,"")
    .replace(/<!--block:[a-z0-9_]+-->/g,"").slice(0,6000);
  const demoted=text.split("\n").map(line=>{
    const m=line.match(/^#{1,6}\s+(.*)$/);
    return m?"**"+m[1].trim()+"**":line;}).join("\n").trim();
  lines.push("",demoted||(jp?"返答を待っています（届いたら別タブに表示されます）。"
                               :"Waiting for its reply (it will appear in its tab when it arrives)."));
  return lines.join("\n");
}

async function submitComparisons(env, ctx, jobId, question){
  const jp=/[\u3040-\u30ff\u3400-\u9fff]/.test(String(question));
  const query=String(question).split("Prior context (excerpt):")[0].trim().slice(0,2000);
  const identity=await identityFromSeed(env.ACP_CLIENT_SEED);
  for(const info of COMPARISON_AGENTS){
    const session=crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO comparison_sessions(session,job_id,agent,texts,created_at) VALUES(?,?,?,?,?)"
    ).bind(session,jobId,info.key,"[]",Date.now()).run();
    await routeFrame(env,jobId,info.key,comparisonBlock(info,[],jp,null));
    const startEnv=await buildChatEnvelope({
      identity,target:info.address,session,text:"",startSession:true});
    const envelope=await buildChatEnvelope({
      identity,target:info.address,session,text:query});
    ctx.waitUntil((async()=>{
      // Start-session handshake first: stateful agents may stay
      // silent without it (DeepResearcher did, 2026-12-20).
      try{
        await fetch(SUBMIT_URL,{method:"POST",
          headers:{"content-type":"application/json"},
          body:JSON.stringify(startEnv)});
        await fetch(SUBMIT_URL,{method:"POST",
          headers:{"content-type":"application/json"},
          body:JSON.stringify(envelope)});
      }catch(e){}
    })());
  }
}

async function applyReply(env, session, text) {
  const working = text.includes("Status: working");
  let replyText = text;
  const delta = text.match(/^<!--block:([a-z0-9_]+)-->\n([\s\S]*?)\n\nStatus: working$/);
  if (delta) {
    // Merge one small keyed delta block into the stored reply
    // instead of receiving a growing cumulative snapshot.
    const cur = await env.DB.prepare("SELECT reply FROM jobs WHERE session=?").bind(session).first();
    const blocks = new Map();
    for (const m of String(cur?.reply || "").matchAll(/<!--block:([a-z0-9_]+)-->\n([\s\S]*?)(?=\n\n<!--block:|$)/g))
      blocks.set(m[1], m[2].replace(/\n\nStatus: working$/, ""));
    blocks.delete("working");
    blocks.set(delta[1], delta[2]);
    await routeFrame(env, session, delta[1], delta[2]);
    replyText = "## Daily Science\n\n" + [...blocks].map(([k, v]) => `<!--block:${k}-->\n${v}`).join("\n\n") + "\n\nStatus: working";
  }
  if (working && !delta) {
    // Plain working notice must not overwrite merged blocks.
    const cur = await env.DB.prepare("SELECT reply FROM jobs WHERE session=?").bind(session).first();
    if (String(cur?.reply || "").includes("<!--block:")) return;
  }
  if(!working){
    // Final Markdown parsed and routed into fixed frames; frames
    // already filled by deltas are kept if parsing finds nothing.
    const parsed=parseMarkdownFrames(text);
    await Promise.all(Object.entries(parsed).map(([k,v])=>routeFrame(env,session,k,v)));
  }
  await env.DB.prepare("UPDATE jobs SET status=?,reply=?,updated_at=? WHERE session=? AND status<>'done'")
    .bind(working ? "working" : "done", replyText, Date.now(), session).run();
  if(!working&&!text.startsWith("Error ")&&!text.includes("Waiting for its reply")&&!text.includes("返答を待っています")){const jr=await env.DB.prepare("SELECT question FROM jobs WHERE session=?").bind(session).first();
    if(jr){const qn=String(jr.question).trim().replace(/\s+/g," ");const hb=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("daily-science-agent-2026-12-21.56|"+qn));const hh=[...new Uint8Array(hb)].map(b=>b.toString(16).padStart(2,"0")).join("");
    await env.DB.prepare("INSERT INTO qa_cache(hash,question,reply,created_at) VALUES(?,?,?,?) ON CONFLICT(hash) DO UPDATE SET reply=excluded.reply").bind(hh,jr.question,text,Date.now()).run();}}

}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // Overwrite update: staged UI is now the top page; /v1.1 remains an alias.
    if (url.pathname === "/" || url.pathname === "/changelog" || url.pathname === "/v1.1" || url.pathname.startsWith("/v1.1/"))
      return handleV11(request, env, ctx);
    if (url.pathname === "/api/health")
      return json({ ok: true, service: "daily-science", version: "overwrite-2026-12-19", acp_configured: !!env.ACP_CLIENT_SEED });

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
      const { question, related_only } = await request.json().catch(() => ({}));
      const relatedOnly = related_only === true;
      if (!question || !String(question).trim()) return json({ error: "question required" }, 400);
      await ensureSchema(env);
      const qnorm=String(question).trim().replace(/\s+/g," ");
      const hashBuf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("daily-science-agent-2026-12-21.56|"+qnorm));
      const qhash=[...new Uint8Array(hashBuf)].map(b=>b.toString(16).padStart(2,"0")).join("");
      const cached=await env.DB.prepare("SELECT reply FROM qa_cache WHERE hash=?").bind(qhash).first();
      if(cached){const sid=crypto.randomUUID();const cframes=parseMarkdownFrames(cached.reply);await env.DB.prepare("INSERT INTO jobs(session,question,status,reply,created_at,updated_at,frames) VALUES(?,?,?,?,?,?,?)").bind(sid,String(question),"done",cached.reply,Date.now(),Date.now(),JSON.stringify(cframes)).run();if(!relatedOnly)ctx.waitUntil(submitComparisons(env,ctx,sid,String(question)));const row2=await env.DB.prepare("SELECT frames FROM jobs WHERE session=?").bind(sid).first();let cframes2=cframes;try{cframes2=JSON.parse(row2.frames||"{}");}catch(e){}return json({job_id:sid,status:"done",cached:true,related_only:relatedOnly,frames:cframes2,frame_order:FRAME_ORDER,progress:progressOf(cframes2,"done")});}
      const active = await env.DB.prepare(
        "SELECT session FROM jobs WHERE status IN ('sent','acked','working') AND created_at > ?"
      ).bind(Date.now() - 60000).first();
      if (active) return json({ error: "busy: one job at a time" }, 429);
      const session = crypto.randomUUID();
      const identity = await identityFromSeed(env.ACP_CLIENT_SEED);
      const envelope = await buildChatEnvelope({
        identity, target: TARGET, session, text: String(question).slice(0, 2000),
      });
      const jp=/[\u3040-\u30ff\u3400-\u9fff]/.test(String(question));
      // First real block immediately, without waiting for mailbox
      // delivery (measured ~20s滞留 before the agent's first
      // envelope arrives): the hypothesis frame with the question
      // and what must be decided. The agent's hypothesis delta
      // replaces this block by key when it arrives.
      const qtext=String(question).trim().slice(0,500);
      const firstReply=relatedOnly
        ? "## Daily Science\n\n<!--block:related_searches-->\n"
          +(jp?"#### Related research, multi-stage (OpenAlex + Crossref) / 関連研究・多段収集（OpenAlex + Crossref）\n\n- 関連文献を調べています…"
              :"#### Related research, multi-stage (OpenAlex + Crossref) / 関連研究・多段収集（OpenAlex + Crossref）\n\n- Searching related research…")
          +"\n\nStatus: working"
        : "## Daily Science\n\n<!--block:hypothesis-->\n"
          +(jp?`### Testable hypothesis / 検証できる仮説\n\n${qtext}（学術的な問いに言い換えています）\n\n- 決めること: 何が変わるか / 何を測るか / 何と比較するか`
              :`### Testable hypothesis / 検証できる仮説\n\n${qtext} (rewriting as an academic question)\n\n- To decide: what varies / what is measured / what is compared`)
          +"\n\nStatus: working";
      const seedFrames=parseFrames(firstReply);
      await env.DB.prepare(
        "INSERT INTO jobs(session,question,status,reply,created_at,updated_at,frames) VALUES(?,?,?,?,?,?,?)"
      ).bind(session, String(question), "sent", firstReply, Date.now(), Date.now(), JSON.stringify(seedFrames)).run();
      // Submit in the background: the hypothesis frame is already
      // stored, so the client can poll immediately instead of
      // waiting for the mailbox submit round-trip.
      ctx.waitUntil((async () => {
        try {
          const res = await fetch(SUBMIT_URL, {
            method: "POST",
            headers: { "content-type": "application/json", "x-uagents-connection": "sync" },
            body: JSON.stringify(envelope),
          });
          if (!res.ok)
            await env.DB.prepare("UPDATE jobs SET status='error',reply=?,updated_at=? WHERE session=? AND status='sent'")
              .bind(`submit HTTP ${res.status}`, Date.now(), session).run();
        } catch (e) {
          await env.DB.prepare("UPDATE jobs SET status='error',reply=?,updated_at=? WHERE session=? AND status='sent'")
            .bind(`submit failed: ${e}`, Date.now(), session).run();
        }
      })());
      if (!relatedOnly) ctx.waitUntil(submitComparisons(env, ctx, session, String(question)));
      const seedRow=await env.DB.prepare("SELECT frames FROM jobs WHERE session=?").bind(session).first();
      let seedFrames2=seedFrames;try{seedFrames2=JSON.parse(seedRow.frames||"{}");}catch(e){}
      return json({ job_id: session, status: "sent", related_only: relatedOnly, frames: seedFrames2, frame_order: FRAME_ORDER, progress: progressOf(seedFrames2,"sent") });
    }

    if (url.pathname === "/api/evaluate-best" && request.method === "POST") {
      // Pick-the-best evaluation, UI right under the input.
      const body = await request.json().catch(() => ({}));
      const best = String(body.best || "");
      if (!["daily-science","scholarmatch","deepresearcher"].includes(best))
        return json({ error: "unknown best" }, 400);
      await ensureSchema(env);
      await env.DB.prepare(
        "INSERT INTO best_votes(id,job_id,best,comment,created_at) VALUES(?,?,?,?,?)"
      ).bind(crypto.randomUUID(), String(body.job_id || "").slice(0, 80),
             best, String(body.comment || "").slice(0, 1000),
             Date.now()).run();
      return json({ ok: true });
    }

    if (url.pathname === "/api/evaluate" && request.method === "POST") {
      // Evaluation + free-text form per tab (Daily Science /
      // ScholarMatch / DeepResearcher). Stored in D1 only; not
      // shown publicly.
      const body = await request.json().catch(() => ({}));
      const agentName = String(body.agent || "");
      const rating = Number(body.rating);
      if (!["daily-science","scholarmatch","deepresearcher"].includes(agentName))
        return json({ error: "unknown agent" }, 400);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5)
        return json({ error: "rating must be 1-5" }, 400);
      await ensureSchema(env);
      await env.DB.prepare(
        "INSERT INTO evaluations(id,job_id,agent,rating,comment,created_at) VALUES(?,?,?,?,?,?)"
      ).bind(crypto.randomUUID(), String(body.job_id || "").slice(0, 80),
             agentName, rating, String(body.comment || "").slice(0, 1000),
             Date.now()).run();
      return json({ ok: true });
    }

    if (url.pathname.startsWith("/api/jobs/") && request.method === "GET") {
      await ensureSchema(env);
      const id = url.pathname.slice("/api/jobs/".length);
      const row = await env.DB.prepare("SELECT status,reply,frames FROM jobs WHERE session=?").bind(id).first();
      if (!row) return json({ error: "not found" }, 404);
      let frames={};
      try{frames=JSON.parse(row.frames||"{}");}catch(e){}
      if(!Object.keys(frames).length) frames=parseFrames(row.reply);
      if(row.status==="done") frames={...frames,...parseMarkdownFrames(row.reply)};
      return json({status:row.status,reply:row.reply,frames,
        frame_order:FRAME_ORDER,progress:progressOf(frames,row.status)});
    }

    if (url.pathname === "/acp/direct" && request.method === "POST") {
      // Direct block delivery from the hosted agent over HTTPS,
      // bypassing outbound Agentverse endpoint resolution/proxy
      // (measured ~18s before the first envelope left the agent,
      // while inbound submit arrived in ~1.3s). The session UUID
      // is unguessable and must match an active job; ACP delivery
      // of the same blocks merges idempotently by key.
      const body = await request.json().catch(() => null);
      if (!body?.session || typeof body.text !== "string")
        return json({ error: "session and text required" }, 400);
      await ensureSchema(env);
      const row = await env.DB.prepare("SELECT status FROM jobs WHERE session=?").bind(body.session).first();
      if (!row) return json({ error: "unknown session" }, 404);
      await applyReply(env, body.session, body.text);
      return json({ ok: true });
    }

    if (url.pathname === "/acp/inbox" && request.method === "POST") {
      const envelope = await request.json().catch(() => null);
      const compInfo=COMPARISON_AGENTS.find(a=>a.address===(envelope&&envelope.sender));
      if (!envelope || (envelope.sender !== TARGET && !compInfo)) return json({ error: "unknown sender" }, 403);
      if (!(await verifyEnvelope(envelope))) return json({ error: "bad signature" }, 403);
      await ensureSchema(env);
      if (envelope.schema_digest === ACK_SCHEMA_DIGEST) {
        if (compInfo) {
          const row=await env.DB.prepare(
            "SELECT job_id,texts,created_at FROM comparison_sessions WHERE session=?")
            .bind(envelope.session).first();
          if (row) {
            let texts=[];try{texts=JSON.parse(row.texts||"[]");}catch(e){}
            if (!texts.length) {
              const job=await env.DB.prepare(
                "SELECT question FROM jobs WHERE session=?").bind(row.job_id).first();
              const jp=/[\u3040-\u30ff\u3400-\u9fff]/.test(job?.question||"");
              await routeFrame(env,row.job_id,compInfo.key,
                comparisonBlock(compInfo,[],jp,null)
                +"\n\n- Acknowledged / 受信確認");
            }
          }
        }
        await env.DB.prepare("UPDATE jobs SET status='acked',updated_at=? WHERE session=? AND status='sent'")
          .bind(Date.now(), envelope.session).run();
      } else if (envelope.schema_digest === CHAT_SCHEMA_DIGEST) {
        const payload = decodePayload(envelope);
        const text = (payload?.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
        if (compInfo) {
          const row=await env.DB.prepare(
            "SELECT job_id,texts,created_at FROM comparison_sessions WHERE session=?")
            .bind(envelope.session).first();
          if (row && text.trim()) {
            let texts=[];try{texts=JSON.parse(row.texts||"[]");}catch(e){}
            if (!texts.includes(text)) texts.push(text.slice(0,6000));
            await env.DB.prepare(
              "UPDATE comparison_sessions SET texts=? WHERE session=?")
              .bind(JSON.stringify(texts),envelope.session).run();
            const job=await env.DB.prepare(
              "SELECT question FROM jobs WHERE session=?").bind(row.job_id).first();
            const jp=/[\u3040-\u30ff\u3400-\u9fff]/.test(job?.question||"");
            await routeFrame(env,row.job_id,compInfo.key,
              comparisonBlock(compInfo,texts,jp,(Date.now()-row.created_at)/1000));
          }
        } else {
          await applyReply(env, envelope.session, text);
        }
      }
      return json({ ok: true });
    }

    return json({ error: "not found" }, 404);
  },
};
