/**
 * Copy notes: the change list, notes and CSS as text, ready to paste next to a
 * screenshot in an issue, pull request or chat. Works without the extension.
 */
import { showToast } from '../ui/toolbar.js';
import { copyText } from '../util/dom.js';
import { buildReport, isEmpty, toMarkdown } from './report.js';

export function copyNotes() {
    const report = buildReport();

    if (isEmpty(report)) {
        showToast('Nothing to copy yet: change something, draw, or add a note');
        return;
    }

    copyText(toMarkdown(report)).then(
        () => showToast('Notes copied · paste them next to your screenshot'),
        () => showToast('Could not copy: the page blocks the clipboard'),
    );
}
