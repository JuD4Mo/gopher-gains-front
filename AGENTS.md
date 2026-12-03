# Gopher Gains Frontend — Agent Context

## Project
Angular 22 standalone + Tailwind CSS v3. Gym workout tracker. No NgModules.
Single repo: Go backend at root, Angular in `gopher-gains-front/`.

## Quick Start
```bash
cd gopher-gains-front
npm start          # dev server on :4200 (generates env, --poll 2000 for WSL)
npm run build      # production build
```

## Routes
| Path | View | Role |
|---|---|---|
| `/` | Redirect → `/admin` | — |
| `/admin` | Admin dashboard | admin |
| `/my` | User dashboard | user |
| `/exercises` | List all exercises | any |
| `/exercises/new` | Create exercise | admin |
| `/routines` | List all routines | any |
| `/sessions` | List all sessions | any |
| `/sessions/new` | Create session | any |
| `/users` | List users | admin |
| `/assignments` | Assign routines to users | admin |

## Role System
Keycloak signs people in (`keycloak-js`, tokens in memory). Realm role `admin` makes an admin; anyone else is a member.
- `core/services/auth.service.ts` — `currentRole`, `me`, login, register, logout
- `core/services/auth.interceptor.ts` — sends the token to the API only
- `core/guards.ts` — `authGuard`, `adminGuard` (the API enforces the same rules)
- Top menu: `adminOnly` items (Users, Assignments) hidden for members

## Architecture
- `core/services/theme.service.ts` — light/dark theme
- `core/layout/default-layout.component.ts` — top menu, mobile menu and bottom bar
- `shared/services/toast.service.ts` — auto-dismiss toasts (3s)
- `shared/components/ui.ts` — Plate, PageHead, Tabs, Find, Figure, Sleeve, Loading, Error, Empty
- `shared/format.ts` — dates, numbers, API error text
- `features/dashboard/` — two views (admin / user) via `@if (auth.currentRole() === 'admin')`

## Design
See `DESIGN.md`. Tokens and classes live in `src/styles.css`; plates come from `tools/make-art.py`.

## API
- Base: `http://localhost:8080/api/v1` (from `.env`)
- Response: `{ status, data, meta: { page, perPage, pageCount, totalCount } }`
- Every request needs a token. DELETE exists only for sessions, sets and routine exercises
- All entities use camelCase JSON (Meta struct in Go was fixed to camelCase)

## Build Notes
- `tsconfig.app.json` has `rootDir: "./src"` — required for TS 5.5+
- PostCSS v8 (Tailwind v3), not v4 (incompatible with Angular 22 Vite build)
- `"type": "module"` in package.json for ES module scripts

## User Model
```ts
export type UserRole = 'admin' | 'user';
export interface User {
  id: number; name: string; lastName: string; email: string;
  role?: UserRole; createdAt: string; updatedAt: string;
}
```

## What's Missing (Future Work)
- Quick-log set entry during active session (core interaction)
- Backend auth / real role enforcement
- Keyboard shortcuts for fast set logging
- Session resume from dashboard
- DELETE endpoints (missing from backend)
