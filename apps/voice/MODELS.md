# Local voice models

The voice pipeline (speech-to-text → LLM → text-to-speech) runs on Hassan's laptop during development. Each model runs as its own local HTTP server; `apps/voice` only talks to the URLs in `.env` (`STT_URL`, `LLM_URL`, `TTS_URL`). So a model can be swapped, or moved to a cloud API, without changing the voice code.

## Hardware budget (this laptop)

| | Available | Note |
| --- | --- | --- |
| GPU | RTX 5060 Laptop, 8 GB VRAM | The tight resource: STT + LLM must share it |
| RAM | 15 GB | |
| CPU | 16 threads | Enough to run TTS (and STT if needed) on CPU |

Rough fit: a 7–9B instruct LLM at 4-bit quantisation uses ~5–6 GB VRAM; Whisper large-v3-turbo in int8 ~1.5–2 GB. Both on the GPU is close to the limit. If it doesn't fit, run Whisper on CPU (int8) or use a smaller LLM.

## Candidates to benchmark (M1)

| Stage | Local first | Cloud comparison | Watch for |
| --- | --- | --- | --- |
| STT | Whisper large-v3-turbo via faster-whisper | Google / Azure / ElevenLabs | Urdu is supported; Shahmukhi Punjabi and Saraiki are weak, so measure on real clips |
| LLM | 7–9B instruct model with tool calling, served by Ollama | Claude (`claude-opus-5-5`, low effort) | Urdu/Punjabi understanding, reliable tool calls with correct numbers, latency |
| TTS | Meta MMS-TTS (Urdu, Punjabi) on CPU | Google / Azure ur-PK / ElevenLabs | Naturalness, slow and clear speech |

Pass criteria: first audio within 1.5 s of the farmer finishing speaking; correct digits for quantity, price, CNIC and wallet on the test clips; tool calls with valid arguments. Record results in `BENCHMARK.md`.

## Setup on this laptop (Arch / Omarchy)

These need sudo or Python environments, so they're done by hand:

```bash
sudo pacman -S ollama-cuda python-uv     # LLM server + Python env tool
sudo systemctl enable --now ollama       # serves on http://localhost:11434
ollama pull <model>                      # the LLM chosen for the benchmark
```

STT and TTS servers (faster-whisper, MMS-TTS) are small Python services; they'll live in `apps/voice/models/` with a `uv` project once the benchmark picks them.

## Before the pilot

Calls stop when the laptop sleeps. Move the model servers to an always-on GPU machine or server (M4) and point the URLs there.
