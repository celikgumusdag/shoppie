import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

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

export default defineConfig({
  // Relative URLs, so the build works under any path (GitHub Pages serves /shoppie/).
  base: './',
  plugins: [deploymentVersion()],
  // Keeps media queries readable for iPhones older than the Vite default.
  build: { cssTarget: 'safari15' },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
