/**
 * Pen, arrow, rectangle, circle, and the drag that draws them.
 */
import { grabBlur } from './shape-select.js';
import { AUTO_LABEL_MODES } from '../config.js';
import { state } from '../state.js';
import { record } from '../core/history.js';
import { createLabel, labelAnchor, labelAt, labelOfShape } from './labels.js';
import { capture, defs, layer, sizeLayer, svg } from './layer.js';
import { createNote } from './notes.js';
import { clearPendingCut } from '../page/cut.js';
import { showToast } from '../ui/toolbar.js';
import { setAttributes, svgElement } from '../util/dom.js';

export function startShape(event) {
    if (event.button !== 0) {
        return;
    }

    event.preventDefault();
    layer.activeElement?.blur();
    sizeLayer();

    const x = event.pageX;
    const y = event.pageY;

    if (state.mode === 'label') {
        labelAt(x, y);
        return;
    }

    if (state.mode === 'blur' && grabBlur(event)) {
        return;
    }

    try {
        capture.setPointerCapture(event.pointerId);
    } catch {
        // A synthetic event has no pointer to capture.
    }

    // A new cut shape replaces one that was marked but not cut yet.
    if (state.mode === 'cut') {
        clearPendingCut();
    }

    const stroke = { stroke: state.color, 'stroke-width': state.lineWidth, fill: 'none', class: 'shape' };
    const round = { 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    const shapes = {
        pen: () => svgElement('polyline', { ...stroke, ...round, points: `${x},${y}` }),
        arrow: () =>
            svgElement('line', {
                ...stroke,
                ...round,
                x1: x,
                y1: y,
                x2: x,
                y2: y,
                'marker-end': `url(#${arrowHead(state.color)})`,
            }),
        box: () => svgElement('rect', { ...stroke, x, y, width: 0, height: 0, rx: 4 }),
        blur: () => blurShape(x, y),
        circle: () => svgElement('ellipse', { ...stroke, cx: x, cy: y, rx: 0, ry: 0 }),
        cut: () => cutPreview(x, y),
        note: () =>
            svgElement('line', {
                stroke: state.color,
                'stroke-width': 2,
                'stroke-dasharray': '4 4',
                x1: x,
                y1: y,
                x2: x,
                y2: y,
            }),
    };

    const node = shapes[state.mode]();

    svg.appendChild(node);
    state.draft = { mode: state.mode, node, x, y, color: state.color, cutShape: state.cutShape };
}

export function growShape(event) {
    const draft = state.draft;

    if (!draft) {
        return;
    }

    const x = event.pageX;
    const y = event.pageY;

    if (draft.mode === 'pen' || (draft.mode === 'cut' && draft.cutShape === 'lasso') || (draft.mode === 'blur' && draft.node.tagName === 'polygon')) {
        draft.node.setAttribute('points', `${draft.node.getAttribute('points')} ${x},${y}`);
    } else if (draft.mode === 'cut') {
        const { left, top, width, height } = dragBounds(draft, x, y, event.shiftKey);

        draft.cutShape === 'rect'
            ? setAttributes(draft.node, { x: left, y: top, width, height })
            : setAttributes(draft.node, { cx: left + width / 2, cy: top + height / 2, rx: width / 2, ry: height / 2 });
    } else if (draft.mode === 'box' || draft.mode === 'circle' || draft.mode === 'blur') {
        const { left, top, width, height } = dragBounds(draft, x, y, event.shiftKey);

        draft.node.tagName === 'rect'
            ? setAttributes(draft.node, { x: left, y: top, width, height })
            : setAttributes(draft.node, { cx: left + width / 2, cy: top + height / 2, rx: width / 2, ry: height / 2 });
    } else {
        setAttributes(draft.node, { x2: x, y2: y });
    }
}

export function finishShape(event) {
    const draft = state.draft;

    if (!draft) {
        return;
    }

    state.draft = null;

    const distance = Math.hypot(event.pageX - draft.x, event.pageY - draft.y);

    if (draft.mode === 'note') {
        draft.node.remove();

        const far = distance > 10;

        createNote(draft.x, draft.y, far ? event.pageX : draft.x + 40, far ? event.pageY : draft.y - 60, draft.color);
        return;
    }

    if (draft.mode === 'cut') {
        finishCut(draft, event);
        return;
    }

    // A freehand blur ends where it began: its size, not the drag's length, says whether it is anything.
    const tiny = draft.node.tagName === 'polygon' ? Math.max(draft.node.getBBox().width, draft.node.getBBox().height) < 4 : distance < 4;

    if (draft.mode !== 'pen' && tiny) {
        draft.node.remove();
        return;
    }

    record();

    if (state.autoLabel && AUTO_LABEL_MODES.has(draft.mode)) {
        createLabel({ shape: draft.node, ...labelAnchor(draft.node), recorded: true });
    }
}

/**
 * The dashed outline shown while dragging a cut.
 */
function cutPreview(x, y) {
    const look = { class: 'cut-preview', fill: 'rgba(229, 72, 77, .12)', stroke: '#e5484d', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' };

    if (state.cutShape === 'lasso') {
        return svgElement('polygon', { ...look, points: `${x},${y}` });
    }

    return state.cutShape === 'ellipse'
        ? svgElement('ellipse', { ...look, cx: x, cy: y, rx: 0, ry: 0 })
        : svgElement('rect', { ...look, x, y, width: 0, height: 0 });
}

/**
 * Keeps the finished drag on screen as the marked part; Delete cuts it.
 */
function finishCut(draft, event) {
    let gesture = null;

    if (draft.cutShape === 'lasso') {
        const points = draft.node
            .getAttribute('points')
            .trim()
            .split(/\s+/)
            .map((pair) => pair.split(',').map(Number));

        if (points.length >= 3) {
            gesture = { type: 'lasso', points, startX: draft.x, startY: draft.y };
        }
    } else {
        const bounds = dragBounds(draft, event.pageX, event.pageY, event.shiftKey);

        if (bounds.width >= 3 && bounds.height >= 3) {
            gesture = { type: draft.cutShape, ...bounds, startX: draft.x, startY: draft.y };
        }
    }

    if (!gesture) {
        draft.node.remove();
        return;
    }

    draft.node.classList.add('pending');
    state.pendingCut = { gesture, node: draft.node };
    showToast('Press Delete to cut this part · Esc cancels');
}

export function removeShape(shape) {
    shape.remove();
    labelOfShape.get(shape)?.element.remove();
}

/**
 * The box between the press point and the pointer; Shift makes it square.
 */
export function dragBounds(draft, x, y, square) {
    let width = Math.abs(x - draft.x);
    let height = Math.abs(y - draft.y);

    if (square) {
        width = height = Math.max(width, height);
    }

    return {
        left: x < draft.x ? draft.x - width : draft.x,
        top: y < draft.y ? draft.y - height : draft.y,
        width,
        height,
    };
}

/**
 * Returns the id of an arrowhead marker in this colour, creating it once.
 */
export function arrowHead(color) {
    const id = `ps-arrow-${color.replace('#', '')}`;

    if (!defs.querySelector(`#${id}`)) {
        const marker = svgElement('marker', {
            id,
            viewBox: '0 0 10 10',
            refX: 7,
            refY: 5,
            markerWidth: 4,
            markerHeight: 4,
            orient: 'auto-start-reverse',
        });

        marker.appendChild(svgElement('path', { d: 'M0,0 L10,5 L0,10 z', fill: color }));
        defs.appendChild(marker);
    }

    return id;
}

/**
 * A blur box in the chosen shape (state.blurShape); draw/blur.js puts the blur under it.
 */
function blurShape(x, y) {
    const look = { class: 'shape blur' };

    if (state.blurShape === 'lasso') {
        return svgElement('polygon', { ...look, points: `${x},${y}` });
    }

    return state.blurShape === 'ellipse'
        ? svgElement('ellipse', { ...look, cx: x, cy: y, rx: 0, ry: 0 })
        : svgElement('rect', { ...look, x, y, width: 0, height: 0, rx: 4 });
}
