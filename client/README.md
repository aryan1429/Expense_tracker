# Expense Tracker: client

A React 19 app built with Create React App 5. It talks to the Express API in
`../server` through `REACT_APP_API_URL`.

## Scripts

```bash
npm start          # dev server on :3000
npm test           # unit tests for the data layer (stats, exports, guest import)
npm run build      # production build (CI=true treats lint warnings as errors)
```

## Environment

| Variable | Purpose |
| --- | --- |
| `REACT_APP_API_URL` | API origin, for example `https://<service>.onrender.com`. A value ending in `/api/expenses` is also accepted. |
| `REACT_APP_CLIENT_URL` | Optional extra trusted origin for the Google OAuth popup message. |

## Structure

```
src/
  App.js                    providers + routing between auth / guest / account
  context/                  AuthContext, GuestContext, ServerStatusContext (warm-up ping)
  hooks/                    useExpenses (one API for guest + account), useTheme, useCssVars
  lib/                      api, guestStore, stats, exporters, format, categories, storage
  components/
    auth/                   AuthScreen, GoogleAuth
    layout/                 AppHeader, GuestBanner
    dashboard/              Toolbar, Telemetry, ExportMenu, GuestImport, ColdStartPanel
    charts/                 CategoryBreakdown, SpendTimeline
    expenses/               ExpenseList, ExpenseForm
    report/                 PrintReport (print-only)
    ui/                     Button, Modal, Icon, Feedback (Skeleton, StatusPill, Toast, StateBlock)
  styles/                   tokens.css, base.css, app.css, print.css
```

[DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) covers the tokens and UI rules.

## Features

- **Guest mode:** "Try as guest" on the sign-in screen runs the whole app on
  localStorage (`et.guest.v1`). It starts with a demo dataset labelled "Demo",
  which you can reset at any time.
- **Guest → account sync:** after you sign in, the app offers to import any
  guest entries you created. It POSTs them one by one through
  `/api/expenses/add`, skips entries the account already has (it compares
  description, amount and category), shows progress, then clears the guest
  store. Entries that fail stay in the guest store for a later retry.
- **Export:** CSV (guarded against formula injection), JSON (includes totals
  and filter metadata), and a printable monthly report (`window.print()` with
  print CSS). Every export uses the current filters and works in both modes.
- **Cold start:** an unauthenticated ping (`/api/test-direct`) runs on load to
  wake the Render free-tier instance. While it wakes, the UI shows a "Waking up
  server…" state with an elapsed timer and a retry button. When the API comes
  back, data loads automatically. A sleeping API no longer signs you out: the
  session falls back to the cached profile.

## API contract (unchanged)

| Method | Path | Body / result |
| --- | --- | --- |
| POST | `/api/auth/register` | `{ username, email, password }` → `{ token, user }` |
| POST | `/api/auth/login` | `{ email, password }` → `{ token, user }` |
| GET | `/api/auth/me` | → `{ user }` |
| GET | `/api/auth/google` | OAuth popup; posts `{ token, user }` to the opener |
| GET | `/api/expenses` | → `Expense[]`, newest first |
| POST | `/api/expenses/add` | `{ description, amount, category }` |
| DELETE | `/api/expenses/:id` | |
| GET | `/api/test-direct` | Health / warm-up |

There is no update route. In account mode, an edit creates the new version and
then deletes the original. The server stamps the date, so the edited entry is
dated "now". The UI says so in the edit dialog.
