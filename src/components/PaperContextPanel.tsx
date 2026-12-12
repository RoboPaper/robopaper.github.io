import { BookOpen, ChevronRight, Folder, Info, PanelRightClose } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useWorkspace } from '@/app/workspace';
import type { Paper } from '@/services/model';
import type { OutlineEntry } from './PdfWorkspace';
import { readingProgress, savedPageCount } from './v1/reading';

type Props = {
  paper: Paper;
  page: number;
  pages: number;
  outline: OutlineEntry[];
  onDetails: () => void;
  onCollapse?: () => void;
  embedded?: boolean;
};

export default function PaperContextPanel({ paper, page, pages, outline, onDetails, onCollapse, embedded = false }: Props) {
  const w = useWorkspace();
  const [abstractOpen, setAbstractOpen] = useState(false);
  const tags = useMemo(() => paper.tag_ids.map(id => w.library.tags.find(tag => tag.id === id)).filter(Boolean), [paper.tag_ids, w.library.tags]);
  const categories = useMemo(() => paper.category_ids.map(id => w.library.categories.find(category => category.id === id)).filter(Boolean), [paper.category_ids, w.library.categories]);
  const category = categories[0];
  const total = pages || savedPageCount(paper);
  const current = total ? Math.min(page, total) : page;
  const percent = readingProgress(current, total);
  const abstract = paper.abstract?.trim();
  return <aside className={embedded ? 'v1-context-embedded' : 'glass-v1 v1-context-panel'} aria-label="Paper details" data-flat="true">
    <div className="v1-context-head">
      <h2>Paper details</h2>
      <div className="flex items-center gap-1">
        <button type="button" className="v1-tool-button" aria-label="Open full paper details" title="Open full details" onClick={onDetails}><Info /></button>
        {onCollapse && <button type="button" className="v1-tool-button" aria-label="Collapse paper details" title="Collapse details" onClick={onCollapse}><PanelRightClose /></button>}
      </div>
    </div>
    <div className="v1-context-scroll">
      <section className="v1-context-section">
        <p className="v1-context-label">Paper details</p>
        <h3 className="v1-context-title">{paper.title}</h3>
        <p className="v1-context-authors">{paper.authors.length ? paper.authors.join(', ') : 'Authors not set'}</p>
        <p className="v1-context-source">{[paper.year, paper.venue].filter(Boolean).join(' · ') || 'Publication details unavailable'}</p>
        {(paper.arxiv_id || paper.doi) && <p className="v1-context-source">
          {paper.arxiv_id && <span>arXiv:{paper.arxiv_id}{paper.arxiv_version ? `v${paper.arxiv_version}` : ''}</span>}
          {paper.arxiv_id && paper.doi && ' · '}
          {paper.doi && <span>DOI {paper.doi}</span>}
        </p>}
      </section>

      <section className="v1-context-section">
        <p className="v1-context-label">Abstract {abstract && <button type="button" onClick={() => setAbstractOpen(value => !value)}>{abstractOpen ? 'Show less' : 'Show more'}</button>}</p>
        {abstract ? <p className="v1-abstract" data-clamped={!abstractOpen ? 'true' : undefined}>{abstract}</p> : <p className="v1-outline-empty">No abstract available.</p>}
      </section>

      <section className="v1-context-section">
        <p className="v1-context-label">Paper outline <span>{outline.length ? `${outline.length} sections` : ''}</span></p>
        {outline.length ? <div className="v1-outline" role="navigation" aria-label="Paper outline">
          {outline.map(item => <button type="button" key={item.key} className="v1-outline-item" style={{ paddingInlineStart: 6 + item.depth * 12 }} onClick={item.activate} title={item.title}>
            <span className="truncate">{item.title}</span>{item.page && <small>{item.page}</small>}
          </button>)}
        </div> : <p className="v1-outline-empty">No outline in this PDF.</p>}
      </section>

      <section className="v1-context-section">
        <p className="v1-context-label">Research tags {w.client && <button type="button" onClick={onDetails}>Edit</button>}</p>
        {tags.length ? <div className="v1-tag-list">{tags.map(tag => tag && <button type="button" key={tag.id} className="v1-tag" onClick={() => { w.setTag(tag.id); w.setScope('all'); location.hash = '/library'; }}>{tag.name}</button>)}</div>
          : <p className="v1-outline-empty">No research tags yet.</p>}
      </section>

      <section className="v1-context-section">
        <p className="v1-context-label">Reading progress <span>{percent}%</span></p>
        <div className="v1-progress-block">
          <div className="v1-progress-numbers"><span><strong>{current}</strong>{total ? ` / ${total} pages` : ' page'}</span><span>{paper.last_read_at ? new Date(paper.last_read_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Not started'}</span></div>
          <div className="v1-progress" aria-hidden="true"><span style={{ width: percent + '%' }} /></div>
        </div>
      </section>

      {category && <section className="v1-context-section">
        <p className="v1-context-label">Related collection</p>
        <button type="button" className="v1-related" onClick={() => { w.setScope(`category:${category.id}`); w.setTag(''); location.hash = '/library'; }}>
          <Folder /><span>{category.name}</span><small>{w.library.papers.filter(p => p.category_ids.includes(category.id)).length} papers</small><ChevronRight className="size-3" />
        </button>
      </section>}

    </div>
  </aside>;
}

export function ContextEmpty() {
  return <div className="v1-context-scroll">
    <div className="v1-reader-empty"><BookOpen /><h2>No paper open</h2><p>Select a paper from the library to see its details, outline and reading progress.</p></div>
  </div>;
}
