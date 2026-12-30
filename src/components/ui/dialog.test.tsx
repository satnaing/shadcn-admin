import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from './alert-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from './dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './dropdown-menu'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from './sheet'

function StateDialog({
  onCloseAutoFocus,
}: {
  onCloseAutoFocus?: (event: Event) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type='button' onClick={() => setOpen(true)}>
        Open
      </button>
      <button type='button'>Elsewhere</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Description</DialogDescription>
          <button type='button' onClick={() => setOpen(false)}>
            Done
          </button>
        </DialogContent>
      </Dialog>
    </>
  )
}

async function openWithKeyboard(name: string) {
  page.getByRole('button', { name }).element().focus()
  await userEvent.keyboard('{Enter}')
  await expect.element(page.getByRole('dialog')).toBeVisible()
}

async function closed() {
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument()
}

describe('DialogContent focus return', () => {
  it('returns focus to the opener after Escape', async () => {
    await render(<StateDialog />)
    await openWithKeyboard('Open')
    await userEvent.keyboard('{Escape}')
    await closed()
    await expect
      .element(page.getByRole('button', { name: 'Open' }))
      .toHaveFocus()
  })

  it('returns focus to the opener after the close button', async () => {
    await render(<StateDialog />)
    await userEvent.click(page.getByRole('button', { name: 'Open' }))
    await userEvent.click(page.getByRole('button', { name: 'Close' }))
    await closed()
    await expect
      .element(page.getByRole('button', { name: 'Open' }))
      .toHaveFocus()
  })

  it('returns focus to the opener after a programmatic close', async () => {
    await render(<StateDialog />)
    await openWithKeyboard('Open')
    await userEvent.click(page.getByRole('button', { name: 'Done' }))
    await closed()
    await expect
      .element(page.getByRole('button', { name: 'Open' }))
      .toHaveFocus()
  })

  it('still returns focus to a DialogTrigger', async () => {
    await render(
      <Dialog>
        <DialogTrigger>Trigger</DialogTrigger>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Description</DialogDescription>
        </DialogContent>
      </Dialog>
    )
    await openWithKeyboard('Trigger')
    await userEvent.keyboard('{Escape}')
    await closed()
    await expect
      .element(page.getByRole('button', { name: 'Trigger' }))
      .toHaveFocus()
  })

  it("lets the caller's onCloseAutoFocus preventDefault win", async () => {
    await render(
      <StateDialog
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          page.getByRole('button', { name: 'Elsewhere' }).element().focus()
        }}
      />
    )
    await openWithKeyboard('Open')
    await userEvent.keyboard('{Escape}')
    await closed()
    await expect
      .element(page.getByRole('button', { name: 'Elsewhere' }))
      .toHaveFocus()
  })

  it('returns focus to the menu button when opened from a menu item', async () => {
    function MenuDialog() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setOpen(true)}>
                Edit
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent>
              <DialogTitle>Title</DialogTitle>
              <DialogDescription>Description</DialogDescription>
            </DialogContent>
          </Dialog>
        </>
      )
    }
    await render(<MenuDialog />)
    page.getByRole('button', { name: 'Actions' }).element().focus()
    await userEvent.keyboard('{Enter}')
    await expect
      .element(page.getByRole('menuitem', { name: 'Edit' }))
      .toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect.element(page.getByRole('dialog')).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await closed()
    await expect
      .element(page.getByRole('button', { name: 'Actions' }))
      .toHaveFocus()
  })
})

describe('DialogContent focus return from a custom menu', () => {
  it('returns focus to the opener in a menu labelled by its own heading', async () => {
    function OwnLabelMenu() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <div role='menu' aria-labelledby='own-label'>
            <h2 id='own-label'>Actions</h2>
            <button type='button' onClick={() => setOpen(true)}>
              Rename
            </button>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent>
              <DialogTitle>Title</DialogTitle>
              <DialogDescription>Description</DialogDescription>
            </DialogContent>
          </Dialog>
        </>
      )
    }
    await render(<OwnLabelMenu />)
    await openWithKeyboard('Rename')
    await userEvent.keyboard('{Escape}')
    await closed()
    await expect
      .element(page.getByRole('button', { name: 'Rename' }))
      .toHaveFocus()
  })
})

describe('AlertDialogContent focus return', () => {
  it('returns focus to the opener, even with an autoFocus field', async () => {
    function StateAlertDialog() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button type='button' onClick={() => setOpen(true)}>
            Delete
          </button>
          <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogContent>
              <AlertDialogTitle>Title</AlertDialogTitle>
              <AlertDialogDescription>Description</AlertDialogDescription>
              <input aria-label='Confirm' autoFocus />
              <AlertDialogCancel>Cancel</AlertDialogCancel>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )
    }
    await render(<StateAlertDialog />)
    page.getByRole('button', { name: 'Delete' }).element().focus()
    await userEvent.keyboard('{Enter}')
    await expect.element(page.getByRole('alertdialog')).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: 'Cancel' }))
    await expect.element(page.getByRole('alertdialog')).not.toBeInTheDocument()
    await expect
      .element(page.getByRole('button', { name: 'Delete' }))
      .toHaveFocus()
  })
})

describe('SheetContent focus return', () => {
  it('returns focus to the opener after Escape', async () => {
    function StateSheet() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button type='button' onClick={() => setOpen(true)}>
            Create
          </button>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetContent>
              <SheetTitle>Title</SheetTitle>
              <SheetDescription>Description</SheetDescription>
            </SheetContent>
          </Sheet>
        </>
      )
    }
    await render(<StateSheet />)
    await openWithKeyboard('Create')
    await userEvent.keyboard('{Escape}')
    await closed()
    await expect
      .element(page.getByRole('button', { name: 'Create' }))
      .toHaveFocus()
  })
})

function VanishingOpener({
  withMain = true,
  onCloseAutoFocus,
}: {
  withMain?: boolean
  onCloseAutoFocus?: (event: Event) => void
}) {
  const [open, setOpen] = useState(false)
  const [route, setRoute] = useState<'home' | 'tasks'>('home')
  return (
    <>
      {route === 'home' && (
        <button type='button' onClick={() => setOpen(true)}>
          Open
        </button>
      )}
      <button type='button'>Elsewhere</button>
      {withMain && <main id='content' tabIndex={-1} />}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Description</DialogDescription>
          <button
            type='button'
            onClick={() => {
              setOpen(false)
              setRoute('tasks')
            }}
          >
            Go
          </button>
        </DialogContent>
      </Dialog>
    </>
  )
}

describe('DialogContent focus when the opener is gone', () => {
  it('focuses #content', async () => {
    await render(<VanishingOpener />)
    await openWithKeyboard('Open')
    await userEvent.click(page.getByRole('button', { name: 'Go' }))
    await closed()
    await expect.element(page.getByRole('main')).toHaveFocus()
  })

  it('leaves focus to Radix when there is no #content', async () => {
    await render(<VanishingOpener withMain={false} />)
    await openWithKeyboard('Open')
    await userEvent.click(page.getByRole('button', { name: 'Go' }))
    await closed()
    expect(document.activeElement).toBe(document.body)
  })

  it("lets the caller's onCloseAutoFocus preventDefault win", async () => {
    await render(
      <VanishingOpener
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          page.getByRole('button', { name: 'Elsewhere' }).element().focus()
        }}
      />
    )
    await openWithKeyboard('Open')
    await userEvent.click(page.getByRole('button', { name: 'Go' }))
    await closed()
    await expect
      .element(page.getByRole('button', { name: 'Elsewhere' }))
      .toHaveFocus()
  })
})

describe('SheetContent focus when the opener is gone', () => {
  it('focuses #content', async () => {
    function VanishingSheetOpener() {
      const [open, setOpen] = useState(false)
      const [route, setRoute] = useState<'home' | 'tasks'>('home')
      return (
        <>
          {route === 'home' && (
            <button type='button' onClick={() => setOpen(true)}>
              Toggle
            </button>
          )}
          <main id='content' tabIndex={-1} />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetContent>
              <SheetTitle>Title</SheetTitle>
              <SheetDescription>Description</SheetDescription>
              <a
                href='#tasks'
                onClick={(event) => {
                  event.preventDefault()
                  setOpen(false)
                  setRoute('tasks')
                }}
              >
                Tasks
              </a>
            </SheetContent>
          </Sheet>
        </>
      )
    }
    await render(<VanishingSheetOpener />)
    await openWithKeyboard('Toggle')
    page.getByRole('link', { name: 'Tasks' }).element().focus()
    await userEvent.keyboard('{Enter}')
    await closed()
    await expect.element(page.getByRole('main')).toHaveFocus()
  })
})

describe('DialogContent focus when nothing was focused on open', () => {
  it('focuses #content', async () => {
    await render(
      <>
        <main id='content' tabIndex={-1} />
        <Dialog defaultOpen>
          <DialogContent>
            <DialogTitle>Title</DialogTitle>
            <DialogDescription>Description</DialogDescription>
          </DialogContent>
        </Dialog>
      </>
    )
    await expect.element(page.getByRole('dialog')).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await closed()
    await expect.element(page.getByRole('main')).toHaveFocus()
  })

  it('still returns focus to a DialogTrigger', async () => {
    await render(
      <>
        <main id='content' tabIndex={-1} />
        <Dialog defaultOpen>
          <DialogTrigger>Trigger</DialogTrigger>
          <DialogContent>
            <DialogTitle>Title</DialogTitle>
            <DialogDescription>Description</DialogDescription>
          </DialogContent>
        </Dialog>
      </>
    )
    await expect.element(page.getByRole('dialog')).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await closed()
    await expect
      .element(page.getByRole('button', { name: 'Trigger' }))
      .toHaveFocus()
  })
})

function VanishingSheet({
  withMain = true,
  onCloseAutoFocus,
}: {
  withMain?: boolean
  onCloseAutoFocus?: (event: Event) => void
}) {
  const [open, setOpen] = useState(false)
  const [route, setRoute] = useState<'home' | 'tasks'>('home')
  return (
    <>
      {route === 'home' && (
        <button type='button' onClick={() => setOpen(true)}>
          Toggle
        </button>
      )}
      <button type='button'>Elsewhere</button>
      {withMain && <main id='content' tabIndex={-1} />}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent onCloseAutoFocus={onCloseAutoFocus}>
          <SheetTitle>Title</SheetTitle>
          <SheetDescription>Description</SheetDescription>
          <button
            type='button'
            onClick={() => {
              setOpen(false)
              setRoute('tasks')
            }}
          >
            Go
          </button>
        </SheetContent>
      </Sheet>
    </>
  )
}

describe('SheetContent focus when the opener is gone, other cases', () => {
  it('leaves focus to Radix when there is no #content', async () => {
    await render(<VanishingSheet withMain={false} />)
    await openWithKeyboard('Toggle')
    await userEvent.click(page.getByRole('button', { name: 'Go' }))
    await closed()
    expect(document.activeElement).toBe(document.body)
  })

  it("lets the caller's onCloseAutoFocus preventDefault win", async () => {
    await render(
      <VanishingSheet
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          page.getByRole('button', { name: 'Elsewhere' }).element().focus()
        }}
      />
    )
    await openWithKeyboard('Toggle')
    await userEvent.click(page.getByRole('button', { name: 'Go' }))
    await closed()
    await expect
      .element(page.getByRole('button', { name: 'Elsewhere' }))
      .toHaveFocus()
  })
})
