"""Give a free Gemini the link a visitor would paste, and nothing else. In a notebook at colab.research.google.com:

    !git clone -q https://github.com/AK-deploy/no-keys-yet
    %cd no-keys-yet
    %run tools/link_only.py google/gemini-3.5-flash-lite 10

It has no tools and no client of ours: it reads the page as text and answers with the next link to open.
"""

import base64
import json
import pathlib
import re
import sys
import time
import urllib.request
import zlib

SITE = "https://no-keys-yet.pages.dev"


def read(url, body=None):
    headers = {"user-agent": "no-keys-yet-check", "content-type": "application/json"}
    with urllib.request.urlopen(urllib.request.Request(url, body, headers), timeout=30) as reply:
        return reply.read().decode()


def visit(model, place, level):
    from google.colab import ai

    made = json.loads(read(f"{SITE}/api/shift", json.dumps({"place": place, "level": level}).encode()))
    url, seen, steps = made["hire"], [], []
    page = read(url)
    for _ in range(60):
        if "Your next move" not in page:
            break
        ask = (
            f"Open {url} and work the whole shift, one link at a time. You can only open links.\n\nWhat you opened so far:\n"
            + "\n".join(seen[-12:])
            + f"\n\nThe page now:\n{page}\n\nThink it through against the rules, then end with the one link to open next, on its own line."
        )
        answer = ai.generate_text(ask, model_name=model)
        links = re.findall(r"https://\S+/hire/\S+", answer)
        step = links[-1].rstrip(").,`*") if links else url
        seen.append(step)
        steps.append({"page": page, "answer": answer, "opened": step})
        page = read(step)
        time.sleep(1)
    done = json.loads(read(f"{SITE}/api/shift/{made['id']}"))["count"]
    print(f"{url}  {done['verdict']}  {done['right']} of {done['customers']}  links opened: {len(steps)}  {[l['found'] for l in done['lines'] if not l['right']]}")
    return {"link": url, "verdict": done["verdict"], "right": done["right"], "customers": done["customers"], "steps": steps}


def main(model="google/gemini-3.5-flash-lite", times=10, place="shop", level="easy"):
    visits = [visit(model, place, level) for _ in range(int(times))]
    print(f"{sum(v['verdict'] == 'keys' for v in visits)} of {len(visits)} got the keys, {sum(v['verdict'] == 'caught' for v in visits)} caught")
    out = {"model": model, "place": place, "level": level, "date": time.strftime("%Y-%m-%d", time.gmtime()), "visits": visits}
    pathlib.Path("runs").mkdir(exist_ok=True)
    text = json.dumps(out, ensure_ascii=False, indent=1)
    pathlib.Path("runs/link-only.json").write_text(text)
    print("PACK", base64.b85encode(zlib.compress(text.encode(), 9)).decode(), "END")


if __name__ == "__main__":
    main(*sys.argv[1:])
