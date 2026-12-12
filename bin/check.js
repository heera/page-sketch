/**
 * Finds names used but never imported, and imports never used, across src/.
 * Uses TypeScript only as a checker: type errors are ignored, because the
 * code is plain JavaScript; only the two error kinds that break modules count.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const WANTED = /error TS(2304|6133|6192|2305|2300|2451):/;
const IGNORED = /Cannot find name 'chrome'/;

// Only the project's own TypeScript: `npx tsc` alone may fetch an unrelated package named "tsc".
const TSC = process.env.TSC ?? 'node_modules/.bin/tsc';

if (!existsSync(TSC)) {
    console.error(`TypeScript not found at ${TSC}. Run "npm install" first (or set TSC=/path/to/tsc).`);
    process.exit(2);
}

let output = '';

try {
    output = execFileSync(TSC, ['-p', 'jsconfig.json', '--checkJs'], { encoding: 'utf8' });
} catch (error) {
    output = error.stdout ?? '';

    // tsc exits non-zero on any type error; it is only a real failure when nothing was printed.
    if (!output) {
        console.error(error.stderr || error.message);
        process.exit(2);
    }
}

const problems = output.split('\n').filter((line) => WANTED.test(line) && !IGNORED.test(line));

if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
}

console.log('OK: every name is imported, no unused imports.');
