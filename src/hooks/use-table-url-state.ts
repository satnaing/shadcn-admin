import { useMemo, useState } from 'react'
import type {
  ColumnFiltersState,
  OnChangeFn,
  PaginationState,
} from '@tanstack/react-table'

type SearchRecord = Record<string, unknown>

export type NavigateFn = (opts: {
  search:
    | true
    | SearchRecord
    | ((prev: SearchRecord) => Partial<SearchRecord> | SearchRecord)
  replace?: boolean
}) => void

type UseTableUrlStateParams = {
  search: SearchRecord
  navigate: NavigateFn
  pagination?: {
    pageKey?: string
    pageSizeKey?: string
    defaultPage?: number
    defaultPageSize?: number
  }
  globalFilter?: {
    enabled?: boolean
    key?: string
    trim?: boolean
  }
  columnFilters?: Array<
    | {
        columnId: string
        searchKey: string
        type?: 'string'
        // Optional transformers for custom types
        serialize?: (value: unknown) => unknown
        deserialize?: (value: unknown) => unknown
      }
    | {
        columnId: string
        searchKey: string
        type: 'array'
        serialize?: (value: unknown) => unknown
        deserialize?: (value: unknown) => unknown
      }
  >
}

type ColumnFilterConfig = NonNullable<
  UseTableUrlStateParams['columnFilters']
>[number]

// A column's filter value as the URL holds it: undefined when empty
function filterUrlValue(cfg: ColumnFilterConfig, filters: ColumnFiltersState) {
  const value = filters.find((f) => f.id === cfg.columnId)?.value
  if (cfg.type === 'string') {
    return typeof value === 'string' && value.trim() !== '' ? value : undefined
  }
  return Array.isArray(value) && value.length > 0 ? value : undefined
}

// Local state that follows the URL when it changes from outside (Back,
// Forward, a link), but not when the URL is only catching up to our own writes.
function useUrlBackedState<T>(urlValue: T, toUrlKey: (value: T) => string) {
  const urlKey = toUrlKey(urlValue)
  const [value, setValue] = useState(urlValue)
  const [seen, setSeen] = useState({ urlKey, pending: [] as string[] })

  if (seen.urlKey !== urlKey) {
    const ownWrite = seen.pending.indexOf(urlKey)
    if (ownWrite === -1) {
      setValue(urlValue)
      setSeen({ urlKey, pending: [] })
    } else {
      setSeen({ urlKey, pending: seen.pending.slice(ownWrite + 1) })
    }
  }

  const setLocal = (next: T) => {
    const nextKey = toUrlKey(next)
    setValue(next)
    setSeen((s) =>
      (s.pending[s.pending.length - 1] ?? s.urlKey) === nextKey
        ? s
        : { ...s, pending: [...s.pending, nextKey] }
    )
  }

  return [value, setLocal] as const
}

type UseTableUrlStateReturn = {
  // Global filter
  globalFilter?: string
  onGlobalFilterChange?: OnChangeFn<string>
  // Column filters
  columnFilters: ColumnFiltersState
  onColumnFiltersChange: OnChangeFn<ColumnFiltersState>
  // Pagination
  pagination: PaginationState
  onPaginationChange: OnChangeFn<PaginationState>
  // Helpers
  ensurePageInRange: (
    pageCount: number,
    opts?: { resetTo?: 'first' | 'last' }
  ) => void
}

export function useTableUrlState(
  params: UseTableUrlStateParams
): UseTableUrlStateReturn {
  const {
    search,
    navigate,
    pagination: paginationCfg,
    globalFilter: globalFilterCfg,
    columnFilters: columnFiltersCfg = [],
  } = params

  const pageKey = paginationCfg?.pageKey ?? ('page' as string)
  const pageSizeKey = paginationCfg?.pageSizeKey ?? ('pageSize' as string)
  const defaultPage = paginationCfg?.defaultPage ?? 1
  const defaultPageSize = paginationCfg?.defaultPageSize ?? 10

  const globalFilterKey = globalFilterCfg?.key ?? ('filter' as string)
  const globalFilterEnabled = globalFilterCfg?.enabled ?? true
  const trimGlobal = globalFilterCfg?.trim ?? true

  // Column filters as the URL holds them
  const urlColumnFilters: ColumnFiltersState = useMemo(() => {
    const collected: ColumnFiltersState = []
    for (const cfg of columnFiltersCfg) {
      const raw = (search as SearchRecord)[cfg.searchKey]
      const deserialize = cfg.deserialize ?? ((v: unknown) => v)
      if (cfg.type === 'string') {
        const value = (deserialize(raw) as string) ?? ''
        if (typeof value === 'string' && value.trim() !== '') {
          collected.push({ id: cfg.columnId, value })
        }
      } else {
        // default to array type
        const value = (deserialize(raw) as unknown[]) ?? []
        if (Array.isArray(value) && value.length > 0) {
          collected.push({ id: cfg.columnId, value })
        }
      }
    }
    return collected
  }, [columnFiltersCfg, search])

  // The column filters the URL ends up with once `filters` are written to it
  const toColumnFiltersUrlKey = (filters: ColumnFiltersState) =>
    JSON.stringify(columnFiltersCfg.map((cfg) => filterUrlValue(cfg, filters)))

  const [columnFilters, setColumnFilters] = useUrlBackedState(
    urlColumnFilters,
    toColumnFiltersUrlKey
  )

  const pagination: PaginationState = useMemo(() => {
    const rawPage = (search as SearchRecord)[pageKey]
    const rawPageSize = (search as SearchRecord)[pageSizeKey]
    const pageNum = typeof rawPage === 'number' ? rawPage : defaultPage
    const pageSizeNum =
      typeof rawPageSize === 'number' ? rawPageSize : defaultPageSize
    return { pageIndex: Math.max(0, pageNum - 1), pageSize: pageSizeNum }
  }, [search, pageKey, pageSizeKey, defaultPage, defaultPageSize])

  const onPaginationChange: OnChangeFn<PaginationState> = (updater) => {
    const next = typeof updater === 'function' ? updater(pagination) : updater
    const nextPage = next.pageIndex + 1
    const nextPageSize = next.pageSize
    navigate({
      search: (prev) => ({
        ...(prev as SearchRecord),
        [pageKey]: nextPage <= defaultPage ? undefined : nextPage,
        [pageSizeKey]:
          nextPageSize === defaultPageSize ? undefined : nextPageSize,
      }),
    })
  }

  const rawGlobalFilter = (search as SearchRecord)[globalFilterKey]
  const toGlobalFilterUrlKey = (value: string) =>
    trimGlobal ? value.trim() : value
  const [globalFilter, setGlobalFilter] = useUrlBackedState(
    typeof rawGlobalFilter === 'string' ? rawGlobalFilter : '',
    toGlobalFilterUrlKey
  )

  const onGlobalFilterChange: OnChangeFn<string> | undefined =
    globalFilterEnabled
      ? (updater) => {
          const next =
            typeof updater === 'function' ? updater(globalFilter) : updater
          const value = toGlobalFilterUrlKey(next)
          setGlobalFilter(next)
          // Only spaces changed: the URL and the rows stay, so does the page
          if (value === toGlobalFilterUrlKey(globalFilter)) return
          navigate({
            // Typing replaces the history entry, so one Back leaves the search
            replace: toGlobalFilterUrlKey(globalFilter) !== '',
            search: (prev) => ({
              ...(prev as SearchRecord),
              [pageKey]: undefined,
              [globalFilterKey]: value ? value : undefined,
            }),
          })
        }
      : undefined

  const onColumnFiltersChange: OnChangeFn<ColumnFiltersState> = (updater) => {
    const next =
      typeof updater === 'function' ? updater(columnFilters) : updater
    setColumnFilters(next)

    const patch: Record<string, unknown> = {}
    for (const cfg of columnFiltersCfg) {
      const value = filterUrlValue(cfg, next)
      const serialize = cfg.serialize ?? ((v: unknown) => v)
      patch[cfg.searchKey] = value === undefined ? undefined : serialize(value)
    }

    // Typing in a text filter that already has a value replaces the history
    // entry; a facet or a new text filter pushes one
    const changed = columnFiltersCfg.filter(
      (cfg) =>
        JSON.stringify(filterUrlValue(cfg, next)) !==
        JSON.stringify(filterUrlValue(cfg, columnFilters))
    )
    if (changed.length === 0) return
    const replace = changed.every(
      (cfg) =>
        cfg.type === 'string' &&
        filterUrlValue(cfg, columnFilters) !== undefined
    )
    // A text filter that only gained or lost spaces keeps the page: it matches
    // the same rows when the column's filterFn trims (as `username`'s does)
    const trimmed = (cfg: ColumnFilterConfig, filters: ColumnFiltersState) =>
      String(filterUrlValue(cfg, filters) ?? '').trim()
    const resetPage = changed.some(
      (cfg) =>
        cfg.type !== 'string' ||
        trimmed(cfg, next) !== trimmed(cfg, columnFilters)
    )

    navigate({
      replace,
      search: (prev) => ({
        ...(prev as SearchRecord),
        ...(resetPage ? { [pageKey]: undefined } : {}),
        ...patch,
      }),
    })
  }

  const ensurePageInRange = (
    pageCount: number,
    opts: { resetTo?: 'first' | 'last' } = { resetTo: 'first' }
  ) => {
    const currentPage = (search as SearchRecord)[pageKey]
    const pageNum = typeof currentPage === 'number' ? currentPage : defaultPage
    if (pageNum > Math.max(1, pageCount)) {
      navigate({
        replace: true,
        search: (prev) => ({
          ...(prev as SearchRecord),
          [pageKey]:
            opts.resetTo === 'last' && pageCount > 0 ? pageCount : undefined,
        }),
      })
    }
  }

  return {
    globalFilter: globalFilterEnabled ? globalFilter : undefined,
    onGlobalFilterChange,
    columnFilters,
    onColumnFiltersChange,
    pagination,
    onPaginationChange,
    ensurePageInRange,
  }
}
