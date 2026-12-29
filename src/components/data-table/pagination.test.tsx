import { type ReactTable } from '@tanstack/react-table'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { type DataTableFeatures } from './features'
import { DataTablePagination } from './pagination'

function createPaginationTable() {
  return {
    state: { pagination: { pageIndex: 0, pageSize: 10 } },
    getPageCount: () => 3,
    getCanPreviousPage: () => false,
    getCanNextPage: () => true,
    previousPage: vi.fn(),
    nextPage: vi.fn(),
    setPageIndex: vi.fn(),
    setPageSize: vi.fn(),
  } as unknown as ReactTable<DataTableFeatures, Record<string, unknown>>
}

describe('DataTablePagination', () => {
  it('names the rows-per-page select by its visible label', async () => {
    const screen = await render(
      <DataTablePagination table={createPaginationTable()} />
    )

    const select = screen.getByRole('combobox', { name: 'Rows per page' })
    await expect.element(select).toBeInTheDocument()
    await expect.element(select).toHaveTextContent('10')
  })
})
