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

export default defineConfig({
  // Relative URLs, so the build works under any path (GitHub Pages serves /shoppie/).
  base: './',
  plugins: [deploymentVersion(), linkPreviews()],
  // Keeps media queries readable for iPhones older than the Vite default.
  build: { cssTarget: 'safari15' },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
