import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseListingFile } from '../src/lib/listingFile';

const dir = process.argv[2] ?? join(process.cwd(), 'src', 'data', 'listings');
const names = readdirSync(dir).filter((name) => name.endsWith('.json')).sort();
const problems: string[] = [];
for (const name of names) {
  try {
    parseListingFile(name, JSON.parse(readFileSync(join(dir, name), 'utf8')));
  } catch (err) {
    problems.push(err instanceof Error ? err.message : String(err));
  }
}
if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(`check-listings: ${problems.length} of ${names.length} listing files are not valid.`);
  process.exit(1);
}
console.log(`check-listings: ${names.length} listing files are valid.`);
