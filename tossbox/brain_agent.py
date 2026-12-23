"""
Linq brain - Agentverse Hosted Agent (paste-ready, name-independent).

The Linq Worker sends one ACP ChatMessage per job, prefixed:
  EXTRACT\n<dumped text>            -> JSON {items:[...], proper_nouns:[{text,emoji}]}
  PICK\n<question>\n---\n<candidates as JSON lines>
                                     -> JSON {id, span}
  INTENT\n<user text>               -> JSON {intent, target}
  CHAT\n<JSON {message, now, pages, posts}>
                                     -> JSON {reply, ops, store}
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


def call_llm_once(prompt: str) -> dict | None:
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
        "max_tokens": 700,
        "temperature": 0.2,
    }).encode("utf-8")
    request = urllib.request.Request(
        base_url + "/chat/completions",
        data=body,
        method="POST",
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json", "User-Agent": "TossboxBrain/0.1"},
    )
    try:
        with urllib.request.urlopen(request, timeout=LLM_TIMEOUT_SECONDS) as response:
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
        "one per distinct content, never merge different deadlines. JSON keys: "
        "items (array; each item: title (short, same language as note), keywords "
        "(up to 8 strings), when (date/time natural form like 'December 20 at 3pm' "
        "or '12月20日15時', empty if none), where (place/address, empty if none), "
        "deadline (natural form, empty if none), effort_minutes (integer estimate, "
        "0 if unknown), cycle (recurrence like daily/weekly/毎週, empty if none), span (exact substring of the note for this item)), "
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
        parsed = call_llm_once(prompt)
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
    for o in raw_items[:10]:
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


CHAT_OPS = ("done", "delete", "archive", "undo", "edit", "merge", "split", "remind")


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
        "Respond with JSON keys: reply (string), ops (array), store (bool).\n"
        "Rules:\n"
        "- Pure new information to save (note, task, update): reply empty, "
        "ops empty, store true. The system stores and aggregates it; the "
        "user only gets a seen reaction.\n"
        "- Question, list request ('what have I got on my plate?'), or "
        "'what should I do now?': answer in reply from the context, same "
        "language as the user, ordered by deadline/effort for priorities. "
        "Do NOT quote sources yourself: a separate system stage locates "
        "and verifies the exact original span and attaches it. "
        "ops empty, store false. If nothing matches, say so plainly.\n"
        "- State change the user reports or requests (finished, delete, "
        "archive, undo, edit/correct, merge two topics, split a topic, "
        "remind): ops = [{op: one of done|delete|archive|undo|edit|merge|"
        "split|remind, target: topic/post named as in context, value: for "
        "edit the corrected text, for merge the second topic, for remind "
        "when; otherwise empty}]. reply = short confirmation. store false, "
        "unless the message ALSO contains new information to save, then "
        "store true.\n"
        "- Never claim an op is done in reply beyond confirming the request; "
        "the system validates and applies ops mechanically.\n"
        "- When unsure between saving and answering, save (store true, "
        "reply empty).\n\nContext:\n" + context + "\n\nMessage:\n" + message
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
    return {"reply": clean(str(parsed.get("reply") or ""), 1500),
            "ops": ops, "store": bool(parsed.get("store"))}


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


def handle_job(text: str) -> str:
    if (text or "").lstrip().startswith("CHAT"):
        return json.dumps(handle_chat(clean(text.lstrip()[len("CHAT"):], 9000)),
                          ensure_ascii=False)
    text = clean(text)
    if text.startswith("EXTRACT"):
        return json.dumps(handle_extract(clean(text[len("EXTRACT"):])), ensure_ascii=False)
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
        await ctx.send(
            sender,
            ChatAcknowledgement(
                timestamp=datetime.now(timezone.utc),
                acknowledged_msg_id=msg.msg_id,
            ),
        )
        if any(isinstance(item, (StartSessionContent, EndSessionContent)) for item in msg.content):
            ctx.logger.info("Session control frame received")
        user_text = extract_text(msg)
        if not user_text:
            return
        try:
            reply = await asyncio.wait_for(
                asyncio.to_thread(handle_job, user_text),
                timeout=OVERALL_TIMEOUT_SECONDS,
            )
        except Exception:
            reply = json.dumps({"error": "timeout"}, ensure_ascii=False)
        await ctx.send(
            sender,
            ChatMessage(
                timestamp=datetime.now(timezone.utc),
                msg_id=uuid4(),
                content=[TextContent(type="text", text=reply)],
            ),
        )

    @protocol.on_message(ChatAcknowledgement)
    async def on_ack(ctx: Context, sender: str, msg: ChatAcknowledgement):
        ctx.logger.debug("Ack for %s", msg.acknowledged_msg_id)

    agent.include(protocol, publish_manifest=True)
    return agent


if Agent is not None:
    agent = create_agent()

    if __name__ == "__main__":
        agent.run()
