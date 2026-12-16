/**
 * Text contrast as WCAG 2 measures it: the ratio between the text colour and
 * what is really behind it (see-through backgrounds of the element and its
 * parents layered on top of each other).
 */

/**
 * WCAG 2 minimums: [AA, AAA] for normal and for large text.
 */
const NORMAL = [4.5, 7];
const LARGE = [3, 4.5];

let canvasContext = null;

/**
 * { ratio, aa, aaa, large, overImage, text, background, gradient } for an element's own text colour.
 * `overImage`: a photo, video or gradient is behind the text, so colours alone
 * cannot tell; `ratio` then only counts the colour layers (see measure-contrast.js).
 * `gradient`: the text is a gradient painted through it (background-clip: text),
 * listed as its colours; the weakest one against the background counts.
 */
export function contrastOf(element) {
    const style = getComputedStyle(element);
    const { color: background, overImage } = backgroundBehind(element);
    const gradient = gradientTextColors(element);
    const colors = (gradient ?? [style.color]).map((color) => over(parseColor(color), background));
    const ratios = colors.map((color) => contrastRatio(color, background));
    const weakest = ratios.indexOf(Math.min(...ratios));

    return {
        ...judge(ratios[weakest], style),
        overImage,
        text: toCss(colors[weakest]),
        background: toCss(background),
        gradient: gradient ?? null,
    };
}

/**
 * The colours of a gradient painted through an element's text
 * (background-clip: text with see-through text), or null for ordinary text.
 */
export function gradientTextColors(element) {
    const style = getComputedStyle(element);
    const clip = style.backgroundClip === 'text' || style.webkitBackgroundClip === 'text';
    const fill = parseColor(style.webkitTextFillColor || style.color);

    if (!clip || fill.a >= 1 || !style.backgroundImage.includes('gradient')) {
        return null;
    }

    const colors = style.backgroundImage.match(/(?:rgba?|oklch|oklab|lab|lch|hsla?|color)\([^()]*\)/g) ?? [];

    return colors.length ? [...new Set(colors)] : null;
}

/**
 * Pass or fail for a ratio, with the minimums that fit the element's text size.
 */
export function judge(ratio, style) {
    const large = isLargeText(parseFloat(style.fontSize), Number(style.fontWeight) || 400);
    const [aaMinimum, aaaMinimum] = large ? LARGE : NORMAL;

    return { ratio, aa: ratio >= aaMinimum, aaa: ratio >= aaaMinimum, large };
}

/**
 * WCAG "large": at least 24px, or at least 18.66px (14pt) and bold.
 */
export function isLargeText(sizePx, weight) {
    return sizePx >= 24 || (sizePx >= 18.66 && weight >= 700);
}

/**
 * The opaque colour behind an element's text. What is painted there is not
 * always a parent: a hero photo is often a separate layer placed behind the
 * text. So on screen, take what the browser stacks under the middle of the
 * element, from the element down; off screen, the element and its parents.
 * See-through layers are mixed from the nearest opaque one up, over white.
 */
export function backgroundBehind(element) {
    const layers = [];
    let overImage = false;

    for (const node of paintedBehind(element)) {
        const style = getComputedStyle(node);
        const own = node === element || element.contains(node);
        const media = !own && (MEDIA_TAGS.has(node.localName) || (node instanceof SVGSVGElement && !node.closest('page-sketch')));
        // A gradient clipped to the text is the text's colour, not something behind it.
        const paintsText = own && (style.backgroundClip === 'text' || style.webkitBackgroundClip === 'text');

        if (paintsText) {
            continue;
        }

        if (media || style.backgroundImage !== 'none') {
            overImage = true;
            break;
        }

        const color = parseColor(style.backgroundColor);

        if (color.a > 0) {
            layers.push(color);
        }

        if (color.a >= 1) {
            break;
        }
    }

    let result = { r: 255, g: 255, b: 255, a: 1 };

    for (const layer of layers.reverse()) {
        result = over(layer, result);
    }

    return { color: result, overImage };
}

const MEDIA_TAGS = new Set(['img', 'video', 'canvas', 'picture', 'iframe', 'object', 'embed']);

function paintedBehind(element) {
    const rect = element.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const ancestors = [];

    for (let node = element; node; node = node.parentElement) {
        ancestors.push(node);
    }

    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight || !document.elementsFromPoint) {
        return ancestors;
    }

    const stack = document.elementsFromPoint(x, y).filter((node) => node.localName !== 'page-sketch');
    const start = stack.findIndex((node) => node === element || element.contains(node));

    return start === -1 ? ancestors : stack.slice(start);
}

export function contrastRatio(first, second) {
    const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);

    return (light + 0.05) / (dark + 0.05);
}

/**
 * Relative luminance (WCAG 2): sRGB channels made linear, weighted.
 */
export function luminance({ r, g, b }) {
    const linear = (channel) => {
        const value = channel / 255;

        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };

    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/**
 * A see-through colour laid over an opaque one.
 */
export function over(top, bottom) {
    const mix = (a, b) => Math.round(a * top.a + b * (1 - top.a));

    return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a: 1 };
}

/**
 * Any CSS colour as { r, g, b, a } in sRGB. Computed colours are usually
 * rgb()/rgba(); newer ones (oklch(), color(...)) go through a 1×1 canvas.
 */
export function parseColor(value) {
    const match = value.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);

    if (match) {
        const alpha = match[4] === undefined ? 1 : match[4].endsWith('%') ? parseFloat(match[4]) / 100 : Number(match[4]);

        return { r: Number(match[1]), g: Number(match[2]), b: Number(match[3]), a: alpha };
    }

    if (value === 'transparent') {
        return { r: 0, g: 0, b: 0, a: 0 };
    }

    canvasContext ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });

    if (!canvasContext) {
        return { r: 0, g: 0, b: 0, a: 1 };
    }

    canvasContext.clearRect(0, 0, 1, 1);
    canvasContext.fillStyle = '#000';
    canvasContext.fillStyle = value;
    canvasContext.fillRect(0, 0, 1, 1);

    const [r, g, b, a] = canvasContext.getImageData(0, 0, 1, 1).data;

    return { r, g, b, a: a / 255 };
}

export function toCss({ r, g, b }) {
    return `rgb(${r}, ${g}, ${b})`;
}
