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

function trackSubmits() {
  const prevented: boolean[] = []
  // Runs after React's root listener, so it sees whether the app prevented the submit.
  const onSubmit = (e: Event) => {
    prevented.push(e.defaultPrevented)
    e.preventDefault()
  }
  window.addEventListener('submit', onSubmit)
  return {
    prevented,
    stop: () => window.removeEventListener('submit', onSubmit),
  }
}

describe('Chats page semantics', () => {
  it('has one h1, with the empty state heading as an h2', async () => {
    const screen = await render(<Chats />)

    await expect
      .element(screen.getByRole('heading', { level: 2, name: 'Your messages' }))
      .toBeInTheDocument()
    expect(document.querySelectorAll('h1')).toHaveLength(1)
  })

  it('does not submit the composer form on Enter or Send', async () => {
    const screen = await render(<Chats />)
    await userEvent.click(screen.getByRole('button', { name: /Alex John/ }))
    const submits = trackSubmits()

    try {
      await userEvent.type(
        screen.getByRole('textbox', { name: 'Chat Text Box' }),
        'hi{Enter}'
      )
      await userEvent.click(
        screen.getByRole('button', { name: 'Send message', exact: true })
      )
      await userEvent.click(
        screen.getByRole('button', { name: 'Send', exact: true })
      )
    } finally {
      submits.stop()
    }

    expect(submits.prevented).toEqual([true, true, true])
  })

  it('makes the remove button on a picked person a plain button', async () => {
    const screen = await render(<Chats />)

    await userEvent.click(screen.getByRole('button', { name: 'New message' }))
    await userEvent.click(screen.getByRole('option', { name: /Alex John/ }))

    await expect
      .element(screen.getByRole('button', { name: 'Remove Alex John' }))
      .toHaveAttribute('type', 'button')
  })
})

describe('New message focus after removing a picked person', () => {
  it('moves focus to the next, then the previous remove button, then the search box', async () => {
    const screen = await render(<Chats />)

    await userEvent.click(screen.getByRole('button', { name: 'New message' }))
    for (const name of ['Alex John', 'Taylor Grande', 'John Doe']) {
      await userEvent.click(
        screen.getByRole('option', { name: new RegExp(name) })
      )
    }

    const removeButton = (name: string) =>
      screen.getByRole('button', { name: `Remove ${name}` })

    removeButton('Taylor Grande').element().focus()
    await userEvent.keyboard('{Enter}')
    await expect.element(removeButton('Taylor Grande')).not.toBeInTheDocument()
    await expect.element(removeButton('John Doe')).toHaveFocus()

    await userEvent.keyboard('{Enter}')
    await expect.element(removeButton('John Doe')).not.toBeInTheDocument()
    await expect.element(removeButton('Alex John')).toHaveFocus()

    await userEvent.keyboard('{Enter}')
    await expect.element(removeButton('Alex John')).not.toBeInTheDocument()
    await expect
      .element(screen.getByPlaceholder('Search people...'))
      .toHaveFocus()
  })
})
