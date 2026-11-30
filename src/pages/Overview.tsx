import { ArrowDown, ArrowUp, BookOpen, CheckCircle2, ChevronDown, ChevronRight, FileText, Folder, FolderTree, LayoutList, Plus, Search, SlidersHorizontal, Star, Tag as TagIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { flexRender, functionalUpdate, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, getSortedRowModel, useReactTable } from '@tanstack/react-table';
import type { ColumnDef, ColumnFiltersState, RowSelectionState, SortingState } from '@tanstack/react-table';
import { Main } from '../components/layout/main';
import { Sidebar, SidebarContent } from '../components/ui/sidebar';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { DataTablePagination } from '../components/data-table/pagination';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuCheckboxItem } from '../components/ui/dropdown-menu';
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
  const [hidden, setHidden] = usePref<string[]>('columns-hidden', []);
  const [widths, setWidths] = usePref<Record<string, number>>('columns-widths', startingWidths);
  const [criteria, setCriteria] = useState<Record<string, string>>({ q: '', category: '', importance: '', status: '' });
  const [sorting, setSorting] = useState<SortingState>([{ id: 'Added', desc: true }]);
  const [page, setPage] = useState(0);
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [folders, setFolders] = usePref<Record<string, boolean>>('overview-folders', {});
  const { papers, categories, tags } = w.library;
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
  const data = useMemo(() => scopePapers(papers, w.scope, categories), [papers, w.scope, categories]);
  const queryMatches = useMemo(() => new Set(w.search(criteria.q).map(p => p.id)), [w.search, criteria.q]);
  const categoryFilter = useMemo(() => criteria.category ? withinCategory(categories, criteria.category) : null, [categories, criteria.category]);
  const filters: ColumnFiltersState = [
    { id: 'Category', value: criteria.category },
    { id: 'Tags', value: w.tag },
    { id: 'Importance', value: criteria.importance },
    { id: 'Status', value: criteria.status },
  ].filter(filter => filter.value);
  const sort = sorting[0] ?? { id: 'Added', desc: true };
  const activeSort = w.scope === 'read' && sort.id === 'Added' ? [{ id: 'Read', desc: true }] : sorting;
  const pageSize = compact ? 35 : 20;
  useEffect(() => { setPage(0); }, [criteria, sorting, view, w.scope, w.tag, compact]);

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
  const columnDefs: ColumnDef<Paper>[] = [
    { id: 'selection', size: 38, enableSorting: false, enableResizing: false, enableHiding: false,
      header: ({ table }) => <input type="checkbox" aria-label="Select page" disabled={!w.client || !table.getRowModel().rows.length}
        checked={table.getIsAllPageRowsSelected()} ref={node => { if (node) node.indeterminate = table.getIsSomePageRowsSelected(); }}
        onChange={table.getToggleAllPageRowsSelectedHandler()} />,
      cell: ({ row }) => <input type="checkbox" aria-label={`Select ${row.original.title}`} disabled={!w.client}
        checked={row.getIsSelected()} onChange={row.getToggleSelectedHandler()} /> },
    ...columns.map((id): ColumnDef<Paper> => ({
      id, header: id, size: startingWidths[id], minSize: 70, maxSize: 720, enableSorting: id !== 'Actions', enableHiding: id !== 'Title',
      accessorFn: paper => ({
        Title: paper.title, Category: catMap.get(paper.category_ids[0])?.name ?? '', Tags: tagMap.get(paper.tag_ids[0])?.name ?? '',
        'Year / venue': paper.year ?? 0, Importance: paper.importance, Status: paper.status, Actions: '',
      })[id],
      filterFn: (row, _, value) => {
        const paper = row.original;
        if (id === 'Category') return !categoryFilter || paper.category_ids.some(key => categoryFilter.has(key));
        if (id === 'Tags') return paper.tag_ids.includes(value);
        if (id === 'Importance') return value === '4+' ? paper.importance >= 4 : paper.importance === Number(value);
        return paper.status === value;
      },
      cell: ({ row }) => cell(row.original, id),
    })),
    { id: 'Added', accessorFn: paper => paper.created_at },
    { id: 'Read', accessorFn: paper => paper.last_read_at ?? '' },
  ];
  const table = useReactTable({
    data, columns: columnDefs, getRowId: row => row.id, enableRowSelection: Boolean(w.client), columnResizeMode: 'onEnd',
    state: {
      sorting: activeSort, pagination: { pageIndex: page, pageSize }, globalFilter: criteria.q, columnFilters: filters,
      rowSelection: selection, columnSizing: widths, columnVisibility: Object.fromEntries(['Added', 'Read', ...hidden].map(id => [id, false])),
    },
    onSortingChange: setSorting, onRowSelectionChange: setSelection,
    onColumnSizingChange: update => setWidths(functionalUpdate(update, widths)),
    onColumnVisibilityChange: update => {
      const visibility = functionalUpdate(update, table.getState().columnVisibility);
      setHidden(columns.filter(id => visibility[id] === false));
    },
    onPaginationChange: update => setPage(functionalUpdate(update, table.getState().pagination).pageIndex),
    getColumnCanGlobalFilter: column => column.id === 'Title',
    globalFilterFn: row => queryMatches.has(row.id),
    getCoreRowModel: getCoreRowModel(), getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(), getPaginationRowModel: getPaginationRowModel(),
  });
  const catalogue = table.getPrePaginationRowModel().rows.map(row => row.original);
  const items = table.getRowModel().rows;
  const pages = Math.max(1, table.getPageCount());
  const selectedVisible = table.getSelectedRowModel().rows.map(row => row.id);
  useEffect(() => { if (page >= pages) setPage(pages - 1); }, [page, pages]);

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
    <Sidebar><SidebarContent><Explorer /></SidebarContent></Sidebar>
    <Main fluid className={`overview ${compact ? 'compact' : ''}`} id="main">
      <div className="workspace-heading"><div><div className="eyebrow">Personal research workspace</div><h1>Paper library</h1></div>
        <Button className="primary" onClick={w.add}><Plus size={17} /> Add paper</Button></div>
      <div className="metrics" aria-label="Library statistics">{counts.map(([label, total, Icon, key]) => <button key={key} className="metric" onClick={() => {
        w.setScope(key === 'important' ? key : 'all');
        set('status', key === 'all' || key === 'important' ? '' : key);
      }}><span className={`metric-icon metric-${key}`}><Icon size={17} /></span><span><strong>{total}</strong><small>{label}</small></span></button>)}</div>
      <div className="library-heading"><div><h2>{w.scope === 'all' ? 'All papers' : w.scope === 'important' ? 'Important papers' : w.scope === 'inbox' ? 'Inbox' :
        w.scope === 'read' ? 'Recently read' : w.scope === 'added' ? 'Recently added' : catMap.get(w.scope.slice(9))?.name ?? 'Category'}</h2><span>{catalogue.length}</span></div>
        <div className="segmented" aria-label="View mode"><button className={view === 'table' ? 'on' : ''} onClick={() => setView('table')} aria-pressed={view === 'table'}><LayoutList size={16} />Table</button><button className={view === 'folders' ? 'on' : ''} aria-pressed={view === 'folders'} onClick={() => setView('folders')}><FolderTree size={16} />Folders</button></div></div>
      <div className="filterbar">
        <label className="inline-search"><Search size={16} /><Input type="search" aria-label="Search library" placeholder="Search papers…" value={criteria.q} onChange={e => set('q', e.target.value)} /></label>
        <select aria-label="Category filter" value={criteria.category} onChange={e => set('category', e.target.value)}><option value="">Category</option>{categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select>
        <select aria-label="Tag filter" value={w.tag} onChange={e => w.setTag(e.target.value)}><option value="">Tags</option>{tags.map(t => <option value={t.id} key={t.id}>{t.name}</option>)}</select>
        <select aria-label="Importance filter" value={criteria.importance} onChange={e => set('importance', e.target.value)}><option value="">Importance</option><option value="4+">4 stars and up</option>{[0,1,2,3,4,5].map(n => <option value={n} key={n}>{n} stars</option>)}</select>
        <select aria-label="Reading status filter" value={criteria.status} onChange={e => set('status', e.target.value)}><option value="">Status</option>{statuses.map(s => <option key={s} value={s}>{statusLabel[s]}</option>)}</select>
        <select aria-label="Sort papers" value={sort.id + (sort.desc ? ':desc' : ':asc')} onChange={e => {
          const [key, direction] = e.target.value.split(':');
          setSorting([{ id: key, desc: direction === 'desc' }]);
        }}>{[...columns.filter(c => c !== 'Actions'), 'Added', 'Read'].flatMap(c => [<option key={c + 'd'} value={c + ':desc'}>{c === 'Added' ? 'Newest added' : c + ' ↓'}</option>, <option key={c + 'a'} value={c + ':asc'}>{c === 'Added' ? 'Oldest added' : c + ' ↑'}</option>])}</select>
        <DropdownMenu>
          <DropdownMenuTrigger className="subtle icon-button" aria-label="Table display options"><SlidersHorizontal size={16} /></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuCheckboxItem checked={compact} onCheckedChange={setCompact}>Compact rows</DropdownMenuCheckboxItem>
            {columns.filter(id => id !== 'Title').map(id => <DropdownMenuCheckboxItem key={id}
              checked={table.getColumn(id)?.getIsVisible()} onCheckedChange={visible => table.getColumn(id)?.toggleVisibility(visible)}>{id}</DropdownMenuCheckboxItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {selectedVisible.length > 0 && w.client && <div className="batch-bar"><span>{selectedVisible.length} selected</span><button className="subtle" onClick={() => w.setDialog({ type: 'batch', ids: selectedVisible })}>Batch edit</button><button className="subtle" onClick={() => table.resetRowSelection(true)}>Clear selection</button></div>}
      {view === 'table' ? <div className="table-frame">
        <Table className="papers-table">
          <colgroup>{table.getVisibleLeafColumns().map(c => <col key={c.id} style={{ width: c.getSize() }} />)}</colgroup>
          <TableHeader>{table.getHeaderGroups().map(group => <TableRow key={group.id}>{group.headers.map(header => {
            const col = header.column;
            const direction = col.getIsSorted();
            return <TableHead key={header.id} aria-sort={direction ? direction === 'desc' ? 'descending' : 'ascending' : undefined}>
              {col.getCanSort() ? <button className="sort-header" onClick={col.getToggleSortingHandler()}>
                {flexRender(col.columnDef.header, header.getContext())}{direction && (direction === 'desc' ? <ArrowDown size={13} /> : <ArrowUp size={13} />)}
              </button> : flexRender(col.columnDef.header, header.getContext())}
              {col.getCanResize() && <button className="column-grip" aria-label={`Resize ${col.id} column`} onMouseDown={header.getResizeHandler()} onTouchStart={header.getResizeHandler()}
                onDoubleClick={() => col.resetSize()}
                onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault();
                  table.setColumnSizing(old => ({ ...old, [col.id]: Math.max(70, Math.min(720, col.getSize() + (e.key === 'ArrowRight' ? 12 : -12))) }));
                } }} />}
            </TableHead>;
          })}</TableRow>)}</TableHeader>
          <TableBody>{items.map(row => <TableRow key={row.id} data-state={row.getIsSelected() ? 'selected' : undefined}>
            {row.getVisibleCells().map(c => <TableCell key={c.id}>{flexRender(c.column.columnDef.cell, c.getContext())}</TableCell>)}
          </TableRow>)}</TableBody>
        </Table>
        {!items.length && <div className="empty"><FileText size={25} /><h3>{papers.length ? 'No matching papers' : 'Your library is empty'}</h3><p>{papers.length ? 'Adjust the search or filters.' : 'Add a PDF or import a paper from arXiv.'}</p>{!papers.length && <button className="primary" onClick={w.add}>{w.client ? 'Add paper' : 'Connect GitHub'}</button>}</div>}
        <DataTablePagination table={table} />
      </div> : <div className="folder-frame">
        <div className="folder-actions"><button className="subtle" onClick={() => setFolders(Object.fromEntries(categories.map(c => [c.id, true])))}>Expand all</button><button className="subtle" onClick={() => setFolders(Object.fromEntries(categories.map(c => [c.id, false])))}>Collapse all</button></div>
        {categories.filter(c => !c.parent_id).sort((a, b) => a.order - b.order).map(renderFolder)}
        {catalogue.filter(p => !p.category_ids.length).map(p => <div className="folder-paper" key={p.id}>{paperName(p)}{paperTags(p)}<PaperRating paper={p} /><StatusPill status={p.status} /></div>)}
        {!catalogue.length && <div className="empty"><TagIcon size={24} /><h3>No papers in this view</h3></div>}
      </div>}
      <footer className="workspace-footer"><span>RoboPaper · Personal Research Workspace</span><span>{w.isDemo ? 'Sample data' : w.client ? 'Private GitHub library' : 'Disconnected'}</span></footer>
    </Main>
  </div>;
}
