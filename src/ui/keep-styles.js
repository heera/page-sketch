/**
 * Styles for the Keep card, the kept-look chip and its panel (inside the toolbar's shadow root).
 */
export const KEEP_STYLES = `
    .kept-chip {
        position: absolute; left: 12px; bottom: calc(100% + 6px); display: inline-flex; align-items: center; gap: 6px;
        height: 24px; min-width: 0; padding: 0 10px 0 8px; border-radius: 999px; background: #18181b; color: #d4d4d8;
        border: 1px solid #3f3f46; box-shadow: 0 6px 16px rgba(0, 0, 0, .3); font-size: 11.5px;
    }
    .kept-chip[hidden] { display: none; }
    .kept-chip:hover { background: #27272a; color: #fff; }
    .kept-chip .dot { width: 7px; height: 7px; border-radius: 50%; background: #22c55e; box-shadow: 0 0 0 3px rgba(34, 197, 94, .18); }
    .kept-chip.paused .dot { background: #a1a1aa; box-shadow: none; }
    .keep-card {
        position: absolute; bottom: calc(100% + 10px); left: 50%; transform: translateX(-50%); width: 460px; max-width: calc(100vw - 24px);
        padding: 18px 18px 14px; border-radius: 14px; background: #18181b; border: 1px solid #3f3f46;
        box-shadow: 0 18px 44px rgba(0, 0, 0, .45); color: #d4d4d8; z-index: 3; user-select: none;
    }
    .keep-card .x { position: absolute; top: 8px; right: 8px; min-width: 26px; height: 26px; font-size: 16px; color: #a1a1aa; }
    .keep-card h2 { margin: 0 26px 4px 0; font-size: 15px; line-height: 1.3; color: #fff; display: flex; align-items: center; gap: 8px; }
    .keep-card .lead { margin: 0 0 12px; color: #a1a1aa; }
    .keep-card .rows { list-style: none; margin: 0 0 12px; padding: 4px; max-height: min(40vh, 300px); overflow-y: auto; border: 1px solid #2c2c31; border-radius: 10px; background: #111113; }
    .keep-card .rows li { display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-radius: 7px; }
    .keep-card .rows li:hover { background: #1f1f23; }
    .keep-card .rows label { display: flex; align-items: flex-start; gap: 10px; flex: 1; min-width: 0; cursor: pointer; }
    .keep-card .rows input { margin: 2px 0 0; accent-color: #2563eb; width: 15px; height: 15px; flex: none; cursor: pointer; }
    .keep-card .what { display: flex; flex-direction: column; min-width: 0; flex: 1; }
    .keep-card .what b { font-weight: 600; color: #f4f4f5; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .keep-card .what small { color: #a1a1aa; font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .keep-card .tags { display: flex; gap: 4px; flex: none; }
    .keep-card .ktag { padding: 1px 7px; border-radius: 999px; background: #27272a; color: #a1a1aa; font-size: 10.5px; white-space: nowrap; }
    .keep-card .ktag.missing { background: #422006; color: #fbbf24; }
    .keep-card .remove { min-width: 26px; height: 26px; padding: 0; color: #a1a1aa; font-size: 15px; flex: none; }
    .keep-card .remove:hover { background: #3f1d1d; color: #fca5a5; }
    .keep-card .scope { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
    .keep-card .scope > span { color: #a1a1aa; margin-right: 2px; }
    .keep-card .pill { position: relative; display: inline-flex; align-items: center; height: 28px; padding: 0 12px; border-radius: 999px; border: 1px solid #3f3f46; cursor: pointer; color: #d4d4d8; }
    .keep-card .pill:has(input:checked) { background: #1e3a8a; border-color: #2563eb; color: #fff; }
    .keep-card .pill input { position: absolute; opacity: 0; pointer-events: none; }
    .keep-card .pill:has(input:focus-visible) { outline: 2px solid #3b82f6; }
    .keep-card .fine { margin: 0 0 10px; color: #71717a; font-size: 11.5px; }
    .keep-card .fine b { color: #a1a1aa; font-weight: 600; }
    .keep-card .actions { display: flex; align-items: center; gap: 6px; }
    .keep-card .actions .grow { flex: 1; }
    .keep-card .ok { background: #2563eb; color: #fff; padding: 0 16px; font-weight: 600; }
    .keep-card .ok:hover { background: #1d4ed8; }
    .keep-card .ok:disabled { background: #27272a; color: #71717a; opacity: 1; }
    .keep-card .ghost { border: 1px solid #3f3f46; }
    .keep-card .danger { color: #fca5a5; }
    .keep-card .danger:hover { background: #3f1d1d; color: #fecaca; }
    .keep-card .state { font-size: 10.5px; font-weight: 600; padding: 2px 8px; border-radius: 999px; background: #14532d; color: #86efac; }
    .keep-card .state.paused { background: #27272a; color: #a1a1aa; }
    .keep-card .warn { display: flex; align-items: center; gap: 8px; margin: 0 0 10px; padding: 8px 10px; border-radius: 9px; background: #2a1f05; color: #fcd34d; border: 1px solid #4d3a0a; }
    .keep-card .warn[hidden] { display: none; }
    .keep-card .warn span { flex: 1; }
    .keep-card .warn button { color: #fde68a; border: 1px solid #6b5212; height: 26px; }
    .keep-card .confirm { margin-top: 10px; padding: 10px; border-radius: 9px; background: #1f1416; border: 1px solid #4c1d1d; color: #fecaca; }
    .keep-card .confirm[hidden] { display: none; }
    .keep-card .confirm p { margin: 0 0 8px; }
    .keep-card .confirm .danger { background: #b91c1c; color: #fff; font-weight: 600; padding: 0 14px; }
    .keep-card .confirm .danger:hover { background: #991b1b; }
    .keep-card .empty { margin: 4px 0 14px; padding: 14px; border-radius: 10px; background: #111113; border: 1px dashed #3f3f46; color: #a1a1aa; }
    .keep-card .empty b { color: #e4e4e7; }
    .kept-outline {
        position: fixed; pointer-events: none; border: 2px solid #22c55e; border-radius: 4px;
        background: rgba(34, 197, 94, .08); box-shadow: 0 0 0 4px rgba(34, 197, 94, .18); display: none;
    }
    .kept-outline.show { display: block; }
`;
