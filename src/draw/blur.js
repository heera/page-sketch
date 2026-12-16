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
        attributeFilter: ['x', 'y', 'width', 'height', 'class'],
    });
}

export function renderBlurs() {
    const boxes = [...svg.querySelectorAll('rect.blur:not(.other-screen)')];

    while (blurs.children.length > boxes.length) {
        blurs.lastElementChild.remove();
    }

    boxes.forEach((box, index) => {
        const div = blurs.children[index] ?? blurs.appendChild(document.createElement('div'));

        Object.assign(div.style, {
            left: `${box.getAttribute('x')}px`,
            top: `${box.getAttribute('y')}px`,
            width: `${box.getAttribute('width')}px`,
            height: `${box.getAttribute('height')}px`,
        });
    });
}
