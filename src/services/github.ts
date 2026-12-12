import { indexes, validateLibrary } from './model';
import { resolvePdfStoragePath, uniquePdfPath } from './pdfPaths';
import type { Library, Paper } from './model';

export type Target = { owner: string; repo: string; branch: string };
export const defaultTarget: Target = { owner: 'RoboPaper', repo: 'paper-library', branch: 'main' };
type SHA = { sha: string };
type TreeEntry = { path: string; mode: '100644'; type: 'blob'; sha: string | null };
export type Write = { path: string; data: Uint8Array | null; from?: string };
export type Change = (fresh: Library) => { library: Library; files?: Write[] };

export class GitHubError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'GitHubError';
  }
}

export function base64(data: Uint8Array) {
  const segments: string[] = [];
  for (let i = 0; i < data.length; i += 8192) segments.push(String.fromCharCode(...data.subarray(i, i + 8192)));
  return btoa(segments.join(''));
}
/** Encode each POSIX path segment; never let a filename inject a URL separator. */
export const encodeGitHubPath = (path: string) => path.split('/').map(encodeURIComponent).join('/');
const raw = 'application/vnd.github.raw+json';
const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** Keep existing PDFs in sync with title/collection changes and legacy flat paths. */
export function normalizePdfPaths(library: Library, writes: Write[], repository: string) {
  const pending = new Set(writes.filter(write => write.data !== null).map(write => write.path.toLowerCase()));
  const reserved = new Set(library.papers.map(paper => paper.pdf.path.toLowerCase()));
  for (const paper of library.papers) {
    if (paper.pdf.repository.toLowerCase() !== repository.toLowerCase()) continue;
    const used = new Set(reserved);
    used.delete(paper.pdf.path.toLowerCase());
    const desired = uniquePdfPath(resolvePdfStoragePath(paper, library.categories), used);
    if (desired === paper.pdf.path || pending.has(paper.pdf.path.toLowerCase())) continue;
    writes.push({ path: desired, data: null, from: paper.pdf.path });
    writes.push({ path: paper.pdf.path, data: null });
    reserved.delete(paper.pdf.path.toLowerCase());
    reserved.add(desired.toLowerCase());
    paper.pdf.path = desired;
  }
}
const sleep = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  if (signal?.aborted) { reject(signal.reason); return; }
  const stop = () => { clearTimeout(timer); reject(signal?.reason); };
  const timer = setTimeout(() => { signal?.removeEventListener('abort', stop); resolve(); }, ms);
  signal?.addEventListener('abort', stop, { once: true });
});

export class GitHub {
  readonly repository: string;
  readonly prefix: string;
  readonly lifetime = new AbortController();
  private privateRepos = new Set<string>();

  constructor(readonly target: Target, private token: string) {
    const part = /^[A-Za-z0-9_.-]+$/;
    const { owner, repo, branch } = target;
    if (![owner, repo].every(v => part.test(v) && v !== '.' && v !== '..') ||
        !/^[\w./-]+$/.test(branch) || branch.includes('..') || branch.endsWith('.lock') ||
        branch.split('/').some(segment => !segment || segment.startsWith('.') || segment.endsWith('.'))) {
      throw new Error('Enter a valid GitHub owner, repository and branch.');
    }
    if (!token.trim()) throw new Error('Enter a GitHub access token.');
    this.repository = `${owner}/${repo}`;
    this.prefix = `/repos/${this.repository}`;
  }

  close() {
    this.token = '';
    this.lifetime.abort();
  }

  private async request(path: string, options: { method?: string; payload?: unknown; accept?: string; signal?: AbortSignal } = {}) {
    if (!this.token) throw new Error('Reconnect to GitHub.');
    const { method = 'GET', payload, accept = 'application/vnd.github+json', signal } = options;
    const signals = [this.lifetime.signal, AbortSignal.timeout(90_000)];
    if (signal) signals.push(signal);
    const controller = new AbortController();
    const combined = typeof AbortSignal.any === 'function' ? AbortSignal.any(signals) : controller.signal;
    const abort = (event: Event) => controller.abort((event.target as AbortSignal).reason);
    if (combined === controller.signal) signals.forEach(source => source.aborted ? controller.abort(source.reason) : source.addEventListener('abort', abort, { once: true }));
    let response: Response;
    try {
      response = await fetch(`https://api.github.com${path}`, {
        method, headers: { Authorization: `Bearer ${this.token}`, Accept: accept, ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }) },
        body: payload === undefined ? undefined : JSON.stringify(payload),
        cache: 'no-store', credentials: 'omit', redirect: 'error', signal: combined,
      });
    } catch (error) {
      if (this.lifetime.signal.aborted || signal?.aborted) throw error;
      throw new GitHubError(0, 'GitHub could not be reached or the request timed out. Check your connection and retry.');
    } finally {
      if (combined === controller.signal) signals.forEach(source => source.removeEventListener('abort', abort));
    }
    if (response.ok) return response;
    const status = response.status;
    if (status === 429 || response.headers.get('x-ratelimit-remaining') === '0' || response.headers.has('retry-after')) {
      throw new GitHubError(429, 'GitHub rate limit reached. Wait before retrying.');
    }
    const messages: Record<number, string> = {
      401: 'GitHub rejected the token. It may be invalid or expired. Connect again in Settings.',
      403: 'GitHub denied access. Verify repository permissions, organization approval and branch rules.',
      404: 'GitHub could not find the repository, branch, file or workflow. Check the connection and token permissions.',
      409: 'The GitHub branch changed during this operation.',
      422: 'GitHub rejected this change. Check branch rules and payload size.',
    };
    throw new GitHubError(status, messages[status] ?? `GitHub request failed (HTTP ${status}).`);
  }

  async json<T>(path: string, options?: Parameters<GitHub['request']>[1]): Promise<T> {
    return (await this.request(path, options)).json() as Promise<T>;
  }

  private async assertPrivate(repo: string) {
    if (this.privateRepos.has(repo.toLowerCase())) return;
    const data = await this.json<{ private: boolean }>(`/repos/${repo}`);
    if (!data.private) throw new Error('RoboPaper requires a private data repository.');
    this.privateRepos.add(repo.toLowerCase());
  }

  async connect() {
    const account = await this.json<{ login: string }>('/user');
    await this.assertPrivate(this.repository);
    const { library } = await this.snapshot();
    return { account: account.login, library };
  }

  async head() {
    const ref = await this.json<{ object: SHA }>(`${this.prefix}/git/ref/heads/${encodeGitHubPath(this.target.branch)}`);
    return ref.object.sha;
  }

  async content(path: string, ref: string, repo = this.repository, signal?: AbortSignal) {
    return this.request(`/repos/${repo}/contents/${encodeGitHubPath(path)}?ref=${encodeURIComponent(ref)}`, { accept: raw, signal });
  }

  async snapshot() {
    const head = await this.head();
    const [papers, categories, tags] = await Promise.all([
      this.content('data/papers.json', head).then(async response => indexes.papers.parse(await response.json())),
      this.content('data/categories.json', head).then(async response => indexes.categories.parse(await response.json())),
      this.content('data/tags.json', head).then(async response => indexes.tags.parse(await response.json())),
    ]);
    return { head, library: validateLibrary({ papers: papers.papers, categories: categories.categories, tags: tags.tags }) };
  }

  async pdf(pdf: Paper['pdf'], signal?: AbortSignal, progress?: (bytes: number) => void) {
    await this.assertPrivate(pdf.repository);
    const home = pdf.repository.toLowerCase() === this.repository.toLowerCase();
    const ref = home ? this.target.branch : (await this.json<{ default_branch: string }>(`/repos/${pdf.repository}`)).default_branch;
    const response = await this.content(pdf.path, ref, pdf.repository, signal);
    if (!response.body || !progress) return checkedPDF(new Uint8Array(await response.arrayBuffer()), pdf);
    const reader = response.body.getReader();
    const data = new Uint8Array(pdf.size_bytes);
    let offset = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (offset + value.length > data.length) throw new Error('The PDF exceeds its indexed size. Refresh the library.');
        data.set(value, offset);
        offset += value.length;
        progress(offset);
      }
    } finally {
      await reader.cancel().catch(() => undefined);
    }
    return checkedPDF(data.subarray(0, offset), pdf);
  }

  async commit(message: string, change: Change) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const { head, library } = await this.snapshot();
      const plan = change(structuredClone(library));
      const writes = [...(plan.files ?? [])];
      normalizePdfPaths(plan.library, writes, this.repository);
      validateLibrary(plan.library);
      for (const key of ['papers', 'categories', 'tags'] as const) {
        if (JSON.stringify(library[key]) !== JSON.stringify(plan.library[key])) {
          writes.push({ path: `data/${key}.json`, data: encoder.encode(JSON.stringify({ schema_version: 1, [key]: plan.library[key] }, null, 2) + '\n') });
        }
      }
      if (!writes.length) return library;
      const parent = await this.json<{ tree: SHA }>(`${this.prefix}/git/commits/${head}`);
      const merged = new Map<string, Write>();
      for (const write of writes) {
        const key = write.path.toLowerCase();
        const previous = merged.get(key);
        if (!previous || write.data !== null || write.from) merged.set(key, write);
      }
      const finalWrites = [...merged.values()];
      let treePaths: Map<string, string> | undefined;
      if (finalWrites.some(write => write.from)) {
        const data = await this.json<{ tree: { path: string; sha: string; type: string }[]; truncated?: boolean }>(
          `${this.prefix}/git/trees/${parent.tree.sha}?recursive=1`);
        if (data.truncated) throw new Error('The repository tree is too large to move a PDF. Refresh and retry.');
        treePaths = new Map(data.tree.filter(entry => entry.type === 'blob').map(entry => [entry.path, entry.sha]));
      }
      const tree = await Promise.all(finalWrites.map(async ({ path, data, from }): Promise<TreeEntry> => {
        let sha: string | null = null;
        if (data !== null) {
          const blob = await this.json<SHA>(`${this.prefix}/git/blobs`, {
            method: 'POST', payload: { content: base64(data), encoding: 'base64' },
          });
          sha = blob.sha;
        } else if (from) {
          sha = treePaths?.get(from) ?? null;
          if (!sha) throw new Error(`The PDF to move was not found at ${from}. Refresh and retry.`);
        }
        return { path, mode: '100644', type: 'blob', sha };
      }));
      const built = await this.json<SHA>(`${this.prefix}/git/trees`, { method: 'POST', payload: { base_tree: parent.tree.sha, tree } });
      const commit = await this.json<SHA>(`${this.prefix}/git/commits`, { method: 'POST', payload: { message, tree: built.sha, parents: [head] } });
      let advanced = false;
      try {
        const ref = await this.json<{ object: SHA }>(`${this.prefix}/git/refs/heads/${encodeGitHubPath(this.target.branch)}`, {
          method: 'PATCH', payload: { sha: commit.sha, force: false },
        });
        advanced = ref.object.sha === commit.sha;
      } catch (error) {
        if (!(error instanceof GitHubError) || ![0, 409, 422].includes(error.status)) throw error;
        const current = await this.head();
        if (current === commit.sha) advanced = true;
        else if (current !== head) {
          const diff = await this.json<{ status: string }>(`${this.prefix}/compare/${commit.sha}...${current}`);
          if (['ahead', 'identical'].includes(diff.status)) advanced = true;
        } else if (error.status === 422) throw error;
      }
      if (advanced) {
        const current = await this.head().catch(() => commit.sha);
        if (current === commit.sha) return plan.library;
        return (await this.snapshot()).library;
      }
      await sleep(200 * (attempt + 1), this.lifetime.signal);
    }
    throw new Error('The library changed repeatedly. Refresh and retry.');
  }

  async importJob<T>(stage: 'preview' | 'import', payload: Record<string, string>, onStatus: (value: string) => void, signal?: AbortSignal): Promise<T> {
    const id = crypto.randomUUID();
    const workflow = `${this.prefix}/actions/workflows/import_arxiv.yml`;
    const resultRef = `robopaper-jobs/${id}`;
    const response = await this.request(`${workflow}/dispatches`, {
      method: 'POST', payload: { ref: this.target.branch, inputs: { ...payload, stage, request_id: id } }, signal,
    }).catch(error => {
      if (error instanceof GitHubError && error.status === 0) return undefined;
      throw error;
    });
    const data = response?.status === 200 ? await response.json() as { workflow_run_id?: number } : undefined;
    let runId = data?.workflow_run_id;
    for (let tries = 0; tries < 150; tries++) {
      type Run = { id: number; display_title: string; status: string; conclusion: string | null };
      const run: Run | undefined = runId
        ? await this.json<Run>(`${this.prefix}/actions/runs/${runId}`, { signal })
        : (await this.json<{ workflow_runs: Run[] }>(`${workflow}/runs?event=workflow_dispatch&branch=${encodeURIComponent(this.target.branch)}&per_page=50`, { signal }))
          .workflow_runs.find(item => item.display_title === `RoboPaper ${stage} ${id}`);
      runId = run?.id;
      if (run?.status === 'completed') {
        try {
          const result = await this.content('result.json', resultRef, this.repository, signal).catch(error => {
            if (error instanceof GitHubError && error.status === 404) {
              throw new Error(`GitHub Actions ended with ${run.conclusion ?? 'an unknown status'} before publishing a result. Check run #${run.id}.`);
            }
            throw error;
          });
          const out = await result.json() as { ok: boolean; value: T; error?: string };
          if (run.conclusion !== 'success' || !out.ok) throw new Error(out.error || `Workflow finished with ${run.conclusion}.`);
          return out.value;
        } finally {
          await this.request(`${this.prefix}/git/refs/heads/${encodeGitHubPath(resultRef)}`, { method: 'DELETE' }).catch(() => undefined);
        }
      }
      onStatus(run?.status === 'in_progress'
        ? (stage === 'preview' ? 'Fetching metadata…' : 'Workflow running · downloading or saving PDF…') : 'Waiting for GitHub Actions…');
      await sleep(4000, signal);
    }
    throw new Error('GitHub Actions did not finish in time. Check Actions and refresh before retrying.');
  }
}

export async function digest(data: Uint8Array) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data.slice().buffer));
  return Array.from(hash, value => value.toString(16).padStart(2, '0')).join('');
}
async function checkedPDF(data: Uint8Array, pdf: Paper['pdf']) {
  if (data.length !== pdf.size_bytes || decoder.decode(data.subarray(0, 5)) !== '%PDF-' ||
      await digest(data) !== pdf.sha256) throw new Error('The PDF does not match the library index. Refresh and retry.');
  return data;
}
