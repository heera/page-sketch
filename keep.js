/**
 * Loader for a kept look (decision 008). background.js registers it, at
 * document_start, only for the sites the user chose to keep changes on.
 * It starts src/keep/runtime.js, which applies them; the tool, if opened
 * later, finds the same runtime and shows it in its kept panel.
 */
(() => {
    if (window.__pageSketchKeep) {
        return;
    }

    window.__pageSketchKeep = true;

    import(chrome.runtime.getURL('src/keep/runtime.js'))
        .then(({ startKeep }) => startKeep())
        .catch((error) => console.warn('Page Sketch could not apply your kept look:', error));
})();
