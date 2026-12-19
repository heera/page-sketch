/**
 * Injects the sketch tool into the tab whose toolbar button was clicked.
 * A second click injects again; content.js sees it is already there
 * and toggles itself instead of starting twice.
 */
chrome.action.onClicked.addListener(async (tab) => {
    if (!tab.id) {
        return;
    }

    // Source hints read framework data that only the page's own world can see (decision 007).
    // Optional: when it fails, Page Sketch still runs, without hints.
    try {
        await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['src/page-world/sources.js'],
            world: 'MAIN',
        });
    } catch {
        // Same pages as below refuse it; the message comes from the next call.
    }

    try {
        await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['content.js'],
        });
    } catch (error) {
        // chrome:// pages, the Web Store and PDF viewers refuse scripts.
        console.warn(`Page Sketch cannot run on this page: ${error.message}`);
    }
});

/**
 * The screen sizes panel (src/ui/screen-sizes.js) loaded the page into its
 * frame: start Page Sketch there in preview mode. Only that frame, found by
 * its name; other frames of the page return at once.
 */
chrome.runtime.onMessage.addListener((message, sender) => {
    if (message?.type !== 'page-sketch:preview' || !sender.tab?.id) {
        return false;
    }

    chrome.scripting
        .executeScript({ target: { tabId: sender.tab.id, allFrames: true }, func: startPreviewFrame })
        .catch((error) => console.warn(`Page Sketch preview: ${error.message}`));

    return false;
});

function startPreviewFrame() {
    if (window === window.parent || window.name !== 'page-sketch-preview' || window.__pageSketch) {
        return;
    }

    window.__pageSketch = { toggle() {} };
    import(chrome.runtime.getURL('src/main.js'))
        .then(({ startPreview }) => {
            window.__pageSketch = startPreview();
        })
        .catch((error) => console.error('Page Sketch preview failed to start:', error));
}

/**
 * Screenshots for PNG export. Allowed by `activeTab`, which the click on
 * the extension icon (or its shortcut) grants for the current page.
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== 'page-sketch:capture') {
        return false;
    }

    captureTab(sender.tab)
        .then((dataUrl) => sendResponse({ dataUrl }))
        .catch((error) => sendResponse({ error: error.message }));

    return true;
});

/**
 * A screenshot shows the tab in front, whichever that is: only when it is the
 * one that asked, before and after, so another tab never ends up in a picture.
 */
async function captureTab({ id, windowId }) {
    const inFront = async () => {
        if (!(await chrome.tabs.get(id)).active) {
            throw new Error('stay on this tab until the picture is done');
        }
    };

    await inFront();

    const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });

    await inFront();

    return dataUrl;
}

/*
 * Keep my changes (decision 008). A site's kept look lives in storage under
 * `kept:<origin>`; keep.js runs there on every visit once the user allowed the
 * site (an optional host permission, asked per site). Here: registering keep.js
 * for exactly those sites, asking for the permission, the badge on the icon, and
 * the icon's right-click menu (pause, show the original, manage).
 */
const KEPT_PREFIX = 'kept:';
const KEEP_SCRIPT_PREFIX = 'kept-';
const PEEK_MS = 10000;

/**
 * The address pattern for a site, any port (match patterns have none).
 */
function patternFor(origin) {
    const { protocol, hostname } = new URL(origin);

    return `${protocol}//${hostname}/*`;
}

async function keptSites() {
    const all = await chrome.storage.local.get(null);

    return Object.entries(all)
        .filter(([key, entry]) => key.startsWith(KEPT_PREFIX) && Array.isArray(entry?.items))
        .map(([key, entry]) => [key.slice(KEPT_PREFIX.length), entry]);
}

async function keptEntry(url) {
    if (!url || !/^https?:/.test(url)) {
        return null;
    }

    const key = `${KEPT_PREFIX}${new URL(url).origin}`;

    return (await chrome.storage.local.get(key))[key] ?? null;
}

let syncing = Promise.resolve();

/**
 * keep.js registered for every kept site the browser allows, and nowhere else.
 * Calls queue up, so two quick changes never register twice.
 */
function syncKept() {
    syncing = syncing.then(syncKeptNow, syncKeptNow);

    return syncing;
}

async function syncKeptNow() {
    const patterns = new Set();

    for (const [origin] of await keptSites()) {
        const pattern = patternFor(origin);

        if (await chrome.permissions.contains({ origins: [pattern] })) {
            patterns.add(pattern);
        }
    }

    const ours = (await chrome.scripting.getRegisteredContentScripts()).filter((script) => script.id.startsWith(KEEP_SCRIPT_PREFIX));

    if (ours.length) {
        await chrome.scripting.unregisterContentScripts({ ids: ours.map((script) => script.id) });
    }

    if (patterns.size) {
        await chrome.scripting.registerContentScripts([...patterns].map((pattern, index) => ({
            id: `${KEEP_SCRIPT_PREFIX}${index}`,
            matches: [pattern],
            js: ['keep.js'],
            runAt: 'document_start',
            persistAcrossSessions: true,
        })));
    }
}

/**
 * The permission comes from a click in an extension page (the browser asks for one):
 * a small window that says why, with one Allow button.
 */
async function askToAllow(origin, tabId) {
    const url = chrome.runtime.getURL(`keep-allow.html?origin=${encodeURIComponent(origin)}&tab=${tabId ?? ''}`);

    await chrome.windows.create({ url, type: 'popup', width: 440, height: 400 });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const type = message?.type;

    if (!['page-sketch:keep-status', 'page-sketch:keep-allow', 'page-sketch:keep-manage', 'page-sketch:keep-sync'].includes(type)) {
        return false;
    }

    (async () => {
        if (type === 'page-sketch:keep-manage') {
            await chrome.runtime.openOptionsPage();
            return {};
        }

        if (type === 'page-sketch:keep-sync') {
            await syncKept();

            if (message.tabId) {
                chrome.tabs.sendMessage(Number(message.tabId), { type: 'page-sketch:keep-allowed', origin: message.origin }).catch(() => {});
            }

            return {};
        }

        const allowed = await chrome.permissions.contains({ origins: [patternFor(message.origin)] });

        if (type === 'page-sketch:keep-allow') {
            if (allowed) {
                await syncKept();
            } else {
                await askToAllow(message.origin, sender.tab?.id);
            }
        }

        return { allowed };
    })()
        .then(sendResponse)
        .catch((error) => sendResponse({ error: error.message }));

    return true;
});

/**
 * A site's entry went away (Restore original site) or came (first keep, import):
 * register again, and give back the permission of a site nothing is kept on.
 */
chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area !== 'local') {
        return;
    }

    const kept = Object.keys(changes).filter((key) => key.startsWith(KEPT_PREFIX));

    if (!kept.length) {
        return;
    }

    const gone = kept.filter((key) => changes[key].newValue === undefined).map((key) => key.slice(KEPT_PREFIX.length));
    const stillKept = new Set((await keptSites()).map(([origin]) => patternFor(origin)));

    for (const origin of gone) {
        const pattern = patternFor(origin);

        if (!stillKept.has(pattern)) {
            await chrome.permissions.remove({ origins: [pattern] }).catch(() => {});
        }
    }

    await syncKept();
    refreshActiveTab();
});

chrome.permissions.onAdded?.addListener(() => syncKept());
chrome.permissions.onRemoved?.addListener(() => syncKept());

/*
 * The icon: a badge with the number of kept changes on a kept site ("off" while
 * paused), and a right-click menu. The tab's address is only known on sites
 * Page Sketch may run on, which are exactly the kept ones.
 */
const MENU = {
    toggle: 'kept-toggle',
    peek: 'kept-peek',
    manage: 'kept-manage',
};

function createMenus() {
    chrome.contextMenus.removeAll(() => {
        chrome.contextMenus.create({ id: MENU.toggle, title: 'Pause my changes on this site', contexts: ['action'], enabled: false });
        chrome.contextMenus.create({ id: MENU.peek, title: 'Show the original site for 10 seconds', contexts: ['action'], enabled: false });
        chrome.contextMenus.create({ id: MENU.manage, title: 'Manage kept sites…', contexts: ['action'] });
    });
}

async function refreshTab(tab) {
    if (!tab?.id) {
        return;
    }

    const entry = await keptEntry(tab.url);
    const count = entry?.items.length ?? 0;

    await chrome.action.setBadgeText({ tabId: tab.id, text: count ? (entry.paused ? 'off' : String(count)) : '' }).catch(() => {});

    if (count) {
        await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: entry.paused ? '#71717a' : '#16a34a' }).catch(() => {});
    }

    if (tab.active) {
        chrome.contextMenus.update(MENU.toggle, {
            enabled: Boolean(count),
            title: entry?.paused ? 'Resume my changes on this site' : 'Pause my changes on this site',
        }, () => void chrome.runtime.lastError);
        chrome.contextMenus.update(MENU.peek, { enabled: Boolean(count && !entry.paused) }, () => void chrome.runtime.lastError);
    }
}

async function refreshActiveTab() {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });

    await refreshTab(tab);
}

chrome.tabs.onActivated.addListener(({ tabId }) => chrome.tabs.get(tabId).then(refreshTab).catch(() => {}));
chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
    if (change.status || change.url) {
        refreshTab(tab);
    }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId === MENU.manage) {
        chrome.runtime.openOptionsPage();
        return;
    }

    if (!tab?.url || !/^https?:/.test(tab.url)) {
        return;
    }

    const origin = new URL(tab.url).origin;
    const key = `${KEPT_PREFIX}${origin}`;
    const entry = (await chrome.storage.local.get(key))[key];

    if (!entry) {
        return;
    }

    if (info.menuItemId === MENU.toggle) {
        await chrome.storage.local.set({ [key]: { ...entry, paused: !entry.paused } });
    }

    if (info.menuItemId === MENU.peek) {
        chrome.tabs.sendMessage(tab.id, { type: 'page-sketch:keep-peek', ms: PEEK_MS }).catch(() => {});
    }
});

chrome.runtime.onInstalled.addListener(() => {
    createMenus();
    syncKept();
});
chrome.runtime.onStartup.addListener(() => {
    createMenus();
    syncKept();
});
