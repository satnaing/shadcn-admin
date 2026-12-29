import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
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

describe('Chats icon buttons', () => {
  it('names the new message button', async () => {
    const screen = await render(<Chats />)

    await expect
      .element(screen.getByRole('button', { name: 'New message' }))
      .toBeInTheDocument()
  })

  it('names the conversation header and composer buttons', async () => {
    const screen = await render(<Chats />)

    await userEvent.click(screen.getByRole('button', { name: /Alex John/ }))

    for (const name of [
      'Back to conversations',
      'Start video call',
      'Start voice call',
      'More options',
      'Add attachment',
      'Attach image',
      'Attach file',
      'Send message',
    ]) {
      await expect
        .element(screen.getByRole('button', { name, exact: true }))
        .toBeInTheDocument()
    }
    await expect
      .element(screen.getByRole('button', { name: 'Send', exact: true }))
      .toBeInTheDocument()
  })

  it('names the remove button on a picked person in New message', async () => {
    const screen = await render(<Chats />)

    await userEvent.click(screen.getByRole('button', { name: 'New message' }))
    await userEvent.click(screen.getByRole('option', { name: /Alex John/ }))

    await expect
      .element(screen.getByRole('button', { name: 'Remove Alex John' }))
      .toBeInTheDocument()
  })
})
