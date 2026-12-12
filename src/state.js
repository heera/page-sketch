/**
 * The one shared, mutable state of the tool.
 */
export const state = {
    active: true,
    mode: 'move',
    cutShape: 'rect',
    pendingCut: null,
    color: '#e5484d',
    autoLabel: true,
    frozen: false,
    editingElement: null,
    deepest: null,
    crumbsFor: null,
    freezeTimer: 0,
    minimized: false,
    modeBeforeMinimize: 'move',
    hovered: null,
    selected: null,
    pressedComponent: null,
    drag: null,
    draft: null,
    undo: [],
    frame: 0,
};
