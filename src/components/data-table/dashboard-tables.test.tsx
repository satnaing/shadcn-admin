import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  getRouteApi,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'
import { TasksProvider } from '@/features/tasks/components/tasks-provider'
import { TasksTable } from '@/features/tasks/components/tasks-table'
import { type Task } from '@/features/tasks/data/schema'
import { UsersProvider } from '@/features/users/components/users-provider'
import { UsersTable } from '@/features/users/components/users-table'
import { type User } from '@/features/users/data/schema'

const tasks: Task[] = Array.from({ length: 12 }, (_, index) => ({
  id: `TASK-${100 + index}`,
  title: index === 11 ? 'Migrate dashboard' : `Example task ${index}`,
  status: index === 11 ? 'done' : 'todo',
  label: 'feature',
  priority: 'low',
}))

const users: User[] = ['zoe', 'alex', 'morgan'].map((username, index) => ({
  id: String(index),
  firstName: username,
  lastName: 'Example',
  username,
  email: `${username}@example.com`,
  phoneNumber: '555-0100',
  status: username === 'morgan' ? 'inactive' : 'active',
  role: 'admin',
  createdAt: new Date(0),
  updatedAt: new Date(0),
}))

const usersRouteApi = getRouteApi('/_authenticated/users/')

async function renderDashboardTable(initialEntry: string) {
  const root = createRootRoute()
  const layout = createRoute({
    getParentRoute: () => root,
    id: '_authenticated',
    component: Outlet,
  })
  const tasksRoute = createRoute({
    getParentRoute: () => layout,
    path: 'tasks',
    component: Outlet,
  })
  const tasksIndex = createRoute({
    getParentRoute: () => tasksRoute,
    path: '/',
    component: () => (
      <TasksProvider>
        <TasksTable data={tasks} />
      </TasksProvider>
    ),
  })
  const usersRoute = createRoute({
    getParentRoute: () => layout,
    path: 'users',
    component: Outlet,
  })
  const usersIndex = createRoute({
    getParentRoute: () => usersRoute,
    path: '/',
    component: function UsersRoute() {
      const search = usersRouteApi.useSearch()
      const navigate = usersRouteApi.useNavigate()

      return (
        <UsersProvider>
          <UsersTable data={users} search={search} navigate={navigate} />
        </UsersProvider>
      )
    },
  })
  const router = createRouter({
    routeTree: root.addChildren([
      layout.addChildren([
        tasksRoute.addChildren([tasksIndex]),
        usersRoute.addChildren([usersIndex]),
      ]),
    ]),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  })

  await render(<RouterProvider router={router} />)
  return router
}

it('paginates tasks and resets to page one when searching by title or ID', async () => {
  const router = await renderDashboardTable('/tasks?page=2')
  const search = page.getByPlaceholder('Filter by title or ID...')

  await expect.element(page.getByText('TASK-111')).toBeVisible()
  await expect.element(page.getByText('TASK-100')).not.toBeInTheDocument()
  await page.getByRole('button', { name: 'Go to previous page' }).click()
  await expect.element(page.getByText('TASK-100')).toBeVisible()
  await page.getByRole('button', { name: 'Go to next page' }).click()
  await expect
    .poll(() => router.state.location.search)
    .toMatchObject({ page: 2 })

  await search.fill('MIGRATE')
  await expect.element(page.getByText('TASK-111')).toBeVisible()
  await expect
    .poll(() => router.state.location.search)
    .toEqual({
      filter: 'MIGRATE',
    })
  await search.fill('task-103')
  await expect.element(page.getByText('TASK-103')).toBeVisible()
  await expect.element(page.getByText('TASK-111')).not.toBeInTheDocument()

  await page.getByRole('button', { name: 'Reset' }).click()
  await page.getByRole('combobox').click()
  await page.getByRole('option', { name: '20', exact: true }).click()
  await expect
    .poll(() => router.state.location.search)
    .toEqual({ pageSize: 20 })
  await expect.element(page.getByText('TASK-111')).toBeVisible()
})

it('preserves user filtering, sorting, column visibility, and filtered bulk selection', async () => {
  const router = await renderDashboardTable('/users?username=alex')

  await expect.element(page.getByText('alex', { exact: true })).toBeVisible()
  await expect
    .element(page.getByText('zoe', { exact: true }))
    .not.toBeInTheDocument()
  await page.getByPlaceholder('Filter users...').fill('ZOE')
  await expect.element(page.getByText('zoe', { exact: true })).toBeVisible()
  await expect
    .poll(() => router.state.location.search)
    .toEqual({ username: 'ZOE' })
  await page.getByRole('button', { name: 'Reset' }).click()

  await page.getByRole('button', { name: 'Username' }).click()
  await page.getByRole('menuitem', { name: 'Asc' }).click()
  await expect.element(page.getByRole('row').nth(1)).toHaveTextContent('alex')

  await page.getByRole('button', { name: 'View' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'email' }).click()
  await expect
    .element(page.getByRole('columnheader', { name: 'Email' }))
    .not.toBeInTheDocument()

  await page.getByRole('button', { name: 'Status' }).click()
  const active = page.getByRole('option', { name: /^Active/i })
  await expect.element(active).toHaveTextContent('2')
  await active.click()
  await userEvent.keyboard('{Escape}')

  await expect
    .poll(() => router.state.location.search)
    .toMatchObject({
      status: ['active'],
    })
  await expect
    .element(page.getByText('morgan', { exact: true }))
    .not.toBeInTheDocument()
  await page.getByRole('checkbox', { name: 'Select all' }).click()
  await expect.element(page.getByRole('toolbar')).toHaveTextContent('2')
  await page.getByRole('button', { name: 'Clear selection' }).click()
  await expect
    .element(page.getByRole('checkbox', { name: 'Select all' }))
    .not.toBeChecked()
})
