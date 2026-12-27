# Contributing

1. Fork the repository and create a branch.
2. `npm ci`, then `npm run dev`.
3. Before opening a pull request, run `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:e2e`.
4. For interface changes, try a phone-sized screen in light and dark mode.

## Where things go

- Anything touching the page belongs in `src/ui` or `src/app`.
- Storage, search and sharing belong in `src/data`, `src/media` and `src/share`. Add a unit test.
- A new text needs all three files in `src/i18n`; the type check enforces it.
- Don't rename the IndexedDB database or its keys: people's lists live there.
- `supabase/setup.sql` runs in the tests, on a real Postgres in memory. After changing it, run it in the Supabase project too, before deploying.
- Don't raise the patch version; the Deploy workflow does that and writes the version notes from your commit messages.
- `scripts/badges.mjs` draws the README badges; no outside badge service is used. They follow new versions by themselves.
