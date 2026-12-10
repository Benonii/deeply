# Contributing

Corrections are the most valuable contribution. Convex changes over time, and a course about internals is only useful while it's accurate.

## Setup
```bash
npm install
npx convex dev   # the backend: sign-in, chat, courses and progress sync
npm run dev
```

## Where things live
- `src/engine/`: the course reader and its blocks (Section, Callout, Code, Flow, Check)
- `convex/`: the app's own backend (chat, courses, progress)

## Rules for content
- Technical claims about Convex internals should link to, or be checkable against, the Convex docs or source. Mark anything uncertain as approximate.
- Diagram labels are placed automatically; keep node labels short so they fit their boxes.

## Before opening a PR
`npm run typecheck && npm run build` must pass. CI runs both.

## Text fields on touch screens
Text fields keep 16px text or more on touch screens, or iOS zooms the page when one is focused. One rule in `src/engine/styles.css` sets this for every field. Don't give a field's font size `!important`. `npm run lint:fields` checks both, and CI runs it.
