"""
Daily Science - Merry Shipmas Fetch.ai Hosted Agent.

Five-stage decomposition. Each stage is one simple job for a small
model (asi1-mini), with its focus stated first and only the input
that stage needs -- context that must not influence a stage is
omitted, information the stage needs is given, and no stage is
steered toward a conclusion.

Order principle: reasoning runs grounds -> conclusion, writing runs
conclusion -> grounds, and the two orders are kept separate.
Execution therefore derives each conclusion only after its grounds
(candidate paths before node names, candidate + mechanism before a
theory name, evidence title before the judge verdict, biases and the
decision criterion before the design decision), while format_reply
shows the conclusion first (hypothesis, how to verify, decision
rule, next 15 minutes) and only then the grounds (theories, causal
graph candidates, measurement comparison, watch-outs).

  1. Convert the user's question into an academic question.
     Input: the question only.
  2. Think of the causal graph first: the two variables plus several
     candidate paths connecting them (shared trait, common cause or
     context or who ends up in each group, mediator, and one more
     distinct path), under the stance: suppose, for the sake of
     argument, the relation could hold -- do not dismiss it as
     spurious, look beneath the surface objects.
     Input: the academic question only.
  3. From those graph candidates, list related named theories,
     phenomena, effects or concepts -- classical or recent -- that
     could explain one of the candidate paths. One selection call
     (name + which candidate + how it explains that path), then
     explain each term alone (term only, no question), then verify
     name+explanation against Crossref paper-title context with a
     separate judge call. Only MATCH sets are shown.
     Inputs: selection academic question + graph candidates;
     explanation term only; judge term, explanation, five titles only.
  4. Compare measurement methods for each variable.
     Input: the variable list only.
  5. Decide the design, procedure, method and medium, considering
     biases. Input: academic question + measurement comparison +
     the graph candidates and verified theories (the grounds the
     design must distinguish). Slots run grounds first: bias,
     decision criterion, then the design decision, then first step.

  6. Related research, multi-stage (user direction 2026-12-20):
     (a) foundational collection -- representative papers the
     field must know (named by the model from its knowledge,
     searched by exact title + author and verified by title
     match in code, so a hallucinated title cannot become a
     card) plus review papers on the core theory, which collect
     the major literature; representative papers almost always
     exist, so this stage reliably lands. (b) recent papers
     citing those foundations, selected when they may hint at
     the question even if they do not answer it directly.
     (c) if a gap remains between the question and the cards so
     far, search for papers that fill that gap. Every paper is
     carded the same way (PICO/PECO/SPIDER verbatim sentences);
     peer-reviewed journal/conference work is preferred in code
     sorting. Fewer hint papers after a wide search may mean a
     novel question: an originality score (formula shown with
     its numbers) encourages the user instead of only reporting
     a miss. Established search terms only, enforced in code, not
     just prompted: a query phrase must be a Crossref-verified
     theory name or a phrase occurring verbatim in a retrieved
     paper's title/abstract. The model never freely names a search
     term, so coined compound phrases (live check 2026-12-21:
     'Buoyancy preference', 'pastry intake measurement') cannot
     enter a query; where no established term exists, that search
     is not run instead of inventing one. Premise: an exact-target study almost never
     exists, so queries aim at similar research and at the core
     theory's possibilities and limits. Code assembles a boolean
     query for OpenAlex and a plain word list for Crossref; each
     search is shown paired with its query and API. If a round
     collects no relevant paper, it recurses -- subdividing toward
     the core theory and rephrasing the terms -- up to a capped
     number of rounds, never repeating a tried query.

No stage may invent numeric thresholds (cutoffs, frequencies,
scores, sample sizes) that are not in the user's question; stage 1
is audited in code and regenerated once if it adds numbers.

Progressive output: build_reply accepts an async emit callback and
sends each completed block as a small delta (keyed by an HTML
comment, ending in 'Status: working') as each stage completes --
not a growing cumulative snapshot, so mailbox delivery carries
only the new block each time and the first real block is tiny -- academic question, causal graph, theory
candidates then verified theories, measurement comparison, related
searches then each paper card, design -- so the reader sees small
blocks appear instead of waiting for the whole reply. The final
reply keeps the conclusion -> grounds display order.

Agentverse injects ASI1_API_KEY and ASI1_BASE_URL; no secrets in code.
"""

from __future__ import annotations

import asyncio
import io
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from uuid import uuid4

try:
    from uagents import Agent, Context, Protocol
    from uagents_core.contrib.protocols.chat import (
        ChatAcknowledgement,
        ChatMessage,
        EndSessionContent,
        StartSessionContent,
        TextContent,
        chat_protocol_spec,
    )
except Exception:  # Local logic tests do not require uAgents.
    Agent = Context = Protocol = None
    ChatAcknowledgement = ChatMessage = None
    EndSessionContent = StartSessionContent = TextContent = None
    chat_protocol_spec = None


MAX_INPUT_CHARS = 900
OVERALL_TIMEOUT_SECONDS = 70.0
LLM_TIMEOUT_SECONDS = 12.0
BUILD_ID = "daily-science-agent-2026-12-21.56"
USER_AGENT = "DailyScience/2.2 (Merry Shipmas Fetch.ai agent)"
# Comparison target (user direction 2026-12-20): ScholarMatch is a
# separate hosted agent that searches arXiv + OpenAlex and explains
# why each paper fits. The same question is sent to it in parallel
# and its reply is shown verbatim in its own block, so the two
# approaches can be compared side by side. Its flow is not
# disclosed and its correctness is not guaranteed (its profile
# says to verify papers before citing); nothing here endorses it.
SCHOLARMATCH_ADDRESS = "agent1qf0w3d00f303emqz9wt4r68y2fzyt743k9hh5ezk38v9hm3zj3q07czxqj9"
# DeepResearcher (@deepresearcher): plans several web searches,
# reads top sources live and synthesises a source-cited report,
# sending progress updates at every step (its profile).
DEEPRESEARCHER_ADDRESS = "agent1qtqz92v6ef3fc35rhm3htwvy96nmdx3xgu6u68pdtgk86lygvu9jc4ka90a"
# Measured 2026-12-20: the first outbound envelope to a new
# hosted agent took ~25s to leave (endpoint resolution), so a
# 25s cap expired before ScholarMatch could even receive the
# question. Comparison calls therefore get 50s, in parallel
# with everything else; partial progress text is kept.
COMPARISON_TIMEOUT_SECONDS = 90.0
COMPARISON_AGENTS = (
    {"key": "scholarmatch", "name": "ScholarMatch",
     "handle": "@scholarmatch", "address": SCHOLARMATCH_ADDRESS,
     "quiet_seconds": 2.0,
     "note_jp": "同じ問いを、arXivとOpenAlexを検索する別agent ScholarMatch（@scholarmatch）に送り、返答をそのまま並置しています。性能比較用です。正しさは保証されておらず、引用前に検証が必要です（同agentのプロフィールにも明記）。",
     "note_en": "The same question was sent to ScholarMatch (@scholarmatch), a separate agent that searches arXiv and OpenAlex; its reply is shown verbatim alongside, for performance comparison. Its correctness is not guaranteed; verify before citing (its profile says the same)."},
    {"key": "deepresearcher", "name": "DeepResearcher",
     "handle": "@deepresearcher", "address": DEEPRESEARCHER_ADDRESS,
     "quiet_seconds": 5.0,
     "note_jp": "同じ問いを、Web検索して出典付きレポートを作る別agent DeepResearcher（@deepresearcher）に送り、返答をそのまま並置しています。性能比較用です。学術データベースではなくWeb検索が基盤で、正しさは保証されていません。",
     "note_en": "The same question was sent to DeepResearcher (@deepresearcher), a separate agent that searches the live web and synthesises a source-cited report; its reply is shown verbatim alongside, for performance comparison. It is web-search based, not an academic database, and its correctness is not guaranteed."},
)
# Web client identity (Worker). Measured 2026-12-20: inbound submit
# reached this agent in ~1.3s, but the first outbound ctx.send took
# ~18s to leave (endpoint resolution / proxy delivery), while later
# sends left ~0.5s apart. Mailbox polling in uAgents is 1.0s
# (MAILBOX_POLL_INTERVAL_SECONDS), so polling is not the cause.
# For the web client only, blocks are also POSTed directly to the
# Worker over HTTPS, bypassing outbound Agentverse delivery; the
# ACP send still happens as a backup and merges idempotently.
WEB_CLIENT_ADDRESS = "agent1qfew6wutfzjgss8cs68kr4vz5m993xdk48c82syafyy2t7xreekdsxm3zwy"
WEB_DIRECT_URL = "https://daily-science-merryshipmas2026.c8ev9.workers.dev/acp/direct"
MAX_THEORIES = 4
MAX_CANDIDATES = 4


def is_japanese(text: str) -> bool:
    return bool(re.search(r"[\u3040-\u30ff\u3400-\u9fff]", text or ""))


def clean_text(text: str, limit: int = MAX_INPUT_CHARS) -> str:
    return re.sub(r"\s+", " ", (text or "")).strip()[:limit]


def llm_text(system: str, user: str, tokens: int = 500) -> str:
    """One bounded asi1-mini call. Returns '' when unavailable."""
    api_key = os.getenv("ASI1_API_KEY", "").strip()
    base_url = os.getenv("ASI1_BASE_URL", "").strip().rstrip("/")
    if not api_key or not base_url:
        return ""
    payload_body = {
        "model": "asi1-mini",
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        "max_tokens": tokens,
        "temperature": 0.2,
    }
    request = urllib.request.Request(
        base_url + "/chat/completions",
        data=json.dumps(payload_body).encode("utf-8"),
        method="POST",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": USER_AGENT,
        },
    )
    with urllib.request.urlopen(request, timeout=LLM_TIMEOUT_SECONDS) as response:
        payload = json.loads(response.read().decode("utf-8"))
    return payload["choices"][0]["message"]["content"].strip()


def fill_slots(text: str, n: int) -> list[str]:
    """Code owns the frame; the model only supplies numbered values."""
    slots = [""] * n
    for line in (text or "").splitlines():
        m = re.match(r"\s*(?:slot\s*)?(\d{1,2})\s*[:：.)\-]\s*(.+)", line.strip(), re.I)
        if m:
            i = int(m.group(1)) - 1
            if 0 <= i < n and not slots[i]:
                slots[i] = clean_text(m.group(2).strip(" \t\"','"), 500)
    return slots


def numbers_in(text: str) -> set[str]:
    return set(re.findall(r"\d+(?:\.\d+)?", text or ""))


# --- Stage 1: academic question (input: user's question only) ---

def stage1_academic_question(question: str, japanese: bool) -> str:
    lang = "Japanese" if japanese else "English"
    prompt = f"""Focus: only rewrite the question below as one academic research question.
Fill ONLY slot 1, format exactly '1: value'. No extra lines.
- Name who or what is studied, what varies, and what is compared.
- Keep quantities as amounts that can vary; do NOT invent numeric thresholds,
  cutoffs, frequencies, scores, group boundaries, or sample sizes that are
  not in the original question.
- Do not narrow the population beyond what the question says.
- Write in {lang}.
1: the academic question, one sentence
Question: {question}"""
    allowed = numbers_in(question)
    for _ in range(2):
        try:
            v = fill_slots(llm_text("Fill numbered slots only, one per line.", prompt, 160), 1)
        except Exception:
            break
        if v[0] and numbers_in(v[0]) <= allowed:
            return v[0]
        if v[0]:
            # Added numbers not in the question: regenerate once, naming the fault.
            prompt += "\nYour previous answer added numbers not in the question. Rewrite without any new numbers."
            continue
        break
    return question


# --- Stage 2: theories that explain the causal relation between variables ---
# One selection call, then term-only explanation, then Crossref judge.

def stage2_theories(academic_q: str, graph: dict, japanese: bool) -> list[dict]:
    """From the causal-graph candidates, list related theories (any period)."""
    lang = "Japanese" if japanese else "English"
    cand = graph.get("candidates") or []
    cand_text = "\n".join(
        f"Candidate {i}: {c['node']} ({c['kind']}) -- {c['path']}"
        for i, c in enumerate(cand, 1)) or "- (none)"
    # Grounds first, conclusion last: candidate and mechanism are
    # reasoned out before the theory name is committed to.
    slots = "\n".join(
        f"{3*i-2}: which candidate number theory {i} explains (one digit)\n"
        f"{3*i-1}: how theory {i} could explain that candidate path, one sentence in {lang}\n"
        f"{3*i}: theory {i} name (English), the established name for that mechanism"
        for i in range(1, MAX_THEORIES + 1))
    prompt = f"""Focus: only list named theories, phenomena, effects or concepts -- classical or recent, either is fine -- that could explain one of the causal-graph candidate paths below, choosing only ones actually usable to explain this question.
Stance: suppose, for the sake of argument, that the relation could hold. Do not dismiss it as coincidence or spurious, and do not stop at the surface objects. Each candidate below is one way the two sides might be connected; name established theories that would explain a candidate path.
Fill ONLY the numbered slots, one per line, format exactly 'N: value'. No extra lines.
- Draw theories from different candidates where you can, so different paths get covered.
- A theory counts only if its mechanism explains the candidate path it is attached to: why that node would move both sides, or carry the effect from one side to the other.
- Fill as many slots as you can with the closest usable established theories; a foundational theory that genuinely explains one candidate is better than NONE. Write NONE only when no established theory can explain any candidate.
- Do not list a theory merely because it is famous or broad, or because of wordplay on the objects' names. A shared form or trait counts only when the theory explains how people respond to that form or trait, not as a verbal resemblance. If it cannot explain a candidate path, leave it out.
- Only theories you believe really exist under that name; never coin a name from this question's objects.
- The name slot must contain only the established English proper name of the theory, phenomenon, effect or concept (the name used in English-language papers). A descriptive phrase in any language is not a name: if you cannot give the established English name, write NONE for all slots of that theory.
{slots}
Research question: {academic_q}
Variables: {graph.get('cause','')} -> {graph.get('result','')}
Causal-graph candidates:
{cand_text}"""
    try:
        v = fill_slots(llm_text("Fill numbered slots only, one per line.", prompt, 500), MAX_THEORIES * 3)
    except Exception:
        return []
    out, seen = [], set()
    for i in range(MAX_THEORIES):
        cand_no, link, name = v[3*i].strip(), v[3*i+1].strip(), v[3*i+2].strip()
        key = name.lower()
        if (name and name.upper() != "NONE" and key not in seen
                and len(re.findall(r"[A-Za-z]", name)) >= 3):
            seen.add(key)
            m = re.search(r"\d+", cand_no)
            idx = int(m.group()) if m else 0
            out.append({"name": name,
                        "candidate": idx if 1 <= idx <= len(cand) else 0,
                        "link": "" if (link.upper() == "NONE" or re.fullmatch(
                            r"[A-Z][A-Za-z-]+(?: [A-Z][A-Za-z-]+)+", link)) else link})
    return out


def stage2d_explain(name: str, japanese: bool) -> str:
    """Term alone: general meaning, no question context to bend it."""
    lang = "Japanese" if japanese else "English"
    prompt = f"""Focus: only explain the general meaning of the one term below.
Fill ONLY slot 1, format exactly '1: value'. No extra lines.
- What it covers, the range of situations it applies to, and its limits or exceptions, in {lang}, 2-3 sentences.
- Do not narrow it to any specific situation, and do not assert it always holds.
1: explanation
Term: {name}"""
    try:
        v = fill_slots(llm_text("Fill numbered slots only, one per line.", prompt, 260), 1)
    except Exception:
        v = [""]
    return v[0]


async def explain_theories(theories: list[dict], japanese: bool) -> list[dict]:
    if not theories:
        return []
    explanations = await asyncio.gather(*[
        asyncio.to_thread(stage2d_explain, t["name"], japanese) for t in theories
    ])
    return [{**t, "explanation": expl} for t, expl in zip(theories, explanations) if expl]


async def select_theories(academic_q: str, graph: dict, japanese: bool) -> list[dict]:
    theories = await asyncio.to_thread(stage2_theories, academic_q, graph, japanese)
    return await explain_theories(theories, japanese)


def crossref_works(term: str, rows: int = 5) -> list[dict]:
    """Mechanical lookup: top papers (title + DOI) for a term
    (public pool). The DOI is kept so the displayed evidence title
    can link to the paper itself."""
    url = "https://api.crossref.org/works?" + urllib.parse.urlencode({
        "query.bibliographic": term,
        "rows": rows,
        "select": "title,DOI",
    })
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=8) as response:
        data = json.loads(response.read().decode("utf-8"))
    works = []
    for item in data.get("message", {}).get("items", []):
        t = (item.get("title") or [""])[0]
        if t:
            works.append({"title": clean_text(t, 220),
                          "doi": clean_text(item.get("DOI"), 200)})
    return works


def _title_contains_term(name: str, titles: list[str]) -> bool:
    """Mechanical gate: every significant word of the name must appear
    (as a word prefix, so inflections count) in one title. The judge
    model alone let wrong-sense near-names through (Circularity Bias
    matched a title about circularity; Seasonal Affective Behavior
    matched Seasonal Affective Disorder)."""
    words = [w for w in re.findall(r"[a-z]+", name.lower()) if len(w) > 2]
    if not words:
        return False
    for title in titles:
        title_words = re.findall(r"[a-z]+", title.lower())
        if all(any(tw.startswith(w[:6]) or w.startswith(tw[:6])
                   for tw in title_words) for w in words):
            return True
    return False


def judge_theory(theory: dict, works: list[dict]) -> tuple[str, int | None]:
    """Separate judge: term+explanation+titles only. No question given.
    Returns (verdict, evidence index into works). The evidence index
    is the title the judge itself named, so the displayed Crossref
    title/DOI is the one that grounded the verdict, not just the
    first search hit."""
    titles = [w["title"] for w in works]
    if not titles or not _title_contains_term(theory["name"], titles):
        return "NO_EVIDENCE", None
    numbered = "\n".join(f"{i}. {t}" for i, t in enumerate(titles, 1))
    prompt = f"""Focus: only judge whether the paper titles below use the term in the same sense as the explanation, and whether the explanation and the claimed link describe the same mechanism.
Reply with exactly one line: first the title number that is your evidence, then the verdict MATCH, MISMATCH, or NO_EVIDENCE (grounds first, conclusion last).
- MATCH: a title clearly uses the term in the same sense as the explanation, AND the explanation and the claimed link describe the same mechanism
- MISMATCH: the term exists but the titles' context is a different sense, or the explanation and the claimed link describe different mechanisms, or you are unsure
- NO_EVIDENCE: the term itself does not appear in the titles
Term: {theory['name']}
Explanation: {theory['explanation']}
Claimed link: {theory.get('link','')}
Titles:
{numbered}"""
    try:
        reply = llm_text("Reply with one line only.", prompt, 60).upper()
    except Exception:
        return "NO_EVIDENCE", None
    verdict = next((v for v in ("MISMATCH", "NO_EVIDENCE", "MATCH")
                    if v in reply), "NO_EVIDENCE")
    if verdict != "MATCH":
        return verdict, None
    named = re.search(r"\d+", reply)
    if named and 1 <= int(named.group()) <= len(works):
        return verdict, int(named.group()) - 1
    # Judge named no usable title: fall back mechanically to the
    # first title that actually contains the term.
    for i, title in enumerate(titles):
        if _title_contains_term(theory["name"], [title]):
            return verdict, i
    return verdict, 0


async def verify_theories(theories: list[dict]) -> tuple[list[dict], list[dict]]:
    """Crossref serially (1 req/sec public pool); judges in parallel."""
    works_per = []
    for i, theory in enumerate(theories):
        if i:
            await asyncio.sleep(1.05)
        try:
            works_per.append(await asyncio.to_thread(crossref_works, theory["name"]))
        except Exception:
            works_per.append([])
    verdicts = await asyncio.gather(*[
        asyncio.to_thread(judge_theory, theory, works)
        for theory, works in zip(theories, works_per)
    ]) if theories else []
    kept, dropped = [], []
    for theory, works, (verdict, evidence) in zip(theories, works_per, verdicts):
        entry = {**theory, "verdict": verdict,
                 "titles": [w["title"] for w in works],
                 "evidence": works[evidence] if evidence is not None
                 and 0 <= evidence < len(works) else None}
        (kept if verdict == "MATCH" else dropped).append(entry)
    return kept, dropped


# --- Stage 2 (graph first): causal-graph candidates ---
# Input: academic question only. Several candidate paths, not one.

CANDIDATE_KINDS = (
    "a shared trait of form or function that both sides have",
    "a common cause, shared context, timing, or who ends up in each group",
    "a mediator: the first side changes this, and this changes the result",
    "one more distinct path of a different kind (for example culture, body and senses, economy or institutions, language or naming)",
)


def stage3_causal_graph(academic_q: str, japanese: bool) -> dict:
    """Variables plus several candidate paths connecting them."""
    lang = "Japanese" if japanese else "English"
    slots = ["1: what varies first (the possible cause), in ordinary words",
             "2: what is measured as the result, in ordinary words"]
    for i, kind in enumerate(CANDIDATE_KINDS, 1):
        base = 3 + (i - 1) * 3
        # Grounds first, conclusion last: how the path would connect
        # the sides is reasoned out before the node is named.
        slots.append(f"{base}: candidate {i} path, one short sentence: how {kind} would connect the two sides if the relation held (NONE if you cannot think of one)")
        slots.append(f"{base+1}: candidate {i} connecting node, in ordinary words: the name for what that path goes through (NONE if the path is NONE)")
        slots.append(f"{base+2}: candidate {i} kind, exactly COMMON if the node influences both sides, or MEDIATOR if the first side changes the node and the node changes the result")
    slots.append("15: a rival explanation that does not assume the relation holds, one short sentence")
    prompt = f"""Focus: only draw the causal graph for the research question below: the two variables, and several different candidate paths that could connect them.
Stance: suppose, for the sake of argument, that the relation could hold. Do not dismiss it as coincidence or spurious, and do not stop at the surface objects. Look beneath them for what the two sides might share or what might connect them: shared traits of form or function, common causes, mediators, the settings, timing and contexts where each side appears, and who ends up in each group. Give a different kind of candidate path in each candidate slot, so the candidates are genuinely different explanations, not rewordings. Only the last slot steps back from this stance.
Fill ONLY the numbered slots, one per line, format exactly 'N: value'. No extra lines.
- Ordinary words in {lang}, no code-style names.
- Do not invent numeric thresholds or group boundaries.
{chr(10).join(slots)}
Research question: {academic_q}"""
    try:
        v = fill_slots(llm_text("Fill numbered slots only, one per line.", prompt, 560), 15)
    except Exception:
        v = [""] * 15
    candidates = []
    for i in range(MAX_CANDIDATES):
        base = 2 + i * 3
        path, node, kind = v[base].strip(), v[base+1].strip(), v[base+2].strip()
        # Guard: a kind word in the node slot means the node itself
        # was never named; drop that candidate rather than draw it.
        if node and node.upper() not in ("NONE", "COMMON", "MEDIATOR"):
            candidates.append({
                "node": node,
                "kind": "mediator" if "MEDIAT" in kind.upper() else "common",
                "path": "" if path.upper() == "NONE" else path,
            })
    return {"cause": v[0], "result": v[1], "candidates": candidates,
            "rival": v[14] if v[14].upper() != "NONE" else ""}


# --- Stage 4: measurement comparison (input: variable list only) ---

def stage4_measurement(variables: list[str], japanese: bool) -> list[str]:
    lang = "Japanese" if japanese else "English"
    var_text = "\n".join(f"- {v}" for v in variables[:3]) or "- (none)"
    prompt = f"""Focus: only compare ways to measure each item below.
Fill ONLY the numbered slots, one per line, format exactly 'N: value'. No extra lines.
- For each item, reason grounds first: first state what aspect the measure must capture and the main pitfall, then give two measurement methods and one strength and one weakness of each, in {lang}.
- Keep amounts as amounts; do not invent cutoff values for grouping.
1: item 1: method A vs method B, strengths and weaknesses, 2 sentences
2: item 2: method A vs method B, strengths and weaknesses, 2 sentences
3: item 3: method A vs method B, strengths and weaknesses, 2 sentences
Items:
{var_text}"""
    try:
        v = fill_slots(llm_text("Fill numbered slots only, one per line.", prompt, 500), 3)
    except Exception:
        v = [""] * 3
    return [x for x in v if x]


# --- Stage 5: design decision (input: academic question + measurement) ---

def stage5_design(academic_q: str, measurement: list[str], graph: dict,
                  kept: list[dict], japanese: bool) -> list[str]:
    """Grounds first, conclusion last: bias and decision criterion are
    reasoned out (slots 1-2) before the design decision (slot 3).
    Returns [bias, criterion, design, first_step]."""
    lang = "Japanese" if japanese else "English"
    meas_text = "\n".join(f"- {m}" for m in measurement) or "- (none)"
    cand_text = "\n".join(
        f"- {c['node']} ({c.get('kind','')}): {c.get('path','')}"
        for c in graph.get("candidates") or []) or "- (none)"
    theory_text = "\n".join(
        f"- {t['name']}: {t.get('link','')}" for t in kept) or "- (none)"
    prompt = f"""Focus: only decide a study design for the research question below, considering biases, using the grounds given (measurement comparison, causal-graph candidates, verified theories). The design should be able to tell the candidate paths apart.
Fill ONLY the numbered slots, one per line, format exactly 'N: value'. No extra lines. Write in {lang}. Reason grounds first: slots 1 and 2 before the design decision in slot 3.
- Consider selection bias, confounding, measurement bias, and who is missing.
- Do not invent numeric thresholds, cutoffs, frequencies, scores, or sample
  sizes. Decide comparisons and procedures, not numbers without a basis.
1: the bias most likely to distort this study, and how a procedure could reduce it
2: what result would support the relation, and what result would weaken it, in words (no invented numbers)
3: design in one or two sentences (who, comparison, procedure, medium), chosen in light of slots 1 and 2
4: the first small step that can be done in 15 minutes
Research question: {academic_q}
Measurement comparison:
{meas_text}
Causal-graph candidates:
{cand_text}
Verified theories:
{theory_text}"""
    try:
        v = fill_slots(llm_text("Fill numbered slots only, one per line.", prompt, 500), 4)
    except Exception:
        v = [""] * 4
    return v


# --- Stage 6: related research (OpenAlex + Crossref) ---
# Queries are shown paired with the APIs used. Abstracts judge
# relevance; relevant OA PDFs are read with pypdf, topic sentences
# are listed mechanically, then rearranged under PICO/PECO/SPIDER
# by number only (code quotes the verbatim sentence).
#
# Query design (user direction 2026-12-20): a study with exactly
# this hypothesis's target almost never exists. What can be found
# is similar research whose target, outcome or line of reasoning
# differs, and -- by decomposing the hypothesis to its core theory
# -- work showing that theory's possibilities and limits, from
# which applicability to this question can be judged. So queries
# are built from specialist terms only: phrases used in the target
# research, similar research or neighbouring research, and rarely
# anywhere else. General words that appear in countless unrelated
# papers (frequency, preference, consumption, people, liking...)
# must not enter a query; they match everything and discriminate
# nothing. Prompting alone did not stop coined compounds, so
# terms are established-only by construction (see
# _established_terms): verified theory names, or phrases copied
# verbatim from retrieved papers, picked by number. Code
# assembles the actual query per API -- a boolean expression
# for OpenAlex (uppercase AND/OR, quoted phrases; bare spaces are
# AND there), a plain word list for Crossref (no boolean operators;
# words are matched and ranked by relevance).

GENERAL_WORDS = {
    "a", "an", "the", "and", "or", "of", "in", "on", "for", "to",
    "with", "between", "among", "people", "person", "human", "study",
    "studies", "research", "analysis", "effect", "effects", "frequency",
    "preference", "preferences", "consumption", "liking", "behavior",
    "behaviour", "relationship", "relation", "association", "influence",
    "impact", "factor", "factors", "role", "level", "levels", "use",
    "using", "based", "approach", "model", "theory", "general",
    "different", "various", "new", "high", "low", "more", "less",
}


def _specialist_term(value):
    """Keep one specialist phrase; drop general-word-only terms."""
    term = clean_text(value, 60).strip("\"'()")
    term = re.sub(r"\b(AND|OR|NOT)\b", " ", term)
    term = clean_text(term, 60)
    if not term or term.upper() == "NONE":
        return ""
    if re.search(r"[\u3040-\u30ff\u3400-\u9fff]", term):
        return ""  # search terms are the English phrases papers use
    words = re.findall(r"[A-Za-z][A-Za-z-]*", term.lower())
    if not words or len(words) > 6:
        return ""
    if all(w in GENERAL_WORDS for w in words):
        return ""
    return term


def _assemble_queries(groups, include_limits=True, limit=3):
    """Term groups -> [(openalex_boolean, crossref_word_list), ...].

    Each group: specialist terms for one mechanism (synonyms, OR-ed)
    plus one specialist context term (AND-ed) where similar studies
    live. A final limits query anchors the core theory term with
    possibility/limit vocabulary -- those words are general, but
    AND-ed to a rare specialist phrase they discriminate.
    """
    pairs, seen = [], set()
    for group in groups:
        terms = [t for t in dict.fromkeys(group.get("terms") or []) if t]
        if not terms:
            continue
        key = tuple(sorted(t.lower() for t in terms))
        if key in seen:
            continue
        seen.add(key)
        context = group.get("context") or ""
        quoted = " OR ".join(f'"{t}"' for t in terms)
        if len(terms) > 1:
            quoted = f"({quoted})"
        # Context words stay unquoted: quoted-phrase AND quoted-phrase
        # is so strict it returns nothing; bare words are AND-ed with
        # stemming, which still anchors the specialist mechanism term.
        openalex = quoted + (f" AND {context}" if context else "")
        crossref = " ".join(terms + ([context] if context else []))
        pairs.append((openalex, crossref))
    if include_limits and groups and groups[0].get("terms"):
        core = groups[0]["terms"][0]
        pairs.append((
            f'"{core}" AND (limitations OR "boundary conditions" '
            f'OR critique OR replication)',
            f"{core} limitations boundary conditions critique replication"))
    return pairs[:limit]


SEARCH_STRATEGIES = ("SIMILAR", "FOUNDATION", "LIMITS", "NEIGHBOR")


def stage6_strategy(academic_q, graph, kept, japanese=False):
    """The model itself chooses the search-strategy order.

    One simple job: judge the nature of this question and rank
    which strategy is likely to hit. Grounds first (assessment,
    then each choice with its reason), conclusion is the order
    code reads from the code slots. Input: academic question +
    graph candidates + verified theories -- exactly what judging
    hit likelihood needs, nothing else.
    """
    lang = "Japanese" if japanese else "English"
    cand_text = "\n".join(
        f"- {c['node']}: {c['path']}" for c in graph.get("candidates") or [])
    theories = ", ".join(t["name"] for t in kept) or "(none verified)"
    prompt = f"""Focus: only choose the order of literature-search strategies for the research question below. Do not name search terms.
Strategies:
- SIMILAR: direct similar research -- studies of a similar target, outcome or mechanism, using specialist terms for the candidate paths.
- FOUNDATION: foundational-theory literature -- work on the underlying theory or construct that could explain a candidate path, whatever its surface target.
- LIMITS: the core theory's possibilities and limits -- boundary conditions, critique, replication, where it does and does not apply.
- NEIGHBOR: neighbouring field or measurement constructs -- adjacent fields or measurement constructs where similar research lives.
Judge which strategy is likely to hit for THIS question, and rank them. Do not search indiscriminately:
- If an established mechanism and specialist vocabulary for this kind of link likely exist, SIMILAR can hit first.
- If the combination is outlandish or naive -- everyday objects with no obvious established link, a pairing research is unlikely to have taken up directly -- direct search will almost certainly miss; put FOUNDATION first and investigate the underlying theory instead.
- If a core theory is already verified but whether it applies here is uncertain, LIMITS ranks high.
- If the variables are hard to measure or the mechanism lives in an adjacent field, NEIGHBOR ranks high.
Fill ONLY slots 1 to 9, one per line, format exactly 'N: value'. No extra lines. Reasons in {lang}.
1: nature of this question: is an established link and specialist vocabulary likely, or is the combination outlandish/naive and unlikely to have been studied directly? One sentence, grounds for the ranking
2: first strategy code (SIMILAR, FOUNDATION, LIMITS or NEIGHBOR)
3: why that strategy is most likely to hit for this question, one sentence
4: second strategy code
5: why it is second, one sentence
6: third strategy code
7: why it is third, one sentence
8: fourth strategy code
9: why it is last, one sentence
Research question: {academic_q}
Variables: {graph.get('cause','')} -> {graph.get('result','')}
Candidate paths:
{cand_text}
Verified theories: {theories}"""
    try:
        v = fill_slots(llm_text("Fill numbered slots only, one per line.", prompt, 500), 9)
    except Exception:
        v = [""] * 9
    order, reasons = [], {}
    for code_slot, reason_slot in ((1, 2), (3, 4), (5, 6), (7, 8)):
        m = re.search(r"SIMILAR|FOUNDATION|LIMITS|NEIGHBOR",
                      (v[code_slot] or "").upper())
        if m and m.group() not in order:
            order.append(m.group())
            if v[reason_slot] and v[reason_slot].upper() != "NONE":
                reasons[m.group()] = v[reason_slot]
    # Fallback / completion: verified theory -> similar research is
    # plausible; none verified -> foundational theory first.
    fallback = (["SIMILAR", "FOUNDATION", "LIMITS", "NEIGHBOR"] if kept
                else ["FOUNDATION", "SIMILAR", "LIMITS", "NEIGHBOR"])
    for code in fallback:
        if code not in order:
            order.append(code)
    return {"assessment": v[0], "order": order, "reasons": reasons}


_PHRASE_STOP = GENERAL_WORDS | {
    "is", "are", "was", "were", "be", "been", "being", "as", "at",
    "by", "from", "into", "that", "this", "these", "those", "it",
    "its", "we", "our", "they", "their", "than", "then", "when",
    "which", "who", "whom", "what", "how", "not", "no", "but",
    "if", "so", "such", "can", "could", "may", "might", "will",
    "would", "also", "however", "results", "result", "found",
    "show", "shows", "shown", "suggest", "suggests", "paper",
    "article", "review", "journal", "volume", "pages", "abstract",
}


def _literature_phrases(works, cap=24):
    """2-3 word phrases occurring verbatim in retrieved titles /
    abstracts, most frequent first. These are existing phrases by
    construction: code copies them out of real papers, so a coined
    compound can never enter a query through this list."""
    counts = {}
    for work in works or []:
        for field in ("title", "abstract"):
            words = re.findall(r"[A-Za-z][A-Za-z-]*",
                               (work.get(field) or "").lower())
            for n in (3, 2):
                for i in range(len(words) - n + 1):
                    gram = words[i:i + n]
                    if gram[0] in _PHRASE_STOP or gram[-1] in _PHRASE_STOP:
                        continue
                    if all(w in _PHRASE_STOP for w in gram):
                        continue
                    if not any(len(w) >= 5 for w in gram):
                        continue
                    phrase = " ".join(gram)
                    if _specialist_term(phrase):
                        counts[phrase] = counts.get(phrase, 0) + 1
    ranked = sorted(counts, key=lambda ph: (-counts[ph], -len(ph), ph))
    out = []
    for phrase in ranked:
        if any(phrase in kept_phrase or kept_phrase in phrase
               for kept_phrase in out):
            continue
        out.append(phrase)
        if len(out) >= cap:
            break
    return out


def _established_terms(kept, works=()):
    """The only phrases allowed into a search query: Crossref-
    verified theory names (title gate + judge MATCH upstream),
    then phrases copied verbatim from retrieved papers. Nothing
    the model freely names is ever a search term."""
    terms, seen = [], set()
    for theory in kept or []:
        term = _specialist_term(
            re.split(r"\(|\bor\b", theory.get("name") or "")[0])
        if term and term.lower() not in seen:
            seen.add(term.lower())
            terms.append(term)
    for phrase in _literature_phrases(works):
        if phrase.lower() not in seen:
            seen.add(phrase.lower())
            terms.append(phrase)
    return terms


def stage6_queries(academic_q, graph, kept, strategy="SIMILAR"):
    """[(openalex_query, crossref_query), ...] for ONE strategy,
    built only from established terms (verified theory names).
    No model call: free term naming coined phrases that match no
    paper (live check 2026-12-21). With no verified theory there
    is no established term, so no search is invented."""
    terms = _established_terms(kept)[:2]
    if not terms:
        return []
    groups = [{"terms": [t], "context": ""} for t in terms]
    pairs = _assemble_queries(groups,
                              include_limits=(strategy == "LIMITS"),
                              limit=3)
    if strategy == "LIMITS":
        return pairs[-1:] if pairs else []
    return pairs[:2]


MAX_RELATED_ROUNDS = 3  # initial search + at most two recursive retries


def _subdivide_pairs(pairs):
    """Mechanical subdivision: each quoted established phrase alone,
    context and AND-ed parts dropped (broader, still established)."""
    terms = []
    for openalex_q, _crossref_q in pairs:
        for term in re.findall(r'"([^"]+)"', openalex_q):
            term = _specialist_term(term)
            if term and term not in terms:
                terms.append(term)
    return [(f'"{t}"', t) for t in terms[:3]]


def stage6_rephrase(academic_q, graph, kept, failed_pairs):
    """Recursive retry, mechanical only: subdivide the failed
    established phrases and add the core theory's limits query.
    The model is not asked for new terms -- rephrasing by free
    naming is exactly where coined phrases came from."""
    pairs = _subdivide_pairs(failed_pairs)
    terms = _established_terms(kept)
    if terms:
        limits = _assemble_queries(
            [{"terms": [terms[0]], "context": ""}],
            include_limits=True, limit=3)[-1:]
        pairs += [pr for pr in limits if pr not in pairs]
    return pairs[:3]


def _abstract_from_inverted(inv):
    if not inv:
        return ""
    return " ".join(w for _, w in sorted((pos, w) for w, ps in inv.items() for pos in ps))


def openalex_works(query, rows=8, extra_filter=None, sort=None,
                   require_fulltext=True):
    params = {"per-page": rows,
              "select": "id,display_name,publication_year,doi,"
                        "abstract_inverted_index,open_access,"
                        "best_oa_location,type,cited_by_count,"
                        "authorships,primary_location"}
    if query:
        params["search"] = query
    filters = []
    if require_fulltext:
        filters.append("has_fulltext:true")
    if extra_filter:
        filters.append(extra_filter)
    if filters:
        params["filter"] = ",".join(filters)
    if sort:
        params["sort"] = sort
    url = "https://api.openalex.org/works?" + urllib.parse.urlencode(params)
    headers = {"User-Agent": USER_AGENT}
    key = os.getenv("OPENALEX_API_KEY", "").strip()
    if key:
        headers["Authorization"] = f"Bearer {key}"
    request = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(request, timeout=8) as response:
        data = json.loads(response.read().decode("utf-8"))
    out = []
    for item in data.get("results", []):
        oa = item.get("best_oa_location") or {}
        doi = (item.get("doi") or "").replace("https://doi.org/", "")
        source = ((item.get("primary_location") or {}).get("source")
                  or {})
        authors = [clean_text((a.get("author") or {}).get(
            "display_name"), 60)
            for a in (item.get("authorships") or [])[:3]]
        work_type = item.get("type") or ""
        out.append({"title": clean_text(item.get("display_name"), 220),
                    "year": item.get("publication_year"), "doi": doi,
                    "abstract": clean_text(_abstract_from_inverted(item.get("abstract_inverted_index")), 2500),
                    "pdf_url": oa.get("pdf_url") or "",
                    "landing": oa.get("landing_page_url") or item.get("id") or "",
                    "api": "OpenAlex", "query": query,
                    "openalex_id": (item.get("id") or "").rsplit("/", 1)[-1],
                    "type": work_type,
                    "venue": clean_text(source.get("display_name"), 120),
                    "cited_by": item.get("cited_by_count") or 0,
                    "authors": [a for a in authors if a],
                    # Peer-reviewed preference (user direction):
                    # journal/conference article or review only;
                    # preprints and datasets do not count.
                    "peer_reviewed": work_type in ("article", "review")
                    and source.get("type") in ("journal", "conference")})
    return [w for w in out if w["title"]]


def crossref_search(query, rows=8):
    url = "https://api.crossref.org/works?" + urllib.parse.urlencode({
        "query.bibliographic": query, "rows": rows,
        "select": "title,DOI,abstract,link,URL,published,type,"
                  "container-title,is-referenced-by-count,author"})
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=8) as response:
        data = json.loads(response.read().decode("utf-8"))
    out = []
    for item in data.get("message", {}).get("items", []):
        title = (item.get("title") or [""])[0]
        if not title:
            continue
        abstract = re.sub(r"<[^>]+>", " ", item.get("abstract") or "")
        pdf = ""
        for link in item.get("link") or []:
            if "pdf" in (link.get("content-type") or ""):
                pdf = link.get("URL") or ""
        year = None
        try:
            year = item["published"]["date-parts"][0][0]
        except Exception:
            pass
        work_type = item.get("type") or ""
        out.append({"title": clean_text(title, 220), "year": year,
                    "doi": clean_text(item.get("DOI"), 200),
                    "abstract": clean_text(abstract, 2500), "pdf_url": pdf,
                    "landing": item.get("URL") or "", "api": "Crossref",
                    "query": query, "openalex_id": "", "type": work_type,
                    "venue": clean_text(
                        (item.get("container-title") or [""])[0], 120),
                    "cited_by": item.get("is-referenced-by-count") or 0,
                    "authors": [clean_text(a.get("family"), 60)
                                for a in (item.get("author") or [])[:3]
                                if a.get("family")],
                    "peer_reviewed": work_type in (
                        "journal-article", "proceedings-article")})
    return out


def judge_one(academic_q, work):
    prompt = f"""Focus: only judge, from title and abstract alone, whether this paper is relevant to the research question. A study with exactly this target almost never exists, so count as relevant also similar research with a different target, outcome or line of reasoning when it shares the mechanism or core theory, work showing that theory's possibilities or limits, and neighbouring-field or measurement-construct work that bears on how these variables connect or are measured. Count as irrelevant a paper that only shares general words or surface objects.
Reply with exactly one word: RELEVANT or IRRELEVANT.
Research question: {academic_q}
Title: {work['title']}
Abstract: {work['abstract'][:900] or '(no abstract; judge by title)'}"""
    try:
        return "RELEVANT" in llm_text("Reply with one word only.", prompt, 20).upper().replace("IRRELEVANT", "")
    except Exception:
        return False


async def judge_relevance(academic_q, works):
    """Abstract-only relevance, one simple judgement per paper, parallel."""
    if not works:
        return []
    return list(await asyncio.gather(*[
        asyncio.to_thread(judge_one, academic_q, w) for w in works]))

def topic_sentences(text, cap=40):
    """First sentence of each paragraph/section chunk, mechanically."""
    text = re.sub(r"\s+", " ", text or "")
    chunks = re.split(r"(?<=[.!?。])\s+(?=[A-Z0-9\u3040-\u9fff])", text)
    out, seen = [], set()
    for chunk in chunks:
        sent = clean_text(chunk, 320)
        if 40 <= len(sent) <= 320 and sent.lower() not in seen:
            if re.search(r"references|acknowledg|copyright|doi\.org", sent, re.I):
                continue
            seen.add(sent.lower())
            out.append(sent)
        if len(out) >= cap:
            break
    return out


def fetch_pdf_text(url):
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=8) as response:
        data = response.read(4_000_001)
    if len(data) > 4_000_000 or not data[:4] == b"%PDF":
        return ""
    from pypdf import PdfReader
    reader = PdfReader(io.BytesIO(data))
    parts = []
    for page in reader.pages[:15]:
        try:
            parts.append(page.extract_text() or "")
        except Exception:
            continue
    return clean_text(" ".join(parts), 60000)


PICO_LABELS = ("P (who/what studied)", "I/E (intervention or exposure)",
               "C (comparison)", "O (outcome)", "D (design/method)",
               "R (result/finding)")


def arrange_pico(sentences):
    """Number-only rearrangement; code quotes verbatim sentences.
    The hypothesis is not given, so extraction is not bent by it."""
    if not sentences:
        return []
    listing = "\n".join(f"{i}. {s}" for i, s in enumerate(sentences, 1))
    slots = "\n".join(f"{i+1}: sentence number for {label}, or NONE"
                       for i, label in enumerate(PICO_LABELS))
    prompt = f"""Focus: only assign the numbered sentences below to PICO/PECO/SPIDER slots.
Fill ONLY the numbered slots, one per line, format exactly 'N: value'. Value is one sentence number or NONE. No extra lines.
{slots}
Sentences:
{listing}"""
    try:
        v = fill_slots(llm_text("Fill numbered slots only, one per line.", prompt, 200), len(PICO_LABELS))
    except Exception:
        v = [""] * len(PICO_LABELS)
    out = []
    for label, value in zip(PICO_LABELS, v):
        m = re.search(r"\d+", value or "")
        if m and 1 <= int(m.group()) <= len(sentences):
            out.append((label, sentences[int(m.group()) - 1]))
    return out


# --- Multi-stage collection helpers ---
# Stage A foundations (representative + review), stage B recent
# citing papers, stage C gap filling. Representative papers are
# named from model knowledge but only become cards after a code
# title-match verification against search results.

def _work_key(work):
    return (work["doi"].lower() if work.get("doi") else
            re.sub(r"[^a-z0-9]+", " ", work["title"].lower()).strip())


def _merge_works(merged, works):
    new_keys = []
    for w in works:
        key = _work_key(w)
        if key in merged:
            m = merged[key]
            m["apis"] = sorted(set(m["apis"] + [w["api"]]))
            m["queries"] = sorted(set(m["queries"] + [w["query"]]))
            for field in ("abstract", "pdf_url", "year", "doi",
                          "openalex_id", "venue", "type"):
                m[field] = m.get(field) or w.get(field)
            m["cited_by"] = max(m.get("cited_by") or 0,
                                w.get("cited_by") or 0)
            m["peer_reviewed"] = bool(m.get("peer_reviewed")
                                      or w.get("peer_reviewed"))
            m["authors"] = m.get("authors") or w.get("authors") or []
        else:
            merged[key] = {**w, "apis": [w["api"]],
                           "queries": [w["query"]]}
            new_keys.append(key)
    return new_keys


def _peer_sort_key(work):
    """Peer-reviewed first, then citation count, then readable."""
    return (not work.get("peer_reviewed"),
            -(work.get("cited_by") or 0),
            not work.get("abstract"), not work.get("pdf_url"))


def _title_similarity(a, b):
    stop = {"a", "an", "the", "of", "on", "in", "and", "to", "for"}
    ta = {w for w in re.findall(r"[a-z0-9]+", a.lower())
          if w not in stop}
    tb = {w for w in re.findall(r"[a-z0-9]+", b.lower())
          if w not in stop}
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / max(len(ta), len(tb))


def _clean_theory_term(name):
    """First specialist phrase of a theory name, dropping
    parenthetical alternatives the selection stage sometimes
    appends ('Mere Exposure Effect (or Visual Similarity...)')."""
    text = re.split(r"\(|\bor\b", name or "")[0]
    return _specialist_term(text)


def stage6_foundations(academic_q, graph, kept):
    """Name representative foundational papers; review terms are
    the verified theory names, never freely named.

    One simple job, model knowledge only. Exact published title
    and first-author surname + year; NONE when unsure -- code
    verifies by title match, but an invented title wastes a
    search and must not be guessed.
    """
    cand_text = "\n".join(
        f"- {c['node']}: {c['path']}" for c in graph.get("candidates") or [])
    theories = ", ".join(t["name"] for t in kept)
    prompt = f"""Focus: only name foundational literature for the research question below. Nothing else.
First, representative papers: classic or landmark peer-reviewed papers in the field(s) behind the candidate paths that anyone studying this must know, whether or not they answer this exact question. Give the exact title as published and the first author's surname with the year. Only name papers you are confident really exist with that title; if unsure, answer NONE -- do not invent titles or authors.
Fill ONLY slots 1 to 6, one per line, format exactly 'N: value'. No extra lines.
1: exact title of representative paper 1, or NONE
2: first author surname and year of paper 1, or NONE
3: exact title of representative paper 2, or NONE
4: first author surname and year of paper 2, or NONE
5: exact title of representative paper 3, or NONE
6: first author surname and year of paper 3, or NONE
Research question: {academic_q}
Variables: {graph.get('cause','')} -> {graph.get('result','')}
Candidate paths:
{cand_text}
Verified theories: {theories}"""
    try:
        v = fill_slots(llm_text("Fill numbered slots only, one per line.",
                                prompt, 400), 6)
    except Exception:
        v = [""] * 6
    papers = []
    for base in (0, 2, 4):
        title = clean_text(v[base], 220).strip('\"')
        author = clean_text(v[base + 1], 60)
        if title and title.upper() != "NONE" and len(title) >= 12:
            papers.append({"title": title,
                           "author": "" if author.upper() == "NONE"
                           else author})
    # Review searches use verified theory names only. Free naming
    # here produced coined phrases ('Shape Preference', 'Buoyancy'
    # as review anchors, live check 2026-12-21); an established
    # term is one already verified against Crossref titles.
    review_terms = _established_terms(kept)[:2]
    return {"papers": papers[:3], "review_terms": review_terms}


def stage6_gap(academic_q, cards, kept=()):
    """Name the remaining gap and pick established phrases to fill
    it, or NONE. The model chooses by NUMBER from phrases that
    already exist -- verified theory names and phrases copied
    verbatim from the collected papers' titles/abstracts -- so it
    cannot coin a search term. Free-text terms are ignored."""
    allowed = _established_terms(kept, cards)
    if not allowed:
        return None
    card_text = "\n".join(f"- {c['title']}" for c in cards) or "(none)"
    allowed_text = "\n".join(
        f"{i}. {term}" for i, term in enumerate(allowed, 1))
    prompt = f"""Focus: only judge whether a gap remains between the research question and the papers already collected, and pick search phrases for it from the numbered list.
A gap is a missing link: a mechanism, population, outcome or measurement step the question needs that none of the collected papers covers. If the collected papers already cover the question's links, answer NONE in slot 1.
You may only pick phrases from the numbered list below, by their number. Do not write a search phrase yourself.
Fill ONLY slots 1 to 3, one per line, format exactly 'N: value'. No extra lines.
1: the missing link in one short phrase, or NONE
2: number of the listed phrase closest to that missing link
3: number of a second listed phrase, or NONE
Research question: {academic_q}
Collected papers:
{card_text}
Established phrases (verified theory names and phrases from the collected papers):
{allowed_text}"""
    try:
        v = fill_slots(llm_text("Fill numbered slots only, one per line.",
                                prompt, 250), 3)
    except Exception:
        v = [""] * 3
    if not v[0] or v[0].upper() == "NONE":
        return None
    terms = []
    for slot in (v[1], v[2]):
        m = re.search(r"\d+", slot or "")
        if m and 1 <= int(m.group()) <= len(allowed):
            term = allowed[int(m.group()) - 1]
            if term not in terms:
                terms.append(term)
    if not terms:
        return None
    return {"gap": v[0],
            "pairs": _assemble_queries(
                [{"terms": [t], "context": ""} for t in terms],
                include_limits=False, limit=2)}


def semantic_scholar_citing(doi, rows=25):
    """Recent citing papers via Semantic Scholar (fallback when
    OpenAlex is unavailable, e.g. keyless rate limits)."""
    url = ("https://api.semanticscholar.org/graph/v1/paper/DOI:"
           + urllib.parse.quote(doi, safe="")
           + "/citations?" + urllib.parse.urlencode({
               "fields": "title,year,externalIds,abstract,venue,"
                         "publicationTypes,citationCount,openAccessPdf",
               "limit": rows}))
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=8) as response:
        data = json.loads(response.read().decode("utf-8"))
    since = datetime.now(timezone.utc).year - 5
    out = []
    for entry in data.get("data", []):
        item = entry.get("citingPaper") or {}
        if not item.get("title") or (item.get("year") or 0) < since:
            continue
        types = item.get("publicationTypes") or []
        out.append({
            "title": clean_text(item["title"], 220),
            "year": item.get("year"),
            "doi": clean_text((item.get("externalIds") or {}).get("DOI"), 200),
            "abstract": clean_text(item.get("abstract"), 2500),
            "pdf_url": (item.get("openAccessPdf") or {}).get("url") or "",
            "landing": "", "api": "Semantic Scholar",
            "query": f"cites DOI {doi}", "openalex_id": "",
            "type": ",".join(types),
            "venue": clean_text(item.get("venue"), 120),
            "cited_by": item.get("citationCount") or 0, "authors": [],
            "peer_reviewed": bool({"JournalArticle", "Conference"}
                                  & set(types))})
    return out


def citing_works(work):
    """(works, api, query_label, ok): recent papers citing work."""
    since = datetime.now(timezone.utc).year - 5
    oa_id = work.get("openalex_id") or ""
    if oa_id:
        label = f"cites {oa_id} since {since}"
        try:
            works = openalex_works(
                "", rows=25, require_fulltext=False,
                extra_filter=(f"cites:{oa_id},"
                              f"from_publication_date:{since}-01-01,"
                              "type:article"),
                sort="cited_by_count:desc")
            for w in works:
                w["query"] = label
            if works:
                return works, "OpenAlex", label, True
        except Exception:
            pass
    doi = work.get("doi") or ""
    if doi:
        label = f"cites DOI {doi}"
        try:
            return semantic_scholar_citing(doi), "Semantic Scholar", label, True
        except Exception:
            return [], "Semantic Scholar", label, False
    return [], "OpenAlex", f"cites {oa_id or work['title']}", False


def originality_score(hint_count, screened):
    """Transparent game score: fewer hint papers after screening
    more candidates = more likely novel. Formula is shown with
    its numbers in the reply; it is a prompt to explore, not a
    proof of novelty."""
    scarcity = (6 - min(hint_count, 6)) / 6
    scope = min(1.0, screened / 18)
    return round(100 * scarcity * scope)


async def related_research(academic_q, graph, kept, progress=None,
                           japanese=False):
    # Multi-stage collection (user direction 2026-12-20):
    # A foundations (representative papers verified by title
    # match + review papers), B recent citing papers that may
    # hint at the question, C gap-filling search if a gap
    # remains. Peer-reviewed work sorts first in code. Cards
    # stream out as each stage lands; the originality score
    # closes the section. progress(key, payload) per block.
    searches, merged, cards = [], {}, []
    screened = 0
    hint_count = 0
    plan = {"order": ["FOUNDATION", "REVIEW", "CITING", "GAP"],
            "reasons": {}}
    if progress:
        await progress("related_strategy", plan)

    async def emit_searches():
        if progress:
            await progress("related_searches", list(searches))

    async def search_round(items, tag):
        """items: [{oa, cr, oa_filter, fulltext}]; OA parallel,
        Crossref spaced chain. Returns newly merged works."""
        async def search_openalex(item):
            try:
                return True, await asyncio.to_thread(
                    openalex_works, item["oa"],
                    extra_filter=item.get("oa_filter"),
                    require_fulltext=item.get("fulltext", True))
            except Exception:
                return False, []

        async def search_crossref_chain():
            out = []
            for item in items:
                await asyncio.sleep(1.05)  # Crossref public pool 1 req/sec
                try:
                    out.append((True, await asyncio.to_thread(
                        crossref_search, item["cr"])))
                except Exception:
                    out.append((False, []))
            return out

        oa_results, cr_results = await asyncio.gather(
            asyncio.gather(*[search_openalex(i) for i in items]),
            search_crossref_chain())
        found = []
        for item, (oa_ok, oa_found), (cr_ok, cr_found) in zip(
                items, oa_results, cr_results):
            searches.append((item["oa"], "OpenAlex", oa_ok, tag))
            searches.append((item["cr"], "Crossref", cr_ok, tag))
            found += oa_found + cr_found
        new_keys = _merge_works(merged, found)
        await emit_searches()
        return [merged[k] for k in new_keys]

    async def cardify(work, stage):
        text, source = "", ""
        if work.get("pdf_url"):
            try:
                text = await asyncio.to_thread(
                    fetch_pdf_text, work["pdf_url"])
                source = "PDF full text" if text else ""
            except Exception:
                text = ""
        if not text and work.get("abstract"):
            text, source = work["abstract"], "abstract only (PDF unavailable)"
        sentences = topic_sentences(text)
        pico = await asyncio.to_thread(
            arrange_pico, sentences) if sentences else []
        card = {**work, "source": source, "pico": pico, "stage": stage,
                "sentence_count": len(sentences)}
        cards.append(card)
        if progress:
            await progress(f"related_card_{len(cards)}", card)
        return card

    async def judge_and_cardify(candidates, stage, cap):
        nonlocal screened, hint_count
        candidates = sorted(candidates, key=_peer_sort_key)[:12]
        if not candidates or cap <= 0:
            return 0
        screened += len(candidates)
        relevance = await judge_relevance(academic_q, candidates)
        chosen = [w for w, rel in zip(candidates, relevance) if rel]
        chosen.sort(key=_peer_sort_key)
        made = 0
        for work in chosen[:cap]:
            await cardify(work, stage)
            made += 1
        hint_count += made
        return made

    # --- Stage A: foundations ---
    naming = await asyncio.to_thread(
        stage6_foundations, academic_q, graph, kept)
    items = []
    for paper in naming["papers"]:
        items.append({"oa": f'"{paper["title"]}"',
                      "cr": (paper["title"] + " " + paper["author"]).strip(),
                      "fulltext": False, "tag": "FOUNDATION"})
    for term in naming["review_terms"]:
        items.append({"oa": f'"{term}"', "cr": f"{term} review",
                      "oa_filter": "type:review", "fulltext": False,
                      "tag": "REVIEW"})
    if not items:
        # Naming came back empty (live check 2026-12-20: donut
        # question produced no foundation searches at all, only
        # gap searches). Fall back to review searches on the
        # cleaned theory names so stage A always runs.
        for theory in kept[:2]:
            term = _clean_theory_term(theory["name"])
            if term:
                items.append({"oa": f'"{term}"',
                              "cr": f"{term} review",
                              "oa_filter": "type:review",
                              "fulltext": False, "tag": "REVIEW"})
    foundation_works = []
    if items:
        # One round, but searches keep their own stage tag.
        by_tag = {}
        for item in items:
            by_tag.setdefault(item["tag"], []).append(item)
        new_works = []
        for tag, tag_items in by_tag.items():
            new_works += await search_round(tag_items, tag)
        screened += len(new_works)
        # Representative papers: verified by title match in code.
        for paper in naming["papers"]:
            matches = [w for w in merged.values()
                       if _title_similarity(paper["title"], w["title"]) >= 0.5
                       and w not in foundation_works]
            if matches:
                matches.sort(key=_peer_sort_key)
                foundation_works.append(matches[0])
        for work in foundation_works[:2]:
            await cardify(work, "FOUNDATION")
        # Review papers: type/title must say review; relevance
        # judged, peer-reviewed first.
        review_candidates = [
            w for w in new_works
            if w not in foundation_works
            and (w.get("type") == "review"
                 or re.search(r"review|meta-analysis|systematic",
                              w["title"], re.I))]
        before = hint_count
        await judge_and_cardify(review_candidates, "REVIEW", 1)
        hint_count = before  # reviews are foundations, not hints
        foundation_works += [c for c in cards
                             if c.get("stage") == "REVIEW"]
    # --- Stage B: recent citing papers ---
    citing_candidates = []
    seeds = [w for w in foundation_works
             if w.get("openalex_id") or w.get("doi")][:2]
    if seeds:
        results = await asyncio.gather(*[
            asyncio.to_thread(citing_works, w) for w in seeds])
        found = []
        for works, api, label, ok in results:
            searches.append((label, api, ok, "CITING"))
            found += works
        new_keys = _merge_works(merged, found)
        await emit_searches()
        citing_candidates = [merged[k] for k in new_keys
                             if merged[k] not in cards]
    await judge_and_cardify(citing_candidates, "CITING", 2)
    # --- Stage C: gap filling ---
    gap_note = ""
    if hint_count < 2:
        gap = await asyncio.to_thread(stage6_gap, academic_q, cards, kept)
        pairs = []
        if gap:
            gap_note = gap["gap"]
            pairs = gap["pairs"]
        if not pairs:
            pairs = await asyncio.to_thread(
                stage6_queries, academic_q, graph, kept, "SIMILAR")
        if pairs:
            works = await search_round(
                [{"oa": oa, "cr": cr} for oa, cr in pairs], "GAP")
            await judge_and_cardify(
                [w for w in works if w not in cards], "GAP", 2)
        if hint_count == 0 and pairs:
            # Recursive rephrase once, capped: subdivide toward
            # the core theory rather than repeating the search.
            retry = await asyncio.to_thread(
                stage6_rephrase, academic_q, graph, kept, pairs)
            retry = [(oa, cr) for oa, cr in retry
                     if oa not in {q for q, _a, _o, _t in searches}]
            if retry:
                works = await search_round(
                    [{"oa": oa, "cr": cr} for oa, cr in retry], "GAP")
                await judge_and_cardify(
                    [w for w in works if w not in cards], "GAP", 2)
    score = originality_score(hint_count, screened)
    related = {"searches": searches, "cards": cards, "strategy": plan,
               "candidate_count": screened,
               "relevant_count": len(cards), "hint_count": hint_count,
               "screened": screened, "gap": gap_note,
               "originality": score,
               "foundation_count": sum(
                   1 for c in cards
                   if c.get("stage") in ("FOUNDATION", "REVIEW"))}
    if progress:
        await progress("originality", related)
    return related


def deterministic_fallback(question: str, japanese: bool) -> dict:
    if japanese:
        return {
            "academic_q": question,
            "kept": [], "dropped": [], "related": None, "comparisons": {},
            "graph": {"cause": "先に変わるもの", "result": "結果として測るもの",
                      "candidates": [
                          {"node": "両方に共通する特徴", "kind": "common",
                           "path": "共通する特徴への反応が両方を動かす。"},
                          {"node": "両方に影響しうる第三のもの", "kind": "common",
                           "path": "第三のものが両方を同時に動かす。"}],
                      "rival": "偶然の一致や、集まる人の偏りで見えているだけかもしれない。"},
            "measurement": ["各変数を、自己申告と記録の両方で測り、食い違いを確認する。"],
            "design": [
                "うまくいった事例だけ集める偏りを避け、外れた事例も記録する。",
                "比較相手より結果が一貫して違えば支持、差がなければ関係を弱める。",
                "似た条件の比較相手を用意し、同じ物差しで同じ時期に測る。",
                "15分で、対象・条件・結果・比較条件を1行ずつ書く。",
            ],
        }
    return {
        "academic_q": question,
        "kept": [], "dropped": [], "related": None, "comparisons": {},
        "graph": {"cause": "what varies first", "result": "the measured result",
                  "candidates": [
                      {"node": "a trait both sides share", "kind": "common",
                       "path": "Responding to the shared trait moves both sides."},
                      {"node": "a third influence on both", "kind": "common",
                       "path": "A third influence moves both sides at once."}],
                  "rival": "It may be coincidence, or who ends up in each group."},
        "measurement": ["Measure each variable by self-report and by records, and check where they disagree."],
        "design": [
            "Avoid collecting only successful cases; record negative cases too.",
            "A consistent difference from the comparison supports it; no difference weakens it.",
            "Prepare a similar comparison group and measure both the same way at the same time.",
            "In 15 minutes, write one line each for people, condition, outcome, comparison.",
        ],
    }


def _mermaid_label(text: str, limit: int = 40) -> str:
    label = clean_text(text, limit)
    return (label.replace('"', "'").replace("[", "(").replace("]", ")")
            .replace("|", "/").replace("`", "'"))


def _md(text: str) -> str:
    """Make model text safe as one Markdown paragraph/list item:
    no stray emphasis/code markers, no leading block markers."""
    t = clean_text(text, 900).replace("`", "'").replace("*", "")
    t = re.sub(r"^(?:#+|>|[-+]|\d+[.)])\s+", "", t)
    return t


def _crossref_line(work: dict) -> str:
    """Evidence title as a DOI link when the DOI is well-formed;
    plain quoted title otherwise. Brackets in the title are
    parenthesised so they cannot break the Markdown link, and the
    DOI is percent-encoded outside unreserved characters and '/'
    (DOIs may contain parentheses/semicolons)."""
    title = _md(work.get("title", "")).replace("[", "(").replace("]", ")")
    doi = (work.get("doi") or "").strip()
    if re.fullmatch(r"10\.\S+", doi) and not re.search(r'[<>"\s]', doi):
        url = "https://doi.org/" + urllib.parse.quote(doi, safe="/-._~")
        return f"- Crossref: [\u201c{title}\u201d]({url})"
    return f"- Crossref: \u201c{title}\u201d"


def causal_graph(graph: dict) -> list[str]:
    """Mermaid: cause/result nodes plus every candidate path.
    COMMON candidate -> both sides; MEDIATOR cause -> node -> result."""
    cause, result = graph.get("cause", ""), graph.get("result", "")
    if not (cause and result):
        return []
    lines = ["```mermaid", "graph LR",
             f'  A["{_mermaid_label(cause)}"]',
             f'  B["{_mermaid_label(result)}"]',
             "  A --> B"]
    for i, c in enumerate(graph.get("candidates") or [], 1):
        lines.append(f'  C{i}["{_mermaid_label(c["node"])}"]')
        if c.get("kind") == "mediator":
            lines += [f"  A --> C{i}", f"  C{i} --> B"]
        else:
            lines += [f"  C{i} --> A", f"  C{i} --> B"]
    lines.append("```")
    return lines


# Block titles are bilingual (English first, Japanese second) for
# every reader: the event audience is mostly English-speaking, and
# the same headings appear as web frame tabs and as Markdown
# headings on ASI:One. Body labels still follow the question.
_HEADINGS = {
    "hypothesis": "Testable hypothesis / 検証できる仮説",
    "graph": "Variables and causal-graph candidates / 変数と因果グラフの候補",
    "data": "Data to collect / 集めるデータ",
    "verify": "How to verify / 検証のしかた",
    "rule": "Decision rule / 判定ルール",
    "next": "Next 15 minutes / 次の15分",
    "watch": "Watch out / 注意",
    "grounds": "Grounds / 根拠",
    "theory_head": "Related theories (Crossref context-checked) / 関連する理論（Crossref文脈確認済み）",
    "theory_pending": "Related theories (context check running) / 関連する理論（文脈確認中）",
    "related_head": "Related research, multi-stage (OpenAlex + Crossref) / 関連研究・多段収集（OpenAlex + Crossref）",
    "originality_head": "Originality score / オリジナリティ・スコア",
}


def _labels(japanese: bool) -> dict:
    if japanese:
        return {**_HEADINGS,
            "none_theory": "文脈確認を通った理論はありませんでした（造語や文脈違いは除外しています）。",
            "link": "因果関係の説明", "dropped": "除外", "rival": "対抗説明",
            "kind": {"common": "両方への影響", "mediator": "媒介"},
            "search": "検索", "query": "検索クエリ", "failed": "（取得失敗）",
            "failed_summary": "取得失敗", "failed_all": "下記の{api}検索はすべて失敗しています",
            "strategy": "検索戦略",
            "strategy_names": {"SIMILAR": "直接の類似研究", "FOUNDATION": "代表論文", "REVIEW": "レビュー論文", "CITING": "引用する最近の論文", "GAP": "ギャップを埋める論文", "LIMITS": "理論の可能性と限界", "NEIGHBOR": "隣接分野・測定構成概念"},
            "stage_names": {"FOUNDATION": "代表論文", "REVIEW": "レビュー論文", "CITING": "引用する最近の論文（ヒント）", "GAP": "ギャップを埋める論文"},
            "peer_yes": "査読付き誌", "peer_no": "査読未確認", "cited": "被引用",
            "none_related": "抄録で関連すると判断したOA文献はありませんでした。",
            "comparison_none": "{name}から制限時間内に返答がありませんでした。",
            "comparison_pending": "返答を待っています（届いたら別タブに表示されます）。",
            "working": "考えています…",
            "related_optional": "関連文献調査は初期応答には含めていません。調べる場合は、次に「関連文献を調べる: {question}」と送ってください。Web版では「関連文献を調べる」ボタンでも実行できます。",
            "related_unavailable": "関連文献調査を実行できませんでした。元の問いを添えて、もう一度「関連文献を調べる: <問い>」と送ってください。",
        }
    return {**_HEADINGS,
        "none_theory": "No theory passed the context check (coined or wrong-sense terms are dropped).",
        "link": "Explains the relation", "dropped": "dropped",
        "rival": "Rival explanation",
        "kind": {"common": "influences both", "mediator": "mediator"},
        "search": "Search", "query": "Query", "failed": " (failed)",
        "failed_summary": "failed", "failed_all": "every {api} search below failed",
        "strategy": "Search strategy",
        "strategy_names": {"SIMILAR": "direct similar research", "FOUNDATION": "representative papers", "REVIEW": "review papers", "CITING": "recent citing papers", "GAP": "gap-filling papers", "LIMITS": "theory possibilities and limits", "NEIGHBOR": "neighbouring field / measurement constructs"},
        "stage_names": {"FOUNDATION": "Representative paper", "REVIEW": "Review paper", "CITING": "Recent citing paper (hint)", "GAP": "Gap-filling paper"},
        "peer_yes": "peer-reviewed venue", "peer_no": "peer review not confirmed", "cited": "cited by",
        "none_related": "No open-access paper was judged relevant from its abstract.",
        "comparison_none": "{name} did not reply within the time limit.",
        "comparison_pending": "Waiting for its reply (it will appear in its tab when it arrives).",
        "working": "Working…",
        "related_optional": "Related-research search is not part of this first reply. To run it, send next: \"Search related research: {question}\". On the web page, the Search related research button does the same.",
        "related_unavailable": "Related-research search could not run. Send \"Search related research: <question>\" again with the original question.",
    }

def block_hypothesis(academic_q: str, japanese: bool, level: int = 3) -> str:
    return f"{'#' * level} {_labels(japanese)['hypothesis']}\n\n{_md(academic_q)}"


def block_design(design: list, japanese: bool) -> str:
    """Conclusion blocks: verify / decision rule / next 15 minutes.
    design is reasoned grounds-first: [bias, criterion, design, step]."""
    L = _labels(japanese)
    design = (list(design) + ["", "", "", ""])[:4]
    parts = []
    for label, text in ((L["verify"], design[2]), (L["rule"], design[1]),
                        (L["next"], design[3])):
        parts.append(f"### {label}" + (f"\n\n{_md(text)}" if text else ""))
    return "\n\n".join(parts)


def block_theories(kept: list, candidates: list, japanese: bool,
                   level: int = 4, pending: bool = False) -> str:
    L = _labels(japanese)
    head = L["theory_pending"] if pending else L["theory_head"]
    lines = [f"{'#' * level} {head}", ""]
    if kept:
        for t in kept:
            cand = t.get("candidate") or 0
            cand_note = ""
            if 1 <= cand <= len(candidates):
                cand_note = f" ({_md(candidates[cand-1]['node'])})"
            lines.append(f"- **{_md(t['name'])}**{cand_note}")
            if t.get("link"):
                lines.append(f"- {L['link']}: {_md(t['link'])}")
            if t.get("explanation"):
                lines.append(f"- {_md(t['explanation'])}")
            evidence = t.get("evidence") or (
                {"title": t["titles"][0]} if t.get("titles") else None)
            if evidence:
                lines.append(_crossref_line(evidence))
            lines.append("")
        return "\n".join(lines).rstrip()
    return "\n".join(lines + [L["none_theory"]])


def block_related_searches(searches: list, japanese: bool,
                           level: int = 4, plan: dict = None) -> str:
    L = _labels(japanese)
    lines = [f"{'#' * level} {L['related_head']}", ""]
    if plan and plan.get("order"):
        names = L["strategy_names"]
        order_text = " → ".join(names.get(c, c) for c in plan["order"])
        first = plan["order"][0]
        reason = (plan.get("reasons") or {}).get(first, "")
        lines.append(f"- {L['strategy']}: {order_text}"
                     + (f"（{_md(reason)}）" if reason and japanese
                        else f" ({_md(reason)})" if reason else ""))
    # Failures are summarised once per API instead of repeating
    # the failure tag on every search line: when every search on
    # an API failed, the per-line tag says nothing new. Partial
    # failures keep the tag so the failed queries stay identified.
    # Query + API pairing is kept on every line either way.
    totals, failures = {}, {}
    for entry in searches:
        totals[entry[1]] = totals.get(entry[1], 0) + 1
        if not entry[2]:
            failures[entry[1]] = failures.get(entry[1], 0) + 1
    for api in totals:
        failed_n = failures.get(api, 0)
        if not failed_n:
            continue
        count = f"{failed_n}/{totals[api]}件" if japanese else f"{failed_n}/{totals[api]}"
        summary = f"- {api}: {L['failed_summary']}（{count}）" if japanese else f"- {api}: {L['failed_summary']} ({count})"
        if failed_n == totals[api]:
            summary += (" -- " if japanese else " -- ") + L["failed_all"].format(api=api)
        lines.append(summary)
    for entry in searches:
        query, api, ok = entry[0], entry[1], entry[2]
        strategy = entry[3] if len(entry) > 3 else ""
        partial = 0 < failures.get(api, 0) < totals.get(api, 0)
        status = L["failed"] if (not ok and partial) else ""
        tag = f" [{L['strategy_names'].get(strategy, strategy)}]" if strategy else ""
        lines.append(f"- {L['search']}{tag}: \"{_md(query)}\" -- {api}{status}")
    return "\n".join(lines)


def block_related_card(card: dict, japanese: bool) -> str:
    L = _labels(japanese)
    title = _md(card["title"]).replace("[", "(").replace("]", ")")
    doi = (card.get("doi") or "").strip()
    lines = []
    if re.fullmatch(r"10\.\S+", doi) and not re.search(r'[<>"\s]', doi):
        url = "https://doi.org/" + urllib.parse.quote(doi, safe="/-._~")
        lines.append(f"- **[{title}]({url})**")
    else:
        lines.append(f"- **{title}**")
    meta = " / ".join(str(x) for x in [card.get("year"),
                                       "+".join(card["apis"]),
                                       card.get("source")] if x)
    lines.append(f"- {meta}")
    stage = L.get("stage_names", {}).get(card.get("stage", ""))
    if stage:
        lines.append(f"- {stage}")
    peer = L["peer_yes"] if card.get("peer_reviewed") else L["peer_no"]
    venue = card.get("venue") or ""
    cited = card.get("cited_by") or 0
    lines.append("- " + " / ".join(
        x for x in (peer, venue,
                    f"{L['cited']} {cited}" if cited else "") if x))
    for query in card["queries"]:
        lines.append(f"- {L['query']}: \"{_md(query)}\"")
    if card.get("pdf_url", "").startswith("https://"):
        lines.append(f"- [PDF]({card['pdf_url']})")
    for label, sentence in card["pico"]:
        lines.append(f"- {label}: \u201c{_md(sentence)}\u201d")
    return "\n".join(lines)


def block_originality(related: dict, japanese: bool,
                      level: int = 4) -> str:
    """Festive originality score with its formula and numbers.

    Fewer hint papers after screening more candidates scores
    higher; the message pushes the user's back either way, and
    the caveat keeps it from claiming proven novelty.
    """
    L = _labels(japanese)
    score = related.get("originality", 0)
    hint = related.get("hint_count", 0)
    screened = related.get("screened",
                           related.get("candidate_count", 0))
    searches_n = len(related.get("searches") or [])
    cards_n = len(related.get("cards") or [])
    if japanese:
        if score >= 80:
            rank, cheer = "未踏フロンティア級", "ヒント論文がほとんど見つかりませんでした。これは新規の研究かもしれません。背中を押します！"
        elif score >= 60:
            rank, cheer = "開拓の余地たっぷり", "近い研究は少なく、自分の切り口で進めそうです。背中を押します！"
        elif score >= 40:
            rank, cheer = "工夫次第で光る", "ヒントはありますが、まだ埋まっていない隙間がありそうです。"
        else:
            rank, cheer = "先行研究の土台あり", "土台になる研究がそろっています。そこから一歩先の問いを立てましょう。"
        formula = (f"計算式: 100 × (6 − min(ヒント論文 {hint}件, 6)) / 6 "
                   f"× min(1, 審査候補 {screened}件 / 18) = {score}")
        scope = (f"調べた範囲: 検索{searches_n}件・審査候補{screened}件・"
                 f"カード{cards_n}件（うちヒント論文{hint}件）")
        caveat = "スコアは今回調べた範囲での目安で、新規性の証明ではありません。"
    else:
        if score >= 80:
            rank, cheer = "Uncharted-frontier class", "Almost no hint papers turned up. This might be a genuinely new study -- go for it!"
        elif score >= 60:
            rank, cheer = "Plenty of room to pioneer", "Few close studies; your own angle can lead. Go for it!"
        elif score >= 40:
            rank, cheer = "Shines with a twist", "Hints exist, but an unfilled gap likely remains."
        else:
            rank, cheer = "Solid prior-work base", "The foundation is there; build the next question on it."
        formula = (f"Formula: 100 x (6 - min(hint papers {hint}, 6)) / 6 "
                   f"x min(1, screened {screened} / 18) = {score}")
        scope = (f"Searched scope: {searches_n} searches, {screened} "
                 f"candidates screened, {cards_n} cards "
                 f"({hint} hint papers)")
        caveat = "The score is a guide within the searched scope, not proof of novelty."
    stars = "★" * max(1, round(score / 20)) + "☆" * (5 - max(1, round(score / 20)))
    return "\n".join([
        f"{'#' * level} {L['originality_head']}", "",
        f"🎉✨ **{score} / 100** {stars} -- {rank} ✨🎉", "",
        cheer, "", f"- {formula}", f"- {scope}", f"- {caveat}"])


def block_related(related: dict, japanese: bool, level: int = 4) -> str:
    L = _labels(japanese)
    parts = [block_related_searches(related["searches"], japanese, level,
                                    plan=related.get("strategy"))]
    if related.get("originality") is not None:
        parts.append(block_originality(related, japanese, level))
    if related["cards"]:
        parts += [block_related_card(c, japanese) for c in related["cards"]]
    else:
        parts.append(L["none_related"])
    return "\n\n".join(parts)


def block_related_optional(question: str, japanese: bool,
                           level: int = 4) -> str:
    """Placeholder for the optional related-research phase.

    The first reply is deliberately limited to the hypothesis,
    causal graph, theories and design decision so it can meet
    the Fetch.ai response SLA. Literature collection is a
    separate user action, not silently omitted.
    """
    L = _labels(japanese)
    return "\n\n".join([
        f"{'#' * level} {L['related_head']}",
        "- " + L["related_optional"].format(question=_md(question)),
    ])


def format_related_reply(question: str, related: dict | None,
                         elapsed: float, used_llm: bool) -> str:
    japanese = is_japanese(question)
    L = _labels(japanese)
    if related is None:
        body = "\n\n".join([
            f"#### {L['related_head']}",
            "- " + L["related_unavailable"],
        ])
    else:
        body = block_related(related, japanese)
    return "\n\n".join([
        "## Daily Science",
        body,
        f"{'asi1-mini staged + Crossref/OpenAlex check' if used_llm else 'deterministic fallback'} | {elapsed:.1f}s",
        f"Build: {BUILD_ID}",
    ])


def parse_related_command(text: str) -> tuple[bool, str]:
    """Return (related_only, question).

    Web sends the same natural-language command as ASI:One users,
    so both routes share one protocol. A bare command has no
    question; the handler may fill it from the sender's last
    question when that state happens to survive.
    """
    raw = clean_text(text)
    patterns = (
        r"^(?:関連文献|関連研究)(?:を)?(?:調べる|調べて|検索する|検索して)\s*[:：]\s*(.+)$",
        r"^(?:search|find)\s+related\s+(?:research|literature|papers)\s*[:：]\s*(.+)$",
    )
    for pattern in patterns:
        m = re.match(pattern, raw, re.I)
        if m:
            return True, clean_text(m.group(1))
    if re.fullmatch(
            r"(?:関連文献|関連研究)(?:を)?(?:調べる|調べて|検索する|検索して)|"
            r"(?:search|find)\s+related\s+(?:research|literature|papers)",
            raw, re.I):
        return True, ""
    return False, raw


def block_graph(graph: dict, japanese: bool, level: int = 4) -> str:
    L = _labels(japanese)
    candidates = graph.get("candidates") or []
    lines = [f"{'#' * level} {L['graph']}", "",
             " / ".join(_md(x) for x in (graph.get("cause", ""),
                                         graph.get("result", "")) if x)]
    graph_lines = causal_graph(graph)
    if graph_lines:
        lines += [""] + graph_lines
    if candidates:
        lines.append("")
        for c in candidates:
            kind = L["kind"].get(c.get("kind"), c.get("kind", ""))
            path = f" -- {_md(c['path'])}" if c.get("path") else ""
            lines.append(f"- {_md(c['node'])} ({kind}){path}")
    return "\n".join(lines)


def block_measurement(measurement: list, japanese: bool,
                      level: int = 4) -> str:
    L = _labels(japanese)
    return "\n".join([f"{'#' * level} {L['data']}", ""]
                     + [f"- {_md(m)}" for m in measurement])


def block_watch(design: list, graph: dict, dropped: list,
                japanese: bool, level: int = 4) -> str:
    L = _labels(japanese)
    design = (list(design) + ["", "", "", ""])[:4]
    watch = []
    if design[0]:
        watch.append(_md(design[0]))
    if graph.get("rival"):
        watch.append(f"{L['rival']}: {_md(graph['rival'])}")
    if dropped:
        names = ", ".join(f"{_md(t['name'])} ({t['verdict']})" for t in dropped)
        watch.append(f"{L['dropped']}: {names}")
    return "\n".join([f"{'#' * level} {L['watch']}", ""]
                     + [f"- {w}" for w in watch])


def block_comparison(agent_info: dict, result: dict, japanese: bool,
                     level: int = 4) -> str:
    """Verbatim comparison-agent reply in its own block. Headings
    in the quoted text are demoted to bold so the web Worker's
    heading parser cannot route parts of it into other frames;
    block markers and working status are stripped, length capped."""
    L = _labels(japanese)
    head = (f"Comparison: {agent_info['name']} ({agent_info['handle']})"
            f" / 比較対象：{agent_info['name']}")
    note = agent_info["note_jp"] if japanese else agent_info["note_en"]
    lines = [f"{'#' * level} {head}", "", note]
    elapsed = result.get("elapsed")
    if elapsed is not None:
        lines.append(f"- {agent_info['name']}: {elapsed:.1f}s")
    text = (result.get("text") or "").strip()
    if result.get("pending"):
        lines += ["", L["comparison_pending"]]
        return "\n".join(lines)
    if not result.get("ok") or not text:
        lines += ["", L["comparison_none"].format(name=agent_info["name"])]
        return "\n".join(lines)
    text = text.replace("Status: working", "")
    text = re.sub(r"<!--block:[a-z0-9_]+-->", "", text)
    demoted = []
    for line in text[:6000].splitlines():
        m = re.match(r"^#{1,6}\s+(.*)$", line)
        demoted.append(f"**{m.group(1).strip()}**" if m else line)
    lines += ["", "\n".join(demoted).strip()]
    return "\n".join(lines)


def format_reply(question: str, result: dict, elapsed: float, used_llm: bool) -> str:
    """Display order is conclusion -> grounds, the reverse of the
    execution order (grounds -> conclusion): hypothesis, how to
    verify, decision rule and next 15 minutes first, then the
    grounds they rest on (theories, related research, causal-graph
    candidates, measurement comparison, watch-outs). Headings are
    real Markdown headings and every list is flat (no nesting)."""
    japanese = is_japanese(question)
    L = _labels(japanese)
    graph = result["graph"]
    candidates = graph.get("candidates") or []
    parts = ["## Daily Science",
             block_hypothesis(result["academic_q"], japanese),
             block_design(result["design"], japanese),
             f"### {L['grounds']}",
             block_theories(result["kept"], candidates, japanese)]
    if result.get("related") is not None:
        parts.append(block_related(result["related"], japanese))
    else:
        parts.append(block_related_optional(question, japanese))
    for agent_info in COMPARISON_AGENTS:
        comp = (result.get("comparisons") or {}).get(agent_info["key"])
        if comp is not None:
            parts.append(block_comparison(agent_info, comp, japanese))
    parts += [block_graph(graph, japanese),
              block_measurement(result["measurement"], japanese),
              block_watch(result["design"], graph, result["dropped"], japanese),
              f"{('asi1-mini staged + Crossref/OpenAlex check' if result.get('related') is not None else 'asi1-mini staged + Crossref theory check; related research optional') if used_llm else 'deterministic fallback'} | {elapsed:.1f}s",
              f"Build: {BUILD_ID}"]
    return "\n\n".join(parts)


async def build_reply(user_text: str, emit=None, compare=None,
                      include_related: bool | None = None) -> str:
    """emit(partial_text) is awaited with a snapshot ending in
    'Status: working' each time a stage completes, so small blocks
    appear sequentially instead of after the whole wait. Blocks are
    keyed: a later snapshot replaces a pending block in place
    (theory candidates -> verified theories, searches -> cards)."""
    started = time.perf_counter()
    related_only, question = parse_related_command(user_text)
    if include_related is None:
        include_related = related_only
    if related_only and not question:
        japanese = is_japanese(user_text)
        return format_related_reply(
            user_text, None, time.perf_counter() - started, False)
    if not question:
        return f"Send one daily question or hypothesis.\n\nBuild: {BUILD_ID}"
    japanese = is_japanese(question)
    blocks: dict[str, str] = {}
    lock = asyncio.Lock()
    emit_tasks = []

    async def show(key: str, block: str):
        if emit is None:
            return
        async with lock:
            blocks[key] = block
            # Delta only: one small keyed block per message. The
            # web Worker merges deltas by key; cumulative snapshots
            # made every mailbox delivery carry the whole reply so
            # far, which queued behind the first real block.
            # Fire-and-forget: awaiting mailbox delivery here
            # blocked the next stage (first real block took >20s
            # while sends queued). Computation continues; deltas
            # merge by key on the Worker side.
            async def _send(text):
                try:
                    await emit(text)
                except Exception:
                    pass  # a failed partial must not kill the reply
            emit_tasks.append(asyncio.create_task(
                _send(f"<!--block:{key}-->\n{block}"
                      "\n\nStatus: working")))

    # Comparison targets run in parallel from the start: the same
    # question (without any follow-up prior-context excerpt) goes
    # to each comparison agent, and each block is shown as soon as
    # that agent replies, independent of every stage below.
    comparison_tasks = {}
    if compare is not None and not related_only:
        comparison_query = question.split("Prior context (excerpt):")[0].strip()

        async def _compare_and_show(agent_info):
            t0 = time.perf_counter()
            try:
                text = await asyncio.wait_for(
                    compare(agent_info, comparison_query),
                    timeout=COMPARISON_TIMEOUT_SECONDS + 5)
                result = {"ok": bool((text or "").strip()),
                          "text": text or "",
                          "elapsed": time.perf_counter() - t0}
            except Exception:
                result = {"ok": False, "text": "",
                          "elapsed": time.perf_counter() - t0}
            await show(agent_info["key"],
                       block_comparison(agent_info, result, japanese,
                                        level=3))
            return result

        comparison_tasks = {
            a["key"]: asyncio.create_task(_compare_and_show(a))
            for a in COMPARISON_AGENTS}

    async def _comparison_results():
        # Do not block the main reply on comparison agents:
        # measured 2026-12-20, outbound envelopes to other
        # hosted agents only dispatch after this handler
        # returns, so waiting here deadlocks until the cap.
        # The comparison tasks keep running in the background
        # and show() their blocks when replies arrive; the web
        # page keeps polling the comparison tabs after done.
        await asyncio.sleep(0)  # let instant replies land
        out = {}
        for key, task in comparison_tasks.items():
            if task.done():
                try:
                    out[key] = task.result()
                except Exception:
                    out[key] = {"ok": False, "text": "", "elapsed": None}
            else:
                out[key] = {"ok": False, "pending": True,
                            "text": "", "elapsed": None}
        return out

    if not (os.getenv("ASI1_API_KEY", "").strip() and os.getenv("ASI1_BASE_URL", "").strip()):
        if related_only:
            return format_related_reply(
                question, None, time.perf_counter() - started, False)
        fallback = deterministic_fallback(question, japanese)
        fallback["comparisons"] = await _comparison_results()
        return format_reply(question, fallback,
                            time.perf_counter() - started, False)
    try:
        # Stage 1 (academic question) and the causal graph run in
        # parallel: the graph reads the user's own question, whose
        # surface objects are what the candidate paths connect, so
        # it does not need to wait for the rewrite. Each stage
        # still sees only its own input.
        academic_task = asyncio.create_task(asyncio.to_thread(
            stage1_academic_question, question, japanese))
        graph_task = asyncio.create_task(asyncio.to_thread(
            stage3_causal_graph, question, japanese))
        academic_q = await academic_task
        if not related_only:
            await show("hypothesis", block_hypothesis(academic_q, japanese))
        graph = await graph_task
        fallback = deterministic_fallback(question, japanese)
        if not (graph.get("cause") and graph.get("result")):
            graph = fallback["graph"]
        candidates = graph.get("candidates") or []
        if not related_only:
            await show("graph", block_graph(graph, japanese, level=3))
        measure_items = [graph["cause"], graph["result"]]
        if candidates:
            measure_items.append(candidates[0]["node"])

        async def measurement_pipeline():
            measurement = await asyncio.to_thread(
                stage4_measurement, measure_items, japanese)
            await show("measurement", block_measurement(
                measurement or fallback["measurement"], japanese, level=3))
            return measurement

        # Measurement and theory-name selection in parallel. The
        # pending theory block, the design decision and related
        # research all use the names + links only, so none of them
        # wait for the per-term explanations; explanations run
        # alongside and feed only the Crossref verification.
        measurement_task = None
        if not related_only:
            measurement_task = asyncio.create_task(measurement_pipeline())
        selected = await asyncio.to_thread(
            stage2_theories, academic_q, graph, japanese)
        if selected and not related_only:
            await show("theories", block_theories(
                selected, candidates, japanese, level=3, pending=True))
        explain_task = None
        if not related_only:
            explain_task = asyncio.create_task(
                explain_theories(selected, japanese))

        related_plan = {}

        async def related_progress(key, payload):
            if key == "related_strategy":
                related_plan.update(payload)
                await show("related_searches", block_related_searches(
                    [], japanese, level=3, plan=payload))
            elif key == "related_searches":
                await show(key, block_related_searches(
                    payload, japanese, level=3, plan=related_plan or None))
            elif key == "originality":
                await show(key, block_originality(payload, japanese,
                                                  level=3))
            else:
                await show(key, block_related_card(payload, japanese))

        if related_only:
            # Additional action: rerun only the prerequisites the
            # literature phase actually consumes (academic
            # question, graph, selected theory names). Measurement,
            # design, theory explanation/verification and
            # comparison agents are not repeated.
            related = await related_research(
                academic_q, graph, selected,
                progress=related_progress, japanese=japanese)
            reply = format_related_reply(
                question, related, time.perf_counter() - started, True)
            if emit_tasks:
                await asyncio.gather(*emit_tasks, return_exceptions=True)
            return reply

        related_task = None
        if include_related:
            related_task = asyncio.create_task(related_research(
                academic_q, graph, selected,
                progress=related_progress, japanese=japanese))
        else:
            await show("related_searches", block_related_optional(
                question, japanese, level=3))
        measurement = await measurement_task

        async def design_pipeline():
            # Grounds: measurement, graph candidates, selected
            # theories. Crossref verification is paper search, so
            # the design does not wait for it.
            design = await asyncio.to_thread(
                stage5_design, academic_q, measurement, graph, selected,
                japanese)
            shown = design if any(design) else fallback["design"]
            await show("design", block_design(shown, japanese))
            return design

        async def verify_pipeline():
            explained = await explain_task
            kept, dropped = await verify_theories(explained)
            await show("theories", block_theories(
                kept, candidates, japanese, level=3))
            return kept, dropped

        design, (kept, dropped) = await asyncio.gather(
            design_pipeline(), verify_pipeline())
        shown = design if any(design) else fallback["design"]
        await show("watch", block_watch(shown, graph, dropped,
                                        japanese, level=3))
        related = await related_task if related_task is not None else None
        result = {
            "academic_q": academic_q or fallback["academic_q"],
            "kept": kept, "dropped": dropped, "related": related,
            "comparisons": await _comparison_results(),
            "graph": graph,
            "measurement": measurement or fallback["measurement"],
            "design": design if any(design) else fallback["design"],
        }
        reply = format_reply(question, result,
                             time.perf_counter() - started, True)
        if emit_tasks:
            await asyncio.gather(*emit_tasks, return_exceptions=True)
        return reply
    except Exception:
        if related_only:
            return format_related_reply(
                question, None, time.perf_counter() - started, False)
        fallback = deterministic_fallback(question, japanese)
        fallback["comparisons"] = await _comparison_results()
        return format_reply(question, fallback,
                            time.perf_counter() - started, False)


def extract_text(msg) -> str:
    parts = []
    for item in getattr(msg, "content", []) or []:
        if getattr(item, "type", "") == "text":
            text = clean_text(str(getattr(item, "text", "") or ""))
            if text:
                parts.append(text)
    return "\n".join(parts).strip()


def create_agent():
    if Agent is None:
        raise RuntimeError("uagents is not installed in this environment")
    agent = Agent()
    protocol = Protocol(spec=chat_protocol_spec)
    # Pending comparison-agent calls by address, oldest first.
    # Their replies arrive as ordinary ChatMessages from their
    # addresses; they resolve the oldest pending call for that
    # address after a quiet period (DeepResearcher sends progress
    # updates before its report), and must never be treated as a
    # user question (that would recurse).
    pending_comparison: dict[str, list[dict]] = {
        a["address"]: [] for a in COMPARISON_AGENTS}
    last_question_by_sender: dict[str, str] = {}
    comparison_by_address = {a["address"]: a for a in COMPARISON_AGENTS}

    def _schedule_resolve(entry, quiet):
        if entry.get("timer") is not None:
            entry["timer"].cancel()

        async def _resolve_after_quiet():
            await asyncio.sleep(quiet)
            if not entry["future"].done():
                entry["future"].set_result("\n\n".join(entry["texts"]))

        entry["timer"] = asyncio.create_task(_resolve_after_quiet())

    @protocol.on_message(ChatMessage)
    async def on_chat_message(ctx: Context, sender: str, msg: ChatMessage):
        # Ack without blocking: mailbox delivery must not delay
        # the first stage.
        asyncio.create_task(ctx.send(
            sender,
            ChatAcknowledgement(
                timestamp=datetime.now(timezone.utc),
                acknowledged_msg_id=msg.msg_id,
            ),
        ))
        if sender in comparison_by_address:
            # Raw text: extract_text would collapse Markdown lines.
            text = "\n".join(
                str(getattr(item, "text", "") or "")
                for item in msg.content or []
                if getattr(item, "type", "") == "text").strip()[:6000]
            pending = pending_comparison[sender]
            if text and pending:
                entry = pending[0]
                entry["texts"].append(text)
                _schedule_resolve(
                    entry, comparison_by_address[sender]["quiet_seconds"])
                entry["texts"].append(text)
                if entry.get("timer") is not None:
                    entry["timer"].cancel()

                quiet = comparison_by_address[sender]["quiet_seconds"]

                async def _resolve_after_quiet(entry=entry, quiet=quiet):
                    await asyncio.sleep(quiet)
                    if not entry["future"].done():
                        entry["future"].set_result(
                            "\n\n".join(entry["texts"]))

                entry["timer"] = asyncio.create_task(_resolve_after_quiet())
            return
        if any(isinstance(item, (StartSessionContent, EndSessionContent)) for item in msg.content):
            ctx.logger.info("Session control frame received")
        user_text = extract_text(msg)
        if not user_text:
            return
        related_only, parsed_question = parse_related_command(user_text)
        if related_only and not parsed_question:
            previous = last_question_by_sender.get(sender, "")
            if previous:
                user_text = f"関連文献を調べる: {previous}"
        elif not related_only:
            last_question_by_sender[sender] = parsed_question
        def _direct_post(text: str):
            req = urllib.request.Request(
                WEB_DIRECT_URL,
                data=json.dumps(
                    {"session": str(ctx.session), "text": text}).encode(),
                headers={"content-type": "application/json",
                         "user-agent": USER_AGENT},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                resp.read()

        async def emit(partial: str):
            if sender == WEB_CLIENT_ADDRESS:
                try:
                    await asyncio.to_thread(_direct_post, partial)
                except Exception:
                    pass  # ACP backup below still delivers
            message = ChatMessage(
                timestamp=datetime.now(timezone.utc),
                msg_id=uuid4(),
                content=[TextContent(type="text", text=partial)],
            )
            if sender == WEB_CLIENT_ADDRESS:
                asyncio.create_task(ctx.send(sender, message))
            else:
                await ctx.send(sender, message)
        # First response immediately on receipt (before any stage):
        # whatever can be shown first is shown first; slow stages are
        # appended asynchronously as partial snapshots.
        asyncio.create_task(emit(
            "## Daily Science\n\n" + _labels(is_japanese(user_text))["working"]
            + "\n\nStatus: working"))
        async def call_comparison(agent_info: dict, query: str) -> str:
            entry = {"future": asyncio.get_running_loop().create_future(),
                     "texts": [], "timer": None}
            pending = pending_comparison[agent_info["address"]]
            pending.append(entry)

            async def _send():
                # Plain ctx.send, not awaited by the caller.
                # Measured 2026-12-20: envelopes to other hosted
                # agents dispatch when this handler returns, and
                # ScholarMatch then replied ~10s later; the reply
                # handler resolves the pending entry and the block
                # is shown then. send_and_receive never dispatched
                # at all in this hosted runtime (no log entry).
                try:
                    await ctx.send(agent_info["address"], ChatMessage(
                        timestamp=datetime.now(timezone.utc),
                        msg_id=uuid4(),
                        content=[TextContent(type="text", text=query)],
                    ))
                except Exception as exc:
                    ctx.logger.info(
                        f"comparison send failed: {exc!r}")

            asyncio.create_task(_send())
            try:
                return await asyncio.wait_for(
                    entry["future"], timeout=COMPARISON_TIMEOUT_SECONDS)
            except asyncio.TimeoutError:
                if entry["texts"]:
                    return "\n\n".join(entry["texts"])
                raise
            finally:
                if entry.get("timer") is not None:
                    entry["timer"].cancel()
                if entry in pending:
                    pending.remove(entry)

        try:
            reply = await asyncio.wait_for(
                build_reply(user_text, emit=emit),
                timeout=OVERALL_TIMEOUT_SECONDS
            )
        except Exception:
            related_only, q = parse_related_command(user_text)
            if related_only:
                reply = format_related_reply(
                    q or user_text, None, OVERALL_TIMEOUT_SECONDS, False)
            else:
                reply = format_reply(
                    q, deterministic_fallback(q, is_japanese(q)),
                    OVERALL_TIMEOUT_SECONDS, False)
        await emit(reply)

    @protocol.on_message(ChatAcknowledgement)
    async def on_ack(ctx: Context, sender: str, msg: ChatAcknowledgement):
        ctx.logger.debug(f"Ack for {msg.acknowledged_msg_id}")

    agent.include(protocol, publish_manifest=True)
    return agent


if Agent is not None:
    agent = create_agent()

    if __name__ == "__main__":
        agent.run()
