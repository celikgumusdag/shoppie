# Shoppie

Shoppie is a mobile-first shopping list web app. Create and manage a list, add
optional pictures, and keep the list stored locally in your browser. Users need
no account. The app is a static site; an optional Supabase project stores shared
lists so that share links stay short.

## Features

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
- Tap a picture in a shared list to see it larger; tap again to close it.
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

## Screenshots

| Shopping list (English) | Picture suggestions (English) | Picture suggestions (Dutch) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/shopping-list-en.jpg" alt="Shopping list with a banana item" width="220"> | <img src="docs/screenshots/picture-suggestions-en.jpg" alt="English picture suggestions for cheese" width="220"> | <img src="docs/screenshots/picture-suggestions-nl.jpg" alt="Dutch picture suggestions for potatoes" width="220"> |

| Saved picture (Turkish) | Picture suggestions (Turkish) |
| :---: | :---: |
| <img src="docs/screenshots/saved-picture-tr.jpg" alt="Turkish item editor with a saved apple picture" width="220"> | <img src="docs/screenshots/picture-suggestions-tr.jpg" alt="Turkish picture suggestions for quince" width="220"> |

## Data and privacy

Your own list stays in the browser on your device. Picture search sends the item
name to external picture services.

With Supabase configured, sharing uploads the unbought item names and pictures
to your Supabase project. Anyone who has the link can view that list. Links stop
opening after 30 days, but the rows remain in the database until you delete
them. Without Supabase, the shared data is carried in the link's URL fragment.

The app's SQLite statements are fixed strings. Item names, image data, and IDs
are passed as bound values rather than interpolated into SQL.

## Set up short share links (optional)

1. Create a project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run [`supabase/setup.sql`](supabase/setup.sql).
3. Put your project URL and **publishable** key at the top of
   `src/share/ShortLinkStore.js`. If you fork this repository, replace the
   values that are there with your own.

The publishable key is designed to be public. Never commit the secret key or the
database password. The SQL script blocks direct table access and only allows
creating a list or reading one by its ID. Anyone with the publishable key can
still create lists, so watch your usage. Free Supabase projects may be paused
after a period of inactivity.

## Project structure

```text
shoppie/
├── .github/
│   └── workflows/
│       └── pages.yml              # GitHub Pages deployment
├── .gitignore
├── LICENSE                        # MIT license
├── docs/
│   └── screenshots/
│       ├── shopping-list-en.jpg
│       ├── picture-suggestions-en.jpg
│       ├── picture-suggestions-nl.jpg
│       ├── saved-picture-tr.jpg
│       └── picture-suggestions-tr.jpg
├── index.html                     # App page and entry point
├── README.md                      # Project guide
├── src/
│   ├── app/
│   │   └── ShoppieApp.js          # App lifecycle and UI coordination
│   ├── data/
│   │   ├── IndexedDbStorage.js    # IndexedDB persistence
│   │   └── ItemRepository.js      # ShoppingItem model and SQLite operations
│   ├── languages/
│   │   ├── en.js                  # English strings
│   │   ├── nl.js                  # Dutch strings
│   │   ├── tr.js                  # Turkish strings
│   │   └── index.js               # Translation lookup
│   ├── media/
│   │   ├── ImageProcessor.js      # Local image loading and compression
│   │   └── PictureSuggestService.js # External picture search
│   ├── share/
│   │   ├── ShortLinkStore.js      # Short links through Supabase
│   │   ├── SharedListLink.js      # Snapshot link encoding and validation
│   │   └── SharedListProgress.js # Recipient-local bought status
│   ├── styles/
│   │   └── app.css                # Layout, themes, and component styling
│   └── ui/
│       ├── PictureViewer.js       # Enlarged shared-list pictures
│       ├── GestureController.js   # Swipe, hold, and keyboard interactions
│       └── ListRenderer.js        # Shopping list and count rendering
├── supabase/
│   └── setup.sql                  # Shared-list table and functions
└── tests/
    ├── ItemRepository.test.js     # Repository tests
    ├── SharedListLink.test.js     # Snapshot link tests
    └── SharedListProgress.test.js # Recipient-local status tests
```

The app is organized into small ES modules with class-based responsibilities:
`ShoppieApp` coordinates the UI, the renderer and gesture controller manage
list presentation and interaction, and the data and media modules handle
persistence and images separately.

## Run locally

Serve the project over HTTP; opening `index.html` directly with `file://` will
not work because the app uses ES modules and loads sql.js WebAssembly.

```sh
# Python
python -m http.server 8080

# Node
npx serve . -l 8080
```

Then open <http://localhost:8080>.

## Run tests

The tests use lightweight fakes for SQLite and browser storage. Run them with Node:

```sh
node tests/ItemRepository.test.js
node tests/SharedListLink.test.js
node tests/SharedListProgress.test.js
```

## Deploy to GitHub Pages

The workflow in `.github/workflows/pages.yml` deploys the static site when
changes are pushed to `main`; it can also be started manually from the Actions
tab. In the repository settings, set **Settings → Pages → Build and deployment
→ Source** to **GitHub Actions**.

### Updates and caching

On each deployment the workflow renames `src/` to `src-<commit>/`, updates the
paths in `index.html`, and writes `version.json`. This stops browsers reusing
old app files. An open page checks the version when you return to it and reloads
if a newer one exists. Locally, this check is inactive.

If a deployment fails with "Deployment failed, try again later", check
[GitHub Status](https://www.githubstatus.com) and re-run the workflow.

## Requirements and limitations

- The app runs in the browser; only shared short links use a hosted database.
- sql.js, Google Fonts, and picture search services are loaded from external
  sources and require network access when fetched. Picture search always
  requires a connection.
- The SQLite database is exported and saved to IndexedDB after each change,
  which is suitable for personal shopping lists rather than large datasets.
- Persisted browser storage is specific to the browser and device where the
  list was created. Clearing site data removes the local list.

## License

The code is released under the [MIT License](LICENSE). Pictures from Wikipedia,
Wikimedia Commons, and Openverse, including those visible in the screenshots,
keep their own licenses.
