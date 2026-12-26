/**
 * Loads every source module, so a coverage run counts the files no other test
 * imports as unexecuted instead of leaving them out of the total.
 */
import { expect, test } from 'bun:test';

test('every source module loads, so coverage counts all of them', async () => {
  const files = [...new Bun.Glob('**/*.{ts,tsx}').scanSync(import.meta.dir)].filter(
    (file) => !/\.(test|d)\.tsx?$/.test(file)
  );
  expect(files.length).toBeGreaterThan(400);
  for (const file of files.sort()) await import(`./${file}`);
});
