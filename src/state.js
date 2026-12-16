/**
 * The one shared, mutable state of the tool.
 */
export const state = {
    active: true,
    mode: 'move',
    cutShape: 'rect',
    // Shape of the next blur box: rect, ellipse or lasso (draw/blur.js).
    blurShape: 'rect',
    pendingCut: null,
    color: '#e5484d',
    autoLabel: true,
    frozen: false,
    // Showing the page as it was (page/compare.js).
    comparing: false,
    editingElement: null,
    deepest: null,
    crumbsFor: null,
    freezeTimer: 0,
    minimized: false,
    modeBeforeMinimize: 'move',
    hovered: null,
    selected: null,
    // A finished drawing picked in Select mode (see draw/shape-select.js).
    selectedShape: null,
    pressedComponent: null,
    drag: null,
    draft: null,
    undo: [],
    // Whole-sketch snapshots to go forward to again after an undo (see history.js).
    redo: [],
    lineWidth: 3,
    frame: 0,
    // The screen sizes panel is open (ui/screen-sizes.js).
    screenSizes: false,
    // Running inside that panel's frame: no toolbar, never saves (main.js startPreview).
    preview: false,
    // Editing inside that frame at this width (px), changes go to the tab (main.js, at-width.js).
    editAt: null,
    // In the tab: the screen sizes frame is being edited, this page's own tool waits.
    frameEditing: false,
};
