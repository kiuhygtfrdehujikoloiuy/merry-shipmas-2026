# Merry Shipmas 2026 — Talos-II

Two projects built for Merry Shipmas 2026.

## Daily Science (Fetch.ai)
Send one daily question or hypothesis; get a testable hypothesis, data to
collect, a verification method, and live paper-search material (OpenAlex /
Crossref). Agentverse Hosted Agent `@dailyscience-shipmas`, plus a web
interface that calls the agent over ACP.
Live: https://daily-science-merryshipmas2026.c8ev9.workers.dev/

## Tossbox (Linq)
Toss notes in by text inside iMessage/RCS; pull them back out with the
source shown, or ask "what should I do now?" for a deadline/effort ranking.
Companion: https://tossbox-merryshipmas2026.c8ev9.workers.dev/

Secrets are never in this repo; they are injected via platform secret stores.

Version: v2 (shipped in the app, 2026-12-21). Shipmas versions:
v1 = first shipped version, then feedback-tied updates.
Note: tossbox/core.mjs and tossbox/brain_agent.py in this v2 snapshot are
approximate restorations from the nearest surviving backups; the exact
v2-ship-time copies were overwritten by later iterations.
