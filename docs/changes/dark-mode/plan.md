# Plan: dark mode

How to build what `intent.md` asks for. Codes such as MODE-4 refer to `docs/spec.md`.

**Approach:** the page's `<html>` element carries `data-mode="dark"` when dark mode is on. `theme.css` gives the color tokens their dark values under that attribute, so components use one set of class names for both modes. No `dark:` classes, no new dependencies and no backend changes.

## Files that change

### New

- `frontend/public/mode.js`: a few lines that run before the page is drawn, read the saved choice and set `data-mode`.
- `frontend/src/lib/mode.ts`: reads the current mode, and switches and saves it. If the browser blocks storage, the switch still works but isn't remembered.
- `frontend/src/components/ModeToggle.tsx`: the icon button, named "Dark mode" and marked as pressed when it's on.
- `mode.test.ts`, `ModeToggle.test.tsx` and `theme.test.ts`, beside the code they test.
- `e2e/mode.spec.ts`
- Four screenshots in `docs/changes/dark-mode/`: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`.

### Changed

- `frontend/src/theme.css`: new tokens named by their job, the dark values, and `color-scheme` so that date pickers, menus and scrollbars follow too. The new tokens are needed because one color now does several jobs:
  - White is a panel, a floating box and text. Panels and floating boxes get their own tokens.
  - Midnight is text and a solid area. Text gets its own token, and solid areas keep Midnight.
  - Dark Raspberry is error text and the delete button. Dark Cerulean is links, label text and the Negotiation heading. Dark green is label text and a ticked checkbox. Each job that changes in dark mode is split out.
- `frontend/index.html`: loads `mode.js`, then `theme.css`, before anything is drawn. `main.tsx` stops importing `theme.css`.
- `Sidebar.tsx`: the toggle, beside the name.
- `App.tsx`: message colors come from tokens.
- `ui.tsx` and `lib/stages.ts`: buttons, labels, counts, and the Lost heading and its count.
- `Board.tsx`, `dialogs.tsx`, `FormDialog.tsx`, `RecordTable.tsx`, `ContactFilter.tsx`, `FollowUpCheckbox.tsx`, `ActivityForm.tsx` and `Dashboard.tsx`: token names only.
- `ChartPanel.tsx`, `MonthCharts.tsx` and `SalesFunnel.tsx`: hover boxes, labels, the hover line, point outlines and funnel gaps.
- `docs/STATUS.md`, and `docs/spec.md` only if the build proves something in it wrong.

`LeadPanel.tsx` should need no change, as it stays Midnight.

## Order of work

Each phase ends with `npm run check:quick` passing, and is a good point to commit.

### Phase 1: Tokens, with no visible change

1. Save "before" pictures of every screen, a form, a delete question and a message, in light mode at 1280 and 1440 px. These are temporary and stay out of the repo.
2. Add the new tokens with today's light values, and move every component onto them. Replace the colors written directly in `App.tsx`, `ui.tsx` and `MonthCharts.tsx`.
3. Take the pictures again on the same day with fresh sample data, and compare them pixel by pixel.

**Done when:** the pictures are identical, and no color is written outside `theme.css`.

### Phase 2: The switch

1. Load `theme.css` from `index.html`, and check that the dev server holds the first paint until it arrives.
2. Add `mode.js`, `mode.ts` and the toggle, with their unit tests.
3. Add the dark values from the spec, with the contrast test.
4. Write the end-to-end test for switching and reloading.

**Done when:** the toggle works on every page, and a reload stays dark with no light flash.

### Phase 3: Go through every screen in dark mode

1. Tables, record pages, forms, and loading, empty and error states.
2. Charts, including hover boxes and "View as table".
3. The board: columns, Lost and Won headings, a dragged card and the gap where it lands.
4. Dialogs, date pickers, menus, checkboxes, disabled fields, messages and focus rings.
5. Write the end-to-end contrast test, and fix what it finds in the tokens.

**Done when:** every screen has been used in dark mode at 1280 and 1440 px, and the contrast test passes.

### Phase 4: Finish

1. Repeat the light mode comparison. Only the toggle should differ.
2. Save the four screenshots, at 1440 px with fresh sample data.
3. Update `docs/STATUS.md`, check the spec against what was built, and run `npm run check`.

**Done when:** all three success criteria in `intent.md` are met.

## Risks

- **Light mode shifts by accident.** Many components change their class names. The pixel comparison in phases 1 and 4 catches this.
- **A color with two jobs is missed.** That could leave dark text on black, or a white tick on pale green. The end-to-end contrast test covers text. Icons and ticks need checking by eye.
- **A white flash on loading.** Today the styles arrive with the JavaScript, so setting the mode early isn't enough. Loading `theme.css` from `index.html` should fix it, and phase 2 proves that before anything relies on it.
- **Midnight areas look faint.** Midnight is only 1.35:1 against the dark page and 1.74:1 against black. Look at the sidebar, lead panel and Won label at the end of phase 2. If they're too faint, stop and ask, because keeping them Midnight was a decision in the intent.
- **Shadows don't show on black.** Dialogs, hover boxes and dragged cards use Midnight to stand out, as the spec says. White buttons and the chosen contact filter also rely on a shadow today, so they need a visible dark background.
- **The storage name is in two files.** `mode.js` runs before the app, so it can't share code with `mode.ts`. The reload test fails if the two stop matching.
- **Two open tabs can differ.** A tab already open keeps its mode until it's reloaded. The spec allows this, and it isn't worth more code now.

## Proof

### Unit tests (Vitest)

- `mode.test.ts`: starts light with nothing saved, switches both ways, saves the choice, and still switches when storage is blocked.
- `ModeToggle.test.tsx`: has a name for screen readers, says whether it's on, and works by mouse and keyboard.
- `theme.test.ts`: reads the colors from `theme.css` and checks that each text and background pair in the spec is at least 4.5:1, in both modes.

### End-to-end tests (Playwright), in `e2e/mode.spec.ts`

- **Default:** the app opens in light mode, even when the computer is set to dark (MODE-1).
- **Switch and remember:** turn on dark mode, check the page and panel colors, reload and find it still dark, then switch back to light and reload again (MODE-2, MODE-4). This is success criterion 2.
- **Every page:** the toggle is there on all five sections, a record page and the "not found" page, and dark mode carries across them (MODE-2).
- **No flash:** with the app's JavaScript held back, the page background is already dark (MODE-4).
- **Nothing lost:** a search typed into a table is still there after switching (MODE-3).
- **Everything follows:** a panel, chart hover box, dialog, form field and message each have their dark mode colors (MODE-5).
- **Contrast:** on every screen, and in an open form, all visible text that isn't disabled is at least 4.5:1 in dark mode (QUAL-2).

The existing tests stay as they are and must still pass. They already fail on any console error or outside request.

### By hand

- The light mode pictures from before and after match, apart from the toggle.
- Every screen looks right in both modes at 1280 and 1440 px, including dragging a card and moving through a form by keyboard.
- The four screenshots are saved, and `npm run check` passes.
