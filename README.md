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
  Swipe to tick things off and keep lists together with others. No account needed.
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
  <a href="https://supabase.com"><img src="docs/badges/supabase.svg" alt="Supabase, Postgres version"></a>
  <a href="https://sql.js.org"><img src="docs/badges/sqlite.svg" alt="SQLite (sql.js) version"></a>
</p>

## Screenshots

### Phone

| Several lists (English) | Cleaning list (Turkish) | Dark mode |
| :---: | :---: | :---: |
| <img src="docs/screenshots/shopping-list-en.jpg" alt="Kitchen list with four items, one of them bought, and a second list for cleaning" width="220"> | <img src="docs/screenshots/cleaning-list-tr.jpg" alt="Turkish cleaning list with soap, dishwasher tablets and a sponge" width="220"> | <img src="docs/screenshots/dark-mode-en.jpg" alt="The kitchen list in dark mode" width="220"> |

| Picture suggestions (English) | Picture suggestions (Dutch) |
| :---: | :---: |
| <img src="docs/screenshots/picture-suggestions-en.jpg" alt="English picture suggestions for soap" width="220"> | <img src="docs/screenshots/picture-suggestions-nl.jpg" alt="Dutch picture suggestions for dishwasher tablets" width="220"> |

### Tablet

| Shopping list | Picture suggestions |
| :---: | :---: |
| <img src="docs/screenshots/tablet-list.jpg" alt="Shopping list on a tablet" width="330"> | <img src="docs/screenshots/tablet-suggestions.jpg" alt="Picture suggestions on a tablet" width="330"> |

## The app

Made for phones and tablets. It works in a desktop browser too.

Make a list for the kitchen, one for cleaning, and so on, with pictures if you like. Send the link of a list to somebody and you keep it up to date together. Nobody needs an account.

### Shopping list

- Keep several lists, such as Kitchen and Cleaning, and switch with one tap.
- Hold a list at the top and drag it to change the order. Everyone has their own order.
- Add, edit, and remove items.
- Mark items as bought and see how many remain.
- The buttons under a list rename it (pencil), empty it (eraser), or delete it (trash
  can). Emptying and deleting ask for confirmation first.
- Lists and pictures are kept on your device between visits, so they also open
  without a connection to the database.
- After one visit Shoppie itself opens without internet too, and doesn't wait longer than
  a few seconds for a weak signal.

### Touch and keyboard controls

- Swipe an item right to mark it bought or unbought.
- Swipe left to delete an item, then confirm the deletion.
- Tap an item to edit it.
- Hold an item and drag it to change the order. Everyone who shares the list sees the
  same order; items that are bought stay at the bottom.
- Focus an item and press **Enter** to edit, **Space** to toggle bought status,
  **Alt** with an arrow key to move it, or **Delete** to remove it.

### Suggested names

- While you type a new item, Shoppie suggests up to three names: what you added before
  comes first, then common products in the selected language. Tap one to go straight to
  its pictures.
- An item that you still have to buy is marked as on the list, so you don't add it twice.
- Accents are optional ("cilek" finds "Çilek"), and Japanese names are found by their sound.
- It works without a connection. What you added before stays on your device.

To add a product, edit [`src/names/products.txt`](src/names/products.txt), and
`scripts/data/groceries.txt` for its pictures (see below).

### Pictures

- Take a picture or choose an image file when creating or editing an item.
- Get suggested pictures for the item's name, from Wikipedia and Wikimedia
  Commons, in English, Dutch, Turkish, or Japanese.
- If there is no good match, Shoppie shows fewer pictures or none instead of
  unrelated ones.
- Images selected or uploaded by the user are resized in the browser before
  being stored.

### Languages, themes, and sharing

- The flag selector switches the whole interface between English, Dutch,
  Turkish, and Japanese. Buttons, dialogs, messages, counts, and accessibility labels follow
  the selected language; item names you enter are kept as written. The choice
  is remembered in browser storage.
- Follow the device's light or dark appearance preference.
- Tap a picture to see it larger; tap again to close it.
- Add it to your home screen to open it like an app, without browser bars. On phones and
  tablets, Shoppie asks for this as soon as you start to add an item or a list, until it
  is on your home screen. Android opens its own window; elsewhere Shoppie shows where to
  tap. When there was no
  sign of the app for three days, it asks again.
- On Android, hold the icon on the home screen to add an item right away.
- Send the link of a list through the device's native share dialog, or copy it
  to the clipboard when native sharing is unavailable.
- A shared link shows a preview with a picture in WhatsApp and similar apps, in the
  language of whoever shares it. Somebody new starts in that language too.
- Before the link goes out, Shoppie shows what is shared and what the other person can do.
- Share links require a hosted Shoppie address that your contact can reach;
  `localhost` development links are not shareable with other devices.

### Lists you keep together

- Every list is ready to be shared: just send its link, for example to your partner.
  Whoever opens it gets the list in their own Shoppie. A list you don't share stays yours.
- Everyone can add, edit, tick off, and delete items, and rename the list.
- Others see changes when they open or return to Shoppie, and within about
  10 seconds while it is open.
- Without a connection you can keep going; changes are sent later. If two people
  change the same item, both changes are kept where possible, and a deleted item
  stays deleted.
- Delete a list for everyone, or only remove it from your own device.
- On an iPhone, Safari and the app on the home screen have separate storage. Shoppie keeps
  their lists and language the same: a list that you open, make, or remove in one shows up in the other
  the next time you open it. This works for apps added with iOS 17.2 or later, from a
  Safari that has opened Shoppie before.

### How pictures are matched

Searching pictures by word goes wrong easily: "apple" is also a company, and
"elma" (Turkish for apple) is also a surname. So Shoppie first settles which
product a name means and then only shows pictures of that product:

1. It looks the name up in a built-in product dictionary for the selected language.
2. If it isn't there, it asks Wikidata for a kind of thing with exactly that
   name, which leaves out people, places, companies, and songs.
3. Next it tries the other languages, and then the last words of the name
   ("red apples" → "apples"). Japanese has no spaces, so there it tries the last characters.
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

Lists are kept on your phone and, encrypted, in the Supabase project. Picture search
sends the item name to Wikidata, Wikipedia, and Wikimedia Commons.

What is in the database is protected like this:

- **Encrypted on your phone.** List names, item names, and pictures are encrypted
  (AES-GCM) before they are sent. The key is only in the share link, after the
  `#`, and browsers don't send that part to any server. The database holds
  unreadable text; it can only see how many items there are, how big they are,
  when they changed, and which are ticked off.
- **One key per iPhone.** Which lists Safari and the app on the home screen share is stored
  the same way, encrypted, under a key of its own. That key travels in a cookie, the only
  thing an iPhone copies to a new app. The cookie belongs to one empty page, so it isn't
  sent along when you use Shoppie, and it is never part of a link you share.
- **No public files. Pictures have no web address. They are only handed out,
  encrypted, to someone who knows the random ID of the list.
- **Closed tables.** Visitors can't read, list, or search the tables, only call
  four functions that need the exact ID.
- **Deleting is erasing.** Deleting an item or replacing its picture erases the
  picture in the database right away. Deleting a list for everyone erases it with
  all pictures, and the other phones erase their copy the next time they open Shoppie.
- **Nothing stays forever.** A list that nobody opened for 30 days is erased
  from the database automatically. If a phone still has it, opening Shoppie there brings
  it back under the same link.

The link is the key: anyone who has it can read and change the list, so only send
it to people you trust. Somebody who saw a picture can of course have saved it.

Links from before version 1.2 were read-only copies. They stop opening after 30
days, and are then erased as well.

### Requirements and limitations

- The app runs in the browser; lists are also stored, encrypted, in a hosted database.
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

### Set up shared lists (optional)

1. Create a project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run [`supabase/setup.sql`](supabase/setup.sql).
3. Put your project URL and **publishable** key at the top of
   `src/config.ts`. If you fork this repository, replace the
   values that are there with your own.
4. For link previews, put your own address in `SITE` in `vite.config.ts`.

The publishable key is designed to be public. Never commit the secret key or the
database password. The script can be run again safely after an update. Supabase's
security advisor warns that anonymous visitors can call these functions; that is
intended, because there are no accounts. Free Supabase projects may be paused
after a period of inactivity.

## Architecture

Shoppie is plain TypeScript with no UI framework, built with Vite.

```mermaid
flowchart TD
  main --> App
  App --> Own["OwnListPage"]
  App --> Shared["SharedListPage"]
  App --> Editor["ItemEditor + PictureSuggestions"]
  Own --> Repo["ListRepository + ItemRepository (SQLite)"]
  Own --> Sync["ListSync"]
  Repo --> IDB[(IndexedDB)]
  Sync --> Repo
  Own --> Device["DeviceSync (iPhone: Safari and app)"]
  Device --> Sync
  Device --> Live
  Sync --> Live["LiveLists (encrypts)"]
  Live --> DB[(Supabase)]
  Shared --> Progress["SharedListProgress"]
  Editor --> Pictures["Product dictionary, Wikidata, Wikipedia, Commons"]
```

- **Two pages, one interface:** `OwnListPage` shows your lists. `SharedListPage` opens the read-only links from before version 1.2. Both implement `ListPage`.
- **SQLite** (sql.js) is bundled with the app and only downloaded for your lists, not for those old links.
- **Your phone first:** every change is saved locally and marked as waiting. `ListSync` sends what is waiting and brings in what others changed since last time.
- **Offline copy:** the build writes `sw.js`, a service worker that stores each version as one set. Pages come from the network first, so a new version always wins; the stored one opens when the network fails or takes over 3 seconds.
- **Services** (storage, pictures, sharing) don't know about the interface and are unit tested in Node.

### Project structure

```text
src/
├── app/       # Composition root and the pages
├── ui/        # Editor, list, tabs, gestures, language menu, dialogs
├── domain/    # The shopping item and the list
├── data/      # Lists and items in SQLite, saved in IndexedDB
├── names/     # Suggested item names
├── media/     # Picture resizing, product dictionary, picture search
├── share/     # Shared lists: sync, encryption, links, share menu
├── install/   # Suggests adding Shoppie to the home screen
├── offline/   # Service worker that opens the app without a connection
├── i18n/      # English, Dutch, Turkish and Japanese texts
├── styles/    # One stylesheet per area
├── config.ts  # Supabase project and tunable numbers
└── main.ts    # Entry point
tests/unit/    # Vitest
tests/e2e/     # Playwright
scripts/       # Releases, badges, and the product dictionary
supabase/      # Database setup for shared lists
index.html     # Markup and the update check
```

## Support

<p align="center">Finding this useful? You can support its development.</p>

<p align="center">
  <a href="https://github.com/sponsors/celikgumusdag"><img src="docs/sponsor.svg" alt="Sponsor me" width="180"></a>
</p>
