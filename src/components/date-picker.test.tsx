import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { DatePicker } from './date-picker'

function TestDatePicker({ initial }: { initial?: Date }) {
  const [date, setDate] = useState<Date | undefined>(initial)
  return <DatePicker selected={date} onSelect={setDate} />
}

const datePattern = /^[A-Z][a-z]{2} \d{1,2}, \d{4}$/

describe('DatePicker', () => {
  it('closes after a day is clicked and shows the picked date', async () => {
    const screen = await render(<TestDatePicker />)
    const trigger = screen.getByRole('button', { name: /pick a date/i })

    await userEvent.click(trigger)
    const grid = screen.getByRole('grid')
    await expect.element(grid).toBeVisible()

    await userEvent.click(grid.getByRole('button').first())

    await expect.element(grid).not.toBeInTheDocument()
    await expect
      .element(screen.getByRole('button', { name: datePattern }))
      .toBeVisible()
  })

  it('closes after a day is picked with the keyboard and returns focus to the trigger', async () => {
    const screen = await render(<TestDatePicker />)
    const trigger = screen.getByRole('button', { name: /pick a date/i })

    await userEvent.click(trigger)
    const grid = screen.getByRole('grid')
    await expect.element(grid).toBeVisible()

    const today = grid
      .element()
      .querySelector<HTMLButtonElement>('[data-today] button')
    today?.focus()
    await userEvent.keyboard('{ArrowLeft}{Enter}')

    await expect.element(grid).not.toBeInTheDocument()
    await expect
      .element(screen.getByRole('button', { name: datePattern }))
      .toHaveFocus()
  })

  it('stays open when the month or year dropdown changes', async () => {
    const screen = await render(<TestDatePicker />)

    await userEvent.click(screen.getByRole('button', { name: /pick a date/i }))
    await expect.element(screen.getByRole('grid')).toBeVisible()

    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: /year/i }),
      '2000'
    )
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: /month/i }),
      'Jan'
    )

    await expect
      .element(screen.getByRole('grid', { name: 'January 2000' }))
      .toBeVisible()
  })

  it('opens at the month of the selected date', async () => {
    const screen = await render(
      <TestDatePicker initial={new Date(2000, 0, 5)} />
    )

    await userEvent.click(screen.getByRole('button', { name: 'Jan 5, 2000' }))

    await expect
      .element(screen.getByRole('grid', { name: 'January 2000' }))
      .toBeVisible()
  })

  it('reopens at the month of a picked date, even after browsing away', async () => {
    const screen = await render(<TestDatePicker />)

    await userEvent.click(screen.getByRole('button', { name: /pick a date/i }))
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: /year/i }),
      '2000'
    )
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: /month/i }),
      'Jan'
    )
    const january = screen.getByRole('grid', { name: 'January 2000' })
    await userEvent.click(january.getByRole('button', { name: /January 5th/ }))
    await expect.element(january).not.toBeInTheDocument()

    const trigger = screen.getByRole('button', { name: 'Jan 5, 2000' })
    await userEvent.click(trigger)
    await expect
      .element(screen.getByRole('grid', { name: 'January 2000' }))
      .toBeVisible()

    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: /month/i }),
      'Mar'
    )
    await expect
      .element(screen.getByRole('grid', { name: 'March 2000' }))
      .toBeVisible()
    await userEvent.keyboard('{Escape}')
    await expect.element(screen.getByRole('grid')).not.toBeInTheDocument()

    await userEvent.click(trigger)
    await expect
      .element(screen.getByRole('grid', { name: 'January 2000' }))
      .toBeVisible()
  })

  it('keeps its own classes when given a className', async () => {
    const screen = await render(
      <DatePicker selected={undefined} onSelect={() => {}} className='w-full' />
    )

    await expect
      .element(screen.getByRole('button', { name: /pick a date/i }))
      .toHaveClass('w-full', 'justify-start', 'font-normal')
  })

  it('closes on Escape without picking a date', async () => {
    const screen = await render(<TestDatePicker />)
    const trigger = screen.getByRole('button', { name: /pick a date/i })

    await userEvent.click(trigger)
    const grid = screen.getByRole('grid')
    await expect.element(grid).toBeVisible()

    await userEvent.keyboard('{Escape}')

    await expect.element(grid).not.toBeInTheDocument()
    await expect.element(trigger).toHaveTextContent('Pick a date')
  })
})
