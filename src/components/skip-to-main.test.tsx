import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { Main } from '@/components/layout/main'
import { SkipToMain } from './skip-to-main'

describe('SkipToMain', () => {
  it('targets the main landmark, which can take focus', async () => {
    const { getByRole } = await render(
      <>
        <SkipToMain />
        <Main>Page content</Main>
      </>
    )

    const link = getByRole('link', { name: /skip to main/i }).element()
    const hash = new URL((link as HTMLAnchorElement).href).hash
    const target = hash ? document.querySelector(hash) : null

    expect(target).toBe(getByRole('main').element())
    expect(target).toHaveAttribute('tabindex', '-1')
  })
})
