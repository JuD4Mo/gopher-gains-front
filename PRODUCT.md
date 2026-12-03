# Product

## Register

product

## Users

Two roles sharing the same interface, with different visible surfaces:

- **Admin** (one or more): Creates default routines (e.g. PPL, Push/Pull/Legs), manages the exercise catalog, and oversees users. Sees everything: dashboard, exercises, routines, users, sessions, assignments.
- **Regular user**: Tracks their own gym progress. Browses the exercise catalog, picks from existing (or creates custom) routines, logs workout sessions with sets/reps/weight/RIR. Does NOT see the Users tab or admin-level assignment features.

Primary context: a person at the gym or at home tracking their workout in real time — recording sets between exercises, checking their routine's exercise list, logging weight and reps.

## Product Purpose

Gopher Gains lets people track their strength training progress. Instead of carrying a notebook or relying on memory, users log each workout session: which exercises they did, with what weight, reps, and how close to failure (RIR). Default routines (created by admins) give new users a starting point without needing to build everything from scratch.

## Brand Personality

Robusta, amena, intuitiva — strong and grounded like iron, raw like a hardcore flyer, intuitive enough to use between sets without friction.

## Anti-references

- Generic SaaS dashboards (grey/blue, corporate, forgettable)
- Overly gamified fitness apps (badges, streaks, social features)
- Dark, aggressive "beast mode" gym aesthetics
- Card-heavy grids where every card looks identical

## Design Principles

1. **Loud hierarchy** — big type says where you are; data comes right after.
2. **Purposeful color** — deep greens and bone carry the identity. Rust and red only mean "open" and "error/delete".
3. **Scene-grounded** — records, flyers and tour dates, not dashboard templates. See `DESIGN.md`.
4. **Respect the set** — the core interaction (logging a set) must be fast and obvious. Every UI decision serves that flow.
5. **Progressive disclosure** — admins see the full toolset; regular users see only what they need. The interface adapts to who's using it.

## Routing & Role Architecture

Two role-based routes. The role comes from the Keycloak token:
- `/admin` — Admin dashboard with full stats (exercises, routines, users, sessions), Quick Actions (New Exercise, New Routine, New User, New Session), and Overview with assignments link
- `/my` — User dashboard with personal stats (My Sessions, Assigned Routines, Exercises Available), Recent Sessions list, My Routines list, and simplified Quick Actions (Start a Session, Browse Exercises)
- `/` — Landing page

`AuthService` (in `core/services/auth.service.ts`) keeps the role and the signed in user as signals.

The top menu filters nav items by role using a `computed` signal. Items with `adminOnly: true` (Users, Assignments) are hidden when `currentRole === 'user'`. The Dashboard link points to `/admin` or `/my` depending on the current role.

The API checks the token and the role on every request.

## Future: Quick Log & Micro-interactions

The core interaction (logging a set during a workout) is not yet implemented. Planned patterns:
- Quick-log: fast inline set entry during an active session, no page navigation
- Keyboard shortcuts for fast set logging (tab between weight/reps/RIR, enter to submit)
- Session resume from dashboard recent sessions list

## Known Technical Details

- **Dev server**: `npm start` from `gopher-gains-front/` (runs `env:generate` then `ng serve --poll 2000`). Polling needed for WSL file system watch to work.
- **Build**: `npm run build`. `tsconfig.app.json` has `rootDir: "./src"` to fix TypeScript output layout error.
- **API base URL**: Configured in `.env` as `NG_APP_API_URL=http://localhost:8080/api/v1`. Generated to `src/environments/environment.ts` via `tools/env-to-ts.mjs`.
- **Backend**: Go on port 8080. No auth. Response format: `{ status: 200, data: [...], meta: { page, perPage, pageCount, totalCount } }` with camelCase keys.

## Accessibility & Inclusion

No specific requirements at this stage. Standard WCAG AA contrast ratios and keyboard navigation apply.
