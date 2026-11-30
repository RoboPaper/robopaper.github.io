import { Archive, BookOpen, ChevronDown, ChevronRight, FileText, Folder, FolderPlus, History, Inbox, MoreHorizontal, Plus, Settings2, Star } from 'lucide-react';
import { useState } from 'react';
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
export function Explorer({ selected, reader = false }: { selected?: string; reader?: boolean }) {
  const w = useWorkspace();
  const [open, setOpen] = usePref<Record<string, boolean>>('tree', {});
  const [menu, setMenu] = useState<string | null>(null);
  const { papers, categories } = w.library;
  const [group, setGroup] = useState('all');
  const showVirtual = reader && virtual.some(([key]) => key === group) && Boolean(open['view-' + group]);
  const selectPaper = (p: Paper) => <button key={p.id} className={`side-row paper-node ${selected === p.id ? 'selected' : ''}`}
    title={p.title} onClick={() => w.open(p.id)} draggable={Boolean(w.client)}
    onDragStart={event => event.dataTransfer.setData('application/x-robopaper', p.id)}>
    <FileText size={14} /><span>{p.short_title || p.title}</span>
  </button>;

  function renderCategory(cat: Category) {
    const children = categories.filter(c => c.parent_id === cat.id).sort((a, b) => a.order - b.order);
    const direct = papers.filter(p => p.category_ids.includes(cat.id));
    const count = scopePapers(papers, `category:${cat.id}`, categories).length;
    const expanded = Boolean(open[cat.id]);
    const active = reader ? selected && direct.some(p => p.id === selected) : w.scope === `category:${cat.id}`;
    return <div className="tree-node" key={cat.id}>
      <div className={`category-line ${active && !reader ? 'selected' : ''}`}
        onContextMenu={event => { if (w.client) { event.preventDefault(); setMenu(menu === cat.id ? null : cat.id); } }}
        onDragOver={event => { if (w.client && event.dataTransfer.types.includes('application/x-robopaper')) event.preventDefault(); }}
        onDrop={event => {
          event.preventDefault();
          const id = event.dataTransfer.getData('application/x-robopaper');
          if (!id || !w.client) return;
          void w.quick('Updated paper category', data => {
            const p = data.papers.find(p => p.id === id);
            if (!p) throw new Error('Paper no longer exists.');
            p.category_ids = event.shiftKey ? Array.from(new Set([...p.category_ids, cat.id])) : [cat.id];
            p.updated_at = new Date().toISOString();
            return { library: data };
          });
        }}>
        <button className="tree-toggle" aria-label={`${expanded ? 'Collapse' : 'Expand'} ${cat.name}`} disabled={!reader && !children.length} aria-expanded={expanded}
          onClick={() => setOpen({ ...open, [cat.id]: !expanded })}>{expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}</button>
        <button title={cat.name} className="category-button" onClick={() => {
          if (reader) setOpen({ ...open, [cat.id]: !expanded });
          else { w.setScope(`category:${cat.id}`); w.setTag(''); }
        }}>
          <Folder size={16} className={`hue ${categoryHue(cat)}`} /><span>{cat.name}</span><small>{count}</small>
        </button>
        {w.client && <button className="category-actions" aria-label={`Manage ${cat.name}`} aria-expanded={menu === cat.id} onClick={() => setMenu(menu === cat.id ? null : cat.id)}><MoreHorizontal size={15} /></button>}
      </div>
      {menu === cat.id && <div className="tree-menu">
        <button onClick={() => { w.setDialog({ type: 'category', category: cat.id }); setMenu(null); }}>Edit category</button>
        <button onClick={() => { w.setDialog({ type: 'category', category: 'parent:' + cat.id }); setMenu(null); }}>New child</button>
      </div>}
      {expanded && <div className="tree-indent">{children.map(renderCategory)}{reader && direct.map(selectPaper)}</div>}
    </div>;
  }

  return <aside className="explorer" aria-label="Library explorer">
    <div className="side-section side-heading"><span>Library</span><button className="icon-button" title="Add paper" aria-label="Add paper from library" onClick={w.add}><Plus size={17} /></button></div>
    <div className="side-links">{virtual.map(([key, label, Icon]) => <div key={key}>
      <button className={`side-row ${(reader ? group : w.scope) === key ? 'selected' : ''}`} onClick={() => {
        if (reader) {
          setGroup(key);
          setOpen({ ...open, ['view-' + key]: group !== key || !open['view-' + key] });
        } else {
          w.setScope(key);
          w.setTag('');
        }
      }}><Icon size={16} /><span>{label}</span><small>{scopePapers(papers, key, categories).length}</small></button>
      {showVirtual && group === key && <div className="tree-indent">{scopePapers(papers, key, categories).map(selectPaper)}</div>}
    </div>)}</div>
    <div className="side-section side-heading category-heading"><span>Categories</span><button className="icon-button" title="New category" aria-label="New category" disabled={!w.client}
      onClick={() => w.setDialog({ type: 'category' })}><FolderPlus size={16} /></button></div>
    <div className="side-links categories">{categories.filter(c => !c.parent_id).sort((a, b) => a.order - b.order).map(renderCategory)}</div>
    {w.client && <button className="side-row manage-tags" onClick={() => w.setDialog({ type: 'tags' })}><Settings2 size={15} /><span>Manage tags</span></button>}
    <div className="side-bottom">
      <i className={w.client ? 'connected' : ''} />
      <div><strong>{w.client ? 'GitHub connected' : w.isDemo ? 'Example library' : 'GitHub disconnected'}</strong><span>{w.client?.repository ?? (w.isDemo ? 'Read-only workspace' : 'Personal workspace')}</span></div>
    </div>
  </aside>;
}
