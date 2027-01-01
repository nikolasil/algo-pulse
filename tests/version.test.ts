import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import lock from '../package-lock.json';
import { version } from '../package.json';

it('has a semantic version that the lock file and changelog know', () => {
  expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  expect(lock.version).toBe(version);

  const sections = readFileSync('CHANGELOG.md', 'utf8').split(/^## /m);
  const section = sections.find((text) => text.split(/\r?\n/)[0] === version);
  // The release notes are made from this section
  expect(section?.slice(version.length).trim()).toBeTruthy();
});
