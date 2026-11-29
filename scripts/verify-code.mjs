// Verifies every code excerpt is verbatim from the pinned Convex sources and
// records the real line number of each excerpt line into src/courses/convex/code/lines.json.
// Usage: node scripts/verify-code.mjs <dir containing convex-backend and convex-js clones>
import fs from 'node:fs';
import path from 'node:path';
const root = process.argv[2];
const { clientRefs } = await import(path.resolve('src/courses/convex/code/client.ts'));
const { backendRefs } = await import(path.resolve('src/courses/convex/code/backend.ts'));
const refs = { ...clientRefs, ...backendRefs };
const lineNumbersByKey = {};
let bad = 0;
for (const [key, reference] of Object.entries(refs)) {
  const file = path.join(root, reference.repo, reference.path);
  if (!fs.existsSync(file)) {
    console.log(`✗ ${key}: missing file ${reference.path}`);
    bad++;
    continue;
  }
  const real = fs.readFileSync(file, 'utf8').split('\n');
  const lines = reference.code.replace(/\s+$/, '').split('\n');
  let cursor = Math.max(0, reference.startLine - 3);
  const nums = [];
  const misses = [];
  for (const line of lines) {
    if (line.trim() === '// …' || line.trim() === '/* … */') {
      nums.push(null);
      continue;
    }
    if (line.trim() === '') {
      const blankIndex = real.findIndex((x, index) => index >= cursor && x.trim() === '');
      if (blankIndex >= 0 && blankIndex - cursor < 3) {
        nums.push(blankIndex + 1);
        cursor = blankIndex + 1;
      } else nums.push(null);
      continue;
    }
    let matchIndex = real.findIndex((x, index) => index >= cursor && x.trimEnd() === line.trimEnd());
    if (matchIndex < 0) matchIndex = real.findIndex((x, index) => index >= cursor && x.trim() === line.trim());
    if (matchIndex < 0) {
      misses.push(line);
      nums.push(null);
      continue;
    }
    nums.push(matchIndex + 1);
    cursor = matchIndex + 1;
  }
  const found = nums.filter((lineNumber) => lineNumber !== null);
  if (misses.length) {
    bad++;
    console.log(`✗ ${key}: ${misses.length} non-verbatim lines, e.g. ${JSON.stringify(misses[0])}`);
  }
  if (found.length && Math.abs(found[0] - reference.startLine) > 2)
    console.log(`~ ${key}: startLine ${reference.startLine} but first match at ${found[0]}`);
  lineNumbersByKey[key] = nums;
}
fs.writeFileSync('src/courses/convex/code/lines.json', JSON.stringify(lineNumbersByKey));
console.log(`${Object.keys(refs).length} refs checked, ${bad} with problems`);
if (bad) process.exit(1);
