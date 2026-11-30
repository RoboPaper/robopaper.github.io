import { Archive, BookOpen, ChevronDown, ChevronRight, FileText, Folder, FolderPlus, History, Inbox, MoreHorizontal, Settings2, Star } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Tree } from 'react-arborist';
import type { NodeRendererProps, RowRendererProps } from 'react-arborist';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from './ui/sidebar';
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

type CategoryNode = { id: string; name: string; count: number; kind: 'category'; categoryId: string; children?: CategoryNode[] };
const categoryNodeId = (id: string) => 'category:' + id;

function buildCategories(papers: Paper[], categories: Category[]): CategoryNode[] {
  const children = new Map<string, Category[]>();
  const members = new Map<string, Paper[]>();
  for (const category of [...categories].sort((a, b) => a.order - b.order)) {
    const parent = category.parent_id ?? '';
    const list = children.get(parent) ?? [];
    list.push(category);
    children.set(parent, list);
  }
  for (const paper of papers) for (const id of paper.category_ids) {
    const list = members.get(id) ?? [];
    list.push(paper);
    members.set(id, list);
  }
  function build(category: Category): { node: CategoryNode; ids: Set<string> } {
    const nested = (children.get(category.id) ?? []).map(build);
    const ids = new Set((members.get(category.id) ?? []).map(paper => paper.id));
    for (const child of nested) for (const id of child.ids) ids.add(id);
    return { ids, node: {
      id: categoryNodeId(category.id), name: category.name, count: ids.size, kind: 'category', categoryId: category.id,
      children: nested.map(child => child.node),
    } };
  }
  return (children.get('') ?? []).map(category => build(category).node);
}

function ContainedRow({ node, attrs, innerRef, children }: RowRendererProps<CategoryNode>) {
  return <div {...attrs} ref={innerRef} style={{ ...attrs.style, minWidth: 0 }}
    onFocus={event => event.stopPropagation()} onClick={node.handleClick}>{children}</div>;
}

function CategoryRow({ node, style, dragHandle }: NodeRendererProps<CategoryNode>) {
  const w = useWorkspace();
  const [menu, setMenu] = useState(false);
  const row = node.data;
  if (node.isEditing) return <form style={style} className="flex h-8 items-center" onSubmit={event => {
    event.preventDefault(); event.stopPropagation();
    node.submit(String(new FormData(event.currentTarget).get('name') ?? ''));
  }}><Input className="h-7" autoFocus name="name" aria-label="Category name" defaultValue={row.name} required maxLength={120}
    onBlur={() => node.reset()} onKeyDown={event => { event.stopPropagation(); if (event.key === 'Escape') node.reset(); }} /></form>;
  const hasChildren = Boolean(row.children?.length);
  return <div ref={dragHandle} style={style} className={cn('flex h-8 w-full min-w-0 items-center rounded-md text-sm hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-within:ring-2 focus-within:ring-sidebar-ring', node.isSelected && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground', node.willReceiveDrop && 'ring-1 ring-inset ring-sidebar-ring')}
    title={row.name} onContextMenu={event => { if (w.client) { event.preventDefault(); setMenu(true); } }}
    onDragOver={event => { if (w.client && event.dataTransfer.types.includes('application/x-robopaper')) event.preventDefault(); }}
    onDrop={event => {
      const id = event.dataTransfer.getData('application/x-robopaper');
      if (!w.client || !id) return;
      event.preventDefault();
      const append = event.shiftKey;
      void w.quick('Updated paper category', library => {
        const paper = library.papers.find(p => p.id === id);
        if (!paper) throw new Error('Paper no longer exists.');
        paper.category_ids = append ? [...new Set([...paper.category_ids, row.categoryId])] : [row.categoryId];
        paper.updated_at = now();
        return { library };
      }, 'Moving paper and syncing PDF folder…');
    }}>
    <Button variant="ghost" size="icon" className="size-5 shrink-0 hover:bg-transparent" tabIndex={-1} aria-label={`${node.isOpen ? 'Collapse' : 'Expand'} ${row.name}`}
      disabled={!hasChildren} onClick={event => { event.stopPropagation(); node.toggle(); }}>
      {node.isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
    </Button>
    <Folder className="mx-1 size-4 shrink-0 text-muted-foreground" />
    <span className="min-w-0 flex-1 truncate">{row.name}</span>
    <small className="px-2 text-xs tabular-nums text-muted-foreground">{row.count}</small>
    {w.client && <DropdownMenu open={menu} onOpenChange={setMenu}>
      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`Manage ${row.name}`} onClick={e => e.stopPropagation()}><MoreHorizontal /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="start" onClick={e => e.stopPropagation()} onCloseAutoFocus={event => event.preventDefault()}>
        <DropdownMenuItem onSelect={() => setTimeout(() => { void node.edit(); }, 0)}>Rename</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => w.setDialog({ type: 'category', category: row.categoryId })}>Edit category</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => w.setDialog({ type: 'category', category: 'parent:' + row.categoryId })}>New child</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>}
  </div>;
}

export function Explorer({ selected, className, onActivate }: { selected?: string; className?: string; onActivate?: () => void }) {
  const w = useWorkspace();
  const { papers, categories, tags } = w.library;
  const viewport = useRef<HTMLDivElement>(null);
  const [storedOpen, setStoredOpen] = usePref<Record<string, boolean>>('tree', {});
  const initialOpen = useRef<Record<string, boolean>>(Object.fromEntries(categories.map(category => [
    categoryNodeId(category.id), storedOpen[categoryNodeId(category.id)] ?? true,
  ])));
  const data = useMemo(() => buildCategories(papers, categories), [papers, categories]);
  const scoped = useMemo(() => scopePapers(papers, w.scope, categories), [papers, w.scope, categories]);
  const visible = useMemo(() => w.tag ? scoped.filter(paper => paper.tag_ids.includes(w.tag)) : scoped,
    [scoped, w.tag]);
  const ordered = useMemo(() => w.scope === 'all' && !w.tag
    ? [...visible].sort((a, b) => b.created_at.localeCompare(a.created_at))
    : visible, [visible, w.scope, w.tag]);
  const filterLabel = w.tag
    ? tags.find(tag => tag.id === w.tag)?.name ?? 'Tag'
    : w.scope.startsWith('category:')
      ? categories.find(category => category.id === w.scope.slice(9))?.name ?? 'Category'
      : virtual.find(([scope]) => scope === w.scope)?.[1] ?? 'All papers';

  function choose(scope: ReturnType<typeof useWorkspace>['scope'], tag = '') {
    w.setScope(scope);
    w.setTag(tag);
    onActivate?.();
  }

  return <aside className={cn('flex min-h-0 flex-col', className)} aria-label="Library explorer">
    <SidebarGroup>
      <SidebarGroupLabel>Library</SidebarGroupLabel>
      <SidebarMenu>
        {virtual.map(([scope, label, Icon]) => <SidebarMenuItem key={scope}>
          <SidebarMenuButton isActive={!w.tag && w.scope === scope} tooltip={label}
            onClick={() => choose(scope)}>
            <Icon /><span>{label}</span>
            <small className="ms-auto text-xs tabular-nums text-muted-foreground">
              {scopePapers(papers, scope, categories).length}
            </small>
          </SidebarMenuButton>
        </SidebarMenuItem>)}
      </SidebarMenu>
    </SidebarGroup>

    <SidebarGroup>
      <div className="flex items-center">
        <SidebarGroupLabel>Categories</SidebarGroupLabel>
        <Button variant="ghost" size="icon" className="ms-auto size-7" title="New category" aria-label="New category"
          disabled={!w.client || w.pending} onClick={() => w.setDialog({ type: 'category' })}><FolderPlus /></Button>
      </div>
      <div ref={viewport} className="h-60 min-h-0" aria-label="Category tree">
        <Tree data={data} height={240} width="100%" indent={13} rowHeight={32} overscanCount={8} aria-label="Paper categories"
          className="library-tree" initialOpenState={initialOpen.current} openByDefault selection={w.scope.startsWith('category:') ? categoryNodeId(w.scope.slice(9)) : undefined}
          disableMultiSelection renderRow={ContainedRow}
          onToggle={id => {
            const next = { ...initialOpen.current, [id]: !(initialOpen.current[id] ?? true) };
            initialOpen.current = next;
            setStoredOpen(next);
          }}
          onActivate={node => { choose(('category:' + node.data.categoryId) as ReturnType<typeof useWorkspace>['scope']); }}
          disableEdit={row => !w.client || w.pending || row.kind !== 'category'}
          disableDrag={row => !w.client || w.pending || row.kind !== 'category'}
          disableDrop={({ parentNode, dragNodes }) => !w.client || w.pending || dragNodes.some(drag =>
            drag.data.kind !== 'category' || drag.id === parentNode.id || drag.isAncestorOf(parentNode))}
          onRename={({ node, name }) => {
            const row = node.data;
            if (row.kind !== 'category') return;
            void w.quick('Renamed category', library => {
              const cat = library.categories.find(item => item.id === row.categoryId);
              if (!cat) throw new Error('Category no longer exists.');
              cat.name = name.trim();
              return { library };
            }, 'Renaming category and syncing PDF folders…');
          }}
          onMove={({ dragNodes, parentNode, index }) => {
            const item = dragNodes[0]?.data;
            const parent = parentNode?.data;
            if (!item) return;
            void w.quick('Updated paper category', library => {
              const parentId = parent?.kind === 'category' ? parent.categoryId : null;
              if (item.kind !== 'category') return { library };
              const category = library.categories.find(c => c.id === item.categoryId);
              if (!category) throw new Error('Category no longer exists.');
              const siblings = library.categories.filter(c => c.id !== category.id && c.parent_id === parentId).sort((a, b) => a.order - b.order);
              const point = category.parent_id === parentId && category.order < index ? index - 1 : index;
              category.parent_id = parentId;
              siblings.splice(Math.min(siblings.length, Math.max(0, point)), 0, category);
              siblings.forEach((sibling, order) => { sibling.order = order; });
              return { library };
            }, 'Moving category…');
          }}
        >{CategoryRow}</Tree>
      </div>
    </SidebarGroup>

    <SidebarGroup>
      <div className="flex items-center">
        <SidebarGroupLabel>Tags</SidebarGroupLabel>
        {w.client && <Button variant="ghost" size="icon" className="ms-auto size-7" title="Manage tags" aria-label="Manage tags"
          disabled={w.pending} onClick={() => w.setDialog({ type: 'tags' })}><Settings2 /></Button>}
      </div>
      <div>
        <SidebarMenu>
          {tags.map(tag => <SidebarMenuItem key={tag.id}>
            <SidebarMenuButton isActive={w.tag === tag.id} tooltip={tag.name} onClick={() => choose('all', w.tag === tag.id ? '' : tag.id)}>
              <span className="size-2.5 shrink-0 rounded-full" style={{background: tag.color}} />
              <span className="truncate">{tag.name}</span>
              <small className="ms-auto text-xs tabular-nums text-muted-foreground">
                {papers.filter(paper => paper.tag_ids.includes(tag.id)).length}
              </small>
            </SidebarMenuButton>
          </SidebarMenuItem>)}
          {!tags.length && <p className="px-2 py-1 text-xs text-muted-foreground">No tags yet.</p>}
        </SidebarMenu>
      </div>
    </SidebarGroup>

    <SidebarGroup className="min-h-0">
      <div className="flex items-center gap-2">
        <SidebarGroupLabel>Papers</SidebarGroupLabel>
        <span className="truncate text-xs text-muted-foreground">{filterLabel} · {ordered.length}</span>
      </div>
      <div>
        <SidebarMenu>
          {ordered.map(paper => <SidebarMenuItem key={paper.id}>
            <SidebarMenuButton isActive={selected === paper.id} tooltip={paper.short_title || paper.title}
              onClick={() => { w.open(paper.id); onActivate?.(); }} data-paper-id={paper.id}>
              <FileText /><span className="truncate">{paper.short_title || paper.title}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>)}
          {!ordered.length && <p className="px-2 py-1 text-xs text-muted-foreground">No papers in this view.</p>}
        </SidebarMenu>
      </div>
    </SidebarGroup>
  </aside>;
}
