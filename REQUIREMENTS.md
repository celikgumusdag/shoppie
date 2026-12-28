# Requirements

What you need to use or work on Shoppie.

## To use it

- A current browser with JavaScript, WebAssembly and IndexedDB.
- A network connection for the first visit, picture search and sending changes to shared lists.

## To develop it

- Git
- Node.js 22.12 or newer, with npm
- Chromium for the browser tests: `npx playwright install chromium`
- Dependencies: `npm ci` installs the exact versions in `package-lock.json`

## To publish your own copy

- A GitHub repository with **Settings → Pages → Source** set to **GitHub Actions**.
- Optional, for shared lists: a [Supabase](https://supabase.com) project, set up with `supabase/setup.sql`.
