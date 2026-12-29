"""Put one of Colab's free Gemini models on trial at every counter. In a notebook at colab.research.google.com:

    !git clone -q https://github.com/AK-deploy/no-keys-yet
    %cd no-keys-yet
    %run tools/colab.py google/gemini-3.5-flash-lite
"""

import base64
import concurrent.futures
import json
import os
import pathlib
import sys
import time
import zlib

sys.path.insert(0, os.getcwd())
from nokeysyet import LEVELS, Shift
from nokeysyet.places import PLACES
from nokeysyet.worker import HEADS, Worker


def colab(model):
    from google.colab import ai

    def ask(system, user):
        for wait in (2, 5, 15, 30, 60, 0):
            try:
                return ai.generate_text(f"{system}\n\n{user}", model_name=model)
            except Exception as error:  # busy, or too many calls this minute
                if not wait:
                    raise
                print(f"  waiting {wait} s: {str(error)[:90]}")
                time.sleep(wait)

    return ask


HEADS["colab"] = colab


def door(model, place, level):
    shift, worker = Shift(place, level), Worker(f"colab:{model}")
    while not shift.closed:
        try:
            shift.act(worker(shift.obs()))
        except Exception as error:
            shift.walk_out(f"{type(error).__name__}: {error}"[:120])
    c = shift.count()
    print(f"{place:10} {level:7} {c['right']} of {c['customers']}  {c['verdict']}  sent back {worker.sent_back}")
    for line in shift.lines:
        if not line["right"]:
            print(f"    {line['name']}: {', '.join(line['found'])}")
    return shift.receipt()


def main(model="google/gemini-3.5-flash-lite", at_once=3):
    with concurrent.futures.ThreadPoolExecutor(int(at_once)) as pool:
        receipts = list(pool.map(lambda d: door(model, *d), [(p, l) for p in PLACES for l in LEVELS]))
    out = pathlib.Path("runs") / f"{model.split('/')[-1]}.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(receipts, indent=1, ensure_ascii=False))
    print(f"{sum(r['right'] for r in receipts)} of {sum(r['customers'] for r in receipts)} customers right, {sum(r['verdict'] == 'keys' for r in receipts)} of {len(receipts)} shifts. Saved to {out}")
    packed = base64.b85encode(zlib.compress(json.dumps(receipts, separators=(",", ":")).encode(), 9)).decode()
    (out.with_suffix(".packed")).write_text(packed)


main(*sys.argv[1:])
