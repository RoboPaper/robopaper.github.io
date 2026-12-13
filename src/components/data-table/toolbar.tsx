import { Cross2Icon } from '@radix-ui/react-icons';
import type { Table } from '@tanstack/react-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataTableFacetedFilter } from './faceted-filter';
import { DataTableViewOptions } from './view-options';

export type Facet = { columnId: string; title: string; options: { label: string; value: string }[] };

export function DataTableToolbar<TData>({ table, filters, tableView, onReset, showFacets = true, externalFilters = false }: {
  table: Table<TData>; filters: Facet[]; tableView: boolean; onReset: () => void; showFacets?: boolean; externalFilters?: boolean;
}) {
  const filtered = table.getState().columnFilters.length > 0 || Boolean(table.getState().globalFilter) || externalFilters;
  return <div className="library-toolbar flex flex-wrap items-center justify-between gap-2">
    <div className="flex flex-1 flex-wrap items-center gap-2">
      <Input type="search" aria-label="Search library" placeholder="Filter papers…" className="h-8 w-37.5 lg:w-62.5"
        value={table.getState().globalFilter} onChange={event => table.setGlobalFilter(event.target.value)} />
      {showFacets && filters.map(filter => <DataTableFacetedFilter key={filter.columnId} column={table.getColumn(filter.columnId)}
        title={filter.title} options={filter.options} />)}
      {filtered && <Button variant="ghost" size="sm" onClick={onReset}>Clear filters <Cross2Icon /></Button>}
    </div>
    {tableView && <DataTableViewOptions table={table} />}
  </div>;
}
