/**
 * Source hints: which component (and, in dev builds, which file) an element
 * comes from. The answer comes from src/page-world/sources.js, which runs
 * in the page's own world; see docs/decisions/007-source-hints.md.
 */
const ASK = 'data-page-sketch-source-ask';
const ANSWER = 'data-page-sketch-source';

/**
 * { framework, chain: ['Card', 'Grid'], file: 'src/Card.jsx:12' | null }, or null
 * when the page has no dev information (production builds, plain HTML).
 */
export function sourceOf(element) {
    if (!element?.isConnected) {
        return null;
    }

    element.setAttribute(ASK, '');
    // Listeners run synchronously, also across worlds: the answer is there when this returns.
    document.dispatchEvent(new Event('page-sketch:source'));

    const answer = element.getAttribute(ANSWER);

    element.removeAttribute(ASK);
    element.removeAttribute(ANSWER);

    let source = null;

    try {
        source = answer ? JSON.parse(answer) : null;
    } catch {
        return null;
    }

    if (!source || !Array.isArray(source.chain)) {
        return null;
    }

    return {
        framework: String(source.framework ?? ''),
        chain: source.chain.map(String).slice(0, 3),
        file: source.file ? cleanPath(String(source.file)) : null,
    };
}

/**
 * One line for notes: "src/Card.jsx:12 (Card › Grid)", or "Card › Grid (React)" without a file.
 */
export function sourceText(source) {
    if (!source) {
        return '';
    }

    const chain = source.chain.join(' › ');

    if (source.file) {
        return chain ? `${source.file} (${chain})` : source.file;
    }

    return `${chain} (${source.framework})`;
}

/**
 * A path someone can search for in the project, without the machine's own
 * folders: dev servers report "http://localhost:5173/src/App.tsx?t=1",
 * "webpack-internal:///./src/App.js" or "/Users/name/app/src/App.vue".
 * All become "src/App…". Shared files must not carry a home folder or user name.
 */
export function cleanPath(file) {
    const [, rawPath, line = ''] = file.match(/^(.*?)(:\d+)?$/);
    let path = rawPath
        .replace(/[?#].*$/, '')
        .replace(/^webpack-internal:\/\/\/?/, '')
        .replace(/^file:\/\//, '')
        .replace(/^[a-z][\w+.-]*:\/\/[^/]*/i, '')
        .replace(/\\/g, '/')
        .replace(/^\.\//, '')
        .replace(/^(?:[a-z]:)?\/(?:Users|home)\/[^/]+\//i, '/');

    const src = path.indexOf('/src/');

    if (src !== -1) {
        path = path.slice(src + 1);
    } else if (/^(\/|[a-z]:\/)/i.test(path)) {
        // An absolute path with no src/ folder: the last three parts are enough to find it.
        path = path.split('/').filter(Boolean).slice(-3).join('/');
    }

    return path.replace(/^\/+/, '') + line;
}
