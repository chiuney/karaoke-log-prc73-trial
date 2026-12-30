# Trial function fix 1
Base: d1a01e5fd98bbcab46d7eaad47cad421ea8a8c99. Trial only, no production deployment.

- Keep ±2s exact-duration path. Prefer timed candidates when no duration match. Show provisional timing within ±10s when usable rows exist; larger differences require explicit trial. Offset ±0.5s, bounded to ±30s; no invented timestamps. Section selection remains gated by exact-duration and explicit confirmation.
- Preserve enabled repeat during a same-video, in-range temporary buffering followed by requalification for up to 8s. No seeks while gate is closed. Stale/unavailable observations, identity/duration change, outside position, timeout and paused state during suspension disarm. For bridge snapshots use a bounded 500ms natural-crossing sample gap; existing non-bridge bounds unchanged.
- Diagnostic v3: numeric duration differences and timing availability only; reduce repetitive samples. No lyrics, identifiers, tokens or persistence changes.
- Local synthetic and existing core/session tests: 26/26 passed; unchanged legacy lyrics-view suite: 1/4 passed, 3 existing failures reproduced at baseline due to old DOM-position assumptions. Actual iPhone synchronization and full repeated wrap still unverified.
