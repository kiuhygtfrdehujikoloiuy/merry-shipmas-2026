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

// Pick the sentence of the stored body that best matches the query and
// bold it, so the thread reply shows *where* the answer sits.
export function boldBestSpan(query, body) {
  const text = String(body || "");
  const sentences = text.split(/(?<=[。！？.!?\n])/).map((s) => s.trim()).filter(Boolean);
  if (sentences.length <= 1) return `**${text.trim()}**`;
  const qk = keywords(query);
  let best = sentences[0], bestScore = -1;
  for (const s of sentences) {
    const sk = new Set(keywords(s, 64));
    const score = qk.filter((k) => sk.has(k)).length;
    if (score > bestScore) { best = s; bestScore = score; }
  }
  return text.replace(best, `**${best}**`);
}

// Validate the brain agent's EXTRACT reply. Anything malformed falls
// back to deterministic keywords so a dump is never lost to bad JSON.
// Mechanical masking for the public mirror: phone/email/URL paths.
// Noun-to-emoji masking is done by the brain agent (public_text);
// this is the deterministic floor that always applies.
export function maskMechanical(text) {
  return String(text || "")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "📧")
    .replace(/\+?\d[\d\s-]{7,}\d/g, "📞")
    .replace(/https?:\/\/[^\s]+/g, "🔗");
}

export function parseExtraction(replyText, body) {
  // Public mirror must never carry raw nouns: until the brain returns a
  // noun-to-emoji public_text, the only public form is this placeholder.
  const fallback = { title: String(body || "").slice(0, 40), keywords: keywords(body), when: "", where: "", deadline: "", effortMinutes: 0, publicText: "📥", researchMemo: "", sourceUrl: "" };
  try {
    const cleaned = String(replyText || "").replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
    const parsed = JSON.parse(cleaned);
    const kw = Array.isArray(parsed.keywords)
      ? parsed.keywords.map((k) => String(k).slice(0, 40)).filter(Boolean).slice(0, 12)
      : [];
    return {
      title: String(parsed.title || fallback.title).slice(0, 80),
      keywords: kw.length ? [...new Set([...kw, ...fallback.keywords])].slice(0, 24) : fallback.keywords,
      // Kept in natural form ("December 20 at 3pm" / "12月20日15時")
      // so iMessage Data Detectors can linkify them in the reply.
      when: String(parsed.when || "").slice(0, 60),
      where: String(parsed.where || "").slice(0, 80),
      deadline: String(parsed.deadline || "").slice(0, 60),
      effortMinutes: Math.max(0, Math.min(100000, Number(parsed.effort_minutes) || 0)),
      publicText: parsed.public_text ? maskMechanical(String(parsed.public_text)).slice(0, 200) : fallback.publicText,
      researchMemo: String(parsed.research_memo || "").slice(0, 1000),
      sourceUrl: /^https:\/\//.test(String(parsed.source_url || "")) ? String(parsed.source_url).slice(0, 500) : "",
    };
  } catch {
    return fallback;
  }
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
  if (/明日|tomorrow/i.test(t)) return nowMs + 86400e3;
  if (/今日|today/i.test(t)) return nowMs + 6 * 3600e3;
  return null;
}

export function whatNowReply(items, nowMs, japanese = true) {
  const scored = items
    .map((item) => {
      const dl = parseDeadline(item.deadline || item.when_text || item.when || "", nowMs);
      const effort = item.effort_minutes || item.effortMinutes || 30;
      const hoursLeft = dl ? Math.max(1, (dl - nowMs) / 3600e3) : 24 * 30;
      return { item, dl, effort, score: effort / hoursLeft };
    })
    .filter((s) => s.item.title || s.item.body)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  if (!scored.length) return japanese ? "まだ何も投げられていない。まず投げてみて。" : "Nothing tossed in yet.";
  const head = japanese ? "いまやるならこの順:" : "Do these first:";
  const lines = scored.map((s, i) => {
    const dl = s.item.deadline || s.item.when_text || "";
    return `${i + 1}. ${s.item.title || s.item.body.slice(0, 40)}${dl ? ` (${dl})` : ""}${s.effort ? ` 約${s.effort}分` : ""}`;
  });
  return [head, ...lines].join("\n");
}
