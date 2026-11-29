# Automatic local Stem Splitter (experimental)
 
Stacked on the compact reactive Stem Player (#166), using the separate
NightcoreLab Guardian Stem Engine Lab worker branch
`feat/guardian-stem-engine-bridge`. This does not replace production Guardian.

1. On the Windows PC, prepare the selected HTDemucs or Spleeter environment,
   run its doctor and start folder_worker.py in a dedicated private folder.
2. Open this Web branch in Chrome/Edge desktop. Music > Stems >
   Conectar Guardian local. Confirm rights and choose the worker folder.
3. Open Stem Player and play an already-local/offline track. After 1.5 s
   of playback, the app submits that exact existing blob if <=35 MiB and
   <=5 minutes. No new extraction, network download or external GPU upload.
4. The original keeps playing while the PC processes. On success, all four
   files must match the source hash, model, common frame count and declared
   SHA-256. Existing StemMixer takes over; failures preserve original audio.
   Track changes cancel the old request and ignore stale results.
 
Pairing lasts only for this browser session. Cloud separation remains an
explicit separately consented option. No Safari/iPhone or remote folder
support, no progressive windows, no shared cache, no production merge.
The worker can finish a model already in progress after cancellation;
finished output folders remain private and require manual cleanup after use.
Real-device, real-model and performance acceptance remain mandatory.
