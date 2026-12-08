# src/preload

The safe bridge between main and the renderers. Exposes a small, typed API with
`contextBridge`. No Node APIs leak into the renderers; context isolation stays on.
