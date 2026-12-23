"""
Linq brain - Agentverse Hosted Agent (paste-ready, name-independent).

The Linq Worker sends one ACP ChatMessage per job, prefixed:
  EXTRACT\n<dumped text>            -> JSON {items:[...], proper_nouns:[{text,emoji}]}
  PICK\n<question>\n---\n<candidates as JSON lines>
                                     -> JSON {id, span}
  INTENT\n<user text>               -> JSON {intent, target}
  CHAT\n<JSON {message, now, pages, posts}>
                                     -> JSON {reply, ops, store}
  CHECK\n<JSON {now, pages, posts}>   -> JSON {checks:[question,...]}
Replies are JSON only. One asi1-mini call max, deterministic fallback,
immediate ChatAcknowledgement. No secrets in this file: Agentverse
injects ASI1_API_KEY / ASI1_BASE_URL into Hosted Agents.
"""

from __future__ import annotations

import asyncio
import json
import os
import re
import urllib.error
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

WORKER_DIRECT_URL = "https://tossbox-merryshipmas2026.c8ev9.workers.dev/acp/direct"
MAX_INPUT_CHARS = 4000
OVERALL_TIMEOUT_SECONDS = 12.0
LLM_TIMEOUT_SECONDS = 8.0


def clean(text: str, limit: int = MAX_INPUT_CHARS) -> str:
    return (text or "").strip()[:limit]


def fallback_extract(body: str) -> dict:
    words = re.findall(r"[A-Za-z0-9][A-Za-z0-9-]{1,30}", body.lower())
    item = {"title": clean(body, 40), "keywords": words[:12], "when": "", "where": "",
            "deadline": "", "effort_minutes": 0, "cycle": "", "span": clean(body, 500)}
    return {"items": [item], "proper_nouns": [], "research_memo": "", "source_url": ""}


def fetch_url_excerpt(body: str) -> tuple[str, str]:
    m = re.search(r"https://[^\s)]+", body)
    if not m:
        return "", ""
    url = m.group(0)
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Tossbox/0.1"})
        with urllib.request.urlopen(req, timeout=5) as r:
            html = r.read(200_000).decode("utf-8", "ignore")
        text = re.sub(r"<script.*?</script>|<style.*?</style>", " ", html, flags=re.S)
        text = re.sub(r"<[^>]+>", " ", text)
        text = re.sub(r"\s+", " ", text).strip()
        return url, text[:3000]
    except Exception:
        return url, ""


def fallback_pick(question: str, candidates: list[dict]) -> dict:
    # Worker already ranked candidates; first one is the deterministic pick.
    if not candidates:
        return {"id": None, "span": ""}
    top = candidates[0]
    return {"id": top.get("id"), "span": clean(str(top.get("body") or ""), 200)}


def call_llm_once(prompt: str, max_tokens: int = 700, timeout: float = LLM_TIMEOUT_SECONDS) -> dict | None:
    api_key = os.getenv("ASI1_API_KEY", "").strip()
    base_url = os.getenv("ASI1_BASE_URL", "").strip().rstrip("/")
    if not api_key or not base_url:
        return None
    body = json.dumps({
        "model": "asi1-mini",
        "messages": [
            {"role": "system", "content": "Return valid JSON only. No prose."},
            {"role": "user", "content": prompt},
        ],
        "max_tokens": max_tokens,
        "temperature": 0.2,
    }).encode("utf-8")
    request = urllib.request.Request(
        base_url + "/chat/completions",
        data=body,
        method="POST",
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json", "User-Agent": "TossboxBrain/0.1"},
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", "ignore")[:300]
        raise RuntimeError(f"HTTP {e.code} base_host={base_url.split('/')[2] if '://' in base_url else '?'} body={detail}")
    content = payload["choices"][0]["message"]["content"].strip()
    content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content)
    return json.loads(content)


def handle_extract(body: str) -> dict:
    source_url, excerpt = fetch_url_excerpt(body)
    prompt = (
        "Extract index data from this dumped note. A note may contain MULTIPLE "
        "separate contents (tasks, events, facts); split them into separate items, "
        "Sections headed [from photo] are separate photos tossed together; extract "
        "from every section. "
        "one per distinct content, never merge different deadlines. JSON keys: "
        "items (array; each item: title (short, same language as note), keywords "
        "(up to 8 strings), when (date/time natural form like 'December 20 at 3pm' "
        "or '12月20日15時', empty if none), where (place/address, empty if none), "
        "deadline (natural form, empty if none), effort_minutes (integer estimate, "
        "0 if unknown), cycle (recurrence like daily/weekly/毎週, empty if none), "
        "span (the SMALLEST exact substring of the note that contains ONLY this "
        "item -- never the whole note when it holds several items)), "
        "Each item's when/deadline must come only from that item's own span: "
        "never borrow a date or time from another item, section or heading "
        "that belongs to different content (a dinner date at the top of a "
        "note is not the shopping item's deadline); if this item's span "
        "carries no date, leave when/deadline empty even if other items "
        "have dates. "
        "proper_nouns (array of {text, emoji}: ONLY proper nouns - names of "
        "people, organizations, specific places, product/document titles - "
        "each with its exact text copied from the note and a fitting emoji; "
        "NEVER verbs, common nouns, dates or times: in 'ship v1 today' "
        "proper_nouns is empty; in 'Email the report to Tanaka by tomorrow' "
        "only Tanaka qualifies; empty array if none), "
        "research_memo (only if a source excerpt is given "
        "below: one or two sentences grounded in the excerpt; otherwise empty), "
        "source_quote (exact short quote from the excerpt supporting "
        "research_memo, otherwise empty). Do not invent facts.\n\nNote:\n" + body
        + ("\n\nSource excerpt:\n" + excerpt if excerpt else "")
    )
    err = ""
    try:
        parsed = call_llm_once(prompt, 1600 if len(body) > 4000 else 700,
                               timeout=14.0 if len(body) > 4000 else LLM_TIMEOUT_SECONDS)
    except Exception as e:
        parsed = None
        err = type(e).__name__ + ": " + str(e)[:200]
    if not isinstance(parsed, dict) or not (parsed.get("items") or parsed.get("title")):
        fb = fallback_extract(body)
        fb["_llm_error"] = err or "empty_or_invalid"
        fb["_has_key"] = bool(os.getenv("ASI1_API_KEY"))
        fb["_has_base"] = bool(os.getenv("ASI1_BASE_URL"))
        return fb
    fb = fallback_extract(body)
    quote = clean(str(parsed.get("source_quote") or ""), 120)
    frag = ""
    if source_url and quote:
        from urllib.parse import quote as urlquote
        frag = source_url + "#:~:text=" + urlquote(quote)
    raw_items = parsed.get("items") if isinstance(parsed.get("items"), list) and parsed["items"] else [parsed]
    items = []
    for o in raw_items[:24]:
        if not isinstance(o, dict):
            continue
        items.append({
            "title": clean(str(o.get("title") or body), 80),
            "keywords": [clean(str(k), 40) for k in o.get("keywords", []) if str(k).strip()][:8] or fb["items"][0]["keywords"],
            "when": clean(str(o.get("when") or ""), 60),
            "where": clean(str(o.get("where") or ""), 80),
            "deadline": clean(str(o.get("deadline") or ""), 60),
            "effort_minutes": max(0, min(100000, int(o.get("effort_minutes") or 0))),
            "cycle": clean(str(o.get("cycle") or ""), 60),
            "span": clean(str(o.get("span") or body), 500),
        })
    if not items:
        items = fb["items"]
    return {
        "items": items,
        "proper_nouns": parsed.get("proper_nouns") if isinstance(parsed.get("proper_nouns"), list) else [],
        "research_memo": clean(str(parsed.get("research_memo") or ""), 1000) if excerpt else "",
        "source_url": frag,
    }


INTENTS = ("dump", "ask", "what_now", "memory", "done", "delete", "edit", "merge", "split", "archive", "undo", "remind")


def fallback_intent(body: str) -> dict:
    t = body.strip()
    if re.search(r"what should i do|何をしたら|何すれば|いま何|今何", t, re.I):
        return {"intent": "what_now", "target": ""}
    if re.search(r"^(memory|メモリ|未完了一覧)$|show (me )?(everything|all)|全部(見せて|教えて)|何が残って", t, re.I):
        return {"intent": "memory", "target": ""}
    m = re.match(r"^(?:delete|remove)[:：\s]+(.+)$", t, re.I) or re.match(r"^(.+?)(?:を|は)?(?:削除|消して|消去)(?:して)?$", t)
    if m:
        return {"intent": "delete", "target": clean(m.group(1), 120)}
    m = re.match(r"^(?:done|完了|終わった)[:：\s]+(.+)$", t, re.I)
    if m:
        return {"intent": "done", "target": clean(m.group(1), 120)}
    m = re.match(r"^(.+?)(?:は|が)?(?:終わった|完了した|済んだ|done)$", t, re.I)
    if m:
        return {"intent": "done", "target": clean(m.group(1), 120)}
    if re.match(r"^(undo|restore|元に戻して|取り消して|復元して)$", t, re.I):
        return {"intent": "undo", "target": "", "target2": "", "value": ""}
    m = re.match(r"^(?:edit|correct|change)[:：\s]+(.+?)\s+(?:to|->|→)\s+(.+)$", t, re.I) or re.match(r"^(.+?)を(.+?)に(?:訂正|修正|変更)(?:して)?$", t)
    if m:
        return {"intent": "edit", "target": clean(m.group(1), 120), "target2": "", "value": clean(m.group(2), 500)}
    m = re.match(r"^merge[:：\s]+(.+?)\s+(?:and|with|into)\s+(.+)$", t, re.I) or re.match(r"^(.+?)と(.+?)を(?:統合|合体|まとめて)(?:して)?$", t)
    if m:
        return {"intent": "merge", "target": clean(m.group(1), 120), "target2": clean(m.group(2), 120), "value": ""}
    m = re.match(r"^split[:：\s]+(.+)$", t, re.I) or re.match(r"^(.+?)を(?:分割|分けて)(?:して)?$", t)
    if m:
        return {"intent": "split", "target": clean(m.group(1), 120), "target2": "", "value": ""}
    m = re.match(r"^archive[:：\s]+(.+)$", t, re.I) or re.match(r"^(.+?)をアーカイブ(?:して)?$", t)
    if m:
        return {"intent": "archive", "target": clean(m.group(1), 120), "target2": "", "value": ""}
    m = re.match(r"^remind(?: me)?(?: about)?[:：\s]+(.+)$", t, re.I) or re.match(r"^(.+?)(?:を|について)?(?:リマインド|知らせて)(?:して)?$", t)
    if m:
        return {"intent": "remind", "target": clean(m.group(1), 120), "target2": "", "value": clean(m.group(1), 120)}
    if re.search(r"[?？]\s*$|\b(where|when|what|who|which|find|search|show me)\b|教えて|探して|どこ|いつ|だれ|誰", t, re.I):
        return {"intent": "ask", "target": ""}
    return {"intent": "dump", "target": ""}


def handle_intent(body: str) -> dict:
    prompt = (
        "Classify what the user wants in this message to a note-keeping "
        "assistant. The user may phrase it freely in any language; do not "
        "require fixed commands. JSON keys: intent (one of: dump = saving/"
        "tossing in information, a task, a note, an update; ask = asking "
        "about something saved earlier; what_now = asking what to do next / "
        "priorities; memory = asking to see everything still open / the "
        "whole list; done = reporting something is finished/completed; delete = asking to delete/remove a saved note; "
        "edit = correcting/changing a saved note; merge = combining two topics/pages into one; "
        "split = separating one topic/page into two; archive = archiving a topic/page; "
        "undo = undoing/restoring the last deletion; remind = asking to be reminded about something), "
        "target (the thing acted on, copied from the message; otherwise empty), "
        "target2 (for merge: the second topic; otherwise empty), "
        "value (for edit: the corrected text; for remind: when to remind; otherwise empty). Examples: 'dentist is sorted' -> done, "
        "target 'dentist'; 'what have I got on my plate?' -> memory; "
        "'where did I put the keys' -> ask; 'buy milk tomorrow' -> dump; "
        "'何から手をつけよう' -> what_now; '歯医者終わった' -> done; 'get rid of the dentist note' -> delete, target 'dentist'; 'そのメモ消して' -> delete. "
        "When unsure between dump and ask, choose dump.\n\nMessage:\n" + body
    )
    try:
        parsed = call_llm_once(prompt)
    except Exception:
        parsed = None
    if not isinstance(parsed, dict) or parsed.get("intent") not in INTENTS:
        return fallback_intent(body)
    return {"intent": parsed["intent"],
            "target": clean(str(parsed.get("target") or ""), 120),
            "target2": clean(str(parsed.get("target2") or ""), 120),
            "value": clean(str(parsed.get("value") or ""), 500)}


CHAT_OPS = ("done", "delete", "delete_all", "archive", "undo", "edit", "merge", "split", "remind", "postpone")


def handle_chat(payload_text: str) -> dict:
    try:
        payload = json.loads(payload_text)
    except Exception:
        return {"error": "bad_chat_payload"}
    message = clean(str(payload.get("message") or ""), 2000)
    if not message:
        return {"error": "empty_message"}
    pages = payload.get("pages") if isinstance(payload.get("pages"), list) else []
    posts = payload.get("posts") if isinstance(payload.get("posts"), list) else []
    context = json.dumps(
        {"now": payload.get("now") or "", "open_pages": pages,
         "recent_posts": posts},
        ensure_ascii=False)[:8500]
    prompt = (
        "You are Tossbox, a note-keeping assistant in a messaging thread. "
        "The user tosses in notes/tasks and later asks in plain words. "
        "The database context below (open pages = aggregated topics with "
        "deadline/effort/cycle; recent posts = originals, the source of "
        "truth) is all you know; never invent facts not in it. "
        "Respond with JSON keys: category (string), reply (string), "
        "ops (array), store (bool), clarify (bool).\n"
        "FIRST classify the message into exactly one category:\n"
        "- question: the user asks something (recall, search, list, "
        "priorities, in any natural phrasing). Answer in reply from "
        "the context, ops empty, store false, clarify false. Do NOT "
        "quote sources yourself: a separate system stage locates and "
        "verifies the exact original span and attaches it. If nothing "
        "matches, say so plainly. Never store a question as a task.\n"
        "- command: the user instructs an action on saved items or "
        "reports a state change (done/delete/delete-all/archive/undo/"
        "edit/postpone/merge/split/remind), in ANY natural phrasing "
        "and either language, no fixed commands. You MUST emit the "
        "op(s); replying conversationally or searching/listing the "
        "items instead of acting is a failure. E.g. 'clear all item "
        "in your memory' / '全部削除' / 'メモリを空にして' -> category "
        "command, ops=[{op: delete_all, target: '', value: ''}], "
        "store false. '牛乳買ったよ' / 'I bought the milk' -> done "
        "with target copied EXACTLY from the matching open page "
        "title. '歯医者のメモいらない' / 'drop the dentist note' -> "
        "delete. 'やっぱ戻して' / 'bring that back' -> undo. "
        "'会議を来週に回して' / 'push the meeting to next week' -> "
        "postpone, value = the new when copied from the message. "
        "'会議は2時じゃなくて4時' / 'actually the meeting is at 4, "
        "not 2' -> edit. reply = short confirmation. store false, "
        "unless the message ALSO contains new information to save.\n"
        "- idea: new information to save with no fixed date/time "
        "(note, task, thought, update). reply empty, ops empty, "
        "store true, clarify false. The system stores and aggregates "
        "it; the user only gets a seen reaction.\n"
        "- schedule: new information to save that carries a date "
        "and/or time (appointment, meeting, deadline, event: '明日15時"
        "に歯医者', 'meeting Tue 3pm Room B'). reply empty, ops empty, "
        "store true, clarify false. The system stores it and "
        "aggregates it with its date/time; do not answer it as a "
        "question and do not treat it as a command.\n"
        "- ambiguous: you genuinely cannot tell whether it is a "
        "question, a command, an idea or a schedule (e.g. a fragment "
        "that could be asking about, acting on, or saving the same "
        "thing). Then category ambiguous, clarify true, ops empty, "
        "store false, and reply = ONE short question asking which it "
        "is, naming the options in the user's language (e.g. JA: "
        "'これは質問・命令・アイデア・予定のどれですか？'; EN: 'Is "
        "that a question, a command, an idea, or a schedule?'). Do "
        "not guess, do not search, do not store. Clear cases are NOT "
        "ambiguous: a plain note/task/appointment is idea/schedule "
        "even when short.\n"
        "Language: reply ALWAYS in the language the user wrote in "
        "(Japanese message -> Japanese reply, English -> English, "
        "other languages likewise), including confirmations and "
        "clarification questions.\n"
        "Ops format: [{op: one of done|delete|delete_all|archive|"
        "undo|edit|merge|split|remind|postpone, target: topic/post "
        "named as in context (empty for delete_all/undo), value: for "
        "edit the corrected text, for merge the second topic, for "
        "remind/postpone when; otherwise empty}].\n"
        "- Never claim an op is done in reply beyond confirming the "
        "request; the system validates and applies ops mechanically. "
        "A completion/state-change report MUST carry its op: replying "
        "'noted, marked as done' with ops empty leaves the task open, "
        "which is a failure. For done/delete/archive/postpone/edit, "
        "target must be the exact title of an open page in the "
        "context, copied verbatim.\n\nContext:\n" + context + "\n\nMessage:\n" + message
    )
    try:
        parsed = call_llm_once(prompt)
    except Exception:
        parsed = None
    if not isinstance(parsed, dict) or "reply" not in parsed:
        return {"error": "chat_unavailable"}
    ops = []
    for o in (parsed.get("ops") or [])[:5]:
        if isinstance(o, dict) and o.get("op") in CHAT_OPS:
            ops.append({"op": o["op"],
                        "target": clean(str(o.get("target") or ""), 120),
                        "value": clean(str(o.get("value") or ""), 500)})
    category = str(parsed.get("category") or "").strip().lower()
    if category not in ("question", "command", "idea", "schedule", "ambiguous"):
        category = "ambiguous" if parsed.get("clarify") else ""
    return {"category": category,
            "reply": clean(str(parsed.get("reply") or ""), 1500),
            "ops": ops, "store": bool(parsed.get("store")),
            "clarify": bool(parsed.get("clarify")) or category == "ambiguous"}


def handle_check(payload_text: str) -> dict:
    """Consistency check over the Brain's own context only.

    Judges solely from what this user tossed (open pages + original
    posts + now); never from developer/outside experience. Returns
    short confirmation questions for things that look off inside that
    context: a booking deadline after the appointment itself, an item
    already bought still on the buy list, a change that contradicts
    the earlier time/place, an expired deadline still open, duplicates.
    Empty list when nothing looks off -- silence is the normal case.
    """
    try:
        payload = json.loads(payload_text)
    except Exception:
        return {"checks": []}
    pages = payload.get("pages") if isinstance(payload.get("pages"), list) else []
    posts = payload.get("posts") if isinstance(payload.get("posts"), list) else []
    if not pages and not posts:
        return {"checks": []}
    context = json.dumps(
        {"now": payload.get("now") or "", "open_pages": pages,
         "recent_posts": posts},
        ensure_ascii=False)[:8500]
    prompt = (
        "You are Tossbox, a note-keeping assistant. Below is everything "
        "this user has tossed in: open pages (aggregated tasks with "
        "deadline/effort/cycle) and recent posts (originals, the source "
        "of truth), plus the current time. Judge ONLY from this context "
        "-- never from outside knowledge or general experience.\n"
        "Look for things that look off WITHIN this context, e.g.: a "
        "deadline to book/prepare something that falls AFTER the event "
        "itself; an item the posts say was already bought/done still "
        "sitting on an open buy/task list; a later change that "
        "contradicts an earlier time or place without resolving it; an "
        "open task whose deadline has already passed; two open pages "
        "that are the same thing twice.\n"
        "A problem counts ONLY when both sides are about the SAME "
        "task/event/item and following both is impossible, so the user "
        "must choose. These are NOT problems, never flag them: two "
        "different things that merely share a day, date, weekday or "
        "word (a shop's Tuesday special and a Tuesday meeting are "
        "unrelated); a later post that updates/moves/corrects an "
        "earlier time, place or deadline -- the later wording "
        "supersedes the earlier one and resolves it, so never ask "
        "which of the two to use; a sale/event date that simply "
        "coincides with another task's date; anything you would have "
        "to connect by inference rather than by the posts naming the "
        "same thing.\n"
        "For each real problem, write ONE short confirmation question "
        "to the user, in the user's language, naming both sides of the "
        "conflict as they appear in the context (e.g. 'The dentist is "
        "Thu 10am, but booking it is due Friday 3pm -- is that right?'). "
        "At most 3 questions. Before returning, re-read each question "
        "against the context and DROP it if the context already "
        "resolves it or the two sides are different things. When in "
        "doubt, return an empty list: a missed check is far better "
        "than a false alarm, and silence is the normal case. Do not "
        "invent problems and do not nitpick wording.\n"
        "JSON keys: checks (array of question strings).\n\nContext:\n"
        + context
    )
    try:
        parsed = call_llm_once(prompt)
    except Exception:
        parsed = None
    if not isinstance(parsed, dict) or not isinstance(parsed.get("checks"), list):
        return {"checks": []}
    checks = [clean(str(c), 300) for c in parsed["checks"] if str(c).strip()][:3]
    return {"checks": checks}


def handle_pick(question: str, candidates: list[dict]) -> dict:
    if not candidates:
        return {"id": None, "span": ""}
    lines = "\n".join(
        json.dumps({"id": c.get("id"), "title": c.get("title"), "body": clean(str(c.get("body") or ""), 400)},
                   ensure_ascii=False)
        for c in candidates[:5]
    )
    prompt = (
        "A user asks about notes they dumped earlier. Choose the one candidate "
        "that answers the question. JSON keys: id (the chosen candidate id), "
        "span (the exact substring of its body that answers, copied verbatim). "
        "If none answers, id null and span empty.\n\nQuestion:\n" + question
        + "\n\nCandidates:\n" + lines
    )
    try:
        parsed = call_llm_once(prompt)
    except Exception:
        parsed = None
    valid_ids = {c.get("id") for c in candidates}
    if not isinstance(parsed, dict) or parsed.get("id") not in valid_ids:
        return fallback_pick(question, candidates)
    return {"id": parsed["id"], "span": clean(str(parsed.get("span") or ""), 300)}


SECTION_SEP = "\n===SECTION===\n"


def handle_extract_batch(body: str) -> dict:
    """Several photo transcripts in ONE job, extracted in parallel.

    Separate ACP messages appear to be delivered/processed serially by
    the hosted runtime (measured ~3.6s stacking per EXTRACT), so the
    Worker now sends one EXTRACT_BATCH job and the per-section LLM
    calls run concurrently here (Daily Science measured 7 parallel
    asi1-mini calls through the injected key). Each section keeps its
    own extraction -- no fusion across photos. A section that fails
    falls back deterministically, exactly like single EXTRACT.
    """
    from concurrent.futures import ThreadPoolExecutor
    sections = [s for s in body.split(SECTION_SEP) if s.strip()][:7]
    if not sections:
        return {"sections": []}
    with ThreadPoolExecutor(max_workers=len(sections)) as pool:
        results = list(pool.map(lambda s: handle_extract(clean(s, 4000)), sections))
    return {"sections": results}


def handle_job(text: str) -> str:
    if (text or "").lstrip().startswith("EXTRACT_BATCH"):
        return json.dumps(
            handle_extract_batch(clean(text.lstrip()[len("EXTRACT_BATCH"):], 28000)),
            ensure_ascii=False)
    if (text or "").lstrip().startswith("CHAT"):
        return json.dumps(handle_chat(clean(text.lstrip()[len("CHAT"):], 9000)),
                          ensure_ascii=False)
    if (text or "").lstrip().startswith("CHECK"):
        return json.dumps(handle_check(clean(text.lstrip()[len("CHECK"):], 9000)),
                          ensure_ascii=False)
    # EXTRACT may carry several photo transcripts at once (v2.23 batch);
    # allow a much larger input than the other jobs.
    if (text or "").lstrip().startswith("EXTRACT"):
        return json.dumps(handle_extract(clean(text.lstrip()[len("EXTRACT"):], 16000)),
                          ensure_ascii=False)
    text = clean(text)
    if text.startswith("INTENT"):
        return json.dumps(handle_intent(clean(text[len("INTENT"):], 500)), ensure_ascii=False)
    if text.startswith("PICK"):
        rest = text[len("PICK"):]
        question, _, cand_block = rest.partition("\n---\n")
        candidates = []
        for line in cand_block.splitlines():
            try:
                candidates.append(json.loads(line))
            except Exception:
                continue
        return json.dumps(handle_pick(clean(question, 500), candidates), ensure_ascii=False)
    return json.dumps({"error": "unknown job; prefix EXTRACT, PICK, INTENT or CHAT"}, ensure_ascii=False)


def extract_text(msg) -> str:
    parts = []
    for item in getattr(msg, "content", []) or []:
        if getattr(item, "type", "") == "text":
            text = str(getattr(item, "text", "") or "").strip()
            if text:
                parts.append(text)
    return "\n".join(parts).strip()


def create_agent():
    if Agent is None:
        raise RuntimeError("uagents is not installed in this environment")
    agent = Agent()
    protocol = Protocol(spec=chat_protocol_spec)

    @protocol.on_message(ChatMessage)
    async def on_chat_message(ctx: Context, sender: str, msg: ChatMessage):
        # Ack without blocking: the first outbound ctx.send can take
        # seconds to leave Agentverse (Daily Science measured ~18s);
        # do not let it delay the job itself.
        asyncio.create_task(ctx.send(
            sender,
            ChatAcknowledgement(
                timestamp=datetime.now(timezone.utc),
                acknowledged_msg_id=msg.msg_id,
            ),
        ))
        if any(isinstance(item, (StartSessionContent, EndSessionContent)) for item in msg.content):
            ctx.logger.info("Session control frame received")
        user_text = extract_text(msg)
        if not user_text:
            return
        try:
            reply = await asyncio.wait_for(
                asyncio.to_thread(handle_job, user_text),
                # Multi-photo EXTRACT batches get a longer budget.
                timeout=25.0 if user_text.lstrip().startswith("EXTRACT_BATCH")
                else 20.0 if len(user_text) > 4000 else OVERALL_TIMEOUT_SECONDS,
            )
        except Exception:
            reply = json.dumps({"error": "timeout"}, ensure_ascii=False)
        # Daily Science方式 (v2.22): POST the result directly to the
        # Worker over HTTPS, bypassing Agentverse outbound delivery;
        # the ACP send below still happens as backup and the Worker
        # merges idempotently (one-shot claim, first writer wins).
        # Direct failure is ignored -- the old path is the fallback.
        def _direct_post():
            req = urllib.request.Request(
                WORKER_DIRECT_URL,
                data=json.dumps(
                    {"session": str(ctx.session), "text": reply}).encode(),
                headers={"content-type": "application/json",
                         "User-Agent": "TossboxBrain/0.2"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=5) as resp:
                resp.read()

        try:
            await asyncio.to_thread(_direct_post)
        except Exception:
            pass
        asyncio.create_task(ctx.send(
            sender,
            ChatMessage(
                timestamp=datetime.now(timezone.utc),
                msg_id=uuid4(),
                content=[TextContent(type="text", text=reply)],
            ),
        ))

    @protocol.on_message(ChatAcknowledgement)
    async def on_ack(ctx: Context, sender: str, msg: ChatAcknowledgement):
        ctx.logger.debug("Ack for %s", msg.acknowledged_msg_id)

    agent.include(protocol, publish_manifest=True)
    return agent


if Agent is not None:
    agent = create_agent()

    if __name__ == "__main__":
        agent.run()
