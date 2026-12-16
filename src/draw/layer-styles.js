/**
 * Styles for drawings, notes and labels (inside the layer shadow root).
 */
export const LAYER_STYLES = `
    :host { all: initial; }
    .root { position: absolute; inset: 0; pointer-events: none; }
    .root.hidden { display: none; }
    /* Blur boxes (draw/blur.js): outside .root, so hiding drawings never uncovers them. */
    .blurs { position: absolute; inset: 0; pointer-events: none; }
    .blurs > div {
        position: absolute; border-radius: 4px; pointer-events: none;
        -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); background: rgba(160, 160, 160, .25);
    }
    rect.blur { fill: transparent; stroke: rgba(113, 113, 122, .7); stroke-width: 1; stroke-dasharray: 4 3; }
    .capturing rect.blur { stroke: none; }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
    .capture { position: absolute; inset: 0; }
    .other-screen { display: none !important; }
    .cut-preview.pending { stroke-width: 2; animation: march .6s linear infinite; }
    @keyframes march { to { stroke-dashoffset: -9; } }
    .shape-outline { pointer-events: none; }
    .capturing .shape-outline, .capturing .shape-handle { display: none; }
    .shape-handle { fill: #fff; stroke: #3b82f6; stroke-width: 2; pointer-events: all; cursor: grab; }
    .drawing .capture { pointer-events: auto; cursor: crosshair; }
    .erasing .shape, .erasing .leader * { pointer-events: visiblePainted; cursor: pointer; }
    .note {
        position: absolute; pointer-events: auto; min-width: 120px; max-width: 280px; background: #fff;
        color: #111; border: 2px solid var(--c); border-radius: 8px; font: 13px/1.4 system-ui, sans-serif;
        box-shadow: 0 4px 14px rgba(0, 0, 0, .18);
    }
    .note-bar {
        display: flex; justify-content: space-between; align-items: center; padding: 2px 4px 2px 8px;
        background: var(--c); color: #fff; cursor: move; font-size: 11px; border-radius: 5px 5px 0 0;
        user-select: none;
    }
    .note-x { all: unset; cursor: pointer; padding: 0 4px; font-size: 14px; }
    .note-text { padding: 6px 8px; outline: none; white-space: pre-wrap; word-break: break-word; cursor: text; }
    .erasing .note, .erasing .note *, .erasing .label, .erasing .label * { cursor: pointer; }
    .label {
        position: absolute; pointer-events: auto; display: flex; align-items: flex-start; max-width: 280px;
        background: var(--c); color: #fff; border-radius: 6px; font: 600 13px/1.4 system-ui, sans-serif;
        box-shadow: 0 3px 10px rgba(0, 0, 0, .2);
    }
    .label-grip { padding: 4px 0 4px 5px; cursor: move; opacity: 0; user-select: none; font-size: 11px; }
    .label:hover .label-grip, .label:focus-within .label-grip { opacity: .7; }
    .label-text {
        padding: 4px 9px 4px 4px; outline: none; min-width: 40px; white-space: pre-wrap; word-break: break-word;
        cursor: text;
    }
    .label-text:empty::before { content: 'Type…'; opacity: .6; }
`;
