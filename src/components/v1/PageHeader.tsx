import { Plus } from 'lucide-react';
import { useWorkspace } from '@/app/workspace';
import { GlassSearch, PrimaryAction } from './Glass';
import { NowReadingShortcut } from './NowReading';

export function PageActions({ paperId, onAdd }: { paperId?: string; onAdd?: () => void }) {
  const w = useWorkspace();
  return <div className="v1-page-actions">
    <GlassSearch onClick={() => w.setDialog({ type: 'search' })} />
    <PrimaryAction onClick={onAdd ?? (() => w.add())}><Plus aria-hidden="true" /><span>Add paper</span></PrimaryAction>
    <NowReadingShortcut paperId={paperId} />
  </div>;
}

export function PageHeader({ title, subtitle, kicker, paperId, onAdd }: { title: string; subtitle: string; kicker?: string; paperId?: string; onAdd?: () => void }) {
  return <header className="v1-page-heading">
    {kicker && <p className="v1-page-kicker">{kicker}</p>}
    <div className="v1-page-heading-main">
      <div>
        <h1 className="v1-page-title">{title}</h1>
        <p className="v1-page-subtitle">{subtitle}</p>
      </div>
      <PageActions paperId={paperId} onAdd={onAdd} />
    </div>
  </header>;
}
