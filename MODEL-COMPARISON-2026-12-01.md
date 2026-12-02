# Lucent local assistant comparison — December 1, 2026

Requested comparison: the bundled Qwen2.5 1.5B model versus a low-memory Qwen3.8 27B, with a newer compact Qwen3.5 2B included as a practical alternative. No user library is read or changed. No external inference service is used.

## Method

This Mac has 8 GiB physical memory. Each candidate runs separately through the same bundled llama.cpp b12909 runtime, CPU-only with two threads, 4096 context, 128 batch/64 microbatch, temperature 0.1, JSON schema output and 1600 generated-token budget. Thinking is disabled where supported. Startup warm-up is disabled. Requests have a 180-second limit. A sampled process RSS limit of 4.5 GiB protects the host; this budget is an application suitability constraint, not proof of a model's behavior on stronger hardware.

The five tasks request: Amazing Grace with lyrics/chords and a blue moving background; exact John 3:16–18 with a picture background; a two-minute countdown followed by welcome; a five-minute countdown/welcome with a moving background; and a complete countdown/song/Scripture/welcome service. Song words/chords come only from Lucent's validated public-domain catalog. Bible words come only from the exact bundled text. Model outputs are scored for requested logical order, timer duration, song identity and exact verse coverage. A passage split into consecutive verse items is accepted. Model-proposed verses are never trusted as Scripture text.

Candidates are different sizes and quantizations; this is not a controlled test of model generation alone. One trial per task and normal desktop load do not establish a general intelligence ranking or precise speed advantage. The newer 27B uses Unsloth's smallest published IQ1_S compression, directly addressing the requested low-memory scenario; its quality is not representative of a higher-precision 27B.

## Reproducibility

Fetch comparison files with `node scripts/fetch-assistant-comparison.mjs` (about 7.5 GB total; the installed app never does this). To reproduce the table-stage contract, run `node scripts/compare-assistant-models.mjs --model=small --prompts=evidence/model-comparison-prompts.json`, then the same command with `--model=compact` and `--model=large`. Omitting `--prompts` tests the latest application schemas instead. The first run freezes the instructions/schema reused by the other candidates. Downloaded files are pinned and SHA-256 verified before execution. Model configurations/checksums and immutable download URLs are in `scripts/assistant-model-candidates.mjs`; exact final prompts are in `evidence/model-comparison-prompts.json`. Model files and raw runtime logs stay in `release/assistant-downloads` and `release/model-comparison` in this checkout, outside the installer. The benchmark uses an authenticated loopback-only endpoint and stops its own process afterward.

## Problems found before final comparison

Initial instructions did not explain that one countdown item is a functioning timer. Both small candidates sometimes produced intermediate timer frames or reversed the requested order. Baseline results and raw responses are preserved in `evidence/model-comparison-small-baseline.json` (3/5) and `evidence/model-comparison-compact-baseline.json` (4/5). The initial scoring also wrongly rejected Scripture split into separate verses; semantic scoring now checks exact verse coverage/order. Its original scoring messages remain recorded where corrected.

The final comparison uses the same corrected timer contract and purpose-specific output constraints for each candidate. These changes also apply to the actual app. Separate application checks recover an unambiguous explicit countdown/order with a visible review note; wrong or duplicated timers still fail clearly. Final inference scores are measured before that application recovery.

## Results and decision

Keep **Qwen2.5 1.5B Q4_K_M** as the bundled default on this 8 GiB Mac, with the corrected timer instructions and focused schemas.

| Candidate | Completed correct cases | Request times | Model file | Sampled peak RSS |
| --- | --- | --- | --- | --- |
| Qwen2.5 1.5B Q4_K_M | 5/5 | 14.8–25.7 seconds | 1.04 GiB | 1.75 GiB |
| Qwen3.5 2B Q4_K_M | 4/5 | 20.6–41.8 seconds | 1.19 GiB | 2.14 GiB |
| Qwen3.8 27B UD-IQ1_S | No completed answer; first attempt timed out | 180 seconds, plus 27.9-second startup | 5.77 GiB | 2.12 GiB |

The newer 2B candidate repeated John 3:16 in the requested passage. The 27B loaded successfully and processed input, but reached only 212 prompt tokens (32%) after about 158 seconds. It produced no completed answer before the request deadline. The remaining four tasks were not attempted after that timeout; **27B answer quality is unscored**, not a 0/5 accuracy result. The memory guard did not fire. Sampled RSS does not include all host use/cached weights and is not the model's full memory requirement.

The chosen model completed every bounded task, used a smaller download, and had lower measured process memory and request times than the newer compact candidate in these trials. Correct application instructions mattered more than version number for this service-planning workflow. This is a suitability decision for the current CPU-only app configuration, not evidence that Qwen2.5 is generally smarter than newer Qwen models. GPU acceleration, larger hosts, other 27B quantizations and broader creative tasks remain untested.

Native follow-up also aligned batch/microbatch/startup settings with the benchmark and shared simultaneous integrity checks. Focused song/Scripture schemas now force unused fields to empty values, bound title/reference lengths, retain bounded runtime diagnostics, and distinguish a timeout from user cancellation. These safeguards are verified on the packaged app separately; the table records the comparison-stage schemas stored with the exact prompts.

Final raw responses/timings: `evidence/model-comparison-small.json`, `evidence/model-comparison-compact.json`, `evidence/model-comparison-large.json`. Decision metadata: `evidence/model-comparison-decision.json`. The complete native application rehearsal is recorded separately in `evidence/content-ai-desktop-macos-arm64.json`.

Model provenance: [bundled original](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF), [compact alternative](https://huggingface.co/unsloth/Qwen3.5-2B-GGUF), [compressed 27B alternative](https://huggingface.co/unsloth/Qwen3.8-27B-GGUF). These Apache-2.0 components retain their own licenses.
