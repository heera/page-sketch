/**
 * The Firefox add-on itself, not the test page's copy of the code: installs a
 * test build as a temporary add-on in headless Firefox (WebDriver BiDi, built
 * into Firefox), opens Screen sizes and edits inside the frame with real
 * pointer input. Needs the test server (python3 test/serve.py) on 8765.
 *
 *     node test/firefox-addon-check.mjs
 *
 * The test build is the Firefox build plus a content script that starts the
 * tool on test/preview-fixture.html (no toolbar icon to click headless) and
 * host access to 127.0.0.1 (the frame's injection otherwise needs a click).
 */
import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXT = mkdtempSync(join(tmpdir(), 'page-sketch-addon-'));

for (const file of ['background.js', 'content.js', 'LICENSE', 'src', 'icons']) {
    cpSync(join(root, file), join(EXT, file), { recursive: true });
}

const { background, ...manifest } = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));

writeFileSync(join(EXT, 'manifest.json'), JSON.stringify({
    ...manifest,
    name: 'Page Sketch test',
    background: { scripts: [background.service_worker] },
    host_permissions: ['http://127.0.0.1/*'],
    content_scripts: [{ matches: ['http://127.0.0.1/test/preview-fixture.html*'], js: ['content.js'], run_at: 'document_idle' }],
    browser_specific_settings: { gecko: { id: 'page-sketch-test@heera.it', strict_min_version: '140.0', data_collection_permissions: { required: ['none'] } } },
}));
const PORT = 9461;
const profile = mkdtempSync(join(tmpdir(), 'page-sketch-firefox-'));
const firefox = spawn('/Applications/Firefox.app/Contents/MacOS/firefox', [
    '--headless', '--no-remote', '--profile', profile, '--remote-debugging-port', String(PORT), '--window-size', '1400,900',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (label, ok, detail = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ` (${detail})` : ''}`);

let ws;
for (let i = 0; i < 60; i++) {
    try {
        ws = new WebSocket(`ws://127.0.0.1:${PORT}/session`);
        await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
        break;
    } catch { await sleep(500); }
}

let id = 0;
const pending = new Map();
ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        msg.type === 'error' ? rej(new Error(`${msg.error}: ${msg.message}`)) : res(msg.result);
    }
};
const send = (method, params = {}) => new Promise((res, rej) => {
    const n = ++id;
    pending.set(n, { res, rej });
    ws.send(JSON.stringify({ id: n, method, params }));
});

try {
    await send('session.new', { capabilities: {} });
    const ext = await send('webExtension.install', { extensionData: { type: 'path', path: EXT } });
    check('add-on installed', Boolean(ext.extension), ext.extension);

    const { context } = await send('browsingContext.create', { type: 'tab' });
    await send('browsingContext.setViewport', { context, viewport: { width: 1400, height: 900 } });
    await send('browsingContext.navigate', { context, url: 'http://127.0.0.1:8765/test/preview-fixture.html', wait: 'complete' });

    const js = async (expression) => {
        const out = await send('script.evaluate', { expression, target: { context }, awaitPromise: true, resultOwnership: 'none' });
        if (out.type === 'exception') throw new Error(out.exceptionDetails.text);
        return out.result.value;
    };
    const until = async (expression, ms = 10000) => {
        for (let t = 0; t < ms; t += 200) {
            if (await js(expression)) return true;
            await sleep(200);
        }
        return false;
    };

    // Helpers inside the page (DOM only: the add-on's code runs in its own world).
    await js(`window.T = {
        roots: () => [...document.querySelectorAll('page-sketch')].map((h) => h.shadowRoot).filter(Boolean),
        tab: () => T.roots().find((r) => r.querySelector('.screens') || (r.querySelector('.bar') && !r.host.hasAttribute('data-frame-toolbar'))),
        lent: () => [...document.querySelectorAll('page-sketch[data-frame-toolbar]')],
        frame: () => T.tab()?.querySelector('.screens iframe'),
        css: () => document.getElementById('page-sketch-overrides')?.textContent ?? '',
    }; true`);

    check('tool starts as the add-on (content script)', await until(`Boolean(document.querySelector('page-sketch')?.shadowRoot?.querySelector('.bar'))`));
    await js(`T.roots().find((r) => r.querySelector('[data-tool="screens"]')).querySelector('[data-tool="screens"]').click(); true`);
    check('frame gets the tool through background.js', await until(`Boolean(T.frame()?.contentDocument?.querySelector('page-sketch')?.shadowRoot?.querySelector('.bar'))`, 15000));
    await sleep(500);

    await js(`T.tab().querySelector('.screens .edit').click(); true`);
    check('Edit: the frame lends its toolbar to the tab', await until(`T.lent().length === 1`));
    check("the tab's own toolbar steps aside", await js(`T.tab().querySelector('.bar').style.visibility === 'hidden'`));
    check('the lent toolbar shows the width', await js(`(T.lent()[0]?.shadowRoot.querySelector('.notice-text')?.textContent ?? '').includes('390px')`), await js(`T.lent()[0]?.shadowRoot.querySelector('.notice-text')?.textContent ?? 'none'`));

    // A real drag on the target inside the (scaled) frame.
    const point = await js(`(() => {
        const f = T.frame(); const fr = f.getBoundingClientRect(); const scale = fr.width / f.contentWindow.innerWidth;
        const t = f.contentDocument.getElementById('preview-target').getBoundingClientRect();
        return JSON.stringify({ x: Math.round(fr.left + (t.left + t.width / 2) * scale), y: Math.round(fr.top + (t.top + t.height / 2) * scale) });
    })()`).then(JSON.parse);
    const steps = [{ type: 'pointerMove', x: point.x, y: point.y }, { type: 'pointerDown', button: 0 }];
    for (let i = 1; i <= 8; i++) steps.push({ type: 'pointerMove', x: point.x + i * 4, y: point.y + i * 6, duration: 30 });
    steps.push({ type: 'pointerUp', button: 0 });
    await send('input.performActions', { context, actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions: steps }] });

    check('a drag in the frame is kept at 390 only', await until(`T.css().includes('@media (max-width: 390px)') && T.css().includes('translate')`), await js(`T.css().replace(/\\s+/g, ' ').slice(0, 200)`));
    check('the full page does not move', await js(`getComputedStyle(document.getElementById('preview-target')).translate === 'none'`), await js(`getComputedStyle(document.getElementById('preview-target')).translate`));
    check('the frame shows the move', await js(`T.frame().contentWindow.getComputedStyle(T.frame().contentDocument.getElementById('preview-target')).translate !== 'none'`));

    await js(`T.lent()[0].shadowRoot.querySelector('[data-tool="undo"]').click(); true`);
    check('undo from the lent toolbar', await until(`!T.css().includes('@media')`));
    await js(`T.lent()[0].shadowRoot.querySelector('[data-tool="redo"]').click(); true`);
    check('redo from the lent toolbar', await until(`T.css().includes('@media (max-width: 390px)')`));

    await js(`T.lent()[0].shadowRoot.querySelector('.notice-action').click(); true`);
    check('Done: the toolbar goes back', await until(`T.lent().length === 0`));
    check("the tab's toolbar is back", await js(`T.tab().querySelector('.bar').style.visibility === ''`));

    // Editing again, then a link inside the frame to another page.
    await js(`T.tab().querySelector('.screens .edit').click(); true`);
    await until(`T.lent().length === 1`);
    await js(`T.frame().contentWindow.location.href = '/test/preview-fixture.html?another'; true`);
    await until(`T.frame().contentWindow.location.search === '?another' && Boolean(T.frame().contentDocument.querySelector('page-sketch'))`, 15000);
    await sleep(800);
    check('another page in the frame: nothing left behind', await js(`T.lent().length === 0`), `lent ${await js('T.lent().length')}`);
    check('another page in the frame: Edit is off', await js(`T.tab().querySelector('.screens .edit').disabled`));
} catch (error) {
    check('script error', false, error.message);
} finally {
    console.log(results.join('\n'));
    console.log(results.every((line) => line.startsWith('PASS')) ? 'ALL PASS' : 'SOME FAILED');
    try { ws?.close(); } catch {}
    firefox.kill();
    // Firefox needs a moment to let go of its profile before it can be removed.
    await sleep(1500);
    rmSync(EXT, { recursive: true, force: true });
    rmSync(profile, { recursive: true, force: true });
    process.exitCode = results.every((line) => line.startsWith('PASS')) ? 0 : 1;
}
