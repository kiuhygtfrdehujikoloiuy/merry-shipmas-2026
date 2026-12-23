// Daily Science staged UI (top page; /v1.1 alias). Ask is routed via ACP to the Agentverse agent.
// Script-driven deterministic workflow; judge only classifies/decomposes/flags.
// No secrets in code: OpenAlex key, if placed by the user as Worker secret
// OPENALEX_API_KEY, is read from env; otherwise keyless OpenAlex is used.
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });

const EXPECTED_AGENT_BUILD = "daily-science-agent-2026-12-21.56";

// ---------- deterministic judge (bounded judgements only) ----------
const STOP = new Set("does do is are the a an for to of in on and or what how can i my it this that with than improve improves affect effect".split(" "));
function keywords(text, limit = 8) {
  const words = String(text || "").match(/[A-Za-z][A-Za-z0-9-]*|[぀-ヿ㐀-鿿]{2,}/g) || [];
  const out = [];
  for (const w of words) if (!STOP.has(w.toLowerCase()) && !out.some(x => x.toLowerCase() === w.toLowerCase())) out.push(w);
  return out.slice(0, limit);
}
function classifyTopic(question, priorQuestions) {
  if (!priorQuestions.length) return { new_topic: true, reason: "no prior session" };
  const q = new Set(keywords(question).map(s => s.toLowerCase()));
  const prior = new Set(priorQuestions.flatMap(p => keywords(p).map(s => s.toLowerCase())));
  const overlap = [...q].filter(x => prior.has(x)).length / Math.max(1, q.size);
  return { new_topic: overlap < 0.34, reason: "keyword overlap " + overlap.toFixed(2) + " with prior session" };
}
function decompose(question) {
  const kw = keywords(question);
  const topic = kw.slice(0, 4).join(" ") || question.slice(0, 60);
  return {
    framework: "PICO",
    framework_fields: {
      "P (participants)": "people like the asker / study population to be specified",
      "I (intervention/exposure)": kw[0] || topic,
      "C (comparison)": "no intervention / usual condition",
      "O (outcome)": kw.length > 1 ? kw[kw.length - 1] : "measured outcome",
    },
    glossary: kw.slice(0, 5).map(k => ({ term: k, definition: "key term in the question; operational definition to be fixed before data collection" })),
    variables: {
      independent: [kw[0] || topic],
      dependent: [kw.length > 1 ? kw[kw.length - 1] : "outcome"],
      extraneous: ["baseline state", "time of day", "expectation / placebo", "measurement reactivity"],
    },
    propositions: [
      { id: "P1", text: topic + " changes the outcome compared with the comparison condition", concept_blocks: kw.slice(0, 3).map(k => [k]).length ? kw.slice(0, 3).map(k => [k]) : [[topic]] },
      { id: "P2", text: "the effect of " + topic + " depends on dose, timing, or population", concept_blocks: [...kw.slice(0, 3).map(k => [k]), ["dose", "timing", "duration"]] },
      { id: "P3", text: "apparent effects of " + topic + " may be explained by confounding or measurement bias", concept_blocks: [...kw.slice(0, 3).map(k => [k]), ["bias", "confounding", "placebo"]] },
    ],
    reasoning: "Naive premise to check: the named cause acts directly and uniformly. Decompose into main effect (P1), moderators (P2), and rival explanations (P3) so each small proposition can be supported or criticised by literature.",
    analyses: [
      { question: "Does the outcome differ between conditions?", data_nature: "continuous outcome, two conditions" },
      { question: "Does the effect vary by dose/timing or subgroup?", data_nature: "continuous outcome with moderator" },
    ],
  };
}
function flagQuote(sentence) {
  const s = sentence.toLowerCase();
  const crit = ["no significant", "not significant", "no effect", "did not", "failed", "bias", "confound", "limitation", "however", "in contrast", "null"];
  const supp = ["improved", "increased", "reduced", "significant", "associated with", "benefit", "enhanced", "better", "effect"];
  if (crit.some(c => s.includes(c))) return "critique";
  if (supp.some(c => s.includes(c))) return "support";
  return "neutral";
}

// ---------- deterministic workflow helpers ----------
function sentences(text) {
  return String(text || "").trim().split(/(?<=[.!?。])\s+(?=[A-Z0-9"“])/).map(s => s.trim()).filter(s => s.length >= 40);
}
function verifyQuote(quote, source) {
  const norm = s => String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
  const idx = norm(source).indexOf(norm(quote));
  return idx;
}
function inclusion(work, blocks, minBlocks) {
  if (work.type === "dataset" || work.type === "paratext") return [false, "excluded type"];
  if (!work.abstract) return [false, "no abstract to read"];
  const text = (work.title + " " + work.abstract).toLowerCase();
  let hits = 0; const ev = [];
  for (const block of blocks) {
    const found = block.filter(s => text.includes(s.toLowerCase()));
    if (found.length) { hits++; ev.push(found[0]); }
  }
  return [hits >= minBlocks, "concept blocks " + hits + "/" + blocks.length + " via " + ev.join(", ")];
}
const METHODS = [
  ["Welch t-test", "independent groups; roughly normal means", "report mean diff + 95% CI + effect size", "small n: use permutation check", ["two conditions", "continuous"]],
  ["Paired t-test / Wilcoxon", "paired observations; differences roughly symmetric", "within-person change; report median change too", "order effects must be counterbalanced", ["paired", "before", "within"]],
  ["ANCOVA / linear regression", "linearity; covariates pre-registered", "adjust baseline; check residuals", "do not adjust post-treatment variables", ["moderator", "covariate", "continuous"]],
  ["Mixed-effects model", "repeated measures; random intercepts identifiable", "person-level random effect; report ICC", "few clusters: simplify random structure", ["repeated", "moderator", "subgroup"]],
  ["Mann-Whitney / permutation", "exchangeability under null", "rank/permutation p + Hodges-Lehmann estimate", "ties and small n widen intervals", ["small", "ordinal", "continuous"]],
  ["Chi-square / logistic regression", "expected counts adequate / logit linear", "odds ratio + risk difference", "rare events: Firth correction", ["binary", "proportion"]],
];
function methodsTable(analysis) {
  const nature = analysis.data_nature.toLowerCase();
  const rows = METHODS.map(([name, a, p, c, fits]) => [fits.filter(f => nature.includes(f)).length, name, a, p, c])
    .sort((x, y) => y[0] - x[0]).slice(0, 4);
  const lines = ["### Analysis: " + analysis.question, "Data nature: " + analysis.data_nature, "",
    "| Method | Assumptions / prerequisites | Practical handling | Concession range (sample/focus) | Recommendation |",
    "|---|---|---|---|---|"];
  rows.forEach(([score, name, a, p, c], i) => {
    const rec = i === 0 && score ? "★★★ recommended" : score ? "★★ candidate" : "★ only if data change";
    lines.push("| " + [name, a, p, c, rec].join(" | ") + " |");
  });
  lines.push("", "Bias handling: pre-register outcome and analysis (selection), blind outcome assessment where possible (measurement), adjust only pre-treatment confounders (confounding), report attrition and missing-data reasons as limitations.");
  return lines.join("\n");
}
function mermaidGraph(decomp) {
  const lines = ["```mermaid", "flowchart LR"];
  const ind = decomp.variables.independent, dep = decomp.variables.dependent, ext = decomp.variables.extraneous;
  ind.forEach((v, i) => lines.push('  IV' + i + '["' + v + ' (independent)"]'));
  dep.forEach((v, i) => lines.push('  DV' + i + '["' + v + ' (dependent)"]'));
  ext.forEach((v, i) => lines.push('  EX' + i + '["' + v + ' (extraneous)"]'));
  ind.forEach((_, i) => dep.forEach((_, j) => lines.push('  IV' + i + ' -->|"hypothesised effect (theory to check)"| DV' + j)));
  ext.forEach((_, i) => dep.forEach((_, j) => lines.push('  EX' + i + ' -.->|"rival explanation / confounding"| DV' + j)));
  lines.push("```");
  return lines.join("\n");
}
function abstractText(inv) {
  if (!inv) return "";
  const words = [];
  for (const [w, positions] of Object.entries(inv)) for (const p of positions) words[p] = w;
  return words.filter(Boolean).join(" ");
}
async function searchOpenAlex(env, query) {
  const params = new URLSearchParams({
    search: query, filter: "has_fulltext:true", "per-page": "5",
    select: "id,display_name,publication_year,cited_by_count,doi,type,abstract_inverted_index,has_fulltext,open_access,best_oa_location",
  });
  const headers = { "User-Agent": "DailyScience/1.1 (Merry Shipmas)", Accept: "application/json" };
  if (env.OPENALEX_API_KEY) headers.Authorization = "Bearer " + env.OPENALEX_API_KEY;
  const res = await fetch("https://api.openalex.org/works?" + params, { headers });
  if (!res.ok) return crossrefFallback(query, "OpenAlex HTTP " + res.status);
  const data = await res.json();
  const works = (data.results || []).map(w => ({
    id: w.id, title: w.display_name || "", year: w.publication_year,
    cited_by: w.cited_by_count, doi: w.doi || "", type: w.type || "",
    abstract: abstractText(w.abstract_inverted_index),
    has_fulltext: !!w.has_fulltext,
    oa_url: (w.open_access && w.open_access.oa_url) || (w.best_oa_location && (w.best_oa_location.pdf_url || w.best_oa_location.landing_page_url)) || "",
  }));
  return { works, meta: { count: data.meta && data.meta.count, cost_usd: data.meta && data.meta.cost_usd } };
}
async function crossrefFallback(query, note) {
  // Keyless OpenAlex budget is shared by IP and often exhausted (429).
  // Crossref fallback keeps v1.1 functional until the user places
  // OPENALEX_API_KEY in Worker secrets. Abstracts only where Crossref has them.
  const params = new URLSearchParams({
    "query.bibliographic": query, rows: "5", filter: "type:journal-article",
    select: "DOI,title,abstract,URL,published,issued,is-referenced-by-count,type,link",
  });
  const res = await fetch("https://api.crossref.org/works?" + params,
    { headers: { "User-Agent": "DailyScience/1.1 (Merry Shipmas)", Accept: "application/json" } });
  if (!res.ok) throw new Error(note + "; Crossref HTTP " + res.status);
  const data = await res.json();
  const items = (data.message && data.message.items) || [];
  const works = items.map(w => {
    const dp = (w.published && w.published["date-parts"]) || (w.issued && w.issued["date-parts"]) || [];
    const link = (w.link || []).find(l => /pdf/i.test(l["content-type"] || "")) || (w.link || [])[0];
    return {
      id: w.URL || "", title: (w.title && w.title[0]) || "",
      year: dp[0] && dp[0][0], cited_by: w["is-referenced-by-count"],
      doi: w.DOI ? "https://doi.org/" + w.DOI : "", type: w.type || "",
      abstract: String(w.abstract || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
      has_fulltext: !!link, oa_url: (link && link.URL) || "",
    };
  }).filter(w => w.title);
  return { works, meta: { count: data.message && data.message["total-results"], cost_usd: 0, note: note + "; Crossref fallback" } };
}
async function fetchOaText(work) {
  const url = work.oa_url;
  if (!url) return ["", "no OA URL; abstract only"];
  if (/\.pdf($|\?)/i.test(url)) return ["", "PDF full text available but not parsed in Worker; abstract only"];
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetch(url, { headers: { "User-Agent": "DailyScience/1.1 (Merry Shipmas)" }, signal: ctrl.signal, redirect: "follow" });
    clearTimeout(timer);
    if (!res.ok) return ["", "OA fetch HTTP " + res.status + "; abstract only"];
    const ct = res.headers.get("content-type") || "";
    if (!/html|text/.test(ct)) return ["", "OA content type " + ct + " not parsed; abstract only"];
    const html = (await res.text()).slice(0, 400000);
    const text = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
    return text.length > 500 ? [text.slice(0, 60000), "HTML full text read"] : ["", "OA text too short; abstract only"];
  } catch (e) {
    return ["", "OA fetch failed (" + (e.name || e) + "); abstract only"];
  }
}
function assemble(question, topic, decomp, history, citations, includePrior) {
  const blocks = [];
  blocks.push("# Daily Science session (v1.1 temporary)\n\nQuestion: " + question +
    "\n\nNew topic (judge): " + topic.new_topic + " — " + topic.reason +
    "\nPrior context included: " + includePrior);
  blocks.push(["## Glossary", "", "| Term | Plain explanation |", "|---|---|",
    ...decomp.glossary.map(g => "| " + g.term + " | " + g.definition + " |")].join("\n"));
  const reason = ["## Reasoning and hypothesis structure (" + decomp.framework + ")", "", decomp.reasoning, ""];
  for (const [k, v] of Object.entries(decomp.framework_fields)) reason.push("- **" + k + "**: " + v);
  reason.push("", "Small propositions:");
  for (const p of decomp.propositions) reason.push("- **" + p.id + "**: " + p.text);
  reason.push("", mermaidGraph(decomp));
  blocks.push(reason.join("\n"));
  blocks.push(["## Data collection and analysis methods", "",
    ...decomp.analyses.map(a => methodsTable(a) + "\n")].join("\n"));
  blocks.push(["## Search history", "",
    "| Proposition | Query | Filter | Hits | Cost USD | Error |", "|---|---|---|---|---|---|",
    ...history.map(h => "| " + [h.proposition, h.query, "full-text available", h.count ?? "", h.cost_usd ?? "", h.error].join(" | ") + " |")].join("\n"));
  const cite = ["## Citation-source table (verbatim quotes, code-verified)", ""];
  for (const c of citations) {
    const w = c.work;
    cite.push("### [" + c.proposition + "] " + w.title + " (" + w.year + ")");
    cite.push("- Bibliographic: " + (w.doi || w.id) + " | type " + w.type + " | cited " + w.cited_by);
    cite.push("- Open access: " + (w.oa_url || "none found") + " | fulltext: " + c.fulltext_status);
    cite.push("- Inclusion: " + c.included + " (" + c.inclusion_reason + ")");
    for (const q of c.quotes) cite.push("- [" + q.flag + "] (" + q.source_kind + ') "' + q.text + '"');
    if (c.included && !c.quotes.length) cite.push("- (no verbatim sentence located by code; not used as evidence)");
    cite.push("");
  }
  blocks.push(cite.join("\n"));
  return blocks.join("\n\n---\n\n") + "\n";
}
function audit(md, citations) {
  const problems = [];
  const text = md.replace(/```[\s\S]*?```/g, "").replace(/https?:\/\/\S+/g, "");
  const found = text.match(/\b[a-z]+(?:_[a-z0-9]+)+[a-z0-9_]*\b/g);
  if (found) problems.push("snake_case in display: " + [...new Set(found)].slice(0, 5).join(", "));
  for (const c of citations) for (const q of c.quotes) if (q.verified_at < 0) problems.push("unverified quote displayed");
  for (const needed of ["## Glossary", "## Reasoning", "## Data collection", "## Search history", "## Citation-source"])
    if (!md.includes(needed)) problems.push("missing block " + needed);
  return problems;
}

// ---------- storage (D1, v1.1 tables only) ----------
async function ensureV11(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS v11_sessions(id TEXT PRIMARY KEY, title TEXT, created_at INTEGER)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS v11_versions(session_id TEXT, n INTEGER, question TEXT, md TEXT, audit TEXT, elapsed_s REAL, created_at INTEGER, PRIMARY KEY(session_id,n))").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS v11_jobs(id TEXT PRIMARY KEY, status TEXT, events TEXT, session_id TEXT, version INTEGER, error TEXT, elapsed_s REAL, created_at INTEGER)").run();
  await env.DB.prepare("DELETE FROM v11_versions WHERE session_id='demo'").run();
  await env.DB.prepare("DELETE FROM v11_sessions WHERE id='demo'").run();
}
async function runTurn(env, jobId, question, sessionId, includePrior) {
  const t0 = Date.now();
  const events = [];
  const progress = async ev => {
    events.push(ev);
    await env.DB.prepare("UPDATE v11_jobs SET events=? WHERE id=?").bind(JSON.stringify(events), jobId).run();
  };
  try {
    await progress({ stage: "intake", message: "judging topic" });
    const priorRows = sessionId
      ? (await env.DB.prepare("SELECT question FROM v11_versions WHERE session_id=? ORDER BY n").bind(sessionId).all()).results
      : [];
    const topic = classifyTopic(question, priorRows.map(r => r.question));
    await progress({ stage: "decompose", message: "decomposing into propositions" });
    const decomp = decompose(question);
    const history = [], citations = [];
    let total = 0;
    for (const prop of decomp.propositions) {
      const query = prop.concept_blocks.map(b => b[0]).filter(Boolean).join(" ");
      await progress({ stage: "search", proposition: prop.id, query });
      let works = [], meta = {}, err = "";
      try { ({ works, meta } = await searchOpenAlex(env, query)); }
      catch (e) { err = String(e.message || e); }
      history.push({ proposition: prop.id, query, count: meta.count, cost_usd: meta.cost_usd, error: err || meta.note || "" });
      for (const work of works) {
        total++;
        const [ok, why] = inclusion(work, prop.concept_blocks, Math.min(2, prop.concept_blocks.length));
        const entry = { proposition: prop.id, work, included: ok, inclusion_reason: why, quotes: [], fulltext_status: "not fetched" };
        if (ok) {
          let fulltext = "", status = "abstract only";
          if (work.has_fulltext) [fulltext, status] = await fetchOaText(work);
          entry.fulltext_status = status;
          const source = work.abstract + (fulltext ? "\n" + fulltext : "");
          const kw = prop.concept_blocks.flat().map(s => s.toLowerCase());
          for (const sent of sentences(source)) {
            if (!kw.some(k => sent.toLowerCase().includes(k))) continue;
            const idx = verifyQuote(sent, source);
            if (idx < 0) continue;
            entry.quotes.push({ text: sent, flag: flagQuote(sent), verified_at: idx,
              source_kind: fulltext && fulltext.includes(sent) ? "fulltext" : "abstract" });
            if (entry.quotes.length >= 3) break;
          }
        }
        citations.push(entry);
        await progress({ stage: "paper", proposition: prop.id, paper: work.title, included: ok, quotes: entry.quotes.length, papers_done: total });
      }
    }
    await progress({ stage: "methods", message: "building methods tables" });
    const md = assemble(question, topic, decomp, history, citations, includePrior);
    const problems = audit(md, citations);
    const elapsed = Math.round((Date.now() - t0) / 10) / 100;
    let sid = sessionId;
    if (!sid || (topic.new_topic && !includePrior)) {
      sid = "s" + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
      await env.DB.prepare("INSERT INTO v11_sessions(id,title,created_at) VALUES(?,?,?)")
        .bind(sid, question.slice(0, 80), Date.now()).run();
    }
    const row = await env.DB.prepare("SELECT COALESCE(MAX(n),0) AS m FROM v11_versions WHERE session_id=?").bind(sid).first();
    const n = (row ? row.m : 0) + 1;
    await env.DB.prepare("INSERT INTO v11_versions(session_id,n,question,md,audit,elapsed_s,created_at) VALUES(?,?,?,?,?,?,?)")
      .bind(sid, n, question, md, JSON.stringify(problems), elapsed, Date.now()).run();
    await progress({ stage: "done", papers: total, audit: problems });
    await env.DB.prepare("UPDATE v11_jobs SET status='done',session_id=?,version=?,elapsed_s=? WHERE id=?")
      .bind(sid, n, elapsed, jobId).run();
  } catch (e) {
    await env.DB.prepare("UPDATE v11_jobs SET status='error',error=? WHERE id=?")
      .bind(String(e.message || e), jobId).run();
  }
}

// ---------- page ----------
const PAGE_V11 = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Daily Science</title>
<style>
*{box-sizing:border-box}body{font-family:system-ui,sans-serif;margin:0 auto;max-width:1240px;padding:24px 16px 60px;color:#17202a;line-height:1.6}
h1{font-size:22px;margin:0}header p{color:#5b6b7c;font-size:13px;margin:4px 0 16px}
.row{display:flex;gap:8px}textarea{flex:1;font-size:16px;padding:10px 12px;border:1px solid #b9c6d6;border-radius:8px;resize:vertical}
button{cursor:pointer;border:1px solid #9db6d4;background:#eaf2ff;border-radius:8px;padding:8px 16px}
label{font-size:13px;color:#5b6b7c;margin-right:14px}
.result{border-top:1px solid #d8dee6;margin-top:24px;padding-top:8px}
.q{font-weight:700}.meta{color:#5b6b7c;font-size:13px}
table{border-collapse:collapse;font-size:13px;display:block;overflow-x:auto}
td,th{border:1px solid #d8dee6;padding:5px 7px;text-align:left;vertical-align:top}
pre{background:#eef2f7;padding:10px;overflow:auto;border-radius:8px;font-size:12px}
#progress{color:#5b6b7c;font-size:13px;margin-top:10px}
.bar{height:8px;background:#e8e8e3;border-radius:4px;overflow:hidden;margin:10px 0 4px}
.bar>div{height:100%;width:0;background:#6b5ce7;transition:width .4s}
/* Code-editor panes: one column by default; two columns only
   on wide screens, where wide panes span both columns */
.panes{display:grid;grid-template-columns:1fr;gap:10px;margin-top:10px}
@media(min-width:1000px){.panes{grid-template-columns:1fr 1fr}}
/* Figures and tables: click to open an enlarged carousel */
.mermaid,table{cursor:zoom-in}
.carousel-overlay{position:fixed;inset:0;background:rgba(10,14,20,.88);display:none;z-index:50;align-items:center;justify-content:center}
.carousel-overlay.open{display:flex}
.carousel-stage{background:#fff;border-radius:10px;max-width:94vw;max-height:88vh;overflow:auto;padding:20px 24px}
.carousel-stage svg{width:100%;height:auto;max-height:78vh}
.carousel-stage table{display:table;width:max-content;min-width:70vw;font-size:16px;cursor:default}
.carousel-btn{position:absolute;top:50%;transform:translateY(-50%);font-size:28px;line-height:1;padding:10px 16px;border-radius:999px;background:rgba(255,255,255,.92)}
.carousel-prev{left:14px}.carousel-next{right:14px}
.carousel-close{position:absolute;top:14px;right:14px;font-size:20px;border-radius:999px;background:rgba(255,255,255,.92)}
.carousel-count{position:absolute;bottom:16px;left:50%;transform:translateX(-50%);color:#fff;font-size:14px;font-family:ui-monospace,Menlo,Consolas,monospace}
.frame{border:1px solid #c9d3df;border-radius:6px;overflow:hidden;background:#fff;min-width:0}
.frame.wide{grid-column:1/-1}
.frame .tabbar{display:flex;background:#eef1f5;border-bottom:1px solid #c9d3df}
.frame .tab{display:flex;align-items:center;gap:7px;background:#fff;border-right:1px solid #c9d3df;border-top:2px solid #b9c6d6;padding:5px 12px;font-size:13px;font-family:ui-monospace,Menlo,Consolas,monospace;color:#40536a;line-height:1.35}
.frame.filled .tab{border-top-color:#6b5ce7;color:#17202a}
.frame .dot{width:8px;height:8px;border-radius:50%;background:#d9a400;flex:none;animation:pulse 1.2s infinite}
.frame.filled .dot{background:#2e9e5b;animation:none}
@keyframes pulse{50%{opacity:.25}}
.frame .body{padding:4px 14px 10px;overflow-x:auto}
.frame .wait{color:#8a97a5;font-size:13px;font-family:ui-monospace,Menlo,Consolas,monospace}
/* Agent tabs: Daily Science / ScholarMatch / DeepResearcher,
   all filling simultaneously; dot turns green when filled */
.tabs{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}
.tab-btn{display:flex;align-items:center;gap:7px;background:#eef1f5;border:1px solid #c9d3df;border-bottom:none;border-radius:8px 8px 0 0;padding:7px 14px;font-size:14px}
.tab-btn.active{background:#fff;border-top:3px solid #6b5ce7;font-weight:700}
.tab-btn .dot{width:8px;height:8px;border-radius:50%;background:#d9a400;flex:none;animation:pulse 1.2s infinite}
.tab-btn.filled .dot{background:#2e9e5b;animation:none}
.tab-btn .timer{color:#667;font-size:12px;font-variant-numeric:tabular-nums}
.tab-btn.our{background:#ece7ff;border-color:#6b5ce7;color:#2d1b69}
.tab-btn.our.active{background:#f6f3ff;border-top:3px solid #6b5ce7}
.tab-btn .our-badge{background:#6b5ce7;color:#fff;border-radius:999px;padding:1px 8px;font-size:11px;font-weight:700}
.tab-btn.comparison{background:#f1f3f5;color:#52606d}
.tab-btn.comparison.active{border-top:3px solid #8a97a5}
.tab-panel[data-panel="main"] .frame{border-color:#6b5ce7;background:#fbf9ff;box-shadow:inset 3px 0 0 #6b5ce7}
.tab-panel[data-panel="main"] .frame .tabbar{background:#ece7ff;border-bottom-color:#c9bfff}
.tab-panel[data-panel="main"] .frame .tab{background:#f6f3ff;border-right-color:#c9bfff;border-top-color:#b7a6ff;color:#2d1b69}
.tab-panel[data-panel="main"] .frame.filled .tab{border-top-color:#6b5ce7}
.tab-panel[data-panel="scholarmatch"] .frame{border-color:#7fb3ad;background:#f7fbfa;box-shadow:inset 3px 0 0 #2f7f76}
.tab-panel[data-panel="scholarmatch"] .frame .tabbar{background:#e3f0ee;border-bottom-color:#bcd8d3}
.tab-panel[data-panel="scholarmatch"] .frame.filled .tab{border-top-color:#2f7f76}
.tab-panel[data-panel="deepresearcher"] .frame{border-color:#d3b06a;background:#fffaf0;box-shadow:inset 3px 0 0 #b07d1e}
.tab-panel[data-panel="deepresearcher"] .frame .tabbar{background:#f5ead2;border-bottom-color:#e4d2a8}
.tab-panel[data-panel="deepresearcher"] .frame.filled .tab{border-top-color:#b07d1e}
.tab-panel{display:none;border-top:1px solid #c9d3df;padding-top:4px}
.tab-panel.active{display:block}
.eval{border:1px solid #c9d3df;border-radius:6px;padding:10px 14px;margin-top:10px;background:#fbfcfe}
.eval .rate button{padding:4px 10px;margin-right:4px}
.eval .rate button.sel{background:#6b5ce7;color:#fff}
.eval textarea{width:100%;margin-top:8px;font-size:14px}
#best-eval{display:none;border:1px solid #c9d3df;border-radius:8px;padding:8px 12px;margin:8px 0;background:#f7f9fc}
#best-eval .best-btn{margin:2px}
#best-eval .best-btn.sel{background:#6b5ce7;color:#fff;border-color:#6b5ce7}
#best-eval input[type=text]{flex:1;font-size:14px;padding:6px 8px;border:1px solid #b9c6d6;border-radius:6px}
.eval .meta{margin-top:6px}
.warn{background:#fff3cd;border:1px solid #d9a400;border-radius:8px;padding:10px;margin:10px 0}
</style><script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script></head>
<body>
<header><h1>Daily Science</h1>
<p>Ask a question, get a testable plan. <a href="https://asi1.ai/ai/dailyscience-shipmas">ASI:One</a> · <a href="/changelog">Version history</a></p></header>
<div class="row"><textarea id="q" rows="2" placeholder="気になることを、そのまま聞いてみよう / Ask a daily question…"></textarea><button id="ask">Ask</button></div>
<div id="best-eval"><span>一番良かったのは？ / Which answer was best?</span>
<button type="button" class="best-btn" data-best="daily-science">Daily Science (Our Agent)</button><button type="button" class="best-btn" data-best="scholarmatch">ScholarMatch</button><button type="button" class="best-btn" data-best="deepresearcher">DeepResearcher</button>
<div class="row" style="margin-top:6px"><input type="text" id="best-comment" maxlength="1000" placeholder="自由記述（任意） / Free comment (optional)"><button type="button" id="best-send">評価を送る / Send</button><span class="meta" id="best-status"></span></div></div>
<p><label><input type="checkbox" id="includePrior"> Follow-up (include prior result)</label>
<label><input type="checkbox" id="newQuestion"> New question</label></p>
<div id="progress"></div>
<main id="results"></main>
<script>
var esc=function(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});};
function mdBlock(md){
  var inline=function(t){return esc(t).replace(/\\[([^\\]]+)\\]\\((https:\\/\\/[^)\\s]+)\\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/\\*\\*(.+?)\\*\\*/g,"<b>$1</b>").replace(/\`([^\`]+)\`/g,"<code>$1</code>");};
  var lines=md.split("\\n"),html="",i=0;
  while(i<lines.length){
    var line=lines[i];
    if(line.indexOf("\`\`\`")===0){
      var buf=[];i++;
      while(i<lines.length&&lines[i].indexOf("\`\`\`")!==0)buf.push(lines[i++]);
      i++;html+='<div class=mermaid>'+esc(buf.join('\\n'))+'</div>';
    }else if(line.indexOf("|")===0){
      var rows=[];while(i<lines.length&&lines[i].indexOf("|")===0)rows.push(lines[i++]);
      var cells=function(r){return r.split("|").slice(1,-1).map(function(c){return c.trim();});};
      html+="<table>"+rows.filter(function(_,j){return j!==1;}).map(function(r,j){
        return "<tr>"+cells(r).map(function(c){return "<"+(j===0?"th":"td")+">"+esc(c)+"</"+(j===0?"th":"td")+">";}).join("")+"</tr>";}).join("")+"</table>";
    }else if(/^#{1,4} /.test(line)){
      var level=Math.min(4,line.match(/^#+/)[0].length+1);
      html+="<h"+level+">"+esc(line.replace(/^#+ /,""))+"</h"+level+">";i++;
    }else if(/^\\s*- /.test(line)){
      var items=[];while(i<lines.length&&/^\\s*- /.test(lines[i]))items.push(lines[i++].replace(/^\\s*- /,""));
      html+="<ul>"+items.map(function(t){return "<li>"+inline(t)+"</li>";}).join("")+"</ul>";
    }else if(/^\\d+[.)] /.test(line)){
      var nums=[];while(i<lines.length&&/^\\d+[.)] /.test(lines[i]))nums.push(lines[i++].replace(/^\\d+[.)] /,""));
      html+="<ol>"+nums.map(function(t){return "<li>"+inline(t)+"</li>";}).join("")+"</ol>";
    }else if(line.trim()==="---"){html+="<hr>";i++;
    }else if(line.trim()){
      html+="<p>"+inline(line)+"</p>";i++;
    }else i++;
  }
  return html;
}

// Figure/table carousel: click any diagram or table to enlarge
// it; prev/next (buttons or arrow keys) cycle through every
// figure and table in the same result, Esc or backdrop closes.
var carouselItems=[],carouselIndex=0,carouselOverlay=null;
function carouselShow(){
  var stage=carouselOverlay.querySelector(".carousel-stage");
  stage.innerHTML="";
  if(carouselItems[carouselIndex])stage.appendChild(carouselItems[carouselIndex].cloneNode(true));
  carouselOverlay.querySelector(".carousel-count").textContent=
    (carouselIndex+1)+" / "+carouselItems.length;
  var many=carouselItems.length>1;
  carouselOverlay.querySelector(".carousel-prev").style.display=many?"":"none";
  carouselOverlay.querySelector(".carousel-next").style.display=many?"":"none";
}
function carouselMove(step){
  if(!carouselItems.length)return;
  carouselIndex=(carouselIndex+step+carouselItems.length)%carouselItems.length;
  carouselShow();
}
function carouselOpen(el){
  var scope=el.closest(".result")||document;
  carouselItems=[].slice.call(scope.querySelectorAll(".mermaid,table"))
    .filter(function(n){return n.textContent.trim();});
  carouselIndex=Math.max(0,carouselItems.indexOf(el));
  if(!carouselOverlay){
    carouselOverlay=document.createElement("div");
    carouselOverlay.className="carousel-overlay";
    carouselOverlay.innerHTML='<button class="carousel-btn carousel-prev" aria-label="Previous figure">&#8249;</button>'
      +'<div class="carousel-stage"></div>'
      +'<button class="carousel-btn carousel-next" aria-label="Next figure">&#8250;</button>'
      +'<button class="carousel-close" aria-label="Close">&#10005;</button>'
      +'<div class="carousel-count"></div>';
    document.body.appendChild(carouselOverlay);
    carouselOverlay.querySelector(".carousel-prev").onclick=function(e){e.stopPropagation();carouselMove(-1);};
    carouselOverlay.querySelector(".carousel-next").onclick=function(e){e.stopPropagation();carouselMove(1);};
    carouselOverlay.querySelector(".carousel-close").onclick=function(){carouselOverlay.classList.remove("open");};
    carouselOverlay.onclick=function(e){if(e.target===carouselOverlay)carouselOverlay.classList.remove("open");};
    document.addEventListener("keydown",function(e){
      if(!carouselOverlay.classList.contains("open"))return;
      if(e.key==="Escape")carouselOverlay.classList.remove("open");
      else if(e.key==="ArrowLeft")carouselMove(-1);
      else if(e.key==="ArrowRight")carouselMove(1);});
  }
  carouselOverlay.classList.add("open");
  carouselShow();
}
function enhance(root){
  root.querySelectorAll("table tr").forEach(function(tr){var c=tr.children[1];
    if(c&&(c.textContent.trim()==="適"||c.textContent.trim()==="否")){
      c.style.cursor="pointer";c.title="クリックで適否切替";
      c.onclick=function(){c.textContent=c.textContent.trim()==="適"?"否":"適";};}});
  root.querySelectorAll(".mermaid,table").forEach(function(el){
    if(el.dataset.carouselBound)return;el.dataset.carouselBound="1";
    el.title="クリックで拡大 / Click to enlarge";
    el.onclick=function(){carouselOpen(el);};});
  if(window.mermaid){mermaid.initialize({startOnLoad:false});
    mermaid.run({nodes:root.querySelectorAll(".mermaid")});}
}
var lastMd="";
function showResult(question,md,elapsed){
  var expected="daily-science-agent-2026-12-21.56";
  var m=String(md).match(/Build: ([A-Za-z0-9_.-]+)/);
  var build=m?m[1]:"missing",current=build===expected;
  if(current)lastMd=md;
  var sec=document.createElement("section");sec.className="result";
  sec.innerHTML='<p class="q">'+esc(question)+'</p><p class="meta">'+elapsed+'s · build '+esc(build)+'</p>'
    +(current?"":'<div class="warn">Stale agent reply (expected '+esc(expected)+').</div>')
    +'<button>Export .md</button><div class="body">'+mdBlock(md)+"</div>";
  sec.querySelector("button").onclick=function(){
    var a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([md],{type:"text/markdown"}));
    a.download="daily-science.md";a.click();};
  document.getElementById("results").prepend(sec);enhance(sec);
  sec.scrollIntoView({behavior:"smooth"});
}
// Block titles are bilingual, English first: the event audience
// is mostly English-speaking. Same titles as the agent Markdown.
var FRAME_DEFS=[
 ["hypothesis","Testable hypothesis / 検証できる仮説"],
 ["design","How to verify / decision rule / next 15 minutes — 検証のしかた・判定ルール・次の15分"],
 ["theories","Related theories / 関連する理論"],
 ["related_searches","Related-research searches / 関連研究の検索"],
 ["originality","Originality score / オリジナリティ・スコア"],
 ["related_card_1","Related paper 1 / 関連研究 1"],
 ["related_card_2","Related paper 2 / 関連研究 2"],
 ["related_card_3","Related paper 3 / 関連研究 3"],
 ["related_card_4","Related paper 4 / 関連研究 4"],
 ["related_card_5","Related paper 5 / 関連研究 5"],
 ["related_card_6","Related paper 6 / 関連研究 6"],
 ["graph","Variables and causal-graph candidates / 変数と因果グラフの候補"],
 ["measurement","Data to collect / 集めるデータ"],
 ["watch","Watch out / 注意"]];
// Other agents live in their own tabs, filling simultaneously.
var COMPARISON_DEFS=[
 ["scholarmatch","ScholarMatch (@scholarmatch)"],
 ["deepresearcher","DeepResearcher (@deepresearcher)"]];
var STAGE_LABEL={hypothesis:["仮説を考えています","Thinking of a hypothesis"],graph:["因果グラフを考えています","Drawing causal-graph candidates"],measurement:["測り方を比べています","Comparing measurements"],theories:["理論を確認しています","Checking theories"],design:["検証方法を決めています","Deciding the design"],watch:["注意点をまとめています","Collecting watch-outs"],related_searches:["関連研究を探しています","Searching related research"],related_cards:["論文を読んでいます","Reading papers"],done:["完了","Done"]};
document.getElementById("ask").onclick=async function(){
  var q=document.getElementById("q").value.trim();if(!q)return;
  var prior=document.getElementById("includePrior").checked&&!document.getElementById("newQuestion").checked;
  var sent=prior&&lastMd?q+"\\n\\nPrior context (excerpt):\\n"+lastMd.slice(0,1200):q;
  var box=document.getElementById("progress");box.textContent="sending…";
  var jp=/[぀-ヿ㐀-鿿]/.test(q);
  // Frames first: every frame exists before any data arrives;
  // the Worker routes each delta block into its frame and the
  // page fills frames in place. Progress bar shows stage count.
  var live=document.createElement("section");live.className="result";
  function frameHtml(f,wide){
    return '<div class="frame'+(wide?" wide":"")+'" data-frame="'+f[0]+'"><div class="tabbar"><span class="tab"><span class="dot"></span>'
      +esc(f[1])+'</span></div><div class="body"><p class="wait">'
      +(jp?"待っています…":"Waiting…")+'</p></div></div>';}
  function evalHtml(agentKey,label){
    return '<div class="eval" data-agent="'+agentKey+'"><b>'
      +(jp?"評価":"Evaluate")+" — "+esc(label)+'</b>'
      +'<div class="rate">'+[1,2,3,4,5].map(function(n){
        return '<button type="button" data-rate="'+n+'">'+n+'</button>';}).join("")
      +'<span class="meta"> '+(jp?"(1=悪い … 5=良い)":"(1=poor … 5=good)")+'</span></div>'
      +'<textarea rows="2" maxlength="1000" placeholder="'
      +(jp?"自由記述（任意）":"Free comment (optional)")+'"></textarea>'
      +'<p><button type="button" class="eval-send">'+(jp?"評価を送る":"Send evaluation")+'</button> '
      +'<span class="meta eval-status"></span></p></div>';}
  var WIDE={hypothesis:1,design:1,theories:1,related_searches:1,originality:1,watch:1};
  live.innerHTML='<p class="q">'+esc(q)+'</p>'
    +'<div class="bar"><div class="fill"></div></div>'
    +'<p class="meta stage">'+(jp?"考えています…":"Working…")+'</p>'
    +'<p><button type="button" class="related-btn" disabled>'+(jp?"関連文献を調べる":"Search related research")+'</button> <span class="meta related-status">'+(jp?"初期応答の後に実行できます":"Available after the first reply")+'</span></p>' 
    +'<div class="tabs">'
    +'<button type="button" class="tab-btn our active" data-tab="main"><span class="dot"></span>Daily Science <span class="our-badge">Our Agent / 私たちのagent</span> <span class="timer"></span></button>'
    +COMPARISON_DEFS.map(function(f){
      return '<button type="button" class="tab-btn comparison" data-tab="'+f[0]+'"><span class="dot"></span>'+esc(f[1])+' (comparison / 比較対象)</button>';}).join("")
    +'</div>'
    +'<div class="tab-panel active" data-panel="main"><div class="panes">'
    +FRAME_DEFS.map(function(f){return frameHtml(f,WIDE[f[0]]);}).join("")
    +'</div>'+'</div>'
    +COMPARISON_DEFS.map(function(f){
      return '<div class="tab-panel" data-panel="'+f[0]+'"><div class="panes">'
        +frameHtml([f[0],"Comparison: "+f[1]+" / 比較対象"],true)
        +'</div>'+'</div>';}).join("");
  live.querySelectorAll(".tab-btn").forEach(function(btn){
    btn.onclick=function(){
      live.querySelectorAll(".tab-btn").forEach(function(b){b.classList.toggle("active",b===btn);});
      live.querySelectorAll(".tab-panel").forEach(function(pn){
        pn.classList.toggle("active",pn.dataset.panel===btn.dataset.tab);});};});
  document.getElementById("results").prepend(live);
  live.scrollIntoView({behavior:"smooth"});
  var fillEl=live.querySelector(".fill"),stageEl=live.querySelector(".stage");
  var relatedBtn=live.querySelector(".related-btn"),relatedStatus=live.querySelector(".related-status");
  var exportMd="";
  var mainDoneElapsed=null;
  function tickTimers(elapsed){
    // Seconds are counted for Our Agent (Daily Science) only;
    // comparison agents get no timer.
    var btn=live.querySelector('[data-tab="main"]');
    if(mainDoneElapsed==null&&btn.classList.contains("filled"))mainDoneElapsed=elapsed;
    var t=btn.querySelector(".timer");
    if(t)t.textContent="("+(mainDoneElapsed!=null?mainDoneElapsed:elapsed)+"s)";}
  function applyFrames(frames,progress,elapsed){
    if(progress){fillEl.style.width=progress.percent+"%";
      var lab=STAGE_LABEL[progress.stage]||["",""];
      stageEl.textContent=(jp?lab[0]:lab[1])+" ("+progress.count+"/"+progress.total+" · "+elapsed+"s)";}
    if(!frames)return;
    FRAME_DEFS.concat(COMPARISON_DEFS).forEach(function(f){
      var key=f[0],text=frames[key];if(!text)return;
      var el=live.querySelector('[data-frame="'+key+'"]');
      if(!el||el.dataset.md===text)return;
      el.dataset.md=text;el.classList.add("filled");
      var body=text.replace(/^#{1,4} [^\\n]*\\n*/,"");
      el.querySelector(".body").innerHTML=mdBlock(body);enhance(el);
      var tabBtn=live.querySelector('[data-tab="'+key+'"]');
      if(tabBtn&&text.indexOf("Waiting for its reply")<0&&text.indexOf("返答を待っています")<0)tabBtn.classList.add("filled");});
  }
  var t0=Date.now(),res,turn;
  try{
    res=await fetch("/api/ask",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question:sent})});
    turn=await res.json();
  }catch(e){box.textContent="error: "+e;return;}
  if(!res.ok){box.textContent="error: "+(turn.error||res.status);return;}
  var bestBox=document.getElementById("best-eval");
  bestBox.style.display="block";
  var bestChoice="";
  bestBox.querySelectorAll(".best-btn").forEach(function(b){
    b.classList.remove("sel");
    b.onclick=function(){bestChoice=b.dataset.best;
      bestBox.querySelectorAll(".best-btn").forEach(function(x){
        x.classList.toggle("sel",x===b);});};});
  document.getElementById("best-status").textContent="";
  document.getElementById("best-send").onclick=async function(){
    var status=document.getElementById("best-status");
    if(!bestChoice){status.textContent=jp?"一番良いものを選んでください":"Choose the best one";return;}
    status.textContent=jp?"送信中…":"Sending…";
    try{
      var r=await fetch("/api/evaluate-best",{method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({job_id:turn.job_id,best:bestChoice,
          comment:document.getElementById("best-comment").value})});
      status.textContent=r.ok?(jp?"保存しました":"Saved"):(jp?"保存できませんでした":"Could not save");
    }catch(e){status.textContent=jp?"保存できませんでした":"Could not save";}};
  applyFrames(turn.frames,turn.progress,"0.0");
  relatedBtn.onclick=async function(){
    relatedBtn.disabled=true;
    relatedStatus.textContent=jp?"関連文献を調べています…":"Searching related research…";
    live.querySelectorAll(".frame").forEach(function(el){
      var k=el.dataset.frame;
      if((k.indexOf("related_card_")===0||k==="originality")&&!el.dataset.md)
        el.querySelector(".body").innerHTML="<p class='wait'>"+(jp?"調べています…":"Searching…")+"</p>";});
    var command=jp?"関連文献を調べる: "+q:"Search related research: "+q;
    var rt0=Date.now();
    try{
      var rr=await fetch("/api/ask",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({question:command,related_only:true})});
      var rturn=await rr.json();
      if(!rr.ok)throw new Error(rturn.error||rr.status);
      applyFrames(rturn.frames,null,"0.0");
      for(var ri=0;ri<360;ri++){
        if(ri>0)await new Promise(function(r){setTimeout(r,500);});
        var rjob=await (await fetch("/api/jobs/"+rturn.job_id)).json();
        var relapsed=((Date.now()-rt0)/1000).toFixed(1);
        applyFrames(rjob.frames,null,relapsed);
        relatedStatus.textContent=(jp?"関連文献を調べています… ":"Searching related research… ")+relapsed+"s";
        if(rjob.status==="done"){
          if(rjob.reply)exportMd=(exportMd?exportMd+String.fromCharCode(10,10)+"---"+String.fromCharCode(10,10):"")+rjob.reply;
          live.querySelectorAll(".frame").forEach(function(el){
            var k=el.dataset.frame;
            if((k.indexOf("related_card_")===0||k==="originality")&&!el.dataset.md)
              el.querySelector(".body").innerHTML="<p class='wait'>"+(jp?"該当なし":"No data")+"</p>";});
          relatedBtn.textContent=jp?"関連文献を調べました":"Related research searched";
          relatedStatus.textContent=(jp?"完了 ":"Done ")+relapsed+"s";
          return;
        }
        if(rjob.status==="error")throw new Error("related search failed");
      }
      throw new Error("timeout");
    }catch(e){
      relatedBtn.disabled=false;
      relatedStatus.textContent=(jp?"実行できませんでした: ":"Could not run: ")+e.message;
    }
  };
  var finished=false;
  for(var i=0;i<700;i++){
    if(i>0)await new Promise(function(r){setTimeout(r,250);});
    var job=await (await fetch("/api/jobs/"+turn.job_id)).json();
    var rawElapsed=((Date.now()-t0)/1000).toFixed(1);
    // Progress seconds belong to Our Agent only: once it is done
    // the count freezes, even while comparison tabs still fill.
    var elapsed=mainDoneElapsed!=null?mainDoneElapsed:rawElapsed;
    if(job.status==="done"||job.status==="error"){
      if(mainDoneElapsed==null)mainDoneElapsed=rawElapsed;
      elapsed=mainDoneElapsed;}
    box.textContent=finished?job.status:("agent "+job.status+"… "+elapsed+"s");
    applyFrames(job.frames,job.progress,elapsed);tickTimers(elapsed);
    if(job.status==="done"||job.status==="error"){
      // Frames are fixed: never removed or hidden. Data is
      // placed into a frame and stays there; a frame with no
      // data at completion says so in place. Comparison tabs
      // fill in the background after the main reply (outbound
      // dispatch to other hosted agents only runs once the
      // agent handler returns), so polling continues until
      // both comparison frames land or 150s pass.
      if(!finished){
        finished=true;
        if(job.reply&&job.reply.indexOf("Build: daily-science-agent-2026-12-21.56")>=0){lastMd=job.reply;exportMd=job.reply;}
        if(job.status==="done"){relatedBtn.disabled=false;
          relatedStatus.textContent=jp?"初期応答には含まれていません":"Not included in the first reply";}
        var btn=document.createElement("button");btn.textContent="Export .md";
        btn.onclick=function(){var a=document.createElement("a");
          a.href=URL.createObjectURL(new Blob([exportMd||job.reply||""],{type:"text/markdown"}));
          a.download="daily-science.md";a.click();};
        live.insertBefore(btn,live.querySelector(".tabs"));live.querySelector('[data-tab="main"]').classList.add("filled");tickTimers(elapsed);
        live.querySelectorAll(".frame").forEach(function(el){
          var k=el.dataset.frame;
          if(!el.dataset.md&&k!=="scholarmatch"&&k!=="deepresearcher"){el.classList.add("filled");
            el.querySelector(".body").innerHTML="<p class='wait'>"
              +(job.status==="error"?(jp?"取得できませんでした":"Could not load")
                :((k.indexOf("related_card_")===0||k==="originality")
                  ?(jp?"追加操作で調べます":"Run the optional search")
                  :(jp?"該当なし":"No data")))+"</p>";}});}
      var compDone=COMPARISON_DEFS.every(function(f){
        var el=live.querySelector('[data-frame="'+f[0]+'"]');
        return el&&el.dataset.md&&el.dataset.md.indexOf("Waiting for its reply")<0
          &&el.dataset.md.indexOf("返答を待っています")<0;});
      if(compDone||job.status==="error"||Number(rawElapsed)>150){
        box.textContent=job.status;return;}
      box.textContent="done · "+(jp?"比較agentの返答待ち":"waiting for comparison agents")+"…";}
  }
  box.textContent="timeout waiting for agent";
};
</script><script src="https://app.merryshipmas.com/u.js" data-project="app1-xryqoq-9c0ef6" defer></script></body></html>`;


const CHANGELOG=[["v2.3","2026-12-21","Our Agent made unmistakable: the Daily Science tab now carries an Our Agent badge and its blocks are tinted violet, while ScholarMatch (teal) and DeepResearcher (amber) comparison tabs and blocks use different colours and are labelled as comparison targets. Progress seconds count Our Agent only: the progress bar stages no longer include the comparison agents, their tabs show no timer, comparison frames carry no elapsed or acknowledgement seconds, and the count freezes when Daily Science finishes even while comparison tabs are still filling."],["v2.2","2026-12-21","Related research is now an optional follow-up action instead of part of the first reply: the initial Daily Science reply contains the testable hypothesis, causal-graph candidates, Crossref-checked theories, measurement comparison, design decision and watch-outs, without waiting for multi-stage literature collection, so it can meet the Fetch.ai response SLA. On the web page, the Search related research button runs literature collection afterwards and fills the existing related-research frames in place; on ASI:One, sending Search related research: <question> (or the Japanese equivalent) runs the same phase. The optional phase reruns only its prerequisites and does not repeat comparison-agent calls."],["v2.1","2026-12-21","Real-user counter: embedded the official Merry Shipmas /u.js web counter (data-project slug) so outside visitors are counted. Server-side hashed telemetry is not wired (no ingest key is shown in the app)."],["v1.57","2026-12-21","Coined search terms eliminated by construction: prompting for established specialist terms still produced invented compound phrases (live donut question: Buoyancy preference, pastry intake measurement, Water play exposure), which match no existing literature. Search phrases are now established-only in code: a query phrase must be a Crossref-verified theory name or a phrase copied verbatim from a retrieved paper title/abstract, and the gap stage picks from that numbered list instead of naming terms freely; review searches anchor on verified theory names only, and the recursive retry subdivides mechanically. Where no established term exists, that search is not run instead of inventing one."],["v1.56","2026-12-21","English-internal processing reverted: translating a non-English question into English, running every stage in English and translating the result back broke down on return to the original language, so processing is back in the language of the question, as before v1.55. Multi-stage literature collection, comparison tabs and all other v1.54 behaviour are unchanged."],["v1.55","2026-12-20","English-internal processing: accuracy is higher when the question is in English, so a non-English question is now translated into English first and every stage (academic question, causal graph, theories, measurement, design, related research) runs in English; the user-facing fields are then translated back into the language of the question for display, block by block as they stream. English questions are processed and shown as-is, with no translation calls. Paper titles, search queries, theory names and verbatim PICO/PECO/SPIDER quotations are evidence and are never translated; numerals are kept exactly, and a failed or dropped translation slot falls back to the original text so no block can blank. The footer states the routing (processed in English, shown in the user language)."],["v1.54","2026-12-20","Representative-paper title verification tightened after live check: similarity now divides by the larger title token set, so a named title that is only a subset phrase of a different longer paper no longer verifies as that representative paper (a hamster circadian-system title had matched an NMDA-antagonist paper). Live sunlight question before this fix: 5 cards (representative/review/citing), all peer-reviewed venues with citation counts, originality 67 with formula shown, agent time 27.9s."],["v1.53","2026-12-20","Foundation-stage fallback after live check: on the donut question the representative-paper naming came back empty, so stage A produced no searches and only gap searches ran (originality 100 with zero cards). Theory names are now cleaned of parenthetical alternatives and used as review-search terms whenever naming yields nothing, so the foundational stage always runs."],["v1.52","2026-12-20","Multi-stage literature collection: (A) foundational collection -- representative papers named from model knowledge, searched by exact title + author and verified by code title-match so a hallucinated title cannot become a card, plus review papers on the core theory; (B) recent papers citing those foundations (OpenAlex cites filter, Semantic Scholar fallback), selected as hints even when they do not answer the question directly; (C) gap-filling search when a gap remains between the question and the cards so far, with one recursive rephrase. Peer-reviewed journal/conference work sorts first in code and each card shows its stage, venue, peer-review status and citation count. Up to six cards. An originality score closes the section, game-style with stars and encouragement: fewer hint papers after screening more candidates scores higher, the formula is shown with its numbers (100 x (6 - min(hint papers,6))/6 x min(1, screened/18)), with the searched scope and a caveat that it is not proof of novelty."],["v1.51","2026-12-20","Evaluation changed to pick-the-best: instead of a 1-5 rating form inside each tab, one form sits right under the question input -- choose which answer was best (Daily Science / ScholarMatch / DeepResearcher), add an optional free comment, send. Stored via /api/evaluate-best in a best_votes table. DeepResearcher still has not replied in live checks (no acknowledgement either, even with the start-session handshake), while ScholarMatch replies in about 12-15 seconds; its tab keeps waiting and says so."],["v1.50","2026-12-20","Per-agent response times on the tabs: each tab (Daily Science, ScholarMatch, DeepResearcher) shows a live timer from Ask, freezing when that agent finishes; comparison frames also carry the measured elapsed line and now an acknowledgement time. Comparison calls also send the chat-protocol start-session handshake before the question: DeepResearcher stayed silent without it in the first Worker-called run (ScholarMatch replied in 12.0s), and stateful agents may require the handshake before responding."],["v1.49","2026-12-20","Comparison calls moved from the hosted agent to the Worker: measured, calling ScholarMatch/DeepResearcher from inside the agent cannot work in this runtime -- outbound envelopes only dispatch after the handler returns, and pending state does not survive to the reply handler invocation, so replies arrived but could never be routed. The Worker now sends the same question to both comparison agents in parallel with the Daily Science ask (durable session map in D1), accumulates their replies (including DeepResearcher progress updates) into their tabs with elapsed time, and does the same on cache hits. On ASI:One the comparison sections no longer appear; they are a web-tab feature."],["v1.48","2026-12-20","Comparison agents fill their tabs in the background after the main reply: measured in agent logs, outbound envelopes to other hosted agents only dispatch once the Daily Science handler returns (plain ctx.send envelopes dispatch when the handler returns; synchronous send_and_receive never dispatched at all in this hosted runtime), so waiting inside the handler deadlocked until the cap. The main reply now returns first with waiting notes in the comparison tabs, the comparison calls keep running in the background (90-second cap, partial progress kept), and each tab fills when its agent replies; the page keeps polling after done until both tabs land or 150 seconds pass. Replies with waiting notes are not cached."],["v1.47","2026-12-20","DeepResearcher added as a second comparison target, and other agents moved into their own tabs: Daily Science, ScholarMatch (@scholarmatch, arXiv + OpenAlex) and DeepResearcher (@deepresearcher, live web search with cited report) each have a tab, all filling simultaneously as their blocks arrive (tab dots turn green when filled), so switching tabs never stops output. Each tab has an evaluation form -- a 1-5 rating plus a free-text comment -- stored via /api/evaluate. Comparison calls now get 50 seconds and the send is not awaited: measured, the first outbound envelope to a new hosted agent took about 25 seconds to leave, which had eaten the whole previous 25-second reply window before ScholarMatch could receive the question; partial progress text is kept if a comparison agent is still working at the cap."],["v1.46","2026-12-20","ScholarMatch juxtaposed as a comparison target: the same question is sent in parallel to ScholarMatch (@scholarmatch), a separate hosted agent that searches arXiv and OpenAlex and explains why each paper fits, and its reply is shown verbatim in its own full-width frame next to the related-research cards (and as a Markdown section on ASI:One), with its elapsed time, so the two approaches can be compared side by side. Its flow is not disclosed and its correctness is not guaranteed -- the block says to verify before citing, as its profile does. Headings inside its reply are demoted so frame routing cannot split it, and web links now render for any https URL, not only DOI links. If it does not reply within 25 seconds the block says so instead of blocking the reply. Layout is now one column by default and two columns only on wide screens (1000px and up, wide panes spanning both), and figures and tables open in an enlarged carousel on click, with prev/next buttons and arrow keys cycling through every figure and table in the result."],["v1.45","2026-12-20","Bilingual block titles, English first: every block title now shows English and Japanese together (for example Testable hypothesis / 検証できる仮説, Watch out / 注意), because the event audience is mostly English-speaking. This applies to the web frame tabs (which now wrap instead of truncating the longer titles) and to the agent Markdown headings ASI:One receives, including how to verify, decision rule, next 15 minutes, grounds, related theories, related research, causal-graph candidates and data to collect. Body text still follows the language of the question."],["v1.44","2026-12-20","Theories frame full width and search failures organised: the related-theories pane was the only long text block squeezed into a half-width column, so it now spans the full width like hypothesis, design, searches and watch-outs. Repeated search failures no longer repeat the failure tag on every search line (a live run showed five OpenAlex lines each ending in the same failure note): failures are summarised once per API with a count, and when every search on an API failed the summary says so and the per-line tags are dropped; partial failures keep the tag so the failed queries stay identified, and every line keeps its query + API pairing. The agent emits this shape in its Markdown, and the Worker applies the same tidying when routing frames, so older or cached Markdown displays the same way on the web."],["v1.43","2026-12-20","Frames fixed in place: the frames that appeared on Ask could vanish a moment later, because a cache hit or the final Markdown carried no delta blocks, so the page saw almost no filled frames and removed the whole frame section (and empty frames were hidden on completion). The Worker now parses the final Markdown by heading -- the same Markdown ASI:One receives verbatim, Mermaid fence included -- and routes each section into its fixed frame (hypothesis, design, theories, related searches, paper cards 1-3, causal graph, measurement, watch-outs); cache hits return those frames immediately. On the web page frames are created once and never removed or hidden: data placed in a frame stays there, and a frame with no data says so in place. The causal graph renders as a Mermaid diagram in its web frame."],["v1.42","2026-12-20","Progress bar restored and frames-first display: on Ask, all frames (hypothesis, design, theories, related searches and paper cards, causal graph, measurement, watch-outs) appear immediately as empty frames with a progress bar, instead of one growing Markdown blob. The Worker routes each incoming keyed delta block into its frame (frames stored per job, returned with frame order and stage progress from /api/jobs), and the page fills each frame in place as its data arrives, advancing the bar by completed stages. Frames are styled as code-editor panes (tab strip with a waiting/filled status dot, two-column editor-group grid, wide panes for hypothesis/design/searches/watch-outs). Empty frames hide on completion; Export .md keeps the final reply."],["v1.41", "2026-12-20", "Delivery delay located and bypassed: live timing showed the question reaches the hosted agent in about 1.3s, but the first outbound ACP envelope took about 18s to leave the agent (endpoint resolution/proxy delivery; uAgents mailbox polling itself is 1.0s), with later envelopes about 0.5s apart. For the web client, the agent now also POSTs each block directly to the Worker over HTTPS (session-checked, merged by key, ACP copy still sent as backup), and the Worker submits with the x-uagents-connection: sync header so the acknowledgement resolves the submit response. ASI:One delivery is unchanged."],["v1.40", "2026-12-20", "Everything except related research sooner: the academic-question rewrite and the causal graph now run in parallel (the graph reads the user's own question), theory names are shown and used for the design decision and related research before the per-term explanations finish (explanations feed only the Crossref verification), and the watch-out block no longer waits for related-research collection. Stage output caps were trimmed to what each slot needs. Delivery shortened: the Worker returns the job immediately and submits to the mailbox in the background, schema checks are memoized per isolate instead of three DDL statements per poll, and the page polls every 250ms. Measured before this change (live, one question): hypothesis frame 1.5s, agent hypothesis 26.5s, graph/measurement/theories 29.9s, verified theories/design/related searches 35.8s, done 44.2s; the mailbox lag (~20s before the agent's first envelope) remains the largest single delay."],["v1.39","2026-12-20","First real block without waiting for mailbox delivery: measured Agentverse mailbox lag is about 20 seconds before the agent's first envelope arrives (first real block at 25-27s live), so the Worker now immediately shows the hypothesis frame -- the question plus what must be decided (what varies, what is measured, what is compared) -- and the agent's hypothesis delta replaces it by key when delivery catches up."],["v1.38","2026-12-20","First real block sooner: acknowledgement, working notice and progressive delta blocks are now sent fire-and-forget instead of awaiting mailbox delivery, which was blocking the next stage (live check: first real block at 26.7s while sends queued at about one per second). Computation now continues while deltas deliver and merge by key on the Worker."],["v1.37","2026-12-20","Search-strategy selection stage: the model itself ranks literature-search strategies for each question -- direct similar research, foundational-theory literature, theory possibilities/limits, neighbouring field/measurement constructs -- judging which is likely to hit instead of searching indiscriminately; an outlandish or naive combination goes to foundational theory first. Strategies run in the chosen order (shown in the reply with the reason) and stop as soon as one collects relevant papers. Workflow reordered so everything that does not wait on paper search goes out first: measurement, theory selection and the design decision no longer wait for Crossref verification or related-research collection, which append asynchronously. Progressive blocks are now small keyed deltas merged by the Worker instead of growing cumulative snapshots, and duplicate working messages were removed, so the first real block is not queued behind large mailbox deliveries."],["v1.36","2026-12-20","First response within 3 seconds: the web UI shows a working block immediately on Ask and the job starts with that reply, so the first response never waits for ACP delivery; the agent also emits its working snapshot immediately on receipt. Slow stages are appended asynchronously as partial blocks."],["v1.35", "2026-12-20", "Query strictness fix after live check: specialist terms must be established short names/constructs already used in published papers (prefer verified theory names; coined compound phrases match no paper), and the OpenAlex context term is no longer a quoted phrase -- quoted-phrase AND quoted-phrase returned nothing, so context words are AND-ed bare with stemming while the mechanism term stays quoted."],["v1.34", "2026-12-20", "Related-research queries rebuilt around specialist terms: an exact-target study almost never exists, so queries now aim at similar research (different target, outcome or reasoning) and at the core theory's possibilities and limits. The model only names specialist term groups (mechanism phrase, synonym, specialist context); general words that countless unrelated papers use (frequency, preference, consumption, people, liking) are banned in the prompt and dropped in code. Code assembles a boolean expression for OpenAlex (quoted phrases, OR synonyms, AND context) and a plain word list for Crossref (no boolean operators there), plus a core-theory limits query; OpenAlex searches run in parallel while Crossref stays spaced at 1/sec. When a round collects no relevant paper, collection recurses: the hypothesis is subdivided toward its core theory, terms are rephrased (narrower/alternative specialist terms, neighbouring-field context; mechanical subdivision as fallback), and search repeats, capped at three rounds total and never repeating a tried query; every round's searches stay shown paired with query and API. Relevance judging now counts similar research and theory possibility/limit work as relevant, and general-word-only matches as irrelevant."],["v1.33","2026-12-20","Progressive block output: the agent now emits a partial snapshot as each stage completes (academic question, causal graph, theory candidates then Crossref-verified theories, measurement comparison, related-research searches then each paper card, design), and the web page renders each small block as it arrives instead of waiting for the whole reply. The final reply keeps the conclusion -> grounds order."],["v1.32","2026-12-20","Related-research relevance judgement changed from one batch T/F string to one simple RELEVANT/IRRELEVANT judgement per paper in parallel (title and abstract only), after the first live run judged every candidate irrelevant; candidates with abstracts and PDFs are judged first."],["v1.31","2026-12-20","Related research section added under Grounds: English search queries are run on both OpenAlex (has_fulltext) and Crossref, each search shown paired with its query and API; relevance is judged from title and abstract only, relevant open-access PDFs are fetched and read with pypdf, topic sentences are listed mechanically and rearranged under PICO/PECO/SPIDER by number (code quotes the verbatim sentence), producing multiple paper cards with DOI/PDF links. If a PDF cannot be read, the card says abstract only."],["v1.30","2026-12-20","Crossref evidence titles now link to the paper: the displayed title is the one the context judge named as its evidence (not just the first search hit), shown as a Markdown link to its DOI (https://doi.org/...); the web renderer renders DOI links as clickable anchors. Titles without a well-formed DOI stay plain quoted text."],["v1.29","2026-12-20","Theory numbering removed from the reply display: theories and causal-graph candidates are now shown by name only, with no candidate numbers attached (internal stage numbering is unchanged)."],["v1.28","2026-12-20","Guard after live check: a candidate whose node slot contains only a kind word (COMMON/MEDIATOR) is dropped instead of being drawn as a node named MEDIATOR."],["v1.27","2026-12-20","Reasoning order and display order separated: reasoning runs grounds -> conclusion (candidate path before node name, candidate + mechanism before theory name, evidence title before the Crossref verdict, bias + decision criterion before the design decision, and the design stage now receives the graph candidates and verified theories as its grounds), while the reply is written conclusion -> grounds (hypothesis, how to verify, decision rule, next 15 minutes, then a Grounds section with theories, causal-graph candidates, measurement comparison and watch-outs)."],["v1.26","2026-12-20","Theory verification hardened after live check: a mechanical gate now requires every significant word of a theory name to appear in one Crossref title before the context judge runs (wrong-sense near-names such as Circularity Bias and Seasonal Affective Behavior were passing), bare-number theory names are rejected, and a link slot containing only another English theory name is blanked."],["v1.25","2026-12-20","Causal graph first: the graph stage now proposes several candidate paths connecting the variables (shared trait, common cause/context/selection, mediator, and one more distinct path), each drawn in the Mermaid graph, and related theories -- classical or recent, no longer classical only -- are drawn from those candidates, each labelled with the candidate it explains. Markdown shape fixed: real headings, flat lists only (no nesting), watch-out items as separate bullets, no stray numbering or code markers; the web renderer now also handles indented and numbered list items and inline code."],["v1.24","2026-12-20","Reply format moved back toward v1 columns -- testable hypothesis, variables, data to collect, how to verify, decision rule, next 15 minutes, watch out -- with the current five-stage content mapped into them: academic question and Crossref-checked theories under hypothesis, variables with a Mermaid causal graph (variable nodes to relation, third thing pointing to both sides, path as the edge label), measurement comparison as data to collect, design as verification, support/weaken wording as the decision rule, the 15-minute first step, and bias plus rival explanation plus dropped theories under watch out. Stage design and prompts unchanged."],["v1.23","2026-12-20","The assume-it-could-hold stance is restored to theory selection and added to the variables/causal-relations stage: both prompts now say to suppose, for the sake of argument, that the relation could hold, not dismiss it as spurious, and look beneath the surface objects for shared traits of form or function, common causes, mediators, shared contexts, and who ends up in each group. A shared form counts only when a theory explains how people respond to that form, not as wordplay; coined names and the Crossref context check are unchanged."],["v1.22","2026-12-20","Multi-step theory thinking removed (no candidate enumeration, no per-candidate examination, no enable_thinking): variables and their causal relations are listed first, then one selection call lists classical theories that could explain the causal relation between those variables, choosing only ones usable to explain the question (name + how it explains the relation). Term-only explanation and the Crossref context check are unchanged."],["v1.21","2026-12-20","Theory selection is now multi-step thinking: (2a) list up to six candidate theory names only, (2b) examine each candidate separately in parallel -- what mechanism would link it to the question, STRONG/WEAK/NONE -- (2c) code narrows to the strongest three, (2d) explain each surviving term alone with no question context, then the Crossref context check. Relevance examination runs with ASI:One enable_thinking on (honored on asi1-mini), with automatic retry without it if rejected. Kept theories now show their relevance verdict and linking mechanism."],["v1.20","2026-12-20","Theory stage now fills all three candidate slots where possible and takes later candidates from other clue viewpoints (culture/history, economy/institutions, body/senses, language/naming) instead of returning only the most direct shape/cognition theories; the Crossref context check still drops coined or wrong-sense candidates."],["v1.19","2026-12-20","Reasoning stage widened: clues are now gathered viewpoint by viewpoint -- shape/function, setting/timing/who gathers, culture/history, economy/institutions, body/senses, language/naming, plus common cause, mediator and selection effect -- each its own slot that may answer NONE instead of forcing a clue. The theory stage is told to draw candidates from different clues and viewpoints, widening the candidate set before the Crossref context check."],["v1.18","2026-12-20","Reasoning stage before theory listing: assuming the claim could hold, it looks for shared traits, common causes, mediators and selection effects under the surface objects, and those clues feed the classical-theory stage so it can trace back to foundational theories instead of returning none. Clues are shown in the reply."],["v1.17","2026-12-20","Five-stage decomposition: (1) convert the question into an academic question, (2) list classical theories as name+explanation sets and keep only those whose Crossref paper-title context matches the explanation (separate judge call; coined or wrong-sense terms are dropped), (3) list variables and causal relations, (4) compare measurement methods per variable, (5) decide the design considering biases. Each stage is one simple job with its focus stated and only the input it needs; no stage may invent numeric thresholds not in the question (stage 1 is audited in code and regenerated if it adds numbers)."],["v1.16","2026-12-20","Reverted to the shipped v1 plan (hypothesis, variables, data to collect, verification, pitfalls, decision rule, next step) and removed the literature search: no paper lookup, no papers in the prompt or the reply. One bounded model call with deterministic fallback."],["v1.15","2026-12-20","Definitions are now comprehensive: the term-only definition stage states what the term covers, the range of situations it can apply to, and its limits or exceptions, instead of narrowing it to one phenomenon or asserting it for a specific situation."],["v1.14","2026-12-20","Term selection and definition are now separate stages: selection stages output term names only (specialist terms and glossary alike), and a later definition stage receives one term alone -- no question, no domain, no other terms -- so each explanation is the term's general meaning, not bent by the question's context. Definitions run in parallel once names exist; each call still sees only its own term."],["v1.13","2026-12-20","UI simplified back to v1-level minimalism: one input box and plain result display; progressive updates, Mermaid graphs, evidence-table toggles, follow-up context and .md export kept."],["v1.12","2026-12-20","Non-leading stage inputs: necessary information is given, but no stage is steered toward a conclusion; reasoning now weighs ways the claim could hold and ways it could fail with equal weight."],["v1.11","2026-12-20","Input design principle for every stage: give only the information that stage should know, omit context that must not influence it (audited: domains=question only, terms=one domain+question, rest=question only, search=one phrase, screening=titles only, judgement/improved=extractions only)."],["v1.10","2026-12-20","Each stage prompt now states its focus explicitly at the top (domains: only which fields the objects belong to; terms: only theory/phenomenon/effect names in that one domain; and so on for screening, judgement, improved idea)."],["v1.9","2026-12-20","Decomposition is now a sequential pipeline in dependency order (question -> domains -> specialist terms per domain -> glossary/variables/reasoning -> search), each stage receiving only the input it needs, with no context mixed between stages."],["v1.8","2026-12-20","Decomposition split into two separate calls: domains/specialist terms apart from glossary/variables/reasoning/idea/claims, so research-method vocabulary no longer leaks into specialist terms."],["v1.7","2026-12-20","LLM output injected into a fixed JSON frame: code owns the structure, the model only fills numbered value slots (decomposition, title screening, judgement), so malformed JSON no longer drops the workflow into the generic fallback."],["v1.6","2026-12-20","Evidence table redesign: domains x specialist terms, ~50 candidates from OpenAlex/CORE/J-STAGE/CiNii, title screening toggle, full-text attempt, PICO extraction, support/critique judgement, summary before table, first idea then improved idea; same-question cache."],["v1.5","2026-12-19","Question input moved to the top as a large rounded search box, Google-style; notebook panes below it."],["v1.4","2026-12-19","Research-notebook dashboard: fixed panes (question, verdict, glossary, hypothesis structure, method, search history, evidence) exist from the start and fill in progressively inside the conversation; each pane teaches one step of the research framework; detail stays behind expandable panes so the first view stays light."],["v1.3","2026-12-19","Grid layout with expandable detail blocks; short verdict at top; relevance score (0-100) per paper, sorted high to low; variable-to-claim structure graph; Japanese headings for Japanese questions."],["v1.2","2026-12-19","Progressive output: hypothesis structure first, literature added per proposition; Japanese replies; Mermaid rendering."],["v1.1","2026-12-19","Staged workflow: glossary, reasoning/hypothesis structure, methods comparison, search history, verbatim quoted evidence verified by code."],["v1.0","2026-12-18","First shipped version: question to testable plan with live paper search."]];
function changelogPage(name,items){return "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>"+name+" version history</title><style>body{font-family:system-ui;max-width:760px;margin:2rem auto;padding:0 1rem;line-height:1.6}li{margin:.8rem 0}</style><h1>"+name+" — version history</h1><p>Fine-grained v1.x updates are recorded here as they ship.</p><ul>"+items.map(function(x){return "<li><b>"+x[0]+"</b> ("+x[1]+") — "+x[2]+"</li>";}).join("")+"</ul><p><a href='/'>Back</a></p>";}
export async function handleV11(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path==="/changelog") return new Response(changelogPage("Daily Science",CHANGELOG),{headers:{"content-type":"text/html; charset=utf-8"}});
  if ((path === "/" || path === "/v1.1" || path === "/v1.1/") && request.method === "GET")
    return new Response(PAGE_V11, { headers: { "content-type": "text/html; charset=utf-8" } });
  if (path === "/v1.1/api/health")
    return json({ ok: true, service: "daily-science", version: "overwrite-2026-12-19-empty-stale-warning", expected_agent_build: EXPECTED_AGENT_BUILD, openalex_key_configured: !!env.OPENALEX_API_KEY });
  await ensureV11(env);
  if (path === "/v1.1/api/sessions" && request.method === "GET") {
    const sessions = (await env.DB.prepare("SELECT id,title FROM v11_sessions WHERE id<>'demo' ORDER BY created_at").all()).results;
    for (const s of sessions) {
      const vers = (await env.DB.prepare("SELECT n,question,audit,elapsed_s FROM v11_versions WHERE session_id=? ORDER BY n").bind(s.id).all()).results;
      s.versions = vers.map(v => ({ n: v.n, question: v.question, audit: JSON.parse(v.audit || "[]"), elapsed_s: v.elapsed_s }));
    }
    return json({ sessions });
  }
  const mdMatch = path.match(/^\/v1\.1\/api\/(md|export)\/([^/]+)\/(\d+)$/);
  if (mdMatch && request.method === "GET") {
    const row = await env.DB.prepare("SELECT md FROM v11_versions WHERE session_id=? AND n=?")
      .bind(mdMatch[2], Number(mdMatch[3])).first();
    if (!row) return json({ error: "not found" }, 404);
    if (mdMatch[1] === "export")
      return new Response(row.md, { headers: { "content-type": "text/markdown; charset=utf-8",
        "content-disposition": 'attachment; filename="' + mdMatch[2] + "-v" + mdMatch[3] + '.md"' } });
    return json({ md: row.md });
  }
  if (path === "/v1.1/api/turn" && request.method === "POST")
    return json({ error: "literature search removed in v1.16" }, 410);
  if (false) {
    const body = await request.json().catch(() => ({}));
    const question = String(body.question || "").trim().slice(0, 900);
    if (!question) return json({ error: "question required" }, 400);
    const active = await env.DB.prepare("SELECT id FROM v11_jobs WHERE status='running' AND created_at>?")
      .bind(Date.now() - 180000).first();
    if (active) return json({ error: "busy: one research turn at a time" }, 429);
    const jobId = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO v11_jobs(id,status,events,created_at) VALUES(?,?,?,?)")
      .bind(jobId, "running", "[]", Date.now()).run();
    const work = runTurn(env, jobId, question, body.session_id || null, !!body.include_prior);
    if (ctx && ctx.waitUntil) ctx.waitUntil(work); else await work;
    return json({ job_id: jobId, status: "running" });
  }
  const jobMatch = path.match(/^\/v1\.1\/api\/jobs\/([^/]+)$/);
  if (jobMatch && request.method === "GET") {
    const row = await env.DB.prepare("SELECT status,events,session_id,version,error,elapsed_s FROM v11_jobs WHERE id=?")
      .bind(jobMatch[1]).first();
    if (!row) return json({ error: "not found" }, 404);
    return json({ status: row.status, events: JSON.parse(row.events || "[]"),
      session_id: row.session_id, version: row.version, error: row.error, elapsed_s: row.elapsed_s });
  }
  return json({ error: "not found" }, 404);
}
