"""Build the science library (docs/science/library.json) from OpenAlex, an open index of the scholarly literature.

For each topic in topics.mjs: the peer-reviewed journal articles and reviews that best match its search (OpenAlex's
relevance ranking), cited at least 30 times by other work, and outside the health sciences (searched by citations
alone, a topic such as "metabolic scaling body size" came back as heart-disease guidelines). Kept for each: what is needed to find and cite it (DOI, title, authors, year, journal, citations), whether
it can be read free, and, only where its licence allows reuse (CC BY, CC BY-SA, CC0, public domain), its abstract.

  python3 scripts/science/fetch.py            (about two minutes; needs the network)
"""
import json, re, sys, time, urllib.parse, urllib.request, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
PER_TOPIC = 14
OPEN = {'cc-by', 'cc-by-sa', 'cc0', 'public-domain', 'pd'}

def topics():
    text = (ROOT / 'scripts/science/topics.mjs').read_text()
    rows = re.findall(r"\['((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)'\]", text)
    return [tuple(x.replace("\\'", "'") for x in r) for r in rows]

def get(url, tries=4):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'genesis-science-library/1.0'}), timeout=40) as r:
                return json.load(r)
        except Exception as e:
            if k == tries - 1: raise
            time.sleep(2 + 3 * k)

def abstract(inv):
    if not inv: return ''
    pos = {}
    for word, places in inv.items():
        for p in places: pos[p] = word
    return ' '.join(pos[i] for i in sorted(pos))

STOP = {'with', 'from', 'that', 'this', 'their', 'into', 'over', 'early', 'origin', 'origins', 'evolution', 'effects', 'impact', 'impacts', 'patterns', 'formation', 'planets', 'planet', 'life'}

def match(title, search):
    """How plainly the title is about the topic: 'strong' if it names two of the topic's words (or its only one)."""
    words = [w for w in re.findall(r'[a-z]+', search.lower()) if len(w) > 3 and w not in STOP]
    t = title.lower()
    hits = sum(1 for w in words if w[:5] in t)
    return 'strong' if hits >= min(2, len(words)) and hits > 0 else 'weak'

def main():
    library, seen = [], {}
    rows = topics()
    for n, (field, search, system) in enumerate(rows):
        def search_with(floor):
            q = urllib.parse.urlencode({
                'filter': f'title_and_abstract.search:{search},type:article|review,primary_location.source.type:journal,has_doi:true,cited_by_count:>{floor},primary_topic.domain.id:!4',
                'sort': 'relevance_score:desc', 'per-page': str(PER_TOPIC + 6),
                'select': 'id,doi,display_name,publication_year,cited_by_count,authorships,primary_location,open_access,best_oa_location,type,abstract_inverted_index,primary_topic',
            })
            return get(f'https://api.openalex.org/works?{q}')
        data = search_with(30)
        # (a narrow topic with few papers cited thirty times: the floor is let down to five)
        if len(data.get('results', [])) < PER_TOPIC: data = search_with(5)
        kept = 0
        for w in data.get('results', []):
            if kept >= PER_TOPIC: break
            doi = (w.get('doi') or '').replace('https://doi.org/', '')
            title = w.get('display_name') or ''
            if not doi or not title or len(title) < 12: continue
            if doi in seen:
                library[seen[doi]]['topics'].append(search)
                if system not in library[seen[doi]]['systems']: library[seen[doi]]['systems'].append(system)
                kept += 1
                continue
            src = ((w.get('primary_location') or {}).get('source') or {})
            oa = w.get('best_oa_location') or {}
            lic = (oa.get('license') or '').lower()
            authors = [a['author']['display_name'] for a in (w.get('authorships') or [])[:6] if a.get('author')]
            rec = {
                'doi': doi, 'title': title, 'authors': authors, 'more_authors': max(0, len(w.get('authorships') or []) - 6),
                'year': w.get('publication_year'), 'journal': src.get('display_name') or '', 'kind': w.get('type'),
                'cited_by': w.get('cited_by_count', 0), 'match': match(title, search), 'field': field, 'topics': [search], 'systems': [system],
                'free_to_read': bool((w.get('open_access') or {}).get('is_oa')), 'free_url': oa.get('landing_page_url') or oa.get('pdf_url') or '',
                'licence': lic or None, 'openalex': w.get('id'),
                'discipline': (((w.get('primary_topic') or {}).get('field') or {}).get('display_name')) or '',
            }
            if lic in OPEN:
                a = abstract(w.get('abstract_inverted_index'))
                if a: rec['abstract'] = a[:2400]
            seen[doi] = len(library); library.append(rec); kept += 1
        print(f'{n + 1:3}/{len(rows)} {kept:2} {search}', file=sys.stderr)
        time.sleep(0.15)
    out = {
        'made': time.strftime('%Y-%m-%d'), 'source': 'OpenAlex (https://openalex.org): peer-reviewed journal articles and reviews, best match first, cited 30 times or more (5 for narrow topics), health sciences left out',
        'count': len(library), 'topics': len(rows), 'works': library,
    }
    (ROOT / 'docs/science/library.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print(f'{len(library)} works', file=sys.stderr)

main()
