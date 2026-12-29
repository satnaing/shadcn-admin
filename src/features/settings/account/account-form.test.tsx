import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { AccountForm } from './account-form'

describe('AccountForm', () => {
  it('links the date of birth picker to its label, description and error', async () => {
    const screen = await render(<AccountForm />)
    const dobButton = screen.getByRole('button', { name: 'Date of birth' })

    await expect.element(dobButton).toHaveAttribute('aria-invalid', 'false')

    await userEvent.click(
      screen.getByRole('button', { name: /update account/i })
    )

    const message = screen.getByText('Please select your date of birth.')
    await expect.element(message).toBeVisible()
    expect(message.element().id).not.toBe('')
    await expect.element(dobButton).toHaveAttribute('aria-invalid', 'true')
    await expect
      .element(dobButton)
      .toHaveAttribute(
        'aria-describedby',
        expect.stringContaining(message.element().id)
      )

    await userEvent.click(dobButton)
    await userEvent.click(screen.getByRole('grid').getByRole('button').first())

    await expect.element(message).not.toBeInTheDocument()
    await expect.element(dobButton).toHaveAttribute('aria-invalid', 'false')
  })
})
