# Design

Art direction: the hardcore flyers and covers in the `referencias` folder. Loud where nothing is being read closely (landing, login, empty pages, and one cover on a routine's own page): hand-made letters, tattoo flash, heavy grain. Ordered where people work (lists, set logging): *Hyperview* geometry, striped italics, empty space. All drawings are our own; they adapt the flyers' motifs but never trace them or use the band's logo, posters or photos.

## Exploration
- **Functions:** landing, Keycloak login and sign up with two roles, two dashboards, CRUD of exercises, routines and users (the API has no delete for them), routine steps, assignments, workout sessions with live set logging, progress.
- **Limits:** the Go API is fixed. Sign in happens on Keycloak, whose pages use the theme in `docker/keycloak/theme`. The API rejects reps (or seconds) of 0. Session energy has no field, so it is never saved. There are no photos.
- **Opportunities:** exercises read like a tracklist, each routine has a record sleeve on its own page, sessions like tour dates, and forms like a sentence.

## Colour
Forest `#172019`, Deep Green `#304B37`, Bone `#F0EFE7`, Charcoal `#202220`, Muted Sage `#899184`.
Added: a rust for "open" and a red for delete/errors, the only two signals the palette lacks. Tokens are in `src/styles.css` under `[data-theme]`; never write a colour in a page if a token exists. Mostly black and paper. Green is kept for starting a workout, the next-workout block and the latest week. `.green`, `.black` and `.paper` fix a block's colour in both themes.

## Type
Archivo (variable width and weight) and Courier Prime. Pirata One, Graduate, Covered By Your Grace and IM Fell English SC appear only on routine sleeves, like band names on a flyer.
- `.strip`: leaning letters cut by lines.
- `.shout`: condensed black capitals, page titles.
- `.name`: wide heavy, names of things.
- `.num`: condensed figures.
- `.note`: typewriter, dates and annotations only.

## Surfaces and geometry
Square corners, no shadows, no cards. 2px ink rules open a block and 1px hairlines divide rows. Solid blocks bleed off one edge, once per page. Light grain covers everything; `.noisy` adds heavy grain to posters.

## Plates
`tools/make-art.py` draws the logo, the tattoo flash (`gopher`, `moth`, `bell`, `web`, `flower`, `cat`, `devil`, `lunar`, `bloom`) and the geometry (`hexes`, `peaks`, `bars`, `halves`, `diamonds`). The newer flash adapts motifs from the reference flyers to the gym: the fanged cat bites a bar, the devil lifts a kettlebell. Adapt a motif, never trace a drawing or use the band's name or logo. Plates are CSS masks, so they follow the theme; on dark, flash with a face or body uses its `-sticker` version. After redrawing, copy `gopher-sticker.svg` and `logo-dark.svg` to `docker/keycloak/theme/login/resources/img`. A routine's id picks its sleeve. Lists of routines use the `bare` thumbnail next to the name, never full covers. Photos, if added, should be monochrome halftone.

## Icons
None. Actions are words.

## Rules
- Tap targets are at least 44px; focus is always visible; text contrast is at least 4.5:1.
- Plates never sit in front of text. Words on a sleeve keep a solid background. Motion stops with `prefers-reduced-motion`.
- Show only data from the API. Every list has loading, error and empty states.
- The app is zoneless: page state goes in signals.
