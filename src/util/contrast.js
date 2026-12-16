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
 * { ratio, aa, aaa, large, approximate, text, background } for an element's own text colour.
 * `approximate`: an image or gradient is behind the text, so only its colour layers were counted.
 */
export function contrastOf(element) {
    const style = getComputedStyle(element);
    const { color: background, approximate } = backgroundBehind(element);
    const text = over(parseColor(style.color), background);
    const ratio = contrastRatio(text, background);
    const large = isLargeText(parseFloat(style.fontSize), Number(style.fontWeight) || 400);
    const [aaMinimum, aaaMinimum] = large ? LARGE : NORMAL;

    return {
        ratio,
        aa: ratio >= aaMinimum,
        aaa: ratio >= aaaMinimum,
        large,
        approximate,
        text: toCss(text),
        background: toCss(background),
    };
}

/**
 * WCAG "large": at least 24px, or at least 18.66px (14pt) and bold.
 */
export function isLargeText(sizePx, weight) {
    return sizePx >= 24 || (sizePx >= 18.66 && weight >= 700);
}

/**
 * The opaque colour behind an element: its own background and every
 * parent's, from the nearest opaque one up, over white (the browser's canvas).
 */
export function backgroundBehind(element) {
    const layers = [];
    let approximate = false;

    for (let node = element; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        const color = parseColor(style.backgroundColor);

        approximate ||= style.backgroundImage !== 'none';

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

    return { color: result, approximate };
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

function toCss({ r, g, b }) {
    return `rgb(${r}, ${g}, ${b})`;
}
