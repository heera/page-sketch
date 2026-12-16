/**
 * Styles for the styles panel (inside the toolbar's shadow root, next to TOOLBAR_STYLES).
 */
export const PANEL_STYLES = `
    .panel {
        position: fixed; top: 12px; right: 12px; width: 300px; max-height: calc(100vh - 24px);
        display: flex; flex-direction: column; pointer-events: auto; overflow-y: auto; scrollbar-width: thin;
        background: #18181b; color: #e4e4e7; border: 1px solid #3f3f46; border-radius: 12px;
        box-shadow: 0 10px 30px rgba(0, 0, 0, .35); font: 12px/1.35 system-ui, -apple-system, sans-serif;
    }
    .panel header {
        display: flex; align-items: center; justify-content: space-between; padding: 4px 4px 4px 12px;
        position: sticky; top: 0; z-index: 1; background: #18181b;
        border-bottom: 1px solid #2e2e33; cursor: grab; user-select: none; font-weight: 600; color: #fff;
    }
    .panel header button { min-width: 26px; height: 26px; padding: 0; }
    .panel .target {
        padding: 8px 12px; font: 11px/1.4 ui-monospace, Menlo, monospace; color: #93c5fd;
        border-bottom: 1px solid #2e2e33; word-break: break-all;
    }
    .panel .states { display: flex; gap: 2px; margin: 8px 12px 0; padding: 2px; background: #27272a; border-radius: 7px; }
    .panel .states button {
        flex: 1; position: relative; padding: 4px 0; border: 0; border-radius: 5px; background: none;
        color: #a1a1aa; font: 500 11px/1.4 system-ui, sans-serif; cursor: pointer;
    }
    .panel .states button:hover { color: #fafafa; }
    .panel .states button.on { background: #3f3f46; color: #fafafa; }
    /* This state has changes on the selected element. */
    .panel .states button.has::after {
        content: ""; position: absolute; top: 3px; right: 5px; width: 5px; height: 5px; border-radius: 50%; background: #60a5fa;
    }
    .panel .state-note { margin: 6px 12px 0; color: #71717a; font: 11px/1.4 system-ui, sans-serif; }
    .panel.empty .states, .panel.empty .state-note { display: none; }
    .panel.empty .target { color: #a1a1aa; font: 12px/1.4 system-ui, sans-serif; }
    .panel.empty .body, .panel.empty .all { display: none; }
    .panel .body, .panel .all, .panel .changes { flex: none; }
    .panel section { padding: 6px 12px 8px; border-bottom: 1px solid #2e2e33; }
    .panel h3 {
        display: flex; align-items: center; justify-content: space-between; margin: 2px 0 6px;
        font: 600 11px/1.4 system-ui, sans-serif; color: #a1a1aa; text-transform: uppercase; letter-spacing: .04em;
    }
    .panel .row { display: grid; grid-template-columns: 104px 1fr 18px; align-items: center; gap: 6px; min-height: 26px; }
    .panel .name {
        font: 11px/1.2 ui-monospace, Menlo, monospace; color: #a1a1aa; overflow: hidden; text-overflow: ellipsis;
        white-space: nowrap; cursor: ew-resize; user-select: none;
    }
    .panel .row.changed .name { color: #60a5fa; }
    .panel .all .row { grid-template-columns: 150px 1fr 18px; }
    .panel .field { display: flex; align-items: center; gap: 4px; min-width: 0; }
    .panel input.value {
        all: unset; box-sizing: border-box; width: 100%; min-width: 0; height: 22px; padding: 0 6px;
        border-radius: 5px; background: #232326; color: #f4f4f5; font: 11px/22px ui-monospace, Menlo, monospace;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .panel input.value:focus { outline: 1px solid #3b82f6; background: #1e1e22; }
    .panel input.value.invalid { outline: 1px solid #ef4444; color: #fca5a5; }
    .panel button.pick { flex: none; min-width: 20px; width: 20px; height: 20px; padding: 0; color: #a1a1aa; }
    .panel button.pick svg.icon { width: 14px; height: 14px; }
    .panel button.pick:hover { color: #fff; }
    .panel input.color {
        flex: none; width: 20px; height: 20px; padding: 0; border: 1px solid #52525b; border-radius: 4px;
        background: none; cursor: pointer;
    }
    .panel input.color::-webkit-color-swatch-wrapper { padding: 0; }
    .panel input.color::-webkit-color-swatch { border: 0; border-radius: 3px; }
    .panel .reset { min-width: 18px; width: 18px; height: 18px; padding: 0; font-size: 13px; color: #71717a; visibility: hidden; }
    .panel .row.changed .reset { visibility: visible; }
    .panel .contrast {
        display: flex; align-items: center; gap: 6px; margin: 2px 0 4px; font: 11px/1.4 system-ui, sans-serif;
        color: #a1a1aa; cursor: default; white-space: nowrap;
    }
    .panel .contrast .label { width: 98px; font: 11px/1.2 ui-monospace, Menlo, monospace; }
    .panel .contrast .sample {
        flex: none; padding: 0 5px; border-radius: 4px; border: 1px solid #3f3f46; font: 600 12px/18px system-ui, sans-serif;
    }
    .panel .contrast b { color: #f4f4f5; font-weight: 600; }
    .panel .palette-target {
        all: unset; padding: 1px 6px; border-radius: 5px; background: #232326; color: #e4e4e7; cursor: pointer;
        font: 11px/18px system-ui, sans-serif; text-transform: none; letter-spacing: 0;
    }
    .panel .swatches { display: flex; flex-wrap: wrap; gap: 5px; }
    .panel button.swatch-pick {
        min-width: 0; width: 20px; height: 20px; padding: 0; border-radius: 5px; border: 1px solid #52525b;
    }
    .panel button.swatch-pick:hover { outline: 2px solid #3b82f6; outline-offset: 1px; }
    .panel .fonts { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
    .panel button.font-pick {
        height: 24px; min-width: 0; padding: 0 8px; border-radius: 5px; background: #232326; color: #e4e4e7; font-size: 13px;
    }
    .panel button.font-pick:hover { background: #2563eb; color: #fff; }
    .panel .contrast .sample.image { background: linear-gradient(135deg, #3f2a1a, #a07850 55%, #1c1917); }
    .panel .contrast .note { color: #a1a1aa; }
    .panel .contrast button.measure {
        height: 20px; min-width: 0; padding: 0 8px; border-radius: 5px; background: #232326; color: #e4e4e7;
        font: 11px/20px system-ui, sans-serif;
    }
    .panel .contrast button.measure:hover { background: #2563eb; color: #fff; }
    .panel .contrast .pass { color: #4ade80; }
    .panel .contrast .fail { color: #f87171; }
    .panel details.all { padding: 6px 12px 8px; border-bottom: 1px solid #2e2e33; }
    .panel summary {
        cursor: pointer; font: 600 11px/1.4 system-ui, sans-serif; color: #a1a1aa; text-transform: uppercase;
        letter-spacing: .04em; padding: 2px 0;
    }
    .panel input.search {
        all: unset; box-sizing: border-box; width: 100%; height: 26px; margin: 6px 0; padding: 0 8px;
        border-radius: 6px; background: #232326; color: #f4f4f5; font: 12px system-ui, sans-serif;
    }
    .panel input.search:focus { outline: 1px solid #3b82f6; }
    .panel .more { margin: 6px 0 2px; color: #71717a; }
    .panel h3 .copy {
        height: 22px; min-width: 0; padding: 0 8px; font: 600 11px system-ui, sans-serif; text-transform: none;
        letter-spacing: 0; background: #2563eb; color: #fff; border-radius: 5px;
    }
    .panel .change {
        display: flex; flex-direction: column; align-items: stretch; justify-content: flex-start; gap: 3px;
        width: 100%; height: auto; padding: 6px 8px; margin-bottom: 4px; text-align: left; background: #1f1f23;
    }
    .panel .change:disabled { opacity: .5; }
    .panel .change .who { color: #e4e4e7; font-size: 11px; word-break: break-all; }
    .panel .change code {
        white-space: pre-wrap; word-break: break-all; color: #a1a1aa; font: 11px/1.4 ui-monospace, Menlo, monospace;
    }
`;
