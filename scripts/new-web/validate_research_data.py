"""Validate public-only graph relations and provenance before publication."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]/'research-data'
def validate(data):
    from jsonschema import Draft202012Validator,FormatChecker
    Draft202012Validator(json.loads((ROOT/'schema.json').read_text()),format_checker=FormatChecker()).validate(data)
    papers={p['id']:p for p in data['papers']};authors={a['id']:a for a in data['researchers']}
    assert len(papers)==len(data['papers']) and len(authors)==len(data['researchers']), 'Duplicate public IDs'
    for a in authors.values():
        assert all(w in papers for w in a['works']), 'Unknown representative work'
        assert all(any(x['id']==a['id'] for x in papers[w]['authors']) for w in a['works']), 'Unverified authorship'
    for e in data['paperEdges']: assert e['source'] in papers and e['target'] in papers and e['target'] in papers[e['source']]['references'] and e['source']==e['provenance'], 'Unverified citation'
    for e in data['authorEdges']:
        assert e['source'] in authors and e['target'] in authors and e['source']!=e['target'] and e['provenance'] in e['works'], 'Unknown author'
        for w in e['works']: assert {e['source'],e['target']}<={a['id'] for a in papers[w]['authors']}, 'Unverified collaboration'
def load():
    data={'schemaVersion':1,'updatedAt':None}
    for file in ('papers','researchers','paper_graph','author_graph'): data.update(json.loads((ROOT/(file+'.json')).read_text()))
    return data
if __name__=='__main__': validate(load()); print('Public metadata schema and graph provenance validated.')
