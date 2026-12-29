import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { ComingSoon } from '@/components/coming-soon'
import { Main } from '@/components/layout/main'
import { SkipToMain } from './skip-to-main'

async function expectLinkTargetsMain(page: React.ReactNode) {
  const { getByRole } = await render(
    <>
      <SkipToMain />
      {page}
    </>
  )

  const link = getByRole('link', { name: /skip to main/i }).element()
  const hash = new URL((link as HTMLAnchorElement).href).hash
  const target = hash ? document.querySelector(hash) : null

  expect(target).toBe(getByRole('main').element())
  expect(target).toHaveAttribute('tabindex', '-1')
}

describe('SkipToMain', () => {
  it('targets the main landmark, which can take focus', async () => {
    await expectLinkTargetsMain(<Main>Page content</Main>)
  })

  it('targets the main landmark on the coming soon page', async () => {
    await expectLinkTargetsMain(<ComingSoon />)
  })
})
