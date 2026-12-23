import asyncio
import os
import unittest

# Ensure the deterministic fallback path is exercised locally.
os.environ.pop("ASI1_API_KEY", None)
os.environ.pop("ASI1_BASE_URL", None)

import agent


class FiveStage(unittest.TestCase):
    def test_japanese_fallback_reply(self):
        reply = asyncio.run(agent.build_reply("ドーナツをよく食べる人は浮き輪も好きですか？"))
        for needed in ("検証できる仮説", "変数", "集めるデータ", "検証のしかた",
                       "判定ルール", "次の15分", "注意",
                       "関連する理論", "```mermaid", "graph LR",
                       "### Testable hypothesis / 検証できる仮説", "### Grounds / 根拠", "#### Watch out / 注意",
                       "Testable hypothesis", "Watch out",
                       "Build: " + agent.BUILD_ID):
            self.assertIn(needed, reply)
        self.assertIn("関連文献を調べる:", reply)
        self.assertNotIn("候補 1", reply)
        self.assertNotIn("候補 2", reply)

    def test_english_fallback_reply(self):
        reply = asyncio.run(agent.build_reply("Does a short walk after lunch improve focus?"))
        for needed in ("Testable hypothesis", "Variables", "Data to collect",
                       "How to verify", "Decision rule", "Next 15 minutes",
                       "Watch out", "Related theories", "検証できる仮説", "注意", "```mermaid"):
            self.assertIn(needed, reply)
        self.assertIn("Search related research:", reply)
        self.assertNotIn("candidate 1", reply)

    def test_stage1_rejects_invented_numbers(self):
        os.environ["ASI1_API_KEY"] = "x"
        os.environ["ASI1_BASE_URL"] = "http://x"
        calls = []

        def fake(system, user, tokens=500):
            calls.append(user)
            if len(calls) == 1:
                return "1: 週3回以上食べる大学生は好意度が高いか"
            return "1: 摂取頻度と好意の間に関係があるか"

        orig = agent.llm_text
        agent.llm_text = fake
        try:
            out = agent.stage1_academic_question("ドーナツをよく食べる人は浮き輪も好きですか？", True)
        finally:
            agent.llm_text = orig
            os.environ.pop("ASI1_API_KEY", None)
            os.environ.pop("ASI1_BASE_URL", None)
        self.assertNotIn("3", out)
        self.assertEqual(len(calls), 2)





class TheorySelection(unittest.TestCase):
    GRAPH = {"cause": "摂取頻度", "result": "好意",
             "candidates": [
                 {"node": "丸い形への親和性", "kind": "common", "path": "形への反応が両方を動かす"},
                 {"node": "夏のレジャー場面", "kind": "common", "path": "場面が両方を集める"}],
             "rival": "偶然"}

    def test_theories_drawn_from_graph_candidates_no_thinking(self):
        calls = []

        def fake(system, user, tokens=500):
            calls.append(user)
            if "causal-graph candidate" in user:
                return chr(10).join([
                    "1: 1", "2: Aが候補1を説明する", "3: Theory A",
                    "4: 2", "5: Bが候補2を説明する", "6: Theory B",
                    "7: NONE", "8: NONE", "9: NONE",
                    "10: NONE", "11: NONE", "12: NONE",
                ])
            if "general meaning" in user:
                return "1: general explanation"
            return ""

        orig = agent.llm_text
        agent.llm_text = fake
        try:
            out = asyncio.run(agent.select_theories("q", self.GRAPH, True))
        finally:
            agent.llm_text = orig
        self.assertEqual([t["name"] for t in out], ["Theory A", "Theory B"])
        self.assertEqual([t["candidate"] for t in out], [1, 2])
        self.assertTrue(all(t["link"] and t["explanation"] for t in out))
        # selection input carries the graph candidates, classical not required
        self.assertIn("丸い形への親和性", calls[0])
        self.assertIn("classical or recent", calls[0])
        # explanation calls see term only, not the question/candidates
        expl_calls = [u for u in calls if "general meaning" in u]
        self.assertEqual(len(expl_calls), 2)
        self.assertTrue(all("丸い形" not in u for u in expl_calls))
        # no thinking anywhere in the agent
        import inspect
        self.assertNotIn("thinking", inspect.getsource(agent))

    def test_graph_has_multiple_candidates_and_edges(self):
        def fake(system, user, tokens=500):
            return chr(10).join([
                "1: 摂取頻度", "2: 好意",
                "3: 形への反応が両方を動かす", "4: 丸い形への親和性", "5: COMMON",
                "6: 場面が両方を集める", "7: 夏のレジャー場面", "8: COMMON",
                "9: 摂取が体型を変え好意を変える", "10: 体型の変化", "11: MEDIATOR",
                "12: NONE", "13: NONE", "14: NONE",
                "15: 偶然の一致",
            ])

        orig = agent.llm_text
        agent.llm_text = fake
        try:
            graph = agent.stage3_causal_graph("q", True)
        finally:
            agent.llm_text = orig
        self.assertEqual(len(graph["candidates"]), 3)
        self.assertEqual([c["kind"] for c in graph["candidates"]],
                         ["common", "common", "mediator"])
        lines = [l.strip() for l in agent.causal_graph(graph)]
        for edge in ("C1 --> A", "C1 --> B", "C2 --> A", "A --> C3", "C3 --> B"):
            self.assertIn(edge, lines)


class AssumeItCouldHoldStance(unittest.TestCase):
    def test_stance_in_graph_and_theory_prompts(self):
        calls = []

        def fake(system, user, tokens=500):
            calls.append(user)
            if "causal-graph candidate" in user:
                return "1: 1\n2: Aが説明する\n3: Theory A"
            if "general meaning" in user:
                return "1: general explanation"
            return "1: a\n2: b\n3: c\n4: d\n5: COMMON\n15: e"

        orig = agent.llm_text
        agent.llm_text = fake
        try:
            graph = agent.stage3_causal_graph("q", True)
            asyncio.run(agent.select_theories("q", graph, True))
        finally:
            agent.llm_text = orig
        stance = "suppose, for the sake of argument, that the relation could hold"
        graph_prompt = [u for u in calls if "draw the causal graph" in u]
        theory_prompt = [u for u in calls if "causal-graph candidate" in u]
        self.assertEqual(len(graph_prompt), 1)
        self.assertEqual(len(theory_prompt), 1)
        for prompt in (graph_prompt[0], theory_prompt[0]):
            self.assertIn(stance, prompt)
        for word in ("shared traits", "common causes", "mediators"):
            self.assertIn(word, graph_prompt[0])


class MarkdownShape(unittest.TestCase):
    def test_flat_lists_headings_no_nesting(self):
        result = agent.deterministic_fallback("ドーナツと浮き輪", True)
        result["kept"] = [{"name": "Theory A", "candidate": 1,
                           "explanation": "説明**強調** `code`", "link": "候補1を説明",
                           "titles": ["Some Title"]}]
        result["dropped"] = [{"name": "Theory B", "verdict": "NO_EVIDENCE"}]
        reply = agent.format_reply("ドーナツと浮き輪", result, 1.0, True)
        for line in reply.splitlines():
            self.assertFalse(line.startswith("  -"), line)
            self.assertFalse(line.startswith("1. "), line)
        self.assertIn("#### Watch out / 注意", reply)
        self.assertIn("- 対抗説明:", reply)
        self.assertIn("- 除外: Theory B (NO_EVIDENCE)", reply)
        self.assertNotIn("`asi1-mini", reply)
        self.assertNotIn("**強調**", reply)
        # no DOI known -> plain quoted title, no fabricated link
        self.assertIn("- Crossref: \u201cSome Title\u201d", reply)

    def test_crossref_title_links_to_doi(self):
        result = agent.deterministic_fallback("ドーナツと浮き輪", True)
        result["kept"] = [{"name": "Theory A", "candidate": 1,
                           "explanation": "説明", "link": "候補を説明",
                           "titles": ["Other", "Evidence [Title]"],
                           "evidence": {"title": "Evidence [Title]",
                                        "doi": "10.1234/abc(1);x"}}]
        reply = agent.format_reply("ドーナツと浮き輪", result, 1.0, True)
        self.assertIn(
            "- Crossref: [\u201cEvidence (Title)\u201d]"
            "(https://doi.org/10.1234/abc%281%29%3Bx)", reply)

    def test_judge_returns_named_evidence_title(self):
        theory = {"name": "Gestalt Psychology", "explanation": "e", "link": "l"}
        works = [{"title": "Unrelated", "doi": "10.1/a"},
                 {"title": "Gestalt psychology.", "doi": "10.1/b"}]
        orig = agent.llm_text
        agent.llm_text = lambda *a, **k: "2 MATCH"
        try:
            self.assertEqual(agent.judge_theory(theory, works), ("MATCH", 1))
        finally:
            agent.llm_text = orig


class TitleGate(unittest.TestCase):
    def test_gate(self):
        self.assertFalse(agent._title_contains_term(
            "Seasonal Affective Behavior", ["Seasonal Affective Disorder"]))
        self.assertTrue(agent._title_contains_term(
            "Gestalt Psychology", ["Gestalt psychology."]))
        self.assertTrue(agent._title_contains_term(
            "Mere Exposure Effect", ["Effects of exposure on the mere exposure effect"]))
        self.assertFalse(agent._title_contains_term(
            "Swim Ring Bias", ["MEKK1 SWIM and RING Domains"]))


class OrderSeparation(unittest.TestCase):
    """Reasoning grounds -> conclusion; display conclusion -> grounds."""

    def test_display_conclusion_before_grounds(self):
        result = agent.deterministic_fallback("ドーナツと浮き輪", True)
        reply = agent.format_reply("ドーナツと浮き輪", result, 1.0, True)
        order = ["### Testable hypothesis / 検証できる仮説",
                 "### How to verify / 検証のしかた",
                 "### Decision rule / 判定ルール",
                 "### Next 15 minutes / 次の15分", "### Grounds / 根拠",
                 "#### Related theories (Crossref context-checked) / 関連する理論（Crossref文脈確認済み）",
                 "#### Variables and causal-graph candidates / 変数と因果グラフの候補",
                 "#### Data to collect / 集めるデータ", "#### Watch out / 注意"]
        positions = [reply.index(h) for h in order]
        self.assertEqual(positions, sorted(positions))
        # design conclusion text appears before its grounds (bias)
        self.assertLess(reply.index("似た条件の比較相手"),
                        reply.index("うまくいった事例だけ"))

    def test_prompt_slots_grounds_before_conclusion(self):
        calls = []

        def fake(system, user, tokens=500):
            calls.append(user)
            if "decide a study design" in user:
                return "1: bias\n2: criterion\n3: design\n4: step"
            if "causal-graph candidate" in user:
                return "1: 1\n2: mechanism\n3: Theory A"
            if "general meaning" in user:
                return "1: general explanation"
            return "1: a\n2: b\n3: path\n4: node\n5: COMMON\n15: rival"

        orig = agent.llm_text
        agent.llm_text = fake
        try:
            graph = agent.stage3_causal_graph("q", True)
            asyncio.run(agent.select_theories("q", graph, True))
            design = agent.stage5_design(
                "q", ["measure"], graph,
                [{"name": "Theory A", "link": "mechanism"}], True)
        finally:
            agent.llm_text = orig
        graph_prompt = [u for u in calls if "draw the causal graph" in u][0]
        self.assertLess(graph_prompt.index("candidate 1 path"),
                        graph_prompt.index("candidate 1 connecting node"))
        theory_prompt = [u for u in calls if "causal-graph candidate" in u][0]
        self.assertLess(theory_prompt.index("which candidate number"),
                        theory_prompt.index("theory 1 name"))
        design_prompt = [u for u in calls if "decide a study design" in u][0]
        self.assertLess(design_prompt.index("1: the bias"),
                        design_prompt.index("3: design"))
        # design stage receives the grounds it rests on
        self.assertIn("node", design_prompt)
        self.assertIn("Theory A", design_prompt)
        self.assertEqual(design, ["bias", "criterion", "design", "step"])


class CandidateNodeGuard(unittest.TestCase):
    def test_kind_word_node_dropped(self):
        def fake(system, user, tokens=500):
            return chr(10).join([
                "1: 摂取頻度", "2: 好意",
                "3: 形への反応が両方を動かす", "4: 丸い形への親和性", "5: COMMON",
                "6: 場面が両方を集める", "7: MEDIATOR", "8: COMMON",
                "15: 偶然の一致",
            ])
        orig = agent.llm_text
        agent.llm_text = fake
        try:
            graph = agent.stage3_causal_graph("q", True)
        finally:
            agent.llm_text = orig
        self.assertEqual([c["node"] for c in graph["candidates"]],
                         ["丸い形への親和性"])


class RelatedResearch(unittest.TestCase):
    def test_topic_sentences_and_pico_verbatim(self):
        text = ("We studied 120 adults in a laboratory setting over two weeks. "
                "Participants ate donuts daily during the intervention period. "
                "The control group received no donuts during the same period. "
                "Liking scores increased significantly in the donut group overall.")
        sents = agent.topic_sentences(text)
        self.assertGreaterEqual(len(sents), 3)
        orig = agent.llm_text
        agent.llm_text = lambda system, user, tokens=500: "1: 1\n2: 2\n3: 3\n4: 4\n5: NONE\n6: 4"
        try:
            pico = agent.arrange_pico(sents)
        finally:
            agent.llm_text = orig
        self.assertTrue(pico)
        for label, sentence in pico:
            self.assertIn(sentence, sents)

    def test_related_section_shows_query_and_api(self):
        result = agent.deterministic_fallback("q", True)
        result["related"] = {
            "searches": [("donut swim ring", "OpenAlex", True),
                         ("donut swim ring", "Crossref", True)],
            "cards": [{"title": "A Paper", "year": 2020, "doi": "10.1000/xyz",
                       "apis": ["OpenAlex", "Crossref"],
                       "queries": ["donut swim ring"], "pdf_url": "https://example.org/a.pdf",
                       "source": "PDF full text",
                       "pico": [("P (who/what studied)", "We studied adults.")]}],
            "candidate_count": 5, "relevant_count": 1}
        reply = agent.format_reply("ドーナツと浮き輪", result, 1.0, True)
        self.assertIn("関連研究・多段収集", reply)
        self.assertIn('"donut swim ring" -- OpenAlex', reply)
        self.assertIn('"donut swim ring" -- Crossref', reply)
        self.assertIn("https://doi.org/10.1000/xyz", reply)
        self.assertIn("P (who/what studied)", reply)

    def test_search_failures_summarised_once_per_api(self):
        searches = [("shape bias", "OpenAlex", False, "FOUNDATION"),
                    ("shape bias", "Crossref", True, "FOUNDATION"),
                    ("curvature preference", "OpenAlex", False, "NEIGHBOR"),
                    ("curvature preference", "Crossref", False, "NEIGHBOR"),
                    ("semantic priming", "Crossref", True, "NEIGHBOR")]
        block = agent.block_related_searches(searches, True, level=3)
        # All OpenAlex failed: one summary, no repeated per-line tag.
        self.assertIn("OpenAlex: 取得失敗（2/2件）", block)
        self.assertIn("下記のOpenAlex検索はすべて失敗しています", block)
        self.assertNotIn("-- OpenAlex（取得失敗）", block)
        # Crossref partial: summary plus tag only on the failed line.
        self.assertIn("Crossref: 取得失敗（1/3件）", block)
        self.assertEqual(block.count("-- Crossref（取得失敗）"), 1)
        # Query + API pairing kept on every search line.
        self.assertIn('"shape bias" -- OpenAlex', block)
        self.assertIn('"semantic priming" -- Crossref', block)


class SpecialistQueries(unittest.TestCase):
    def test_general_words_dropped_specialist_kept(self):
        self.assertEqual(agent._specialist_term("consumption frequency"), "")
        self.assertEqual(agent._specialist_term("preference"), "")
        self.assertEqual(agent._specialist_term("people liking behavior"), "")
        self.assertEqual(agent._specialist_term("mere exposure effect"),
                         "mere exposure effect")
        self.assertEqual(agent._specialist_term("shape bias"), "shape bias")
        self.assertEqual(agent._specialist_term("NONE"), "")

    def test_openalex_boolean_crossref_word_list(self):
        pairs = agent._assemble_queries([
            {"terms": ["shape bias", "circular shape preference"],
             "context": "food choice"},
            {"terms": ["mere exposure effect"], "context": ""}])
        self.assertEqual(len(pairs), 3)  # two intents + limits query
        self.assertEqual(
            pairs[0][0],
            '("shape bias" OR "circular shape preference") AND food choice')
        self.assertEqual(
            pairs[0][1],
            "shape bias circular shape preference food choice")
        self.assertNotIn("AND", pairs[0][1])
        self.assertNotIn('"', pairs[0][1])
        self.assertEqual(pairs[1][0], '"mere exposure effect"')
        # limits query anchors the core theory term
        self.assertIn('"shape bias" AND (limitations', pairs[2][0])
        self.assertIn("boundary conditions", pairs[2][1])

    def test_stage6_only_established_terms_no_coined(self):
        # No model call at all: queries come only from verified
        # theory names. With none verified, no search is invented.
        orig = agent.llm_text
        agent.llm_text = lambda *a, **k: (_ for _ in ()).throw(
            AssertionError("stage6_queries must not call the model"))
        try:
            self.assertEqual(agent.stage6_queries(
                "q", {"cause": "a", "result": "b", "candidates": []}, []), [])
            pairs = agent.stage6_queries(
                "q", {"cause": "a", "result": "b", "candidates": []},
                [{"name": "Gestalt Principles of Grouping"}])
            limits = agent.stage6_queries(
                "q", {"cause": "a", "result": "b", "candidates": []},
                [{"name": "Gestalt Principles of Grouping"}], "LIMITS")
            retry = agent.stage6_rephrase(
                "q", {}, [{"name": "Gestalt Principles of Grouping"}],
                pairs)
        finally:
            agent.llm_text = orig
        self.assertEqual(pairs, [('"Gestalt Principles of Grouping"',
                                  "Gestalt Principles of Grouping")])
        self.assertIn("limitations", limits[0][0])
        for oa, cr in pairs + limits + retry:
            for coined in ("Buoyancy preference", "Shape affinity",
                           "pastry intake", "Water play"):
                self.assertNotIn(coined, oa + cr)

    def test_gap_picks_established_phrase_by_number_only(self):
        cards = [{"title": "Sensory-specific satiety and food intake",
                  "abstract": "Sensory-specific satiety reduces intake."}]
        orig = agent.llm_text
        # Model tries to coin a term in free text: ignored, no pairs.
        agent.llm_text = lambda *a, **k: (
            "1: missing link\n2: Buoyancy preference\n3: NONE")
        try:
            self.assertIsNone(agent.stage6_gap("q", cards, []))
            # Picking by number yields the verbatim literature phrase.
            agent.llm_text = lambda *a, **k: "1: missing link\n2: 1\n3: NONE"
            gap = agent.stage6_gap("q", cards, [])
        finally:
            agent.llm_text = orig
        self.assertTrue(gap["pairs"])
        joined = " ".join(oa + cr for oa, cr in gap["pairs"])
        self.assertIn("sensory-specific satiety", joined)
        self.assertNotIn("Buoyancy", joined)

    def test_foundations_review_terms_are_verified_only(self):
        orig = agent.llm_text
        agent.llm_text = lambda *a, **k: chr(10).join([
            "1: Attitudinal effects of mere exposure", "2: Zajonc 1968",
            "3: NONE", "4: NONE", "5: NONE", "6: NONE",
            "7: Shape Preference", "8: Buoyancy"])
        try:
            out = agent.stage6_foundations(
                "q", {"candidates": []},
                [{"name": "Mere Exposure Effect"}])
        finally:
            agent.llm_text = orig
        self.assertEqual(out["review_terms"], ["Mere Exposure Effect"])

class StrategySelection(unittest.TestCase):
    def _strategy(self, reply, kept):
        calls = []
        orig = agent.llm_text
        agent.llm_text = lambda system, user, tokens=500: (
            calls.append(user), reply)[1]
        try:
            plan = agent.stage6_strategy(
                "q", {"cause": "a", "result": "b", "candidates": []},
                kept, japanese=True)
        finally:
            agent.llm_text = orig
        return plan, calls[0]

    def test_model_chooses_foundation_for_outlandish(self):
        plan, prompt = self._strategy(chr(10).join([
            "1: 日常の対象同士で既存の関連は考えにくい",
            "2: FOUNDATION", "3: 直接検索は当たらないため",
            "4: LIMITS", "5: 理論の適用範囲を見るため",
            "6: SIMILAR", "7: 類似研究は薄いため",
            "8: NEIGHBOR", "9: 最後の候補"]), [])
        self.assertEqual(plan["order"],
                         ["FOUNDATION", "LIMITS", "SIMILAR", "NEIGHBOR"])
        self.assertIn("直接検索は当たらない", plan["reasons"]["FOUNDATION"])
        # prompt teaches the aim: outlandish -> foundational theory
        self.assertIn("outlandish or naive", prompt)
        self.assertIn("FOUNDATION first", prompt)
        self.assertIn("Do not search indiscriminately", prompt)

    def test_strategy_fallback_and_completion(self):
        plan, _ = self._strategy("", [])
        self.assertEqual(plan["order"][0], "FOUNDATION")
        plan, _ = self._strategy("2: SIMILAR", [{"name": "X Theory"}])
        self.assertEqual(plan["order"],
                         ["SIMILAR", "FOUNDATION", "LIMITS", "NEIGHBOR"])


class MultiStageCollection(unittest.TestCase):
    def _work(self, title, doi, **kw):
        w = {"title": title, "year": 2024, "doi": doi,
             "abstract": "Abstract text about the mechanism.",
             "pdf_url": "", "landing": "", "api": "OpenAlex",
             "query": "q", "openalex_id": "", "type": "article",
             "venue": "Journal of Tests", "cited_by": 10,
             "authors": [], "peer_reviewed": True}
        w.update(kw)
        return w

    def test_originality_formula_and_festive_block(self):
        self.assertEqual(agent.originality_score(0, 18), 100)
        self.assertEqual(agent.originality_score(3, 18), 50)
        self.assertEqual(agent.originality_score(6, 18), 0)
        self.assertEqual(agent.originality_score(0, 9), 50)
        block = agent.block_originality(
            {"originality": 83, "hint_count": 1, "screened": 18,
             "searches": [("q", "OpenAlex", True)] * 6,
             "cards": [{}] * 3}, True, level=3)
        self.assertIn("83 / 100", block)
        self.assertIn("計算式", block)
        self.assertIn("ヒント論文 1件", block)
        self.assertIn("新規性の証明ではありません", block)
        self.assertIn("🎉", block)

    def test_title_match_verification_and_peer_sort(self):
        self.assertGreaterEqual(agent._title_similarity(
            "Attitudinal effects of mere exposure",
            "Attitudinal Effects of Mere Exposure"), 0.55)
        self.assertLess(agent._title_similarity(
            "Invented landmark paper about donuts",
            "Shape preference in children"), 0.55)
        works = [self._work("Preprint", "10.1/a", peer_reviewed=False,
                            cited_by=999),
                 self._work("Journal paper", "10.1/b", cited_by=1)]
        works.sort(key=agent._peer_sort_key)
        self.assertEqual(works[0]["title"], "Journal paper")

    def test_multistage_flow(self):
        orig = {name: getattr(agent, name) for name in (
            "stage6_foundations", "openalex_works", "crossref_search",
            "citing_works", "stage6_gap", "judge_relevance",
            "arrange_pico")}
        orig_sleep = agent.asyncio.sleep

        async def no_sleep(_s):
            return None

        foundation = self._work(
            "Attitudinal effects of mere exposure", "10.1/found",
            year=1968, openalex_id="W123", cited_by=5000)
        review = self._work(
            "Mere exposure effect: a systematic review", "10.1/rev",
            type="review")
        citing = self._work("Recent hint paper", "10.1/cite")
        gap_paper = self._work("Gap filling paper", "10.1/gap")

        def fake_openalex(query, **kw):
            if "Attitudinal" in query:
                return [dict(foundation, query=query)]
            if "mere exposure" in query:
                return [dict(review, query=query)]
            if "shape bias" in query:
                return [dict(gap_paper, query=query)]
            return []

        async def fake_judge(q, works):
            return [True for _ in works]

        agent.stage6_foundations = lambda q, g, k: {
            "papers": [{"title": "Attitudinal effects of mere exposure",
                        "author": "Zajonc 1968"},
                       {"title": "Invented landmark paper xyz",
                        "author": "Nobody 1999"}],
            "review_terms": ["mere exposure effect"]}
        agent.openalex_works = fake_openalex
        agent.crossref_search = lambda query: []
        agent.citing_works = lambda w: ([dict(citing)], "OpenAlex",
                                        "cites W123 since 2021", True)
        agent.stage6_gap = lambda q, cards, kept=(): {
            "gap": "missing link",
            "pairs": [('"shape bias"', "shape bias")]}
        agent.judge_relevance = fake_judge
        agent.arrange_pico = lambda sentences: []
        agent.asyncio.sleep = no_sleep
        progress_keys = []

        async def progress(key, payload):
            progress_keys.append(key)

        try:
            out = asyncio.run(agent.related_research(
                "q", {}, [], progress=progress, japanese=True))
        finally:
            for name, fn in orig.items():
                setattr(agent, name, fn)
            agent.asyncio.sleep = orig_sleep
        stages = [c["stage"] for c in out["cards"]]
        # Verified representative + review first, then citing
        # hint, then gap paper; invented title never carded.
        self.assertEqual(stages,
                         ["FOUNDATION", "REVIEW", "CITING", "GAP"])
        self.assertNotIn("Invented landmark paper xyz",
                         [c["title"] for c in out["cards"]])
        self.assertEqual(out["hint_count"], 2)
        self.assertEqual(out["foundation_count"], 2)
        self.assertIn("originality", progress_keys)
        tags = [e[3] for e in out["searches"]]
        for tag in ("FOUNDATION", "REVIEW", "CITING", "GAP"):
            self.assertIn(tag, tags)
        block = agent.block_related(out, True, level=3)
        self.assertIn("代表論文", block)
        self.assertIn("査読付き誌", block)
        self.assertIn("オリジナリティ", block)

    def test_mechanical_subdivision(self):
        pairs = agent._subdivide_pairs([
            ('("shape bias" OR "circular shape preference") AND food choice',
             "shape bias circular shape preference food choice")])
        self.assertEqual(pairs[0], ('"shape bias"', "shape bias"))
        self.assertNotIn(('"food choice"', "food choice"), pairs)


class ProgressiveEmit(unittest.TestCase):
    def test_blocks_emitted_per_stage(self):
        os.environ["ASI1_API_KEY"] = "x"
        os.environ["ASI1_BASE_URL"] = "http://x"
        graph = {"cause": "ドーナツ摂取頻度", "result": "浮き輪への好意",
                 "candidates": [{"node": "丸い形状への親しみ", "kind": "common",
                                 "path": "丸さへの反応が両方を動かす。"}],
                 "rival": "季節の偏りかもしれない。"}
        theory = {"name": "Mere Exposure Effect", "candidate": 1,
                  "link": "繰り返し接すると好意が増す。",
                  "explanation": "一般的な説明。", "verdict": "MATCH",
                  "titles": ["Mere Exposure Effect"],
                  "evidence": {"title": "Mere Exposure Effect",
                               "doi": "10.1000/example"}}
        card = {"title": "Shape preference study", "year": 2020,
                "doi": "10.1000/card", "apis": ["OpenAlex"],
                "queries": ["shape preference"], "pdf_url": "",
                "source": "PDF full text",
                "pico": [("P (who/what studied)", "Adults were studied.")]}

        async def fake_explain(theories, j):
            return [theory]

        async def fake_verify(theories):
            return theories, []

        related_calls = []

        async def fake_related(q, g, kept, progress=None, japanese=False):
            related_calls.append(q)
            await progress("related_searches", [("shape preference", "OpenAlex", True)])
            await progress("related_card_1", card)
            return {"searches": [("shape preference", "OpenAlex", True)],
                    "cards": [card], "candidate_count": 1, "relevant_count": 1}

        saved = {name: getattr(agent, name) for name in (
            "stage1_academic_question", "stage3_causal_graph",
            "stage2_theories", "explain_theories", "verify_theories",
            "stage4_measurement",
            "stage5_design", "related_research")}
        agent.stage1_academic_question = lambda q, j: "ドーナツ摂取と浮き輪への好意は関連するか"
        agent.stage3_causal_graph = lambda q, j: graph
        agent.stage2_theories = lambda q, g, j: [theory]
        agent.explain_theories = fake_explain
        agent.verify_theories = fake_verify
        agent.stage4_measurement = lambda items, j: ["頻度を記録で測る。"]
        agent.stage5_design = lambda *a: ["偏り", "差があれば支持", "比較する", "15分の一歩"]
        agent.related_research = fake_related
        partials = []

        async def emit(text):
            partials.append(text)

        try:
            reply = asyncio.run(agent.build_reply(
                "ドーナツをよく食べる人は浮き輪も好きですか？", emit=emit))
            initial_related_calls = list(related_calls)
            related_reply = asyncio.run(agent.build_reply(
                "関連文献を調べる: ドーナツをよく食べる人は浮き輪も好きですか？",
                emit=emit))
        finally:
            for name, fn in saved.items():
                setattr(agent, name, fn)
            os.environ.pop("ASI1_API_KEY", None)
            os.environ.pop("ASI1_BASE_URL", None)
        # One snapshot per completed stage, all marked working.
        self.assertGreaterEqual(len(partials), 7)
        for partial in partials:
            self.assertTrue(partial.endswith("Status: working"))
        joined = "\n".join(partials)
        for needed in ("検証できる仮説", "因果グラフ", "```mermaid",
                       "文脈確認中", "Crossref文脈確認済み", "集めるデータ",
                       "関連研究", "関連文献を調べる:", "検証のしかた"):
            self.assertIn(needed, joined)
        # First reply must not run literature collection; the
        # explicit follow-up command runs it and returns cards.
        self.assertEqual(initial_related_calls, [])
        self.assertEqual(len(related_calls), 1)
        self.assertIn("Shape preference study", related_reply)
        self.assertNotIn("検証のしかた", related_reply)
        # Blocks appear incrementally: hypothesis before graph before
        # design; the design block is absent from early snapshots.
        first_hyp = next(i for i, x in enumerate(partials) if "検証できる仮説" in x)
        first_graph = next(i for i, x in enumerate(partials) if "```mermaid" in x)
        first_design = next(i for i, x in enumerate(partials) if "検証のしかた" in x)
        self.assertLess(first_hyp, first_graph)
        self.assertLess(first_graph, first_design)
        self.assertNotIn("Status: working", reply)
        self.assertIn("Build: " + agent.BUILD_ID, reply)


class ComparisonAgents(unittest.TestCase):
    def test_block_demotes_headings_and_notes_unverified(self):
        info = agent.COMPARISON_AGENTS[0]
        block = agent.block_comparison(
            info,
            {"ok": True, "elapsed": 3.2,
             "text": "## Related papers\n- [Paper](https://arxiv.org/abs/1234.5678)\nStatus: working"},
            japanese=True)
        self.assertIn("比較対象：ScholarMatch", block)
        self.assertIn("**Related papers**", block)
        self.assertNotIn("\n## Related papers", block)
        self.assertNotIn("Status: working", block)
        self.assertIn("引用前に検証", block)
        self.assertIn("3.2s", block)

    def test_build_reply_calls_both_comparison_agents(self):
        seen = []

        async def fake_compare(info, query):
            seen.append((info["key"], query))
            return "## Papers\n- Example from " + info["name"]

        reply = asyncio.run(agent.build_reply(
            "Does a short walk after lunch improve focus?",
            compare=fake_compare))
        self.assertEqual(
            sorted(seen),
            [("deepresearcher", "Does a short walk after lunch improve focus?"),
             ("scholarmatch", "Does a short walk after lunch improve focus?")])
        self.assertIn("Comparison: ScholarMatch", reply)
        self.assertIn("Comparison: DeepResearcher", reply)
        self.assertIn("Example from DeepResearcher", reply)

    def test_comparison_failure_shows_no_reply_note(self):
        async def failing(info, query):
            raise RuntimeError("unreachable")

        reply = asyncio.run(agent.build_reply(
            "Does a short walk after lunch improve focus?",
            compare=failing))
        self.assertIn("ScholarMatch did not reply", reply)
        self.assertIn("DeepResearcher did not reply", reply)


if __name__ == "__main__":
    unittest.main()
