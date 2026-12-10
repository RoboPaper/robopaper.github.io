import type { GitHub } from './github';
import { editableSchema, now, parseArxiv } from './model';
import type { Editable } from './model';

export const MAX_ARXIV_BATCH = 20;
export type ArxivSource = { source: string; line: number; id?: string; version?: number | null; canonical?: string; error?: string };

export function parseArxivBatch(value: string): ArxivSource[] {
  const sources = value.split(/\r?\n/).map((source, index) => ({source:source.trim(),line:index+1})).filter(item => item.source);
  if (sources.length > MAX_ARXIV_BATCH) throw new Error(`Import up to ${MAX_ARXIV_BATCH} papers at a time.`);
  const seen = new Set<string>();
  return sources.map(item => {
    try {
      const {id,version} = parseArxiv(item.source);
      const key = id.toLowerCase();
      if (seen.has(key)) throw new Error('Duplicate paper. Keep one link or version per paper.');
      seen.add(key);
      return {...item,id,version,canonical:id+(version ? 'v'+version : '')};
    } catch (error) {
      return {...item,error:error instanceof Error ? error.message : 'Invalid arXiv link.'};
    }
  });
}

export function confirmedArxivMetadata(source: ArxivSource, value: unknown) {
  const metadata = editableSchema.parse(value);
  if (!metadata.arxiv_version || metadata.arxiv_id?.toLowerCase() !== source.id?.toLowerCase() ||
      (source.version && source.version !== metadata.arxiv_version)) throw new Error('arXiv did not return the requested paper version.');
  return metadata;
}

type ImportAPI = Pick<GitHub, 'snapshot' | 'importJob' | 'commit' | 'lifetime'>;

/** Each retry re-reads the library: a lost response must not create a second import. */
export async function importArxivPaper(api: ImportAPI, metadata: Editable, status: (value: string) => void, assignCollections = true) {
  metadata = editableSchema.parse(metadata);
  if (!metadata.arxiv_id || !metadata.arxiv_version) throw new Error('Fetch and confirm arXiv metadata first.');
  let {library} = await api.snapshot();
  let paper = library.papers.find(item => item.arxiv_id?.toLowerCase() === metadata.arxiv_id!.toLowerCase());
  if ((assignCollections || !paper) && metadata.category_ids.some(id => !library.categories.some(category => category.id===id))) throw new Error('A selected collection no longer exists. Choose collections again.');
  if (paper && (paper.arxiv_version ?? 0) > metadata.arxiv_version) throw new Error('The library already contains a newer version. Fetch metadata again.');
  if (!paper || (paper.arxiv_version ?? 0) < metadata.arxiv_version) {
    const result = await api.importJob<{paper_id:string;commit:string}>('import', {
      arxiv_id:`${metadata.arxiv_id}v${metadata.arxiv_version}`, metadata:JSON.stringify(metadata),new_tags:'[]',
    }, status, api.lifetime.signal);
    ({library} = await api.snapshot());
    paper = library.papers.find(item => item.id === result.paper_id && item.arxiv_id?.toLowerCase() === metadata.arxiv_id!.toLowerCase());
    if (!paper || paper.arxiv_version !== metadata.arxiv_version || paper.pdf.size_bytes <= 0 || !/^[a-f0-9]{40}$/.test(result.commit)) {
      throw new Error('The imported version could not be verified in the index. Refresh or retry.');
    }
  }
  const paperId = paper.id;
  if (assignCollections && JSON.stringify(paper.category_ids) !== JSON.stringify(metadata.category_ids)) {
    status('Assigning collections…');
    library = await api.commit('Assign imported paper collections', fresh => {
      const current = fresh.papers.find(item => item.id === paperId);
      if (!current || current.arxiv_version !== metadata.arxiv_version) throw new Error('The paper changed. Fetch metadata again.');
      current.category_ids = [...metadata.category_ids];
      current.updated_at = now();
      return {library:fresh};
    });
  }
  return {library,paperId};
}
