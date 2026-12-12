/**
 * Injects the sketch tool into the tab whose toolbar button was clicked.
 * A second click injects again; content.js sees it is already there
 * and toggles itself instead of starting twice.
 */
chrome.action.onClicked.addListener(async (tab) => {
    if (!tab.id) {
        return;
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
