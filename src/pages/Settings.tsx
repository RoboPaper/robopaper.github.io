import { CircleCheck, Database, Download, ExternalLink, GitFork, KeyRound, Monitor, Moon, RefreshCw, Sun } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { readPref } from '../app/preferences';
import { messages, useWorkspace } from '../app/workspace';
import { ErrorText } from '../components/Controls';
import { Main } from '../components/layout/main';
import { Card } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { defaultTarget } from '../services/github';
import { bibtex, download } from '../services/model';

import type { Theme } from '../context/theme-provider';
export default function Settings({ theme, setTheme }: { theme: Theme; setTheme: (theme: Theme) => void }) {
  const w = useWorkspace();
  const [target, setTarget] = useState(() => w.client?.target ?? readPref('target', defaultTarget));
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const total = w.client ? w.library.papers.reduce((sum, p) => sum + p.pdf.size_bytes, 0) : 0;
  async function connect(e: FormEvent, test = false) {
    e.preventDefault();
    if (busy) return;
    setError(''); setResult(''); setBusy(test ? 'Testing…' : 'Connecting…');
    try {
      const response = await w.connect({ owner: target.owner.trim(), repo: target.repo.trim(), branch: target.branch.trim() }, token.trim(), test);
      setResult(test ? `Read access verified as @${response.account}.` : `Connected as @${response.account}.`);
      if (!test) { setToken(''); w.notify('Connected to private library'); }
    } catch (e) { setError(messages(e)); }
    finally { setBusy(''); }
  }
  return <Main fluid id="main" className="settings">
    <div className="workspace-heading"><div><div className="eyebrow">Workspace preferences</div><h1>Settings</h1><p>Manage your library connection, appearance and exports.</p></div></div>
    <Card className="settings-card">
      <div className="settings-heading"><span className="metric-icon"><GitFork size={20} /></span><div><h2>GitHub connection</h2><p>Use a fine-grained token for your private paper library.</p></div><span className={`connection-pill ${w.client ? 'enabled' : ''}`}><i />{w.client ? 'Connected' : 'Disconnected'}</span></div>
      <form className="form-stack" onSubmit={e => void connect(e)}>
        <div className="connection-grid">
          <label>Repository owner<Input value={target.owner} required onChange={e => setTarget({ ...target, owner: e.target.value })} /></label>
          <label>Repository name<Input value={target.repo} required onChange={e => setTarget({ ...target, repo: e.target.value })} /></label>
          <label>Branch<Input value={target.branch} required onChange={e => setTarget({ ...target, branch: e.target.value })} /></label>
        </div>
        <label>Personal access token<Input type="password" autoComplete="off" spellCheck={false} value={token} placeholder="github_pat_…" onChange={e => setToken(e.target.value)} /></label>
        <div className="token-help"><KeyRound size={16} /><div>Give the token access to the private data repository. Set Contents and Actions to Read and write, and Metadata to Read. The token stays in this page session.
          <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">Create fine-grained token <ExternalLink size={13} /></a></div></div>
        <ErrorText error={error} />
        {result && <div className="success-text" role="status"><CircleCheck size={16} />{result}</div>}
        <div className="row-actions">
          <button className="primary" disabled={!token.trim() || Boolean(busy)}>{busy || 'Connect'}</button>
          <button className="subtle" type="button" disabled={!token.trim() || Boolean(busy)} onClick={e => void connect(e, true)}>Test connection</button>
          {w.client && <button className="subtle" type="button" disabled={Boolean(busy) || w.pending} onClick={() => { w.disconnect(); setResult(''); w.notify('Disconnected from GitHub'); }}>Disconnect</button>}
        </div>
      </form>
    </Card>
    <Card className="settings-card">
      <div className="settings-heading"><span className="metric-icon"><Sun size={20} /></span><div><h2>Appearance</h2><p>Choose a theme for the workspace.</p></div></div>
      <div className="segmented appearance-options">{([['light', Sun], ['dark', Moon], ['system', Monitor]] as const).map(([option, Icon]) => <button key={option} aria-pressed={option === theme} className={option === theme ? 'on' : ''} onClick={() => setTheme(option)}><Icon size={17} />{option}</button>)}</div>
      <label className="check"><input type="checkbox" checked={w.demo} onChange={e => w.setDemo(e.target.checked)} /> Show the read-only example library when disconnected</label>
    </Card>
    <Card className="settings-card">
      <div className="settings-heading"><span className="metric-icon"><Database size={20} /></span><div><h2>Library data</h2><p>{w.client ? `${w.library.papers.length} papers · ${(total / (1024 * 1024)).toFixed(2)} MiB of referenced PDFs` : 'Connect your library to refresh or export your data.'}</p></div></div>
      {total >= 800 * 1024 * 1024 && <div className="error-text">Referenced PDFs are approaching 1 GiB. Git history can use additional space.</div>}
      <div className="row-actions">
        <button className="subtle" disabled={!w.client || w.pending} onClick={() => void w.refresh()}><RefreshCw size={15} />Refresh library</button>
        {w.client && <button className="subtle" onClick={() => w.setDialog({ type: 'tags' })}>Manage tags</button>}
        <button className="subtle" disabled={!w.client} onClick={() => download(new Blob([JSON.stringify({ schema_version: 1, ...w.library }, null, 2)], { type: 'application/json' }), 'robopaper-library.json')}><Download size={15} />Export JSON</button>
        <button className="subtle" disabled={!w.client} onClick={() => download(new Blob([w.library.papers.map(bibtex).join('\n\n')], { type: 'text/plain' }), 'robopaper.bib')}><Download size={15} />Export BibTeX</button>
      </div>
    </Card>
  </Main>;
}
