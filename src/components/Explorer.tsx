import { Archive, BookOpen, ChevronDown, ChevronRight, FileText, Folder, FolderOpen, FolderPlus, History, Inbox, MoreHorizontal, Settings2 } from 'lucide-react';
import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Collapsible, CollapsibleContent } from './ui/collapsible';
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from './ui/sidebar';
import { cn } from '@/lib/utils';
import { now } from '../services/model';
import { usePref } from '../app/preferences';
import { useWorkspace } from '../app/workspace';
import type { Category, Paper } from '../services/model';

const virtual = [
  ['all', 'All papers', Archive],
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

type CategoryNode = { id: string; name: string; count: number; categoryId: string; children: CategoryNode[] };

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
      id: 'category:' + category.id, name: category.name, count: ids.size, categoryId: category.id,
      children: nested.map(child => child.node),
    } };
  }
  return (children.get('') ?? []).map(category => build(category).node);
}

function CategoryItem({ node, depth, expanded, open, onToggle, onSelect }: {
  node: CategoryNode; depth: number; expanded: boolean; open: Record<string, boolean>; onToggle: (id: string) => void; onSelect: (id: string) => void;
}) {
  const w = useWorkspace();
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(node.name);
  const hasChildren = Boolean(node.children.length);
  const selected = w.scope === 'category:' + node.categoryId;

  function saveName(event: FormEvent) {
    event.preventDefault();
    event.stopPropagation();
    const next = name.trim();
    setEditing(false);
    if (!next || next === node.name) return;
    void w.quick('Renamed collection', library => {
      const category = library.categories.find(item => item.id === node.categoryId);
      if (!category) throw new Error('Collection no longer exists.');
      category.name = next;
      return { library };
    }, 'Renaming collection and syncing PDF folders…');
  }

  return <Collapsible asChild open={expanded}><li>
    <div role="treeitem" aria-label={node.name} aria-level={depth + 1} aria-expanded={hasChildren ? expanded : undefined} aria-selected={selected} tabIndex={0} title={node.name}
      style={{ paddingInlineStart: 4 + depth * 14 }}
      className={cn('collection-row group flex min-h-8 w-full min-w-0 cursor-default select-none items-center gap-0.5 rounded-md text-sm outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring',
        selected && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground')}
      onClick={() => onSelect(node.categoryId)}
      onContextMenu={event => { if (w.client) { event.preventDefault(); setMenu(true); } }}
      onKeyDown={event => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(node.categoryId); }
        if (!hasChildren) return;
        if (event.key === 'ArrowRight' && !expanded) { event.preventDefault(); onToggle(node.categoryId); }
        if (event.key === 'ArrowLeft' && expanded) { event.preventDefault(); onToggle(node.categoryId); }
      }}
      onDragOver={event => { if (w.client && event.dataTransfer.types.includes('application/x-robopaper')) event.preventDefault(); }}
      onDrop={event => {
        const id = event.dataTransfer.getData('application/x-robopaper');
        if (!w.client || !id) return;
        event.preventDefault();
        const append = event.shiftKey;
        void w.quick('Updated paper collection', library => {
          const paper = library.papers.find(p => p.id === id);
          if (!paper) throw new Error('Paper no longer exists.');
          paper.category_ids = append ? [...new Set([...paper.category_ids, node.categoryId])] : [node.categoryId];
          paper.updated_at = now();
          return { library };
        }, 'Moving paper and syncing PDF folder…');
      }}>
      <Button variant="ghost" size="icon" className="size-5 shrink-0 hover:bg-transparent" tabIndex={-1}
        aria-label={`${expanded ? 'Collapse' : 'Expand'} ${node.name}`} disabled={!hasChildren}
        onClick={event => { event.stopPropagation(); onToggle(node.categoryId); }}>
        {hasChildren ? expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} /> : <span className="size-3.5" />}
      </Button>
      {hasChildren && expanded ? <FolderOpen className="size-4 shrink-0 text-muted-foreground" /> : <Folder className="size-4 shrink-0 text-muted-foreground" />}
      {editing ? <form className="min-w-0 flex-1" onSubmit={saveName} onClick={event => event.stopPropagation()}>
        <Input className="h-7" autoFocus aria-label="Collection name" value={name} maxLength={120} required
          onChange={event => setName(event.target.value)}
          onBlur={() => setEditing(false)}
          onKeyDown={event => { event.stopPropagation(); if (event.key === 'Escape') { setName(node.name); setEditing(false); } }} />
      </form> : <span className="min-w-0 flex-1 truncate">{node.name}</span>}
      <small className="px-1.5 text-xs tabular-nums text-muted-foreground">{node.count}</small>
      {w.client && <DropdownMenu open={menu} onOpenChange={setMenu}>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`Manage ${node.name}`}
          onClick={event => event.stopPropagation()}><MoreHorizontal /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="start" onClick={event => event.stopPropagation()} onCloseAutoFocus={event => event.preventDefault()}>
          <DropdownMenuItem onSelect={() => { setName(node.name); setEditing(true); }}>Rename</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => w.setDialog({ type: 'category', category: node.categoryId })}>Edit collection</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => w.setDialog({ type: 'category', category: 'parent:' + node.categoryId })}>New child</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>}
    </div>
    {hasChildren && <CollapsibleContent className="collection-children"><ul role="group" className="space-y-0.5">
      {node.children.map(child => <CategoryItem key={child.id} node={child} depth={depth + 1} expanded={open[child.categoryId] ?? true}
        open={open} onToggle={onToggle} onSelect={onSelect} />)}
    </ul></CollapsibleContent>}
  </li></Collapsible>;
}

function CategoryList({ nodes, depth = 0, open, onToggle, onSelect }: {
  nodes: CategoryNode[]; depth?: number; open: Record<string, boolean>; onToggle: (id: string) => void; onSelect: (id: string) => void;
}) {
  return <ul role={depth === 0 ? 'tree' : 'group'} aria-label={depth === 0 ? 'Paper collections' : undefined} className="space-y-0.5">
    {nodes.map(node => <CategoryItem key={node.id} node={node} depth={depth} expanded={open[node.categoryId] ?? true}
      open={open} onToggle={onToggle} onSelect={onSelect} />)}
  </ul>;
}

export function Explorer({ selected, className, onActivate }: { selected?: string; className?: string; onActivate?: () => void }) {
  const w = useWorkspace();
  const { papers, categories, tags } = w.library;
  const [storedOpen, setStoredOpen] = usePref<Record<string, boolean>>('tree', {});
  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    const next = { ...storedOpen };
    for (const category of categories) if (next[category.id] === undefined) next[category.id] = true;
    return next;
  });
  const data = useMemo(() => buildCategories(papers, categories), [papers, categories]);
  const deferredScope = useDeferredValue(w.scope);
  const deferredTag = useDeferredValue(w.tag);
  const scoped = useMemo(() => scopePapers(papers, deferredScope, categories), [papers, deferredScope, categories]);
  const visible = useMemo(() => deferredTag ? scoped.filter(paper => paper.tag_ids.includes(deferredTag)) : scoped,
    [scoped, deferredTag]);
  const ordered = useMemo(() => deferredScope === 'all' && !deferredTag
    ? [...visible].sort((a, b) => b.created_at.localeCompare(a.created_at))
    : visible, [visible, deferredScope, deferredTag]);
  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const paper of papers) for (const id of paper.tag_ids) counts.set(id, (counts.get(id) ?? 0) + 1);
    return counts;
  }, [papers]);
  const filterLabel = w.tag
    ? tags.find(tag => tag.id === w.tag)?.name ?? 'Tag'
    : w.scope === 'important'
      ? 'Important papers'
      : w.scope.startsWith('category:')
        ? categories.find(category => category.id === w.scope.slice(9))?.name ?? 'Collection'
        : virtual.find(([scope]) => scope === w.scope)?.[1] ?? 'All papers';

  const { setScope, setTag } = w;
  const choose = useCallback((scope: ReturnType<typeof useWorkspace>['scope'], tag = '') => {
    setScope(scope);
    setTag(tag);
    onActivate?.();
  }, [setScope, setTag, onActivate]);
  const showOverview = useCallback(() => {
    const section = location.hash.replace(/^#\/?/, '').split('/')[0];
    if (section === 'reader' || section === 'settings') location.hash = '#/';
  }, []);
  const selectCategory = useCallback((id: string) => {
    choose(('category:' + id) as ReturnType<typeof useWorkspace>['scope']);
    showOverview();
  }, [choose, showOverview]);
  const toggle = useCallback((id: string) => {
    setOpen(previous => {
      const next = { ...previous, [id]: !(previous[id] ?? true) };
      setStoredOpen(next);
      return next;
    });
  }, [setStoredOpen]);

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
        <SidebarGroupLabel>Collections</SidebarGroupLabel>
        <Button variant="ghost" size="icon" className="ms-auto size-7" title="New collection" aria-label="New collection"
          disabled={!w.client || w.pending} onClick={() => w.setDialog({ type: 'category' })}><FolderPlus /></Button>
      </div>
      {data.length ? <CategoryList nodes={data} open={open} onToggle={toggle} onSelect={selectCategory} />
        : <p className="px-2 py-1 text-xs text-muted-foreground">No collections yet.</p>}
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
                {tagCounts.get(tag.id) ?? 0}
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
