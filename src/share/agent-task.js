/**
 * Copy for an AI agent: the sketch written as a task for a coding agent
 * (Claude Code, Cursor, Copilot). Same facts as Copy notes, plus what an
 * agent needs to do it well: where each element lives in the code, the
 * page's own design tokens in place of raw colours, and how to read the
 * changes (a nudge is not a translate, sizes were measured at one width).
 */
import { collectPalette, toHex } from '../page/palette.js';
import { showToast } from '../ui/toolbar.js';
import { copyText } from '../util/dom.js';
import { buildReport, isEmpty, mediaLines, ruleLines, sizeHeading } from './report.js';

/**
 * A colour in a CSS value: hex, rgb(a), hsl(a).
 */
const COLOR = /#[0-9a-f]{3,8}\b|(?:rgba?|hsla?)\([^)]*\)/gi;

export function copyAgentTask() {
    const report = buildReport();

    if (isEmpty(report)) {
        showToast('Nothing to copy yet: change something, draw, or add a note');
        return;
    }

    copyText(toAgentTask(report, collectPalette().tokens)).then(
        () => showToast('Task copied · paste it into Claude Code, Cursor or Copilot'),
        () => showToast('Could not copy: the page blocks the clipboard'),
    );
}

/**
 * The task as Markdown. `tokens`: the page's colour tokens ({ name, hex }), see palette.js.
 */
export function toAgentTask(report, tokens = []) {
    const byHex = new Map(tokens.map((token) => [token.hex, token.name]));
    const used = new Set();
    const tokenize = (line) =>
        line.replace(COLOR, (color) => {
            const name = byHex.get(safeHex(color));

            if (!name) {
                return color;
            }

            used.add(name);

            return `var(${name})`;
        });
    const out = [
        `# Make these UI changes: ${report.title}`,
        '',
        `Page: ${report.url} (seen at ${innerWidth} × ${innerHeight} px)`,
        '',
        'Change the source code so this page matches the design sketch below. Each change says which element, where it',
        'probably lives in the code, and what to change.',
        '',
    ];

    if (report.changes.length) {
        out.push('## Changes', '');

        for (const change of report.changes) {
            const find = [`\`${change.selector}\``];

            if (change.source) {
                find.push(`source: ${change.source}`);
            }

            out.push(`### ${change.number}. ${change.name}`, `- Find it: ${find.join(' · ')}`, '- Change:');
            change.lines.forEach((line) => out.push(`  - ${tokenize(line)}`));

            for (const size of change.sizes) {
                out.push(`  - ${sizeHeading(size.width)} (a media query):`);
                size.lines.forEach((line) => out.push(`    - ${tokenize(line)}`));
            }

            const css = cssOf(change).map(tokenize);

            if (css.length) {
                out.push('- CSS as tried in the browser:', '', '```css', ...css, '```');
            }

            out.push('');
        }
    }

    if (report.additions.length) {
        out.push('## New elements', '');

        report.additions.forEach((addition, index) => {
            out.push(`### New ${index + 1}. ${addition.summary}`, '', '```html', addition.html, '```', '');
        });
    }

    if (report.notes.length) {
        out.push('## Notes from the reviewer', '');
        report.notes.forEach((note) => out.push(`- "${note.text}"${note.target ? ` (on ${note.target})` : ''}`));
        out.push('');
    }

    out.push(
        '## How to do it',
        '',
        '- Find each element in the source: use the source file when given, else search for the selector\'s class names or the quoted text.',
        '- Edit the component or stylesheet that styles it. No inline styles, no `!important`.',
        `- Sizes in px were measured with the window ${innerWidth}px wide. Keep the layout responsive: if a size looks like a share of its row, use flex, grid or %.`,
        '- "moved Npx right/down" is a visual nudge: get there with margin, gap, padding or alignment, not `transform`/`translate`.',
        '- "moved before/after X" means change the order in the markup.',
        '- "hidden" means take it out of the layout (remove it, or do not render it).',
        '- "only on screens Npx and narrower" (added or moved): show it there only, e.g. render it twice and hide one per breakpoint, or reorder with CSS `order` inside a `max-width` media query.',
        '- "On screens Npx and narrower" changes belong in a `max-width` media query (or the project\'s own breakpoint closest to N); the wider page stays as it is.',
        '- "image replaced with …": the new image is not in the project yet. Point the image at a clearly named placeholder path and say so.',
        ...(used.size ? ['- Colours are written as the project\'s own CSS variables where one matches. Keep using them.'] : []),
        '- Change only what is listed. When done, list each change number with the file you edited.',
        '',
    );

    // The tokens a change used, and the other main ones, for anything new the agent writes.
    const shown = tokens.filter((token) => used.has(token.name)).concat(tokens.filter((token) => !used.has(token.name)).slice(0, 8));

    if (shown.length) {
        out.push('## Colour tokens on this page', '');
        shown.forEach((token) => out.push(`- \`${token.name}\`: ${token.hex}`));
    }

    return out.join('\n').trim();
}

/**
 * The change's CSS as lines, with its hover/focus rules and per-width media
 * queries, without the translate of a move.
 */
function cssOf(change) {
    // A move is described in words ("moved 40px right"); the agent should not copy the translate.
    const noMove = (lines) => lines.filter((line) => !line.startsWith('translate:'));

    return [...ruleLines(change.selector, noMove(change.css), change.stateCss), ...mediaLines(change, (size) => noMove(size.css))];
}

function safeHex(color) {
    try {
        return toHex(color);
    } catch {
        return null;
    }
}
