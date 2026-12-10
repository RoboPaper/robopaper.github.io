import { describe, expect, it, vi } from 'vitest';
import { confirmedArxivMetadata, importArxivPaper, MAX_ARXIV_BATCH, parseArxivBatch } from '../src/services/arxivImport';
import { blankEditable } from '../src/services/model';
import type { Editable, Library } from '../src/services/model';
import type { Change } from '../src/services/github';
import { fixtureLibrary } from './fixtures/library';

const metadata:Editable={...blankEditable,title:'Batch test paper',arxiv_id:'2401.00001',arxiv_version:2,category_ids:['world']};
function harness(source:Library=fixtureLibrary) {
  let stored=structuredClone(source);
  const importJob=vi.fn(async (_stage:string,payload:Record<string,string>)=>{
    const editable=JSON.parse(payload.metadata) as Editable;
    const existing=stored.papers.find(paper=>paper.arxiv_id===editable.arxiv_id);
    const paper={...structuredClone(fixtureLibrary.papers[0]),...editable,id:existing?.id ?? 'batch-paper',
      category_ids:existing?.category_ids ?? editable.category_ids,pdf:{...fixtureLibrary.papers[0].pdf,path:'pdfs/batch.pdf',sha256:'f'.repeat(64)}};
    stored.papers=[...stored.papers.filter(item=>item.id!==paper.id),paper];
    return {paper_id:paper.id,commit:'c'.repeat(40)};
  });
  const commit=vi.fn(async (_message:string,change:Change)=>{stored=change(structuredClone(stored)).library;return structuredClone(stored);});
  const api={snapshot:vi.fn(async()=>({head:'a'.repeat(40),library:structuredClone(stored)})),
    importJob:importJob as Parameters<typeof importArxivPaper>[0]['importJob'],commit,lifetime:new AbortController()};
  return {api,importJob,commit,read:()=>stored};
}

describe('Batch arXiv import',()=>{
  it('parses newline-separated links and isolates invalid and duplicate lines',()=>{
    const rows=parseArxivBatch(' \r\n https://arxiv.org/abs/2401.00001v2\r\n2401.00002\nhttps://example.com/2401.00003\n2401.00001v3\n');
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatchObject({line:2,id:'2401.00001',canonical:'2401.00001v2'});
    expect(rows[1].canonical).toBe('2401.00002');
    expect(rows[2].error).toBeTruthy();
    expect(rows[3].error).toMatch(/Duplicate/);
    expect(parseArxivBatch('  \n')).toEqual([]);
  });
  it('bounds the number of workflow submissions before any request',()=>{
    expect(()=>parseArxivBatch(Array.from({length:MAX_ARXIV_BATCH+1},(_,i)=>`2401.${String(i).padStart(5,'0')}`).join('\n'))).toThrow(/20 papers/);
  });
  it('rejects preview responses for a different ID or version',()=>{
    const source=parseArxivBatch('2401.00001v2')[0];
    expect(confirmedArxivMetadata(source,metadata)).toEqual(metadata);
    expect(()=>confirmedArxivMetadata(source,{...metadata,arxiv_id:'2401.00002'})).toThrow(/requested paper version/);
    expect(()=>confirmedArxivMetadata(source,{...metadata,arxiv_version:1})).toThrow(/requested paper version/);
  });
  it('imports a confirmed version with its individually selected collections',async()=>{
    const h=harness();
    const result=await importArxivPaper(h.api,metadata,()=>{});
    expect(h.importJob).toHaveBeenCalledOnce();
    expect(JSON.parse(h.importJob.mock.calls[0][1].metadata).category_ids).toEqual(['world']);
    expect(result.library.papers.find(paper=>paper.id===result.paperId)?.category_ids).toEqual(['world']);
    expect(h.commit).not.toHaveBeenCalled();
  });
  it('updates collections on existing versions while preserving notes and progress',async()=>{
    const library=structuredClone(fixtureLibrary);
    Object.assign(library.papers[0],{arxiv_id:metadata.arxiv_id,arxiv_version:2,notes:'Keep this note',reading_progress:{page:4,zoom:'page-fit'}});
    const h=harness(library);
    const result=await importArxivPaper(h.api,metadata,()=>{});
    expect(h.importJob).not.toHaveBeenCalled();
    expect(result.library.papers[0]).toMatchObject({category_ids:['world'],notes:'Keep this note',reading_progress:{page:4,zoom:'page-fit'}});
  });
  it('retries a failed collection assignment without dispatching another PDF import',async()=>{
    const library=structuredClone(fixtureLibrary);
    Object.assign(library.papers[0],{arxiv_id:metadata.arxiv_id,arxiv_version:1});
    const h=harness(library);
    h.commit.mockRejectedValueOnce(new Error('Temporary write failure'));
    await expect(importArxivPaper(h.api,metadata,()=>{})).rejects.toThrow(/Temporary/);
    await importArxivPaper(h.api,metadata,()=>{});
    expect(h.importJob).toHaveBeenCalledOnce();
    expect(h.read().papers.find(paper=>paper.arxiv_id===metadata.arxiv_id)?.category_ids).toEqual(['world']);
  });
  it('rejects newer existing versions and deleted collections before dispatching work',async()=>{
    const library=structuredClone(fixtureLibrary);
    Object.assign(library.papers[0],{arxiv_id:metadata.arxiv_id,arxiv_version:3});
    const h=harness(library);
    await expect(importArxivPaper(h.api,metadata,()=>{})).rejects.toThrow(/newer version/);
    await expect(importArxivPaper(h.api,{...metadata,category_ids:['missing']},()=>{})).rejects.toThrow(/no longer exists/);
    expect(h.importJob).not.toHaveBeenCalled();
  });
  it('keeps current remote collections when the user did not change the selection',async()=>{
    const library=structuredClone(fixtureLibrary);
    Object.assign(library.papers[0],{arxiv_id:metadata.arxiv_id,arxiv_version:2,category_ids:['dex']});
    const h=harness(library);
    const result=await importArxivPaper(h.api,metadata,()=>{},false);
    expect(result.library.papers[0].category_ids).toEqual(['dex']);
    expect(h.commit).not.toHaveBeenCalled();
    expect(h.importJob).not.toHaveBeenCalled();
  });
  it('does not accept an unverified workflow result',async()=>{
    const h=harness();
    h.importJob.mockResolvedValueOnce({paper_id:'missing',commit:'not-a-sha'});
    await expect(importArxivPaper(h.api,metadata,()=>{})).rejects.toThrow(/could not be verified/);
    expect(h.commit).not.toHaveBeenCalled();
  });
});
