/**
 * The small window background.js opens when a site is kept for the first time:
 * the browser grants a site only after a click in an extension page.
 */
import { patternFor } from './store.js';

const params = new URLSearchParams(location.search);
const origin = params.get('origin');
const tabId = params.get('tab');
const host = new URL(origin).hostname.replace(/^www\./, '');

document.querySelectorAll('.host').forEach((node) => (node.textContent = host));
document.title = `Allow Page Sketch on ${host}`;

document.querySelector('#allow').addEventListener('click', async () => {
    const granted = await chrome.permissions.request({ origins: [patternFor(origin)] }).catch(() => false);

    document.querySelector('.actions').hidden = true;

    if (granted) {
        await chrome.runtime.sendMessage({ type: 'page-sketch:keep-sync', origin, tabId }).catch(() => {});
        document.querySelector('.done').hidden = false;
        setTimeout(() => window.close(), 1200);
    } else {
        document.querySelector('.declined').hidden = false;
    }
});

document.querySelector('#later').addEventListener('click', () => window.close());
document.querySelector('#allow').focus();
