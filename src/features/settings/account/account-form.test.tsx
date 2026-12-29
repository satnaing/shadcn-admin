import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, type RenderResult } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { showSubmittedData } from '@/lib/show-submitted-data'
import { AccountForm } from './account-form'

vi.mock('@/lib/show-submitted-data', () => ({ showSubmittedData: vi.fn() }))

const FORM_MESSAGES = {
  nameEmpty: 'Please enter your name.',
  nameShort: 'Name must be at least 2 characters.',
  nameLong: 'Name must not be longer than 30 characters.',
  dobEmpty: 'Please select your date of birth.',
  languageEmpty: 'Please select a language.',
} as const

function submit(screen: RenderResult) {
  return userEvent.click(screen.getByRole('button', { name: 'Update account' }))
}

describe('AccountForm', () => {
  beforeEach(() => vi.clearAllMocks())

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

  it('asks for a name, a date of birth and a language when submitted empty', async () => {
    const screen = await render(<AccountForm />)

    await submit(screen)

    await expect
      .element(screen.getByText(FORM_MESSAGES.nameEmpty))
      .toBeVisible()
    await expect.element(screen.getByText(FORM_MESSAGES.dobEmpty)).toBeVisible()
    await expect
      .element(screen.getByText(FORM_MESSAGES.languageEmpty))
      .toBeVisible()
    expect(showSubmittedData).not.toHaveBeenCalled()
  })

  it('checks the name length', async () => {
    const screen = await render(<AccountForm />)
    const name = screen.getByRole('textbox', { name: 'Name' })

    await userEvent.fill(name, 'a')
    await submit(screen)

    await expect
      .element(screen.getByText(FORM_MESSAGES.nameShort))
      .toBeVisible()

    await userEvent.fill(name, 'a'.repeat(31))

    await expect.element(screen.getByText(FORM_MESSAGES.nameLong)).toBeVisible()
    await expect
      .element(screen.getByText(FORM_MESSAGES.nameShort))
      .not.toBeInTheDocument()
  })

  it('searches and picks a language', async () => {
    const screen = await render(<AccountForm />)
    const language = screen.getByRole('combobox', { name: 'Language' })

    await expect.element(language).toHaveTextContent('Select language')

    await userEvent.click(language)
    const search = screen.getByPlaceholder('Search language...')
    await userEvent.fill(search, 'xyz')

    await expect.element(screen.getByText('No language found.')).toBeVisible()

    await userEvent.fill(search, 'fre')

    await expect
      .element(screen.getByRole('option', { name: 'German' }))
      .not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('option', { name: 'French' }))

    await expect.element(language).toHaveTextContent('French')
  })

  it('clears the messages and submits once every field is filled', async () => {
    const screen = await render(<AccountForm />)

    await submit(screen)
    await expect
      .element(screen.getByText(FORM_MESSAGES.nameEmpty))
      .toBeVisible()

    await userEvent.fill(screen.getByRole('textbox', { name: 'Name' }), 'Sat')
    await userEvent.click(screen.getByRole('button', { name: 'Date of birth' }))
    await userEvent.click(screen.getByRole('grid').getByRole('button').first())
    await userEvent.click(screen.getByRole('combobox', { name: 'Language' }))
    await userEvent.click(screen.getByRole('option', { name: 'French' }))
    await userEvent.keyboard('{Escape}')
    await submit(screen)

    for (const message of Object.values(FORM_MESSAGES)) {
      await expect.element(screen.getByText(message)).not.toBeInTheDocument()
    }
    expect(showSubmittedData).toHaveBeenCalledOnce()
    expect(showSubmittedData).toHaveBeenCalledWith({
      name: 'Sat',
      dob: expect.any(Date),
      language: 'fr',
    })
  })
})
