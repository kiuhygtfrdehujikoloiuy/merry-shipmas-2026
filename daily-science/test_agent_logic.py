"""Offline tests for Daily Science logic. No secrets, no network."""

import asyncio
import os
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.dirname(__file__))
import agent


class LogicTests(unittest.TestCase):
    def test_parse_openalex(self):
        works = agent.parse_openalex({"results": [{
            "display_name": "A paper", "publication_year": 2024,
            "cited_by_count": 12, "doi": "https://doi.org/10.1/x",
            "id": "https://openalex.org/W1",
        }]})
        self.assertEqual(works[0]["title"], "A paper")
        self.assertEqual(works[0]["source"], "OpenAlex")

    def test_parse_crossref(self):
        works = agent.parse_crossref({"message": {"items": [{
            "title": ["Another paper"], "DOI": "10.2/y",
            "published": {"date-parts": [[2023, 5, 1]]},
            "is-referenced-by-count": 3, "URL": "https://doi.org/10.2/y",
        }]}})
        self.assertEqual(works[0]["year"], 2023)
        self.assertEqual(works[0]["source"], "Crossref")

    def test_search_query_drops_filler(self):
        self.assertIn("sleep", agent.search_query("Please verify my hypothesis: sleep and memory"))

    def test_deterministic_fallback_reply(self):
        question = "Does a 20-minute nap improve afternoon memory for university students?"
        with patch.object(agent, "fetch_works", return_value=([{
            "title": "Nap paper", "year": 2024, "cited_by": 5,
            "url": "https://doi.org/10.1/x", "source": "Crossref",
        }], "Crossref")), patch.object(agent, "call_llm_once", return_value=None):
            reply = asyncio.run(agent.build_reply(question))
        self.assertIn("Data to collect", reply)
        self.assertIn("Nap paper", reply)
        self.assertIn("deterministic fallback", reply)

    def test_japanese_reply(self):
        with patch.object(agent, "fetch_works", return_value=([], "API unavailable")), \
             patch.object(agent, "call_llm_once", return_value=None):
            reply = asyncio.run(agent.build_reply("昼寝は午後の記憶を良くするか検証したい"))
        self.assertIn("集めるデータ", reply)
        self.assertIn("判定ルール", reply)


if __name__ == "__main__":
    unittest.main()
