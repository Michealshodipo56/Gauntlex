import unittest
from retrieval import DOCS, QUERIES, Index, evaluate, generate


class RetrievalTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.index = Index()

    def test_known_source(self):
        hits = self.index.search('Which endpoint checks readiness?')
        self.assertEqual(hits[0]['id'], 'health')
        self.assertEqual(hits[0]['text'], DOCS['health'])

    def test_ranked_unique_sources(self):
        hits = self.index.search('execution worker tests', 3)
        self.assertLessEqual(len(hits), 3)
        self.assertEqual(len({h['id'] for h in hits}), len(hits))
        scores = [h['score'] for h in hits]
        self.assertEqual(scores, sorted(scores, reverse=True))

    def test_no_evidence(self):
        hits = self.index.search('xyzzyplugh')
        self.assertEqual(hits, [])
        self.assertEqual(generate('xyzzyplugh', hits), 'Insufficient retrieved evidence.')

    def test_invalid_k(self):
        with self.assertRaises(ValueError):
            self.index.search('health', 0)

    def test_evaluation_metrics(self):
        result = evaluate(self.index)
        self.assertEqual(result['queries'], len(QUERIES))
        self.assertEqual(result['documents'], len(DOCS))
        ranks = result['ranks']
        self.assertAlmostEqual(result['recall_at_1'], sum(r == 1 for r in ranks) / len(ranks))
        self.assertAlmostEqual(result['recall_at_3'], sum(0 < r <= 3 for r in ranks) / len(ranks))
        self.assertAlmostEqual(result['mrr'], sum(1/r for r in ranks if r) / len(ranks))
        self.assertGreaterEqual(result['recall_at_3'], result['recall_at_1'])


if __name__ == '__main__':
    unittest.main()
