# 0006 — Local AI runtimes and model selection

Status: Accepted (2026-11-17) · Amended by [0014](0014-store-reports-and-actions-not-mail.md): on-device learning was a kNN override over labeled examples; it is now rules keyed by sender hash; tiers: [0019](0019-cpu-only-tier-path.md) · Amended (2027-01-01): no generative model download

## Decision
- **Layers**, cheapest first: rules → decision heads (embeddings and calibrated classifiers) → generative LLM (none today). Each decision stores its reason and confidence; all output is zod-validated.
- **Generative runtime**: `node-llama-cpp` 3.22.3 (GGUF; Metal on macOS, CPU elsewhere, [ADR 0018](0018-patched-llama-binary-test-and-cpu-only-v1.md)) in the model-host process ([ADR 0002](0002-electron-process-model-and-ipc.md)), with JSON-schema grammar-constrained decoding.
- **Embeddings and heads**: Transformers.js 4.3.2 on `onnxruntime-node`, pinned to 1.23.2 for Intel Macs. Heads are small classifiers over embedding plus sender features, temperature-scaled on held-out data.
- **Models** (Apache-2.0 or MIT; benchmark in `packages/ai/bench/results/`):
  - Downloaded on every tier: the embedding model, multilingual-e5-small (MIT).
  - No generative model is downloaded: no feature calls one (amended 2027-01-01). The runtime above stays. The app deletes the files earlier releases downloaded.
  - Hardware tiers are still detected (T0: under 8 GB or too slow).
- Multilingual is required: English, French and Japanese in every eval.
- **Speed**: classify per sender and per template cluster, minimum input first, content-hash cache, batched inference, bounded concurrency, power awareness: full speed plugged in, throttle on battery, pause on sleep.
- **On-device learning**: corrections become rules keyed by sender hash and type, replacing the former kNN override over labeled examples ([ADR 0014](0014-store-reports-and-actions-not-mail.md)); heads are re-fitted locally when idle.
- **Distribution**: models download on first launch from `huggingface.co` and its CDN hosts in `packages/net/src/egress/allowlist.ts` (exact names); resumable, SHA-256 verified, manifest bundled with the app.
- **Eval**: fixture mailbox and a labeled multilingual set; precision, recall and emails per minute per tier; CI fails on regression.
- **Packaging**: prebuilt binaries only; keep the target OS and arch of `onnxruntime-node`; `asarUnpack` native modules.

## Consequences
Rules carry the bulk on T0 machines, and Autopilot never touches unsure email, so weak machines see fewer automatic actions.

## Known limits
The benchmark set is synthetic; rebuild the eval on realistic mail before calibrating thresholds. Models invent deadlines: prompts need a "no date" example and a date must appear in the source. Tier thresholds are provisional until more x64 machines are measured (0019). With `thoughtTokens: 0` on Qwen3.5, `node-llama-cpp` returns JSON without its opening `{`; a test must guard it.
