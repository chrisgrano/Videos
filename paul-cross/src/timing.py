import json, subprocess, sys
order = ["s01_hook","s02_letter","s03_creed","s04_clues","s05_corinth","s06_jerusalem","s07_dates","s08_older","s09_scholars","s10_check","s11_chain","s12_close"]
gap_before = {"s01_hook":3.0,"s02_letter":5.0,"s03_creed":1.0,"s04_clues":1.8,"s05_corinth":1.6,"s06_jerusalem":1.0,"s07_dates":1.0,"s08_older":0.9,"s09_scholars":1.0,"s10_check":1.2,"s11_chain":1.4,"s12_close":3.0}
END = 9.0
t = 0; out = {}
for s in order:
    d = float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f"audio/raw/{s}.mp3"]).decode())
    t += gap_before[s]
    out[s] = {"start": round(t,3), "dur": round(d,3)}
    t += d
out["_total"] = round(t + END, 3)
json.dump(out, open("src/timing.json","w"), indent=1)
print(json.dumps(out))
