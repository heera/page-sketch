/**
 * The Manage page (the extension's options page, and "Manage kept sites…" on
 * the icon menu): every kept site with an on/off switch, its changes (✕ each,
 * with undo), earlier versions, restore, and export/import (decision 008).
 */
import { exportAll, goBackTo, importAll, listSites, patternFor, putBackItem, readSeen, removeItem, removeSite, setPaused } from './store.js';

/**
 * A change counts as "not seen lately" when the site was visited this long after it was last found.
 */
const STALE_MS = 3 * 24 * 60 * 60 * 1000;

const sitesBox = document.querySelector('#sites');
const toast = document.querySelector('#toast');
let toastTimer = 0;
const open = new Set();

async function render() {
    const sites = await listSites();
    const allowed = await Promise.all(sites.map(([origin]) => chrome.permissions.contains({ origins: [patternFor(origin)] })));
    const seen = await Promise.all(sites.map(([origin]) => readSeen(origin)));
    const needs = sites.filter((_, index) => !allowed[index]).map(([origin]) => origin);

    document.querySelector('#empty').hidden = sites.length > 0;
    document.querySelector('#footer').hidden = !sites.length;
    document.querySelector('#needs').hidden = !needs.length;
    document.querySelector('#needs span').textContent = needs.length === 1
        ? `${host(needs[0])} needs your OK before your look shows there.`
        : `${needs.length} sites need your OK before your look shows there.`;
    document.querySelector('#allow-all').onclick = async () => {
        await chrome.permissions.request({ origins: needs.map(patternFor) }).catch(() => false);
        render();
    };

    sitesBox.replaceChildren(...sites.map(([origin, entry], index) => siteCard(origin, entry, allowed[index], seen[index])));
}

function siteCard(origin, entry, allowed, seen) {
    const card = document.createElement('article');
    const count = entry.items.length;

    card.className = `site${entry.paused ? ' paused' : ''}`;
    card.innerHTML = `
        <div class="head">
            <span class="avatar"></span>
            <div class="title">
                <a target="_blank" rel="noopener"></a>
                <small>${count === 1 ? '1 change' : `${count} changes`} · changed ${timeAgo(entry.updatedAt)}</small>
            </div>
            ${allowed ? '' : '<button class="needs">Needs your OK · Allow</button>'}
            <label class="switch" title="Show your look on this site">
                <input type="checkbox" ${entry.paused ? '' : 'checked'}><span class="track"></span><span class="word">${entry.paused ? 'Paused' : 'On'}</span>
            </label>
        </div>
        <button class="toggle" aria-expanded="false">Show changes</button>
        <ul class="changes" hidden></ul>
        <div class="foot">
            <span class="versions"></span>
            <span class="grow"></span>
            <button class="danger restore">Restore original site</button>
        </div>`;

    card.querySelector('.avatar').textContent = host(origin).charAt(0).toUpperCase();
    card.querySelector('a').href = origin;
    card.querySelector('a').textContent = host(origin);

    const list = card.querySelector('.changes');
    const toggle = card.querySelector('.toggle');
    const show = (on) => {
        list.hidden = !on;
        toggle.textContent = on ? 'Hide changes' : 'Show changes';
        toggle.setAttribute('aria-expanded', String(on));
        on ? open.add(origin) : open.delete(origin);
    };

    toggle.addEventListener('click', () => show(list.hidden));
    show(open.has(origin));

    for (const item of entry.items) {
        const row = document.createElement('li');
        const state = seen[item.id];
        const stale = state && state.looked - state.found > STALE_MS;

        row.innerHTML = `
            <div class="what"><b></b><small></small></div>
            <span class="tag"></span>
            ${stale ? `<span class="tag warn" title="The site was visited, but this change's element wasn't there. The site may have changed.">Not seen since ${state.found ? new Date(state.found).toLocaleDateString() : 'it was kept'}</span>` : ''}
            <button class="remove" title="Remove this change">×</button>`;
        row.querySelector('b').textContent = item.name;
        row.querySelector('small').textContent = (item.lines ?? []).join(' · ');
        row.querySelector('.tag').textContent = item.page === '*' ? 'Every page' : item.page;
        row.querySelector('.remove').addEventListener('click', async () => {
            const removed = await removeItem(origin, item.id);

            showToast(`Removed “${item.name}”.`, 'Undo', () => putBackItem(origin, removed));
        });
        list.append(row);
    }

    if (entry.versions?.length) {
        const versions = card.querySelector('.versions');
        const select = document.createElement('select');
        const back = document.createElement('button');

        select.innerHTML = `<option value="">Earlier versions…</option>${entry.versions
            .map((version, index) => `<option value="${index}">${new Date(version.savedAt).toLocaleString()} · ${version.items.length} ${version.items.length === 1 ? 'change' : 'changes'}</option>`)
            .join('')}`;
        back.className = 'secondary';
        back.textContent = 'Go back';
        back.disabled = true;
        select.addEventListener('change', () => (back.disabled = select.value === ''));
        back.addEventListener('click', async () => {
            await goBackTo(origin, Number(select.value));
            showToast('Went back to the earlier version. It is the newest earlier version now, if you want to return.');
        });
        versions.append(select, back);
    }

    card.querySelector('.switch input').addEventListener('change', (event) => setPaused(origin, !event.target.checked));
    card.querySelector('.needs')?.addEventListener('click', async () => {
        await chrome.permissions.request({ origins: [patternFor(origin)] }).catch(() => false);
        render();
    });
    confirmButton(card.querySelector('.restore'), 'Click again to restore', async () => {
        await removeSite(origin);
        showToast(`${host(origin)} is back to the original.`);
    });

    return card;
}

/**
 * A button that asks for a second click within 4 s before it acts.
 */
function confirmButton(button, again, action) {
    const label = button.textContent;
    let timer = 0;

    button.addEventListener('click', () => {
        if (!button.classList.contains('arming')) {
            button.classList.add('arming');
            button.textContent = again;
            timer = setTimeout(() => {
                button.classList.remove('arming');
                button.textContent = label;
            }, 4000);
            return;
        }

        clearTimeout(timer);
        button.classList.remove('arming');
        button.textContent = label;
        action();
    });
}

function showToast(message, label = '', action = null) {
    const button = toast.querySelector('button');

    toast.querySelector('span').textContent = message;
    button.hidden = !action;
    button.textContent = label;
    button.onclick = action
        ? async () => {
            toast.hidden = true;
            await action();
        }
        : null;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.hidden = true), 6000);
}

document.querySelector('#export').addEventListener('click', async () => {
    const data = await exportAll();
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 4)], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `page-sketch-kept-sites-${new Date().toISOString().slice(0, 10)}.json` });

    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
});

document.querySelector('#import').addEventListener('change', async (event) => {
    const file = event.target.files[0];

    event.target.value = '';

    if (!file) {
        return;
    }

    try {
        const origins = await importAll(JSON.parse(await file.text()));

        showToast(origins.length ? `Imported ${origins.length === 1 ? '1 site' : `${origins.length} sites`}. Allow them above so your look shows there.` : 'No sites in that file.');
    } catch (error) {
        showToast(`Could not import: ${error.message}`);
    }
});

confirmButton(document.querySelector('#restore-all'), 'Click again to remove everything', async () => {
    for (const [origin] of await listSites()) {
        await removeSite(origin);
    }

    showToast('Every site is back to the original.');
});

function host(origin) {
    return new URL(origin).host.replace(/^www\./, '');
}

function timeAgo(time) {
    const minutes = Math.round((Date.now() - time) / 60000);

    if (minutes < 1) {
        return 'just now';
    }

    if (minutes < 60) {
        return `${minutes} min ago`;
    }

    const hours = Math.round(minutes / 60);

    return hours < 24 ? `${hours} h ago` : new Date(time).toLocaleDateString();
}

chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && Object.keys(changes).some((key) => key.startsWith('kept:'))) {
        render();
    }
});
chrome.permissions.onAdded?.addListener(render);
chrome.permissions.onRemoved?.addListener(render);
render();
