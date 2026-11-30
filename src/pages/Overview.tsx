import { ArrowDown, ArrowUp, BookOpen, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, FileText, Folder, FolderTree, LayoutList, Plus, Search, SlidersHorizontal, Star, Tag as TagIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { PointerEvent } from 'react';
import { usePref } from '../app/preferences';
import { useWorkspace } from '../app/workspace';
import { categoryHue, Explorer, scopePapers, withinCategory } from '../components/Explorer';
import { PaperRating, StatusPill, TagPill, statusLabel } from '../components/Controls';
import { statuses } from '../services/model';
import type { Category, Paper } from '../services/model';

const columns = ['Title', 'Category', 'Tags', 'Year / venue', 'Importance', 'Status', 'Actions'] as const;
type Column = typeof columns[number];
const startingWidths: Record<Column, number> = { Title: 300, Category: 156, Tags: 150, 'Year / venue': 125, Importance: 120, Status: 112, Actions: 75 };

export default function Overview() {
  const w = useWorkspace();
  const [view, setView] = usePref<'table' | 'folders'>('overview-view', 'table');
  const [compact, setCompact] = usePref('compact', false);
  const [hidden, setHidden] = usePref<Column[]>('columns-hidden', []);
  const [widths, setWidths] = usePref('columns-widths', startingWidths);
  const [criteria, setCriteria] = useState<Record<string, string>>({ q: '', category: '', importance: '', status: '' });
  const [sort, setSort] = useState({ key: 'Added', reverse: true });
  const [page, setPage] = useState(0);
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [folders, setFolders] = useState<Record<string, boolean>>({});
  const { papers, categories, tags } = w.library;
  const visibleColumns = columns.filter(c => !hidden.includes(c));
  const tagMap = useMemo(() => new Map(tags.map(t => [t.id, t])), [tags]);
  const catMap = useMemo(() => new Map(categories.map(c => [c.id, c])), [categories]);
  const counts = [
    ['Total papers', papers.length, FileText, 'all'],
    ['Unread', papers.filter(p => p.status === 'unread').length, BookOpen, 'unread'],
    ['Reading', papers.filter(p => p.status === 'reading').length, LayoutList, 'reading'],
    ['Completed', papers.filter(p => p.status === 'completed').length, CheckCircle2, 'completed'],
    ['Important', papers.filter(p => p.importance >= 4).length, Star, 'important'],
  ] as const;
  const set = (key: string, value: string) => setCriteria(old => ({ ...old, [key]: value }));
  const categoryFilter = criteria.category ? withinCategory(categories, criteria.category) : null;
  const catalogue = scopePapers(w.search(criteria.q), w.scope, categories).filter(p =>
    (!categoryFilter || p.category_ids.some(id => categoryFilter.has(id))) &&
    (!w.tag || p.tag_ids.includes(w.tag)) &&
    (!criteria.status || p.status === criteria.status) &&
    (!criteria.importance || (criteria.importance === '4+' ? p.importance >= 4 : p.importance === Number(criteria.importance))));
  const field = (paper: Paper, key: string) => ({
    Title: paper.title, Category: catMap.get(paper.category_ids[0])?.name, Tags: tagMap.get(paper.tag_ids[0])?.name,
    'Year / venue': paper.year, Importance: paper.importance, Status: paper.status, Added: paper.created_at,
    Read: paper.last_read_at,
  })[key];
  if (w.scope !== 'read' || sort.key !== 'Added') catalogue.sort((a, b) => {
    const av = field(a, sort.key);
    const bv = field(b, sort.key);
    const diff = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av ?? '').localeCompare(String(bv ?? ''));
    return (sort.reverse ? -diff : diff) || a.title.localeCompare(b.title);
  });
  const pageSize = compact ? 35 : 20;
  const pages = Math.max(1, Math.ceil(catalogue.length / pageSize));
  const activePage = Math.min(page, pages - 1);
  const items = catalogue.slice(activePage * pageSize, (activePage + 1) * pageSize);
  const selectedVisible = [...selection].filter(id => papers.some(p => p.id === id));
  useEffect(() => { setPage(0); }, [criteria, sort, view, w.scope, w.tag]);

  function toggleSort(key: string) {
    setSort(current => ({ key, reverse: current.key === key ? !current.reverse : key === 'Added' || key === 'Read' }));
  }
  function resize(e: PointerEvent<HTMLButtonElement>, column: Column) {
    const origin = e.clientX;
    const width = widths[column];
    e.currentTarget.setPointerCapture(e.pointerId);
    const node = e.currentTarget;
    const move = (event: globalThis.PointerEvent) => setWidths({ ...widths, [column]: Math.max(70, width + event.clientX - origin) });
    const stop = () => { node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', stop); node.removeEventListener('pointercancel', stop); };
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', stop);
    node.addEventListener('pointercancel', stop);
  }
  const paperName = (p: Paper) => <button className="paper-title" onClick={() => w.open(p.id)} title={p.title}
    draggable={Boolean(w.client)} onDragStart={event => event.dataTransfer.setData('application/x-robopaper', p.id)}>
    <span className="paper-glyph"><FileText size={18} /></span><span><strong>{p.short_title || p.title}</strong>{!compact && <small>{p.authors.join(', ') || 'Author unavailable'}</small>}</span>
  </button>;
  const paperTags = (p: Paper) => <div className="tag-list">{p.tag_ids.map(id => {
    const tag = tagMap.get(id);
    return tag && <TagPill tag={tag} key={id} onClick={() => w.setTag(w.tag === id ? '' : id)} />;
  })}</div>;
  function cell(p: Paper, c: Column) {
    if (c === 'Title') return paperName(p);
    if (c === 'Tags') return paperTags(p);
    if (c === 'Importance') return <PaperRating paper={p} />;
    if (c === 'Status') return <StatusPill status={p.status} />;
    if (c === 'Year / venue') return <div className="year"><strong>{p.year ?? '—'}</strong>{!compact && <small title={p.venue}>{p.venue || '—'}</small>}</div>;
    if (c === 'Actions') return <button className="subtle small" onClick={() => w.client ? w.setDialog({ type: 'edit', paper: p }) : w.open(p.id)}>{w.client ? 'Edit' : 'Open'}</button>;
    return <div className="paper-categories">{p.category_ids.map(id => {
      const c = catMap.get(id);
      return c && <button className="category-chip" title={c.name} key={id} onClick={() => w.setScope(`category:${id}`)}><i className={`hue ${categoryHue(c)}`} />{c.name}</button>;
    })}</div>;
  }
  function renderFolder(cat: Category) {
    const related = withinCategory(categories, cat.id);
    const total = catalogue.filter(p => p.category_ids.some(id => related.has(id))).length;
    if (!total && (w.scope !== 'all' || criteria.q || criteria.category || criteria.status || criteria.importance || w.tag)) return null;
    const opened = folders[cat.id] ?? true;
    return <div className="folder-node" key={cat.id}>
      <button className="folder-title" onClick={() => setFolders({ ...folders, [cat.id]: !opened })} aria-expanded={opened}>
        {opened ? <ChevronDown size={15} /> : <ChevronRight size={15} />}<Folder className={`hue ${categoryHue(cat)}`} size={17} />{cat.name}<span>{total}</span></button>
      {opened && <div className="folder-content">
        {catalogue.filter(p => p.category_ids.includes(cat.id)).map(p => <div className="folder-paper" key={p.id}>{paperName(p)}{paperTags(p)}<PaperRating paper={p} /><StatusPill status={p.status} /></div>)}
        {categories.filter(c => c.parent_id === cat.id).sort((a, b) => a.order - b.order).map(renderFolder)}
      </div>}
    </div>;
  }

  return <div className="overview-layout">
    <Explorer />
    <main className={`overview ${compact ? 'compact' : ''}`} id="main">
      <div className="workspace-heading"><div><div className="eyebrow">Research workspace</div><h1>Paper library</h1><p>Organize, find and read your research in one place.</p></div>
        <button className="primary" onClick={w.add}><Plus size={17} /> Add paper</button></div>
      <div className="metrics" aria-label="Library statistics">{counts.map(([label, total, Icon, key]) => <button key={key} className="metric" onClick={() => {
        w.setScope(key === 'important' ? key : 'all');
        set('status', key === 'all' || key === 'important' ? '' : key);
      }}><span className={`metric-icon metric-${key}`}><Icon size={17} /></span><span><strong>{total}</strong><small>{label}</small></span></button>)}</div>
      <div className="library-heading"><div><h2>{w.scope === 'all' ? 'All papers' : w.scope === 'important' ? 'Important papers' : w.scope === 'inbox' ? 'Inbox' :
        w.scope === 'read' ? 'Recently read' : w.scope === 'added' ? 'Recently added' : catMap.get(w.scope.slice(9))?.name ?? 'Category'}</h2><span>{catalogue.length}</span></div>
        <div className="segmented" aria-label="View mode"><button className={view === 'table' ? 'on' : ''} onClick={() => setView('table')} aria-pressed={view === 'table'}><LayoutList size={16} />Table</button><button className={view === 'folders' ? 'on' : ''} aria-pressed={view === 'folders'} onClick={() => setView('folders')}><FolderTree size={16} />Folders</button></div></div>
      <div className="filterbar">
        <label className="inline-search"><Search size={16} /><input type="search" aria-label="Search library" placeholder="Search papers…" value={criteria.q} onChange={e => set('q', e.target.value)} /></label>
        <select aria-label="Category filter" value={criteria.category} onChange={e => set('category', e.target.value)}><option value="">Category</option>{categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select>
        <select aria-label="Tag filter" value={w.tag} onChange={e => w.setTag(e.target.value)}><option value="">Tags</option>{tags.map(t => <option value={t.id} key={t.id}>{t.name}</option>)}</select>
        <select aria-label="Importance filter" value={criteria.importance} onChange={e => set('importance', e.target.value)}><option value="">Importance</option><option value="4+">4 stars and up</option>{[0,1,2,3,4,5].map(n => <option value={n} key={n}>{n} stars</option>)}</select>
        <select aria-label="Reading status filter" value={criteria.status} onChange={e => set('status', e.target.value)}><option value="">Status</option>{statuses.map(s => <option key={s} value={s}>{statusLabel[s]}</option>)}</select>
        <select aria-label="Sort papers" value={sort.key + (sort.reverse ? ':desc' : ':asc')} onChange={e => {
          const [key, direction] = e.target.value.split(':');
          setSort({key, reverse: direction === 'desc'});
        }}>{[...columns.filter(c => c !== 'Actions'), 'Added', 'Read'].flatMap(c => [<option key={c + 'd'} value={c + ':desc'}>{c === 'Added' ? 'Newest added' : c + ' ↓'}</option>, <option key={c + 'a'} value={c + ':asc'}>{c === 'Added' ? 'Oldest added' : c + ' ↑'}</option>])}</select>
        <details className="dropdown"><summary aria-label="Table display options"><SlidersHorizontal size={16} /></summary><div className="dropdown-panel">
          <label><input type="checkbox" checked={compact} onChange={e => setCompact(e.target.checked)} /> Compact rows</label>
          {columns.filter(c => c !== 'Title').map(c => <label key={c}><input type="checkbox" checked={!hidden.includes(c)} onChange={e => setHidden(e.target.checked ? hidden.filter(h => h !== c) : [...hidden, c])} /> {c}</label>)}
        </div></details>
      </div>
      {selectedVisible.length > 0 && w.client && <div className="batch-bar"><span>{selectedVisible.length} selected</span><button className="subtle" onClick={() => w.setDialog({ type: 'batch', ids: selectedVisible })}>Batch edit</button><button className="subtle" onClick={() => setSelection(new Set())}>Clear selection</button></div>}
      {view === 'table' ? <div className="table-frame">
        <div className="table-scroll"><table className="papers-table"><colgroup><col style={{ width: 41 }} />{visibleColumns.map(c => <col key={c} style={{ width: widths[c] }} />)}</colgroup>
          <thead><tr><th><input type="checkbox" aria-label="Select page" disabled={!w.client || !items.length} checked={Boolean(items.length && items.every(p => selection.has(p.id)))}
            onChange={e => setSelection(new Set(e.target.checked ? [...selection, ...items.map(p => p.id)] : [...selection].filter(id => !items.some(p => p.id === id))))} /></th>
            {visibleColumns.map(c => <th key={c} aria-sort={sort.key === c ? sort.reverse ? 'descending' : 'ascending' : undefined}>
              {c === 'Actions' ? c : <button className="sort-header" onClick={() => toggleSort(c)}>{c}{sort.key === c && (sort.reverse ? <ArrowDown size={13} /> : <ArrowUp size={13} />)}</button>}
              <button className="column-grip" aria-label={`Resize ${c} column`} onPointerDown={e => resize(e, c)}
                onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setWidths({ ...widths, [c]: Math.max(70, widths[c] + (e.key === 'ArrowRight' ? 12 : -12)) }); } }} />
            </th>)}</tr></thead>
          <tbody>{items.map(p => <tr key={p.id}><td><input aria-label={`Select ${p.title}`} type="checkbox" disabled={!w.client} checked={selection.has(p.id)} onChange={e => {
            const next = new Set(selection);
            if (e.target.checked) next.add(p.id); else next.delete(p.id);
            setSelection(next);
          }} /></td>{visibleColumns.map(c => <td key={c}>{cell(p, c)}</td>)}</tr>)}</tbody>
        </table></div>
        {!items.length && <div className="empty"><FileText size={25} /><h3>{papers.length ? 'No matching papers' : 'Your library is empty'}</h3><p>{papers.length ? 'Adjust the search or filters.' : 'Add a PDF or import a paper from arXiv.'}</p>{!papers.length && <button className="primary" onClick={w.add}>{w.client ? 'Add paper' : 'Connect GitHub'}</button>}</div>}
        <footer className="table-footer"><span>{catalogue.length ? `${activePage * pageSize + 1}–${Math.min((activePage + 1) * pageSize, catalogue.length)} of ${catalogue.length} papers` : '0 papers'}</span><div><button className="icon-button" aria-label="Previous library page" disabled={!activePage} onClick={() => setPage(activePage - 1)}><ChevronLeft size={17} /></button><span>{activePage + 1} / {pages}</span><button className="icon-button" aria-label="Next library page" disabled={activePage + 1 === pages} onClick={() => setPage(activePage + 1)}><ChevronRight size={17} /></button></div></footer>
      </div> : <div className="folder-frame">
        <div className="folder-actions"><button className="subtle" onClick={() => setFolders(Object.fromEntries(categories.map(c => [c.id, true])))}>Expand all</button><button className="subtle" onClick={() => setFolders(Object.fromEntries(categories.map(c => [c.id, false])))}>Collapse all</button></div>
        {categories.filter(c => !c.parent_id).sort((a, b) => a.order - b.order).map(renderFolder)}
        {catalogue.filter(p => !p.category_ids.length).map(p => <div className="folder-paper" key={p.id}>{paperName(p)}{paperTags(p)}<PaperRating paper={p} /><StatusPill status={p.status} /></div>)}
        {!catalogue.length && <div className="empty"><TagIcon size={24} /><h3>No papers in this view</h3></div>}
      </div>}
      <footer className="workspace-footer"><span>RoboPaper · Personal Research Workspace</span><span>{w.isDemo ? 'Sample data' : w.client ? 'Private GitHub library' : 'Disconnected'}</span></footer>
    </main>
  </div>;
}
