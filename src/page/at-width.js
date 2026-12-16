/**
 * Changes made at one screen width (the screen sizes panel in edit mode).
 *
 * An override keeps its normal fields (every size) plus `at`: per width, only
 * what differs there, e.g. `at[390] = { styles: { 'font-size': '15px' } }`.
 * It applies when the page is that wide or narrower (`@media (max-width: 390px)`),
 * so a narrower width wins over a wider one.
 */

/**
 * The look fields that CSS can switch per width; text, images and cuts are the same at every size.
 */
export const AT_FIELDS = ['width', 'height', 'translate', 'hidden', 'flexFixed', 'inlineBlock'];

/**
 * The widths an override has changes for, widest first (the order their CSS is written in).
 */
export function widthsOf(override) {
    return Object.keys(override.at ?? {})
        .map(Number)
        .sort((a, b) => b - a);
}

export function hasAt(override) {
    return widthsOf(override).some((width) => !isEmptyAt(override.at[width]));
}

/**
 * How the override looks on a screen `viewWidth` px wide: its normal fields with
 * every width at or above `viewWidth` laid over them, widest first.
 */
export function mergedAt(override, viewWidth) {
    const merged = {
        ...override,
        styles: { ...override.styles },
        states: copyStates(override.states),
        originalStyles: { ...override.originalStyles },
    };

    delete merged.at;

    for (const width of widthsOf(override).filter((item) => item >= viewWidth)) {
        layOver(merged, override.at[width]);
    }

    return merged;
}

function layOver(target, at) {
    for (const field of AT_FIELDS) {
        if (field in at) {
            target[field] = copy(at[field]);
        }
    }

    Object.assign(target.styles, at.styles ?? {});
    Object.assign(target.originalStyles, at.originalStyles ?? {});

    for (const [name, styles] of Object.entries(at.states ?? {})) {
        target.states[name] = { ...target.states[name], ...styles };
    }
}

/**
 * A saved sketch as the screen sizes frame shows it at `viewWidth`: plain
 * overrides with the per-width changes already in them, so the frame edits
 * them like any other.
 */
export function flattenSketch(sketch, viewWidth) {
    return {
        ...sketch,
        overrides: sketch.overrides.map((override) => mergedAt(override, viewWidth)),
        insertions: (sketch.insertions ?? []).filter((item) => showsAt(item, viewWidth)),
    };
}

/**
 * An added element shows everywhere, or (added in the panel) at its width and narrower.
 */
function showsAt(insertion, viewWidth) {
    return !insertion.onlyAt || viewWidth <= insertion.onlyAt;
}

/**
 * Takes the frame's edited sketch (made from flattenSketch(sketch, width))
 * and returns `sketch` with the differences stored at `width`. Text, images,
 * cuts and added elements change for every size. `refused` lists what could
 * not be done at one width (a value set for every size cannot be unset there).
 */
export function applyFrameSketch(sketch, frameSketch, width) {
    const shown = new Map(flattenSketch(sketch, width).overrides.map((override) => [override.id, override]));
    const own = new Map(sketch.overrides.map((override) => [override.id, structuredClone(override)]));
    const refused = [];
    let everySize = false;
    let fellBack = false;

    for (const edited of frameSketch.overrides) {
        const before = shown.get(edited.id);
        let override = own.get(edited.id);

        // New in the frame: only its look at this width, nothing for the full page.
        if (!override) {
            override = {
                ...structuredClone(edited),
                translate: null,
                width: null,
                height: null,
                hidden: false,
                flexFixed: false,
                inlineBlock: false,
                styles: {},
                states: {},
                originalStyles: {},
                originalStates: {},
                at: {},
            };
            own.set(edited.id, override);
        }

        const at = (override.at ??= {})[width] ?? {};
        const was = before ?? { ...override, translate: null, width: null, height: null, hidden: false, flexFixed: false, inlineBlock: false, styles: {}, states: {} };

        for (const field of AT_FIELDS) {
            if (same(edited[field], was[field])) {
                continue;
            }

            const cleared = edited[field] === null || edited[field] === false;

            // Reset at this width: back to how wider screens have it. A value from wider
            // screens cannot be taken away here (CSS has no "the page's own value").
            if (cleared && field in at) {
                delete at[field];
                fellBack ||= !same(mergedAt({ ...override, at: { ...override.at, [width]: at } }, width)[field], edited[field]);
            } else if (cleared && (field === 'width' || field === 'height' || field === 'translate')) {
                refused.push(field);
            } else {
                at[field] = copy(edited[field]);
            }
        }

        diffStyles(edited.styles, was.styles, (at.styles ??= {}), (at.originalStyles ??= {}), edited.originalStyles, refused);

        for (const name of new Set([...Object.keys(edited.states ?? {}), ...Object.keys(was.states ?? {})])) {
            const states = (at.states ??= {});

            diffStyles(edited.states?.[name] ?? {}, was.states?.[name] ?? {}, (states[name] ??= {}), {}, {}, refused);

            if (!Object.keys(states[name]).length) {
                delete states[name];
            }
        }

        // The same at every size: text, a replaced picture, cuts.
        for (const field of ['text', 'originalText', 'image', 'cuts']) {
            if (!same(edited[field], was[field])) {
                override[field] = copy(edited[field]);
                everySize = true;
            }
        }

        tidyAt(at);

        if (isEmptyAt(at)) {
            delete override.at[width];
        } else {
            override.at[width] = at;
        }
    }

    const added = mergeInsertions(sketch.insertions ?? [], frameSketch.insertions ?? [], width);

    return {
        sketch: {
            ...sketch,
            overrides: [...own.values()],
            insertions: added.insertions,
        },
        everySize: everySize || added.everySize,
        refused: [...new Set(refused)],
        // The frame shows something the result does not: send it the result again.
        resend: fellBack || refused.length > 0,
    };
}

/**
 * The frame's added elements back into the whole list, by key: the frame only
 * had those that show at its width, so the others stay as they are. One added
 * for every size and changed or deleted in the frame changes for every size;
 * those added in the panel (onlyAt) are the frame's own.
 */
function mergeInsertions(tab, frame, width) {
    const fromFrame = new Map(frame.map((item) => [item.key, item]));
    const known = new Set(tab.map((item) => item.key));
    const insertions = [];
    let everySize = false;

    for (const item of tab) {
        if (!showsAt(item, width)) {
            insertions.push(item);
            continue;
        }

        const edited = fromFrame.get(item.key);

        everySize ||= !item.onlyAt && !same(edited, item);

        if (edited) {
            insertions.push(edited);
        }
    }

    for (const item of frame) {
        if (!known.has(item.key)) {
            insertions.push(item);
            everySize ||= !item.onlyAt;
        }
    }

    return { insertions, everySize };
}

/**
 * A property changed in the frame becomes a per-width value; one taken away
 * there is dropped from this width, or refused when it comes from elsewhere.
 */
function diffStyles(edited, was, target, originals, editedOriginals, refused) {
    for (const [property, value] of Object.entries(edited)) {
        if (was[property] !== value) {
            target[property] = value;

            if (editedOriginals?.[property] !== undefined) {
                originals[property] ??= editedOriginals[property];
            }
        }
    }

    for (const property of Object.keys(was)) {
        if (property in edited) {
            continue;
        }

        if (property in target) {
            delete target[property];
            delete originals[property];
        } else {
            refused.push(property);
        }
    }
}

function tidyAt(at) {
    for (const key of ['styles', 'states', 'originalStyles']) {
        if (at[key] && !Object.keys(at[key]).length) {
            delete at[key];
        }
    }
}

function isEmptyAt(at) {
    return !at || !Object.keys(at).some((key) => key !== 'originalStyles');
}

function copyStates(states = {}) {
    return Object.fromEntries(Object.entries(states).map(([name, styles]) => [name, { ...styles }]));
}

function copy(value) {
    return value && typeof value === 'object' ? structuredClone(value) : value;
}

function same(a, b) {
    return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}
