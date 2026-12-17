"""
Linq brain - Agentverse Hosted Agent (paste-ready, name-independent).

The Linq Worker sends one ACP ChatMessage per job, prefixed:
  EXTRACT\n<dumped text>            -> JSON {title, keywords, when, where}
  PICK\n<question>\n---\n<candidates as JSON lines>
                                     -> JSON {id, span}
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
    return {"title": clean(body, 40), "keywords": words[:12], "when": "", "where": "",
            "deadline": "", "effort_minutes": 0, "public_text": "",
            "research_memo": "", "source_url": ""}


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
        "max_tokens": 350,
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
        "Extract index data from this dumped note. JSON keys: "
        "title (short, same language as note), keywords (up to 8 strings), "
        "when (date/time in natural form like 'December 20 at 3pm' or "
        "'12月20日15時', empty if none), where (place/address, empty if none), "
        "deadline (natural form, empty if none), effort_minutes (integer "
        "estimate, 0 if unknown), public_text (the note rewritten for a "
        "public mirror: replace ONLY proper nouns (names of people, "
        "organizations, specific places, product/document titles) with a "
        "fitting emoji; keep common nouns, verbs, particles, dates and "
        "numbers as-is so the sentence stays readable; no phone/email/URLs), "
        "research_memo (only if a source excerpt is given below: one or two "
        "sentences on what else may be needed, grounded in the excerpt; "
        "otherwise empty), source_quote (exact short quote from the excerpt "
        "supporting research_memo, otherwise empty). "
        "Do not invent facts not in the note or excerpt.\n\nNote:\n" + body
        + ("\n\nSource excerpt:\n" + excerpt if excerpt else "")
    )
    err = ""
    try:
        parsed = call_llm_once(prompt)
    except Exception as e:
        parsed = None
        err = type(e).__name__ + ": " + str(e)[:200]
    if not isinstance(parsed, dict) or not parsed.get("title"):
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
    return {
        "title": clean(str(parsed["title"]), 80),
        "keywords": [clean(str(k), 40) for k in parsed.get("keywords", []) if str(k).strip()][:8] or fb["keywords"],
        "when": clean(str(parsed.get("when") or ""), 60),
        "where": clean(str(parsed.get("where") or ""), 80),
        "deadline": clean(str(parsed.get("deadline") or ""), 60),
        "effort_minutes": max(0, min(100000, int(parsed.get("effort_minutes") or 0))),
        "public_text": clean(str(parsed.get("public_text") or ""), 200),
        "research_memo": clean(str(parsed.get("research_memo") or ""), 1000) if excerpt else "",
        "source_url": frag,
    }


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
    text = clean(text)
    if text.startswith("EXTRACT"):
        return json.dumps(handle_extract(clean(text[len("EXTRACT"):])), ensure_ascii=False)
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
    return json.dumps({"error": "unknown job; prefix EXTRACT or PICK"}, ensure_ascii=False)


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
