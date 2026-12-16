/**
 * Blur: a box drawn over private details (names, emails, numbers). The box is
 * a drawing (an SVG rect with class "blur": saved, undone, moved and erased
 * like the others); the blur itself is a div with backdrop-filter in its own
 * container outside the drawings, so it stays when drawings are hidden, while
 * the original page shows (hold O), and in every picture, the "before" one too.
 */
import { blurs, svg } from './layer.js';

/**
 * Keeps one blur div per blur box, from the box's own attributes.
 */
export function watchBlurs() {
    new MutationObserver(renderBlurs).observe(svg, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['x', 'y', 'width', 'height', 'cx', 'cy', 'rx', 'ry', 'points', 'class'],
    });
}

export function renderBlurs() {
    const shapes = [...svg.querySelectorAll('.blur:not(.other-screen)')];

    while (blurs.children.length > shapes.length) {
        blurs.lastElementChild.remove();
    }

    shapes.forEach((shape, index) => {
        const div = blurs.children[index] ?? blurs.appendChild(document.createElement('div'));
        const { left, top, width, height, clip, round } = outline(shape);

        Object.assign(div.style, {
            left: `${left}px`,
            top: `${top}px`,
            width: `${width}px`,
            height: `${height}px`,
            clipPath: clip,
            borderRadius: round,
        });
    });
}

/**
 * The box around a blur shape and how to cut the blur to its shape, from the
 * shape's own attributes (they still hold while drawings are hidden).
 */
function outline(shape) {
    const number = (name) => Number(shape.getAttribute(name)) || 0;

    if (shape.tagName === 'ellipse') {
        return { left: number('cx') - number('rx'), top: number('cy') - number('ry'), width: number('rx') * 2, height: number('ry') * 2, clip: '', round: '50%' };
    }

    if (shape.tagName === 'polygon') {
        const values = (shape.getAttribute('points') ?? '').trim().split(/[\s,]+/).map(Number);
        const xs = values.filter((_, i) => i % 2 === 0);
        const ys = values.filter((_, i) => i % 2 === 1);
        const left = Math.min(...xs);
        const top = Math.min(...ys);
        const corners = xs.map((x, i) => `${x - left}px ${ys[i] - top}px`).join(', ');

        return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top, clip: `polygon(${corners})`, round: '0' };
    }

    return { left: number('x'), top: number('y'), width: number('width'), height: number('height'), clip: '', round: '4px' };
}
