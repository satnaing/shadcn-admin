import {
  type ColumnDef,
  filterFn_arrIncludes,
  filterFn_equals,
  filterFn_inDateRange,
  filterFn_inNumberRange,
  filterFn_includesString,
  filterFn_weakEquals,
  sortFn_alphanumeric,
  sortFn_datetime,
  sortFn_text,
  useTable,
} from '@tanstack/react-table'
import { describe, expect, it } from 'vitest'
import { renderHook } from 'vitest-browser-react'
import { type DataTableFeatures, dataTableFeatures } from './features'

type Row = { value: unknown }

const columns: ColumnDef<DataTableFeatures, Row>[] = [
  { id: 'value', accessorFn: (row) => row.value },
]

async function getColumn(values: unknown[]) {
  const data = values.map((value) => ({ value }))
  const { result } = await renderHook(() =>
    useTable({ features: dataTableFeatures, columns, data })
  )
  return result.current.getColumn('value')!
}

// 'auto' picks a fn by the column's values, then looks it up in the
// registered fns. A missing registration means the filter or sort is skipped.
describe('dataTableFeatures', () => {
  it.each([
    ['string', ['a'], filterFn_includesString],
    ['number', [1], filterFn_inNumberRange],
    ['boolean', [true], filterFn_equals],
    ['array', [['a']], filterFn_arrIncludes],
    ['date', [new Date(2026, 0, 1)], filterFn_inDateRange],
    ['object', [{ a: 1 }], filterFn_equals],
    ['other', [1n], filterFn_weakEquals],
  ])('registers the auto filter fn for %s values', async (_, values, fn) => {
    const column = await getColumn(values)
    expect(column.getAutoFilterFn()).toBe(fn)
  })

  it.each([
    ['mixed text and numbers', ['bug 10'], sortFn_alphanumeric],
    ['plain text', ['bug'], sortFn_text],
    ['date', [new Date(2026, 0, 1)], sortFn_datetime],
  ])('registers the auto sort fn for %s', async (_, values, fn) => {
    const column = await getColumn(values)
    expect(column.getAutoSortFn()).toBe(fn)
  })
})
