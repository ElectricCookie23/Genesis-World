"""Write docs/science/README.md from docs/science/library.json: what the library is, how it was made, and for each
part of the game the best-matched, most-cited sources its rules rest on.   python3 scripts/science/index.py"""
import json, pathlib
from collections import Counter, OrderedDict

ROOT = pathlib.Path(__file__).resolve().parents[2]
d = json.loads((ROOT / 'docs/science/library.json').read_text())
W = d['works']

def cite(x):
    a = x['authors']
    who = (a[0].split()[-1] + (' et al.' if len(a) > 1 or x['more_authors'] else '')) if a else 'Anon.'
    free = ' · free to read' if x['free_to_read'] else ''
    return f"{who} ({x['year']}). [{x['title']}](https://doi.org/{x['doi']}). *{x['journal']}*. Cited {x['cited_by']:,}{free}."

fields = OrderedDict()
for x in W: fields.setdefault(x['field'], []).append(x)
strong = [x for x in W if x['match'] == 'strong']
out = [
    '# The science library',
    '',
    f"Genesis is an educational game: however alien its world, the rules that run it should be the rules science has found. This library is the basis for those rules: **{len(W):,} peer-reviewed journal articles and reviews** across {d['topics']} topics, from the formation of planets to the spread of writing, each tied to the part of the game whose logic it supports.",
    '',
    f"- Made {d['made']} from [OpenAlex](https://openalex.org), an open index of the scholarly literature, by `scripts/science/fetch.py` (topics in `scripts/science/topics.mjs`; run again to refresh or extend).",
    '- For each topic: journal articles and reviews that best match its search, cited at least 30 times by later work (5 for a narrow topic), outside the health sciences.',
    f"- **{len(strong):,} are strong matches** (the title names the topic); {len(W) - len(strong):,} are weaker matches, found by the abstract, kept as wider reading and marked `\"match\": \"weak\"`.",
    f"- {sum(1 for x in W if x['free_to_read']):,} can be read free (`free_url`). {sum(1 for x in W if x.get('abstract')):,} carry their abstract, only where the licence allows reuse (CC BY, CC BY-SA, CC0); the rest are listed by citation only.",
    '- Every record: DOI, title, authors, year, journal, citation count, discipline, topic, and the game system it supports (`library.json`).',
    '',
    '**How it is meant to be used.** When a rule in the simulation is written or changed, the sources for its system below are where its numbers and its logic should come from, and the decision notes (`docs/DECISIONS_FIX.md`, `HANDOFF.md`) should name the source used. An alien world may have different starting conditions (two suns, no moon, a stilled core); what follows from them should be what physics, chemistry and biology say would follow.',
    '',
    '## By field',
    '',
    '| Field | Articles | Strong matches |',
    '|---|---:|---:|',
]
for f, xs in fields.items():
    out.append(f"| {f} | {len(xs):,} | {sum(1 for x in xs if x['match'] == 'strong'):,} |")
out += ['', '## By part of the game', '', 'For each system, the five strongest-matched, most-cited sources (the full list is in `library.json`).', '']
systems = OrderedDict()
for x in W:
    for s in x['systems']: systems.setdefault(s, []).append(x)
for f, xs in fields.items():
    out += [f'### {f}', '']
    sys_here = OrderedDict()
    for x in xs:
        for s in x['systems']: sys_here.setdefault(s, None)
    for s in sys_here:
        pool = sorted(systems[s], key=lambda x: (x['match'] != 'strong', -x['cited_by']))
        topics = sorted({t for x in systems[s] for t in x['topics'] if s in x['systems']})
        out += [f"**{s}** — {len(systems[s])} sources; searched as: {', '.join(topics[:4])}{'…' if len(topics) > 4 else ''}", '']
        out += [f'- {cite(x)}' for x in pool[:5]]
        out += ['']
(ROOT / 'docs/science/README.md').write_text('\n'.join(out) + '\n')
print(len(out), 'lines')
