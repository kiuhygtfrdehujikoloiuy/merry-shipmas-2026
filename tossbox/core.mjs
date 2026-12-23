// Name-independent core for the Linq "toss in, pull out" v1.
// Pure functions only: no network, no secrets, no Worker bindings.
// The Worker shell (webhook, ACP client, D1/KV, Linq reply) wraps this.

const ASK_PATTERNS = [
  /[?？]\s*$/,
  /(どこ|いつ|何時|だれ|誰|何|なに|いくら|どれ).*(だっけ|でした|ですか|だった|教えて|知りたい)/,
  /(教えて|探して|見つけて|思い出して|出して|見せて|検索)/,
  /\b(where|when|what|who|which|find|search|show me|remind me)\b/i,
];
const SAVE_PREFIX = /^(save|memo|note|保存|メモ)[:：]\s*/i;
const FIND_PREFIX = /^(find|search|探す|検索)[:：]\s*/i;

// Explicit prefix wins; otherwise question-shaped text is an ask,
// everything else is a dump. Ambiguity is resolved toward dump,
// because a wrongly-dumped question is still retrievable later.
export function classify(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return { kind: "empty", text: "" };
  if (SAVE_PREFIX.test(text)) return { kind: "dump", text: text.replace(SAVE_PREFIX, "") };
  if (FIND_PREFIX.test(text)) return { kind: "ask", text: text.replace(FIND_PREFIX, "") };
  if (ASK_PATTERNS.some((p) => p.test(text))) return { kind: "ask", text };
  return { kind: "dump", text };
}

// Keywords for the D1 index: latin/digit words plus Japanese bigrams.
// Bigrams are crude but need no tokenizer and work for substring-ish
// matching of names, places, and topics in short dumped notes.
export function keywords(text, limit = 24) {
  const t = String(text || "").toLowerCase();
  const out = new Set();
  for (const w of t.match(/[a-z0-9][a-z0-9-]{1,30}/g) || []) out.add(w);
  for (const run of t.match(/[぀-ヿ㐀-鿿]{2,}/g) || []) {
    for (let i = 0; i + 2 <= run.length && out.size < limit * 2; i++) {
      out.add(run.slice(i, i + 2));
    }
  }
  return [...out].slice(0, limit);
}

export function scoreItem(queryKeywords, item) {
  const hay = new Set([
    ...(item.keywords || []),
    ...keywords(`${item.title || ""} ${item.body || ""}`, 64),
  ]);
  let score = 0;
  for (const k of queryKeywords) if (hay.has(k)) score += k.length >= 3 ? 2 : 1;
  return score;
}

export function rankCandidates(query, items, limit = 5) {
  const qk = keywords(query);
  return items
    .map((item) => ({ item, score: scoreItem(qk, item) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || (b.item.createdAt || 0) - (a.item.createdAt || 0))
    .slice(0, limit);
}

// --- Source workflow (split stages, code-owned) ---
// Stage 1: select candidate originals (rankCandidates / page match).
// Stage 2: locate the exact span IN CODE from the stored original.
// Stage 3: verify the span is a verbatim substring before rendering.
// The AI never writes or locates a quote; an unverified span is never
// rendered as evidence.
export function locateSourceSpan(query, body) {
  const text = String(body || "");
  if (!text.trim()) return null;
  const sentences = text.split(/(?<=[。！？.!?\n])/).map((s) => s.trim()).filter(Boolean);
  if (!sentences.length) return null;
  if (sentences.length === 1) return sentences[0];
  const qk = keywords(query);
  let best = sentences[0], bestScore = -1;
  for (const s of sentences) {
    const sk = new Set(keywords(s, 64));
    const score = qk.filter((k) => sk.has(k)).length;
    if (score > bestScore) { best = s; bestScore = score; }
  }
  return best;
}
export function verifiedSourceLine(query, body, japanese = true) {
  const span = locateSourceSpan(query, body);
  if (!span || !String(body || "").includes(span)) return "";
  return `${japanese ? "出典" : "Source"}: **${span}**`;
}
// Pick the sentence of the stored body that best matches the query and
// bold it, so the thread reply shows *where* the answer sits.
export function boldBestSpan(query, body) {
  const text = String(body || "");
  const best = locateSourceSpan(query, text);
  if (!best) return text;
  return text.replace(best, `**${best}**`);
}
// Untimed info lives in its own frame: no deadline and no cycle.
// (Effort alone does not make it a timed task.) When a later update
// adds a deadline/cycle to the same page it moves to the timed frame
// automatically, because the frame is derived, not stored.
export function isUntimed(item) {
  return !(item?.deadline || item?.when_text || item?.when || item?.cycle);
}

// Validate the brain agent's EXTRACT reply. Anything malformed falls
// back to deterministic keywords so a dump is never lost to bad JSON.
// Mechanical masking for the public mirror: phone/email/URL paths.
// Noun-to-emoji masking is done by the brain agent (public_text);
// this is the deterministic floor that always applies.
const KEEP_CAP = new Set(("monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december " +
  "ship today tomorrow yesterday buy email send call meet book pay check add also the this that dentist report milk eggs keys office meeting home work school morning evening night deadline task note memo got").split(" "));
export function maskMechanical(text) {
  return String(text || "")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "📧")
    .replace(/\+?\d[\d\s-]{7,}\d/g, "📞")
    .replace(/https?:\/\/[^\s]+/g, "🔗")
    // Sentence-initial capitalised word: mask unless a common starter,
    // so "Tanaka said..." / "Alex report:..." cannot leak when the brain
    // misses the name, while "Email the report..." stays readable.
    .replace(/(^|[.!?]\s+|\n\s*)([A-Z][a-z]{2,})(?=[\s,.!?:]|$)/g,
      (m, pre, w) => pre + (KEEP_CAP.has(w.toLowerCase()) ? w : "👤"))
    .replace(/(?<![.!?]\s|^)(?<=\s)[A-Z][a-z]{2,}(?=[\s,.!?]|$)/g,
      (w) => KEEP_CAP.has(w.toLowerCase()) ? w : "👤");
}

// Deterministic public-mirror construction: the brain only NAMES the
// proper nouns (with a fitting emoji each); the Worker rebuilds the
// mirror text from the ORIGINAL note, replacing exactly those spans.
// Common nouns, verbs, dates and every sentence of a multi-content
// note therefore survive by construction, not by prompt compliance.
// Returns "" when no usable proper-noun list was supplied, so callers
// can fall back to the brain's public_text / placeholder.
// Script-decidable validation of brain-named proper nouns. The brain
// proposes; the Worker disposes. Rejected: spans not in the original,
// date/time words and common verbs/nouns (ship, today, report...),
// version tags (v1), all-lowercase latin words (proper nouns in latin
// script carry a capital, acronym, or digit+capital shape; lowercase
// brands are the known false-negative, accepted to stop verb masking),
// and emoji fields containing letters/digits.
const NOT_PROPER = new Set(("ship today tomorrow yesterday buy email send call meet book pay check " +
  "report milk eggs keys office meeting dentist home work school morning evening night " +
  "monday tuesday wednesday thursday friday saturday sunday january february march april " +
  "may june july august september october november december deadline task note memo").split(" "));
export function validateProperNouns(body, properNouns) {
  const text = String(body || "");
  if (!Array.isArray(properNouns)) return [];
  const seen = new Set(); const out = [];
  for (const p of properNouns) {
    if (!p || typeof p.text !== "string") continue;
    const t = p.text.trim();
    const emoji = String(p.emoji || "👤").trim();
    if (!t || t.length > 60 || !text.includes(t) || seen.has(t)) continue;
    if (/[A-Za-z0-9]/.test(emoji) || emoji.length > 8) continue;
    const lower = t.toLowerCase();
    if (NOT_PROPER.has(lower)) continue;
    if (/^v\d+(\.\d+)*$/i.test(t)) continue;              // version tag
    if (/^\d{1,2}[:\/]\d{1,2}/.test(t)) continue;          // time/date
    if (/^[a-z][a-z'-]*$/.test(t)) continue;                  // lowercase latin word
    if (t.split(/\s+/).every((w) => NOT_PROPER.has(w.toLowerCase()))) continue;
    seen.add(t); out.push({ text: t, emoji });
  }
  return out.sort((a, b) => b.text.length - a.text.length);
}

export function buildPublicText(body, properNouns) {
  const text = String(body || "").trim();
  if (!text) return "";
  const spans = validateProperNouns(text, properNouns);
  // Japanese + no validated spans: a missed Japanese proper noun would
  // leak verbatim, so placeholder. Latin + no spans: mechanical mask of
  // the ORIGINAL (capitalised names -> 👤); never the brain's free-form
  // public_text, which is what produced "🚀 v1 📅 today".
  if (!spans.length && /[぀-ヿ㐀-鿿]/.test(text)) return "";
  let out = text;
  for (const s of spans) out = out.split(s.text).join(s.emoji);
  return maskMechanical(out).slice(0, 280);
}

export function parseExtraction(replyText, body) {
  const fallbackItem = { cycle: "", title: String(body || "").length > 40 ? String(body).slice(0, 40) + "…" : String(body || ""), keywords: keywords(body), when: "", where: "", deadline: "", effortMinutes: 0, body: String(body || "") };
  const fallback = { ...fallbackItem, items: [fallbackItem], publicText: buildPublicText(body, []) || "📥", properNouns: [], researchMemo: "", sourceUrl: "" };
  try {
    const cleaned = String(replyText || "").replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
    const parsed = JSON.parse(cleaned);
    const norm = (o) => {
      const kw = Array.isArray(o.keywords) ? o.keywords.map((k) => String(k).slice(0, 40)).filter(Boolean).slice(0, 12) : [];
      return {
        title: String(o.title || fallbackItem.title).slice(0, 80),
        keywords: kw.length ? [...new Set([...kw, ...keywords(o.span || o.body || body)])].slice(0, 24) : keywords(o.span || o.body || body),
        when: String(o.when || "").slice(0, 60),
        where: String(o.where || "").slice(0, 80),
        deadline: String(o.deadline || "").slice(0, 60),
        effortMinutes: Math.max(0, Math.min(100000, Number(o.effort_minutes) || 0)),
        cycle: String(o.cycle || "").slice(0, 60),
        body: String(o.span || o.body || body).slice(0, 2000),
      };
    };
    let items = Array.isArray(parsed.items) && parsed.items.length ? parsed.items.slice(0, 10).map(norm) : [norm(parsed)];
    // Deterministic split fallback (hosted brain may predate items[]):
    // multiple sentences each carrying a deadline cue -> one item each.
    if (items.length === 1) {
      const sents = String(body || "").split(/(?<=[。！？.!?\n])|\s+(?:and|also|そして|あと)\s+/i).map(x=>x.trim()).filter(Boolean);
      const cue = /(by|before|deadline|tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{1,2}:\d{2}|明日|今日|期限|まで)/i;
      const withCue = sents.filter(x => cue.test(x));
      if (sents.length >= 2 && withCue.length >= 2) {
        items = sents.map(sent => {
          const dl = sent.match(/(?:by|before)\s+[^,.。]+|tomorrow[^,.。]*|today[^,.。]*|(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)[^,.。]*|明日[^、。]*|今日[^、。]*/i);
          return { title: sent.length > 60 ? sent.slice(0,60)+"…" : sent, keywords: keywords(sent), when:"", where:"", deadline: dl ? dl[0].trim() : "", effortMinutes: 0, cycle:"", body: sent };
        });
      }
    }
    return {
      ...items[0], items,
      // public_text from the brain is deliberately NOT used: free-form
      // rewriting is the failure mode (verbs/dates emoji-fied, content
      // dropped). Mirror = original + validated proper-noun spans, or
      // placeholder when that cannot be built safely (Japanese).
      publicText: buildPublicText(body, parsed.proper_nouns) || fallback.publicText,
      properNouns: validateProperNouns(body, parsed.proper_nouns),
      researchMemo: String(parsed.research_memo || "").slice(0, 1000),
      sourceUrl: /^https:\/\//.test(String(parsed.source_url || "")) ? String(parsed.source_url).slice(0, 500) : "",
    };
  } catch { return fallback; }
}

export function confirmationReply(extraction, japanese = true) {
  const lines = [japanese ? `受け取った: ${extraction.title}` : `Got it: ${extraction.title}`];
  if (extraction.when) lines.push(extraction.when);
  if (extraction.where) lines.push(extraction.where);
  return lines.join("\n");
}

export function askReply(query, ranked, japanese = true) {
  if (!ranked.length) {
    return japanese
      ? "見つからなかった。別の言葉で聞くか、そのまま投げて保存して。"
      : "Nothing found. Try other words, or just toss it in to save it.";
  }
  const top = ranked[0].item;
  const head = japanese ? `これだと思う (${top.title || "メモ"}):` : `I think this is it (${top.title || "note"}):`;
  return `${head}\n${boldBestSpan(query, top.body || top.title || "")}`;
}

// "What should I do now?" ranking: deadline proximity vs effort.
// Deadline text is natural form from extraction; parse what we can
// (ISO, M月D日, weekday names) in JST, treat unparsed as far future.
export function parseDeadline(text, nowMs) {
  const t = String(text || "");
  const jst = new Date(nowMs + 9 * 3600e3);
  const mk = (y, m, d) => Date.UTC(y, m - 1, d, 14, 59) ; // 23:59 JST
  let m = t.match(/(20\d\d)[-/年](\d{1,2})[-/月](\d{1,2})/);
  if (m) return mk(+m[1], +m[2], +m[3]);
  m = t.match(/(\d{1,2})月(\d{1,2})日/);
  if (m) {
    let y = jst.getUTCFullYear();
    let v = mk(y, +m[1], +m[2]);
    if (v < nowMs - 86400e3) v = mk(y + 1, +m[1], +m[2]);
    return v;
  }
  const wd = { "日": 0, "月": 1, "火": 2, "水": 3, "木": 4, "金": 5, "土": 6 };
  m = t.match(/(来週|今週)?\s*([日月火水木金土])曜/);
  if (m) {
    let add = (wd[m[2]] - jst.getUTCDay() + 7) % 7;
    if (m[1] === "来週") add = add === 0 ? 7 : add + 7 - ((add + 7) % 7 === 0 ? 0 : 0), add = ((wd[m[2]] - jst.getUTCDay() + 7) % 7) + 7;
    const base = Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate());
    return base + add * 86400e3 + 14 * 3600e3 + 59 * 60e3 - 9 * 3600e3 + 9 * 3600e3;
  }
  const timeOf = () => {
    const tm = t.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i) || t.match(/(\d{1,2}):(\d{2})/);
    if (!tm) return null;
    let h = +tm[1]; const min = +(tm[2] || 0);
    if (/pm/i.test(tm[3] || "") && h < 12) h += 12;
    if (/am/i.test(tm[3] || "") && h === 12) h = 0;
    return { h, min };
  };
  const jstDay = (addDays) => {
    const tm = timeOf();
    const base = Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate() + addDays);
    // JST wall time -> UTC epoch: subtract 9h. No time = 23:59 JST.
    return base + ((tm ? tm.h : 23) - 9) * 3600e3 + (tm ? tm.min : 59) * 60e3;
  };
  const enWd = { sunday:0, monday:1, tuesday:2, wednesday:3, thursday:4, friday:5, saturday:6 };
  m = t.match(/\b(next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i);
  if (m) {
    let add = (enWd[m[2].toLowerCase()] - jst.getUTCDay() + 7) % 7;
    if (m[1]) add += 7;
    return jstDay(add);
  }
  if (/明日|tomorrow/i.test(t)) return timeOf() ? jstDay(1) : nowMs + 86400e3;
  if (/今日|today/i.test(t)) return timeOf() ? jstDay(0) : nowMs + 6 * 3600e3;
  return null;
}

export function whatNowReply(items, nowMs, japanese = true) {
  const usable = items.filter((it) => it.title || it.body);
  // Untimed info is a separate frame: it never enters the do-now
  // ranking (a large untimed idea must not outrank a near deadline);
  // it is listed after, clearly labelled.
  const timed = usable.filter((it) => !isUntimed(it));
  const untimed = usable.filter((it) => isUntimed(it));
  const scored = timed
    .map((item) => {
      const dl = parseDeadline(item.deadline || item.when_text || item.when || "", nowMs);
      const effort = item.effort_minutes || item.effortMinutes || 30;
      const hoursLeft = dl ? Math.max(1, (dl - nowMs) / 3600e3) : 24 * 30;
      return { item, dl, effort, score: effort / hoursLeft };
    })
    .sort((a, b) => b.score - a.score)
    .filter((s, i, arr) => {
      const norm = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff]+/g, " ").trim();
      const key = norm(s.item.title || s.item.body) + "|" + norm(s.item.deadline || s.item.when_text || s.item.when);
      return arr.findIndex((t) => norm(t.item.title || t.item.body) + "|" + norm(t.item.deadline || t.item.when_text || t.item.when) === key) === i;
    })
    .slice(0, 3);
  if (!usable.length) return japanese ? "まだ何も投げられていない。まず投げてみて。" : "Nothing tossed in yet.";
  const lines = [];
  if (scored.length) {
    lines.push(japanese ? "いまやるならこの順:" : "Do these first:");
    scored.forEach((s, i) => {
      const dl = s.item.deadline || s.item.when_text || s.item.cycle || "";
      // Show the resolved date so the order is checkable (era: a
      // "tomorrow morning" item after a Friday item looked wrong
      // because the resolved dates were hidden).
      const resolved = s.dl ? new Date(s.dl + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " ") : "";
      const when = resolved && !dl.includes(resolved.slice(0, 10)) ? `${dl} → ${resolved}` : (dl || resolved);
      lines.push(`${i + 1}. ${s.item.title || s.item.body.slice(0, 40)}${when ? ` (${when})` : ""}${s.effort ? (japanese ? ` 約${s.effort}分` : ` ~${s.effort} min`) : ""}`);
      const src = s.item.sourceBody ? verifiedSourceLine(s.item.title || "", s.item.sourceBody, japanese) : "";
      if (src) lines.push(`   ${src}`);
    });
  }
  if (untimed.length) {
    lines.push(japanese ? "時間未定（別枠）:" : "No time set (separate frame):");
    untimed.slice(0, 5).forEach((it) => {
      lines.push(`- ${it.title || String(it.body).slice(0, 40)}`);
      const src = it.sourceBody ? verifiedSourceLine(it.title || "", it.sourceBody, japanese) : "";
      if (src) lines.push(`   ${src}`);
    });
    if (untimed.length > 5) lines.push(japanese ? `…ほか${untimed.length - 5}件（MEMORYで全文）` : `…and ${untimed.length - 5} more (ask MEMORY for all)`);
  }
  return lines.join("\n");
}

// --- Event pages (aggregation) ---
const STOP = new Set("the a an to by for of on in at and or is it this that tomorrow today monday tuesday wednesday thursday friday saturday sunday 明日 今日".split(" "));
export function pageMatchScore(item, page) {
  const ik = new Set([...(item.keywords||[]), ...keywords(item.title||"")].filter(k=>!STOP.has(k)));
  const pk = new Set([...(page.keywords||[]), ...keywords(page.title||"")].filter(k=>!STOP.has(k)));
  let shared = 0; for (const k of ik) if (pk.has(k)) shared += k.length >= 3 ? 2 : 1;
  // Substring/keyword containment either direction counts: a short
  // target like "dentist" must match page "Book dentist appointment"
  // even though one shared keyword alone scores below threshold.
  const it = (item.title||"").toLowerCase(), pt = (page.title||"").toLowerCase();
  if (it && pt && (pt.includes(it) || it.includes(pt))) shared += 4;
  else {
    for (const k of ik) if (k.length >= 3 && pt.includes(k)) { shared += 2; break; }
    for (const k of pk) if (k.length >= 3 && it.includes(k)) { shared += 2; break; }
  }
  return shared;
}
export function matchPage(item, pages) {
  let best = null, bestScore = 0;
  for (const pg of pages) { const sc = pageMatchScore(item, pg); if (sc > bestScore) { best = pg; bestScore = sc; } }
  return bestScore >= 4 ? best : null;
}
function pageLine(pg, i, japanese) {
  const bits = [pg.deadline, pg.effort_minutes ? (japanese ? `約${pg.effort_minutes}分` : `~${pg.effort_minutes} min`) : "", pg.cycle].filter(Boolean).join(" / ");
  return `${i+1}. ${pg.title}${bits ? ` (${bits})` : ""}`;
}
export function memoryReply(pages, japanese = true) {
  if (!pages.length) return japanese ? "未完了のページはない。" : "No open pages.";
  const timed = pages.filter((pg) => !isUntimed(pg));
  const untimed = pages.filter((pg) => isUntimed(pg));
  const lines = [japanese ? `MEMORY（未完了 ${pages.length}件）:` : `MEMORY (${pages.length} open):`];
  if (timed.length) {
    lines.push(japanese ? "時間のあるもの:" : "Timed:");
    timed.forEach((pg, i) => lines.push(pageLine(pg, i, japanese)));
  }
  if (untimed.length) {
    lines.push(japanese ? "時間未定（別枠）:" : "No time set (separate frame):");
    untimed.forEach((pg, i) => lines.push(pageLine(pg, i, japanese)));
  }
  return lines.join("\n");
}
// Full MEMORY: every open page, timed frame then untimed frame, each
// with its verified source span from the linked original. Used when a
// reply does not arrive in time, so the user still sees everything.
export function memoryFullReply(pages, japanese = true) {
  if (!pages.length) return japanese ? "MEMORY全文: 未完了のページはない。" : "MEMORY (full): no open pages.";
  const timed = pages.filter((pg) => !isUntimed(pg));
  const untimed = pages.filter((pg) => isUntimed(pg));
  const lines = [japanese ? `MEMORY全文（未完了 ${pages.length}件）:` : `MEMORY, full text (${pages.length} open):`];
  const section = (label, list) => {
    if (!list.length) return;
    lines.push(label);
    list.forEach((pg, i) => {
      lines.push(pageLine(pg, i, japanese));
      const src = pg.sourceBody ? verifiedSourceLine(pg.title || "", pg.sourceBody, japanese) : "";
      if (src) lines.push(`   ${src}`);
    });
  };
  section(japanese ? "時間のあるもの:" : "Timed:", timed);
  section(japanese ? "時間未定（別枠）:" : "No time set (separate frame):", untimed);
  return lines.join("\n");
}
