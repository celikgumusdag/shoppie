#!/usr/bin/env node
/**
 * Draws the README badges, so they depend on no outside badge service.
 *
 *   node scripts/badges.mjs                 version badges, into docs/badges/
 *   node scripts/badges.mjs status <folder> CI and Deploy, from their last runs on main
 *
 * The version badges are redrawn with every new version. The Badges workflow
 * redraws the status badges and keeps them on the `badges` branch.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Widths of Verdana's characters at 10px. The image fixes the width of its text to match. */
// biome-ignore format: one line per width
const REGULAR = {
  'ASV': 6.84,
  'B': 6.86,
  'C': 6.98,
  'D': 7.71,
  'E': 6.32,
  'F': 5.75,
  'G': 7.75,
  'H': 7.51,
  'I': 4.21,
  'J': 4.55,
  'K': 6.93,
  'L': 5.57,
  'M': 8.43,
  'N': 7.48,
  'OQ': 7.87,
  'P': 6.03,
  'R': 6.95,
  'T': 6.16,
  'U': 7.32,
  'W': 9.89,
  'XZ': 6.85,
  'Y': 6.15,
  '0123456789': 6.36,
  ' ': 3.52,
  '.': 3.64,
  '^~': 8.18,
  '-': 4.54,
};
// biome-ignore format: one line per width
const BOLD = {
  'A': 7.76,
  'B': 7.62,
  'C': 7.24,
  'D': 8.3,
  'E': 6.83,
  'F': 6.5,
  'G': 8.11,
  'H': 8.37,
  'I': 5.46,
  'J': 5.55,
  'K': 7.71,
  'L': 6.37,
  'M': 9.48,
  'N': 8.47,
  'OQ': 8.5,
  'P': 7.33,
  'R': 7.82,
  'S': 7.1,
  'T': 6.82,
  'U': 8.12,
  'VX': 7.64,
  'W': 11.28,
  'Y': 7.37,
  'Z': 6.92,
  '0123456789': 7.11,
  ' ': 3.42,
  '.': 3.61,
  '^~': 8.67,
  '-': 4.8,
};
const LETTER_SPACING = 1.25;
const PADDING = 12;
const LOGO = { x: 9, size: 14, textStart: 29 };

/** 24 x 24 outlines from Simple Icons (CC0). */
const LOGOS = {
  githubActions:
    'M10.984 13.836a.5.5 0 0 1-.353-.146l-.745-.743a.5.5 0 1 1 .706-.708l.392.391 1.181-1.18a.5.5 0 0 1 .708.707l-1.535 1.533a.504.504 0 0 1-.354.146zm9.353-.147l1.534-1.532a.5.5 0 0 0-.707-.707l-1.181 1.18-.392-.391a.5.5 0 1 0-.706.708l.746.743a.497.497 0 0 0 .706-.001zM4.527 7.452l2.557-1.585A1 1 0 0 0 7.09 4.17L4.533 2.56A1 1 0 0 0 3 3.406v3.196a1.001 1.001 0 0 0 1.527.85zm2.03-2.436L4 6.602V3.406l2.557 1.61zM24 12.5c0 1.93-1.57 3.5-3.5 3.5a3.503 3.503 0 0 1-3.46-3h-2.08a3.503 3.503 0 0 1-3.46 3 3.502 3.502 0 0 1-3.46-3h-.558c-.972 0-1.85-.399-2.482-1.042V17c0 1.654 1.346 3 3 3h.04c.244-1.693 1.7-3 3.46-3 1.93 0 3.5 1.57 3.5 3.5S13.43 24 11.5 24a3.502 3.502 0 0 1-3.46-3H8c-2.206 0-4-1.794-4-4V9.899A5.008 5.008 0 0 1 0 5c0-2.757 2.243-5 5-5s5 2.243 5 5a5.005 5.005 0 0 1-4.952 4.998A2.482 2.482 0 0 0 7.482 12h.558c.244-1.693 1.7-3 3.46-3a3.502 3.502 0 0 1 3.46 3h2.08a3.503 3.503 0 0 1 3.46-3c1.93 0 3.5 1.57 3.5 3.5zm-15 8c0 1.378 1.122 2.5 2.5 2.5s2.5-1.122 2.5-2.5-1.122-2.5-2.5-2.5S9 19.122 9 20.5zM5 9c2.206 0 4-1.794 4-4S7.206 1 5 1 1 2.794 1 5s1.794 4 4 4zm9 3.5c0-1.378-1.122-2.5-2.5-2.5S9 11.122 9 12.5s1.122 2.5 2.5 2.5 2.5-1.122 2.5-2.5zm9 0c0-1.378-1.122-2.5-2.5-2.5S18 11.122 18 12.5s1.122 2.5 2.5 2.5 2.5-1.122 2.5-2.5zm-13 8a.5.5 0 1 0 1 0 .5.5 0 0 0-1 0zm2 0a.5.5 0 1 0 1 0 .5.5 0 0 0-1 0zm12 0c0 1.93-1.57 3.5-3.5 3.5a3.503 3.503 0 0 1-3.46-3.002c-.007.001-.013.005-.021.005l-.506.017h-.017a.5.5 0 0 1-.016-.999l.506-.017c.018-.002.035.006.052.007A3.503 3.503 0 0 1 20.5 17c1.93 0 3.5 1.57 3.5 3.5zm-1 0c0-1.378-1.122-2.5-2.5-2.5S18 19.122 18 20.5s1.122 2.5 2.5 2.5 2.5-1.122 2.5-2.5z',
  sqlite:
    'M21.678.521c-1.032-.92-2.28-.55-3.513.544a8.71 8.71 0 0 0-.547.535c-2.109 2.237-4.066 6.38-4.674 9.544.237.48.422 1.093.544 1.561a13.044 13.044 0 0 1 .164.703s-.019-.071-.096-.296l-.05-.146a1.689 1.689 0 0 0-.033-.08c-.138-.32-.518-.995-.686-1.289-.143.423-.27.818-.376 1.176.484.884.778 2.4.778 2.4s-.025-.099-.147-.442c-.107-.303-.644-1.244-.772-1.464-.217.804-.304 1.346-.226 1.478.152.256.296.698.422 1.186.286 1.1.485 2.44.485 2.44l.017.224a22.41 22.41 0 0 0 .056 2.748c.095 1.146.273 2.13.5 2.657l.155-.084c-.334-1.038-.47-2.399-.41-3.967.09-2.398.642-5.29 1.661-8.304 1.723-4.55 4.113-8.201 6.3-9.945-1.993 1.8-4.692 7.63-5.5 9.788-.904 2.416-1.545 4.684-1.931 6.857.666-2.037 2.821-2.912 2.821-2.912s1.057-1.304 2.292-3.166c-.74.169-1.955.458-2.362.629-.6.251-.762.337-.762.337s1.945-1.184 3.613-1.72C21.695 7.9 24.195 2.767 21.678.521m-18.573.543A1.842 1.842 0 0 0 1.27 2.9v16.608a1.84 1.84 0 0 0 1.835 1.834h9.418a22.953 22.953 0 0 1-.052-2.707c-.006-.062-.011-.141-.016-.2a27.01 27.01 0 0 0-.473-2.378c-.121-.47-.275-.898-.369-1.057-.116-.197-.098-.31-.097-.432 0-.12.015-.245.037-.386a9.98 9.98 0 0 1 .234-1.045l.217-.028c-.017-.035-.014-.065-.031-.097l-.041-.381a32.8 32.8 0 0 1 .382-1.194l.2-.019c-.008-.016-.01-.038-.018-.053l-.043-.316c.63-3.28 2.587-7.443 4.8-9.791.066-.069.133-.128.198-.194Z',
  supabase:
    'M11.9 1.036c-.015-.986-1.26-1.41-1.874-.637L.764 12.05C-.33 13.427.65 15.455 2.409 15.455h9.579l.113 7.51c.014.985 1.259 1.408 1.873.636l9.262-11.653c1.093-1.375.113-3.403-1.645-3.403h-9.642z',
  threeJs:
    'M.38 0a.268.268 0 0 0-.256.332l2.894 11.716a.268.268 0 0 0 .01.04l2.89 11.708a.268.268 0 0 0 .447.128L23.802 7.15a.268.268 0 0 0-.112-.45l-5.784-1.667a.268.268 0 0 0-.123-.035L6.38 1.715a.268.268 0 0 0-.144-.04L.456.01A.268.268 0 0 0 .38 0zm.374.654L5.71 2.08 1.99 5.664zM6.61 2.34l4.864 1.4-3.65 3.515zm-.522.12l1.217 4.926-4.877-1.4zm6.28 1.538l4.878 1.404-3.662 3.53zm-.52.13l1.208 4.9-4.853-1.392zm6.3 1.534l4.947 1.424-3.715 3.574zm-.524.12l1.215 4.926-4.876-1.398zm-15.432.696l4.964 1.424-3.726 3.586zM8.047 8.15l4.877 1.4-3.66 3.527zm-.518.137l1.236 5.017-4.963-1.432zm6.274 1.535l4.965 1.425-3.73 3.586zm-.52.127l1.235 5.012-4.958-1.43zm-9.63 2.438l4.873 1.406-3.656 3.523zm5.854 1.687l4.863 1.403-3.648 3.51zm-.54.04l1.214 4.927-4.875-1.4zm-3.896 4.02l5.037 1.442-3.782 3.638z',
  typeScript:
    'M1.125 0C.502 0 0 .502 0 1.125v21.75C0 23.498.502 24 1.125 24h21.75c.623 0 1.125-.502 1.125-1.125V1.125C24 .502 23.498 0 22.875 0zm17.363 9.75c.612 0 1.154.037 1.627.111a6.38 6.38 0 0 1 1.306.34v2.458a3.95 3.95 0 0 0-.643-.361 5.093 5.093 0 0 0-.717-.26 5.453 5.453 0 0 0-1.426-.2c-.3 0-.573.028-.819.086a2.1 2.1 0 0 0-.623.242c-.17.104-.3.229-.393.374a.888.888 0 0 0-.14.49c0 .196.053.373.156.529.104.156.252.304.443.444s.423.276.696.41c.273.135.582.274.926.416.47.197.892.407 1.266.628.374.222.695.473.963.753.268.279.472.598.614.957.142.359.214.776.214 1.253 0 .657-.125 1.21-.373 1.656a3.033 3.033 0 0 1-1.012 1.085 4.38 4.38 0 0 1-1.487.596c-.566.12-1.163.18-1.79.18a9.916 9.916 0 0 1-1.84-.164 5.544 5.544 0 0 1-1.512-.493v-2.63a5.033 5.033 0 0 0 3.237 1.2c.333 0 .624-.03.872-.09.249-.06.456-.144.623-.25.166-.108.29-.234.373-.38a1.023 1.023 0 0 0-.074-1.089 2.12 2.12 0 0 0-.537-.5 5.597 5.597 0 0 0-.807-.444 27.72 27.72 0 0 0-1.007-.436c-.918-.383-1.602-.852-2.053-1.405-.45-.553-.676-1.222-.676-2.005 0-.614.123-1.141.369-1.582.246-.441.58-.804 1.004-1.089a4.494 4.494 0 0 1 1.47-.629 7.536 7.536 0 0 1 1.77-.201zm-15.113.188h9.563v2.166H9.506v9.646H6.789v-9.646H3.375z',
  vite:
    'M13.056 23.238a.57.57 0 0 1-1.02-.355v-5.202c0-.63-.512-1.143-1.144-1.143H5.148a.57.57 0 0 1-.464-.903l3.777-5.29c.54-.753 0-1.804-.93-1.804H.57a.574.574 0 0 1-.543-.746.6.6 0 0 1 .08-.157L5.008.78a.57.57 0 0 1 .467-.24h14.589a.57.57 0 0 1 .466.903l-3.778 5.29c-.54.755 0 1.806.93 1.806h5.745c.238 0 .424.138.513.322a.56.56 0 0 1-.063.603z',
};

function textWidth(text, widths) {
  let width = 0;
  for (const character of text) {
    const group = Object.keys(widths).find((characters) => characters.includes(character));
    if (!group) throw new Error(`No width known for "${character}"`);
    width += widths[group];
  }
  return Math.trunc(width) + text.length * LETTER_SPACING;
}

function drawText(text, start, width, weight = '') {
  const middle = (start + width / 2) * 10;
  return `<text transform="scale(.1)" x="${middle}" y="175" textLength="${width * 10}"${weight}>${text}</text>`;
}

/** A flat badge in capitals: an optional grey label with a logo, then a coloured message. */
export function badge({ label = '', message, color, logo }) {
  const [left, right] = [label.toUpperCase(), message.toUpperCase()];
  const labelStart = logo ? LOGO.textStart : PADDING;
  const labelWidth = left && textWidth(left, REGULAR);
  const split = left ? labelStart + labelWidth + PADDING : 0;
  const messageWidth = textWidth(right, BOLD);
  const total = split + messageWidth + PADDING * 2;
  const title = left ? `${left}: ${right}` : right;
  const icon = logo
    ? `<path fill="#fff" transform="translate(${LOGO.x} 7) scale(${LOGO.size / 24})" d="${logo}"/>`
    : '';
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="28" role="img" aria-label="${title}">`,
    `<title>${title}</title>`,
    '<g shape-rendering="crispEdges">',
    left ? `<rect width="${split}" height="28" fill="#555"/>` : '',
    `<rect x="${split}" width="${total - split}" height="28" fill="${color}"/></g>`,
    icon,
    '<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif"',
    ' text-rendering="geometricPrecision" font-size="100">',
    left ? drawText(left, labelStart, labelWidth) : '',
    drawText(right, split + PADDING, messageWidth, ' font-weight="bold"'),
    '</g></svg>\n',
  ].join('');
}

function write(folder, badges) {
  mkdirSync(folder, { recursive: true });
  for (const [name, look] of Object.entries(badges)) {
    writeFileSync(join(folder, `${name}.svg`), badge(look));
  }
}

/** The badges that only change with package.json. */
export function writeVersionBadges() {
  const { version, dependencies = {}, devDependencies = {} } = JSON.parse(
    readFileSync('package.json', 'utf8'),
  );
  const uses = { ...dependencies, ...devDependencies };
  const badges = {
    version: { label: 'Version', message: `v${version}`, color: '#f59e0b' },
    'version-notes': { message: 'Version notes', color: '#8b5bd1' },
    vite: { label: 'Vite', message: uses.vite, color: '#646cff', logo: LOGOS.vite },
    typescript: {
      label: 'TypeScript',
      message: uses.typescript,
      color: '#3178c6',
      logo: LOGOS.typeScript,
    },
  };
  if (existsSync('supabase/setup.sql')) {
    // The Postgres version of the Supabase project; it isn't in package.json.
    badges.supabase = {
      label: 'Supabase',
      message: 'Postgres 17',
      color: '#2f9e6e',
      logo: LOGOS.supabase,
    };
  }
  if (uses['sql.js']) {
    badges.sqlite = {
      // SQLite for the browser; the version is that of the package.
      label: 'sql.js',
      message: uses['sql.js'],
      color: '#0f80cc',
      logo: LOGOS.sqlite,
    };
  }
  if (uses.three) {
    badges.three = { label: 'Three.js', message: uses.three, color: '#000', logo: LOGOS.threeJs };
  }
  write(join('docs', 'badges'), badges);
}

/** Whether the last finished run of a workflow on main succeeded. Skipped and cancelled runs say nothing. */
async function lastRunPassed(workflow) {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_TOKEN } = process.env;
  const response = await fetch(
    `${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/actions/workflows/${workflow}/runs?branch=main&status=completed&per_page=50`,
    { headers: { Authorization: `Bearer ${GITHUB_TOKEN}` } },
  );
  if (!response.ok) throw new Error(`${workflow}: GitHub answered ${response.status}`);
  const { workflow_runs: runs } = await response.json();
  const last = runs.find(
    ({ event, conclusion }) =>
      event !== 'pull_request' && !['skipped', 'cancelled', 'neutral'].includes(conclusion),
  );
  return last?.conclusion === 'success';
}

export function statusBadge(label, passed) {
  return {
    label,
    message: passed ? 'passing' : 'failing',
    color: passed ? '#4b0' : '#dd4343',
    logo: LOGOS.githubActions,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [what, folder] = process.argv.slice(2);
  if (what === 'status') {
    write(folder, {
      ci: statusBadge('CI', await lastRunPassed('test.yml')),
      deploy: statusBadge('Deploy', await lastRunPassed('deploy.yml')),
    });
  } else {
    writeVersionBadges();
  }
}
