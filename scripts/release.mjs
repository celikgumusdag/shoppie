#!/usr/bin/env node
/**
 * Used by the Deploy workflow. Raises the last number of the version in
 * package.json and adds a row to the table in VERSIONS.md,
 * written from the commit messages since the previous release. The version
 * badges of the README are redrawn too.
 *
 * If someone already chose a new version by hand, such as 2.1.0, it is kept.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { writeVersionBadges } from './badges.mjs';

const REPOSITORY = 'https://github.com/celikgumusdag/shoppie';
const TABLE_TOP = '| Version | What changed | Code |\n| :---: | :--- | :---: |\n';
const MOST_CHANGES = 6;

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const currentVersion = () => JSON.parse(readFileSync('package.json', 'utf8')).version;

/** "feat(ui): add a button" -> "Add a button", safe inside a table cell. */
function describe(subject) {
  const text = subject.replace(/^\w+(\([^)]*\))?!?:\s*/, '').replace(/\.$/, '');
  const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\|/g, '\\|');
  return safe.charAt(0).toUpperCase() + safe.slice(1);
}

/** Features and fixes first; the rest is only worth a line when there is nothing else. */
function whatChanged(subjects) {
  const inside = /^(build|chore|ci|docs|refactor|style|test)(\([^)]*\))?!?:/;
  const visible = subjects.filter((subject) => !inside.test(subject));
  const chosen = visible.length > 0 ? visible : subjects;
  const shown = chosen.slice(0, MOST_CHANGES).map(describe);
  if (chosen.length > MOST_CHANGES) shown.push(`${chosen.length - MOST_CHANGES} more`);
  return shown.join('. ');
}

const previous = git('log', '-1', '--format=%H', '--grep=^chore: release v');
const released = JSON.parse(git('show', `${previous}:package.json`)).version;
const subjects = git('log', '--no-merges', '--reverse', '--format=%s', `${previous}..HEAD`)
  .split('\n')
  .filter(Boolean);

if (currentVersion() === released) {
  execFileSync('npm', ['version', 'patch', '--no-git-tag-version'], { stdio: 'ignore' });
}
const version = currentVersion();

const notes = readFileSync('VERSIONS.md', 'utf8');
if (!notes.includes(TABLE_TOP)) throw new Error('VERSIONS.md has no version table');
const compare = `${REPOSITORY}/compare/${previous.slice(0, 7)}...${git('rev-parse', '--short=7', 'HEAD')}`;
const row = `| **${version}** | ${whatChanged(subjects) || 'Small changes'} | [compare](${compare}) |\n`;
writeFileSync(
  'VERSIONS.md',
  notes.replace(TABLE_TOP, () => TABLE_TOP + row),
);
writeVersionBadges();
console.log(version);
