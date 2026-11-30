import { Archive, BookOpen, ChevronDown, ChevronRight, FileText, Folder, FolderPlus, History, Inbox, MoreHorizontal, Settings2, Star } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Tree } from 'react-arborist';
import type { NodeRendererProps, RowRendererProps } from 'react-arborist';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { SidebarGroup, SidebarGroupLabel, SidebarMenuButton } from './ui/sidebar';
import { cn } from '@/lib/utils';
import { now } from '../services/model';
import { usePref } from '../app/preferences';
import { useWorkspace } from '../app/workspace';
import type { Category, Paper } from '../services/model';

const virtual = [
  ['all', 'All papers', Archive],
  ['important', 'Important', Star],
  ['inbox', 'Inbox', Inbox],
  ['added', 'Recently added', History],
  ['read', 'Recently read', BookOpen],
] as const;

export function withinCategory(categories: Category[], id: string) {
  const result = new Set([id]);
  let size = 0;
  while (size !== result.size) {
    size = result.size;
    for (const cat of categories) if (cat.parent_id && result.has(cat.parent_id)) result.add(cat.id);
  }
  return result;
}

export function scopePapers(papers: Paper[], scope: ReturnType<typeof useWorkspace>['scope'], categories: Category[]) {
  if (scope === 'important') return papers.filter(p => p.importance >= 4);
  if (scope === 'inbox') return papers.filter(p => !p.category_ids.length);
  if (scope === 'read') return papers.filter(p => p.last_read_at).sort((a, b) => b.last_read_at!.localeCompare(a.last_read_at!));
  if (scope === 'added') return [...papers].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 25);
  if (scope.startsWith('category:')) {
    const keys = withinCategory(categories, scope.slice(9));
    return papers.filter(p => p.category_ids.some(id => keys.has(id)));
  }
  return papers;
}

const hues = ['green', 'purple', 'blue', 'gold', 'rose', 'sage'];
export function categoryHue(category?: Category) {
  return hues[(category?.order ?? 0) % hues.length];
}
type VirtualKey = typeof virtual[number][0];
type TreeItem = { id: string; name: string; count?: number; children?: TreeItem[] } & (
  { kind: 'paper'; paperId: string; categoryId?: string } |
  { kind: 'category'; categoryId: string; color: string } |
  { kind: 'virtual'; scope: VirtualKey } |
  { kind: 'section' }
);
const categoryNodeId = (id: string) => 'category:' + id;
const virtualNodeId = (id: string) => 'view-' + id;
const paperNode = (paper: Paper, parent: string, categoryId?: string): TreeItem => ({
  id: `${parent}/paper:${paper.id}`, name: paper.short_title || paper.title, kind: 'paper', paperId: paper.id, categoryId,
});

function buildTree(papers: Paper[], categories: Category[], reader: boolean): TreeItem[] {
  const folders = new Map<string, Category[]>();
  const members = new Map<string, Paper[]>();
  for (const cat of [...categories].sort((a, b) => a.order - b.order)) {
    const parent = cat.parent_id ?? '';
    const children = folders.get(parent) ?? [];
    children.push(cat);
    folders.set(parent, children);
  }
  for (const paper of papers) for (const id of paper.category_ids) {
    const list = members.get(id) ?? [];
    list.push(paper);
    members.set(id, list);
  }
  function folder(cat: Category): { node: TreeItem; ids: Set<string> } {
    const id = categoryNodeId(cat.id);
    const children = (folders.get(cat.id) ?? []).map(folder);
    const direct = members.get(cat.id) ?? [];
    const ids = new Set(direct.map(p => p.id));
    for (const child of children) for (const paperId of child.ids) ids.add(paperId);
    return { ids, node: { id, name: cat.name, categoryId: cat.id, kind: 'category', color: categoryHue(cat), count: ids.size,
      children: [...children.map(c => c.node), ...(reader ? direct.map(p => paperNode(p, id, cat.id)) : [])] } };
  }
  const views = virtual.map(([scope, name]): TreeItem => {
    const id = virtualNodeId(scope);
    const matching = scopePapers(papers, scope, categories);
    return { id, name, kind: 'virtual', scope, count: matching.length, children: reader ? matching.map(p => paperNode(p, id)) : undefined };
  });
  return [...views, { id: 'category-root', name: 'Categories', kind: 'section', children: (folders.get('') ?? []).map(cat => folder(cat).node) }];
}

function ContainedRow({ node, attrs, innerRef, children }: RowRendererProps<TreeItem>) {
  return <div {...attrs} ref={innerRef} style={{ ...attrs.style, minWidth: 0 }}
    onFocus={event => event.stopPropagation()} onClick={node.handleClick}>{children}</div>;
}

function ExplorerRow({ node, style, dragHandle }: NodeRendererProps<TreeItem>) {
  const w = useWorkspace();
  const [menu, setMenu] = useState(false);
  const row = node.data;
  const Icon = row.kind === 'paper' ? FileText : row.kind === 'virtual' ? virtual.find(item => item[0] === row.scope)![2] : Folder;
  if (row.kind === 'section') return <div style={style} className="flex h-8 items-center gap-1 px-1 text-xs font-medium text-sidebar-foreground/70" onClick={e => e.stopPropagation()}>
    <Button variant="ghost" size="icon" className="size-6" aria-label={node.isOpen ? 'Collapse categories' : 'Expand categories'} onClick={() => node.toggle()}>{node.isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}</Button>
    <span className="flex-1">Categories</span>
    <Button variant="ghost" size="icon" className="size-7" title="New category" aria-label="New category" disabled={!w.client || w.pending}
      onClick={() => w.setDialog({ type: 'category' })}><FolderPlus /></Button>
  </div>;
  if (node.isEditing) return <form style={style} className="flex h-8 items-center" onSubmit={event => {
    event.preventDefault(); event.stopPropagation();
    node.submit(String(new FormData(event.currentTarget).get('name') ?? ''));
  }}><Input className="h-7" autoFocus name="name" aria-label="Category name" defaultValue={row.name} required maxLength={120}
    onBlur={() => node.reset()} onKeyDown={event => { event.stopPropagation(); if (event.key === 'Escape') node.reset(); }} /></form>;
  const hasChildren = Boolean(row.children?.length);
  return <div ref={dragHandle} style={style} className={cn('flex h-8 w-full min-w-0 items-center rounded-md text-sm hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-within:ring-2 focus-within:ring-sidebar-ring', node.isSelected && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground', node.willReceiveDrop && 'ring-1 ring-inset ring-sidebar-ring')}
    title={row.name} onContextMenu={event => { if (w.client && row.kind === 'category') { event.preventDefault(); setMenu(true); } }}
    onDragOver={event => { if (w.client && row.kind === 'category' && event.dataTransfer.types.includes('application/x-robopaper')) event.preventDefault(); }}
    onDrop={event => {
      const id = event.dataTransfer.getData('application/x-robopaper');
      if (!w.client || !id || row.kind !== 'category') return;
      event.preventDefault();
      const append = event.shiftKey;
      void w.quick('Updated paper category', library => {
        const paper = library.papers.find(p => p.id === id);
        if (!paper) throw new Error('Paper no longer exists.');
        paper.category_ids = append ? [...new Set([...paper.category_ids, row.categoryId])] : [row.categoryId];
        paper.updated_at = now();
        return { library };
      });
    }}>
    {row.kind !== 'paper' && <Button variant="ghost" size="icon" className="size-5 shrink-0 hover:bg-transparent" tabIndex={-1} aria-label={`${node.isOpen ? 'Collapse' : 'Expand'} ${row.name}`}
      disabled={!hasChildren} onClick={event => { event.stopPropagation(); node.toggle(); }}>
      {node.isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
    </Button>}
    <Icon className={cn('mx-1 size-4 shrink-0', row.kind === 'paper' && 'ms-2 text-muted-foreground')} />
    <span className="min-w-0 flex-1 truncate">{row.name}</span>
    {row.count !== undefined && <small className="px-2 text-xs tabular-nums text-muted-foreground">{row.count}</small>}
    {w.client && row.kind === 'category' && <DropdownMenu open={menu} onOpenChange={setMenu}>
      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`Manage ${row.name}`} onClick={e => e.stopPropagation()}><MoreHorizontal /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="start" onClick={e => e.stopPropagation()} onCloseAutoFocus={event => event.preventDefault()}>
        <DropdownMenuItem onSelect={() => setTimeout(() => { void node.edit(); }, 0)}>Rename</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => w.setDialog({ type: 'category', category: row.categoryId })}>Edit category</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => w.setDialog({ type: 'category', category: 'parent:' + row.categoryId })}>New child</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>}
  </div>;
}

export function Explorer({ selected, reader = false, className, onActivate }: { selected?: string; reader?: boolean; className?: string; onActivate?: () => void }) {
  const w = useWorkspace();
  const { papers, categories } = w.library;
  const viewport = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(240);
  const [storedOpen, setStoredOpen] = usePref<Record<string, boolean>>('tree', {});
  const [readerSelection, setReaderSelection] = useState<string>();
  const initialOpen = useRef<Record<string, boolean>>({ 'category-root': true, 'view-all': reader, ...Object.fromEntries(Object.entries(storedOpen).map(([id, open]) =>
    [id.startsWith('view-') || id === 'category-root' || id.startsWith('category:') ? id : categoryNodeId(id), open])) });
  const data = useMemo(() => buildTree(papers, categories, reader), [papers, categories, reader]);
  useEffect(() => {
    const node = viewport.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setHeight(Math.max(1, node.clientHeight)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const active = !reader
    ? w.scope.startsWith('category:') ? w.scope : virtualNodeId(w.scope)
    : readerSelection?.endsWith('/paper:' + selected) || !selected ? readerSelection : `${virtualNodeId('all')}/paper:${selected}`;

  return <aside className={cn("flex min-h-0 flex-1 flex-col", className)} aria-label="Library explorer">
    <SidebarGroup className="min-h-0 flex-1"><SidebarGroupLabel>Library</SidebarGroupLabel>
    <div className="min-h-0 flex-1" ref={viewport}>
      <Tree data={data} height={height} width="100%" indent={13} rowHeight={32} overscanCount={8} aria-label="Paper categories" className="library-tree"
        initialOpenState={initialOpen.current} openByDefault={false} selection={active} disableMultiSelection renderRow={ContainedRow}
        onToggle={id => {
          const current = initialOpen.current;
          const next = { ...current, [id]: !current[id] };
          initialOpen.current = next;
          setStoredOpen(next);
        }}
        onActivate={node => {
          const row = node.data;
          if (row.kind === 'paper') { setReaderSelection(node.id); w.open(row.paperId); onActivate?.(); return; }
          if (row.kind === 'section' || reader) { node.toggle(); return; }
          w.setScope(row.kind === 'category' ? `category:${row.categoryId}` : row.scope);
          w.setTag('');
          onActivate?.();
        }}
        disableEdit={row => !w.client || w.pending || row.kind !== 'category'}
        disableDrag={row => !w.client || w.pending || (row.kind !== 'category' && row.kind !== 'paper')}
        disableDrop={({ parentNode, dragNodes }) => !w.client || w.pending || dragNodes.some(drag => {
          if (drag.data.kind === 'paper') return parentNode.data?.kind !== 'category';
          return drag.data.kind !== 'category' || !['category', 'section'].includes(parentNode.data?.kind) || drag.id === parentNode.id || drag.isAncestorOf(parentNode);
        })}
        onRename={({ node, name }) => {
          const row = node.data;
          if (row.kind !== 'category') return;
          void w.quick('Renamed category', library => {
            const cat = library.categories.find(item => item.id === row.categoryId);
            if (!cat) throw new Error('Category no longer exists.');
            cat.name = name.trim();
            return { library };
          });
        }}
        onMove={({ dragNodes, parentNode, index }) => {
          const item = dragNodes[0]?.data;
          const parent = parentNode?.data;
          if (!item || !parent) return;
          void w.quick('Updated paper category', library => {
            const parentId = parent.kind === 'category' ? parent.categoryId : null;
            if (item.kind === 'paper' && parentId) {
              const paper = library.papers.find(p => p.id === item.paperId);
              if (!paper) throw new Error('Paper no longer exists.');
              paper.category_ids = [...new Set([...paper.category_ids.filter(id => id !== item.categoryId || id === parentId), parentId])];
              paper.updated_at = now();
            } else if (item.kind === 'category') {
              const category = library.categories.find(c => c.id === item.categoryId);
              if (!category) throw new Error('Category no longer exists.');
              const siblings = library.categories.filter(c => c.id !== category.id && c.parent_id === parentId).sort((a, b) => a.order - b.order);
              const point = category.parent_id === parentId && category.order < index ? index - 1 : index;
              category.parent_id = parentId;
              siblings.splice(Math.min(siblings.length, Math.max(0, point)), 0, category);
              siblings.forEach((sibling, order) => { sibling.order = order; });
            }
            return { library };
          });
        }}
      >{ExplorerRow}</Tree>
    </div>
    {w.client && <SidebarMenuButton onClick={() => w.setDialog({ type: 'tags' })}><Settings2 /><span>Manage tags</span></SidebarMenuButton>}
    </SidebarGroup>
  </aside>;
}
