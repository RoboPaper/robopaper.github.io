import { ArrowRight, ArrowUpRight, BookOpen, FileText, Folder, Inbox, LibraryBig, MessageSquare, GitFork, Mail, Newspaper, Plus } from 'lucide-react';
import { useWorkspace } from '@/app/workspace';
import { Main } from '@/components/layout/main';
import { StatusPill } from '@/components/Controls';
import { withinCategory } from '@/components/Explorer';
import { CardHead, CardLink } from '@/components/v1/Glass';
import { PageHeader } from '@/components/v1/PageHeader';
import { readingProgress, savedPageCount } from '@/components/v1/reading';
import { recentPapers, sortCollections } from '@/services/libraryPresentation';

const links = [
  { name: 'ChatGPT', href: 'https://chatgpt.com/', Icon: MessageSquare },
  { name: 'GitHub', href: 'https://github.com/', Icon: GitFork },
  { name: '北航邮箱', href: 'https://mail.buaa.edu.cn/', Icon: Mail },
  { name: 'AIHOT', href: 'https://aihot.news/', Icon: Newspaper },
];
const date = (value: string | null) => value ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Ready when you are';

export default function Overview() {
  const w = useWorkspace();
  const { papers, categories } = w.library;
  const read = recentPapers(papers);
  const last = papers.find(p => p.id === w.lastPaper && p.status !== 'completed') ?? read.find(p => p.status !== 'completed');
  const collections = sortCollections(categories).slice(0, 5);
  const unfiled = papers.filter(p => !p.category_ids.length);
  const completed = papers.filter(p => p.status === 'completed').length;
  const recent = [...papers].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '')).slice(0, 5);
  const totalPages = last ? savedPageCount(last) : 0;
  const page = last ? Math.min(last.reading_progress.page, totalPages || last.reading_progress.page) : 0;
  const percent = readingProgress(page, totalPages);
  const library = (scope: typeof w.scope = 'all') => { w.setScope(scope); w.setTag(''); location.hash = '/library'; };

  return <Main id="main" tabIndex={-1} className="v1-page v1-overview">
    <PageHeader title="Overview" subtitle="A quiet research workspace for the papers, collections and threads you are following." />
    <div className="v1-overview-grid">
      <div className="v1-overview-row v1-overview-row--primary">
        <section className="glass-v1 v1-card v1-continue" aria-label="Continue reading">
          <CardHead label="Continue reading" icon={<BookOpen />} aside={<span className="v1-meta-row">{last ? date(last.last_read_at) : ''}</span>} />
          {last ? <>
            <h2 className="v1-card-title">{last.title}</h2>
            <p className="v1-continue-authors">{last.authors.slice(0, 4).join(', ') || 'Authors not set'}{last.year ? ` · ${last.year}` : ''}</p>
            <div className="v1-continue-spacer" />
            <div className="v1-continue-foot">
              <div className="v1-continue-progress">
                <div className="v1-meta-row"><span>Page {page}{totalPages ? ` of ${totalPages}` : ''}</span><span>{percent}% read</span></div>
                <div className="v1-progress" aria-hidden="true"><span style={{ width: percent + '%' }} /></div>
              </div>
              <button type="button" className="primary-action v1-resume" onClick={() => w.open(last.id)}>Resume reading <ArrowRight aria-hidden="true" /></button>
            </div>
          </> : <>
            <h2 className="v1-card-title">Find your next moment of insight.</h2>
            <p className="v1-card-body">Bring a paper. Keep your reading and research together.</p>
            <div className="v1-continue-spacer" />
            <button type="button" className="primary-action v1-resume" onClick={() => w.add()}><Plus aria-hidden="true" />Add your first paper</button>
          </>}
        </section>

        <section className="glass-v1 v1-card v1-rhythm" aria-label="Reading rhythm">
          <CardHead label="Reading rhythm" aside={<button type="button" className="v1-card-link" onClick={() => library('read')}>Library <ArrowUpRight /></button>} />
          <div className="v1-rhythm-total"><strong>{papers.length}</strong><span>papers in your library</span></div>
          <div className="v1-metrics">
            <button type="button" className="v1-metric" onClick={() => library('read')}><strong>{read.length}</strong><span>Papers opened</span></button>
            <button type="button" className="v1-metric" onClick={() => library('read')}><strong>{completed}</strong><span>Completed</span></button>
            <button type="button" className="v1-metric" onClick={() => library('inbox')}><strong>{unfiled.length}</strong><span>Unfiled</span></button>
          </div>
          <div className="v1-week" aria-label="Latest paper visits over seven days">
            {Array.from({ length: 7 }, (_, i) => {
              const day = new Date();
              day.setDate(day.getDate() - 6 + i);
              const key = day.toLocaleDateString();
              const count = read.filter(p => new Date(p.last_read_at!).toLocaleDateString() === key).length;
              return <div key={i} title={`${key}: ${count} latest paper visits`}><span style={{ height: Math.min(54, 5 + count * 11) }} /><small>{day.toLocaleDateString('en', { weekday: 'narrow' })}</small></div>;
            })}
          </div>
          <p className="v1-week-note">Based on each paper&apos;s most recent visit</p>
        </section>

        <section className="glass-v1 v1-card v1-collections-card" aria-label="Research collections">
          <CardHead label="Research collections" icon={<Folder />} aside={<CardLink href="#/library" onClick={event => { event.preventDefault(); library(); }}>View library <ArrowRight /></CardLink>} />
          <div className="v1-collection-list">
            {collections.map(category => {
              const ids = withinCategory(categories, category.id);
              const count = papers.filter(p => p.category_ids.some(id => ids.has(id))).length;
              return <button type="button" key={category.id} className="v1-collection-row" onClick={() => library(`category:${category.id}`)}>
                <Folder aria-hidden="true" /><strong>{category.name}</strong><small>{count} {count === 1 ? 'paper' : 'papers'}</small><ArrowUpRight className="v1-row-arrow" aria-hidden="true" />
              </button>;
            })}
            {!collections.length && <div className="v1-overview-empty"><Folder /><span>A space for every research direction.</span><button type="button" className="v1-card-link" disabled={!w.client} onClick={() => w.setDialog({ type: 'category' })}>New collection <Plus /></button></div>}
          </div>
        </section>
      </div>

      <div className="v1-overview-row v1-overview-row--secondary">
        <section className="glass-v1 v1-card v1-recent-card" aria-label="Recently added">
          <CardHead label="Recently added" icon={<LibraryBig />} aside={<CardLink href="#/library" onClick={event => { event.preventDefault(); library('added'); }}>View all <ArrowRight /></CardLink>} />
          <div className="v1-recent-list">
            {recent.map(paper => <button type="button" key={paper.id} className="v1-recent-row" onClick={() => w.open(paper.id)}>
              <FileText aria-hidden="true" />
              <span className="v1-recent-copy"><strong title={paper.title}>{paper.short_title || paper.title}</strong><small>{paper.authors.slice(0, 2).join(', ') || 'Authors not set'}{paper.year ? ` · ${paper.year}` : ''}</small></span>
              <StatusPill status={paper.status} />
            </button>)}
            {!recent.length && <div className="v1-overview-empty"><LibraryBig /><span>Your library starts here.</span><button type="button" className="v1-card-link" onClick={() => w.add()}>Add paper <Plus /></button></div>}
          </div>
        </section>

        <section className="glass-v1 v1-card v1-footer-strip" aria-label="Inbox and research links">
          <CardHead label="Inbox & research links" icon={<Inbox />} />
          <div className="v1-inbox-main">
            <strong>{unfiled.length}</strong>
            <p>{unfiled.length === 1 ? 'paper is' : 'papers are'} waiting in Inbox.</p>
          </div>
          <button type="button" className="glass-pill v1-inbox-action" onClick={() => library('inbox')}>Organize Inbox <ArrowRight /></button>
          <div className="v1-inbox-links">
            <p className="v1-inbox-label">Research links</p>
            <div className="v1-footer-links">
              {links.map(({ name, href, Icon }) => <a key={name} href={href} target="_blank" rel="noopener noreferrer">{name}<Icon /></a>)}
            </div>
          </div>
        </section>
      </div>
    </div>
  </Main>;
}
