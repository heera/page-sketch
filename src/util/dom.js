/**
 * Small DOM helpers shared by every area.
 */
import { SVG_NS } from '../config.js';
import { layerHost } from '../draw/layer.js';
import { boxHost, uiHost } from '../ui/toolbar.js';

/**
 * Creates a host element on <html> (not <body>, whose positioning pages often change).
 * The toolbar gets the higher z-index so it stays clickable above the drawing layer.
 */
export function makeHost(position, zIndex) {
    const host = document.createElement('page-sketch');
    const base = `${position}z-index:${zIndex};pointer-events:none;margin:0;padding:0;border:0;display:block;`;

    host.style.cssText = base.replace(/;/g, ' !important;');
    document.documentElement.appendChild(host);

    return host;
}

/**
 * Ends typing in our own notes, texts and fields, and takes the keyboard back from an embedded frame. A press on the page has to
 * ask for it: the page never gets the press, so the browser moves no focus and
 * the next key (V, Delete) would still go into the text.
 */
export function leaveOurFields() {
    document.querySelectorAll('page-sketch').forEach((host) => host.shadowRoot?.activeElement?.blur());

    // A video or map clicked before: while it has the keyboard, no key reaches us.
    if (document.activeElement?.localName === 'iframe') {
        document.activeElement.blur();
    }
}

export function isOurs(event) {
    const path = event.composedPath();

    return path.includes(uiHost) || path.includes(layerHost) || Boolean(boxHost && path.includes(boxHost));
}

export function svgElement(tag, attributes) {
    return setAttributes(document.createElementNS(SVG_NS, tag), attributes);
}

export function setAttributes(node, attributes) {
    for (const [name, value] of Object.entries(attributes)) {
        node.setAttribute(name, value);
    }

    return node;
}

export function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

export function nextFrames(count) {
    return new Promise((resolve) => {
        const step = () => (--count <= 0 ? resolve() : requestAnimationFrame(step));

        requestAnimationFrame(step);
    });
}

/**
 * Clipboard API first; the old copy command for pages that block it. The
 * temporary textarea lives in our own shadow root, out of the page's way.
 */
export async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return;
    } catch {
        // Falls through to the textarea copy below.
    }

    const area = document.createElement('textarea');

    area.value = text;
    area.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
    uiHost.shadowRoot.append(area);
    area.select();

    const copied = document.execCommand('copy');

    area.remove();

    if (!copied) {
        throw new Error('copy failed');
    }
}

export function wait(milliseconds) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
