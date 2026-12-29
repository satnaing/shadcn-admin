import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { showSubmittedData } from '@/lib/show-submitted-data'
import { DisplayForm } from './display-form'

vi.mock('@/lib/show-submitted-data', () => ({ showSubmittedData: vi.fn() }))

const NONE_SELECTED = 'You have to select at least one item.'

describe('DisplayForm', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows the six sidebar items, with Recents and Home checked', async () => {
    const screen = await render(<DisplayForm />)

    for (const name of ['Recents', 'Home']) {
      await expect
        .element(screen.getByRole('checkbox', { name, exact: true }))
        .toBeChecked()
    }
    for (const name of ['Applications', 'Desktop', 'Downloads', 'Documents']) {
      await expect
        .element(screen.getByRole('checkbox', { name, exact: true }))
        .not.toBeChecked()
    }
    expect(screen.getByRole('checkbox').elements()).toHaveLength(6)
  })

  it('asks for at least one item when none is checked', async () => {
    const screen = await render(<DisplayForm />)

    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Recents', exact: true })
    )
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Home', exact: true })
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Update display' })
    )

    await expect.element(screen.getByText(NONE_SELECTED)).toBeVisible()
    expect(showSubmittedData).not.toHaveBeenCalled()
  })

  it('submits the checked items', async () => {
    const screen = await render(<DisplayForm />)

    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Desktop', exact: true })
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Update display' })
    )

    expect(showSubmittedData).toHaveBeenCalledOnce()
    expect(showSubmittedData).toHaveBeenCalledWith({
      items: ['recents', 'home', 'desktop'],
    })
    await expect
      .element(screen.getByText(NONE_SELECTED))
      .not.toBeInTheDocument()
  })
})
