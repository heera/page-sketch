/**
 * Hover and selection outlines, and the path bar under the toolbar.
 */
import { ID_ATTRIBUTE } from '../config.js';
import { state } from '../state.js';
import { pageModeOn } from '../core/lifecycle.js';
import { isPending } from '../page/insert.js';
import { findTarget, overrides } from '../page/overrides.js';
import { syncStylesPanel } from './styles-panel.js';
import { crumbs, hoverBox, lineOptions, selBox } from './toolbar.js';
import { forcedStateOf } from '../page/force-state.js';
import { paintShapeSelection } from '../draw/shape-select.js';
import { LINE_MODES } from '../config.js';

export function paintOutlines() {
    if (!state.active) {
        state.frame = 0;
        hoverBox.style.display = selBox.style.display = 'none';
        paintShapeSelection();
        return;
    }

    // An added element taken out by a re-render comes back on the next check: keep it selected.
    if (state.selected && !state.comparing && !state.selected.isConnected && !isPending(state.selected)) {
        const id = state.selected.getAttribute(ID_ATTRIBUTE);

        state.selected = id && overrides.has(id) ? findTarget(overrides.get(id)) : null;
    }

    const hovered = pageModeOn() && state.hovered !== state.selected ? state.hovered : null;

    placeBox(hoverBox, state.comparing ? null : hovered);
    placeBox(selBox, state.comparing ? null : state.selected);

    const selected = state.mode === 'move' ? state.selected : null;
    const deepest = selected && state.deepest?.isConnected && selected.contains(state.deepest) ? state.deepest : selected;
    const crumbsKey = `${state.mode}|${selected ? identityOf(selected) : ''}|${deepest ? identityOf(deepest) : ''}`;

    if (crumbsKey !== state.crumbsFor) {
        renderCrumbs();
    }
    selBox.classList.toggle('resizable', state.mode === 'move' && Boolean(state.selected));
    // A forced hover/focus look often has its own border or ring: keep our frame off it.
    selBox.classList.toggle('in-state', Boolean(state.selected) && forcedStateOf(state.selected) !== 'normal');
    syncStylesPanel();
    paintShapeSelection();
    // A selected drawing's line width can be changed, so its options show in Select mode too.
    lineOptions.hidden = !LINE_MODES.has(state.mode) && !state.selectedShape;
    state.frame = requestAnimationFrame(paintOutlines);
}

export function placeBox(box, element) {
    const rect = element?.isConnected ? element.getBoundingClientRect() : null;

    if (!rect || (!rect.width && !rect.height)) {
        box.style.display = 'none';
        return;
    }

    Object.assign(box.style, {
        display: 'block',
        left: `${rect.left}px`,
        top: `${rect.top}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
    });

    const lines = outlineLines(box, element, rect);

    if (box === selBox) {
        const tag = box.querySelector(':scope > .tag');

        tag.textContent = describe(element, rect);
        // On a wrapped link the box's corner is empty page: put the label over the first line.
        tag.style.left = lines.length ? `${lines[0].left - rect.left - 2}px` : '';
        tag.style.top = lines.length ? `${lines[0].top - rect.top - 20}px` : '';
    }
}

/**
 * An inline element that wraps (a link running onto the next line) has one
 * box per line, and its bounding box takes in the whole width of both lines,
 * which reads as "the paragraph is selected". So the box draws no frame of
 * its own and frames each line piece instead. Returns those pieces, relative
 * to the window, or an empty list when the element is one plain box.
 */
function outlineLines(box, element, rect) {
    const lines = [...element.getClientRects()].filter((line) => line.width && line.height);
    const split = lines.length > 1;
    let layer = box.querySelector(':scope > .lines');

    box.classList.toggle('split', split);

    if (!split) {
        layer?.replaceChildren();
        return [];
    }

    if (!layer) {
        layer = document.createElement('div');
        layer.className = 'lines';
        box.prepend(layer);
    }

    while (layer.children.length > lines.length) {
        layer.lastElementChild.remove();
    }

    while (layer.children.length < lines.length) {
        layer.append(Object.assign(document.createElement('div'), { className: 'line' }));
    }

    lines.forEach((line, index) => {
        Object.assign(layer.children[index].style, {
            left: `${line.left - rect.left}px`,
            top: `${line.top - rect.top}px`,
            width: `${line.width}px`,
            height: `${line.height}px`,
        });
    });

    return lines;
}

export function describe(element, rect) {
    const id = element.id ? `#${element.id}` : '';
    const className = typeof element.className === 'string' ? element.className.trim().split(/\s+/)[0] : '';

    return `${element.tagName.toLowerCase()}${id}${className ? `.${className}` : ''}  ${Math.round(rect.width)}×${Math.round(rect.height)}`;
}

export function renderCrumbs() {
    const selected = state.mode === 'move' ? state.selected : null;
    const deepest = selected && state.deepest?.isConnected && selected.contains(state.deepest) ? state.deepest : selected;

    state.crumbsFor = `${state.mode}|${selected ? identityOf(selected) : ''}|${deepest ? identityOf(deepest) : ''}`;
    crumbs.replaceChildren();

    if (!selected) {
        return;
    }

    const chain = [];

    for (let node = deepest; node && node !== document.body; node = node.parentElement) {
        chain.unshift(node);
    }

    // Two levels above the selection, then everything down to the deepest piece.
    const start = Math.max(0, chain.indexOf(selected) - 2);

    if (start > 0) {
        crumbs.append(Object.assign(document.createElement('span'), { className: 'sep', textContent: '…' }));
    }

    chain.slice(start).forEach((node, index) => {
        if (index > 0) {
            crumbs.append(Object.assign(document.createElement('span'), { className: 'sep', textContent: '›' }));
        }

        const button = document.createElement('button');
        const className = typeof node.className === 'string' ? node.className.trim().split(/\s+/)[0] : '';

        button.textContent = `${node.localName}${className ? `.${className}` : ''}`;
        button.title = node.textContent.trim().slice(0, 80);
        button.classList.toggle('on', node === selected);
        button.addEventListener('click', () => {
            state.selected = node;
            renderCrumbs();
        });
        crumbs.append(button);
    });

    // A long path scrolls: keep the selected name in the middle of what shows.
    const on = crumbs.querySelector('button.on');

    if (on) {
        crumbs.scrollLeft = on.offsetLeft - (crumbs.clientWidth - on.offsetWidth) / 2;
    }
}

/**
 * A cheap identity for change detection in the paint loop.
 */
export function identityOf(element) {
    if (!element.__pageSketchKey) {
        element.__pageSketchKey = Math.random().toString(36).slice(2);
    }

    return element.__pageSketchKey;
}
