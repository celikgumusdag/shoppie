<p align="center">
  <img src="public/icon-192.png" alt="" width="112">
</p>

<h1 align="center">Shoppie</h1>

<p align="center">
  <a href="https://github.com/celikgumusdag/shoppie/blob/main/package.json"><img src="docs/badges/version.svg" alt="Version"></a>
  <a href="https://github.com/celikgumusdag/shoppie/blob/main/VERSIONS.md"><img src="docs/badges/version-notes.svg" alt="Version notes"></a>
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
  <a href="https://github.com/celikgumusdag/shoppie/actions/workflows/test.yml"><img src="https://raw.githubusercontent.com/celikgumusdag/shoppie/badges/ci.svg" alt="CI status"></a>
  <a href="https://github.com/celikgumusdag/shoppie/actions/workflows/deploy.yml"><img src="https://raw.githubusercontent.com/celikgumusdag/shoppie/badges/deploy.svg" alt="Deploy status"></a>
  <br>
</p>

<p align="center">
  <a href="https://vite.dev"><img src="docs/badges/vite.svg" alt="Vite version"></a>
  <a href="https://www.typescriptlang.org"><img src="docs/badges/typescript.svg" alt="TypeScript version"></a>
</p>

## Screenshots

### Phone

| Shopping list (English) | Picture suggestions (English) | Picture suggestions (Dutch) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/shopping-list-en.jpg" alt="Shopping list with four items and their pictures" width="220"> | <img src="docs/screenshots/picture-suggestions-en.jpg" alt="English picture suggestions for cheese" width="220"> | <img src="docs/screenshots/picture-suggestions-nl.jpg" alt="Dutch picture suggestions for potatoes" width="220"> |

| Saved picture (Turkish) | Picture suggestions (Turkish) |
| :---: | :---: |
| <img src="docs/screenshots/saved-picture-tr.jpg" alt="Turkish list with a saved apple picture" width="220"> | <img src="docs/screenshots/picture-suggestions-tr.jpg" alt="Turkish picture suggestions for quince" width="220"> |

### Tablet

| Shopping list | Picture suggestions |
| :---: | :---: |
| <img src="docs/screenshots/tablet-list.jpg" alt="Shopping list on a tablet" width="330"> | <img src="docs/screenshots/tablet-suggestions.jpg" alt="Picture suggestions on a tablet" width="330"> |

## The app

Made for phones and tablets. It works in a desktop browser too.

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
- Get suggested pictures for the item's name, from Wikipedia and Wikimedia
  Commons, in English, Dutch, or Turkish.
- If there is no good match, Shoppie shows fewer pictures or none instead of
  unrelated ones.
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

### How pictures are matched

Searching pictures by word goes wrong easily: "apple" is also a company, and
"elma" (Turkish for apple) is also a surname. So Shoppie first settles which
product a name means and then only shows pictures of that product:

1. It looks the name up in a built-in product dictionary for the selected language.
2. If it isn't there, it asks Wikidata for a kind of thing with exactly that
   name, which leaves out people, places, companies, and songs.
3. Next it tries the other two languages, and then the last words of the name
   ("red apples" → "apples").
4. The pictures are the ones Wikidata lists for the product and the main
   pictures of its Wikipedia articles, without logos, maps, and drawings.

To fix or add a product, edit [`scripts/data/groceries.txt`](scripts/data/groceries.txt)
and rebuild the dictionary from a checkout of
[openfoodfacts-server](https://github.com/openfoodfacts/openfoodfacts-server):

```sh
node scripts/dictionary.mjs ../openfoodfacts-server
```

The dictionary contains data from [Open Food Facts](https://world.openfoodfacts.org),
available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
The files in `src/media/dictionary/` are offered under that same license.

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

## Local development

See [REQUIREMENTS.md](REQUIREMENTS.md) for everything you need.

You need Node.js 22.12 or newer.

```bash
git clone https://github.com/celikgumusdag/shoppie.git
cd shoppie
npm ci
npm run dev
```

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Development server with instant reload |
| `npm run build` | Production build in `dist/` |
| `npm run preview` | Serves the production build |
| `npm run lint` / `npm run format` | Check or fix style with Biome |
| `npm run typecheck` | TypeScript in strict mode |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright; run `npx playwright install chromium` once) |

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

## Architecture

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
  Editor --> Pictures["Product dictionary, Wikidata, Wikipedia, Commons"]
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
