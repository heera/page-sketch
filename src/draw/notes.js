/**
 * Notes: a text box with a line to the spot it points at.
 */
import { record } from '../core/history.js';
import { root, svg } from './layer.js';
import { clamp, setAttributes, svgElement } from '../util/dom.js';

export const notes = new WeakMap();

/**
 * A note is a box of text plus a leader line from the spot it points at.
 * The note sits on the side of the end point away from that spot.
 */
export function createNote(anchorX, anchorY, x, y, color, restored = null) {
    const leader = svgElement('g', { class: 'leader' });
    const line = svgElement('line', { stroke: color, 'stroke-width': 2, x1: anchorX, y1: anchorY });

    leader.append(line, svgElement('circle', { cx: anchorX, cy: anchorY, r: 4, fill: color }));
    svg.appendChild(leader);

    const note = document.createElement('div');

    note.className = 'note';
    note.style.setProperty('--c', color);
    note.innerHTML = `
        <div class="note-bar"><span>Note</span><button class="note-x" title="Delete note">×</button></div>
        <div class="note-text" contenteditable="true">Type a message…</div>`;
    root.appendChild(note);

    note.style.left = `${x < anchorX ? x - note.offsetWidth : x}px`;
    note.style.top = `${y < anchorY ? y - note.offsetHeight : y}px`;

    // A saved note comes back where it was, with its text, without focus or an undo step.
    if (restored) {
        note.querySelector('.note-text').textContent = restored.text;
        note.style.left = restored.left;
        note.style.top = restored.top;
    }

    const item = { note, leader, line, anchorX, anchorY };

    notes.set(note, item);
    notes.set(leader, item);
    updateLeader(item);
    new ResizeObserver(() => updateLeader(item)).observe(note);

    note.querySelector('.note-x').addEventListener('click', () => removeNote(item));
    makeNoteDraggable(item);

    if (restored) {
        return item;
    }

    record(() => detachNote(item));

    const text = note.querySelector('.note-text');

    text.focus();
    getSelection().selectAllChildren(text);

    return item;
}

export function updateLeader({ note, line, anchorX, anchorY }) {
    const left = note.offsetLeft;
    const top = note.offsetTop;

    setAttributes(line, {
        x2: clamp(anchorX, left, left + note.offsetWidth),
        y2: clamp(anchorY, top, top + note.offsetHeight),
    });
}

export function makeNoteDraggable(item) {
    const handle = item.note.querySelector('.note-bar');

    handle.addEventListener('pointerdown', (event) => {
        if (event.target.closest('.note-x')) {
            return;
        }

        event.preventDefault();
        handle.setPointerCapture(event.pointerId);

        const start = { x: event.pageX, y: event.pageY };
        const before = { left: item.note.style.left, top: item.note.style.top };
        const origin = { left: item.note.offsetLeft, top: item.note.offsetTop };

        const move = (moveEvent) => {
            item.note.style.left = `${origin.left + moveEvent.pageX - start.x}px`;
            item.note.style.top = `${origin.top + moveEvent.pageY - start.y}px`;
            updateLeader(item);
        };

        const stop = () => {
            handle.removeEventListener('pointermove', move);
            handle.removeEventListener('pointerup', stop);

            if (item.note.style.left === before.left && item.note.style.top === before.top) {
                return;
            }

            record(() => {
                Object.assign(item.note.style, before);
                updateLeader(item);
            });
        };

        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', stop);
    });
}

export function removeNote(item) {
    detachNote(item);
    record(() => {
        root.appendChild(item.note);
        svg.appendChild(item.leader);
    });
}

export function detachNote(item) {
    item.note.remove();
    item.leader.remove();
}
