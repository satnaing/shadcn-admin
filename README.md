# Shadcn Admin Dashboard

Admin Dashboard UI crafted with Shadcn and Vite. Built with responsiveness and accessibility in mind.

![alt text](public/images/shadcn-admin.png)

I've been creating dashboard UIs at work and for my personal projects. I always wanted to make a reusable collection of dashboard UI for future projects; and here it is now. While I've created a few custom components, some of the code is directly adapted from ShadcnUI examples.

> Feel free to use it as a template for your own projects.

## Features

- Light/dark mode
- Responsive
- Accessible
- With built-in Sidebar component
- Global search command
- 10+ pages
- Extra custom components
- RTL support

<details>
<summary>Customized Components (click to expand)</summary>

This project uses Shadcn UI components (`new-york` style) with `"rtl": true` in `components.json`, so the Shadcn CLI writes RTL-ready classes. A few components have been slightly modified, either because the CLI's output isn't right for RTL there, or because the project needs something different. These customized components differ from the original Shadcn UI versions.

If you want to update components using the Shadcn CLI (e.g., `npx shadcn@latest add <component>`), it's safe for non-customized components. For the listed customized ones, you need to manually merge changes to preserve the project's modifications.

> If you don't require RTL support, you can safely update the 'RTL Updated Components' via the Shadcn CLI, as these changes are only for RTL compatibility. The 'Modified Components' have other customizations to consider.

### Modified Components

- field: tighter spacing, as the earlier `form` component had. `Field` and the checkbox and radio groups use an 8px gap instead of 12px, `FieldLabel` and `FieldLegend variant='label'` use `leading-none` (the legend with an 8px margin), and `FieldDescription` uses the default line height without the negative margin before an error.
- alert-dialog, dialog, sheet: focus returns to the element that opened them when they close, also when they're opened from state instead of a trigger (`useFocusReturn` from `src/hooks/use-focus-return.tsx`).
- sidebar: `SidebarTrigger` sets `aria-expanded`. `SidebarInset` renders a `div` instead of `main`, because each page renders its own `main`. Sub-menu icons inherit the text color.
- sonner: reads the theme from the project's own `ThemeProvider` instead of `next-themes`, and shows toasts at the top center on mobile.

### RTL Updated Components

- sheet: slides in from the edge it sits on in RTL (`rtl:` slide classes next to the CLI's `left` / `right` ones; the logical `slide-in-from-start` / `slide-in-from-end` don't work in a production build).
- sidebar: the rail stays on the sidebar's inner edge in RTL (logical `-end-4` / `start-0` instead of `-right-4` / `left-0`), and the trigger icon is flipped in RTL.
- dropdown-menu: the sub-menu chevron is flipped in RTL.

**Notes:**

- For implementation details, check the source files in `src/components/ui/`.
- All other Shadcn UI components in the project are standard and can be safely updated via the CLI.
- `Tooltip` needs a `TooltipProvider` above it. The project mounts one in `src/main.tsx`.
- `add sonner` adds `next-themes` to `package.json`. The project doesn't use it, so you can remove it.
- `add sidebar` also updates `button`, `input`, `separator`, `sheet`, `skeleton` and `tooltip`, creates `src/hooks/use-mobile.ts` and appends sidebar CSS variables to `src/styles/index.css`. The project already has `src/hooks/use-mobile.tsx` and defines these variables in `src/styles/theme.css`, so discard both.
- Don't run `shadcn migrate rtl` on these components. They are already RTL-ready, and the command adds duplicate `rtl:` classes.

</details>

## Tech Stack

**UI:** [ShadcnUI](https://ui.shadcn.com) (TailwindCSS + RadixUI)

**Build Tool:** [Vite](https://vitejs.dev/)

**Routing:** [TanStack Router](https://tanstack.com/router/latest)

**Data Fetching:** [TanStack Query](https://tanstack.com/query/latest)

**Tables:** [TanStack Table](https://tanstack.com/table/latest)

**Forms:** [React Hook Form](https://react-hook-form.com/) & [Zod](https://zod.dev/)

**State:** [Zustand](https://zustand.docs.pmnd.rs/)

**Charts:** [Recharts](https://recharts.org/)

**Type Checking:** [TypeScript](https://www.typescriptlang.org/)

**Linting/Formatting:** [ESLint](https://eslint.org/) & [Prettier](https://prettier.io/)

**Testing:** [Vitest](https://vitest.dev/) (browser mode, Playwright)

**Icons:** [Lucide Icons](https://lucide.dev/icons/) (brand icons adapted from [Tabler Icons](https://tabler.io/icons))

## Run Locally

Clone the project

```bash
  git clone https://github.com/satnaing/shadcn-admin.git
```

Go to the project directory

```bash
  cd shadcn-admin
```

Install dependencies (a recent pnpm 10 or newer: it switches to the version `package.json` pins)

```bash
  pnpm install
```

Start the server

```bash
  pnpm run dev
```

Run the tests (they run in Chromium: install it once first; on Linux this also installs system libraries and asks for sudo)

```bash
  pnpm test:browser:install
  pnpm test
```

`pnpm test:watch` reruns them as you edit, `pnpm test:ui` opens Vitest's UI.

## Sponsoring this project ❤️

If you find this project helpful or use this in your own work, consider [sponsoring me](https://github.com/sponsors/satnaing) to support development and maintenance. You can [buy me a coffee](https://buymeacoffee.com/satnaing) as well. Don’t worry, every penny helps. Thank you! 🙏

For questions or sponsorship inquiries, feel free to reach out at [satnaingdev@gmail.com](mailto:satnaingdev@gmail.com).

### Current Sponsors

<table>
  <tr>
    <td align="center" width="140">
      <a href="https://www.shadcnblocks.com/admin-dashboard">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset=".github/assets/sponsors/shadcnblocks-white.svg">
          <img src=".github/assets/sponsors/shadcnblocks.svg" alt="" height="64">
        </picture>
        <br>
        <b>Shadcnblocks</b>
      </a>
    </td>
    <td align="center" width="140">
      <a href="mailto:satnaingdev@gmail.com?subject=shadcn-admin%20sponsorship">Your logo here</a>
    </td>
  </tr>
</table>

## Author

Crafted with 🤍 by [@satnaing](https://github.com/satnaing)

## License

Licensed under the [MIT License](https://choosealicense.com/licenses/mit/)
