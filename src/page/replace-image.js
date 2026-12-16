/**
 * Replace an image: drop or paste a picture onto an <img> or an element with
 * a background image, and it shows the new one in the same box.
 *
 * Like every change, it lives in our own stylesheet (`content: url()` for an
 * <img>, `background-image` otherwise), so a re-render cannot undo it, and it
 * is saved with the sketch. The pictures go in a stylesheet of their own:
 * they can be large, and the main one is rewritten on every drag frame.
 */
import { ID_ATTRIBUTE } from '../config.js';
import { record } from '../core/history.js';
import { state } from '../state.js';
import { showToast } from '../ui/toolbar.js';
import { overrideFor, overrides, writeOverrides } from './overrides.js';

/**
 * Pictures larger than this (bytes or pixels a side) are scaled down before
 * they are kept, so saved sketches stay small.
 */
const MAX_BYTES = 400_000;
const MAX_SIDE = 2000;

export let imageStyle;
let written = '';

/**
 * Adds the picture stylesheet; called once by startOverrides().
 */
export function startImages() {
    imageStyle = document.createElement('style');
    imageStyle.id = 'page-sketch-images';
    document.documentElement.appendChild(imageStyle);
}

/**
 * The image under a point (viewport coordinates), or null.
 */
export function imageAt(x, y) {
    return document
        .elementsFromPoint(x, y)
        .filter((node) => node.localName !== 'page-sketch')
        .find((node) => kindOf(node)) ?? null;
}

/**
 * The picture a paste should replace: the selection itself, or the one
 * picture inside it (a click on a photo selects its card). Null otherwise.
 */
export function pictureIn(element) {
    if (!element?.isConnected) {
        return null;
    }

    if (kindOf(element)) {
        return element;
    }

    const images = element.querySelectorAll('img');

    return images.length === 1 ? images[0] : null;
}

/**
 * 'img', 'background', or null when `element` shows no picture we can swap.
 */
export function kindOf(element) {
    if (!element || element === document.documentElement || element === document.body) {
        return null;
    }

    if (element.localName === 'img') {
        return 'img';
    }

    return /url\(/.test(getComputedStyle(element).backgroundImage) ? 'background' : null;
}

/**
 * Shows `file` in place of the element's picture, as one undo step.
 * Resolves to true when the picture was swapped.
 */
export async function replaceImage(element, file) {
    const kind = kindOf(element);

    if (!kind) {
        return false;
    }

    const url = await prepare(file);

    if (!url || !(await loads(url))) {
        showToast("This page's security settings block pasted images");
        return false;
    }

    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const override = overrideFor(element);

    override.image = {
        url,
        name: file.name || 'pasted image',
        kind,
        // The <img> keeps its box: the new picture fills it like a cover photo.
        ratio: kind === 'img' && rect.width && rect.height ? `${Math.round(rect.width)} / ${Math.round(rect.height)}` : null,
        // A background shown at its own size would tile or crop oddly; fill the box instead.
        cover: kind === 'background' && style.backgroundSize === 'auto',
    };
    writeOverrides();
    state.selected = element;
    record();
    showToast(`Image replaced with ${override.image.name} · ⌘Z puts the old one back`);

    return true;
}

/**
 * Rewrites the picture stylesheet when the set of pictures changed (from writeOverrides).
 */
export function writeImages() {
    const rules = [];

    for (const override of overrides.values()) {
        const image = override.image;

        if (!image) {
            continue;
        }

        const declarations = imageDeclarations(image);

        rules.push(`[${ID_ATTRIBUTE}="${override.id}"] { ${declarations.map((item) => `${item} !important`).join('; ')}; }`);
    }

    const css = rules.join('\n');

    if (css !== written) {
        written = css;
        imageStyle.textContent = css;
    }
}

/**
 * The CSS that shows a replaced picture (without !important).
 */
export function imageDeclarations(image) {
    return image.kind === 'img'
        ? [`content: url("${image.url}")`, 'object-fit: cover', ...(image.ratio ? [`aspect-ratio: ${image.ratio}`] : [])]
        : [`background-image: url("${image.url}")`, ...(image.cover ? ['background-size: cover', 'background-position: center'] : [])];
}

/**
 * The file as a data URL, scaled down when it is big. Null when it cannot be read.
 */
async function prepare(file) {
    const url = await new Promise((resolve) => {
        const reader = new FileReader();

        reader.addEventListener('load', () => resolve(reader.result));
        reader.addEventListener('error', () => resolve(null));
        reader.readAsDataURL(file);
    });

    if (!url || file.type === 'image/svg+xml' || file.type === 'image/gif') {
        return url;
    }

    const image = await loads(url);

    if (!image) {
        return null;
    }

    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));

    if (file.size <= MAX_BYTES && scale === 1) {
        return url;
    }

    const canvas = document.createElement('canvas');

    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);

    // WebP keeps transparency and stays small (Chrome and Firefox both write it).
    return canvas.toDataURL('image/webp', 0.88);
}

/**
 * The loaded image, or null when it fails (a broken file, or the page's CSP blocks data: images).
 */
function loads(url) {
    return new Promise((resolve) => {
        const image = new Image();

        image.addEventListener('load', () => resolve(image));
        image.addEventListener('error', () => resolve(null));
        image.src = url;
    });
}
