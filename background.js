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

    chrome.tabs
        .captureVisibleTab(sender.tab.windowId, { format: 'png' })
        .then((dataUrl) => sendResponse({ dataUrl }))
        .catch((error) => sendResponse({ error: error.message }));

    return true;
});
