import { ChevronRight, CloudDownload, Folder, FolderTree, LayoutGrid, LayoutList, Plus } from 'lucide-react';
import { startTransition, useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  flexRender, functionalUpdate, getCoreRowModel, getFacetedRowModel, getFacetedUniqueValues,
  getFilteredRowModel, getPaginationRowModel, getSortedRowModel, useReactTable,
} from '@tanstack/react-table';
import type { ColumnDef, ColumnFiltersState, PaginationState, RowSelectionState, SortingState } from '@tanstack/react-table';
import { usePref } from '@/app/preferences';
import { useWorkspace } from '@/app/workspace';
import { PaperRating, StatusPill, TagPill, statusLabel } from '@/components/Controls';
import { scopePapers, withinCategory } from '@/components/Explorer';
import { PaperCard } from '@/components/PaperCard';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PaperRowActions } from '@/components/PaperRowActions';
import { DataTableColumnHeader } from '@/components/data-table/column-header';
import { DataTablePagination } from '@/components/data-table/pagination';
import { DataTableToolbar } from '@/components/data-table/toolbar';
import type { Facet } from '@/components/data-table/toolbar';
import { Main } from '@/components/layout/main';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { sortCollections } from '@/services/libraryPresentation';
import { statuses } from '@/services/model';
import type { Category, Paper } from '@/services/model';

const paperColumns = ['Title', 'Category', 'Tags', 'Year / venue', 'Importance', 'Status', 'Actions'];
const widths = { selection: 38, Title: 320, Category: 128, Tags: 125, 'Year / venue': 112, Importance: 105, Status: 95, Actions: 42 };
const initialSort = [{ id: 'Added', desc: true }];

export default function Library() {
  const w = useWorkspace();
  const { papers, categories, tags } = w.library;
  const [savedView, setView] = usePref<'cards' | 'table' | 'folders'>('overview-view', 'cards');
  const view = ['cards','table','folders'].includes(savedView) ? savedView : 'cards';
  const [hidden, setHidden] = usePref<string[]>('columns-hidden', []);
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

  const data = useMemo(() => scopePapers(papers, deferredScope, categories).filter(p => !deferredTag || p.tag_ids.includes(deferredTag)), [papers, deferredScope, categories, deferredTag]);
  const matched = useMemo(() => new Set(w.search(query).map(p => p.id)), [w.search, query]);
  const tagMap = useMemo(() => new Map(tags.map(t => [t.id, t])), [tags]);
  const catMap = useMemo(() => new Map(categories.map(c => [c.id, c])), [categories]);
  const descendants = useMemo(() => new Map(categories.map(c => [c.id, withinCategory(categories, c.id)])), [categories]);
  const counts = [
    ['Total papers', papers.length, 'all'],
    ...statuses.map(status => [statusLabel[status], papers.filter(p => p.status === status).length, status] as const),
    ['Important papers', papers.filter(p => p.importance >= 4).length, 'important'],
  ] as const;
  const facets: Facet[] = [
    {columnId:'Category', title:'Collection', options: categories.map(c => ({value:c.id, label:c.name}))},
    {columnId:'Tags', title:'Tags', options: tags.map(t => ({value:t.id, label:t.name}))},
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
    {id:'Category', size:widths.Category, accessorFn:p => catMap.get(p.category_ids[0])?.name ?? '',
      getUniqueValues:p => p.category_ids,
      filterFn:(row, _, ids:string[]) => ids.some(id => row.original.category_ids.some(key => descendants.get(id)?.has(key))),
      cell:({row}) => <div className="grid gap-0.5">{row.original.category_ids.map(id => {
        const category = catMap.get(id);
        return category && <button type="button" key={id} onClick={() => w.setScope(`category:${id}`)} title={category.name}
          className="truncate text-start text-xs text-muted-foreground hover:text-foreground hover:underline">{category.name}</button>;
      })}</div>},
    {id:'Tags', size:widths.Tags, accessorFn:p => tagMap.get(p.tag_ids[0])?.name ?? '', getUniqueValues:p => p.tag_ids,
      filterFn:(row, _, ids:string[]) => ids.some(id => row.original.tag_ids.includes(id)), cell:({row}) => paperTags(row.original)},
    {id:'Year / venue', size:widths['Year / venue'], accessorFn:p => p.year,
      cell:({row}) => <div><div className="tabular-nums">{row.original.year ?? '—'}</div>
        {!compact && row.original.venue && <div title={row.original.venue} className="truncate text-xs text-muted-foreground">{row.original.venue}</div>}</div>},
    {id:'Importance', size:widths.Importance, accessorFn:p => p.importance, getUniqueValues:p => [String(p.importance)],
      filterFn:(row, _, values:string[]) => values.some(v => v === '4+' ? row.original.importance >= 4 : row.original.importance === Number(v)),
      cell:({row}) => <PaperRating paper={row.original} />},
    {id:'Status', size:widths.Status, accessorFn:p => p.status,
      filterFn:(row, id, values:string[]) => values.includes(row.getValue(id)), cell:({row}) => <StatusPill status={row.original.status} />},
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
  useEffect(() => setPagination(old => old.pageIndex < totalPages ? old : {...old,pageIndex:totalPages-1}), [totalPages]);
  useEffect(() => setPagination(old => old.pageIndex === 0 ? old : {...old,pageIndex:0}), [w.scope,w.tag,query,filters,sorting]);
  function reset() { setFilters([]); setQuery(''); w.setTag(''); }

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

  return <Main id="main" tabIndex={-1} className="papers-overview flex flex-1 flex-col gap-4 sm:gap-6">
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div><h1 className="page-title">Library</h1><p className="text-muted-foreground">Manage and explore your research library.</p></div>
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => w.add('arxiv')}><CloudDownload />Import</Button>
        <Button onClick={() => w.add()}><Plus />Add paper</Button>
      </div>
    </div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="Library statistics">{counts.map(([label,count,key]) =>
      <Card className="library-stat gap-0 py-0 shadow-none" key={key}>
        <button type="button" className="rounded-lg px-4 py-3 text-start hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
          onClick={() => { w.setScope(key === 'important' ? 'important' : 'all'); w.setTag(''); setFilters(key === 'all' || key === 'important' ? [] : [{id:'Status',value:[key]}]); }}>
          <span className="block text-xs font-medium text-muted-foreground">{label}</span><span className="text-2xl font-semibold tracking-tight tabular-nums">{count}</span>
        </button>
      </Card>)}</div>
    <Tabs value={view} onValueChange={value => setView(value as 'cards' | 'table' | 'folders')} className="min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TabsList aria-label="View mode"><TabsTrigger value="cards"><LayoutGrid />Cards</TabsTrigger><TabsTrigger value="table"><LayoutList />Table</TabsTrigger><TabsTrigger value="folders"><FolderTree />Folders</TabsTrigger></TabsList>
        <div className="flex items-center gap-2">
          {w.scope !== 'all' && <Button variant="ghost" size="sm" onClick={() => w.setScope('all')}>Clear scope {w.scope.startsWith('category:') ? '· ' + catMap.get(w.scope.slice(9))?.name : ''}</Button>}
          <Button variant={compact ? 'secondary' : 'ghost'} size="sm" aria-pressed={compact} onClick={() => setCompact(!compact)}>Compact</Button>
        </div>
      </div>
      <DataTableToolbar table={table} filters={facets} tableView={view === 'table'} onReset={reset} />
      {w.client && selected.length > 0 && <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span>{selected.length} selected</span><Button variant="outline" size="sm" onClick={() => w.setDialog({type:'batch',ids:selected})}>Batch edit</Button>
        <Button variant="ghost" size="sm" onClick={() => setSelection({})}>Clear selection</Button>
      </div>}
      <TabsContent value="cards" className="library-cards-view">
        <div className="cards-controls">
          <label className="cards-select"><Checkbox aria-label="Select page" disabled={!w.client || !table.getRowModel().rows.length} checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')} onCheckedChange={value=>table.toggleAllPageRowsSelected(value===true)}/>Select page<span>{table.getFilteredRowModel().rows.length} papers</span></label>
          <Select value={`${sorting[0]?.id??'Added'}:${sorting[0]?.desc?'desc':'asc'}`} onValueChange={value=>{const [id,direction]=value.split(':');setSorting([{id,desc:direction==='desc'}]);}}><SelectTrigger className="cards-sort" aria-label="Sort papers"><SelectValue/></SelectTrigger><SelectContent>{[['Added:desc','Newest added'],['Added:asc','Oldest added'],['Title:asc','Title A–Z'],['Title:desc','Title Z–A'],['Year / venue:desc','Newest publication'],['Importance:desc','Most important']].map(([value,label])=><SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>
        </div>
        <div className="paper-grid">{table.getRowModel().rows.map(row=><PaperCard compact={compact} key={row.id} paper={row.original} onTag={id=>w.setTag(w.tag===id?'':id)} selection={<Checkbox aria-label={`Select ${row.original.title}`} disabled={!row.getCanSelect()} checked={row.getIsSelected()} onCheckedChange={value=>row.toggleSelected(value===true)}/>}/>)}</div>
        {!table.getRowModel().rows.length&&<div className="library-empty"><Folder/><h2>{papers.length?'No matching papers.':'Your library is empty.'}</h2><p>{papers.length?'Try another search or reset the filters.':'Bring your first paper into a calmer research workspace.'}</p>{papers.length?<Button variant="outline" onClick={reset}>Reset filters</Button>:<Button onClick={()=>w.add()}>Add paper</Button>}</div>}
        <DataTablePagination table={table}/>
      </TabsContent>
      <TabsContent value="table" className="flex flex-col gap-4">
        <div className="overflow-hidden rounded-lg border bg-card">
          <Table className="table-fixed" style={{minWidth:table.getVisibleLeafColumns().reduce((sum,col) => sum + (col.id === 'Title' && !sizing.Title ? 255 : col.getSize()),0)}}>
            <colgroup>{table.getVisibleLeafColumns().map(col => <col key={col.id} style={{width:col.id === 'Title' && !sizing.Title ? undefined : col.getSize()}} />)}</colgroup>
            <TableHeader>{table.getHeaderGroups().map(group => <TableRow key={group.id}>
              {group.headers.map(header => <TableHead key={header.id} colSpan={header.colSpan} scope="col" className="relative"
                aria-sort={header.column.getIsSorted() === 'asc' ? 'ascending' : header.column.getIsSorted() === 'desc' ? 'descending' : undefined}>
                {header.column.id === 'selection' ? flexRender(header.column.columnDef.header,header.getContext()) : header.column.id === 'Actions' ? <span className="sr-only">Actions</span>
                  : <DataTableColumnHeader column={header.column} title={header.column.id === 'Title' ? 'Paper title' : header.column.id === 'Category' ? 'Collection' : header.column.id} className="-ms-2" />}
                {header.column.getCanResize() && <span role="presentation" title="Drag to resize column" onMouseDown={header.getResizeHandler()} onTouchStart={header.getResizeHandler()}
                  onDoubleClick={() => header.column.resetSize()} className="absolute inset-y-1 end-0 w-1 cursor-col-resize touch-none hover:bg-border" />}
              </TableHead>)}
            </TableRow>)}</TableHeader>
            <TableBody>{table.getRowModel().rows.length ? table.getRowModel().rows.map(row => <TableRow key={row.id} data-state={row.getIsSelected() && 'selected'}>
              {row.getVisibleCells().map(cell => <TableCell className={cell.column.id === 'selection' || cell.column.id === 'Actions' ? 'px-1.5 text-center' : undefined} key={cell.id}>{flexRender(cell.column.columnDef.cell,cell.getContext())}</TableCell>)}
            </TableRow>) : <TableRow><TableCell colSpan={table.getVisibleLeafColumns().length} className="h-24 text-center text-muted-foreground">{papers.length ? 'No matching papers.' : 'Your library is empty.'}</TableCell></TableRow>}</TableBody>
          </Table>
        </div>
        <DataTablePagination table={table} />
      </TabsContent>
      <TabsContent value="folders" className="min-w-0 space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setFolders(Object.fromEntries(categories.map(c => [c.id,true])))}>Expand all</Button>
          <Button variant="outline" size="sm" onClick={() => setFolders(Object.fromEntries(categories.map(c => [c.id,false])))}>Collapse all</Button>
        </div>
        <div className="overflow-hidden rounded-lg border bg-card">
          {sortCollections(categories.filter(c => !c.parent_id)).map(folder)}
          {catalogue.filter(p => !p.category_ids.length).map(folderPaper)}
          {!catalogue.length && <p className="px-3 py-8 text-center text-sm text-muted-foreground">No papers in this view.</p>}
        </div>
      </TabsContent>
    </Tabs>
  </Main>;
}
