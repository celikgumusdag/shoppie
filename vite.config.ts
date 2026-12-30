import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { LANGUAGES, type Language, t } from './src/i18n';

/**
 * GitHub Pages can't turn caching off, so every deployment is stamped with a
 * version that the page compares against `version.json` (see index.html).
 */
function deploymentVersion(sha = process.env.GITHUB_SHA): Plugin {
  const version = sha ? sha.slice(0, 8) : null;
  return {
    name: 'deployment-version',
    apply: 'build',
    transformIndexHtml: (html) => (version ? html.replace("'__VERSION__'", `'${version}'`) : html),
    generateBundle() {
      if (!version) return;
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: `${JSON.stringify({ version })}\n`,
      });
    },
  };
}

/** Previews need full addresses. Forks: change this to your own. */
const SITE = 'https://celikgumusdag.github.io/shoppie/';

/**
 * Apps like WhatsApp read a link's preview from the page, without running scripts and
 * without the part after the #. So every language has a copy of the page, such as /tr/,
 * with its own preview. The app shares the address of the language it is set to.
 */
function linkPreviews(): Plugin {
  const tags = (lang: Language, title: string, address: string) => {
    const text = t(lang, 'previewText');
    const image = `${SITE}share/${lang}.jpg`;
    return `<meta name="description" content="${text}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Shoppie">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${text}">
<meta property="og:url" content="${address}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${SITE}">
</head>`;
  };
  return {
    name: 'link-previews',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['index.html'];
      if (page?.type !== 'asset') throw new Error('The page has not been built.');
      const html = String(page.source);
      for (const lang of LANGUAGES) {
        this.emitFile({
          type: 'asset',
          fileName: `${lang}/index.html`,
          source: html
            .replace('<html lang="en">', `<html lang="${lang}">`)
            .replaceAll('"./', '"../')
            .replace("fetch('version.json", "fetch('../version.json")
            .replace('</head>', () => tags(lang, t(lang, 'previewTitle'), `${SITE}${lang}/`)),
        });
      }
      page.source = html.replace('</head>', () => tags('en', 'Shoppie', SITE));
    },
  };
}

/** Files from public/ that the app needs without a connection. */
const PUBLIC_FILES = ['device.html', 'icon-192.png'];

const DICTIONARY = new RegExp(`^assets/(${LANGUAGES.join('|')})-`);

/**
 * Writes sw.js, which stores the app for use without a connection. The product
 * dictionaries stay out: they are large, and only help to find pictures online.
 */
function offlineCopy(): Plugin {
  return {
    name: 'offline-copy',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const hash = createHash('sha256');
      const files = [...PUBLIC_FILES];
      for (const file of PUBLIC_FILES) hash.update(readFileSync(`public/${file}`));
      for (const [name, part] of Object.entries(bundle).sort(([a], [b]) => (a < b ? -1 : 1))) {
        if (name === 'version.json' || DICTIONARY.test(name)) continue;
        files.push(
          name.endsWith('index.html') ? name.slice(0, -'index.html'.length) || './' : name,
        );
        hash.update(name).update(part.type === 'chunk' ? part.code : part.source);
      }
      const template = readFileSync('src/offline/serviceWorker.js', 'utf8');
      const source = template
        .replace("'__VERSION__'", `'${hash.digest('hex').slice(0, 12)}'`)
        .replace('const FILES = [];', `const FILES = ${JSON.stringify(files)};`);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

/**
 * With its own address in the manifest, Chrome on Android tells whether Shoppie is on the
 * phone. It only recognizes the exact file that Shoppie was added with, so there is one
 * for all languages.
 */
function installedCheck(): Plugin {
  return {
    name: 'installed-check',
    apply: 'build',
    generateBundle() {
      const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
      const url = `${SITE}manifest.webmanifest`;
      const source = JSON.stringify({
        ...manifest,
        related_applications: [{ platform: 'webapp', url }],
      });
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source });
    },
  };
}

/**
 * iOS 27 often fails to download the linked icon for "Add to Home Screen" and
 * shows a letter instead, so the build writes the icon into the page itself.
 */
function inlineTouchIcon(): Plugin {
  const link = /<link rel="apple-touch-icon"[^>]*>/;
  return {
    name: 'inline-touch-icon',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!link.test(html)) throw new Error('index.html has no apple-touch-icon link');
        const icon = readFileSync('public/icon-180.png', 'base64');
        return html.replace(
          link,
          `<link rel="apple-touch-icon" sizes="180x180" href="data:image/png;base64,${icon}">`,
        );
      },
    },
  };
}

export default defineConfig({
  // Relative URLs, so the build works under any path (GitHub Pages serves /shoppie/).
  base: './',
  // Shown small under the Add button.
  define: {
    __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version),
  },
  plugins: [
    deploymentVersion(),
    inlineTouchIcon(),
    linkPreviews(),
    installedCheck(),
    offlineCopy(),
  ],
  // Keeps media queries readable for iPhones older than the Vite default.
  build: { cssTarget: 'safari15' },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
