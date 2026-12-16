/**
 * Shows a site's kept look on every visit, with the tool closed (decision 008).
 * Loaded by keep.js, which background.js registers for the sites the user chose;
 * the tool starts it too, on any page it opens on.
 *
 * Small on purpose: it imports no tool code. Each kept change is plain CSS for a
 * selector, so a hide or a colour is there from the first paint; elements that
 * have no reliable selector are found by path + the text they showed, tagged,
 * and styled through the tag. Text edits and added elements are put back after
 * re-renders, like the tool does. A change whose element is gone is skipped.
 */
import { KEPT_ADDED_ATTRIBUTE, KEPT_ATTRIBUTE } from '../config.js';
import { findByLead, leadText, ownText, resolvePath, sameContent, signature } from '../page/paths.js';
import { keyFor, readSeen, readSite, writeSeen } from './store.js';

const STYLE_ID = 'page-sketch-kept';

/**
 * A page that keeps removing an added element this often (per RETRY_WINDOW) means it; we stop.
 */
const MAX_RETRIES = 20;
const RETRY_WINDOW = 2000;

/**
 * Bookkeeping for "no longer found" waits this long after load and is written at most this often.
 */
const SEEN_DELAY = 3000;

/**
 * Searching by heading reads the page's text: at most this often per change not found yet.
 */
const LEAD_SEARCH_EVERY = 1000;
const LEAD_SEARCH_FAST_FOR = 30000;
const SEEN_EVERY = 60 * 60 * 1000;

let running = null;

/**
 * Starts the runtime for this page once; later calls return the same one.
 */
export function startKeep() {
    running ??= createKeep({ origin: location.origin });

    return running;
}

/**
 * One runtime for `origin`. `page` is the path kept changes for "only this page" must match.
 * Tests make their own with a stand-in storage.
 */
export function createKeep({ origin, page = () => location.pathname, watchStorage = true }) {
    const style = document.createElement('style');
    const added = new Map();
    const found = new Set();
    const listeners = new Set();
    let entry = null;
    // What is on the page now: clear() takes these off, even after the entry changed.
    let shown = [];
    let renderedPage = null;
    let renderedAt = 0;
    let peekTimer = 0;
    let peeking = false;
    let pending = false;
    let stopped = false;
    let seenTimer = 0;
    let retryTimer = 0;

    style.id = STYLE_ID;

    const observer = new MutationObserver(schedule);

    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });

    const ready = load();

    if (watchStorage && typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
        chrome.storage.onChanged.addListener(onStorage);
    }

    if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
        chrome.runtime.onMessage.addListener(onMessage);
    }

    async function load() {
        entry = await readSite(origin);
        render();
        scheduleSeen();
    }

    function onStorage(changes, area) {
        if (area === 'local' && keyFor(origin) in changes) {
            load();
        }
    }

    function onMessage(message) {
        if (message?.type === 'page-sketch:keep-peek') {
            peek(message.ms ?? 10000);
        }
    }

    /**
     * The changes that belong on this page: the whole site's and this page's own.
     */
    function items() {
        return (entry?.items ?? []).filter((item) => item.page === '*' || item.page === page());
    }

    function showing() {
        return Boolean(entry && !entry.paused && !peeking && !stopped);
    }

    /**
     * Takes everything off, then (unless paused) writes the stylesheet and finds the elements again.
     */
    function render() {
        clear();

        if (showing()) {
            shown = items();
            renderedPage = page();
            renderedAt = Date.now();
            style.textContent = cssFor(shown);
            attachStyle();
            apply();
        }

        listeners.forEach((listener) => listener());
    }

    function cssFor(list) {
        const rules = [];

        for (const item of list) {
            const target = `:is(${[item.target?.strong ? item.target.selector : null, `[${KEPT_ATTRIBUTE}~="${item.id}"]`].filter(Boolean).join(', ')})`;
            const addedElement = `[${KEPT_ADDED_ATTRIBUTE}="${item.id}"]`;

            rules.push(item.css.replaceAll('__PS_ADD__', addedElement).replaceAll('__PS__', target));

            if (item.add?.onlyAt) {
                rules.push(`@media (min-width: ${item.add.onlyAt + 1}px) { ${addedElement} { display: none !important; } }`);
            }
        }

        // Hiding a cookie wall or popup also gives the page its scrolling back (the site locked it),
        // only while that element is on the page (apply() sets the attribute).
        if (list.some((item) => item.unlockScroll)) {
            rules.push('html[data-ps-kept-unlock], html[data-ps-kept-unlock] body { overflow: auto !important; }');
        }

        return rules.join('\n');
    }

    function attachStyle() {
        if (!style.isConnected) {
            document.documentElement.appendChild(style);
        }
    }

    function schedule() {
        if (!pending && showing()) {
            pending = true;
            requestAnimationFrame(apply);
        }
    }

    /**
     * Finds, tags and fills in: what CSS alone cannot do. Runs again after every re-render.
     */
    function apply() {
        pending = false;

        if (!showing()) {
            return;
        }

        // An app that changes pages without loading (Facebook, Gmail): "only this page" follows.
        if (renderedPage !== page()) {
            render();
            return;
        }

        attachStyle();

        let unlock = false;

        let missing = false;

        for (const item of shown) {
            const element = item.target ? targetOf(item) : null;

            missing ||= Boolean(item.target?.lead && !element);

            if (element || (item.target?.strong && safeQueryAll(item.target.selector).length)) {
                found.add(item.id);
            }

            if (element) {
                unlock ||= item.unlockScroll;

                if (item.text !== null && item.text !== undefined && !element.children.length && ownText(element) === item.target.originalText) {
                    putText(element, item.text);
                }
            }

            if (item.add && attach(item)) {
                found.add(item.id);
            }
        }

        if (document.documentElement.hasAttribute('data-ps-kept-unlock') !== unlock) {
            document.documentElement.toggleAttribute('data-ps-kept-unlock', unlock);
        }

        // A box found by its heading may be filled in later without a DOM change we see; look again.
        if (missing && Date.now() - renderedAt < LEAD_SEARCH_FAST_FOR) {
            clearTimeout(retryTimer);
            retryTimer = setTimeout(schedule, LEAD_SEARCH_EVERY);
        }
    }

    /**
     * The page element a change applies to: tagged already, the one its selector
     * names, or the one at its path that still shows the same text.
     */
    function targetOf(item) {
        const tagged = document.querySelector(`[${KEPT_ATTRIBUTE}~="${item.id}"]`);

        if (tagged) {
            return tagged;
        }

        let element = null;

        if (item.target.strong) {
            const matches = safeQueryAll(item.target.selector);

            element = matches.length === 1 ? matches[0] : null;
        }

        if (!element) {
            const candidate = resolvePath(item.target.path);

            element = candidate && isSame(candidate, item.target) ? candidate : null;
        }

        if (!element) {
            element = searchByLead(item);
        }

        // Its selector can match on a page with other content (a strong one does, by design);
        // text is only rewritten where the old text is there.
        if (element) {
            tag(element, item.id);
        }

        return element;
    }

    /**
     * The last way to find a box: its heading at its depth. It reads the page's text,
     * so it runs at most once a second per change while not found.
     */
    const searched = new Map();

    function searchByLead(item) {
        // Soon after load the box is likely still coming; later (another page of the site) rarely.
        const every = Date.now() - renderedAt < LEAD_SEARCH_FAST_FOR ? LEAD_SEARCH_EVERY : LEAD_SEARCH_EVERY * 10;

        if (!item.target.lead || Date.now() - (searched.get(item.id) ?? 0) < every) {
            return null;
        }

        searched.set(item.id, Date.now());

        return findByLead(item.target);
    }

    function tag(element, id) {
        const ids = (element.getAttribute(KEPT_ATTRIBUTE) ?? '').split(' ').filter(Boolean);

        if (!ids.includes(id)) {
            element.setAttribute(KEPT_ATTRIBUTE, [...ids, id].join(' '));
        }
    }

    /**
     * Puts an added element next to its anchor. False while the anchor is not on the page.
     */
    function attach(item) {
        let state = added.get(item.id);

        if (!state) {
            const template = document.createElement('template');

            template.innerHTML = item.add.html.trim();

            const element = template.content.firstElementChild;

            if (!element) {
                return false;
            }

            element.setAttribute(KEPT_ADDED_ATTRIBUTE, item.id);
            state = { element, retries: [], gaveUp: false };
            added.set(item.id, state);
        }

        const { element } = state;

        if (state.gaveUp) {
            return false;
        }

        const { position, anchor: where } = item.add;

        if (position === 'float' || !where) {
            if (!element.isConnected && document.body) {
                document.body.append(element);
            }

            return element.isConnected;
        }

        const anchor = anchorOf(where);

        if (!anchor) {
            element.remove();
            return false;
        }

        if (inPlace(element, anchor, position)) {
            return true;
        }

        const now = Date.now();

        state.retries = state.retries.filter((time) => now - time < RETRY_WINDOW);

        if (state.retries.length >= MAX_RETRIES) {
            state.gaveUp = true;
            element.remove();
            return false;
        }

        state.retries.push(now);

        if (position === 'inside') {
            anchor.append(element);
        } else {
            anchor.insertAdjacentElement(position === 'before' ? 'beforebegin' : 'afterend', element);
        }

        return true;
    }

    function anchorOf(where) {
        if (where.strong) {
            const matches = safeQueryAll(where.selector);

            if (matches.length === 1) {
                return matches[0];
            }
        }

        const candidate = resolvePath(where.path);

        return candidate && isSame(candidate, where) ? candidate : null;
    }

    function inPlace(element, anchor, position) {
        if (position === 'inside') {
            return element.parentElement === anchor;
        }

        // Other added elements may sit between (two kept additions after the same anchor).
        const step = position === 'before' ? 'nextElementSibling' : 'previousElementSibling';
        let node = element[step];

        while (node && node !== anchor && node.hasAttribute(KEPT_ADDED_ATTRIBUTE)) {
            node = node[step];
        }

        return node === anchor;
    }

    /**
     * Puts the page back as the site made it: tags, texts, added elements, the stylesheet.
     */
    function clear() {
        style.textContent = '';
        document.documentElement.removeAttribute('data-ps-kept-unlock');

        for (const element of document.querySelectorAll(`[${KEPT_ATTRIBUTE}]`)) {
            const ids = element.getAttribute(KEPT_ATTRIBUTE).split(' ');

            for (const item of shown) {
                if (ids.includes(item.id) && item.text !== null && item.text !== undefined && ownText(element) === item.text) {
                    putText(element, item.target.originalText ?? '');
                }
            }

            element.removeAttribute(KEPT_ATTRIBUTE);
        }

        for (const { element } of added.values()) {
            element.remove();
        }

        added.clear();
        found.clear();
        shown = [];
    }

    /**
     * The original site for a moment (icon menu → Show the original).
     */
    function peek(ms) {
        clearTimeout(peekTimer);
        peeking = true;
        render();
        peekTimer = setTimeout(() => {
            peeking = false;
            render();
        }, ms);
    }

    /**
     * Notes, a while after load, which changes were found here: the Manage page
     * says when one has not been seen for days (the site changed).
     */
    function scheduleSeen() {
        clearTimeout(seenTimer);

        if (!showing() || typeof chrome === 'undefined' || !chrome.storage?.local) {
            return;
        }

        seenTimer = setTimeout(async () => {
            const seen = await readSeen(origin);
            const now = Date.now();
            let changed = false;

            for (const item of shown) {
                const was = seen[item.id] ?? { found: 0, looked: 0 };
                const next = { looked: now - was.looked > SEEN_EVERY ? now : was.looked, found: found.has(item.id) && now - was.found > SEEN_EVERY ? now : was.found };

                if (next.looked !== was.looked || next.found !== was.found) {
                    seen[item.id] = next;
                    changed = true;
                }
            }

            if (changed) {
                await writeSeen(origin, seen);
            }
        }, SEEN_DELAY);
    }

    const keep = {
        ready,
        origin,
        /** Everything kept for this site, this page's or not. */
        all: () => entry?.items ?? [],
        /** The changes for this page, each with whether it was found here. */
        status: () => items().map((item) => ({ item, found: found.has(item.id) })),
        paused: () => Boolean(entry?.paused),
        /** The element a change applies to (or the element it added), for outlines in the tool. */
        elementFor(id) {
            return document.querySelector(`[${KEPT_ATTRIBUTE}~="${id}"]`) ?? added.get(id)?.element ?? null;
        },
        peek,
        reload: load,
        onChange(listener) {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
        stop() {
            stopped = true;
            observer.disconnect();
            clearTimeout(peekTimer);
            clearTimeout(seenTimer);
            clearTimeout(retryTimer);

            if (typeof chrome !== 'undefined') {
                chrome.storage?.onChanged?.removeListener(onStorage);
                chrome.runtime?.onMessage?.removeListener(onMessage);
            }

            clear();
            style.remove();

            if (running === keep) {
                running = null;
            }
        },
    };

    return keep;
}

/**
 * The element at a kept path is the one that was changed: it shows the same text,
 * or it has the same stable names (its text changes, like a feed or a counter).
 */
function isSame(element, target) {
    return (
        sameContent(element, target)
        || Boolean(target.signature && signature(element) === target.signature)
        || Boolean(target.lead && element.localName === target.tag && leadText(element) === target.lead)
    );
}

/**
 * Writes the text into the element's own text node, so the framework's reference stays valid.
 */
function putText(element, text) {
    const nodes = [...element.childNodes].filter((child) => child.nodeType === Node.TEXT_NODE);

    if (!nodes.length) {
        element.prepend(document.createTextNode(text));
        return;
    }

    nodes[0].data = text;
    nodes.slice(1).forEach((node) => (node.data = ''));
}

function safeQueryAll(selector) {
    try {
        return document.querySelectorAll(selector);
    } catch {
        return [];
    }
}

