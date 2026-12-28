import { clearCookies } from '@/test-utils/cookies'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { setCookie } from '@/lib/cookies'
import { ThemeProvider, useTheme } from './theme-provider'

const THEME_STORAGE_KEY = 'theme-provider-test-theme'
const DARK_QUERY = '(prefers-color-scheme: dark)'

function mockSystemTheme(initial: 'light' | 'dark') {
  let isDark = initial === 'dark'
  const listeners = new Set<(event: MediaQueryListEvent) => void>()

  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
    return {
      get matches() {
        return query === DARK_QUERY ? isDark : false
      },
      media: query,
      onchange: null,
      addEventListener: (_: string, listener: EventListener) =>
        listeners.add(listener),
      removeEventListener: (_: string, listener: EventListener) =>
        listeners.delete(listener),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList
  })

  return (next: 'light' | 'dark') => {
    isDark = next === 'dark'
    for (const listener of listeners) {
      listener({ matches: isDark, media: DARK_QUERY } as MediaQueryListEvent)
    }
  }
}

function ResolvedThemeProbe() {
  const { resolvedTheme, setTheme } = useTheme()
  return (
    <>
      <span data-testid='resolved-theme'>{resolvedTheme}</span>
      <button type='button' onClick={() => setTheme('system')}>
        Use system
      </button>
    </>
  )
}

async function renderProvider(defaultTheme: 'light' | 'dark' | 'system') {
  return await render(
    <ThemeProvider defaultTheme={defaultTheme} storageKey={THEME_STORAGE_KEY}>
      <ResolvedThemeProbe />
    </ThemeProvider>
  )
}

function themeColor() {
  return document
    .querySelector("meta[name='theme-color']")
    ?.getAttribute('content')
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    clearCookies(THEME_STORAGE_KEY)
    document.querySelector("meta[name='theme-color']")?.remove()
    const meta = document.createElement('meta')
    meta.setAttribute('name', 'theme-color')
    meta.setAttribute('content', 'initial')
    document.head.appendChild(meta)
    document.documentElement.classList.remove('light', 'dark')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('sets the dark theme-color without a ThemeSwitch when the OS is dark', async () => {
    mockSystemTheme('dark')

    await renderProvider('system')

    await vi.waitFor(() => expect(themeColor()).toBe('#020817'))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('follows the OS from light to dark while the theme is system', async () => {
    const setSystemTheme = mockSystemTheme('light')
    const screen = await renderProvider('system')
    await vi.waitFor(() =>
      expect(document.documentElement.classList.contains('light')).toBe(true)
    )

    setSystemTheme('dark')

    await expect
      .element(screen.getByTestId('resolved-theme'))
      .toHaveTextContent('dark')
    await vi.waitFor(() => expect(themeColor()).toBe('#020817'))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.classList.contains('light')).toBe(false)
  })

  it('follows the OS from dark to light while the theme is system', async () => {
    const setSystemTheme = mockSystemTheme('dark')
    const screen = await renderProvider('system')
    await vi.waitFor(() =>
      expect(document.documentElement.classList.contains('dark')).toBe(true)
    )

    setSystemTheme('light')

    await expect
      .element(screen.getByTestId('resolved-theme'))
      .toHaveTextContent('light')
    await vi.waitFor(() => expect(themeColor()).toBe('#fff'))
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('ignores OS changes when the theme is light', async () => {
    const setSystemTheme = mockSystemTheme('light')
    const screen = await renderProvider('light')
    await vi.waitFor(() => expect(themeColor()).toBe('#fff'))

    setSystemTheme('dark')
    // Let React process the change before asserting nothing moved.
    await new Promise((resolve) => setTimeout(resolve, 50))

    await expect
      .element(screen.getByTestId('resolved-theme'))
      .toHaveTextContent('light')
    expect(themeColor()).toBe('#fff')
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    await userEvent.click(screen.getByRole('button', { name: 'Use system' }))

    await expect
      .element(screen.getByTestId('resolved-theme'))
      .toHaveTextContent('dark')
    await vi.waitFor(() => expect(themeColor()).toBe('#020817'))
  })

  it('falls back to the light theme-color for an unknown cookie value', async () => {
    mockSystemTheme('dark')
    setCookie(THEME_STORAGE_KEY, 'unknown')

    await renderProvider('system')

    await vi.waitFor(() => expect(themeColor()).toBe('#fff'))
  })
})
