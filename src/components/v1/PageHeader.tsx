import { Plus } from 'lucide-react';
import { useWorkspace } from '@/app/workspace';
import { GlassSearch, PrimaryAction } from './Glass';
import { NowReadingShortcut } from './NowReading';

export function PageActions({ paperId, onAdd, showReaderShortcut = true }: { paperId?: string; onAdd?: () => void; showReaderShortcut?: boolean }) {
  const w = useWorkspace();
  return <div className="v1-page-actions">
    <GlassSearch onClick={() => w.setDialog({ type: 'search' })} />
    <PrimaryAction onClick={onAdd ?? (() => w.add())}><Plus aria-hidden="true" /><span>Add paper</span></PrimaryAction>
    {showReaderShortcut && <NowReadingShortcut paperId={paperId} />}
  </div>;
}

export function PageHeader({ title, subtitle, kicker, paperId, onAdd, showReaderShortcut = true }: { title: string; subtitle: string; kicker?: string; paperId?: string; onAdd?: () => void; showReaderShortcut?: boolean }) {
  return <header className="v1-page-heading">
    {kicker && <p className="v1-page-kicker">{kicker}</p>}
    <div className="v1-page-heading-main">
      <div>
        <h1 className="v1-page-title">{title}</h1>
        <p className="v1-page-subtitle">{subtitle}</p>
      </div>
      <PageActions paperId={paperId} onAdd={onAdd} showReaderShortcut={showReaderShortcut} />
    </div>
  </header>;
}
