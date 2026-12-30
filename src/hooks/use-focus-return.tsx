import * as React from 'react'

type OpenerRef = React.RefObject<HTMLElement | null>

function getOpener() {
  let opener = document.activeElement
  // A menu item is gone once its menu closes, so use the menu's own trigger.
  let menu = opener?.closest('[role="menu"]')
  const seen = new Set<Element>()
  while (menu && !seen.has(menu)) {
    seen.add(menu)
    const triggerId = menu.getAttribute('aria-labelledby')
    const trigger = triggerId ? document.getElementById(triggerId) : null
    // A menu labelled from inside itself has no outside trigger to return to.
    if (!trigger || menu.contains(trigger)) break
    opener = trigger
    menu = trigger.closest('[role="menu"]')
  }
  return opener instanceof HTMLElement && opener !== document.body
    ? opener
    : null
}

// Rendered inside the content, which mounts on open. It reads the focused
// element while rendering, before Radix or an `autoFocus` field moves focus.
// eslint-disable-next-line react-refresh/only-export-components
function RememberOpener({ openerRef }: { openerRef: OpenerRef }) {
  const [opener] = React.useState(getOpener)
  React.useLayoutEffect(() => {
    openerRef.current = opener
  }, [opener, openerRef])
  return null
}

/**
 * Radix only returns focus to a `Trigger`. Dialogs opened from state have
 * none, so remember the opener and focus it again on close. When there is
 * no opener to return to, focus the page's `#content`. Render
 * `rememberOpener` inside the content.
 */
export function useFocusReturn(onCloseAutoFocus?: (event: Event) => void) {
  const openerRef = React.useRef<HTMLElement | null>(null)

  const handleCloseAutoFocus = (event: Event) => {
    onCloseAutoFocus?.(event)
    const opener = openerRef.current
    openerRef.current = null
    if (event.defaultPrevented) return
    if (opener?.isConnected) {
      event.preventDefault()
      opener.focus()
      return
    }
    // The opener is gone (a link changed the route and unmounted the page's
    // header) or nothing was focused. Let Radix return focus to a Trigger
    // first; if focus is still lost after that, keep it in the page.
    queueMicrotask(() => {
      const active = document.activeElement
      if (active && active !== document.body) return
      document.getElementById('content')?.focus()
    })
  }

  return {
    rememberOpener: <RememberOpener openerRef={openerRef} />,
    onCloseAutoFocus: handleCloseAutoFocus,
  }
}
