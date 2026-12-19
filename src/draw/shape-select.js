/**
 * Selecting a finished drawing in Select mode: click its line to select it,
 * drag it or anywhere inside its frame to move it (its text comes along), drag a handle to reshape it,
 * arrow keys nudge, Delete removes, and the colour and line width buttons
 * change it.
 */
import { MODES } from '../config.js';
import { state } from '../state.js';
import { componentOf, elementAt } from '../page/select.js';
import { record } from '../core/history.js';
import { editShapeText, labelOfShape, placeLabel, shapeAt } from './labels.js';
import { svg } from './layer.js';
import { arrowHead, removeShape } from './shapes.js';
import { hint } from '../ui/toolbar.js';
import { leaveOurFields, setAttributes, svgElement } from '../util/dom.js';

const DRAWING_HINT = 'Double-click or Enter to write its text · drag inside the frame to move, a handle to reshape · colour and line width change it · Delete removes it';
const BLUR_HINT = 'Drag to move · a corner to resize · Delete removes it';

let outline = null;
let handles = [];

/**
 * Select-mode press: selects the drawing under the pointer (its line, not
 * the inside of a box, so the page under a box stays selectable) and starts
 * moving it. Returns false when there is no drawing there.
 */
export function pressShape(event) {
    const shape = shapeAt(event.pageX, event.pageY, { strokeOnly: true });

    if (!shape) {
        return false;
    }

    selectShape(shape);
    state.selected = null;
    dragShape(event, (dx, dy) => moveShape(shape, dx, dy));

    return true;
}

/**
 * Select-mode double-click: writes or edits the text of the drawing under the
 * pointer. Returns false when there is no drawing there.
 */
export function writeOnShape(event) {
    const shape = shapeAt(event.pageX, event.pageY, { strokeOnly: true });

    if (!shape || shape.classList.contains('blur')) {
        return Boolean(shape);
    }

    editShapeText(shape);

    return true;
}

/**
 * Blur tool: a press inside an existing blur moves it instead of drawing a new one.
 */
export function grabBlur(event) {
    const shape = shapeAt(event.pageX, event.pageY);

    if (!shape?.classList.contains('blur')) {
        return false;
    }

    dragShape(event, (dx, dy) => moveShape(shape, dx, dy));

    return true;
}

export function selectShape(shape) {
    state.selectedShape = shape;
    hint.textContent = shape.classList.contains('blur') ? BLUR_HINT : DRAWING_HINT;
    paintShapeSelection();
}

export function clearShapeSelection() {
    state.selectedShape = null;
    paintShapeSelection();
}

/**
 * Keeps the dashed frame and handles on the selected drawing; called every frame.
 */
export function paintShapeSelection() {
    const shape = state.selectedShape;

    if (shape && (!shape.isConnected || state.mode !== 'move' || !state.active)) {
        state.selectedShape = null;
    }

    if (!state.selectedShape) {
        if (hint.textContent === DRAWING_HINT || hint.textContent === BLUR_HINT) {
            hint.textContent = MODES.find((item) => item.id === state.mode).hint;
        }

        outline?.remove();
        handles.forEach((handle) => handle.remove());
        outline = null;
        handles = [];
        return;
    }

    if (!outline) {
        outline = svgElement('rect', {
            class: 'shape-outline',
            fill: 'none',
            stroke: '#3b82f6',
            'stroke-width': 1,
            'stroke-dasharray': '4 3',
        });
        outline.addEventListener('pointerdown', pressFrame);
        outline.addEventListener('dblclick', writeOnShape);
    }

    const box = state.selectedShape.getBBox();
    const pad = 6;

    setAttributes(outline, { x: box.x - pad, y: box.y - pad, width: box.width + pad * 2, height: box.height + pad * 2 });
    placeHandles(state.selectedShape);

    // On top of every drawing. Only when they are not: putting them back each time would break double-clicks.
    const ours = [outline, ...handles];
    const last = [...svg.children].slice(-ours.length);

    if (ours.some((element, index) => element !== last[index])) {
        svg.append(...ours);
    }
}

/**
 * A press inside the frame of the selected drawing: a drag moves the drawing,
 * a plain click beside its line picks what is under the pointer, as if the
 * frame were not there.
 */
function pressFrame(event) {
    if (event.button !== 0) {
        return;
    }

    event.preventDefault();
    event.stopPropagation();
    leaveOurFields();

    const under = shapeAt(event.pageX, event.pageY, { strokeOnly: true });

    if (under && under !== state.selectedShape) {
        selectShape(under);
    }

    const shape = state.selectedShape;

    dragShape(event, (dx, dy) => moveShape(shape, dx, dy), null, () => {
        if (!under) {
            clearShapeSelection();
            state.selected = componentUnder(event);
        }
    });
}

function componentUnder({ clientX, clientY }) {
    const target = document.elementsFromPoint(clientX, clientY).find((node) => node.localName !== 'page-sketch');
    const element = target && elementAt({ target, clientX, clientY });

    return element ? componentOf(element) : null;
}

/**
 * Arrows get a handle on each end; boxes and circles one on each corner. Pen strokes only move.
 */
function placeHandles(shape) {
    const points = handlePoints(shape);

    while (handles.length > points.length) {
        handles.pop().remove();
    }

    while (handles.length < points.length) {
        const handle = svgElement('rect', { class: 'shape-handle', width: 10, height: 10, rx: 2 });
        const index = handles.length;

        handle.addEventListener('pointerdown', (event) => {
            event.preventDefault();
            event.stopPropagation();
            dragShape(event, null, (x, y) => reshape(state.selectedShape, index, x, y, event.shiftKey));
        });
        handles.push(handle);
    }

    points.forEach(([x, y], index) => {
        setAttributes(handles[index], { x: x - 5, y: y - 5 });
    });
}

function handlePoints(shape) {
    const number = (name) => Number(shape.getAttribute(name));

    if (shape.tagName === 'line') {
        return [
            [number('x1'), number('y1')],
            [number('x2'), number('y2')],
        ];
    }

    // A freehand blur stretches by the corners of the box around it.
    if (shape.tagName === 'rect' || shape.tagName === 'ellipse' || shape.tagName === 'polygon') {
        const box = shape.getBBox();

        return [
            [box.x, box.y],
            [box.x + box.width, box.y],
            [box.x + box.width, box.y + box.height],
            [box.x, box.y + box.height],
        ];
    }

    return [];
}

/**
 * Drags with the pointer. `onDelta` gets the step since the last move;
 * `onPoint` gets the pointer's page position. One undo step when something moved,
 * else `onClick`.
 */
function dragShape(event, onDelta, onPoint = null, onClick = null) {
    let last = { x: event.pageX, y: event.pageY };
    let moved = false;

    const move = (moveEvent) => {
        moveEvent.preventDefault();
        moveEvent.stopImmediatePropagation();

        const dx = moveEvent.pageX - last.x;
        const dy = moveEvent.pageY - last.y;

        if (!dx && !dy) {
            return;
        }

        moved = true;
        last = { x: moveEvent.pageX, y: moveEvent.pageY };
        onDelta ? onDelta(dx, dy) : onPoint(moveEvent.pageX, moveEvent.pageY);
        paintShapeSelection();
    };

    const stop = (upEvent) => {
        upEvent.stopImmediatePropagation();
        window.removeEventListener('pointermove', move, true);
        window.removeEventListener('pointerup', stop, true);

        moved ? record() : onClick?.();
    };

    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', stop, true);
}

export function moveShape(shape, dx, dy) {
    const shift = (name, by) => shape.setAttribute(name, String(Number(shape.getAttribute(name)) + by));

    if (shape.tagName === 'line') {
        shift('x1', dx);
        shift('y1', dy);
        shift('x2', dx);
        shift('y2', dy);
    } else if (shape.tagName === 'rect') {
        shift('x', dx);
        shift('y', dy);
    } else if (shape.tagName === 'ellipse') {
        shift('cx', dx);
        shift('cy', dy);
    } else {
        const points = shape
            .getAttribute('points')
            .trim()
            .split(/\s+/)
            .map((pair) => pair.split(',').map(Number))
            .map(([x, y]) => `${x + dx},${y + dy}`);

        shape.setAttribute('points', points.join(' '));
    }

    moveLabel(shape, dx, dy);
}

/**
 * Drags one handle: an arrow end, or a box/circle corner (the opposite corner stays put).
 */
function reshape(shape, index, x, y, square) {
    if (!shape) {
        return;
    }

    if (shape.tagName === 'line') {
        const [nameX, nameY] = index === 0 ? ['x1', 'y1'] : ['x2', 'y2'];
        const dx = x - Number(shape.getAttribute(nameX));
        const dy = y - Number(shape.getAttribute(nameY));

        setAttributes(shape, { [nameX]: x, [nameY]: y });

        // The arrow's text sits at its tail: it follows the tail.
        if (index === 0) {
            moveLabel(shape, dx, dy);
        }

        return;
    }

    const box = shape.getBBox();
    const corners = handlePoints(shape);
    const [fixedX, fixedY] = corners[(index + 2) % 4];
    let width = Math.abs(x - fixedX);
    let height = Math.abs(y - fixedY);

    if (square) {
        width = height = Math.max(width, height);
    }

    const left = x < fixedX ? fixedX - width : fixedX;
    const top = y < fixedY ? fixedY - height : fixedY;

    if (shape.tagName === 'polygon') {
        const points = shape.getAttribute('points').trim().split(/\s+/).map((pair) => pair.split(',').map(Number));
        const scaleX = box.width ? width / box.width : 1;
        const scaleY = box.height ? height / box.height : 1;

        shape.setAttribute('points', points.map(([px, py]) => `${left + (px - box.x) * scaleX},${top + (py - box.y) * scaleY}`).join(' '));
    } else if (shape.tagName === 'rect') {
        setAttributes(shape, { x: left, y: top, width, height });
    } else {
        setAttributes(shape, { cx: left + width / 2, cy: top + height / 2, rx: width / 2, ry: height / 2 });
    }

    // Text under a box stays centred under it.
    moveLabel(shape, left + width / 2 - (box.x + box.width / 2), top + height - (box.y + box.height));
}

function moveLabel(shape, dx, dy) {
    const item = labelOfShape.get(shape);

    if (!item?.element.isConnected) {
        return;
    }

    if (item.anchor) {
        item.anchor = { ...item.anchor, x: item.anchor.x + dx, y: item.anchor.y + dy };
        placeLabel(item);
        return;
    }

    item.element.style.left = `${item.element.offsetLeft + dx}px`;
    item.element.style.top = `${item.element.offsetTop + dy}px`;
}

/**
 * Keys for the selected drawing. Returns true when the key was used.
 */
export function shapeKey(event) {
    const shape = state.selectedShape;

    if (!shape || state.mode !== 'move' || event.metaKey || event.ctrlKey || event.altKey) {
        return false;
    }

    const step = event.shiftKey ? 10 : 1;
    const arrows = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };

    if (arrows[event.key]) {
        moveShape(shape, ...arrows[event.key]);
        paintShapeSelection();
        record();
        return true;
    }

    if (event.key === 'Delete' || event.key === 'Backspace') {
        removeShape(shape);
        clearShapeSelection();
        record();
        return true;
    }

    if (event.key === 'Enter' && !shape.classList.contains('blur')) {
        editShapeText(shape);
        return true;
    }

    if (event.key === 'Escape') {
        clearShapeSelection();
        return true;
    }

    return false;
}

/**
 * The colour picker and line widths change the selected drawing too.
 */
export function restyleSelectedShape({ color = null, width = null }) {
    const shape = state.selectedShape;

    if (!shape) {
        return false;
    }

    if (color) {
        shape.setAttribute('stroke', color);

        if (shape.hasAttribute('marker-end')) {
            shape.setAttribute('marker-end', `url(#${arrowHead(color)})`);
        }

        labelOfShape.get(shape)?.element.style.setProperty('--c', color);
    }

    if (width) {
        shape.setAttribute('stroke-width', String(width));
    }

    return true;
}

/**
 * The colour picker fires on every step of a drag: one undo step when it closes.
 */
export function finishRestyle() {
    if (state.selectedShape) {
        record();
    }
}
