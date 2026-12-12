/**
 * Loader injected by background.js. The tool itself lives in src/ as
 * ES modules; content scripts cannot be modules, so this imports them.
 * Injecting again toggles the toolbar instead of starting twice.
 */
(() => {
    if (window.__pageSketch) {
        window.__pageSketch.toggle();
        return;
    }

    // Placeholder until the modules load, so a fast second click does nothing.
    window.__pageSketch = { toggle() {} };

    import(chrome.runtime.getURL('src/main.js'))
        .then(({ start }) => {
            window.__pageSketch = start();
        })
        .catch((error) => {
            delete window.__pageSketch;
            console.error('Page Sketch failed to start:', error);
        });
})();
