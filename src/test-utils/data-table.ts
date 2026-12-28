import { type NavigateFn } from '@/hooks/use-table-url-state'

type Search = Record<string, unknown>

/** Applies a `navigate({ search })` call the way the router would. */
export function resolveSearch(
  prev: Search,
  next: Parameters<NavigateFn>[0]['search']
): Search {
  if (next === true) return prev
  const resolved = typeof next === 'function' ? next(prev) : next
  return Object.fromEntries(
    Object.entries(resolved).filter(([, value]) => value !== undefined)
  )
}

/** Text of every body cell under the column whose header is `header`. */
export function getColumnTexts(container: Element, header: string) {
  const headers = Array.from(container.querySelectorAll('thead th'))
  const index = headers.findIndex((th) => th.textContent?.trim() === header)
  if (index === -1) return null
  return Array.from(container.querySelectorAll('tbody tr')).map(
    (row) => row.children[index]?.textContent?.trim() ?? ''
  )
}
