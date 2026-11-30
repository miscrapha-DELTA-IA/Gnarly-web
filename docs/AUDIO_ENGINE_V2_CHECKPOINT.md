# GNARLY Audio Engine 2.0 — alpha / integration boundary

## Baseline
Branch created from main 972c258aa793e9871dd58a32b5f9eccf58d7cc02 (merged audio hotfix #171).
Swift reference: NightcoreLab/Sources/AudioEngineManager.swift (AVAudioPlayerNode, varispeed, timePitch, EQ, reverb, limiter).
No changes to app.js, existing audio-engine.js, stem-mixer.js, styles, Guardian, or production routes in alpha.

## Alpha contract
PCMTransport owns source-frame position, duration, playing/ended, targetRate, seek, pause and tape-style speed. PCMEngineV2 owns AudioWorkletNode and acknowledged commands. AudioContext is supplied by caller; host must explicitly resume it in a user gesture. Only connect to an isolated destination during tests. No default application integration. One mono/stereo decoded AudioBuffer, transferred copy <=64 MiB, no network fetch. At 48 kHz stereo that budget fits about 174 seconds; longer tracks require the future streaming buffer and must use legacy engine. Decode itself may require additional memory. v0.2 replaces linear interpolation with a 48-tap Blackman-windowed sinc, 128 fractional phases plus endpoint, 13 rate-dependent cutoff banks, bilinear coefficient interpolation, and 5 ms de-click envelopes. The ~314 KiB coefficient table is constructed on the host and transferred with the PCM; source and output rates are included in its construction. Pause freezes the authoritative source clock while a short held-sample envelope decays; seek blends from the previous output sample, not a second independently advancing stream. No output is appended to natural duration. The 25 ms speed ramp is preserved. This is a prototype, not perceptual equivalence to the Swift engine; extreme sample-rate ratios and passband near Nyquist need further characterization. No independent pitch preservation, EQ/reverb, Wasm, ring buffer, native iOS background support, or real device performance claim yet. Digital sample clamp does not guarantee safe acoustic volume.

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
1. Dedicated Chromium/WebKit CI in .github/workflows/audio-v2.yml exercises actual worklet on a silent output bus; results must be checked before promotion.
2. v0.2 implementation and synthetic alias/pitch/transport tests added; profile CPU on target hardware, characterize passband and transitions under musical signals before declaring fidelity.
3. Select licensed time-stretch DSP (Wasm only if measured and compatible), add independent pitch mode.
4. Add bounded EQ/reverb and real limiter with overload tests, benchmark on Ryzen and physical iPhone.
5. Bounded streaming/ring buffer, then progressive stem adapter and a feature flag. Preserve legacy offline library and TDR. Do not ship until actual playback/lock-screen/seek/preset/stem acceptance.

## v0.2 acceptance
`node --test tests/audio-v2-pcm.test.mjs` tests 2x alias rejection (18 kHz input vs 4 kHz passband at 48 kHz), expected tape pitch, bounded step discontinuity and source-time invariants. Browser test uses synthetic stereo PCM at five speeds with zero-gain hardware output; validates meter before mute, pause, seek and resume. No real iPhone or Windows performance acceptance yet. No shared app or splitter files modified.

## v0.3 — independent tempo/pitch prototype
Implemented stereo-linked bounded WSOLA grain scheduler, 20 ms hop, 10 ms raised-cosine overlap, +/-8 ms source-domain candidate search, coarse/refined normalized waveform correlation. Both channels share candidate positions; source clock remains independent of similarity offsets. Tape mode remains unchanged in intent. Host exposes setPitchMode('stretch', semitones), setPreservePitch(boolean), independent speed .5..2 and pitch -12..+12 semitones. No external DSP library or WASM introduced at this stage. Synthetic CI (0c9aef1, run 46359434299) passed 793/793 unit tests: 440 Hz input measured 438.89–440 Hz at five tempos, independent pitch measured 218.89/658.89/880 Hz for -12/+7/+12 semitones. One second stereo synthetic render took 39.9–68.23 ms on CI, not a real-time callback deadline or target-device benchmark. Browser tests extended to exercise stretch commands and spectral energy at expected frequencies. Real musical transients, phase artifacts, near-end grains, extreme sample-rate ratios, callback deadline jitter, physical Safari/Windows and multistem common grain selection remain to be characterized. Do not claim Swift perceptual parity. No application integration, no production deployment, no changes to Codex stem branches. Next stage v0.4: EQ, reverb and peak protection; keep DSP bounded and verify combined modes before integration.
