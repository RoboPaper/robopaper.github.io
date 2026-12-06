import { MoreHorizontal } from 'lucide-react';
import { useState } from 'react';
import { messages, paperPatch, useWorkspace } from '@/app/workspace';
import { bibtex, download, statuses } from '@/services/model';
import type { Paper } from '@/services/model';
import { statusLabel } from './Controls';
import { Button } from './ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
  DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from './ui/dropdown-menu';

export function PaperRowActions({ paper }: { paper: Paper }) {
  const w = useWorkspace();
  const [loading, setLoading] = useState(false);
  const disabled = !w.client || w.pending;
  return <DropdownMenu modal={false}>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="icon" className="size-8 data-[state=open]:bg-muted" aria-label="Open paper actions"><MoreHorizontal /></Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-44">
      <DropdownMenuItem onSelect={() => w.open(paper.id)}>Open</DropdownMenuItem>
      <DropdownMenuItem disabled={disabled} onSelect={() => w.setDialog({type:'edit', paper})}>Edit</DropdownMenuItem>
      <DropdownMenuItem disabled={disabled} onSelect={() => w.setDialog({type:'move', paper})}>Move to collection</DropdownMenuItem>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger disabled={disabled}>Change status</DropdownMenuSubTrigger>
        <DropdownMenuSubContent>{statuses.map(status => <DropdownMenuItem key={status} disabled={paper.status === status}
          onSelect={() => void w.quick('Updated reading status', data => paperPatch(data, paper.id, {status}))}>{statusLabel[status]}</DropdownMenuItem>)}</DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuItem disabled={disabled} onSelect={() => w.setDialog({type:'paper-tags', paper})}>Manage tags</DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => void navigator.clipboard.writeText(bibtex(paper)).then(() => w.notify('BibTeX copied')).catch(error => w.notify(messages(error), true))}>Copy BibTeX</DropdownMenuItem>
      <DropdownMenuItem disabled={loading} onSelect={() => {
        setLoading(true);
        void w.pdf(paper).then(bytes => download(new Blob([bytes.slice().buffer], { type: 'application/pdf' }), (paper.short_title || paper.title) + '.pdf'))
          .catch(error => w.notify(messages(error), true)).finally(() => setLoading(false));
      }}>Download PDF</DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" disabled={disabled} onSelect={() => w.setDialog({type:'delete', paper})}>Delete</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}
