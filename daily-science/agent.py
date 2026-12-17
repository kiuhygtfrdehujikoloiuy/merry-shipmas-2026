"""
Daily Science - Merry Shipmas Fetch.ai Hosted Agent v0.

Paste this whole file into the Agentverse Hosted Agent code editor.
No secrets need to be pasted here:
- Agentverse injects ASI1_API_KEY and ASI1_BASE_URL into Hosted Agents.
- OPENALEX_API_KEY is optional; without it, Crossref is used if OpenAlex
  returns 429 (its keyless budget is shared by IP).

Design bounds:
- Immediate ChatAcknowledgement before any work.
- One OpenAlex request; on failure, one Crossref request.
- At most one asi1-mini call, max_tokens=650.
- 14-second overall guard, with a deterministic framework fallback.
"""

from __future__ import annotations

import asyncio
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
OVERALL_TIMEOUT_SECONDS = 14.0
API_TIMEOUT_SECONDS = 5.0
LLM_TIMEOUT_SECONDS = 7.0
USER_AGENT = "DailyScience/0 (Merry Shipmas Fetch.ai agent)"


def is_japanese(text: str) -> bool:
    return bool(re.search(r"[\u3040-\u30ff\u3400-\u9fff]", text or ""))


def clean_text(text: str, limit: int = MAX_INPUT_CHARS) -> str:
    return re.sub(r"\s+", " ", (text or "")).strip()[:limit]


def search_query(text: str) -> str:
    """Keep the user's concrete terms; drop common question filler."""
    text = clean_text(text, 300)
    filler = [
        r"\bplease\b", r"\bhow can i\b", r"\bhow do i\b", r"\bwhat data\b",
        r"\bverify\b", r"\bhypothesis\b", r"\bquestion\b",
        "どうすれば", "検証したい", "仮説", "教えて", "ください",
    ]
    for pattern in filler:
        text = re.sub(pattern, " ", text, flags=re.IGNORECASE)
    stopwords = {
        "does", "do", "did", "is", "are", "was", "were", "the", "a", "an",
        "for", "to", "of", "in", "on", "and", "or", "tell", "me", "what",
        "how", "can", "i", "my", "it", "this", "that", "with", "than",
        "collect", "data", "verify", "improve", "improves",
    }
    words = re.findall(r"[A-Za-z][A-Za-z0-9-]*|[\u3040-\u30ff\u3400-\u9fff]+", text)
    keywords = [word for word in words if word.lower() not in stopwords]
    return clean_text(" ".join(keywords[:8]), 160) or clean_text(text, 160)


def _get_json(url: str, headers: dict | None = None) -> dict:
    request = urllib.request.Request(
        url,
        headers={"User-Agent": USER_AGENT, "Accept": "application/json", **(headers or {})},
    )
    with urllib.request.urlopen(request, timeout=API_TIMEOUT_SECONDS) as response:
        return json.loads(response.read().decode("utf-8"))


def parse_openalex(payload: dict) -> list[dict]:
    works = []
    for item in payload.get("results", [])[:3]:
        title = clean_text(str(item.get("display_name") or ""), 220)
        if not title:
            continue
        doi = str(item.get("doi") or "").strip()
        works.append({
            "title": title,
            "year": item.get("publication_year"),
            "cited_by": item.get("cited_by_count"),
            "url": doi or str(item.get("id") or ""),
            "source": "OpenAlex",
        })
    return works


def parse_crossref(payload: dict) -> list[dict]:
    works = []
    for item in payload.get("message", {}).get("items", [])[:3]:
        titles = item.get("title") or []
        title = clean_text(str(titles[0] if titles else ""), 220)
        if not title:
            continue
        date_parts = (
            item.get("published", {}).get("date-parts")
            or item.get("issued", {}).get("date-parts")
            or []
        )
        year = date_parts[0][0] if date_parts and date_parts[0] else None
        doi = str(item.get("DOI") or "").strip()
        works.append({
            "title": title,
            "year": year,
            "cited_by": item.get("is-referenced-by-count"),
            "url": str(item.get("URL") or (f"https://doi.org/{doi}" if doi else "")),
            "source": "Crossref",
        })
    return works


def fetch_works(query: str) -> tuple[list[dict], str]:
    """Real public API lookup: OpenAlex first, Crossref fallback."""
    params = {
        "search": query,
        "per-page": "3",
        "select": "id,display_name,publication_year,cited_by_count,doi,type",
    }
    headers = {}
    openalex_key = os.getenv("OPENALEX_API_KEY", "").strip()
    if openalex_key:
        headers["Authorization"] = f"Bearer {openalex_key}"
    try:
        payload = _get_json(
            "https://api.openalex.org/works?" + urllib.parse.urlencode(params),
            headers,
        )
        works = parse_openalex(payload)
        if works:
            return works, "OpenAlex"
    except Exception:
        pass

    params = {
        "query.bibliographic": query,
        "rows": "3",
        "filter": "type:journal-article",
        "select": "DOI,title,published,issued,is-referenced-by-count,type,URL",
    }
    payload = _get_json("https://api.crossref.org/works?" + urllib.parse.urlencode(params))
    return parse_crossref(payload), "Crossref (OpenAlex fallback)"


def deterministic_plan(question: str, japanese: bool) -> dict:
    if japanese:
        return {
            "hypothesis": f"「{question}」を、対象・条件・測れる結果が分かる一文に置き換える。",
            "variables": ["対象者", "条件／介入", "結果", "比較条件"],
            "collect": [
                "対象者の属性と開始前の状態",
                "条件を変えた記録（日時・回数・内容）",
                "結果を同じ物差しで測った前後データ",
                "外れた事例と欠けたデータの理由",
            ],
            "verify": [
                "比較条件と比べて、結果の差が偶然の範囲を超えるかを見る",
                "対象者や時期を分けても同じ向きの結果になるか確認する",
                "反対の結果が出たら、仮説を弱める条件として記録する",
            ],
            "pitfalls": ["結果を見てから物差しを変える", "うまくいった事例だけ集める"],
            "decision_rule": "事前に決めた差以上なら支持、差が小さい／逆向きなら仮説を修正する。",
            "next_step": "15分で、対象・条件・結果・比較条件を1行ずつ書く。",
        }
    return {
        "hypothesis": f"Rewrite “{question}” as one sentence naming the people, condition, measurable outcome, and comparison.",
        "variables": ["participants", "condition/intervention", "outcome", "comparison"],
        "collect": [
            "Who was included and their starting state",
            "What condition changed, when, and how often",
            "Before/after outcome measured the same way",
            "Negative cases and reasons for missing data",
        ],
        "verify": [
            "Compare against the comparison condition, not only before/after",
            "Check whether the direction holds across subgroups or time periods",
            "Treat opposite results as evidence that weakens the hypothesis",
        ],
        "pitfalls": ["Changing the measure after seeing results", "Collecting only successful cases"],
        "decision_rule": "Support it only if the pre-set difference appears; revise it if the difference is tiny or reversed.",
        "next_step": "In 15 minutes, write one line each for people, condition, outcome, and comparison.",
    }


def _string_list(value, fallback: list[str], limit: int = 4) -> list[str]:
    if not isinstance(value, list):
        return fallback
    cleaned = [clean_text(str(item), 180) for item in value if clean_text(str(item), 180)]
    return cleaned[:limit] or fallback


def call_llm_once(question: str, works: list[dict], japanese: bool) -> dict | None:
    """One bounded asi1-mini call using Agentverse-injected credentials."""
    api_key = os.getenv("ASI1_API_KEY", "").strip()
    base_url = os.getenv("ASI1_BASE_URL", "").strip().rstrip("/")
    if not api_key or not base_url:
        return None

    language = "Japanese" if japanese else "English"
    paper_lines = "\n".join(
        f"- {work['title']} ({work.get('year') or 'n.d.'})" for work in works
    ) or "- No papers returned."
    prompt = f"""You help a university student turn a daily question into a testable study.
Reply in {language}. Return JSON only, with keys:
hypothesis (one sentence), variables (4 short strings), collect (4 short strings),
verify (3 short strings), pitfalls (2 short strings), decision_rule (one sentence),
next_step (one 15-minute action).
Be concrete about what data to collect and how to judge it. Do not invent citations,
statistics, or claims about the papers. Papers are only judgment material to inspect.

Question: {question}
Papers found:
{paper_lines}
"""
    body = json.dumps({
        "model": "asi1-mini",
        "messages": [
            {"role": "system", "content": "Return valid JSON only. Be concise and concrete."},
            {"role": "user", "content": prompt},
        ],
        "max_tokens": 650,
        "temperature": 0.3,
    }).encode("utf-8")
    request = urllib.request.Request(
        base_url + "/chat/completions",
        data=body,
        method="POST",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": USER_AGENT,
        },
    )
    with urllib.request.urlopen(request, timeout=LLM_TIMEOUT_SECONDS) as response:
        payload = json.loads(response.read().decode("utf-8"))
    content = payload["choices"][0]["message"]["content"].strip()
    content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content)
    parsed = json.loads(content)
    fallback = deterministic_plan(question, japanese)
    return {
        "hypothesis": clean_text(str(parsed.get("hypothesis") or ""), 300) or fallback["hypothesis"],
        "variables": _string_list(parsed.get("variables"), fallback["variables"]),
        "collect": _string_list(parsed.get("collect"), fallback["collect"]),
        "verify": _string_list(parsed.get("verify"), fallback["verify"], 3),
        "pitfalls": _string_list(parsed.get("pitfalls"), fallback["pitfalls"], 2),
        "decision_rule": clean_text(str(parsed.get("decision_rule") or ""), 300) or fallback["decision_rule"],
        "next_step": clean_text(str(parsed.get("next_step") or ""), 220) or fallback["next_step"],
    }


def format_reply(
    question: str,
    plan: dict,
    works: list[dict],
    api_source: str,
    elapsed_seconds: float,
    used_llm: bool,
) -> str:
    japanese = is_japanese(question)
    labels = (
        ("検証できる仮説", "集めるデータ", "検証のしかた", "判断材料（実API検索）",
         "判定ルール", "次の15分", "注意")
        if japanese else
        ("Testable hypothesis", "Data to collect", "How to verify",
         "Judgment material (live API search)", "Decision rule", "Next 15 minutes", "Watch out")
    )
    lines = [f"## Daily Science", "", f"**{labels[0]}**", plan["hypothesis"], ""]
    lines.append(" / ".join(plan["variables"]))
    lines += ["", f"**{labels[1]}**"]
    lines += [f"- {item}" for item in plan["collect"]]
    lines += ["", f"**{labels[2]}**"]
    lines += [f"{index}. {item}" for index, item in enumerate(plan["verify"], 1)]
    lines += ["", f"**{labels[3]}: {api_source}**"]
    if works:
        for work in works:
            cited = work.get("cited_by")
            cited_text = f", cited {cited}" if cited is not None else ""
            title = work["title"]
            if work.get("url"):
                title = f"[{title}]({work['url']})"
            lines.append(f"- {title} ({work.get('year') or 'n.d.'}{cited_text})")
    else:
        lines.append("- No matching papers returned; narrow the keywords and retry.")
    lines += [
        "",
        f"**{labels[4]}**",
        plan["decision_rule"],
        "",
        f"**{labels[5]}**",
        plan["next_step"],
        "",
        f"**{labels[6]}**: " + " / ".join(plan["pitfalls"]),
        "",
        f"`{api_source} + {'asi1-mini x1' if used_llm else 'deterministic fallback'} | {elapsed_seconds:.1f}s`",
    ]
    return "\n".join(lines)


async def build_reply(user_text: str) -> str:
    started = time.perf_counter()
    question = clean_text(user_text)
    if not question:
        return "Send one daily question or hypothesis, and I will turn it into a data-collection and verification plan."
    japanese = is_japanese(question)
    query = search_query(question)
    works: list[dict] = []
    api_source = "API unavailable"
    try:
        works, api_source = await asyncio.to_thread(fetch_works, query)
    except Exception:
        works, api_source = [], "API unavailable"

    plan = None
    used_llm = False
    try:
        plan = await asyncio.to_thread(call_llm_once, question, works, japanese)
        used_llm = plan is not None
    except Exception:
        plan = None
    if plan is None:
        plan = deterministic_plan(question, japanese)
    return format_reply(
        question, plan, works, api_source, time.perf_counter() - started, used_llm
    )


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

    @protocol.on_message(ChatMessage)
    async def on_chat_message(ctx: Context, sender: str, msg: ChatMessage):
        # Immediate acknowledgement: this is the first outbound message.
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
                build_reply(user_text), timeout=OVERALL_TIMEOUT_SECONDS
            )
        except Exception:
            japanese = is_japanese(user_text)
            plan = deterministic_plan(clean_text(user_text), japanese)
            reply = format_reply(
                clean_text(user_text), plan, [], "timeout fallback",
                OVERALL_TIMEOUT_SECONDS, False,
            )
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
