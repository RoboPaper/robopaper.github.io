import { ChevronRight, CloudDownload, Folder, FolderTree, Inbox, LayoutList, Star, X } from 'lucide-react';
import { startTransition, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  flexRender, functionalUpdate, getCoreRowModel, getFacetedRowModel, getFacetedUniqueValues,
  getFilteredRowModel, getPaginationRowModel, getSortedRowModel, useReactTable,
} from '@tanstack/react-table';
import type { ColumnDef, ColumnFiltersState, PaginationState, RowSelectionState, SortingState } from '@tanstack/react-table';
import { usePref } from '@/app/preferences';
import { useWorkspace } from '@/app/workspace';
import { PaperRating, StatusPill, TagPill, statusLabel } from '@/components/Controls';
import { scopePapers, withinCategory } from '@/components/Explorer';
import { PaperRowActions } from '@/components/PaperRowActions';
import { DataTableColumnHeader } from '@/components/data-table/column-header';
import { DataTablePagination } from '@/components/data-table/pagination';
import { DataTableFacetedFilter } from '@/components/data-table/faceted-filter';
import { DataTableToolbar } from '@/components/data-table/toolbar';
import type { Facet } from '@/components/data-table/toolbar';
import { Main } from '@/components/layout/main';
import { PageHeader } from '@/components/v1/PageHeader';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { sortCollections } from '@/services/libraryPresentation';
import { statuses } from '@/services/model';
import type { Category, Paper } from '@/services/model';

const paperColumns = ['Title', 'Year / venue', 'Status', 'Category', 'Tags', 'Importance', 'Actions'];
const widths = { selection: 38, Title: 320, Category: 128, Tags: 125, 'Year / venue': 112, Importance: 105, Status: 95, Actions: 42 };
const initialSort = [{ id: 'Added', desc: true }];

export default function Library() {
  const w = useWorkspace();
  const { papers, categories, tags } = w.library;
  const [view, setView] = usePref<'table' | 'folders'>('overview-view', 'table');
  const [hidden, setHidden] = usePref<string[]>('columns-hidden', ['Tags', 'Importance']);
  const [sizing, setSizing] = usePref<Record<string, number>>('columns-widths', {});
  const [compact, setCompact] = usePref('compact', false);
  const [folders, setFolders] = usePref<Record<string, boolean>>('overview-folders', {});
  const [filters, setFilters] = useState<ColumnFiltersState>([]);
  const [query, setQuery] = useState('');
  const deferredScope = useDeferredValue(w.scope);
  const deferredTag = useDeferredValue(w.tag);
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [pagination, setPagination] = useState<PaginationState>({pageIndex:0, pageSize:20});
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const [tableOverflow, setTableOverflow] = useState(false);

  const data = useMemo(() => scopePapers(papers, deferredScope, categories).filter(p => !deferredTag || p.tag_ids.includes(deferredTag)), [papers, deferredScope, categories, deferredTag]);
  const matched = useMemo(() => new Set(w.search(query).map(p => p.id)), [w.search, query]);
  const tagMap = useMemo(() => new Map(tags.map(t => [t.id, t])), [tags]);
  const catMap = useMemo(() => new Map(categories.map(c => [c.id, c])), [categories]);
  const descendants = useMemo(() => new Map(categories.map(c => [c.id, withinCategory(categories, c.id)])), [categories]);
  const stats = [
    ['Total Papers', papers.length, 'all'],
    ['Read', papers.filter(p => p.status === 'completed').length, 'completed'],
    ['In Progress', papers.filter(p => p.status === 'reading').length, 'reading'],
    ['To Read', papers.filter(p => p.status === 'unread').length, 'unread'],
  ] as const;
  // Collection and tag scope live in one place for the whole workspace (the
  // explorer and the library rail). Keeping duplicate table facets here made
  // the same two filters appear twice and let their states drift apart.
  const facets: Facet[] = [
    {columnId:'Importance', title:'Importance', options: [0,1,2,3,4,5,'4+'].map(value => ({value:String(value), label:value === 0 ? 'Unrated' : value + (value === 1 ? ' star' : ' stars')}))},
    {columnId:'Status', title:'Status', options: statuses.map(s => ({value:s, label:statusLabel[s]}))},
  ];

  const paperName = (paper: Paper) => <button type="button" className="paper-title block w-full min-w-0 py-0.5 text-start focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
    onClick={() => w.open(paper.id)} title={paper.title} draggable={Boolean(w.client)}
    onDragStart={event => event.dataTransfer.setData('application/x-robopaper', paper.id)}>
    <span className="block leading-snug font-medium whitespace-normal break-words hover:underline">{paper.short_title || paper.title}</span>
    {!compact && paper.authors.length > 0 && <span className="mt-1 block truncate text-xs leading-relaxed text-muted-foreground">{paper.authors.join(', ')}</span>}
  </button>;
  const paperTags = (paper: Paper) => <div className="flex flex-wrap gap-1">{paper.tag_ids.map(id => {
    const tag = tagMap.get(id);
    return tag && <TagPill tag={tag} key={id} onClick={() => w.setTag(w.tag === id ? '' : id)} />;
  })}</div>;
  const columnDefs: ColumnDef<Paper>[] = [
    {id:'selection', size:widths.selection, minSize:38, enableHiding:false, enableSorting:false, enableResizing:false,
      header: ({table}) => <Checkbox aria-label="Select page" disabled={!w.client || !table.getRowModel().rows.length}
        checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
        onCheckedChange={value => table.toggleAllPageRowsSelected(value === true)} />,
      cell: ({row}) => <Checkbox aria-label={`Select ${row.original.title}`} disabled={!row.getCanSelect()}
        checked={row.getIsSelected()} onCheckedChange={value => row.toggleSelected(value === true)} />},
    {id:'Title', size:widths.Title, enableHiding:false, accessorFn:p => p.title, cell:({row}) => paperName(row.original)},
    {id:'Year / venue', size:widths['Year / venue'], accessorFn:p => p.year,
      cell:({row}) => <div><div className="tabular-nums">{row.original.year ?? '—'}</div>
        {!compact && row.original.venue && <div title={row.original.venue} className="truncate text-xs text-muted-foreground">{row.original.venue}</div>}</div>},
    {id:'Status', size:widths.Status, accessorFn:p => p.status,
      filterFn:(row, id, values:string[]) => values.includes(row.getValue(id)), cell:({row}) => <StatusPill status={row.original.status} />},
    {id:'Category', size:widths.Category, accessorFn:p => catMap.get(p.category_ids[0])?.name ?? '',
      getUniqueValues:p => p.category_ids,
      filterFn:(row, _, ids:string[]) => ids.some(id => row.original.category_ids.some(key => descendants.get(id)?.has(key))),
      cell:({row}) => <div className="grid gap-0.5">{row.original.category_ids.map(id => {
        const category = catMap.get(id);
        return category && <button type="button" key={id} onClick={() => { w.setScope(`category:${id}`); w.setTag(''); }} title={category.name}
          className="truncate text-start text-xs text-muted-foreground hover:text-foreground hover:underline">{category.name}</button>;
      })}</div>},
    {id:'Tags', size:widths.Tags, accessorFn:p => tagMap.get(p.tag_ids[0])?.name ?? '', getUniqueValues:p => p.tag_ids,
      filterFn:(row, _, ids:string[]) => ids.some(id => row.original.tag_ids.includes(id)), cell:({row}) => paperTags(row.original)},
    {id:'Importance', size:widths.Importance, accessorFn:p => p.importance, getUniqueValues:p => [String(p.importance)],
      filterFn:(row, _, values:string[]) => values.some(v => v === '4+' ? row.original.importance >= 4 : row.original.importance === Number(v)),
      cell:({row}) => <PaperRating paper={row.original} />},
    {id:'Actions', size:widths.Actions, minSize:42, enableSorting:false, enableHiding:false, enableResizing:false, cell:({row}) => <PaperRowActions paper={row.original} />},
    {id:'Added', enableHiding:false, accessorFn:p => p.created_at},
    {id:'Read', enableHiding:false, accessorFn:p => p.last_read_at ?? ''},
  ];
  const table = useReactTable({
    data, columns:columnDefs, getRowId:row => row.id,
    defaultColumn:{minSize:85,maxSize:700}, enableRowSelection:Boolean(w.client), columnResizeMode:'onEnd',
    state:{globalFilter:query, columnFilters:filters, rowSelection:selection,
      sorting:deferredScope === 'read' && sorting[0]?.id === 'Added' ? [{id:'Read',desc:true}] : sorting,
      pagination, columnSizing:sizing, columnVisibility:Object.fromEntries(['Added','Read',...hidden].map(id => [id,false]))},
    onGlobalFilterChange:setQuery,
    onColumnFiltersChange: update => startTransition(() => setFilters(functionalUpdate(update, filters))),
    onRowSelectionChange:setSelection, onSortingChange:setSorting, onPaginationChange:setPagination,
    onColumnSizingChange:update => setSizing(functionalUpdate(update,sizing)),
    onColumnVisibilityChange:update => {
      const visibility = functionalUpdate(update,table.getState().columnVisibility);
      setHidden(paperColumns.filter(id => visibility[id] === false));
    },
    getColumnCanGlobalFilter:c => c.id === 'Title',
    globalFilterFn:row => matched.has(row.id),
    getCoreRowModel:getCoreRowModel(), getFilteredRowModel:getFilteredRowModel(),
    getSortedRowModel:getSortedRowModel(), getPaginationRowModel:getPaginationRowModel(),
    getFacetedRowModel:getFacetedRowModel(), getFacetedUniqueValues:getFacetedUniqueValues(),
  });
  const catalogue = table.getPrePaginationRowModel().rows.map(row => row.original);
  const selected = table.getSelectedRowModel().rows.map(row => row.id);
  const totalPages = Math.max(1, table.getPageCount());
  const resultCount = table.getFilteredRowModel().rows.length;
  const tagName = w.tag ? tagMap.get(w.tag)?.name ?? w.tag : '';
  const scopeName = w.scope.startsWith('category:') ? catMap.get(w.scope.slice(9))?.name ?? 'Collection' : ({ read: 'Recently read', important: 'Important', inbox: 'Inbox' } as Record<string,string>)[w.scope] ?? w.scope;
  const hasExternalFilters = w.scope !== 'all' || Boolean(w.tag);
  useEffect(() => setPagination(old => old.pageIndex < totalPages ? old : {...old,pageIndex:totalPages-1}), [totalPages]);
  useEffect(() => setPagination(old => old.pageIndex === 0 ? old : {...old,pageIndex:0}), [w.scope,w.tag,query,filters,sorting]);
  useEffect(() => {
    const element = tableScrollRef.current;
    if (!element) { setTableOverflow(false); return; }
    const update = () => setTableOverflow(element.scrollWidth > element.clientWidth + 1);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener('resize', update);
    return () => { observer.disconnect(); window.removeEventListener('resize', update); };
  }, [view, hidden, sizing, compact, papers.length]);
  function reset() { setFilters([]); setQuery(''); w.setTag(''); w.setScope('all'); }

  function folderPaper(paper: Paper) {
    return <div key={paper.id} className="folder-paper grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-t px-3 py-2 text-sm sm:grid-cols-[minmax(0,3fr)_minmax(0,1.15fr)_auto_auto]">
      {paperName(paper)}<div className="max-sm:row-start-2">{paperTags(paper)}</div><PaperRating paper={paper} /><StatusPill status={paper.status} />
    </div>;
  }

  function folder(category: Category) {
    const descendantsOfFolder = descendants.get(category.id)!;
    const count = catalogue.filter(p => p.category_ids.some(id => descendantsOfFolder.has(id))).length;
    if (!count && (w.scope !== 'all' || query || filters.length || w.tag)) return null;
    return <Collapsible key={category.id} open={folders[category.id] ?? true}
      onOpenChange={open => setFolders({...folders,[category.id]:open})} className="border-b last:border-b-0">
      <CollapsibleTrigger asChild>
        <Button variant="ghost" className="group h-9 w-full justify-start rounded-none px-3">
          <ChevronRight className="transition-transform group-data-[state=open]:rotate-90" /><Folder />{category.name}
          <span className="ms-auto tabular-nums text-muted-foreground">{count}</span>
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="ms-5 border-s">
        {catalogue.filter(p => p.category_ids.includes(category.id)).map(folderPaper)}
        {sortCollections(categories.filter(c => c.parent_id === category.id)).map(folder)}
      </CollapsibleContent>
    </Collapsible>;
  }

  return <Main id="main" tabIndex={-1} className="v1-page v1-library">
    <PageHeader title="Library" subtitle="Manage, filter and explore every paper in your research library." />
    <div className="v1-stat-bar" aria-label="Library statistics">{stats.map(([label, count, key]) => {
      const active = key === 'all' ? w.scope === 'all' && !filters.some(f => f.id === 'Status') : filters.some(f => f.id === 'Status' && Array.isArray(f.value) && f.value.includes(key));
      return <button type="button" className="v1-stat" key={key} data-active={active ? 'true' : undefined} aria-pressed={active} onClick={() => {
        w.setTag('');
        if (key === 'all') { w.setScope('all'); setFilters([]); }
        else { w.setScope('all'); setFilters([{ id: 'Status', value: [key] }]); }
      }}><span className="v1-stat-label">{label}</span><span className="v1-stat-value">{count}</span></button>;
    })}</div>
    <div className="v1-library-body">
      <Tabs value={view} onValueChange={value => setView(value as typeof view)} className="v1-library-main">
        <div className="v1-library-toolbar-row">
          <div className="flex items-center gap-2">
            <TabsList aria-label="View mode"><TabsTrigger value="table"><LayoutList />Table</TabsTrigger><TabsTrigger value="folders"><FolderTree />Folders</TabsTrigger></TabsList>
            {w.scope !== 'all' && <button type="button" className="v1-filter-chip" onClick={() => w.setScope('all')} aria-label={`Clear collection filter ${scopeName}`}>
              <span>{w.scope.startsWith('category:') ? 'Collection' : 'Scope'}: {scopeName}</span><X aria-hidden="true" />
            </button>}
            {w.tag && <button type="button" className="v1-filter-chip" onClick={() => w.setTag('')} aria-label={`Clear tag filter ${tagName}`}>
              <span>Tag: {tagName}</span><X aria-hidden="true" />
            </button>}
            {hasExternalFilters && <span className="v1-filter-count" aria-live="polite">{resultCount} {resultCount === 1 ? 'paper' : 'papers'}</span>}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="action-button action-button--sm" onClick={() => w.add('arxiv')}><CloudDownload aria-hidden="true" />Import arXiv</button>
            <button type="button" className="action-button action-button--sm" data-active={compact ? 'true' : undefined} aria-pressed={compact} onClick={() => setCompact(!compact)}>Compact</button>
          </div>
        </div>
        <DataTableToolbar table={table} filters={facets.filter(filter => filter.columnId !== 'Status')} tableView={view === 'table'} onReset={reset} showFacets externalFilters={hasExternalFilters} />
        <div className="v1-facets-mobile" aria-label="Filters">
          {facets.map(filter => <DataTableFacetedFilter key={filter.columnId} column={table.getColumn(filter.columnId)} title={filter.title} options={filter.options} />)}
          {(filters.length > 0 || hasExternalFilters) && <button type="button" className="action-button action-button--sm" onClick={reset}>Clear filters</button>}
        </div>
        {w.client && selected.length > 0 && <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>{selected.length} selected</span><Button variant="outline" size="sm" onClick={() => w.setDialog({type:'batch',ids:selected})}>Batch edit</Button>
          <Button variant="ghost" size="sm" onClick={() => setSelection({})}>Clear selection</Button>
        </div>}
        <TabsContent value="table" className="flex flex-col gap-3">
          <div className="surface-panel v1-library-panel" data-flat="true">
            <div ref={tableScrollRef} className="v1-table-scroll" data-overflow={tableOverflow ? 'true' : undefined} role="region" aria-label="Library papers table" tabIndex={0}>
            <Table className="table-fixed" style={{minWidth:table.getVisibleLeafColumns().reduce((sum,col) => sum + (col.id === 'Title' && !sizing.Title ? 255 : col.getSize()),0)}}>
              <colgroup>{table.getVisibleLeafColumns().map(col => <col key={col.id} style={{width:col.id === 'Title' && !sizing.Title ? undefined : col.getSize()}} />)}</colgroup>
              <TableHeader>{table.getHeaderGroups().map(group => <TableRow key={group.id}>
                {group.headers.map(header => <TableHead key={header.id} colSpan={header.colSpan} scope="col" className="relative"
                  aria-sort={header.column.getIsSorted() === 'asc' ? 'ascending' : header.column.getIsSorted() === 'desc' ? 'descending' : undefined}>
                  {header.column.id === 'selection' ? flexRender(header.column.columnDef.header,header.getContext()) : header.column.id === 'Actions' ? <span className="sr-only">Actions</span>
                    : <DataTableColumnHeader column={header.column} title={header.column.id === 'Title' ? 'Paper' : header.column.id === 'Category' ? 'Collection' : header.column.id === 'Year / venue' ? 'Year' : header.column.id} className="-ms-2" />}
                  {header.column.getCanResize() && <span role="presentation" title="Drag to resize column" onMouseDown={header.getResizeHandler()} onTouchStart={header.getResizeHandler()}
                    onDoubleClick={() => header.column.resetSize()} className="absolute inset-y-1 end-0 w-1 cursor-col-resize touch-none hover:bg-border" />}
                </TableHead>)}
              </TableRow>)}</TableHeader>
              <TableBody>{table.getRowModel().rows.length ? table.getRowModel().rows.map(row => <TableRow key={row.id} data-state={row.getIsSelected() && 'selected'}>
                {row.getVisibleCells().map(cell => <TableCell className={cell.column.id === 'selection' || cell.column.id === 'Actions' ? 'px-1.5 text-center' : undefined} key={cell.id}>{flexRender(cell.column.columnDef.cell,cell.getContext())}</TableCell>)}
              </TableRow>) : <TableRow><TableCell colSpan={table.getVisibleLeafColumns().length} className="h-24 text-center text-muted-foreground">{papers.length ? 'No matching papers.' : 'Your library is empty.'}</TableCell></TableRow>}</TableBody>
            </Table>
            </div>
            {tableOverflow && <p className="v1-table-overflow-hint" role="status">Scroll horizontally for more columns</p>}
          </div>
          <DataTablePagination table={table} className="v1-pagination" />
        </TabsContent>
        <TabsContent value="folders" className="min-w-0 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setFolders(Object.fromEntries(categories.map(c => [c.id,true])))}>Expand all</Button>
            <Button variant="outline" size="sm" onClick={() => setFolders(Object.fromEntries(categories.map(c => [c.id,false])))}>Collapse all</Button>
          </div>
          <div className="surface-panel v1-library-panel" data-flat="true">
            {sortCollections(categories.filter(c => !c.parent_id)).map(folder)}
            {catalogue.filter(p => !p.category_ids.length).map(folderPaper)}
            {!catalogue.length && <p className="px-3 py-8 text-center text-sm text-muted-foreground">No papers in this view.</p>}
          </div>
        </TabsContent>
      </Tabs>
      <aside className="surface-panel v1-rail" aria-label="Library filters">
        <div className="v1-rail-section">
          <p className="v1-rail-title">Reading status</p>
          <DataTableFacetedFilter column={table.getColumn('Status')} title="Status" options={facets.find(f => f.columnId === 'Status')!.options} />
        </div>
        <div className="v1-rail-section">
          <p className="v1-rail-title">Collections</p>
          <div className="v1-rail-list">
            <button type="button" className="v1-rail-item" data-active={w.scope === 'all' ? 'true' : undefined} aria-pressed={w.scope === 'all'} onClick={() => { w.setScope('all'); w.setTag(''); }}><Folder /><span>All library papers</span><small>{papers.length}</small></button>
            {sortCollections(categories).map(category => <button type="button" key={category.id} className="v1-rail-item" data-active={w.scope === `category:${category.id}` ? 'true' : undefined} aria-pressed={w.scope === `category:${category.id}`}
              onClick={() => { w.setScope(`category:${category.id}`); w.setTag(''); }}>
              <Folder /><span className="truncate">{category.name}</span><small>{papers.filter(p => p.category_ids.some(id => descendants.get(category.id)?.has(id))).length}</small>
            </button>)}
          </div>
        </div>
        <div className="v1-rail-section">
          <p className="v1-rail-title">Quick filters</p>
          <div className="v1-rail-list">
            <button type="button" className="v1-rail-item" data-active={w.scope === 'important' ? 'true' : undefined} aria-pressed={w.scope === 'important'} onClick={() => w.setScope('important')}><Star /><span>Important</span><small>{papers.filter(p => p.importance >= 4).length}</small></button>
            <button type="button" className="v1-rail-item" data-active={w.scope === 'inbox' ? 'true' : undefined} aria-pressed={w.scope === 'inbox'} onClick={() => w.setScope('inbox')}><Inbox /><span>Inbox</span><small>{papers.filter(p => !p.category_ids.length).length}</small></button>
          </div>
        </div>
      </aside>
    </div>
  </Main>;
}
