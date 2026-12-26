<p align="center">
  <img src="public/icon-192.png" alt="" width="112">
</p>

<h1 align="center">Shoppie</h1>

<p align="center">
  <a href="https://github.com/celikgumusdag/shoppie/blob/main/package.json"><img src="https://img.shields.io/github/package-json/v/celikgumusdag/shoppie?label=Version&amp;color=f59e0b&amp;style=for-the-badge" alt="Version"></a>
  <a href="#versions"><img src="https://img.shields.io/badge/Version_notes-8b5bd1?style=for-the-badge" alt="Version notes"></a>
</p>

<p align="center">
  A shopping list with pictures, made for phones.<br>
  Swipe to tick things off and share the rest with a link. No account needed.
</p>

<p align="center">
  <a href="https://celikgumusdag.github.io/shoppie/"><img src="docs/play.svg" alt="Open it" width="180"></a>
</p>

<p align="center">
  <br>
  <a href="https://github.com/celikgumusdag/shoppie/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/celikgumusdag/shoppie/test.yml?branch=main&amp;label=CI&amp;logo=githubactions&amp;logoColor=white&amp;style=for-the-badge" alt="CI status"></a>
  <a href="https://github.com/celikgumusdag/shoppie/actions/workflows/deploy.yml"><img src="https://img.shields.io/github/actions/workflow/status/celikgumusdag/shoppie/deploy.yml?branch=main&amp;label=Deploy&amp;logo=githubactions&amp;logoColor=white&amp;style=for-the-badge" alt="Deploy status"></a>
  <br>
  <br>
</p>

<p align="center">
  <a href="https://vite.dev"><img src="https://img.shields.io/github/package-json/dependency-version/celikgumusdag/shoppie/dev/vite?label=Vite&amp;logo=vite&amp;logoColor=white&amp;color=646cff&amp;style=for-the-badge" alt="Vite version"></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/github/package-json/dependency-version/celikgumusdag/shoppie/dev/typescript?label=TypeScript&amp;logo=typescript&amp;logoColor=white&amp;color=3178c6&amp;style=for-the-badge" alt="TypeScript version"></a>
</p>

## Screenshots

| Shopping list (English) | Picture suggestions (English) | Picture suggestions (Dutch) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/shopping-list-en.jpg" alt="Shopping list with a banana item" width="220"> | <img src="docs/screenshots/picture-suggestions-en.jpg" alt="English picture suggestions for cheese" width="220"> | <img src="docs/screenshots/picture-suggestions-nl.jpg" alt="Dutch picture suggestions for potatoes" width="220"> |

| Saved picture (Turkish) | Picture suggestions (Turkish) |
| :---: | :---: |
| <img src="docs/screenshots/saved-picture-tr.jpg" alt="Turkish item editor with a saved apple picture" width="220"> | <img src="docs/screenshots/picture-suggestions-tr.jpg" alt="Turkish picture suggestions for quince" width="220"> |

## The app

Create a shopping list, add pictures if you like, and share it with a link. The list stays in your own browser and nobody needs an account.

### Shopping list

- Add, edit, and remove items.
- Mark items as bought and see how many remain.
- Empty the whole list after confirming the action.
- Keep list items and pictures between visits using SQLite in the browser,
  persisted in IndexedDB.

### Touch and keyboard controls

- Swipe an item right to mark it bought or unbought.
- Swipe left to delete an item, then confirm the deletion.
- Press and hold an item to edit it.
- Focus an item and press **Enter** to edit, **Space** to toggle bought status,
  or **Delete** to remove it.

### Pictures

- Take a picture or choose an image file when creating or editing an item.
- Search for suggested pictures using the item's name. Suggestions come from
  Wikipedia, Wikimedia Commons, and Openverse.
- Search suggestions use the selected language (English, Dutch, or Turkish);
  Dutch and Turkish searches can fall back to English.
- Images selected or uploaded by the user are resized in the browser before
  being stored.

### Languages, themes, and sharing

- The flag selector switches the whole interface between English, Dutch, and
  Turkish. Buttons, dialogs, messages, counts, and accessibility labels follow
  the selected language; item names you enter are kept as written. The choice
  is remembered in browser storage.
- Follow the device's light or dark appearance preference.
- Share the unbought items, with pictures, as a short link (`#s=<id>`) when
  Supabase is configured. If it is not configured or the upload fails, the list
  is encoded in the link itself, and pictures are left out when that link would
  exceed 4,000 characters. Older long links still open.
- A shared list is a snapshot: the recipient can swipe right to mark items
  bought, which is saved only in their browser and not synced back.
- Tap a picture, on your own list or a shared one, to see it larger; tap again to close it.
- Add it to your home screen to open it like an app, without browser bars.
- Use the home icon on a shared page to return to the recipient's own list.
- Send the link through the device's native share dialog, or copy it to the
  clipboard when native sharing is unavailable.
- On iPhone, a second tap on share may be needed after the upload.
- Share links require a hosted Shoppie address that your contact can reach;
  `localhost` development links are not shareable with other devices.

Picture search follows the selected language too. It starts with the matching
Wikipedia language:

| Selected language | Example item | Search starts with |
| --- | --- | --- |
| English | `potatoes` | English Wikipedia |
| Dutch | `aardappelen` | Dutch Wikipedia |
| Turkish | `patates` | Turkish Wikipedia |

Dutch and Turkish searches can use an English Wikipedia title as a fallback.
Wikimedia Commons and Openverse are also searched with that English title when
available, so results can include images shared across languages.

### Data and privacy

Your own list stays in the browser on your device. Picture search sends the item
name to external picture services.

With Supabase configured, sharing uploads the unbought item names and pictures
to your Supabase project. Anyone who has the link can view that list. Links stop
opening after 30 days, but the rows remain in the database until you delete
them. Without Supabase, the shared data is carried in the link's URL fragment.

The app's SQLite statements are fixed strings. Item names, image data, and IDs
are passed as bound values rather than interpolated into SQL.

### Requirements and limitations

- The app runs in the browser; only shared short links use a hosted database.
- Google Fonts and the picture search services are external and need network
  access. Picture search always requires a connection.
- The SQLite database is exported and saved to IndexedDB after each change,
  which is suitable for personal shopping lists rather than large datasets.
- Persisted browser storage is specific to the browser and device where the
  list was created. Clearing site data removes the local list.

## Run it

See [REQUIREMENTS.md](REQUIREMENTS.md) for everything you need.

You need Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with instant reload |
| `npm run build` | Production build in `dist/` |
| `npm run preview` | Serves the production build |
| `npm run lint` / `npm run format` | Check or fix style with Biome |
| `npm run typecheck` | TypeScript in strict mode |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests (run `npx playwright install chromium` once) |

### Set up short share links (optional)

1. Create a project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run [`supabase/setup.sql`](supabase/setup.sql).
3. Put your project URL and **publishable** key at the top of
   `src/config.ts`. If you fork this repository, replace the
   values that are there with your own.

The publishable key is designed to be public. Never commit the secret key or the
database password. The SQL script blocks direct table access and only allows
creating a list or reading one by its ID. Anyone with the publishable key can
still create lists, so watch your usage. Free Supabase projects may be paused
after a period of inactivity.

## Versions

| Version | What changed | Code |
| :---: | :--- | :---: |
| **1.0.7** | Larger badges | [compare](https://github.com/celikgumusdag/shoppie/compare/d89594f...5a65ace) |
| **1.0.6** | A Play button that is really bigger | [compare](https://github.com/celikgumusdag/shoppie/compare/2cfce26...4fe5b1c) |
| **1.0.5** | Bigger Play button | [compare](https://github.com/celikgumusdag/shoppie/compare/7c67803...1c27c4d) |
| **1.0.4** | CI and Deploy badges under the Play button | [compare](https://github.com/celikgumusdag/shoppie/compare/0ba4fa9...88214b3) |
| **1.0.3** | Status badges on top, a Play button, contributing and requirements pages | [compare](https://github.com/celikgumusdag/shoppie/compare/f1aa328...b7c5b97) |
| **1.0.2** | One page layout for every project, with automatic version notes | [compare](https://github.com/celikgumusdag/shoppie/compare/b7a206f...b1d4114) |
| **1.0.1** | Tests and deployment run separately. Automatic versions and live badges | [compare](https://github.com/celikgumusdag/shoppie/compare/a9cc17a...c236ab4) |
| **1.0.0** | First numbered version: lists with pictures, sharing by short link, three languages, app-like design and a home screen icon | [code](https://github.com/celikgumusdag/shoppie/tree/a9cc17a) |

`package.json` holds the version, and the badge at the top reads it from there. You do not have to do anything for a new version:

- Every deployment raises the last number by one and adds a row to this table from the commit messages. It does so in a commit of its own, so run `git pull` before your next push.
- For a bigger step, run `npm version minor --no-git-tag-version` (or `major`) and commit it. The deployment then keeps that number.

## Publish on GitHub Pages

Two separate workflows handle every push to `main`:

| Workflow | What it does |
| :--- | :--- |
| `.github/workflows/test.yml` | Lint, types, unit and browser tests. Also runs on pull requests |
| `.github/workflows/deploy.yml` | Starts once Test has passed: raises the version, builds and publishes to GitHub Pages |

Nothing is published if a check fails. To publish `main` again without a new version, run Deploy by hand from the Actions tab.

Pages needs **GitHub Actions** chosen under Settings → Pages.

### Updates and caching

Built files carry a content hash in their names, so browsers cannot reuse old
ones. Each deployment also writes `version.json`; an open page checks it when you
return and reloads if a newer version exists. Locally, this check is inactive.

If a deployment fails with "Deployment failed, try again later", check
[GitHub Status](https://www.githubstatus.com) and re-run the workflow.

## How it works

Shoppie is plain TypeScript with no UI framework, built with Vite.

```mermaid
flowchart TD
  main --> App
  App --> Own["OwnListPage"]
  App --> Shared["SharedListPage"]
  App --> Editor["ItemEditor + PictureSuggestions"]
  Own --> Repo["ItemRepository (SQLite)"]
  Own --> Share["ShareSheet"]
  Repo --> IDB[(IndexedDB)]
  Share --> Links["Supabase or link in the URL"]
  Shared --> Progress["SharedListProgress"]
  Editor --> Pictures["Wikipedia, Commons, Openverse"]
```

- **Two pages, one interface:** your own list and a shared one both implement `ListPage`.
- **SQLite** (sql.js) is bundled with the app and only downloaded for your own list, not for shared links.
- **Services** (storage, pictures, sharing) don't know about the interface and are unit tested in Node.

### Project structure

```text
src/
├── app/       # Composition root and the own / shared list pages
├── ui/        # Editor, list, gestures, language menu, dialogs
├── domain/    # The shopping item
├── data/      # SQLite repository and IndexedDB persistence
├── media/     # Picture resizing and picture search
├── share/     # Share links, share menu, shared-list progress
├── i18n/      # English, Dutch and Turkish texts
├── styles/    # One stylesheet per area
├── config.ts  # Supabase project and tunable numbers
└── main.ts    # Entry point
tests/unit/    # Vitest
tests/e2e/     # Playwright
supabase/      # Database setup for short links
index.html     # Markup and the update check
```

## Contributing

Bug reports and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

The code is released under the [MIT License](LICENSE). Pictures from Wikipedia,
Wikimedia Commons, and Openverse, including those visible in the screenshots,
keep their own licenses.
