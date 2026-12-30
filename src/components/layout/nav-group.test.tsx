import { type ComponentProps } from 'react'
import { LayoutDashboard, Settings, Users } from 'lucide-react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page } from 'vitest/browser'
import { SidebarProvider } from '@/components/ui/sidebar'
import { NavGroup } from './nav-group'

const mockLocation = vi.hoisted(() => ({
  current: new URL('http://app.test/'),
}))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    Link: ({ to, ...props }: ComponentProps<'a'> & { to?: string }) => (
      <a href={to} {...props} />
    ),
    useLocation: ({
      select,
    }: {
      select?: (location: Record<string, string>) => unknown
    } = {}) => {
      const { pathname, search, hash } = mockLocation.current
      const location = {
        pathname,
        searchStr: search,
        hash: hash.slice(1),
        href: pathname + search + hash,
      }
      return select ? select(location) : location
    },
  }
})

function renderNav(url: string, { collapsed = false } = {}) {
  mockLocation.current = new URL(url, 'http://app.test')
  return render(
    <SidebarProvider defaultOpen={!collapsed}>
      <NavGroup
        title='General'
        items={[
          { title: 'Dashboard', url: '/', icon: LayoutDashboard },
          { title: 'Users', url: '/users', icon: Users },
          {
            title: 'Settings',
            icon: Settings,
            items: [
              { title: 'Profile', url: '/settings' },
              { title: 'Account', url: '/settings/account' },
            ],
          },
        ]}
      />
    </SidebarProvider>
  )
}

afterEach(async () => {
  await page.viewport(1440, 900)
})

describe('NavGroup active item', () => {
  it('keeps a link active when the URL has a hash', async () => {
    await page.viewport(1440, 900)
    const screen = await renderNav('/users#content')

    await expect
      .element(screen.getByRole('link', { name: 'Users' }))
      .toHaveAttribute('data-active', 'true')
    await expect
      .element(screen.getByRole('link', { name: 'Dashboard' }))
      .toHaveAttribute('data-active', 'false')
  })

  it('opens the group and marks the child active when the URL has a hash', async () => {
    await page.viewport(1440, 900)
    const screen = await renderNav('/settings/account#content')

    await expect
      .element(screen.getByRole('button', { name: 'Settings' }))
      .toHaveAttribute('aria-expanded', 'true')
    await expect
      .element(screen.getByRole('link', { name: 'Account' }))
      .toHaveAttribute('data-active', 'true')
    await expect
      .element(screen.getByRole('link', { name: 'Profile' }))
      .toHaveAttribute('data-active', 'false')
  })

  it('does not mark the open group trigger active', async () => {
    await page.viewport(1440, 900)
    const screen = await renderNav('/settings/account')

    const trigger = screen.getByRole('button', { name: 'Settings' })
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect.element(trigger).toHaveAttribute('data-active', 'false')
  })

  it('marks the group trigger active only while the group is closed', async () => {
    await page.viewport(1440, 900)
    const screen = await renderNav('/settings/account')
    const trigger = screen.getByRole('button', { name: 'Settings' })

    await trigger.click()
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect.element(trigger).toHaveAttribute('data-active', 'true')

    await trigger.click()
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect.element(trigger).toHaveAttribute('data-active', 'false')
    await expect
      .element(screen.getByRole('link', { name: 'Account' }))
      .toHaveAttribute('data-active', 'true')
  })

  it.each(['/settings/account?x=1', '/settings/account#content'])(
    'marks the collapsed group active on %s',
    async (url) => {
      await page.viewport(1440, 900)
      const screen = await renderNav(url, { collapsed: true })

      await expect
        .element(screen.getByRole('button', { name: 'Settings' }))
        .toHaveAttribute('data-active', 'true')
    }
  )
})
