# GNARLY Audio Engine 2.0 — alpha / integration boundary

## Baseline
Branch created from main 972c258aa793e9871dd58a32b5f9eccf58d7cc02 (merged audio hotfix #171).
Swift reference: NightcoreLab/Sources/AudioEngineManager.swift (AVAudioPlayerNode, varispeed, timePitch, EQ, reverb, limiter).
No changes to app.js, existing audio-engine.js, stem-mixer.js, styles, Guardian, or production routes in alpha.

## Alpha contract
PCMTransport owns source-frame position, duration, playing/ended, targetRate, seek, pause and tape-style speed. PCMEngineV2 owns AudioWorkletNode and acknowledged commands. AudioContext is supplied by caller; host must explicitly resume it in a user gesture. Only connect to an isolated destination during tests. No default application integration. One mono/stereo decoded AudioBuffer, transferred copy <=64 MiB, no network fetch. At 48 kHz stereo that budget fits about 174 seconds; longer tracks require the future streaming buffer and must use legacy engine. Decode itself may require additional memory. Linear interpolation is a correctness prototype, not a high-quality anti-aliased resampler. No independent pitch preservation, EQ/reverb, Wasm, ring buffer, native iOS background support, or real device performance claim yet. Digital sample clamp does not guarantee safe acoustic volume.

## Parallel Codex work — do not reset or overwrite
At branch creation:
- Web #166 head 9dd2694d6faacabeab8481d56722332e8fbde492 (compact solid plastic), conflicting with main.
- Web #169 head a172964e6eaf7054a0c793e274a2db1f2401586e (automatic local splitter).
- Web #170 head 1c6e97e4ad6c494db7a02748651cd4d90003f3b0 (progressive Guardian), 25 ahead / 17 behind main, merge base 27a4ef5d306f88c64d82b33ec144ad4f39cacbda.
- NightcoreLab #210 head 68f8e1592a3e8ba9fa8b2a5a978dbfcdcb16f370.
These are snapshots, not permission to rewrite branches. Inspect local git status, worktrees, uncommitted changes and remote tips before continuing. Preserve local checkpoints and do not force-push. Work on existing splitter branches for inference/cache/relay. Do not merge stale app.js or stem-mixer.js wholesale into main. Resolve stacked PRs in dependency order on an integration branch; use main safety changes and preserve compact opaque hardware design.

## Proposed future integration boundary (not implemented)
The separator supplies verified source identity, sample rate, channel count, source-frame start/length, and four aligned PCM/FLAC sources. Transport consumes these with one shared source clock and explicit seek/pause/rate/gain. Segment validation, cache and inference stay outside render callback; audio thread must not perform network, decompression, allocation-heavy tasks or wait for Guardian. Use a bounded buffer and fall back to original on underrun. Independent pitch/time stretch applies identically to every stem, with alignment tests. Legacy engine remains fallback until real device acceptance.

## Next gates
1. Verify real AudioWorklet rendering with a synthetic fixture, no speaker playback; test Chromium/WebKit separately.
2. Implement band-limited varispeed and click-free transport fades; measure aliasing, latency and continuity.
3. Select licensed time-stretch DSP (Wasm only if measured and compatible), add independent pitch mode.
4. Add bounded EQ/reverb and real limiter with overload tests, benchmark on Ryzen and physical iPhone.
5. Bounded streaming/ring buffer, then progressive stem adapter and a feature flag. Preserve legacy offline library and TDR. Do not ship until actual playback/lock-screen/seek/preset/stem acceptance.
