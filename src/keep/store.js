/**
 * Kept looks in extension storage (decision 008): one entry per site,
 * `kept:<origin>`, read by the page runtime, the tool, the Manage page and
 * background.js. Plain functions over chrome.storage.local, no DOM.
 *
 * An entry: { format, paused, items: [item], versions: [{ savedAt, items }], updatedAt }.
 * An item is one kept change, made by keep/compile.js (see its docblock for the fields).
 */
export const KEPT_PREFIX = 'kept:';

/**
 * When each change was last found, per site: { [itemId]: { found, looked } }.
 * Its own key, so the runtime's bookkeeping never counts as a new version.
 */
export const SEEN_PREFIX = 'kept-seen:';

const FORMAT = 1;

/**
 * Earlier versions kept per site, newest first.
 */
export const MAX_VERSIONS = 5;

function storage() {
    return chrome.storage.local;
}

export function keyFor(origin) {
    return `${KEPT_PREFIX}${origin}`;
}

/**
 * Only real web pages can keep a look: the browser grants sites by address.
 */
export function canKeepOn(url = location.href) {
    return /^https?:$/.test(new URL(url).protocol);
}

/**
 * The address pattern the browser's permission and the registered script use.
 * Any port: match patterns have none.
 */
export function patternFor(origin) {
    const { protocol, hostname } = new URL(origin);

    return `${protocol}//${hostname}/*`;
}

export async function readSite(origin) {
    const key = keyFor(origin);
    const entry = (await storage().get(key))[key];

    return entry?.format === FORMAT ? entry : null;
}

/**
 * Every kept site, as [origin, entry] pairs, most recently changed first.
 */
export async function listSites() {
    const all = await storage().get(null);

    return Object.entries(all)
        .filter(([key, entry]) => key.startsWith(KEPT_PREFIX) && entry?.format === FORMAT)
        .map(([key, entry]) => [key.slice(KEPT_PREFIX.length), entry])
        .sort((a, b) => b[1].updatedAt - a[1].updatedAt);
}

/**
 * Saves the site's changes. The old list becomes an earlier version (at most
 * MAX_VERSIONS), unless `remember` is false (going back to a version, undoing a removal).
 * No changes left means no entry: the site is back to the original.
 */
export async function writeItems(origin, items, { remember = true } = {}) {
    const before = await readSite(origin);

    if (!items.length) {
        await removeSite(origin);
        return null;
    }

    const versions = before?.versions ?? [];

    if (remember && before?.items.length && JSON.stringify(before.items) !== JSON.stringify(items)) {
        versions.unshift({ savedAt: before.updatedAt, items: before.items });
        versions.length = Math.min(versions.length, MAX_VERSIONS);
    }

    const entry = { format: FORMAT, paused: before?.paused ?? false, items, versions, updatedAt: Date.now() };

    await storage().set({ [keyFor(origin)]: entry });

    return entry;
}

/**
 * Adds new changes. A change to the same element (same page, same target) replaces
 * the older one, so keeping again after an edit never stacks two looks.
 */
export async function addItems(origin, newItems) {
    const before = (await readSite(origin))?.items ?? [];
    const same = (a, b) => a.page === b.page && a.target && b.target && a.target.path === b.target.path && !a.add && !b.add;
    const kept = before.filter((old) => !newItems.some((item) => same(old, item)));

    return writeItems(origin, [...kept, ...newItems]);
}

/**
 * Removes one change. Returns what undo needs to put it back where it was.
 */
export async function removeItem(origin, id) {
    const items = (await readSite(origin))?.items ?? [];
    const index = items.findIndex((item) => item.id === id);

    if (index < 0) {
        return null;
    }

    const removed = items[index];

    await writeItems(origin, items.filter((item) => item.id !== id));

    return { item: removed, index };
}

/**
 * Undo of removeItem: back in its old place, as if it never left.
 */
export async function putBackItem(origin, { item, index }) {
    const items = [...((await readSite(origin))?.items ?? [])];

    if (items.some((existing) => existing.id === item.id)) {
        return;
    }

    items.splice(Math.min(index, items.length), 0, item);
    await writeItems(origin, items, { remember: false });
}

export async function setPaused(origin, paused) {
    const entry = await readSite(origin);

    if (entry) {
        await storage().set({ [keyFor(origin)]: { ...entry, paused } });
    }
}

/**
 * Goes back to an earlier version; the current list becomes the newest version,
 * so going back can itself be undone.
 */
export async function goBackTo(origin, index) {
    const entry = await readSite(origin);
    const version = entry?.versions[index];

    if (!version) {
        return;
    }

    const versions = entry.versions.filter((_, at) => at !== index);

    versions.unshift({ savedAt: entry.updatedAt, items: entry.items });
    versions.length = Math.min(versions.length, MAX_VERSIONS);
    await storage().set({ [keyFor(origin)]: { ...entry, items: version.items, versions, updatedAt: Date.now() } });
}

/**
 * Restore original site: forgets every change and the bookkeeping. background.js
 * sees the entry go and stops running there (and gives the permission back).
 */
export async function removeSite(origin) {
    await storage().remove([keyFor(origin), `${SEEN_PREFIX}${origin}`]);
}

export async function readSeen(origin) {
    const key = `${SEEN_PREFIX}${origin}`;

    return (await storage().get(key))[key] ?? {};
}

export async function writeSeen(origin, seen) {
    await storage().set({ [`${SEEN_PREFIX}${origin}`]: seen });
}

/**
 * Every kept site as one file the user saves (Manage page → Export).
 */
export async function exportAll() {
    const sites = Object.fromEntries((await listSites()).map(([origin, entry]) => [origin, entry]));

    return { app: 'page-sketch', kind: 'kept-looks', format: FORMAT, exportedAt: new Date().toISOString(), sites };
}

/**
 * Reads a file from exportAll(). Each site in it replaces the one kept here (the
 * old list becomes an earlier version). Returns the origins brought in.
 */
export async function importAll(data) {
    if (data?.app !== 'page-sketch' || data.kind !== 'kept-looks' || typeof data.sites !== 'object') {
        throw new Error('This is not a Page Sketch export of kept sites');
    }

    const origins = [];

    for (const [origin, entry] of Object.entries(data.sites)) {
        if (!canKeepOn(origin) || !Array.isArray(entry?.items) || !entry.items.every(isItem)) {
            continue;
        }

        await writeItems(new URL(origin).origin, entry.items);
        origins.push(new URL(origin).origin);
    }

    return origins;
}

function isItem(item) {
    return typeof item?.id === 'string' && typeof item.page === 'string' && typeof item.css === 'string';
}
