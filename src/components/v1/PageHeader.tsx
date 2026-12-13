import { Plus } from 'lucide-react';
import { useWorkspace } from '@/app/workspace';
import { SearchButton, PrimaryAction } from './Surface';

export function PageActions({ onAdd }: { onAdd?: () => void }) {
  const w = useWorkspace();
  return <div className="v1-page-actions">
    <SearchButton onClick={() => w.setDialog({ type: 'search' })} />
    <PrimaryAction onClick={onAdd ?? (() => w.add())}><Plus aria-hidden="true" /><span>Add paper</span></PrimaryAction>
  </div>;
}

export function PageHeader({ title, subtitle, kicker, onAdd }: { title: string; subtitle: string; kicker?: string; onAdd?: () => void }) {
  return <header className="v1-page-heading">
    {kicker && <p className="v1-page-kicker">{kicker}</p>}
    <div className="v1-page-heading-main">
      <div>
        <h1 className="v1-page-title">{title}</h1>
        <p className="v1-page-subtitle">{subtitle}</p>
      </div>
      <PageActions onAdd={onAdd} />
    </div>
  </header>;
}
