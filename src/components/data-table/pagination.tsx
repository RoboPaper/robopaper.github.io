// Adapted from Shadcn Admin's data-table pagination.
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Table } from '@tanstack/react-table';
import { getPageNumbers } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export function DataTablePagination<Data>({ table }: { table: Table<Data> }) {
  const { pageIndex, pageSize } = table.getState().pagination;
  const total = table.getFilteredRowModel().rows.length;
  const pages = Math.max(1, table.getPageCount());
  const current = Math.min(pageIndex + 1, pages);
  return <footer className="table-footer" aria-label="Paper library pagination">
    <span>{total ? `${(current - 1) * pageSize + 1}–${Math.min(current * pageSize, total)} of ${total} papers` : '0 papers'}</span>
    <div>
      <Button variant="ghost" className="icon-button" aria-label="Previous library page" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}><ChevronLeft size={17} /></Button>
      {pages === 1 ? <span>1 / 1</span> : getPageNumbers(current, pages).map((number, index) => typeof number === 'number'
        ? <Button key={number} variant="ghost" className={`icon-button ${current === number ? 'on' : ''}`} aria-current={current === number ? 'page' : undefined}
          aria-label={`Library page ${number}`} onClick={() => table.setPageIndex(number - 1)}>{number}</Button>
        : <span key={index} aria-hidden="true">…</span>)}
      <Button variant="ghost" className="icon-button" aria-label="Next library page" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}><ChevronRight size={17} /></Button>
    </div>
  </footer>;
}
