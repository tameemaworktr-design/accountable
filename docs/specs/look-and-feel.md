# Look and feel

## Overall

A Midnight sidebar holds the name "Accountable" and the five sections, with the current one in Sea Green. A bar above the page, the same color as the page, holds the search box and a round Midnight button with your initials. It stays in view while the page scrolls. Content sits in white rounded panels on the `#F0F4F5` page. Panels have no outline and no edge borders. Spacing and a very soft shadow separate them. There are no gradients.

Dark mode keeps the same layout, type and spacing, with black panels on a `#04232E` page.

The dashboard gets the boldest treatment. The other screens stay quiet so the records are easy to read.

## Color

The colors of both modes are theme values in `frontend/src/theme.css`, the only place a color is set. This section gives the light mode colors, then what changes in dark mode.

| Use | Color |
|---|---|
| Main button | Sea Green `#06D6A0`, Midnight text |
| Text | Midnight `#073B4C`, quieter text `#4A6B78` |
| Links | Dark Cerulean `#0D6A89` |
| Input outlines | `#6F8B96` |
| Delete button, errors | Dark Raspberry `#B8274B`, white text on the button |
| Focus ring | 2 px Midnight, or Sea Mist on dark areas |

White on the brand's Cerulean (3.96:1) and Raspberry (3.62:1) is too faint for small text, so solid areas with white text use the dark versions. Small labels use a pale tint with a darkened version of the color. All of these pairs were calculated at 5.2:1 or better:

| Label | Text | Background |
|---|---|---|
| Green | `#04725A` | `#DDF8F0` |
| Marigold | `#7D5600` | `#FFF3DA` |
| Coral | `#9A3F1D` | `#FEE9E2` |
| Cerulean | `#0D6A89` | `#E0F1F6` |
| Raspberry | `#B8274B` | `#FDE8ED` |

**Stages:** New is Sea Green, Qualified is Marigold, Proposal is Coral and Negotiation is Cerulean, the brand's order. Won is solid Midnight with white text. Lost is grey `#E3EAEC` with Midnight text. The Negotiation column's heading uses Dark Cerulean with white text. The stage name always appears with its color, because Marigold and Coral are hard to tell apart alone.

**Contact status:** lead is Marigold, qualified is Cerulean, customer is Green.

**Late and overdue:** Raspberry, always with the word. Raspberry isn't used for anything decorative. "Due today" is Marigold.

### Dark mode

| Use | Color |
|---|---|
| Page | `#04232E` |
| Panels, cards and dialogs | Black `#000000` |
| Main button | Sea Green `#06D6A0`, Midnight text, as in light mode |
| Text | Sea Mist `#CDD8DB`, quieter text `#9DB2BA` |
| Links | `#5CC0E0` |
| Input outlines | `#6F8B96`, as in light mode |
| Delete button | Dark Raspberry `#B8274B`, white text, as in light mode |
| Errors | `#FF8FA8` |
| Focus ring | 2 px Sea Mist everywhere |

Labels swap to a dark tint with a lightened version of the color. All of these text pairs were calculated at 5.4:1 or better, on black, the page and Midnight where they are used:

| Label | Text | Background |
|---|---|---|
| Green | `#5FE8C4` | `#04392F` |
| Marigold | `#FFD27A` | `#3D2C05` |
| Coral | `#FBB199` | `#42200F` |
| Cerulean | `#7CCCE6` | `#0A3442` |
| Raspberry | `#FF9DB3` | `#47121F` |

**What stays Midnight:** the sidebar, the dashboard's lead panel, the Won stage and the pop-up messages, all with the same text colors as in light mode.

**Stages:** the column headings keep their light mode colors, apart from Lost, which is `#2B3F47` with Sea Mist text. The counts in the Negotiation and Lost headings sit on a darker patch. Stage and status labels use the table above.

**Things that float:** a soft shadow doesn't show on black. Dialogs sit on a Midnight backdrop, and chart hover boxes, a dragged card and plain buttons are Midnight. Dialogs, hover boxes and a dragged card also have a soft Midnight glow, so their edges can be seen.

## Type

| Use | Font |
|---|---|
| Headings, labels and body | Instrument Sans: page titles 28 px, panel titles 18 px, body 15 px, smallest 13 px |
| Money, dates, percentages and counts | JetBrains Mono, right-aligned in number columns |
| The date line on the dashboard and empty-state messages | Instrument Serif, 22 px or larger |

Money is written `$48,000` in tables and cards. A label near each total or chart says "US dollars" or "US$". Large chart axis values are shortened, such as `$120K`. Dates are written `22 Dec 2026`. Timeline entries show the time too, with "Today" or "Yesterday" for recent ones.

## Other screens

- **Sign-in:** the name "Accountable" above one white panel with the email, password and "Sign in" button, in the middle of the page.
- **User menu:** opens from the initials. It shows your name and email, the three themes with a tick beside the current one, and "Sign out".
- **Record pages:** a link back to the list, with edit and delete at the top. Details are in a narrower left panel, with linked records and the timeline on the right. "Log activity" is the main button on contacts and deals.
- **Forms:** a dialog, with required fields marked. Errors appear beside the field and keep what was typed. Closing a changed form asks first. In the deal form, choosing a stage updates the probability and close date fields straight away, so the user sees them before saving. Choosing a contact fills in a blank organization.
- **Messages:** "Deal saved", "Couldn't save the deal. Check that Accountable is still running, then try again."

## Light and dark mode

- **MODE-1** The app has a light and a dark mode. A new browser starts in light mode, whatever the device's own setting is.
- **MODE-2** The theme in the user menu is Light, Dark or System, on every page. System follows the device's setting, and changes with it while the page is open.
- **MODE-3** The switch happens straight away, without a reload, and keeps the page and anything typed as they are.
- **MODE-4** The choice is remembered in the browser. It survives a refresh, a restart and `npm run seed`, and each browser keeps its own. A page opens in the remembered mode, with no flash of the other one.
- **MODE-5** Everything on the screen follows the mode, including charts, dialogs, form controls and messages.

## Quality

- **QUAL-1** Designed for 1280 to 1920 px wide screens, in light and dark mode. At 1280 px the page itself doesn't scroll sideways, even with very long names, though the board may scroll inside its own area.
- **QUAL-2** Everything works by keyboard with a visible focus ring. A dialog starts on its first field and gives focus back when it closes. Text contrast is at least 4.5:1 in both modes. Color is never the only sign of a state.
- **QUAL-3** Every screen has a loading, empty and error state. The error state has a "Try again" button.
- **QUAL-4** No errors or warnings in the browser console.
- **QUAL-5** A missing record or unknown address shows a page that says so, with a link back.
