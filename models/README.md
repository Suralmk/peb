# models

Local model files for development. They are large, so git ignores everything here except this
file. Each developer downloads them once: by hand from the sources below, or with Settings → Ears →
Speech files → Download, which fetches the same Whisper files and checks their SHA-256. Installed
copies of Peb keep them in their data folder instead (`%APPDATA%\peb\models`).

| Folder         | File                              | What it is                                             | Used for        |
| -------------- | --------------------------------- | ------------------------------------------------------ | --------------- |
| `whisper/bin/` | `whisper-server.exe` and its DLLs | whisper.cpp's server (Windows x64, CPU)                | Ears, on device |
| `whisper/`     | `ggml-base.en.bin`                | Whisper base, English only (whisper.cpp)               | Ears, on device |
| `piper/`       | `en_US-john-medium.onnx`          | Piper voice "John", US English, medium                 | Voice, later    |
| `piper/`       | `en_US-john-medium.onnx.json`     | The voice's config; Piper needs it next to the `.onnx` | Voice, later    |

Sources:

- Whisper model: `ggerganov/whisper.cpp` models on Hugging Face (MIT).
- Whisper server: `whisper-bin-x64.zip` from the `ggml-org/whisper.cpp` GitHub release b5907
  (MIT). Peb needs `whisper-server.exe`, `whisper.dll` and the `ggml*.dll` files from its
`Release` folder in `whisper/bin/` (the list is `WHISPER_BIN_FILES` in
`src/main/whisper-download.ts`).
- Piper: `rhasspy/piper-voices` on Hugging Face (check the voice's `MODEL_CARD` for its licence).

The brain's local model is not stored here: Ollama keeps its own models (`ollama pull qwen3:4b`).
