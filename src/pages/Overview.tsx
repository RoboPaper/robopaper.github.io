import { AppWindow, ArrowRight, ArrowUpRight, FileText, Folder, Inbox, LibraryBig, MessageSquare, GitFork, Mail, Newspaper, Plus } from 'lucide-react';
import { useWorkspace } from '@/app/workspace';
import { Main } from '@/components/layout/main';
import { StatusPill } from '@/components/Controls';
import { withinCategory } from '@/components/Explorer';
import { CardHead, CardLink } from '@/components/Surface';
import { PageHeader } from '@/components/PageHeader';
import { recentPapers, sortCollections } from '@/services/libraryPresentation';

const researchLinks = [
  { id: 'chatgpt', name: 'ChatGPT', href: 'https://chatgpt.com/', Icon: MessageSquare },
  { id: 'github', name: 'GitHub', href: 'https://github.com/', Icon: GitFork },
  { id: 'buaa-mail', name: '北航邮箱', href: 'https://mail.buaa.edu.cn/', Icon: Mail },
  { id: 'aihot', name: 'AIHOT', href: 'https://aihot.news/', Icon: Newspaper },
];

export default function Overview() {
  const w = useWorkspace();
  const { papers, categories } = w.library;
  const read = recentPapers(papers);
  const collections = sortCollections(categories).slice(0, 5);
  const unfiled = papers.filter(p => !p.category_ids.length);
  const completed = papers.filter(p => p.status === 'completed').length;
  const recent = papers.toSorted((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '')).slice(0, 5);
  const library = (scope: typeof w.scope = 'all') => { w.setScope(scope); w.setTag(''); location.hash = '/library'; };

  return <Main id="main" tabIndex={-1} className="app-page app-overview">
    <PageHeader title="Overview" subtitle="A quiet research workspace for the papers, collections and threads you are following." />
    <div className="app-overview-grid">
      <section className="surface-panel app-card app-rhythm" aria-label="Reading rhythm">
        <CardHead label="Reading rhythm" aside={<button type="button" className="app-card-link" onClick={() => library('read')}>Library <ArrowUpRight /></button>} />
        <div className="app-rhythm-total"><strong>{papers.length}</strong><span>papers in your library</span></div>
        <div className="app-metrics">
          <button type="button" className="app-metric" onClick={() => library('read')}><strong>{read.length}</strong><span>Papers opened</span></button>
          <button type="button" className="app-metric" onClick={() => library('read')}><strong>{completed}</strong><span>Completed</span></button>
          <button type="button" className="app-metric" onClick={() => library('inbox')}><strong>{unfiled.length}</strong><span>Unfiled</span></button>
        </div>
        <div className="app-week" aria-label="Latest paper visits over seven days">
          {Array.from({ length: 7 }, (_, i) => {
            const day = new Date();
            day.setDate(day.getDate() - 6 + i);
            const key = day.toLocaleDateString();
            const count = read.filter(p => new Date(p.last_read_at!).toLocaleDateString() === key).length;
            return <div key={i} title={`${key}: ${count} latest paper visits`}><span style={{ height: Math.min(54, 5 + count * 11) }} /><small>{day.toLocaleDateString('en', { weekday: 'narrow' })}</small></div>;
          })}
        </div>
        <p className="app-week-note">Based on each paper&apos;s most recent visit</p>
      </section>

      <section className="surface-panel app-card app-collections-card" aria-label="Research collections">
        <CardHead label="Research collections" icon={<Folder />} aside={<CardLink href="#/library" onClick={event => { event.preventDefault(); library(); }}>View library <ArrowRight /></CardLink>} />
        <div className="app-collection-list">
          {collections.map(category => {
            const ids = withinCategory(categories, category.id);
            const count = papers.filter(p => p.category_ids.some(id => ids.has(id))).length;
            return <button type="button" key={category.id} className="app-collection-row" onClick={() => library(`category:${category.id}`)}>
              <Folder aria-hidden="true" /><strong>{category.name}</strong><small>{count} {count === 1 ? 'paper' : 'papers'}</small><ArrowUpRight className="app-row-arrow" aria-hidden="true" />
            </button>;
          })}
          {!collections.length && <div className="app-overview-empty"><Folder /><span>A space for every research direction.</span><button type="button" className="app-card-link" disabled={!w.client} onClick={() => w.setDialog({ type: 'category' })}>New collection <Plus /></button></div>}
        </div>
      </section>

      <section className="surface-panel app-card app-recent-card" aria-label="Recently added">
        <CardHead label="Recently added" icon={<LibraryBig />} aside={<CardLink href="#/library" onClick={event => { event.preventDefault(); library('added'); }}>View all <ArrowRight /></CardLink>} />
        <div className="app-recent-list">
          {recent.map(paper => <button type="button" key={paper.id} className="app-recent-row" onClick={() => w.open(paper.id)}>
            <FileText aria-hidden="true" />
            <span className="app-recent-copy"><strong title={paper.title}>{paper.short_title || paper.title}</strong><small>{paper.authors.slice(0, 2).join(', ') || 'Authors not set'}{paper.year ? ` · ${paper.year}` : ''}</small></span>
            <StatusPill status={paper.status} />
          </button>)}
          {!recent.length && <div className="app-overview-empty"><LibraryBig /><span>Your library starts here.</span><button type="button" className="app-card-link" onClick={() => w.add()}>Add paper <Plus /></button></div>}
        </div>
      </section>

      <div className="app-shortcuts">
        <section className="surface-panel app-card app-shortcut-card app-index" aria-label="Index">
          <CardHead label="Index" icon={<Inbox />} />
          <div className="app-index-body">
            <div className="app-index-main">
              <strong>{unfiled.length}</strong>
              <p>{unfiled.length === 1 ? 'paper is' : 'papers are'} waiting in Inbox.</p>
            </div>
            <button type="button" className="action-button app-index-action" onClick={() => library('inbox')}>Organize Inbox <ArrowRight /></button>
          </div>
        </section>

        <section className="surface-panel app-card app-shortcut-card app-research-links-card" aria-label="Research links">
          <CardHead label="Research links" icon={<AppWindow />} />
          <div className="app-research-links">
            {researchLinks.map(({ id, name, href, Icon }) => <a key={id} data-link-id={id} className="app-research-link" href={href} target="_blank" rel="noopener noreferrer" aria-label={name} title={`${name} (opens in a new tab)`}>
              <span>{name}</span><Icon aria-hidden="true" />
            </a>)}
          </div>
        </section>
      </div>
    </div>
  </Main>;
}
