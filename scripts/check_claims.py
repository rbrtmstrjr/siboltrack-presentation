"""Claims guard for the SibolTrack pitch deck (spec section 10).

Checks the visible slide text in index.html (speaker notes, attributes and scripts are skipped) and exits 1 on:
  - an em dash
  - "tamper-proof" not preceded by "not " (Geo-Seal is tamper-evident)
  - "100% offline" / "fully offline"
  - AI said to decide, confirm, certify or declare
  - an accuracy figure (the eval result is pending: "Eval pending" until Plan 08 runs)

Usage (from siboltrack-pitch/):  python -I scripts/check_claims.py [path/to/index.html]
"""
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

RULES = [
    (re.compile('—'), 'em dash'),
    (re.compile(r'(?<!not )\btamper-proof\b', re.I), '"tamper-proof" (say tamper-evident)'),
    (re.compile(r'\b(100% offline|fully offline)\b', re.I), 'absolute offline claim'),
    (re.compile(r'\bAI\b(?![^.]{0,20}\b(never|cannot|can\'t)\b)[^.]{0,20}\b(decides|confirms|certifies|declares)\b', re.I), 'AI said to decide'),
    (re.compile(r'\b\d{2,3}(\.\d)?\s?%\s+accura|\baccuracy\s+(of\s+)?\d{2,3}(\.\d)?\s?%', re.I), 'accuracy figure (eval pending)'),
]


def find_problems(text: str):
    out = []
    for rx, why in RULES:
        for m in rx.finditer(text):
            s = max(0, m.start() - 40)
            out.append(f'{why}: ...{text[s:m.end() + 40]}...')
    return out


class Visible(HTMLParser):
    """Collects visible text per block, skipping <aside class="notes">, <script>, <style> and <svg>."""
    SKIP = {'script', 'style', 'svg'}

    def __init__(self):
        super().__init__()
        self.depth = 0
        self.stack = []
        self.chunks = []

    def handle_starttag(self, tag, attrs):
        cls = dict(attrs).get('class') or ''
        skip = tag in self.SKIP or (tag == 'aside' and 'notes' in cls)
        self.stack.append(skip)
        if skip:
            self.depth += 1

    def handle_endtag(self, tag):
        if self.stack and self.stack.pop():
            self.depth -= 1
        self.chunks.append('\n')

    def handle_data(self, data):
        if self.depth == 0 and data.strip():
            self.chunks.append(data)


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / 'index.html'
    p = Visible()
    p.feed(path.read_text(encoding='utf-8'))
    text = ' '.join(''.join(p.chunks).split('\n'))
    problems = find_problems(text)
    for x in problems:
        print('FAIL', x)
    print('OK' if not problems else f'{len(problems)} problem(s)')
    sys.exit(1 if problems else 0)


if __name__ == '__main__':
    main()
