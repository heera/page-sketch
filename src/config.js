/**
 * Constants: tools, icons, shortcuts, and what counts as a component.
 */
export const Z_TOOLBAR = '2147483647';

export const Z_LAYER = '2147483646';

export const SVG_NS = 'http://www.w3.org/2000/svg';

export const DRAW_MODES = new Set(['pen', 'arrow', 'box', 'circle', 'note', 'label', 'cut', 'blur']);

export const AUTO_LABEL_MODES = new Set(['arrow', 'box', 'circle']);

/**
 * Tools that draw a line, and the widths they offer (the middle one is the default).
 */
export const LINE_MODES = new Set(['pen', 'arrow', 'box', 'circle']);

export const LINE_WIDTHS = [
    { width: 2, label: 'Thin' },
    { width: 3, label: 'Normal' },
    { width: 6, label: 'Bold' },
];

/**
 * Toolbar icons: 24x24 stroke paths, drawn in the current text colour.
 */
export const ICONS = {
    move: '<path d="M5 3l14 7-6 2-2 6z"/>',
    browse: '<path d="M9 11V5a2 2 0 0 1 4 0v5m0-1a2 2 0 0 1 4 0v2m0-1a2 2 0 0 1 4 0v4a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3l-3-5a2 2 0 0 1 3-2l2 2"/>',
    text: '<path d="M5 7V5h14v2M12 5v14m-3 0h6"/>',
    pen: '<path d="M15 4l5 5L9 20H4v-5z"/>',
    arrow: '<path d="M5 19L19 5m-8 0h8v8"/>',
    box: '<rect x="4" y="6" width="16" height="12" rx="2"/>',
    blur: '<rect x="4" y="6" width="16" height="12" rx="2" stroke-dasharray="3 2"/><circle cx="9" cy="10" r="1"/><circle cx="13" cy="10" r="1"/><circle cx="9" cy="14" r="1"/><circle cx="13" cy="14" r="1"/><circle cx="17" cy="12" r="1"/>',
    circle: '<circle cx="12" cy="12" r="8"/>',
    note: '<path d="M4 5h16v11H10l-6 4z"/>',
    label: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
    erase: '<path d="M8 20h12M5 15l9-9 5 5-8 8H8z"/>',
    undo: '<path d="M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="M15 14l5-5-5-5M20 9H9a5 5 0 0 0 0 10h3"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    freeze: '<path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10M9 4l3 2 3-2M9 20l3-2 3 2"/>',
    export: '<path d="M12 3v12m-5-5l5 5 5-5M5 21h14"/>',
    styles: '<path d="M4 6h10m4 0h2M4 12h4m4 0h8M4 18h12m4 0h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    eyedropper: '<path d="M14 7l3 3M5 19l1-4 9-9 3 3-9 9zM16.5 4.5a2.1 2.1 0 0 1 3 3L18 9l-3-3z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
    add: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
    cut: '<circle cx="6" cy="7" r="3"/><circle cx="6" cy="17" r="3"/><path d="M8.5 8.5L20 18M8.5 15.5L20 6"/>',
    lasso: '<path d="M7 17c-3-1-4-4-3-7 2-5 12-6 15-2 2 3-1 7-6 7-2 0-4-.5-5-1m-1 1c-1 2 0 4 2 4"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    rotate: '<rect x="6" y="3" width="9" height="15" rx="1.5"/><path d="M18 9a6 6 0 0 1 2 5l-1.5-1.5M20 14l1.5-1.5"/>',
    screens: '<rect x="2" y="4" width="14" height="11" rx="1.5"/><path d="M5 19h8"/><rect x="17" y="8" width="5" height="11" rx="1"/>',
    compare: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 3v18"/><path d="M12 5h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7z" fill="currentColor" stroke="none" opacity=".45"/>',
    minimize: '<path d="M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    sketch: '<path d="M15 4l5 5L9 20H4v-5z"/><path d="M13 6l5 5"/>',
};

/**
 * Tools in toolbar order. `group` puts a divider before a new group.
 */
export const MODES = [
    {
        id: 'browse',
        label: 'Interact',
        key: 'b',
        group: 'page',
        hint: 'The page works normally. Open a menu or tooltip, then press F to freeze it.',
    },
    {
        id: 'move',
        label: 'Select',
        key: 'v',
        group: 'page',
        hint: 'Click to select · drag to move (Shift: reorder) · double-click to go inside or edit text · Alt: measure · path bar picks any piece',
    },
    { id: 'text', label: 'Edit text', key: 't', group: 'page', hint: 'Click any text and type' },
    {
        id: 'cut',
        label: 'Cut out',
        key: 'x',
        group: 'page',
        hint: 'Drag over a part of the page, then press Delete to cut it · Select an element first to cut only that · Esc cancels',
    },
    { id: 'pen', label: 'Pen', key: 'd', group: 'draw', hint: 'Draw freehand' },
    { id: 'arrow', label: 'Arrow', key: 'a', group: 'draw', hint: 'Drag to draw an arrow, then type its message' },
    { id: 'box', label: 'Rectangle', key: 'r', group: 'draw', hint: 'Drag to draw · Shift for a square' },
    { id: 'circle', label: 'Circle', key: 'c', group: 'draw', hint: 'Drag to draw · Shift for a circle' },
    { id: 'note', label: 'Note', key: 'n', group: 'draw', hint: 'Press on what you mean, drag to where the note goes' },
    { id: 'label', label: 'Text on drawing', key: 'l', group: 'draw', hint: 'Click a drawing to give it text, or empty space for free text' },
    { id: 'blur', label: 'Blur', key: 'k', group: 'draw', hint: 'Drag over private details: blurred on the page and in every picture · drag a blur to move it, resize it in Select (V) · K again switches the shape' },
    { id: 'erase', label: 'Eraser', key: 'e', group: 'draw', hint: 'Click a drawing or note to remove it' },
];

export const SHORTCUTS = [
    ['V', 'Select and move elements'],
    ['B', 'Interact with the page'],
    ['T', 'Edit text'],
    ['D A R C N L K E', 'Pen, arrow, rectangle, circle, note, text on drawing, blur, eraser'],
    ['V, click a drawing', 'Select it: drag to move, handles reshape, double-click or Enter writes its text, colour and width change it, Delete removes'],
    ['X', 'Cut: drag to mark a part, Delete cuts it, Esc cancels; X again switches shape'],
    ['F', 'Freeze menus and tooltips open'],
    ['S', 'Show or hide the styles panel'],
    ['Hold O', 'See the page as it was; let go to see your sketch again'],
    ['W', 'Screen sizes: your changes at phone, tablet or any width, next to the page; Edit there for that width and narrower'],
    ['⌘/Ctrl + D', 'Duplicate the selected element'],
    ['⌘/Ctrl + C, V', 'Copy the selected element; paste after the selection (or at the pointer)'],
    ['Drop / paste an image', 'Onto a picture (or a selected one): replaces it in the same box'],
    ['Double-click', 'Go inside the selection; on text, edit it'],
    ['Alt + click', 'Select the exact piece under the pointer'],
    ['U / I', 'Select the parent / go back inside'],
    ['Drag', 'Move; snaps to edges and centres nearby and shows the gaps (⌘/Ctrl held: no snapping)'],
    ['Alt + point', 'With an element selected: the distances to the one under the pointer, in px'],
    ['Shift + drag', 'Reorder: put it before or after another element (a blue line shows where)'],
    ['Arrows', 'Nudge 1 px (Shift: 10 px)'],
    ['Alt + arrows', 'Resize 1 px (Shift: 10 px)'],
    ['Handles', 'Resize from any side or corner (Shift on a corner keeps the shape); double-click one to reset'],
    ['Delete', 'Hide the selected element (added ones are removed)'],
    ['⌘/Ctrl + Z', 'Undo'],
    ['⌘/Ctrl + Shift + Z', 'Redo'],
    ['Esc', 'Deselect, finish typing'],
];

export const INTERACTIVE = 'a[href], button, input, select, textarea, summary, [role="button"], [role="link"], [role="tab"]';

export const COMPONENT_TAGS = new Set([
    'section',
    'article',
    'header',
    'footer',
    'nav',
    'aside',
    'form',
    'table',
    'figure',
    'li',
    'img',
    'picture',
    'video',
    'canvas',
    'iframe',
    'svg',
]);

/**
 * Pointer hover and movement: while a tool is on (not Interact), page scripts
 * never hear them, so no site opens previews or popups over what is being
 * edited (freeze.js holdHover). CSS :hover still shows.
 */
export const HOVER_EVENTS = new Set([
    'mouseover',
    'mouseout',
    'mouseenter',
    'mouseleave',
    'pointerover',
    'pointerout',
    'pointerenter',
    'pointerleave',
    'mousemove',
    'pointermove',
]);

export const FREEZE_BLOCKED = [
    'mouseover',
    'mouseout',
    'mouseenter',
    'mouseleave',
    'pointerover',
    'pointerout',
    'pointerenter',
    'pointerleave',
    'mousemove',
    'pointermove',
    'focus',
    'blur',
    'focusin',
    'focusout',
    'scroll',
    'resize',
];

export const ISOLATED = [
    'pointerdown',
    'pointerup',
    'mousedown',
    'mouseup',
    'click',
    'dblclick',
    'contextmenu',
    'focusin',
    'focusout',
    'keyup',
    'input',
];

export const FROZEN_STATES = /:(hover|focus-within|focus-visible|focus|active)(?![\w-])/g;

/**
 * Element states the styles panel can show and change. `pseudo` is the CSS
 * state; `attribute` is set on the element to force that look (freeze.js rewrites
 * the page's own state rules to it).
 */
export const ELEMENT_STATES = [
    { id: 'normal', label: 'Normal' },
    { id: 'hover', label: 'Hover', pseudo: ':hover', attribute: 'data-ps-hover', words: 'on hover' },
    { id: 'focus', label: 'Focus', pseudo: ':focus', attribute: 'data-ps-focus', words: 'on focus' },
    { id: 'active', label: 'Pressed', pseudo: ':active', attribute: 'data-ps-active', words: 'while pressed' },
];

export const ID_ATTRIBUTE = 'data-page-sketch';

/**
 * The practice page (demo/index.html), opened from the welcome card.
 */
export const DEMO_URL = 'https://heera.github.io/page-sketch/demo/';

/**
 * Marks elements we inserted or duplicated.
 */
export const ADDED_ATTRIBUTE = 'data-ps-added';

/**
 * Kept looks (src/keep/, decision 008): page elements a kept change applies to
 * carry the change ids (a space-separated list), elements a kept look added carry
 * their item id, and elements inside those their old sketch id (for their CSS).
 */
export const KEPT_ATTRIBUTE = 'data-ps-kept';
export const KEPT_ADDED_ATTRIBUTE = 'data-ps-kept-add';
export const KEPT_CHILD_ATTRIBUTE = 'data-ps-kept-child';

/**
 * Elements that are not the page's own (added by a sketch or a kept look): paths and
 * selectors never count them, so they find the same spot with or without them.
 */
export const ADDED_SELECTOR = `[${ADDED_ATTRIBUTE}], [${KEPT_ADDED_ATTRIBUTE}]`;

/**
 * On an element added in the screen sizes panel: the width it shows at and
 * below (hidden on wider screens, see overrides.js).
 */
export const ONLY_AT_ATTRIBUTE = 'data-ps-only-at';

/**
 * An added element's key (insert.js), so the screen sizes frame's copy is found by it.
 */
export const KEY_ATTRIBUTE = 'data-ps-key';

/**
 * Cut shapes; the Cut tool's hint row offers them as buttons.
 */
export const CUT_SHAPES = [
    { id: 'rect', label: 'Rectangle', icon: 'box' },
    { id: 'ellipse', label: 'Circle', icon: 'circle' },
    { id: 'lasso', label: 'Freehand', icon: 'lasso' },
];

/**
 * Styles panel sections. `kind` picks the input: text (default), color, or a list of options.
 */
export const STYLE_GROUPS = [
    {
        title: 'Size and spacing',
        properties: ['width', 'height', 'margin', 'padding'],
    },
    {
        title: 'Layout',
        properties: [
            ['display', ['block', 'inline', 'inline-block', 'flex', 'inline-flex', 'grid', 'none']],
            ['flex-direction', ['row', 'row-reverse', 'column', 'column-reverse']],
            ['justify-content', ['normal', 'flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly']],
            ['align-items', ['normal', 'stretch', 'flex-start', 'center', 'flex-end', 'baseline']],
            'gap',
            ['position', ['static', 'relative', 'absolute', 'fixed', 'sticky']],
        ],
    },
    {
        title: 'Text',
        properties: [
            'font-family',
            'font-size',
            ['font-weight', ['100', '200', '300', '400', '500', '600', '700', '800', '900']],
            'line-height',
            'letter-spacing',
            ['color', 'color'],
            ['text-align', ['start', 'left', 'center', 'right', 'justify']],
            ['text-transform', ['none', 'uppercase', 'lowercase', 'capitalize']],
        ],
    },
    {
        title: 'Background and border',
        properties: [
            ['background-color', 'color'],
            'border-width',
            ['border-style', ['none', 'solid', 'dashed', 'dotted', 'double']],
            ['border-color', 'color'],
            'border-radius',
            'box-shadow',
            'opacity',
        ],
    },
];

/**
 * Properties where a bare number means pixels (typing "12" gives 12px).
 */
export const LENGTH_PROPERTIES = new Set([
    'width',
    'height',
    'min-width',
    'min-height',
    'max-width',
    'max-height',
    'margin',
    'margin-top',
    'margin-right',
    'margin-bottom',
    'margin-left',
    'padding',
    'padding-top',
    'padding-right',
    'padding-bottom',
    'padding-left',
    'gap',
    'row-gap',
    'column-gap',
    'font-size',
    'letter-spacing',
    'border-width',
    'border-radius',
    'top',
    'right',
    'bottom',
    'left',
]);

/**
 * Ready-made elements for the Add menu. Neutral styles; text uses the page's fonts.
 */
export const INSERT_PRESETS = [
    { label: 'Heading', html: '<h2>New heading</h2>' },
    { label: 'Paragraph', html: '<p>New paragraph. Double-click to edit this text.</p>' },
    {
        label: 'Button',
        html:
            '<button type="button" style="padding: 8px 16px; border: 0; border-radius: 6px; background: #2563eb; '
            + 'color: #fff; font: inherit; cursor: pointer;">Button</button>',
    },
    { label: 'Link', html: '<a href="#">New link</a>' },
    {
        label: 'Input',
        html:
            '<input type="text" placeholder="Input" style="padding: 8px 10px; border: 1px solid #c4c4c4; '
            + 'border-radius: 6px; font: inherit;">',
    },
    {
        label: 'Badge',
        html:
            '<span style="display: inline-block; padding: 2px 8px; border-radius: 999px; background: #dbeafe; '
            + 'color: #1d4ed8; font-size: 12px;">Badge</span>',
    },
    {
        label: 'Image placeholder',
        html:
            '<div style="display: flex; align-items: center; justify-content: center; width: 240px; height: 140px; '
            + 'border-radius: 6px; background: #e5e7eb; color: #6b7280;">Image</div>',
    },
    {
        label: 'Box',
        html:
            '<div style="min-height: 60px; padding: 16px; border: 1px dashed #9ca3af; border-radius: 8px;">'
            + 'Box</div>',
    },
    { label: 'Divider', html: '<hr>' },
];

/**
 * Where the Add menu puts a new element, relative to the selection.
 */
export const INSERT_POSITIONS = [
    { id: 'after', label: 'After' },
    { id: 'before', label: 'Before' },
    { id: 'inside', label: 'Inside' },
    { id: 'float', label: 'Free' },
];
