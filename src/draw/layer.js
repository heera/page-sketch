/**
 * The drawing layer: covers the whole document and scrolls with it.
 */
import { state } from '../state.js';
import { writeOnShape } from './shape-select.js';
import { LAYER_STYLES } from './layer-styles.js';
import { AUTO_LABEL_MODES, Z_LAYER } from '../config.js';
import { eraseUnderPointer } from './erase.js';
import { finishShape, growShape, startShape } from './shapes.js';
import { makeHost } from '../util/dom.js';
import { saveSoon } from '../core/persist.js';
import { keepTyping } from '../core/history.js';

export let layerHost;
export let layer;
export let root;
export let svg;
export let defs;
export let capture;
export let blurs;
export let covers;

/**
 * Builds the drawing layer and wires its pointer handlers; called once by main.js.
 */
export function createLayer() {
    layerHost = makeHost('position:absolute;top:0;left:0;', Z_LAYER);
    layer = layerHost.attachShadow({ mode: 'open' });

    layer.innerHTML = `
        <style>${LAYER_STYLES}</style>
        <div class="blurs"></div>
        <div class="blurs covers"></div>
        <div class="root">
            <svg><defs></defs></svg>
            <div class="capture"></div>
        </div>`;

    root = layer.querySelector('.root');
    svg = layer.querySelector('svg');
    defs = layer.querySelector('defs');
    capture = layer.querySelector('.capture');
    blurs = layer.querySelector('.blurs');
    covers = layer.querySelector('.covers');

    capture.addEventListener('pointerdown', startShape);
    capture.addEventListener('pointermove', growShape);
    capture.addEventListener('pointerup', finishShape);
    // Text of a drawing already there, without switching to Select first.
    capture.addEventListener('dblclick', (event) => AUTO_LABEL_MODES.has(state.mode) && writeOnShape(event));
    root.addEventListener('pointerdown', eraseUnderPointer, true);
    // Typing in notes and labels is not an undo step; keep it for the next step and save it.
    root.addEventListener('input', () => {
        keepTyping();
        saveSoon();
    });
}

export function sizeLayer() {
    const page = document.documentElement;
    const body = document.body;

    layerHost.style.setProperty('width', `${Math.max(page.scrollWidth, body?.scrollWidth ?? 0)}px`, 'important');
    layerHost.style.setProperty('height', `${Math.max(page.scrollHeight, body?.scrollHeight ?? 0)}px`, 'important');
}
