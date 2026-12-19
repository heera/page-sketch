/**
 * Styles for the toolbar, menus and outlines (inside its shadow root).
 */
export const TOOLBAR_STYLES = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .bar {
        position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); pointer-events: auto;
        display: flex; flex-direction: column; align-items: stretch; gap: 0;
        /* One row; in a narrow window (half a laptop screen) the buttons wrap, so none is out of reach. */
        width: max-content; max-width: calc(100% - 16px);
        background: #18181b; color: #e4e4e7; border: 1px solid #3f3f46; border-radius: 12px;
        box-shadow: 0 10px 30px rgba(0, 0, 0, .35), 0 0 0 1px rgba(255, 255, 255, .04) inset;
        font: 12px/1.35 system-ui, -apple-system, sans-serif; user-select: none;
    }
    .bar.minimized { display: none; }
    .bar.comparing .tools > :not(.compare):not(.grip):not(.divider) { opacity: .3; pointer-events: none; }
    .bar.comparing .status { display: none; }
    .compare-badge {
        position: fixed; top: 14px; left: 50%; transform: translateX(-50%); display: none;
        padding: 7px 14px; border-radius: 999px; background: #18181b; color: #e4e4e7; border: 1px solid #3f3f46;
        box-shadow: 0 6px 20px rgba(0, 0, 0, .3); font: 12px/1.35 system-ui, -apple-system, sans-serif;
        white-space: nowrap; pointer-events: none;
    }
    .compare-badge b { color: #fff; font-weight: 600; }
    .compare-badge.show { display: block; }
    .tools { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 2px; padding: 5px; }
    .divider { width: 1px; height: 20px; margin: 0 5px; background: #3f3f46; }
    button {
        all: unset; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        min-width: 30px; height: 30px; padding: 0 7px; border-radius: 7px; cursor: pointer; color: #d4d4d8;
        box-sizing: border-box;
    }
    button:hover { background: #27272a; color: #fff; }
    button:focus-visible { outline: 2px solid #3b82f6; }
    button.on { background: #2563eb; color: #fff; }
    button:disabled { opacity: .35; cursor: default; background: none; }
    [hidden] { display: none !important; }
    button.freeze.on { background: #0284c7; }
    svg.icon {
        width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.8;
        stroke-linecap: round; stroke-linejoin: round;
    }
    .grip { cursor: grab; color: #71717a; min-width: 20px; padding: 0; }
    .grip svg.icon { fill: currentColor; stroke: none; }
    .swatch {
        position: relative; width: 30px; height: 30px; border-radius: 7px; display: inline-flex;
        align-items: center; justify-content: center; cursor: pointer;
    }
    .swatch:hover { background: #27272a; }
    .swatch .palette { width: 20px; height: 20px; }
    .swatch .palette .outline { fill: none; stroke: #d4d4d8; stroke-width: 1.6; stroke-linejoin: round; }
    .swatch .palette circle { fill: #71717a; }
    .swatch .palette .dot { stroke: #18181b; stroke-width: .8; }
    /* Exactly the swatch's box: a colour input is 50px wide by itself and would cover half of Undo. */
    .swatch input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; opacity: 0; cursor: pointer; }
    .count { font-size: 11px; color: #a1a1aa; }
    .status {
        display: flex; flex-direction: column; gap: 5px; padding: 0 10px 8px; color: #a1a1aa;
        /* The button row sets the toolbar's width; a long path bar scrolls inside it instead of stretching it. */
        width: 0; min-width: 100%; box-sizing: border-box;
    }
    .status:empty { display: none; }
    /* A thin line between the rows: buttons, path bar, hint (and any notice or options shown). */
    .status { gap: 7px; }
    .status > :not([hidden], :empty) { border-top: 1px solid #2c2c31; padding-top: 7px; }
    .crumbs { position: relative; display: flex; align-items: center; gap: 2px; overflow-x: auto; scrollbar-width: none; }
    /* Names keep their full width; the bar scrolls instead of squeezing them into each other. */
    .crumbs > * { flex: none; }
    .crumbs button {
        height: 22px; min-width: 0; padding: 0 6px; font: 11px/1 ui-monospace, Menlo, monospace;
        color: #a1a1aa; background: #232326; border-radius: 5px; white-space: nowrap;
    }
    .crumbs button.on { background: #2563eb; color: #fff; }
    .crumbs .sep { color: #52525b; }
    .menu {
        position: absolute; bottom: calc(100% + 8px); right: 0; display: none; min-width: 230px; padding: 5px;
        max-width: calc(100vw - 16px); max-height: calc(100vh - 150px); overflow-y: auto;
        background: #18181b; border: 1px solid #3f3f46; border-radius: 10px;
        box-shadow: 0 10px 30px rgba(0, 0, 0, .35);
    }
    .menu.open { display: block; }
    .menu button { display: flex; justify-content: flex-start; width: 100%; height: 32px; padding: 0 10px; }
    .menu button small { display: block; margin-top: 1px; font-size: 11px; color: #a1a1aa; white-space: normal; }
    .menu button:has(small) { flex-direction: column; align-items: flex-start; justify-content: center; height: auto; padding: 7px 10px; gap: 0; }
    .export-menu { width: 300px; }
    .export-menu .tip { margin: 6px 8px 4px; color: #71717a; }
    .menu button .check { margin-left: auto; color: #60a5fa; visibility: hidden; }
    .menu button.checked .check { visibility: visible; }
    .menu hr { border: 0; border-top: 1px solid #3f3f46; margin: 4px 2px; }
    .menu .menu-title { margin: 6px 10px 2px; font-weight: 600; color: #e4e4e7; }
    .menu .menu-title span { font-weight: 400; color: #71717a; }
    .menu button.stress-mode { display: grid; grid-template-columns: 1fr auto; align-items: center; }
    .menu button.stress-mode small { grid-column: 1 / -1; }
    .menu.help { width: 400px; max-height: min(70vh, 560px); overflow-y: auto; padding: 10px 14px; color: #d4d4d8; }
    .menu.help h3 { margin: 6px 0 6px; font-size: 12px; font-weight: 600; color: #fff; text-transform: none; }
    .menu.help h3 + table { margin-bottom: 8px; }
    .menu.help .welcome-again { height: 28px; margin-top: 6px; color: #93c5fd; }
    .steps { margin: 0 0 8px; padding-left: 18px; display: grid; gap: 5px; }
    .steps li { padding-left: 2px; }
    .steps strong { color: #fff; margin-right: 3px; }
    .privacy { margin: 0 0 8px; padding: 7px 9px; border-radius: 7px; background: #1e293b; color: #cbd5e1; }
    .tip-pop {
        position: absolute; bottom: calc(100% + 8px); transform: translateX(-50%); width: max-content; max-width: 280px;
        padding: 7px 10px; border-radius: 8px; background: #0b0b0d; border: 1px solid #3f3f46; color: #d4d4d8;
        box-shadow: 0 8px 20px rgba(0, 0, 0, .35); pointer-events: none; display: none; z-index: 2;
    }
    .tip-pop.show { display: block; }
    .tip-pop strong { color: #fff; font-weight: 600; }
    .tip-pop kbd { margin-left: 6px; }
    .tip-pop span { display: block; margin-top: 3px; color: #a1a1aa; }
    .welcome {
        position: absolute; bottom: calc(100% + 10px); left: 50%; transform: translateX(-50%); width: 440px; max-width: calc(100vw - 16px);
        padding: 16px 18px 14px; border-radius: 12px; background: #18181b; border: 1px solid #3f3f46;
        box-shadow: 0 16px 40px rgba(0, 0, 0, .45); color: #d4d4d8; z-index: 3;
    }
    .welcome h2 { margin: 0 0 4px; font-size: 15px; color: #fff; }
    .welcome > p { margin: 0 0 10px; color: #a1a1aa; }
    .welcome .actions { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: #a1a1aa; }
    .welcome .actions { justify-content: flex-end; margin-top: 12px; }
    .welcome .demo { display: inline-flex; align-items: center; height: 30px; padding: 0 14px; border: 1px solid #52525b; border-radius: 7px; color: #fff; text-decoration: none; }
    .welcome .demo:hover { background: #27272a; }
    .welcome [hidden] { display: none; }
    .welcome > .after { margin: 10px 0 0; }
    .welcome .ok { background: #2563eb; color: #fff; padding: 0 16px; }
    .welcome .ok:hover { background: #1d4ed8; }
    .help table { border-collapse: collapse; width: 100%; }
    .help td { padding: 3px 0; vertical-align: top; }
    .help td:first-child { padding-right: 12px; white-space: nowrap; }
    kbd {
        font: 11px ui-monospace, Menlo, monospace; padding: 1px 5px; border: 1px solid #52525b;
        border-radius: 4px; color: #fff;
    }
    .toast {
        position: absolute; bottom: calc(100% + 8px); left: 50%; transform: translateX(-50%);
        padding: 6px 12px; border-radius: 8px; background: #2563eb; color: #fff; white-space: nowrap;
        display: none;
    }
    .toast.show { display: block; }
    .bubble {
        position: fixed; right: 18px; bottom: 18px; width: 44px; height: 44px; border-radius: 50%;
        display: none; pointer-events: auto; background: #18181b; color: #fff; border: 1px solid #3f3f46;
        box-shadow: 0 8px 24px rgba(0, 0, 0, .35); cursor: pointer; touch-action: none;
    }
    .bubble.show { display: inline-flex; }
    .bubble .dot {
        position: absolute; top: 3px; right: 3px; width: 9px; height: 9px; border-radius: 50%;
        background: #38bdf8; display: none;
    }
    .bubble.frozen .dot { display: block; }
    .box { position: fixed; pointer-events: none; display: none; }
    /* Recording (share/record.js): the red stop button at the start of the toolbar. */
    .rec {
        display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 10px; margin-right: 4px;
        border-radius: 8px; color: #fff; background: #dc2626; font: 600 12px/1 system-ui, sans-serif; white-space: nowrap;
    }
    .rec-dot { width: 8px; height: 8px; border-radius: 50%; background: #fff; animation: rec-blink 1s steps(2) infinite; }
    @keyframes rec-blink { 50% { opacity: .3; } }
    /* Screen sizes (ui/screen-sizes.js): a floating panel, moved by its top bar. */
    .screens {
        position: fixed; left: 12px; top: 12px; z-index: 1; display: flex; flex-direction: column;
        padding: 0 12px 10px; pointer-events: auto; background: #18181b; color: #e4e4e7;
        border: 1px solid #3f3f46; border-radius: 12px; box-shadow: 0 10px 30px rgba(0, 0, 0, .35); font: 12px/1.4 system-ui, sans-serif;
    }
    .screens header { cursor: move; user-select: none; }
    .screens[hidden] { display: none; }
    /* The toolbar (and its menus) stays above the panel. */
    .bar { z-index: 2; }
    .screens header { display: flex; align-items: center; gap: 4px; padding: 8px 0; flex-wrap: wrap; }
    .screens header button { height: 26px; padding: 0 8px; border-radius: 6px; color: #e4e4e7; background: #27272a; }
    .screens header button { display: inline-flex; align-items: center; justify-content: center; }
    .screens header button svg { width: 16px; height: 16px; }
    .screens header button.on { background: #2563eb; color: #fff; }
    .screens header .edit { font-weight: 600; }
    .screens header button:disabled { opacity: .35; }
    .screens select {
        height: 26px; flex: 1 1 150px; min-width: 0; max-width: 220px; padding: 0 6px; color: #e4e4e7; background: #27272a;
        border: 1px solid #3f3f46; border-radius: 6px; font: inherit;
    }
    .screens .custom { display: inline-flex; align-items: center; gap: 4px; color: #a1a1aa; }
    .screens input { width: 62px; height: 24px; padding: 0 6px; color: #e4e4e7; background: #27272a; border: 1px solid #3f3f46; border-radius: 6px; font: inherit; }
    .screens .scale { color: #a1a1aa; }
    .screens .close { margin-left: auto; }
    .screens .stage { position: relative; flex: none; overflow: hidden; background: #fff; border-radius: 6px; }
    .screens iframe { display: block; border: 0; background: #fff; transform-origin: 0 0; }
    /* A picture of the frame for the share file (width-shots.js): nothing of ours over it. */
    :host([data-capturing-frame]) * { visibility: hidden !important; }
    :host([data-capturing-frame]) .screens iframe { visibility: visible !important; }
    .screens .message {
        position: absolute; inset: 0; margin: 0; padding: 24px; display: flex; align-items: center; text-align: center;
        background: #18181b; color: #e4e4e7; font-size: 13px;
    }
    .screens .message[hidden] { display: none; }
    .screens .note { margin: 8px 0 0; color: #71717a; }
    .guide { position: fixed; pointer-events: none; background: #e5484d; }
    .guide.drop { background: #2563eb; border-radius: 2px; box-shadow: 0 0 0 2px rgba(37, 99, 235, .25); }
    .guide-label {
        position: fixed; pointer-events: none; transform: translate(-50%, -50%); padding: 2px 5px;
        border-radius: 4px; background: #e5484d; color: #fff; font: 600 10px/1.2 system-ui, -apple-system, sans-serif;
    }
    .box.hover { outline: 1px dashed #3b82f6; background: rgba(59, 130, 246, .06); }
    .box.sel { outline: 2px solid #3b82f6; }
    .box.sel.in-state { outline: 1px dashed #60a5fa; outline-offset: 5px; }
    /* A wrapped inline element: frame each line piece, not the box around them. */
    .box.split { outline: none; background: none; }
    .box .lines { display: none; }
    .box.split .lines { display: block; }
    .box .line { position: absolute; }
    .box.hover .line { outline: 1px dashed #3b82f6; background: rgba(59, 130, 246, .06); }
    .box.sel .line { outline: 2px solid #3b82f6; }
    .box.sel.in-state .line { outline: 1px dashed #60a5fa; outline-offset: 5px; }
    .handle {
        position: absolute; display: none; width: 10px; height: 10px;
        background: #fff; border: 2px solid #3b82f6; border-radius: 2px; pointer-events: auto;
    }
    .sel.resizable .handle { display: block; z-index: 1; }
    /* Above the top row of handles, so it never covers one. */
    .sel.resizable .tag { top: -38px; }
    /* Fully outside the edges, so a tiny element is never covered by its own handles. */
    .handle[data-dir="n"] { top: -14px; left: calc(50% - 5px); cursor: ns-resize; }
    .handle[data-dir="e"] { right: -14px; top: calc(50% - 5px); cursor: ew-resize; }
    .handle[data-dir="s"] { bottom: -14px; left: calc(50% - 5px); cursor: ns-resize; }
    .handle[data-dir="w"] { left: -14px; top: calc(50% - 5px); cursor: ew-resize; }
    .handle[data-dir="ne"] { right: -14px; top: -14px; cursor: nesw-resize; }
    .handle[data-dir="se"] { right: -14px; bottom: -14px; cursor: nwse-resize; }
    .handle[data-dir="sw"] { left: -14px; bottom: -14px; cursor: nesw-resize; }
    .handle[data-dir="nw"] { left: -14px; top: -14px; cursor: nwse-resize; }
    .tag {
        position: absolute; top: -20px; left: -2px; padding: 3px 5px; border-radius: 3px; white-space: nowrap;
        background: #2563eb; color: #fff; font: 10px/1 ui-monospace, Menlo, monospace;
    }
    .notice {
        display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 10px; border-radius: 8px;
        background: #1e293b; color: #e2e8f0;
    }
    .notice[hidden] { display: none; }
    .notice-text { flex: 1; }
    .notice button { height: 24px; min-width: 24px; padding: 0 8px; font-size: 12px; }
    .notice .notice-action { background: #2563eb; color: #fff; }
    /* The active tool's choices, in a small popup over its button (placeToolPop). */
    .tool-pop {
        position: absolute; bottom: calc(100% + 8px); display: flex; gap: 2px; padding: 4px;
        background: #18181b; border: 1px solid #3f3f46; border-radius: 10px; box-shadow: 0 8px 24px rgba(0, 0, 0, .35);
    }
    .tool-pop.below { bottom: auto; top: calc(100% + 8px); }
    .tool-pop[hidden], .bar:has(.menu.open) .tool-pop { display: none; }
    .options { display: flex; gap: 2px; }
    .options[hidden] { display: none; }
    .options button.on { background: #2563eb; color: #fff; }
    .add-menu { width: 280px; }
    .add-menu .where { display: flex; align-items: center; gap: 2px; padding: 2px 4px 6px; color: #a1a1aa; }
    .add-menu .where span { margin-right: 6px; }
    .add-menu .where button { width: auto; height: 26px; padding: 0 8px; background: #232326; }
    .add-menu .where button.on { background: #2563eb; color: #fff; }
    .add-menu .presets { display: grid; grid-template-columns: 1fr 1fr; }
    .add-menu .duplicate kbd { margin-left: auto; }
    .add-menu textarea {
        all: unset; box-sizing: border-box; display: block; width: 100%; height: 64px; margin: 4px 0; padding: 6px 8px;
        border-radius: 6px; background: #232326; color: #f4f4f5; font: 11px/1.4 ui-monospace, Menlo, monospace;
        white-space: pre-wrap; overflow: auto; user-select: text;
    }
    .add-menu textarea:focus { outline: 1px solid #3b82f6; }
    .add-menu .add-html { justify-content: center; background: #2563eb; color: #fff; }
    .add-menu .tip { margin: 6px 4px 2px; color: #71717a; }
    .capturing .panel, .capturing .bar, .capturing .box, .capturing .bubble { visibility: hidden !important; }
`;
