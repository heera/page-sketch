/**
 * The page's own palette: its colour variables (design tokens such as
 * --brand), the colours its elements use most, and its fonts. Picking from
 * these keeps a sketch on-brand; a token is applied as var(--name), so the
 * copied CSS keeps using the token.
 */
import { parseColor } from '../util/contrast.js';

const MAX_TOKENS = 24;
const MAX_COLORS = 16;
const MAX_FONTS = 6;

/**
 * Enough elements to see what a page uses, cheap on huge ones.
 */
const MAX_ELEMENTS = 4000;

const NOT_COLORS = new Set(['', 'transparent', 'currentcolor', 'inherit', 'initial', 'unset', 'revert', 'none']);

/**
 * { tokens: [{ name, value, hex }], colors: [{ value, count }], fonts: [{ name, stack, count }] }
 */
export function collectPalette() {
    const colors = new Map();
    const fonts = new Map();
    const count = (map, key, extra = {}) => {
        const entry = map.get(key) ?? { ...extra, count: 0 };

        entry.count++;
        map.set(key, entry);
    };

    for (const element of [...document.body.querySelectorAll('*')].slice(0, MAX_ELEMENTS)) {
        if (element.closest('page-sketch') || !element.getClientRects().length) {
            continue;
        }

        const style = getComputedStyle(element);
        const hasText = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.data.trim());

        if (hasText) {
            count(colors, toHex(style.color));
            count(fonts, style.fontFamily, { name: firstFamily(style.fontFamily) });
        }

        if (parseColor(style.backgroundColor).a > 0) {
            count(colors, toHex(style.backgroundColor));
        }

        if (parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== 'none') {
            count(colors, toHex(style.borderTopColor));
        }
    }

    const tokens = rankTokens(colorTokens(), colors);
    const tokenHexes = new Set(tokens.map((token) => token.hex));

    return {
        tokens,
        // A colour a token already names shows once, as the token.
        colors: [...colors]
            .filter(([value]) => value && !tokenHexes.has(value))
            .sort((a, b) => b[1].count - a[1].count)
            .slice(0, MAX_COLORS)
            .map(([value, { count: uses }]) => ({ value, count: uses })),
        fonts: mergeFonts(fonts),
    };
}

/**
 * Frameworks define hundreds of colour variables (WordPress: --wpds-*); only
 * those the page really uses are worth a swatch. Score: references in its
 * CSS plus visible elements painted in that colour. Unused ones are dropped,
 * and of several names for one colour the most used stays.
 */
function rankTokens(tokens, colors) {
    const references = cssReferences();
    const byHex = new Map();

    for (const token of tokens) {
        const score = (references.get(token.name) ?? 0) + 2 * (colors.get(token.hex)?.count ?? 0);
        const best = byHex.get(token.hex);

        if (score > 0 && (!best || score > best.score)) {
            byHex.set(token.hex, { ...token, score });
        }
    }

    return [...byHex.values()]
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_TOKENS)
        .map(({ name, value, hex }) => ({ name, value, hex }));
}

/**
 * How often each custom property is used, var(--name), in the stylesheets we may read.
 */
function cssReferences() {
    const counts = new Map();

    for (const sheet of document.styleSheets) {
        let text = '';

        try {
            text = [...sheet.cssRules].map((rule) => rule.cssText).join('\n');
        } catch {
            continue;
        }

        for (const [, name] of text.matchAll(/var\(\s*(--[\w-]+)/g)) {
            counts.set(name, (counts.get(name) ?? 0) + 1);
        }
    }

    return counts;
}

/**
 * One entry per font, however many stacks list it first; the most used stack is the one applied.
 */
function mergeFonts(stacks) {
    const byName = new Map();

    for (const [stack, { name, count: uses }] of stacks) {
        const entry = byName.get(name) ?? { name, stack, count: 0, stackUses: 0 };

        entry.count += uses;

        if (uses > entry.stackUses) {
            entry.stack = stack;
            entry.stackUses = uses;
        }

        byName.set(name, entry);
    }

    return [...byName.values()]
        .sort((a, b) => b.count - a.count)
        .slice(0, MAX_FONTS)
        .map(({ name, stack, count }) => ({ name, stack, count }));
}

/**
 * Custom properties on the root whose value is a colour: from the computed
 * style (Chrome and Firefox list them there) and, as a fallback, from
 * same-site :root/html rules.
 */
export function colorTokens() {
    const found = new Map();
    const root = getComputedStyle(document.documentElement);
    const add = (name, raw) => {
        const value = raw.trim();

        if (found.has(name) || NOT_COLORS.has(value.toLowerCase()) || !CSS.supports('color', value)) {
            return;
        }

        found.set(name, { name, value, hex: toHex(value) });
    };

    for (let index = 0; index < root.length; index++) {
        const name = root[index];

        if (name.startsWith('--')) {
            add(name, root.getPropertyValue(name));
        }
    }

    for (const sheet of document.styleSheets) {
        let rules;

        try {
            rules = sheet.cssRules;
        } catch {
            // Another site's stylesheet: its rules cannot be read.
            continue;
        }

        for (const rule of rules) {
            if (!(rule instanceof CSSStyleRule) || !/^(:root|html)$/.test(rule.selectorText.trim())) {
                continue;
            }

            for (let index = 0; index < rule.style.length; index++) {
                const name = rule.style[index];

                if (name.startsWith('--')) {
                    add(name, root.getPropertyValue(name) || rule.style.getPropertyValue(name));
                }
            }
        }
    }

    return [...found.values()];
}

/**
 * #rrggbb for opaque colours, rgba() for see-through ones (both are what a person would paste).
 */
export function toHex(value) {
    const { r, g, b, a } = parseColor(value);
    const hex = `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;

    return a >= 1 ? hex : `rgba(${r}, ${g}, ${b}, ${Math.round(a * 100) / 100})`;
}

function firstFamily(stack) {
    return stack.split(',')[0].trim().replace(/^["']|["']$/g, '');
}
