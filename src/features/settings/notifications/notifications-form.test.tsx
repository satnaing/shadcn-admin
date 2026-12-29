import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { showSubmittedData } from '@/lib/show-submitted-data'
import { NotificationsForm } from './notifications-form'

vi.mock('@/lib/show-submitted-data', () => ({ showSubmittedData: vi.fn() }))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    Link: ({
      children,
      to,
      className,
    }: {
      children?: React.ReactNode
      to: string
      className?: string
    }) => (
      <a href={to} className={className}>
        {children}
      </a>
    ),
  }
})

const NO_TYPE = 'Please select a notification type.'
const MOBILE = 'Use different settings for my mobile devices'

describe('NotificationsForm', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows the notification type, the email switches and the mobile option', async () => {
    const screen = await render(<NotificationsForm />)

    for (const name of [
      'All new messages',
      'Direct messages and mentions',
      'Nothing',
    ]) {
      await expect
        .element(screen.getByRole('radio', { name, exact: true }))
        .not.toBeChecked()
    }

    const communication = screen.getByRole('switch', {
      name: 'Communication emails',
    })
    const marketing = screen.getByRole('switch', { name: 'Marketing emails' })
    const social = screen.getByRole('switch', { name: 'Social emails' })
    const security = screen.getByRole('switch', { name: 'Security emails' })

    await expect.element(communication).not.toBeChecked()
    await expect.element(marketing).not.toBeChecked()
    await expect.element(social).toBeChecked()
    await expect.element(security).toBeChecked()
    await expect.element(security).toBeDisabled()

    await expect
      .element(screen.getByRole('checkbox', { name: MOBILE }))
      .not.toBeChecked()
    await expect
      .element(screen.getByRole('link', { name: 'mobile settings' }))
      .toHaveAttribute('href', '/settings')
  })

  it('asks for a notification type, and clears the message once one is picked', async () => {
    const screen = await render(<NotificationsForm />)

    await userEvent.click(
      screen.getByRole('button', { name: 'Update notifications' })
    )

    const message = screen.getByText(NO_TYPE)
    await expect.element(message).toBeVisible()
    expect(showSubmittedData).not.toHaveBeenCalled()

    await userEvent.click(
      screen.getByRole('radio', { name: 'Nothing', exact: true })
    )

    await expect.element(message).not.toBeInTheDocument()
  })

  it('submits the picked type and the switches', async () => {
    const screen = await render(<NotificationsForm />)

    await userEvent.click(
      screen.getByRole('radio', { name: 'Direct messages and mentions' })
    )
    await userEvent.click(
      screen.getByRole('switch', { name: 'Marketing emails' })
    )
    await userEvent.click(screen.getByRole('checkbox', { name: MOBILE }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Update notifications' })
    )

    expect(showSubmittedData).toHaveBeenCalledOnce()
    expect(showSubmittedData).toHaveBeenCalledWith({
      type: 'mentions',
      communication_emails: false,
      marketing_emails: true,
      social_emails: true,
      security_emails: true,
      mobile: true,
    })
  })
})
