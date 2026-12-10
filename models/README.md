# models

Local model files for development. They are large, so git ignores everything here except this
file. Each developer downloads them once.

| Folder     | File                          | What it is                                             | Used for        |
| ---------- | ----------------------------- | ------------------------------------------------------ | --------------- |
| `whisper/` | `ggml-base.en.bin`            | Whisper base, English only (whisper.cpp)               | Ears, on device |
| `piper/`   | `en_US-john-medium.onnx`      | Piper voice "John", US English, medium                 | Voice, later    |
| `piper/`   | `en_US-john-medium.onnx.json` | The voice's config; Piper needs it next to the `.onnx` | Voice, later    |

Sources:

- Whisper: `ggerganov/whisper.cpp` models on Hugging Face (MIT).
- Piper: `rhasspy/piper-voices` on Hugging Face (check the voice's `MODEL_CARD` for its licence).

The brain's local model is not stored here: Ollama keeps its own models (`ollama pull qwen3:4b`).
