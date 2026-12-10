import type { Page } from '@playwright/test';
import { fixtureLibrary } from './fixtures/library';
import { mockGitHub } from './mock-github';
import { editableSchema } from '../src/services/model';

/** In-memory workflow results; no real GitHub dispatches or private data writes. */
export async function mockArxivJobs(page:Page, options:{failImportOnce?:string;failPreviewOnce?:string;holdFirstImport?:boolean}={}) {
  const candidates=[1,2].map(index=>({...structuredClone(fixtureLibrary.papers[index-1]),id:`batch-${index}`,
    title:`Batch paper ${index}`,arxiv_id:`2401.0000${index}`,arxiv_version:2,category_ids:[],
    pdf:{...fixtureLibrary.papers[index-1].pdf,path:`pdfs/batch-${index}.pdf`}}));
  const {library}=await mockGitHub(page,{...structuredClone(fixtureLibrary),papers:[...fixtureLibrary.papers,...candidates]},{writable:true});
  const prepared=library.papers.slice(fixtureLibrary.papers.length);
  library.papers=library.papers.slice(0,fixtureLibrary.papers.length);
  const calls:{stage:string;id:string;categories?:string[]}[]=[];
  const jobs=new Map<number,{ok:boolean;value?:unknown;error?:string;hold?:boolean}>();
  const results=new Map<string,number>();
  let release=()=>{};
  const gate=new Promise<void>(resolve=>{release=resolve;});
  let started=()=>{};
  const firstImport=new Promise<void>(resolve=>{started=resolve;});
  let failedImport=false,failedPreview=false,importCount=0;
  const headers={'access-control-allow-origin':'*','content-type':'application/json'};
  const root='https://api.github.com/repos/RoboPaper/paper-library';
  await page.route(root+'/actions/**',async route=>{
    const request=route.request();
    if(request.method()==='POST') {
      const inputs=request.postDataJSON().inputs;
      const candidate=prepared.find(paper=>inputs.arxiv_id.replace(/v\d+$/,'')===paper.arxiv_id)!;
      const metadata=inputs.stage==='import'?JSON.parse(inputs.metadata):editableSchema.parse(candidate);
      calls.push({stage:inputs.stage,id:inputs.arxiv_id,...(inputs.stage==='import'?{categories:metadata.category_ids}:{})});
      const jobId=1000+calls.length;
      const fail=inputs.stage==='import'
        ? !failedImport && options.failImportOnce===candidate.arxiv_id
        : !failedPreview && options.failPreviewOnce===candidate.arxiv_id;
      if(fail) { if(inputs.stage==='import') failedImport=true;else failedPreview=true; }
      if(inputs.stage==='import') {
        importCount++;
        if(!fail) library.papers.push({...structuredClone(candidate),...metadata});
        started();
      }
      const hold=Boolean(options.holdFirstImport && inputs.stage==='import' && importCount===1);
      jobs.set(jobId,fail?{ok:false,error:'Temporary workflow failure'}:{ok:true,hold,value:inputs.stage==='preview'?metadata:{paper_id:candidate.id,commit:'c'.repeat(40)}});
      results.set(inputs.request_id,jobId);
      return route.fulfill({status:200,headers,body:JSON.stringify({workflow_run_id:jobId})});
    }
    const jobId=Number(new URL(request.url()).pathname.split('/').at(-1));
    const job=jobs.get(jobId)!;
    if(job.hold) await gate;
    return route.fulfill({status:200,headers,body:JSON.stringify({id:jobId,status:'completed',conclusion:job.ok?'success':'failure'})});
  });
  await page.route(root+'/contents/result.json?*',route=>{
    const requestId=new URL(route.request().url()).searchParams.get('ref')!.split('/').at(-1)!;
    return route.fulfill({status:200,headers,body:JSON.stringify(jobs.get(results.get(requestId)!))});
  });
  return {library,calls,firstImport,release};
}
