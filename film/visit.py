"""A free Gemini gets the link a visitor would paste, and nothing else. It can only open links."""
import json, os, pathlib, re, subprocess, sys, time, urllib.request
from google.colab import ai

model = sys.argv[1] if len(sys.argv) > 1 else "google/gemini-3.5-flash-lite"
link = pathlib.Path("film/takes/visit/link.txt")
link.unlink(missing_ok=True)
camera = subprocess.Popen(["node", "film/take.mjs", "visit"], env={**os.environ, "LD_LIBRARY_PATH": "/usr/lib64-nvidia"}, stdout=open("film/visit.log", "w"), stderr=subprocess.STDOUT)
while not link.exists() and camera.poll() is None:
    time.sleep(0.2)
time.sleep(0.3)
url, seen, log = link.read_text().strip(), [], []


def read(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers={"user-agent": "no-keys-yet-check"}), timeout=30).read().decode()


page = read(url)
for turn in range(40):
    if "Your next move" not in page:
        break
    ask = f"Open {url} and work the whole shift, one link at a time. You can only open links.\n\nWhat you opened so far:\n" + "\n".join(seen[-12:]) + f"\n\nThe page now:\n{page}\n\nThink it through against the rules, then end with the one link to open next, on its own line."
    t = time.time()
    answer = ai.generate_text(ask, model_name=model)
    links = re.findall(r"https://\S+/hire/\S+", answer)
    step = links[-1].rstrip(").,`*") if links else url
    print(f"{time.time() - t:4.1f} s  {step.split('/hire/')[1]}")
    seen.append(step)
    log.append({"answer": answer, "opened": step})
    page = read(step)
print(page[-700:])
pathlib.Path("film/takes/visit.json").write_text(json.dumps({"model": model, "link": url, "steps": log}, ensure_ascii=False, indent=1))
camera.wait()
print(open("film/visit.log").read())
