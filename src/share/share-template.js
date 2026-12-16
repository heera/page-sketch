/**
 * The HTML of the share file. Self-contained (pictures inline, no network),
 * readable without scripts: before/after switch and marker links are plain
 * CSS; only the two copy buttons use a few lines of script.
 */

/**
 * `images.after` / `images.before` are data URLs (before may be null);
 * `markers` come from share-file.js; `markdown` is the Copy notes text.
 * `sizes`: [{ width, image, markers }] pictures at the widths with their own
 * changes (width-shots.js).
 */
export function renderShareFile(report, { after, before, markers, markdown, sizes = [] }) {
    const counts = [
        plural(report.changes.length, 'change'),
        report.additions.length ? plural(report.additions.length, 'addition') : '',
        report.notes.length ? plural(report.notes.length, 'note') : '',
    ].filter(Boolean);

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(report.title)} · Page Sketch</title>
<style>${STYLES}</style>
</head>
<body>
<header>
    <p class="eyebrow">Page Sketch · proposed changes</p>
    <h1>${escape(report.title)}</h1>
    <p class="meta"><a href="${escapeAttribute(report.url)}">${escape(report.url)}</a><br>${escape(report.date.toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' }))} · ${escape(counts.join(' · '))}</p>
</header>
<main>
    <section class="views">
        ${before ? `
        <input type="radio" name="view" id="view-after" checked>
        <input type="radio" name="view" id="view-before">
        <div class="switch"><label for="view-after">After</label><label for="view-before">Before</label></div>` : ''}
        <div class="shot after">
            <img src="${after}" alt="The page with the proposed changes">
            ${markers.map(markerHtml).join('\n            ')}
        </div>
        ${before ? `<div class="shot before"><img src="${before}" alt="The page as it is now"></div>` : ''}
        ${sizesHtml(sizes)}
    </section>
    <aside class="details">
        <div class="actions">
            <button type="button" data-copy="notes">Copy notes</button>
            ${report.css ? '<button type="button" data-copy="css">Copy CSS</button>' : ''}
        </div>
        ${changesHtml(report)}
        ${additionsHtml(report)}
        ${notesHtml(report)}
        ${report.css ? `<h2>CSS</h2><pre><code id="css">${escape(report.css)}</code></pre>` : ''}
        <p class="foot">Moves are shown as <code>translate</code>; in the real code they are usually a margin, gap or a different layout. Cut-away parts are a preview only.</p>
    </aside>
</main>
<textarea id="notes" hidden>${escape(markdown)}</textarea>
<script>${SCRIPT}</script>
</body>
</html>
`;
}

function sizesHtml(sizes) {
    if (!sizes.length) {
        return '';
    }

    const figures = sizes.map((size) => `
            <figure class="size" id="w${size.width}">
                <figcaption>On screens ${size.width}px and narrower</figcaption>
                <div class="shot"><img src="${size.image}" alt="The page ${size.width}px wide, with the proposed changes">${size.markers.map(markerHtml).join('')}</div>
            </figure>`);

    return `<div class="sizes">${figures.join('')}</div>`;
}

function markerHtml(marker) {
    const style = `left:${marker.x.toFixed(3)}%;top:${marker.y.toFixed(3)}%;`;
    const box = `left:${marker.x.toFixed(3)}%;top:${marker.y.toFixed(3)}%;width:${marker.width.toFixed(3)}%;height:${marker.height.toFixed(3)}%;`;

    return `<span class="area" id="area-${marker.id}" style="${box}"></span><a class="marker" id="m-${marker.id}" href="#${marker.id.replace(/-w\d+$/, '')}" style="${style}" title="See the details">${escape(marker.label)}</a>`;
}

function changesHtml(report) {
    if (!report.changes.length) {
        return '';
    }

    const items = report.changes.map((change) => `
        <li id="c${change.number}">
            <a class="num" href="#m-c${change.number}" title="Show on the picture">${change.number}</a>
            <div>
                <strong>${escape(change.name)}</strong>
                <code class="selector">${escape(change.selector)}</code>
                ${change.source ? `<code class="source">${escape(change.source)}</code>` : ''}
                <ul>${change.lines.map((line) => `<li>${escape(line)}</li>`).join('')}${(change.sizes ?? [])
                    .map((size) => `<li><a href="#w${size.width}">On screens ${size.width}px and narrower</a>:<ul>${size.lines.map((line) => `<li>${escape(line)}</li>`).join('')}</ul></li>`)
                    .join('')}</ul>
            </div>
        </li>`);

    return `<h2>Changes</h2><ol class="changes">${items.join('')}</ol>`;
}

function additionsHtml(report) {
    if (!report.additions.length) {
        return '';
    }

    const items = report.additions.map((addition, index) => `
        <li id="a${index + 1}">
            <a class="num add" href="${addition.onlyAt ? `#w${addition.onlyAt}` : `#m-a${index + 1}`}" title="Show on the picture">+</a>
            <div><strong>${escape(addition.summary)}</strong><pre><code>${escape(addition.html)}</code></pre></div>
        </li>`);

    return `<h2>Added</h2><ol class="changes">${items.join('')}</ol>`;
}

function notesHtml(report) {
    if (!report.notes.length) {
        return '';
    }

    const items = report.notes.map((note) => `
        <li><q>${escape(note.text)}</q>${note.target ? `<span class="target">→ ${escape(note.target)}</span>` : ''}</li>`);

    return `<h2>Notes</h2><ul class="notes">${items.join('')}</ul>`;
}

function plural(count, word) {
    return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function escape(text) {
    return String(text).replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

/**
 * Only http(s) links stay clickable.
 */
function escapeAttribute(url) {
    return /^https?:/i.test(url) ? escape(url) : '#';
}

const SCRIPT = `
document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-copy]');
    if (!button) return;
    var source = button.dataset.copy === 'css' ? document.getElementById('css') : document.getElementById('notes');
    var text = source.value !== undefined ? source.value : source.textContent;
    var done = function () { var old = button.textContent; button.textContent = 'Copied'; setTimeout(function () { button.textContent = old; }, 1500); };
    var fallback = function () {
        var area = document.createElement('textarea');
        area.value = text; document.body.appendChild(area); area.select();
        document.execCommand('copy'); area.remove(); done();
    };
    if (navigator.clipboard) { navigator.clipboard.writeText(text).then(done, fallback); } else { fallback(); }
});
`;

const STYLES = `
    * { box-sizing: border-box; }
    body { margin: 0; font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; color: #18181b; background: #f4f4f5; }
    header { padding: 24px 32px 8px; }
    .eyebrow { margin: 0; font-size: 12px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: #2563eb; }
    h1 { margin: 4px 0; font-size: 22px; }
    .meta { margin: 0; color: #52525b; font-size: 13px; word-break: break-all; }
    .meta a { color: inherit; }
    main { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 24px; padding: 16px 32px 48px; align-items: start; }
    @media (max-width: 1000px) { main { grid-template-columns: 1fr; padding: 16px; } header { padding: 20px 16px 4px; } }
    .views input { position: absolute; opacity: 0; pointer-events: none; }
    .switch { display: inline-flex; margin-bottom: 12px; padding: 3px; border-radius: 9px; background: #e4e4e7; }
    .switch label { padding: 5px 16px; border-radius: 7px; cursor: pointer; font-weight: 600; font-size: 13px; color: #52525b; }
    #view-after:checked ~ .switch label[for="view-after"],
    #view-before:checked ~ .switch label[for="view-before"] { background: #fff; color: #18181b; box-shadow: 0 1px 2px rgba(0,0,0,.12); }
    #view-before:checked ~ .shot.after, .shot.before { display: none; }
    #view-before:checked ~ .shot.before { display: block; }
    .shot { position: relative; border-radius: 10px; overflow: hidden; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.12), 0 8px 24px rgba(0,0,0,.06); }
    .shot img { display: block; width: 100%; height: auto; border-radius: 10px; }
    /* Markers near an edge stick out a little instead of being cut off. */
    .shot { overflow: visible; }
    .changes a[href^="#w"] { color: #2563eb; text-decoration: none; }
    .changes a[href^="#w"]:hover { text-decoration: underline; }
    .sizes { display: flex; flex-wrap: wrap; gap: 20px; margin-top: 24px; }
    .size { margin: 0; flex: 0 1 340px; }
    .size figcaption { margin-bottom: 8px; font-weight: 600; font-size: 13px; color: #52525b; }
    .marker {
        position: absolute; transform: translate(-85%, -85%); min-width: 26px; height: 26px; padding: 0 7px; border-radius: 13px;
        display: flex; align-items: center; justify-content: center; background: #2563eb; color: #fff; font-weight: 700;
        font-size: 13px; text-decoration: none; border: 2px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,.3); z-index: 2;
    }
    .area { position: absolute; border: 2px dashed rgba(37, 99, 235, .55); border-radius: 4px; pointer-events: none; z-index: 1; }
    .marker:target { animation: pulse 1s ease-out 2; }
    @keyframes pulse { 50% { transform: translate(-85%, -85%) scale(1.5); } }
    .details { position: sticky; top: 16px; max-height: calc(100vh - 32px); overflow: auto; padding: 18px 20px; background: #fff; border-radius: 10px; box-shadow: 0 1px 3px rgba(0,0,0,.12); }
    @media (max-width: 1000px) { .details { position: static; max-height: none; } }
    .actions { display: flex; gap: 8px; }
    .actions button { font: inherit; font-size: 13px; font-weight: 600; padding: 7px 12px; border: 0; border-radius: 7px; background: #2563eb; color: #fff; cursor: pointer; }
    .actions button + button { background: #e4e4e7; color: #18181b; }
    h2 { margin: 20px 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: #71717a; }
    ol.changes { list-style: none; margin: 0; padding: 0; }
    ol.changes > li { display: flex; gap: 10px; padding: 10px 8px; border-radius: 8px; }
    ol.changes > li:target { background: #eff6ff; }
    .num { flex: none; width: 24px; height: 24px; border-radius: 12px; display: flex; align-items: center; justify-content: center; background: #2563eb; color: #fff; font-weight: 700; font-size: 12px; text-decoration: none; }
    .num.add { background: #16a34a; }
    ol.changes ul { margin: 4px 0 0; padding-left: 18px; color: #3f3f46; }
    code, pre { font: 12px/1.45 ui-monospace, Menlo, Consolas, monospace; }
    code.selector { display: block; color: #71717a; word-break: break-all; }
    code.source { display: block; color: #7c3aed; word-break: break-all; }
    pre { margin: 6px 0 0; padding: 10px 12px; background: #f4f4f5; border-radius: 7px; overflow: auto; white-space: pre-wrap; word-break: break-all; }
    ul.notes { margin: 0; padding-left: 18px; }
    ul.notes li { margin: 4px 0; }
    .target { color: #52525b; margin-left: 6px; }
    .foot { margin: 20px 0 0; font-size: 12px; color: #71717a; }
`;
