/**
 * Contrast of text over a photo, video or gradient, measured from the screen:
 * one screenshot with the text (and our toolbar and drawings) hidden, then
 * every pixel behind the text compared with the text colour. Colours alone
 * cannot tell this (see util/contrast.js).
 */
import { layerHost } from '../draw/layer.js';
import { grabViewport } from '../export/png.js';
import { contrastRatio, gradientTextColors, judge, over, parseColor } from '../util/contrast.js';

const MEASURE_ATTRIBUTE = 'data-page-sketch-measure';
const CLIP_ATTRIBUTE = 'data-page-sketch-measure-clip';

/**
 * The share of the background the reported ratio holds for: 90% of the
 * pixels give at least this contrast, so a few stray bright pixels do not
 * fail a heading that reads fine.
 */
const COVERAGE = 0.9;

/**
 * Pixels compared at most, across; plenty for a ratio and quick on a big hero.
 */
const MAX_SAMPLE_WIDTH = 240;

/**
 * element → { key, result }; a result stays valid while colour and place stay the same.
 */
const measured = new WeakMap();

export function measuredContrast(element) {
    const entry = measured.get(element);

    return entry && entry.key === keyOf(element) ? entry.result : null;
}

/**
 * Measures, remembers and returns { ratio, aa, aaa, large, worst, best }.
 */
export async function measureOnScreen(element) {
    const box = visibleBox(element);

    if (!box) {
        throw new Error('Scroll the text into view, then measure');
    }

    const colors = (gradientTextColors(element) ?? [getComputedStyle(element).color]).map(parseColor);
    const dataUrl = await withTextHidden(element, grabViewport);
    const image = await loadImage(dataUrl);
    const scale = image.naturalWidth / innerWidth;
    const width = Math.max(1, Math.min(MAX_SAMPLE_WIDTH, Math.round(box.width)));
    const height = Math.max(1, Math.round((box.height * width) / box.width));
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d', { willReadFrequently: true });

    context.drawImage(image, box.left * scale, box.top * scale, box.width * scale, box.height * scale, 0, 0, width, height);

    const [ratio, worst, best] = ratiosAgainst(context.getImageData(0, 0, width, height).data, colors);
    const result = { ...judge(ratio, getComputedStyle(element)), worst, best };

    measured.set(element, { key: keyOf(element), result });

    return result;
}

/**
 * The ratio COVERAGE of the pixels reach, then the worst and best pixel.
 * Gradient text gives several colours: each pixel counts its weakest one.
 */
export function ratiosAgainst(pixels, color) {
    const colors = Array.isArray(color) ? color : [color];
    const ratios = [];

    for (let index = 0; index < pixels.length; index += 4) {
        const background = { r: pixels[index], g: pixels[index + 1], b: pixels[index + 2], a: 1 };

        ratios.push(Math.min(...colors.map((each) => contrastRatio(over(each, background), background))));
    }

    ratios.sort((a, b) => a - b);

    return [ratios[Math.floor(ratios.length * (1 - COVERAGE))], ratios[0], ratios[ratios.length - 1]];
}

/**
 * Hides the element's text (and gradient text painted through it) while `capture` runs.
 */
async function withTextHidden(element, capture) {
    const style = document.createElement('style');
    const clipped = [element, ...element.querySelectorAll('*')].filter((node) => {
        const computed = getComputedStyle(node);

        return computed.backgroundClip === 'text' || computed.webkitBackgroundClip === 'text';
    });

    style.textContent = `
        [${MEASURE_ATTRIBUTE}], [${MEASURE_ATTRIBUTE}] * {
            color: transparent !important; -webkit-text-fill-color: transparent !important;
            text-shadow: none !important; text-decoration-color: transparent !important; caret-color: transparent !important;
        }
        [${CLIP_ATTRIBUTE}] { background-image: none !important; }`;
    element.setAttribute(MEASURE_ATTRIBUTE, '');
    clipped.forEach((node) => node.setAttribute(CLIP_ATTRIBUTE, ''));
    // After our override stylesheet, so it wins over a colour changed in the panel.
    document.documentElement.append(style);
    layerHost.style.setProperty('visibility', 'hidden', 'important');

    try {
        return await capture();
    } finally {
        style.remove();
        element.removeAttribute(MEASURE_ATTRIBUTE);
        clipped.forEach((node) => node.removeAttribute(CLIP_ATTRIBUTE));
        layerHost.style.removeProperty('visibility');
    }
}

function visibleBox(element) {
    const rect = element.getBoundingClientRect();
    const left = Math.max(0, rect.left);
    const top = Math.max(0, rect.top);
    const right = Math.min(innerWidth, rect.right);
    const bottom = Math.min(innerHeight, rect.bottom);

    return right - left >= 1 && bottom - top >= 1 ? { left, top, width: right - left, height: bottom - top } : null;
}

function keyOf(element) {
    const rect = element.getBoundingClientRect();

    return `${getComputedStyle(element).color}|${getComputedStyle(element).backgroundImage}|${Math.round(rect.left + scrollX)}|${Math.round(rect.top + scrollY)}|${Math.round(rect.width)}`;
}

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const image = new Image();

        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('could not read the screenshot'));
        image.src = src;
    });
}
