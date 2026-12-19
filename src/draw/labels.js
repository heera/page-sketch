/**
 * Text tied to a drawing, or free text.
 */
import { state } from '../state.js';
import { record } from '../core/history.js';
import { root, svg } from './layer.js';
import { showToast } from '../ui/toolbar.js';
import { onOtherScreen } from './screens.js';

export const labels = new WeakMap();

export const labelOfShape = new WeakMap();

/**
 * Where a shape's text goes. An arrow's text sits at its tail, on the
 * side away from the head, so it reads as "this message -> that thing".
 * Rectangles, circles and pen strokes get it centred underneath.
 */
export function labelAnchor(shape) {
    if (shape.tagName === 'line') {
        const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((name) => Number(shape.getAttribute(name)));
        const dx = x1 - x2;
        const dy = y1 - y2;

        if (Math.abs(dx) > Math.abs(dy)) {
            return { x: x1 + Math.sign(dx) * 6, y: y1, side: dx < 0 ? 'left' : 'right' };
        }

        return { x: x1, y: y1 + Math.sign(dy) * 6, side: dy < 0 ? 'top' : 'bottom' };
    }

    const box = shape.getBBox();

    return { x: box.x + box.width / 2, y: box.y + box.height + 8, side: 'bottom' };
}

/**
 * Label tool click: edit the label of the drawing under the pointer,
 * give that drawing a new one, or start free text on empty space.
 */
export function labelAt(x, y) {
    const shape = shapeAt(x, y);

    if (!shape) {
        createLabel({ shape: null, x, y, side: 'right' });
        return;
    }

    editShapeText(shape);
}

/**
 * Puts the caret in a drawing's text, giving it one when it has none.
 */
export function editShapeText(shape) {
    const existing = labelOfShape.get(shape);

    if (existing?.element.isConnected) {
        focusLabel(existing);
        return;
    }

    createLabel({ shape, ...labelAnchor(shape) });
}

/**
 * Finds the topmost drawing within a few pixels of the point.
 * Rectangles and circles also count when clicked inside, unless `strokeOnly`.
 */
export function shapeAt(x, y, { strokeOnly = false } = {}) {
    const point = svg.createSVGPoint();
    const reach = [-6, -3, 0, 3, 6];
    const shapes = [...svg.querySelectorAll('.shape')].filter((shape) => !onOtherScreen(shape)).reverse();

    return shapes.find((shape) => {
        point.x = x;
        point.y = y;

        // A blur is picked up anywhere inside: the page under it is hidden anyway.
        if ((!strokeOnly || shape.classList.contains('blur')) && shape.tagName !== 'polyline' && shape.tagName !== 'line' && shape.isPointInFill(point)) {
            return true;
        }

        return reach.some((dx) =>
            reach.some((dy) => {
                point.x = x + dx;
                point.y = y + dy;

                return shape.isPointInStroke(point);
            }),
        );
    });
}

/**
 * A label keeps its anchor while you type, growing away from the shape,
 * until you drag it somewhere else by its grip.
 * `recorded` means the shape's own undo step already removes it.
 */
export function createLabel({ shape, x, y, side, recorded = false, restored = null }) {
    const color = shape?.getAttribute('stroke') ?? state.color;
    const element = document.createElement('div');

    element.className = 'label';
    element.style.setProperty('--c', color);
    element.innerHTML = '<span class="label-grip" title="Drag">⠿</span><span class="label-text" contenteditable="true"></span>';
    root.appendChild(element);

    const item = { element, shape, anchor: restored?.anchor === null ? null : { x, y, side }, recorded: recorded || Boolean(restored) };
    const text = element.querySelector('.label-text');

    labels.set(element, item);

    if (shape) {
        labelOfShape.set(shape, item);
    }

    // A saved label comes back with its text and place, without focus.
    if (restored) {
        text.textContent = restored.text;
        element.style.left = restored.left;
        element.style.top = restored.top;
    }

    placeLabel(item);
    new ResizeObserver(() => placeLabel(item)).observe(element);
    makeLabelDraggable(item);

    text.addEventListener('focusout', () => {
        // Being taken away already (Start fresh, undo).
        if (!element.isConnected) {
            return;
        }

        if (!text.textContent.trim()) {
            element.remove();

            // The box that opens after drawing is gone: say how to get it back.
            // Not when an undo is taking the drawing away too.
            queueMicrotask(() => {
                if (shape?.isConnected && !restored) {
                    showToast('No text added. To write some later, double-click the drawing');
                }
            });

            return;
        }

        if (!item.recorded) {
            item.recorded = true;
            record();
        }
    });

    if (!restored) {
        focusLabel(item);
    }

    return item;
}

export function focusLabel(item) {
    const text = item.element.querySelector('.label-text');

    text.focus();
    getSelection().selectAllChildren(text);
}

export function placeLabel({ element, anchor }) {
    if (!anchor) {
        return;
    }

    const width = element.offsetWidth;
    const height = element.offsetHeight;
    const offsets = {
        left: [-width, -height / 2],
        right: [0, -height / 2],
        top: [-width / 2, -height],
        bottom: [-width / 2, 0],
    };
    const [dx, dy] = offsets[anchor.side];

    element.style.left = `${anchor.x + dx}px`;
    element.style.top = `${anchor.y + dy}px`;
}

export function makeLabelDraggable(item) {
    const grip = item.element.querySelector('.label-grip');

    grip.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        grip.setPointerCapture(event.pointerId);

        const start = { x: event.pageX, y: event.pageY };
        const origin = { left: item.element.offsetLeft, top: item.element.offsetTop };

        const move = (moveEvent) => {
            item.anchor = null;
            item.element.style.left = `${origin.left + moveEvent.pageX - start.x}px`;
            item.element.style.top = `${origin.top + moveEvent.pageY - start.y}px`;
        };

        const stop = () => {
            grip.removeEventListener('pointermove', move);
            grip.removeEventListener('pointerup', stop);
        };

        grip.addEventListener('pointermove', move);
        grip.addEventListener('pointerup', stop);
    });
}
