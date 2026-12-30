import { useState } from 'react'
import { getColumnTexts, resolveSearch } from '@/test-utils/data-table'
import { beforeEach, describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'
import { type NavigateFn } from '@/hooks/use-table-url-state'
import { TooltipProvider } from '@/components/ui/tooltip'
import { type User } from '../data/schema'
import { UsersProvider } from './users-provider'
import { UsersTable } from './users-table'

const STATUSES = ['active', 'inactive', 'invited', 'suspended'] as const
const ROLES = ['superadmin', 'admin', 'cashier', 'manager'] as const

// Usernames mix case and numbers, emails mix case without numbers, so each
// auto-resolved sort fn (alphanumeric, text) orders them differently from the
// unregistered fallback.
const NAMES = [
  ['bob10', 'Zed'],
  ['bob2', 'adam'],
  ['Alice', 'mona'],
  ['carol', 'Liam'],
  ['Dave7', 'nina'],
]

// More rows than the ten that 'auto' samples to pick a sort fn.
const SORT_NAMES = [
  ...NAMES,
  ['erin', 'Oscar'],
  ['Frank3', 'pat'],
  ['gina', 'quinn'],
  ['Hank', 'Rita'],
  ['ivy1', 'sam'],
  ['Jack', 'Tom'],
  ['kate20', 'uma'],
]

function buildUsers(count: number, names = NAMES): User[] {
  return Array.from({ length: count }, (_, i) => {
    const [username, mailbox] = names[i] ?? [`user${i + 1}`, `person${i + 1}`]
    return {
      id: `id-${i + 1}`,
      firstName: `First${i + 1}`,
      lastName: `Last${i + 1}`,
      username,
      email: `${mailbox}@example.com`,
      phoneNumber: `+1000${i + 1}`,
      status: STATUSES[i % STATUSES.length],
      role: ROLES[i % ROLES.length],
      createdAt: new Date('2026-01-01'),
      updatedAt: new Date('2026-02-02'),
    }
  })
}

function Harness({
  data,
  initialSearch = {},
}: {
  data: User[]
  initialSearch?: Record<string, unknown>
}) {
  const [search, setSearch] = useState(initialSearch)
  const navigate: NavigateFn = (opts) =>
    setSearch((prev) => resolveSearch(prev, opts.search))

  return (
    <TooltipProvider>
      <UsersProvider>
        <UsersTable data={data} search={search} navigate={navigate} />
        <output data-testid='search'>{JSON.stringify(search)}</output>
      </UsersProvider>
    </TooltipProvider>
  )
}

// Keeps a browser-like history, so a test can go Back and Forward.
function HistoryHarness({
  data,
  initialSearch = {},
}: {
  data: User[]
  initialSearch?: Record<string, unknown>
}) {
  const [history, setHistory] = useState({ entries: [initialSearch], index: 0 })
  const search = history.entries[history.index]
  const navigate: NavigateFn = (opts) =>
    setHistory((h) => {
      const next = resolveSearch(h.entries[h.index], opts.search)
      const kept = h.entries.slice(0, opts.replace ? h.index : h.index + 1)
      return { entries: [...kept, next], index: kept.length }
    })
  const go = (delta: number) =>
    setHistory((h) => ({
      ...h,
      index: Math.min(Math.max(h.index + delta, 0), h.entries.length - 1),
    }))

  return (
    <TooltipProvider>
      <UsersProvider>
        <UsersTable data={data} search={search} navigate={navigate} />
        <button onClick={() => go(-1)}>History back</button>
        <button onClick={() => go(1)}>History forward</button>
        <output data-testid='search'>{JSON.stringify(search)}</output>
      </UsersProvider>
    </TooltipProvider>
  )
}

async function sortBy(header: string, direction: 'Asc' | 'Desc') {
  await userEvent.click(
    page.getByRole('columnheader').getByRole('button', { name: header })
  )
  await userEvent.click(page.getByRole('menuitem', { name: direction }))
}

async function toggleFacet(filter: string, option: string) {
  await userEvent.click(
    page.getByRole('button', { name: filter, exact: false }).first()
  )
  await userEvent.click(
    page.getByRole('option', { name: new RegExp(`^${option}`) })
  )
  await userEvent.keyboard('{Escape}')
}

describe('UsersTable', () => {
  beforeEach(async () => {
    await page.viewport(1280, 900)
  })

  describe('sorting', () => {
    it('sorts usernames case-insensitively with numbers in numeric order', async () => {
      const { container } = await render(
        <Harness data={buildUsers(12, SORT_NAMES)} />
      )

      await sortBy('Username', 'Asc')
      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toEqual([
          'Alice',
          'bob2',
          'bob10',
          'carol',
          'Dave7',
          'erin',
          'Frank3',
          'gina',
          'Hank',
          'ivy1',
        ])

      await sortBy('Username', 'Desc')
      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toEqual([
          'kate20',
          'Jack',
          'ivy1',
          'Hank',
          'gina',
          'Frank3',
          'erin',
          'Dave7',
          'carol',
          'bob10',
        ])
    })

    it('sorts emails case-insensitively', async () => {
      const { container } = await render(
        <Harness data={buildUsers(12, SORT_NAMES)} />
      )

      await sortBy('Email', 'Asc')
      await expect
        .poll(() => getColumnTexts(container, 'Email'))
        .toEqual([
          'adam@example.com',
          'Liam@example.com',
          'mona@example.com',
          'nina@example.com',
          'Oscar@example.com',
          'pat@example.com',
          'quinn@example.com',
          'Rita@example.com',
          'sam@example.com',
          'Tom@example.com',
        ])

      await sortBy('Email', 'Desc')
      await expect
        .poll(() => getColumnTexts(container, 'Email'))
        .toEqual([
          'Zed@example.com',
          'uma@example.com',
          'Tom@example.com',
          'sam@example.com',
          'Rita@example.com',
          'quinn@example.com',
          'pat@example.com',
          'Oscar@example.com',
          'nina@example.com',
          'mona@example.com',
        ])
    })

    it('sorts the same way when ten rows or fewer match', async () => {
      const { container } = await render(<Harness data={buildUsers(5)} />)

      await sortBy('Username', 'Asc')
      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toEqual(['Alice', 'bob2', 'bob10', 'carol', 'Dave7'])

      await sortBy('Email', 'Asc')
      await expect
        .poll(() => getColumnTexts(container, 'Email'))
        .toEqual([
          'adam@example.com',
          'Liam@example.com',
          'mona@example.com',
          'nina@example.com',
          'Zed@example.com',
        ])
    })

    it('only offers sorting on the username and email columns', async () => {
      const { container } = await render(<Harness data={buildUsers(5)} />)

      await expect
        .poll(() =>
          Array.from(
            container.querySelectorAll('thead button[aria-haspopup="menu"]')
          ).map((button) => button.textContent)
        )
        .toEqual(['Username', 'Email'])
    })

    it('returns to the first page when the sorting changes', async () => {
      await render(<Harness data={buildUsers(25)} />)

      await userEvent.click(
        page.getByRole('button', { name: 'Go to next page' })
      )
      await expect.element(page.getByText('Page 2 of 3').first()).toBeVisible()

      await sortBy('Username', 'Desc')
      await expect.element(page.getByText('Page 1 of 3').first()).toBeVisible()
    })
  })

  describe('filtering', () => {
    it('filters by username with a case-insensitive text match', async () => {
      const { container } = await render(<Harness data={buildUsers(5)} />)

      await userEvent.fill(page.getByPlaceholder('Filter users...'), 'BOB')
      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toEqual(['bob10', 'bob2'])
      await expect
        .element(page.getByTestId('search'))
        .toHaveTextContent('{"username":"BOB"}')

      await userEvent.fill(page.getByPlaceholder('Filter users...'), 'nobody')
      await expect.element(page.getByText('No results.')).toBeVisible()

      await userEvent.clear(page.getByPlaceholder('Filter users...'))
      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toHaveLength(5)
    })

    it('applies a username filter that comes from the URL', async () => {
      const { container } = await render(
        <Harness data={buildUsers(5)} initialSearch={{ username: 'car' }} />
      )

      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toEqual(['carol'])
    })

    it('ignores spaces before and after the username filter', async () => {
      const { container } = await render(<Harness data={buildUsers(5)} />)
      const searchInput = page.getByPlaceholder('Filter users...')

      await userEvent.fill(searchInput, 'bob ')
      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toEqual(['bob10', 'bob2'])
      await expect.element(searchInput).toHaveValue('bob ')

      await userEvent.fill(searchInput, ' car')
      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toEqual(['carol'])
    })

    it('ignores spaces around a username filter that comes from the URL', async () => {
      const { container } = await render(
        <Harness data={buildUsers(5)} initialSearch={{ username: 'bob ' }} />
      )

      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toEqual(['bob10', 'bob2'])
    })

    it('shows every row and no reset button when the filter is only spaces', async () => {
      const { container } = await render(<Harness data={buildUsers(5)} />)
      const searchInput = page.getByPlaceholder('Filter users...')

      await userEvent.fill(searchInput, 'bob')
      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toHaveLength(2)
      await expect
        .element(page.getByRole('button', { name: 'Reset' }))
        .toBeVisible()

      await userEvent.fill(searchInput, '  ')
      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toHaveLength(5)
      await expect.element(page.getByTestId('search')).toHaveTextContent('{}')
      await expect
        .element(page.getByRole('button', { name: 'Reset' }))
        .not.toBeInTheDocument()
    })

    it('filters by status and by role, alone and together', async () => {
      const { container } = await render(<Harness data={buildUsers(8)} />)

      await toggleFacet('Status', 'Active')
      await expect
        .poll(() => getColumnTexts(container, 'Status'))
        .toEqual(['active', 'active'])

      await toggleFacet('Status', 'Invited')
      await expect
        .poll(() => getColumnTexts(container, 'Status'))
        .toEqual(['active', 'invited', 'active', 'invited'])

      await toggleFacet('Role', 'Superadmin')
      await expect
        .poll(() => getColumnTexts(container, 'Role'))
        .toEqual(['superadmin', 'superadmin'])
      await expect
        .element(page.getByTestId('search'))
        .toHaveTextContent(
          '{"status":["active","invited"],"role":["superadmin"]}'
        )
    })

    it('shows how many rows each option has', async () => {
      await render(<Harness data={buildUsers(6)} />)

      await userEvent.click(page.getByRole('button', { name: 'Status' }))
      await expect
        .element(page.getByRole('option', { name: /^Active/ }))
        .toHaveTextContent('Active2')
      await expect
        .element(page.getByRole('option', { name: /^Suspended/ }))
        .toHaveTextContent('Suspended1')
    })

    it('clears every filter with the reset button', async () => {
      const { container } = await render(
        <Harness
          data={buildUsers(8)}
          initialSearch={{ username: 'bob', status: ['active'] }}
        />
      )

      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toEqual(['bob10'])

      await userEvent.click(page.getByRole('button', { name: 'Reset' }))
      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toHaveLength(8)
      await expect.element(page.getByTestId('search')).toHaveTextContent('{}')
      await expect
        .element(page.getByRole('button', { name: 'Reset' }))
        .not.toBeInTheDocument()
    })

    it('returns to the first page when a filter changes', async () => {
      await render(
        <Harness data={buildUsers(45)} initialSearch={{ page: 3 }} />
      )

      await expect.element(page.getByText('Page 3 of 5').first()).toBeVisible()

      await toggleFacet('Status', 'Active')
      await expect.element(page.getByText('Page 1 of 2').first()).toBeVisible()
    })
  })

  describe('pagination', () => {
    it('moves between pages', async () => {
      const { container } = await render(<Harness data={buildUsers(25)} />)
      const first = page.getByRole('button', { name: 'Go to first page' })
      const previous = page.getByRole('button', { name: 'Go to previous page' })
      const next = page.getByRole('button', { name: 'Go to next page' })
      const last = page.getByRole('button', { name: 'Go to last page' })

      await expect.element(page.getByText('Page 1 of 3').first()).toBeVisible()
      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toHaveLength(10)
      await expect.element(first).toBeDisabled()
      await expect.element(previous).toBeDisabled()

      await userEvent.click(next)
      await expect.element(page.getByText('Page 2 of 3').first()).toBeVisible()
      await expect
        .poll(() => getColumnTexts(container, 'Username')?.[0])
        .toBe('user11')
      await expect
        .element(page.getByTestId('search'))
        .toHaveTextContent('{"page":2}')

      await userEvent.click(last)
      await expect.element(page.getByText('Page 3 of 3').first()).toBeVisible()
      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toEqual(['user21', 'user22', 'user23', 'user24', 'user25'])
      await expect.element(next).toBeDisabled()
      await expect.element(last).toBeDisabled()

      await userEvent.click(previous)
      await expect.element(page.getByText('Page 2 of 3').first()).toBeVisible()

      await userEvent.click(first)
      await expect.element(page.getByText('Page 1 of 3').first()).toBeVisible()
      await expect.element(page.getByTestId('search')).toHaveTextContent('{}')

      await userEvent.click(
        page.getByRole('button', { name: 'Go to page 3', exact: false })
      )
      await expect.element(page.getByText('Page 3 of 3').first()).toBeVisible()
    })

    it('changes the page size', async () => {
      const { container } = await render(<Harness data={buildUsers(25)} />)

      await userEvent.click(page.getByRole('combobox'))
      await userEvent.click(page.getByRole('option', { name: '20' }))

      await expect.element(page.getByText('Page 1 of 2').first()).toBeVisible()
      await expect
        .poll(() => getColumnTexts(container, 'Username'))
        .toHaveLength(20)
      await expect
        .element(page.getByTestId('search'))
        .toHaveTextContent('{"pageSize":20}')
    })

    it('reads the page and page size from the URL', async () => {
      const { container } = await render(
        <Harness
          data={buildUsers(45)}
          initialSearch={{ page: 2, pageSize: 20 }}
        />
      )

      await expect.element(page.getByText('Page 2 of 3').first()).toBeVisible()
      await expect.element(page.getByRole('combobox')).toHaveTextContent('20')
      await expect
        .poll(() => getColumnTexts(container, 'Username')?.[0])
        .toBe('user21')
    })

    it('keeps the page and the filters in step with Back and Forward', async () => {
      await render(
        <HistoryHarness data={buildUsers(25)} initialSearch={{ page: 2 }} />
      )
      await expect.element(page.getByText('Page 2 of 3').first()).toBeVisible()

      await toggleFacet('Status', 'Active')
      await expect.element(page.getByText('Page 1 of 1').first()).toBeVisible()

      await userEvent.click(page.getByRole('button', { name: 'History back' }))
      await expect.element(page.getByText('Page 2 of 3').first()).toBeVisible()
      await expect
        .element(page.getByTestId('search'))
        .toHaveTextContent('{"page":2}')

      await userEvent.click(
        page.getByRole('button', { name: 'History forward' })
      )
      await expect
        .element(page.getByTestId('search'))
        .toHaveTextContent('{"status":["active"]}')
      await expect.element(page.getByText('Page 1 of 1').first()).toBeVisible()
    })

    it('falls back to the first page when the URL page is out of range', async () => {
      await render(
        <Harness data={buildUsers(25)} initialSearch={{ page: 9 }} />
      )

      await expect.element(page.getByText('Page 1 of 3').first()).toBeVisible()
    })
  })

  describe('row selection', () => {
    it('shows the bulk actions for the selected rows', async () => {
      await render(<Harness data={buildUsers(5)} />)
      const rowCheckboxes = page.getByRole('checkbox', { name: 'Select row' })

      await expect.element(page.getByRole('toolbar')).not.toBeInTheDocument()

      await userEvent.click(rowCheckboxes.nth(0))
      await expect
        .element(page.getByRole('toolbar'))
        .toHaveAccessibleName('Bulk actions for 1 selected user')

      await userEvent.click(rowCheckboxes.nth(2))
      await expect
        .element(page.getByRole('toolbar'))
        .toHaveAccessibleName('Bulk actions for 2 selected users')
      await expect
        .element(page.getByRole('button', { name: 'Delete selected users' }))
        .toBeVisible()

      await userEvent.click(
        page.getByRole('button', { name: 'Clear selection' })
      )
      await expect.element(page.getByRole('toolbar')).not.toBeInTheDocument()
      await expect.element(rowCheckboxes.nth(0)).not.toBeChecked()
    })

    it('marks the header checkbox as mixed, then checked, as rows are selected', async () => {
      await render(<Harness data={buildUsers(3)} />)
      const selectAll = page.getByRole('checkbox', { name: 'Select all' })
      const rowCheckboxes = page.getByRole('checkbox', { name: 'Select row' })

      await expect.element(selectAll).toHaveAttribute('aria-checked', 'false')

      await userEvent.click(rowCheckboxes.nth(0))
      await expect.element(selectAll).toHaveAttribute('aria-checked', 'mixed')

      await userEvent.click(rowCheckboxes.nth(1))
      await userEvent.click(rowCheckboxes.nth(2))
      await expect.element(selectAll).toHaveAttribute('aria-checked', 'true')
    })

    it('selects and clears the rows of the current page only', async () => {
      await render(<Harness data={buildUsers(25)} />)
      const selectAll = page.getByRole('checkbox', { name: 'Select all' })

      await userEvent.click(selectAll)
      await expect
        .element(page.getByRole('toolbar'))
        .toHaveAccessibleName('Bulk actions for 10 selected users')

      await userEvent.click(
        page.getByRole('button', { name: 'Go to next page' })
      )
      await expect.element(selectAll).toHaveAttribute('aria-checked', 'false')
      await expect
        .element(page.getByRole('toolbar'))
        .toHaveAccessibleName('Bulk actions for 10 selected users')

      await userEvent.click(
        page.getByRole('button', { name: 'Go to previous page' })
      )
      await userEvent.click(selectAll)
      await expect.element(page.getByRole('toolbar')).not.toBeInTheDocument()
    })

    it('counts only the selected rows that match the filters', async () => {
      await render(<Harness data={buildUsers(8)} />)

      await userEvent.click(page.getByRole('checkbox', { name: 'Select all' }))
      await expect
        .element(page.getByRole('toolbar'))
        .toHaveAccessibleName('Bulk actions for 8 selected users')

      await toggleFacet('Status', 'Active')
      await expect
        .element(page.getByRole('toolbar'))
        .toHaveAccessibleName('Bulk actions for 2 selected users')
    })
  })

  describe('column visibility', () => {
    it('lists only the columns that can be hidden', async () => {
      await render(<Harness data={buildUsers(3)} />)

      await userEvent.click(page.getByRole('button', { name: 'View' }))

      const items = page.getByRole('menuitemcheckbox')
      await expect.poll(() => items.elements()).toHaveLength(2)
      await expect.element(items.nth(0)).toHaveTextContent('email')
      await expect.element(items.nth(1)).toHaveTextContent('phoneNumber')
    })

    it('hides and shows a column from the view menu', async () => {
      const { container } = await render(<Harness data={buildUsers(3)} />)

      await userEvent.click(page.getByRole('button', { name: 'View' }))
      await userEvent.click(
        page.getByRole('menuitemcheckbox', { name: 'phoneNumber' })
      )
      await expect
        .poll(() => getColumnTexts(container, 'Phone Number'))
        .toBeNull()
      await expect
        .poll(() => getColumnTexts(container, 'Email'))
        .toHaveLength(3)

      await userEvent.click(page.getByRole('button', { name: 'View' }))
      await userEvent.click(
        page.getByRole('menuitemcheckbox', { name: 'phoneNumber' })
      )
      await expect
        .poll(() => getColumnTexts(container, 'Phone Number'))
        .toEqual(['+10001', '+10002', '+10003'])
    })

    it('hides a column from its header menu', async () => {
      const { container } = await render(<Harness data={buildUsers(3)} />)

      await userEvent.click(
        page.getByRole('columnheader').getByRole('button', { name: 'Email' })
      )
      await userEvent.click(page.getByRole('menuitem', { name: 'Hide' }))

      await expect.poll(() => getColumnTexts(container, 'Email')).toBeNull()
    })
  })
})
