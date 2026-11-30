# Stem Player reactive LEDs

References (design/algorithm inspiration only; no external code copied):
- https://github.com/sudiptasoumyajit/pyMusicVisualiser — main.py uses absolute waveform sample amplitudes for animated bars; no stem separation. No license declared in repository metadata.
- https://github.com/KobaProduction/music-equalizer-lightbar — MIT firmware for RGB lightbar and BLE controls; physical lighting reference, not a browser DSP implementation.

GNARLY uses four actual post-fader Web Audio analysers, one per imported source. RMS maps to a bounded dBFS envelope with asymmetric smoothing. Existing gain remains separate and accessible. 20 Hz updates only when visible and playing; no fake instrument detection or new audio destination. The automatic Guardian separation pipeline is not implemented here. No external dependencies.
