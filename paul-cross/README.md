# The Road Back to the Cross

An animated explainer (≈4:55, 1080p) that follows Gary Habermas's argument for how
the creed Paul quotes in 1 Corinthians 15:3–7 traces back to within a few years
(perhaps months) of the crucifixion.

**Output:** `the-road-back-to-the-cross.mp4`

## Story beats
1. Hook: one paragraph, written c. AD 55, followed back to the cross (c. AD 30)
2. The letter: 1 Corinthians, an undisputed letter of Paul, written c. AD 55
3. The creed: 1 Cor 15:3–7
4. Fingerprints of a creed: *delivered/received* (παρέδωκα / παρέλαβον), parallel
   "that… that…" structure, rare words for Paul, the Aramaic name *Cephas*
5. Corinth, c. AD 51: Paul had already delivered it to them
6. Jerusalem, c. AD 35: Galatians 1:18–19, 15 days with Peter (ἱστορῆσαι) and James,
   the same people the creed names
7. Dates: crucifixion c. 30 → conversion c. 31–33 → +3 years → c. 35
8. Older still: Peter and James already had the creed
9. Critical scholars: Lüdemann (within 2 years, no later than 3), Dunn (within months)
10. Cross-check: Galatians 2:1–10 and 1 Cor 15:11, "so we preach"
11. The chain: AD 55 → 51 → 35 → the creed → the cross and the empty tomb
12. Close: "If he was raised… what does that mean for you?"

## How it's built
- `script.json`: narration script, one entry per scene
- `audio/raw/*.mp3`: narration (ElevenLabs, voice "Christian – Warm Documentary Narrator", eleven_v4)
- `src/timing.py` → `src/timing.json` / `src/timing.js`: scene start times from the clip lengths
- `src/anim.js` + `src/index.html`: procedural canvas animation; `renderFrame(t)` is deterministic
- `src/audio.py`: mixes the narration with a synthesized ambient score and SFX → `audio/soundtrack.wav`
- `src/render.js`: Playwright renders frames → ffmpeg segments (run 4 workers in parallel)
- `src/preview.js`: renders individual frames to stills for checking

Rebuild:
```
npm install
python3 src/timing.py && echo "window.TIMING=$(cat src/timing.json);" > src/timing.js
python3 src/audio.py
for w in 0 1 2 3; do node src/render.js $w 4 30 & done; wait
printf "file 'seg_%d.mp4'\n" 0 1 2 3 > build/list.txt
ffmpeg -f concat -i build/list.txt -i audio/soundtrack.wav -c:v copy -c:a aac -b:a 192k -shortest the-road-back-to-the-cross.mp4
```

Scripture quotations are from the ESV. Dates are approximate scholarly estimates.
