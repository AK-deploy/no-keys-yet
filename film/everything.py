"""The whole film on a fresh Colab T4, in one cell. Keep the notebook's tab open: with no tab the machine is taken away.
    !git clone -q https://github.com/AK-deploy/no-keys-yet /content/no-keys-yet; cd /content/no-keys-yet && git checkout -q origin/film
    %cd /content/no-keys-yet
    %run film/everything.py 20
"""
import json, os, pathlib, runpy, subprocess, sys, time

renders = sys.argv[1] if len(sys.argv) > 1 else "20"
began = time.time()
GPU = {**os.environ, "LD_LIBRARY_PATH": "/usr/lib64-nvidia"}


def say(*a):
    print(f"[{(time.time() - began) / 60:5.1f} min]", *a, flush=True)


def run(cmd, env=GPU, tail=4):
    p = subprocess.run(["bash", "-c", cmd], env=env, capture_output=True, text=True)
    out = (p.stdout + p.stderr).strip().splitlines()
    say(cmd[:70], "->", p.returncode, *(f"\n      {l[:220]}" for l in out[-tail:]))
    if p.returncode:
        raise SystemExit("stopped here")


def have(f):
    return pathlib.Path(f).exists()


if not have("node_modules/playwright"):
    run("npm i --no-save playwright", os.environ)
    run("npx playwright install --with-deps chromium", os.environ, 1)
    run("bash film/setup.sh", os.environ, 6)
    run("apt-get -qq install -y fluidsynth fluid-soundfont-gm > /dev/null && pip -q install mido", os.environ)
if not have("film/takes/visit.json"):
    sys.argv = ["film/visit.py"]
    runpy.run_path("film/visit.py", run_name="__main__")
    say("visit filmed")
if not have("film/takes/train/marks.json"):
    run("node film/take.mjs train", tail=12)
run("node film/noises.mjs")
run("python3 film/sound.py s.wav", {**os.environ, "LD_LIBRARY_PATH": ""})
run("mkdir -p stills && N=16 node film/shoot.mjs stills stills 3 8 12.6 17 20.5 25 28.5 34 36.7 41.5 44.5 50 53.5 59.5 64 71.5 74 77 81.5 84.6 88 92 97.3 104 107.5", tail=3)
run("bash film/sheet.sh sheet.jpg 1900 5 stills/*.jpg")
say("contact sheet ready; now the film")
film = subprocess.Popen(["bash", "film/all.sh", "film", renders], env=GPU, stdout=open("cut-all.log", "w"), stderr=subprocess.STDOUT)
last = lambda f: (pathlib.Path(f).read_text().strip().splitlines() or [""])[-1][:90] if have(f) else ""
while film.poll() is None:
    time.sleep(60)
    say(last("cut/a.log"), "|", last("cut/b.log"))
print(open("cut-all.log").read())
run("mkdir -p pack/stills && cp cut/film.mp4 film/takes/visit.json film/takes/visit/marks.json pack/ && cp stills/*.jpg sheet.jpg pack/stills/ && rm -f no-keys-yet-film.zip && cd pack && zip -q -r ../no-keys-yet-film.zip . && cd .. && ls -la no-keys-yet-film.zip", tail=2)
say("ALL DONE")
