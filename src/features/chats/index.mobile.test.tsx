import '@/styles/index.css'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'
import { Chats } from './index'

vi.mock('@/components/layout/header', () => ({
  Header: ({ children }: { children: React.ReactNode }) => (
    <header>{children}</header>
  ),
}))
vi.mock('@/components/search', () => ({ Search: () => null }))
vi.mock('@/components/theme-switch', () => ({ ThemeSwitch: () => null }))
vi.mock('@/components/config-drawer', () => ({ ConfigDrawer: () => null }))
vi.mock('@/components/profile-dropdown', () => ({
  ProfileDropdown: () => null,
}))

afterEach(async () => {
  await page.viewport(1280, 900)
})

describe('Chats focus order', () => {
  it('on mobile, hides the list and moves focus to Back and back again', async () => {
    await page.viewport(375, 812)
    const screen = await render(<Chats />)
    const alex = screen.getByRole('button', { name: /Alex John/ })
    const alexButton = alex.element() as HTMLElement

    await userEvent.click(alex)

    const back = screen.getByRole('button', { name: 'Back to conversations' })
    await expect.element(back).toHaveFocus()
    const listButtons = [
      ...document.querySelectorAll<HTMLElement>('section button'),
    ].filter((b) => b.closest('[data-slot="scroll-area"]'))
    expect(listButtons.length).toBeGreaterThan(0)
    for (const button of listButtons) {
      expect(button.checkVisibility()).toBe(false)
    }

    await userEvent.click(back)

    expect(alexButton.checkVisibility()).toBe(true)
    expect(document.activeElement).toBe(alexButton)
  })

  it('returns focus to the list button after the list re-renders it', async () => {
    await page.viewport(1280, 900)
    const screen = await render(<Chats />)
    const search = screen.getByPlaceholder('Search chat...')

    await userEvent.click(screen.getByRole('button', { name: /Alex John/ }))
    await userEvent.fill(search, 'Taylor')
    await userEvent.clear(search)
    await page.viewport(375, 812)
    await userEvent.click(
      screen.getByRole('button', { name: 'Back to conversations' })
    )

    await expect
      .element(screen.getByRole('button', { name: /Alex John/ }))
      .toHaveFocus()
  })

  it('opens a conversation in browsers without checkVisibility', async () => {
    const checkVisibility = Element.prototype.checkVisibility
    // Safari before 17.4 has no Element.checkVisibility.
    // @ts-expect-error removing a built-in for the test
    delete Element.prototype.checkVisibility
    try {
      await page.viewport(375, 812)
      const screen = await render(<Chats />)

      await userEvent.click(screen.getByRole('button', { name: /Alex John/ }))

      await expect
        .element(screen.getByRole('button', { name: 'Back to conversations' }))
        .toHaveFocus()
    } finally {
      Element.prototype.checkVisibility = checkVisibility
    }
  })

  it('on desktop, keeps focus on the clicked conversation', async () => {
    await page.viewport(1280, 900)
    const screen = await render(<Chats />)

    for (const name of [/Alex John/, /Taylor Grande/]) {
      const button = screen.getByRole('button', { name })
      await userEvent.click(button)
      await expect.element(button).toHaveFocus()
    }
  })
})
