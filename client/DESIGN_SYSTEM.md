# Design system

Dark-first, precision aesthetic: layered surfaces, 1px hairlines, restrained
color that only carries meaning. All values live in
[`src/styles/tokens.css`](src/styles/tokens.css). Components never use raw hex.

## Files

| File | Purpose |
| --- | --- |
| `src/styles/tokens.css` | Color, type, space, radius, elevation, motion and layer tokens. Dark on `:root`, light on `:root[data-theme='light']`. |
| `src/styles/base.css` | Reset, type utilities (`.mono`, `.display`, `.eyebrow`), buttons, inputs, skeleton, reduced-motion rules. |
| `src/styles/app.css` | Component styles (shell, auth, workspace, charts, list, modal, menu, toast). |
| `src/styles/print.css` | Print-only monthly report. |

## Theme

- Dark is the default. The toggle in the header writes `et.theme` to
  localStorage. `public/index.html` applies it before first paint, so the page
  never flashes the wrong theme.
- `useTheme` (`src/hooks/useTheme.js`) sets `data-theme` on `<html>`
  synchronously, so charts that resolve CSS variables (`useCssVars`) pick up
  the new values on the same render.

## Color

### Surfaces (back to front)

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--bg` | `#08090b` | `#f4f5f7` | Page |
| `--surface-1` | `#0f1114` | `#ffffff` | Panels, cards, dialogs |
| `--surface-2` | `#15181c` | `#f7f8fa` | Inputs, raised rows |
| `--surface-3` | `#1c2026` | `#eef0f3` | Hover / pressed, chart tracks |
| `--border` | `#22262d` | `#e2e5ea` | Hairlines between regions |
| `--border-strong` | `#2f343c` | `#cfd4db` | Control outlines |

Depth comes from a step up in surface plus a hairline. Shadows (`--elev-*`)
only add to that, they never stand in for it.

### Text

`--text-1` (primary), `--text-2` (secondary), `--text-3` (tertiary / labels).
Measured contrast on `--surface-1`: dark 16.3 / 8.5 / 5.6 : 1, light
18.0 / 8.0 / 5.5 : 1. Every pair passes WCAG AA for body text. `--text-3`
still passes on `--surface-3`: 4.9 : 1 dark, 4.8 : 1 light.

### Accent and state

Each state token has a soft background companion (`*-soft`) for tinted panels.

| Token | Meaning | Always paired with |
| --- | --- | --- |
| `--accent` | Primary action, focus ring, selection | Label text |
| `--success` | Server online, spending down, import done | Icon or word |
| `--warning` | Server waking, spending up | Icon or word |
| `--danger` | Errors, destructive actions, server offline | Icon or word |
| `--guest` | Guest mode banner, "Demo" tags | Text label |
| `--state-online/-waking/-offline/-checking` | Connection pill | Text label |

State is never shown by color alone. The status pill pairs a dot with text,
deltas pair an arrow with "more/less than", and errors pair an icon with a
message.

### Category identity

Seven fixed slots (`--cat-1` … `--cat-7`) plus a neutral `--cat-other`, mapped
by name in `src/lib/categories.js` (Food & Dining, Transport, Housing,
Utilities, Shopping, Health, Entertainment). Hues are spaced so no two share a
family (blue, vermilion, teal-green, yellow, pink, sky, violet) and lightness is
varied so every pair stays apart under deuteranopia and protanopia simulation.
Every slot is at least 3:1 against `--surface-1` in both themes (WCAG 1.4.11),
so the light theme uses darker steps of the same hues. Hues are never cycled: custom
categories fold into neutral gray. Each mark sits next to its category name, so
color is never the only cue. The status reds and greens stay out of the
category set.

## Typography

| Role | Family | Notes |
| --- | --- | --- |
| Display / headings | Inter 600–700 (`--font-display`) | Tight tracking (`--tracking-display: -0.03em`) |
| Body / UI | Inter 400–500 (`--font-sans`) | 15px base |
| Metrics, amounts, dates, counts | JetBrains Mono 400–500 (`--font-mono`) | `.mono`: `tabular-nums` + slashed zero, so digits line up in columns |
| Labels | Inter 600, uppercase, `--tracking-label` | `.eyebrow`, `.tile__label` |

Fonts are self-hosted through `@fontsource` (latin subset only), so the app
makes no third-party font requests.

Scale: `--text-xs` 12, `--text-sm` 13, `--text-md` 15, `--text-lg` 18,
`--text-xl` 24, `--text-2xl` 32, and `--text-3xl` fluid from 32 to 48.

## Space, radius, elevation

- 4px grid: `--space-1` (4) to `--space-12` (48). Page gutter is
  `--gutter: clamp(16px, 3vw, 32px)`. Content max width is 1440px.
- Radii: `--radius-xs` 4 (tags, bars), `-sm` 6 (controls), `-md` 10 (menus,
  notices), `-lg` 14 (panels, dialogs), `-pill`.
- Elevation: `--elev-1` (panels), `--elev-2` (auth card, chart tooltip),
  `--elev-3` (menus, dialogs, toasts).

## Motion

- Durations: `--dur-fast` 120ms (hover, press), `--dur-base` 200ms (menus,
  toasts), `--dur-slow` 320ms (dialogs, bar growth).
- Easing: `--ease-out` for entrances, `--ease-in-out` for loops.
- Tactile press: buttons translate 1px and scale to 0.985 on `:active`.
- `prefers-reduced-motion: reduce` sets every duration token to 0 and stops
  animations and transitions globally. The loading spinner is the one
  exception: it keeps a slow rotation as a progress cue. Recharts animation is
  turned off as well.

## Interaction and layout rules

- **Targets:** every control is at least 44×44px (`--control-h`,
  `--target-min`). Small buttons only lose padding, not height.
- **Focus:** a 2px `--border-focus` outline via `:focus-visible`. Inputs also
  get a 3px `--accent-soft` ring.
- **Breakpoints:** content is designed from 375px up to ultrawide.
  - ≤ 560px: header and list rows compact, dialogs become bottom sheets.
  - ≤ 720px: fixed bottom action bar (Export + "Add expense"), and toolbar
    actions move into it.
  - ≤ 960px: telemetry goes 2×2.
  - ≤ 1080px: charts sit above the list.
  - ≥ 1680px: wider list column.
- **Overflow:** `body { overflow-x: hidden }` is only a backstop. Every flex
  and grid child that holds text sets `min-width: 0` and ellipsis. QA checks
  `scrollWidth === innerWidth` at 375, 768, 1440 and 2560px.

## Components (where to find them)

| Component | File |
| --- | --- |
| Button (primary / secondary / ghost / danger; md / sm; icon-only) | `components/ui/Button.js` |
| Modal (focus trap, Esc, focus restore, bottom sheet on mobile) | `components/ui/Modal.js` |
| Skeleton, StatusPill, Toast, StateBlock | `components/ui/Feedback.js` |
| Icon (inline stroke set) | `components/ui/Icon.js` |
| Telemetry tiles | `components/dashboard/Telemetry.js` |
| Category breakdown (ranked bars, click to filter) | `components/charts/CategoryBreakdown.js` |
| Spend timeline (Recharts bar + tooltip) | `components/charts/SpendTimeline.js` |
| Print report | `components/report/PrintReport.js` |

## Charts

- **Category breakdown:** ranked horizontal bars built in HTML, each with a
  direct label, value and share. Past 7 rows the tail folds into "N other
  categories". Clicking a row filters the dashboard.
- **Spend timeline:** a single series in a single hue (`--chart-bar`), with
  recessive grid and axes (`--chart-grid`, `--chart-axis`), mono tick labels,
  a hover tooltip and a column-highlight cursor. There is one y-axis only.
