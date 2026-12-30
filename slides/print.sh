#!/bin/bash
# slides/print.sh : deck.html to no-keys-yet.pdf, with any Chromium (set CHROME to its path)
cd "$(dirname "$0")" && "${CHROME:-chromium}" --headless --no-pdf-header-footer --allow-file-access-from-files --virtual-time-budget=5000 --print-to-pdf=no-keys-yet.pdf "file://$PWD/deck.html"
