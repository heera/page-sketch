/**
 * Keep my changes (decision 008), inside the tool:
 * - the Keep card (More → Keep on this site…): pick changes, whole site or this page, keep;
 * - the chip above the toolbar on a kept site ("Your look is on · 3"), which opens
 * - the kept panel: each change with ✕ (undo puts it back), Pause, Restore original site, Manage.
 *
 * Nothing here shows on the page itself: the kept look is drawn by keep/runtime.js.
 */
import { clearHistory } from '../core/history.js';
import { canPersist } from '../core/persist.js';
import { forgetKept, keepableChanges } from '../keep/compile.js';
import { startKeep } from '../keep/runtime.js';
import { addItems, canKeepOn, putBackItem, removeItem, removeSite, setPaused } from '../keep/store.js';
import { state } from '../state.js';
import { KEEP_STYLES } from './keep-styles.js';
import { closeMenus, showNotice, showToast } from './toolbar.js';

let ui;
let bar;
let chip;
let outline;
let keep = null;

/**
 * Adds the chip and styles, and starts the kept look on this page; called once by createToolbar().
 */
export function createKeepUi(shadowRoot, toolbar) {
    ui = shadowRoot;
    bar = toolbar;

    const style = document.createElement('style');

    style.textContent = KEEP_STYLES;
    ui.append(style);

    chip = document.createElement('button');
    chip.className = 'kept-chip';
    chip.hidden = true;
    chip.title = 'Changes you kept on this site: see, pause or remove them';
    chip.addEventListener('click', () => (ui.querySelector('.keep-card.kept') ? closeCard() : openKeptPanel()));
    bar.append(chip);

    outline = Object.assign(document.createElement('div'), { className: 'kept-outline' });
    ui.append(outline);

    const item = ui.querySelector('.more-menu .keep');

    item?.addEventListener('click', () => {
        closeMenus();
        openKeepCard();
    });

    if (!canPersist() || state.preview || !canKeepOn()) {
        item?.setAttribute('hidden', '');
        return;
    }

    keep = startKeep();
    keep.onChange(refresh);
    keep.ready.then(refresh);
}

function host() {
    return location.hostname.replace(/^www\./, '');
}

function refresh() {
    if (!keep) {
        return;
    }

    const count = keep.all().length;

    chip.hidden = !count;
    chip.classList.toggle('paused', keep.paused());
    chip.innerHTML = `<span class="dot"></span>${keep.paused() ? 'Your look is paused' : 'Your look is on'} · ${count}`;

    if (ui.querySelector('.keep-card.kept')) {
        openKeptPanel();
    }
}

function closeCard() {
    ui.querySelector('.keep-card')?.remove();
    hideOutline();
}

function card(kind) {
    closeCard();

    const element = document.createElement('div');

    element.className = `keep-card ${kind}`;
    element.innerHTML = '<button class="x" title="Close">×</button>';
    element.querySelector('.x').addEventListener('click', closeCard);
    bar.append(element);

    return element;
}

/**
 * More → Keep on this site…: the sketch's page changes as a checklist.
 */
export function openKeepCard() {
    if (!keep) {
        showToast('Keeping changes works on web pages (http or https), as the extension');
        return;
    }

    const rows = keepableChanges();
    const element = card('keep');

    if (!rows.length) {
        element.insertAdjacentHTML('beforeend', `
            <h2>Nothing to keep yet</h2>
            <p class="lead">Keep makes your changes stay on ${escape(host())}, every visit, even with Page Sketch closed.</p>
            <div class="empty">Select something annoying and press <b>Delete</b> to hide it, change a colour in <b>Styles (S)</b>, or edit some text. Then come back here.</div>
            <div class="actions"><span class="grow"></span><button class="ok">Got it</button></div>`);
        element.querySelector('.ok').addEventListener('click', closeCard);
        return;
    }

    element.insertAdjacentHTML('beforeend', `
        <h2>Keep these changes on ${escape(host())}?</h2>
        <p class="lead">They'll be there every time you open this site, even with Page Sketch closed. Only in this browser, and you can pause or undo them any time.</p>
        <ul class="rows">${rows.map((row) => `
            <li><label><input type="checkbox" checked data-key="${escape(row.key)}">
                <span class="what"><b>${escape(row.name)}</b>${row.lines.length ? `<small>${escape(row.lines.join(' · '))}</small>` : ''}</span>
            </label></li>`).join('')}
        </ul>
        <div class="scope">
            <span>Where</span>
            <label class="pill"><input type="radio" name="scope" value="site" checked>Every page on ${escape(host())}</label>
            <label class="pill"><input type="radio" name="scope" value="page">Only this page</label>
        </div>
        <p class="fine">Drawings and notes stay in your sketch. <span class="ask" hidden>Next, your browser asks once to let Page Sketch run on ${escape(host())}.</span></p>
        <div class="actions"><span class="grow"></span><button class="ghost not-now">Not now</button><button class="ok"></button></div>`);

    const ok = element.querySelector('.ok');
    const boxes = [...element.querySelectorAll('.rows input')];
    const chosen = () => rows.filter((row) => boxes.find((box) => box.dataset.key === row.key)?.checked);
    const label = () => {
        const count = chosen().length;

        ok.textContent = count === 1 ? 'Keep 1 change' : `Keep ${count} changes`;
        ok.disabled = !count;
    };

    boxes.forEach((box) => box.addEventListener('change', label));
    label();
    element.querySelector('.not-now').addEventListener('click', closeCard);
    ok.addEventListener('click', async () => {
        ok.disabled = true;

        const scope = element.querySelector('input[name="scope"]:checked').value;

        await keepRows(chosen(), scope);
        closeCard();
    });
    ok.focus();

    ask({ type: 'page-sketch:keep-status', origin: location.origin }).then((answer) => {
        element.querySelector('.ask').hidden = Boolean(answer?.allowed);
    });
}

/**
 * Keeps the chosen rows for the whole site or this page, takes them out of the sketch
 * (the kept look shows them now), then asks the browser for the site if needed.
 */
export async function keepRows(rows, scope) {
    const page = scope === 'page' ? location.pathname : '*';
    const items = rows.map((row) => row.build(page));

    try {
        await addItems(location.origin, items);
    } catch (error) {
        showNotice(`Could not keep the changes (${error.message}). They stay in your sketch.`);
        return false;
    }

    await keep?.reload();
    forgetKept(rows);
    // The kept changes left the sketch: undo there would bring back copies of them.
    clearHistory();

    const what = items.length === 1 ? '1 change' : `${items.length} changes`;
    const answer = await ask({ type: 'page-sketch:keep-allow', origin: location.origin });

    if (answer?.allowed === false) {
        showNotice(`Kept ${what}. One more step: allow Page Sketch on ${host()} in the small window, so they show on your next visit too.`);
    } else {
        showNotice(`Kept ${what} on ${host()}. Close Page Sketch and they stay. The green chip above the toolbar shows them.`);
    }

    return true;
}

/**
 * The chip's panel: what is kept here, each removable; pause; restore; manage.
 */
export function openKeptPanel() {
    if (!keep) {
        return;
    }

    const status = keep.status();
    const others = keep.all().length - status.length;
    const paused = keep.paused();
    const element = card('kept');

    element.insertAdjacentHTML('beforeend', `
        <h2>Your look on ${escape(host())} <span class="state ${paused ? 'paused' : ''}">${paused ? 'Paused' : 'On'}</span></h2>
        <p class="lead">${paused ? 'Paused: the site shows as its owner made it. Your changes wait here.' : 'These show every time you visit, even with Page Sketch closed.'}${others ? ` ${others} more on other pages of this site.` : ''}</p>
        <p class="warn" hidden><span>Page Sketch isn't allowed on ${escape(host())} yet, so this look shows only while the tool is open.</span><button class="allow">Allow</button></p>
        ${status.length ? `<ul class="rows">${status.map(({ item, found }) => `
            <li data-id="${escape(item.id)}">
                <span class="what"><b>${escape(item.name)}</b>${item.lines?.length ? `<small>${escape(item.lines.join(' · '))}</small>` : ''}</span>
                <span class="tags">
                    <span class="ktag">${item.page === '*' ? 'Every page' : 'This page'}</span>
                    ${found || paused ? '' : '<span class="ktag missing" title="Its element isn\'t on this page now. It may be on another page, or the site changed.">Not here</span>'}
                </span>
                <button class="remove" title="Remove this change">×</button>
            </li>`).join('')}</ul>` : '<div class="empty">No kept changes on this page. Manage all sites to see the others.</div>'}
        <div class="actions">
            <button class="ghost manage">Manage all sites</button>
            <span class="grow"></span>
            <button class="ghost pause">${paused ? 'Resume' : 'Pause'}</button>
            <button class="danger restore">Restore original site</button>
        </div>
        <div class="confirm" hidden>
            <p>Remove all ${keep.all().length} kept changes from ${escape(host())}? The site goes back to how its owner made it, on every page.</p>
            <div class="actions"><span class="grow"></span><button class="cancel">Cancel</button><button class="danger yes">Remove all</button></div>
        </div>`);

    for (const row of element.querySelectorAll('.rows li')) {
        const id = row.dataset.id;

        row.addEventListener('pointerenter', () => showOutline(keep.elementFor(id)));
        row.addEventListener('pointerleave', hideOutline);
        row.querySelector('.remove').addEventListener('click', async () => {
            hideOutline();

            const removed = await removeItem(location.origin, id);

            await keep.reload();

            if (removed) {
                showNotice(`Removed “${removed.item.name}”.`, {
                    label: 'Undo',
                    action: async () => {
                        await putBackItem(location.origin, removed);
                        await keep.reload();
                    },
                });
            }
        });
    }

    element.querySelector('.pause').addEventListener('click', async () => {
        await setPaused(location.origin, !paused);
        await keep.reload();
        showToast(paused ? 'Your look is back on' : 'Paused: this is the original site. Resume brings your look back');
    });
    element.querySelector('.manage').addEventListener('click', () => {
        ask({ type: 'page-sketch:keep-manage' });
    });
    element.querySelector('.restore').addEventListener('click', () => {
        element.querySelector('.confirm').hidden = false;
        element.querySelector('.confirm .cancel').focus();
    });
    element.querySelector('.confirm .cancel').addEventListener('click', () => (element.querySelector('.confirm').hidden = true));
    element.querySelector('.confirm .yes').addEventListener('click', async () => {
        await removeSite(location.origin);
        await keep.reload();
        closeCard();
        showNotice(`${host()} is back to the original. Your sketch is still here.`);
    });
    element.querySelector('.allow').addEventListener('click', () => ask({ type: 'page-sketch:keep-allow', origin: location.origin }));

    ask({ type: 'page-sketch:keep-status', origin: location.origin }).then((answer) => {
        element.querySelector('.warn').hidden = answer?.allowed !== false;
    });
}

function showOutline(element) {
    const rect = element?.isConnected ? element.getBoundingClientRect() : null;

    if (!rect?.width && !rect?.height) {
        hideOutline();
        return;
    }

    Object.assign(outline.style, { left: `${rect.left - 3}px`, top: `${rect.top - 3}px`, width: `${rect.width + 6}px`, height: `${rect.height + 6}px` });
    outline.classList.add('show');
}

function hideOutline() {
    outline?.classList.remove('show');
}

/**
 * A message to background.js; null when there is none (the console copy, tests).
 */
async function ask(message) {
    try {
        return (await chrome.runtime?.sendMessage?.(message)) ?? null;
    } catch {
        return null;
    }
}

/**
 * The allow window says when the browser granted the site.
 */
if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((message) => {
        if (message?.type === 'page-sketch:keep-allowed' && message.origin === location.origin && ui) {
            showNotice(`All set: your look on ${host()} now shows on every visit.`);

            if (ui.querySelector('.keep-card.kept')) {
                openKeptPanel();
            }
        }
    });
}

function escape(text) {
    return String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
