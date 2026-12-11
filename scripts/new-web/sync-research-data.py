"""Curated, bounded OpenAlex sync. No personal workspace files are read."""
import datetime, difflib, itertools, json, os, re, time, urllib.parse, urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'research-data'
NOW=datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00','Z')
def norm(s): return re.sub(r'[^a-z0-9]','',s.lower())
def get(path,**params):
    if os.environ.get('OPENALEX_API_KEY'): params['api_key']=os.environ['OPENALEX_API_KEY']
    url='https://api.openalex.org/'+path+'?'+urllib.parse.urlencode(params)
    request=urllib.request.Request(url,headers={'User-Agent':'RoboPaper-New-Web/1.0 (public curated research metadata)'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request,timeout=40) as response: data=json.loads(response.read(8*1024*1024))
            time.sleep(.4)
            return data
        except Exception:
            if attempt==2: raise RuntimeError('OpenAlex request failed; existing snapshot retained.') from None
            time.sleep(2*(attempt+1))
def paper(w,topic):
    loc=w.get('best_oa_location') or {}
    pdf=loc.get('pdf_url'); pdf=pdf if pdf and pdf.startswith('https://') else None
    return {'id':w['id'],'title':w['display_name'],'year':w.get('publication_year') or 0,'venue':((w.get('primary_location') or {}).get('source') or {}).get('display_name',''),
      'authors':[{'id':a['author']['id'],'name':a['author']['display_name']} for a in w.get('authorships',[]) if a.get('author',{}).get('id')],
      'doi':w.get('doi') if (w.get('doi') or '').startswith('https://') else None,'topics':[topic],
      'references':w.get('referenced_works',[]),'pdfUrl':pdf,'source':w['id'],'updatedAt':NOW}
def sync():
    works={}; authors={}
    for seed in json.loads((OUT/'curated-researchers.json').read_text()):
        results=get('works',search=seed['search'],per_page=5)['results']
        candidates=[w for w in results if norm(seed['title']) in norm(w.get('display_name',''))]
        if not candidates: print('No verified work for:',seed['name']); continue
        w=max(candidates,key=lambda x:difflib.SequenceMatcher(None,norm(x['display_name']),norm(seed['search'])).ratio())
        matches=[a for a in w.get('authorships',[]) if norm(a.get('author',{}).get('display_name',''))==norm(seed['name'])]
        if len(matches)!=1: print('Ambiguous author; skipped:',seed['name']);continue
        a=get('authors/'+matches[0]['author']['id'].split('/')[-1])
        if norm(a['display_name'])!=norm(seed['name']): print('Identity mismatch; skipped:',seed['name']);continue
        works[w['id']]=paper(w,seed['topic'])
        recent=get('works',filter='author.id:'+a['id'].split('/')[-1],sort='publication_date:desc',per_page=3)['results']
        recent=[item for item in recent if any(entry.get('author',{}).get('id')==a['id'] for entry in item.get('authorships',[]))]
        for item in recent: works[item['id']]=paper(item,seed['topic'])
        institutions=a.get('last_known_institutions') or [x['institution'] for x in a.get('affiliations',[]) if x.get('institution') and max(x.get('years') or [0])>=datetime.date.today().year-3]
        authors[a['id']]={'id':a['id'],'name':a['display_name'],'institutions':list(dict.fromkeys(i['display_name'] for i in institutions)),
          'topics':[seed['topic']],'orcid':a.get('orcid'),'avatar':None,'works':list(dict.fromkeys([w['id']]+[x['id'] for x in recent]))[:4],
          'citations':a.get('cited_by_count',0),'worksCount':a.get('works_count',0),'source':a['id'],'updatedAt':NOW,'selectionReason':seed['reason']}
    if len(authors)<4: raise RuntimeError('Fewer than four researcher identities verified; existing snapshot retained.')
    paper_edges=[{'source':w['id'],'target':r,'type':'citation','provenance':w['source']} for w in works.values() for r in w['references'] if r in works and r!=w['id']]
    author_edges={}
    for w in works.values():
        for x,y in itertools.combinations(sorted(a['id'] for a in w['authors'] if a['id'] in authors),2):
            author_edges.setdefault((x,y),[]).append(w['id'])
    graph=[{'source':x,'target':y,'works':ids,'provenance':ids[0]} for (x,y),ids in author_edges.items()]
    from validate_research_data import validate
    data={'schemaVersion':1,'updatedAt':NOW,'papers':list(works.values()),'researchers':list(authors.values()),'paperEdges':paper_edges,'authorEdges':graph}
    validate(data)
    for name,key in [('papers','papers'),('researchers','researchers'),('paper_graph','paperEdges'),('author_graph','authorEdges')]:
        temp=OUT/(name+'.tmp');temp.write_text(json.dumps({'schemaVersion':1,'updatedAt':NOW,key:data[key]},ensure_ascii=False,indent=2)+'\n');temp.replace(OUT/(name+'.json'))
    print('Verified public snapshot:',len(works),'papers,',len(authors),'researchers')
if __name__=='__main__': sync()
