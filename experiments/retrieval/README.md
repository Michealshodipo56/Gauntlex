# Retrieval and RAG experiment

An isolated learning experiment for Gauntlex, using eight short architecture summaries from the project's public README and twelve manually labelled questions. It is not wired into the live Guide or Auditor.

## Architecture

Question → TF-IDF vector or optional MiniLM embedding → in-memory cosine similarity search → ranked source excerpts → optional LLM generation with source IDs.

The baseline fits a TF-IDF vectorizer on the document corpus, using unigrams and bigrams. The optional dense mode uses the pretrained sentence-transformers/all-MiniLM-L6-v2 model. No model is trained or fine-tuned here. The NumPy matrix is an in-memory vector index, not a persistent vector database.

## Reproduce

From the repository root, using Python 3.11 or later:

```sh
python -m venv .venv
# Activate the environment for your operating system.
python -m pip install numpy==2.3.5 scikit-learn==1.8.0
python experiments/retrieval/retrieval.py
python experiments/retrieval/retrieval.py --query "Which endpoint checks readiness?"
```

For optional dense retrieval, install sentence-transformers and run with --mode dense. This downloads model weights on first use. Dense retrieval has not yet been benchmarked.

For optional generation, configure LLM_BASE_URL (an OpenAI-compatible API base including its version path), LLM_MODEL and LLM_API_KEY in your environment, then append --generate to a query command. Do not commit credentials. Only the public fixture excerpts and question are sent to the configured provider. The generation path is not yet verified against a live model; citations are prompted, not automatically verified.

## Measured baseline

Local CPU execution with NumPy 2.3.5 and scikit-learn 1.8.0, using the default sparse mode.

| Metric | Result |
|---|---:|
| Documents | 8 |
| Labelled questions | 12 |
| Recall@1 | 10/12 (83.33%) |
| Recall@3 | 10/12 (83.33%) |
| Mean reciprocal rank (MRR) | 0.8333 |
| Median retrieval latency | ~0.43 ms |

Recall@K is the fraction of questions with their labelled relevant document in the first K results. MRR averages reciprocal ranks (zero for missing results). Latency includes query vectorization and ranking, not model loading, networking or generation. It varies across hardware and runs.

Rank sequence: 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1.

## Error analysis and limitations

The questions "Who assesses submissions?" and "When does the next task unlock?" miss their expected documents because the lexical baseline does not match the wording well enough. Dense embeddings may improve paraphrase handling, but this needs a measured comparison.

This small hand-authored development fixture has one label per question and is not a held-out test set. It cannot establish production retrieval quality or end-to-end answer accuracy. No user data, latency guarantees, or production model results are claimed.

## Next experiments

- Expand the corpus to real challenge instructions with source provenance and document chunking.
- Build a separate evaluation set with multiple relevance labels and unanswerable questions.
- Benchmark dense versus sparse and hybrid retrieval using the same frozen split.
- Add Qdrant persistence and measure retrieval latency across corpus sizes.
- Evaluate answer faithfulness, citation correctness and refusal on insufficient evidence.
- Review the prototype and run tests before integrating it into Gauntlex's live workflow.
