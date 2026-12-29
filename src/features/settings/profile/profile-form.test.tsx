import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { showSubmittedData } from '@/lib/show-submitted-data'
import { ProfileForm } from './profile-form'

vi.mock('@/lib/show-submitted-data', () => ({ showSubmittedData: vi.fn() }))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    Link: ({ children, to }: { children?: React.ReactNode; to: string }) => (
      <a href={to}>{children}</a>
    ),
  }
})

const FORM_MESSAGES = {
  usernameEmpty: 'Please enter your username.',
  usernameShort: 'Username must be at least 2 characters.',
  emailEmpty: 'Please select an email to display.',
  urlInvalid: 'Please enter a valid URL.',
} as const

const DEFAULT_BIO = 'I own a computer.'
const DEFAULT_URLS = ['https://shadcn.com', 'http://twitter.com/shadcn']

describe('ProfileForm', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows the fields with their defaults', async () => {
    const screen = await render(<ProfileForm />)

    await expect
      .element(screen.getByRole('textbox', { name: 'Username' }))
      .toHaveValue('')
    await expect
      .element(screen.getByRole('combobox', { name: 'Email' }))
      .toHaveTextContent('Select a verified email to display')
    await expect
      .element(screen.getByRole('textbox', { name: 'Bio' }))
      .toHaveValue(DEFAULT_BIO)

    const urls = screen.getByRole('textbox', { name: 'URLs' })
    expect(urls.elements()).toHaveLength(2)
    await expect.element(urls.nth(0)).toHaveValue(DEFAULT_URLS[0])
    await expect.element(urls.nth(1)).toHaveValue(DEFAULT_URLS[1])
  })

  it('asks for a username and an email when submitted empty', async () => {
    const screen = await render(<ProfileForm />)

    await userEvent.click(
      screen.getByRole('button', { name: 'Update profile' })
    )

    await expect
      .element(screen.getByText(FORM_MESSAGES.usernameEmpty))
      .toBeVisible()
    await expect
      .element(screen.getByText(FORM_MESSAGES.emailEmpty))
      .toBeVisible()
    expect(showSubmittedData).not.toHaveBeenCalled()
  })

  it('validates the username and bio as you type', async () => {
    const screen = await render(<ProfileForm />)
    const bio = screen.getByRole('textbox', { name: 'Bio' })

    await userEvent.fill(screen.getByRole('textbox', { name: 'Username' }), 'a')

    await expect
      .element(screen.getByText(FORM_MESSAGES.usernameShort))
      .toBeVisible()

    await expect.element(bio).toHaveAttribute('aria-invalid', 'false')
    await userEvent.clear(bio)

    await expect.element(bio).toHaveAttribute('aria-invalid', 'true')
  })

  it('adds a URL input and checks the URL', async () => {
    const screen = await render(<ProfileForm />)

    await userEvent.click(screen.getByRole('button', { name: 'Add URL' }))

    const urls = screen.getByRole('textbox', { name: 'URLs' })
    expect(urls.elements()).toHaveLength(3)
    await expect.element(urls.nth(2)).toHaveValue('')

    await userEvent.fill(urls.nth(2), 'not a url')

    await expect
      .element(screen.getByText(FORM_MESSAGES.urlInvalid))
      .toBeVisible()
  })

  it('submits the profile', async () => {
    const screen = await render(<ProfileForm />)

    await userEvent.fill(
      screen.getByRole('textbox', { name: 'Username' }),
      'shadcn'
    )
    await userEvent.click(screen.getByRole('combobox', { name: 'Email' }))
    await userEvent.click(screen.getByRole('option', { name: 'm@example.com' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Update profile' })
    )

    expect(showSubmittedData).toHaveBeenCalledOnce()
    expect(showSubmittedData).toHaveBeenCalledWith({
      username: 'shadcn',
      email: 'm@example.com',
      bio: DEFAULT_BIO,
      urls: DEFAULT_URLS.map((value) => ({ value })),
    })
  })
})
