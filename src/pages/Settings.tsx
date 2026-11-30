import { BookOpen, Database, Download, ExternalLink, GitFork, Palette, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { readPref, usePref } from '@/app/preferences';
import { messages, useWorkspace } from '@/app/workspace';
import { useLayout } from '@/context/layout-provider';
import { useTheme } from '@/context/theme-provider';
import { Choice, ErrorText } from '@/components/Controls';
import { Main } from '@/components/layout/main';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { isPersistentConnection, readSavedConnection, saveConnection } from '@/services/connectionStore';
import { defaultTarget } from '@/services/github';
import { bibtex, download } from '@/services/model';

const sections = [
  {value:'connection', label:'GitHub Connection', icon:GitFork},
  {value:'appearance', label:'Appearance', icon:Palette},
  {value:'reader', label:'Reader Preferences', icon:BookOpen},
  {value:'library', label:'Library Management', icon:Database},
  {value:'exports', label:'Import & Export', icon:Download},
] as const;
const href = (section: string) => section === 'connection' ? '#/settings' : '#/settings/' + section;

function ContentSection({title, description, children}: {title:string; description:string; children:ReactNode}) {
  return <section className="flex min-w-0 flex-1 flex-col">
    <div><h2 className="text-lg font-medium">{title}</h2><p className="text-sm text-muted-foreground">{description}</p></div>
    <Separator className="my-4" />
    <div className="w-full lg:max-w-xl">{children}</div>
  </section>;
}

function Connection() {
  const w = useWorkspace();
  const [target, setTarget] = useState(() => w.client?.target ?? readPref('target',defaultTarget));
  const [token, setToken] = useState('');
  const [remember, setRemember] = useState(() => isPersistentConnection());
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  async function connect(event: FormEvent, test = false) {
    event.preventDefault();
    if (busy || w.restoring) return;
    setError(''); setResult(''); setBusy(test ? 'Testing…' : 'Connecting…');
    try {
      const response = await w.connect({owner:target.owner.trim(),repo:target.repo.trim(),branch:target.branch.trim()},token.trim(),test,remember);
      setResult(test ? `Read access verified as @${response.account}.` : `Connected as @${response.account}.`);
      if (!test) {
        setToken('');
        w.notify(remember && !isPersistentConnection()
          ? 'Connected, but this browser blocked persistent storage. The connection lasts until this tab closes.'
          : 'Connected to private library', remember && !isPersistentConnection());
      }
    } catch (error) { setError(messages(error)); }
    finally { setBusy(''); }
  }
  function changeRemember(next: boolean) {
    setRemember(next);
    if (!w.client) return;
    const saved = readSavedConnection();
    if (saved) saveConnection(saved.value, next);
  }
  return <ContentSection title="GitHub connection" description="Connect your private paper library with a fine-grained token.">
    <form className="space-y-5" onSubmit={event => void connect(event)}>
      <Badge variant={w.client ? 'secondary' : 'outline'}>{w.restoring ? 'Connecting…' : w.client ? 'Connected' : 'Disconnected'}</Badge>
      <div className="grid gap-4 sm:grid-cols-3">
        <Label className="grid gap-2">Repository owner<Input value={target.owner} required onChange={e => setTarget({...target,owner:e.target.value})} /></Label>
        <Label className="grid gap-2">Repository name<Input value={target.repo} required onChange={e => setTarget({...target,repo:e.target.value})} /></Label>
        <Label className="grid gap-2">Branch<Input value={target.branch} required onChange={e => setTarget({...target,branch:e.target.value})} /></Label>
      </div>
      <Label className="grid gap-2">Personal access token<Input type="password" autoComplete="off" spellCheck={false} value={token} placeholder="github_pat_…" onChange={e => setToken(e.target.value)} /></Label>
      <p className="text-sm text-muted-foreground">Set Contents and Actions to Read and write. Metadata needs Read access. A tab session reconnects after a refresh; enable “Remember this device” to keep it after the browser closes.</p>
      <Label className="flex items-start gap-3 rounded-md border p-3">
        <Checkbox className="mt-0.5" checked={remember} onCheckedChange={checked => changeRemember(checked === true)} />
        <span className="grid gap-1 text-sm">
          <span className="font-medium">Remember this device</span>
          <span className="text-muted-foreground">Stores the token in this browser so the private library reconnects automatically. Remembered tokens can be read by scripts on this site; use only on a trusted device.</span>
        </span>
      </Label>
      <Button asChild variant="link" className="h-auto px-0"><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">Create fine-grained token <ExternalLink /></a></Button>
      <ErrorText error={error} />
      {result && <p className="text-sm" role="status">{result}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={!token.trim() || Boolean(busy) || w.restoring}>{busy || 'Connect'}</Button>
        <Button variant="outline" type="button" disabled={!token.trim() || Boolean(busy) || w.restoring} onClick={e => void connect(e,true)}>Test connection</Button>
        {w.client && <Button variant="outline" type="button" disabled={Boolean(busy) || w.pending} onClick={() => {w.disconnect(); setRemember(false); setResult(''); w.notify('Disconnected from GitHub');}}>Disconnect</Button>}
      </div>
    </form>
  </ContentSection>;
}

function Appearance() {
  const w = useWorkspace();
  const {theme,setTheme} = useTheme();
  const layout = useLayout();
  return <ContentSection title="Appearance" description="Customize the workspace theme and sidebar.">
    <div className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Theme</legend>
        <div className="flex flex-wrap gap-2">
          {(['light','dark','system'] as const).map(option =>
            <Button type="button" key={option} variant={option === theme ? 'default' : 'outline'} aria-pressed={option === theme} className="capitalize" onClick={() => setTheme(option)}>{option}</Button>)}
        </div>
      </fieldset>
      <Label className="grid gap-2">Sidebar layout<Choice label="Sidebar layout" value={layout.variant}
        options={['inset','sidebar','floating'].map(value => ({value,label:value}))} onChange={value => layout.setVariant(value as typeof layout.variant)} /></Label>
      <Label className="grid gap-2">Sidebar collapse<Choice label="Sidebar collapse" value={layout.collapsible}
        options={[{value:'icon',label:'Icon rail'},{value:'offcanvas',label:'Hide completely'}]} onChange={value => layout.setCollapsible(value as typeof layout.collapsible)} /></Label>
      <Label><Checkbox checked={w.demo} onCheckedChange={checked => w.setDemo(checked === true)} /> Show the read-only example library when disconnected</Label>
    </div>
  </ContentSection>;
}

function ReaderPreferences() {
  const [colors,setColors] = usePref('pdf-theme','auto');
  const [width,setWidth] = usePref('reader-inspector-width',22);
  const [,setRightOpen] = usePref('reader-right-open',true);
  return <ContentSection title="Reader preferences" description="Manage the PDF page palette and the document/details split.">
    <div className="space-y-5">
      <Label className="grid gap-2">Default PDF page colors<Choice label="Default PDF page colors" value={colors} onChange={setColors}
        options={[{value:'auto',label:'Auto'},{value:'original',label:'Original'},{value:'night',label:'Night'},{value:'sepia',label:'Sepia'}]} /></Label>
      <p className="text-sm text-muted-foreground">Saved panel widths: document {Math.round(100-width)}% / details {Math.round(width)}%</p>
      <Button variant="outline" onClick={() => {setWidth(22); setRightOpen(true);}}>Restore default layout</Button>
    </div>
  </ContentSection>;
}

function LibraryManagement() {
  const w = useWorkspace();
  const total = w.client ? w.library.papers.reduce((size,paper) => size + paper.pdf.size_bytes,0) : 0;
  return <ContentSection title="Library management" description={w.client ? `${w.library.papers.length} papers · ${(total/(1024*1024)).toFixed(2)} MiB of referenced PDFs` : 'Connect GitHub to refresh the library or organize its tags.'}>
    {total >= 800*1024*1024 && <ErrorText error="Referenced PDFs are approaching 1 GiB. Git history can use additional space." />}
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" disabled={!w.client || w.pending} onClick={() => void w.refresh()}><RefreshCw />Refresh library</Button>
      <Button variant="outline" disabled={!w.client} onClick={() => w.setDialog({type:'tags'})}>Manage tags</Button>
      <Button variant="outline" disabled={!w.client} onClick={() => w.setDialog({type:'category'})}>New category</Button>
    </div>
  </ContentSection>;
}

function Exports() {
  const w = useWorkspace();
  return <ContentSection title="Import & export" description="Add papers or export library metadata and citations.">
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => w.add('arxiv')} disabled={!w.client && !w.isDemo}>Import arXiv</Button>
      <Button variant="outline" disabled={!w.client} onClick={() => download(new Blob([JSON.stringify({schema_version:1,...w.library},null,2)],{type:'application/json'}),'robopaper-library.json')}>Export JSON</Button>
      <Button variant="outline" disabled={!w.client} onClick={() => download(new Blob([w.library.papers.map(bibtex).join('\n\n')],{type:'text/plain'}),'robopaper.bib')}>Export BibTeX</Button>
    </div>
  </ContentSection>;
}

export default function Settings({ section }: {section?:string}) {
  const selected = sections.find(item => item.value === section)?.value ?? 'connection';
  return <Main id="main" tabIndex={-1}>
    <div className="space-y-0.5">
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Settings</h1>
      <p className="text-muted-foreground">Manage your library connection, appearance and exports.</p>
    </div>
    <Separator className="my-4 lg:my-6" />
    <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:gap-12">
      <aside className="top-0 shrink-0 lg:sticky lg:w-1/5">
        <div className="p-1 md:hidden"><Choice label="Settings section" value={selected} options={[...sections]} onChange={value => {location.hash = href(value).slice(1);}} /></div>
        <ScrollArea orientation="horizontal" type="auto" className="hidden w-full min-w-40 bg-background px-1 py-2 md:block">
          <nav aria-label="Settings sections" className="flex gap-1 py-1 lg:flex-col">
            {sections.map(({value,label,icon:Icon}) => <Button asChild variant={selected === value ? 'secondary' : 'ghost'} className="justify-start" key={value}>
              <a href={href(value)} aria-current={selected === value ? 'page' : undefined}><Icon />{label}</a>
            </Button>)}
          </nav>
        </ScrollArea>
      </aside>
      <div className="flex min-w-0 flex-1 px-1">
        {selected === 'connection' ? <Connection /> : selected === 'appearance' ? <Appearance /> :
          selected === 'reader' ? <ReaderPreferences /> : selected === 'library' ? <LibraryManagement /> : <Exports />}
      </div>
    </div>
  </Main>;
}
