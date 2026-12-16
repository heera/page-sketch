/**
 * Sets up Page Sketch on the demo page for one store screenshot, chosen by
 * #change, #screens, #explain, #add, #help, #share or #agent (#plain and #after are the share file's pictures). Every edit goes through the tool's own code,
 * so the pictures show what the tool really does.
 */
const scene = location.hash.slice(1);

if (scene && scene !== 'plain') {
    // The pricing scenes start at pricing: headless Chrome draws a blank page after scrollTo.
    if (['explain', 'add', 'plain', 'after', 'share'].includes(scene)) {
        // A private detail for the blur to hide (explain only).
        if (scene === 'explain') {
            document.querySelector('.nav-end a').textContent = 'maria.lopez@northfield.co';
        }

        document.querySelectorAll('.hero, .logos, section:not(.pricing)').forEach((part) => part.remove());
        document.querySelector('.pricing').style.paddingTop = '36px';
    }

    const { start } = await import('/src/main.js');
    const { state } = await import('/src/state.js');
    const { overrideFor, writeOverrides, putText, ownText } = await import('/src/page/overrides.js');
    const { insertHtml } = await import('/src/page/insert.js');
    const { createNote } = await import('/src/draw/notes.js');
    const { createLabel } = await import('/src/draw/labels.js');
    const { arrowHead } = await import('/src/draw/shapes.js');
    // Kept as a namespace: the layer's svg exists only after start(), and destructuring would copy undefined.
    const layer = await import('/src/draw/layer.js');
    const sizeLayer = () => layer.sizeLayer();
    const { svgElement } = await import('/src/util/dom.js');
    const { toggleStylesPanel } = await import('/src/ui/styles-panel.js');
    const toolbar = await import('/src/ui/toolbar.js');
    const { toggleMenu, closeMenus } = toolbar;
    const BADGE = '<span style="display:inline-block;margin-bottom:12px;padding:4px 10px;border-radius:99px;background:#5b2a86;color:#fff;font-size:12px;font-weight:700;letter-spacing:.04em">MOST POPULAR</span>';

    const $ = (selector) => document.querySelector(selector);
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const box = (element) => {
        const rect = element.getBoundingClientRect();

        return { left: rect.left + scrollX, top: rect.top + scrollY, right: rect.right + scrollX, bottom: rect.bottom + scrollY, width: rect.width, height: rect.height };
    };

    /**
     * A style change, as the styles panel makes it.
     */
    const restyle = (element, styles) => {
        const override = overrideFor(element);
        const computed = getComputedStyle(element);

        for (const [property, value] of Object.entries(styles)) {
            override.originalStyles[property] ??= computed.getPropertyValue(property);
            override.styles[property] = value;
        }
    };

    /**
     * A text change, as Edit text mode makes it.
     */
    const retext = (element, text) => {
        const override = overrideFor(element);

        override.originalText = ownText(element);
        override.text = text;
        putText(element, text);
    };

    const write = (note, x, y, nx, ny, color) => {
        const item = createNote(x, y, nx, ny, color);

        item.note.querySelector('.note-text').textContent = note;
        item.note.querySelector('.note-text').blur();
        return item;
    };

    const draw = (tag, attributes, color) => {
        const node = svgElement(tag, { stroke: color, 'stroke-width': 3, fill: 'none', class: 'shape', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...attributes });

        layer.svg.appendChild(node);
        return node;
    };

    const label = (shape, text, x, y) => {
        const item = createLabel({ shape, x, y, side: 'right', recorded: true });

        item.element.querySelector('.label-text').textContent = text;
        item.element.querySelector('.label-text').blur();
        return item;
    };

    start();
    await wait(200);
    closeMenus();
    document.activeElement?.blur();

    // The same design change shows in every scene: a stronger Team plan and a clearer call to action.
    const pro = $('#plan-pro');

    if ($('#start')) {
        restyle($('#start'), { 'background-color': '#5b2a86', 'border-radius': '24px' });
        retext($('#start'), 'Plan my first quarter');
    }

    // The badge comes first in the share scenes: the drawings are placed around the Team card as it ends up.
    if (scene === 'after' || scene === 'share' || scene === 'agent') {
        state.selected = pro.querySelector('h3');
        insertHtml(BADGE, 'before');
        state.selected = null;
    }

    if (scene !== 'help') {
        restyle(pro, { 'border-color': '#5b2a86', 'box-shadow': '0 24px 48px -20px rgba(91, 42, 134, .45)', translate: '0 -12px' });
        restyle(pro.querySelector('.btn'), { 'background-color': '#5b2a86', color: '#fff', 'border-color': '#5b2a86' });
    }

    writeOverrides();
    sizeLayer();

    if (scene === 'change') {
        scrollTo(0, 0);
        state.selected = $('#start');
        toggleStylesPanel();
    }

    if (['explain', 'after', 'share'].includes(scene)) {
        const red = '#f43f5e';
        const amber = '#f59e0b';
        const items = [...$('#pro-features').children].map(box);
        const extra = { left: items[4].left, top: items[4].top, right: items[6].right, bottom: items[6].bottom };
        const freeButton = box($('#plan-free .btn'));
        const price = box($('#pro-price'));
        const card = box(pro);

        const ring = draw('rect', { x: extra.left - 10, y: extra.top - 4, width: card.right - extra.left - 18, height: extra.bottom - extra.top + 8, rx: 8 }, red);

        label(ring, 'Too long: keep the top 4', card.right - 20, extra.bottom - 8);

        const arrow = draw('line', { x1: card.left + 250, y1: card.top - 46, x2: price.left + 150, y2: price.top + 4, 'marker-end': `url(#${arrowHead(amber)})` }, amber);

        label(arrow, 'Show the yearly price too', card.left + 256, card.top - 56);
        write('Free plan feels like the default. Lead with Team instead?', freeButton.left + 60, freeButton.top + 20, freeButton.left + 70, freeButton.bottom + 48, '#8b5cf6');

        // The signed-in email, blurred as the Blur tool does it (explain only: the share pictures have no email).
        if (scene === 'explain') {
            const email = box($('.nav-end a'));

            layer.svg.appendChild(svgElement('rect', { class: 'shape blur', x: email.left - 8, y: email.top - 6, width: email.width + 16, height: email.height + 12, rx: 4 }));
        }
    }

    if (scene === 'screens') {
        const { openScreenSizes, sendSketchToPreview } = await import('/src/ui/screen-sizes.js');

        scrollTo(0, 0);
        openScreenSizes('phone', { url: location.href.split('#')[0] });
        await wait(2500);
        sendSketchToPreview();
        await wait(800);
    }

    if (scene === 'agent') {
        await showAgentTask();
    }

    if (scene === 'add') {
        state.selected = pro.querySelector('h3');
        insertHtml(BADGE, 'before');
        state.selected = $('#pricing .plans');
        insertHtml('<p style="margin:28px 0 0;text-align:center;color:#5d5a6e;font-size:15px">All plans include a 14-day free trial of Team. No card needed.</p>', 'after');
        state.selected = pro.querySelector('[data-ps-added]');
        toggleMenu('.add-menu');
    }

    if (scene === 'help') {
        scrollTo(0, 0);
        toggleMenu('.help');
    }

    // The page as the share file pictures it: no toolbar, nothing selected.
    if (scene === 'after') {
        state.selected = null;
        toolbar.uiHost.style.display = 'none';
    }

    if (scene === 'share') {
        await showShareFile();
    }

    await wait(400);
    document.title = `ready:${scene}`;

    /**
     * Replaces the page with what Copy for AI agent puts on the clipboard, beside the page it describes
     * (shots/after.png), as it reads once pasted into a coding agent.
     */
    async function showAgentTask() {
        const { buildReport } = await import('/src/share/report.js');
        const { toAgentTask } = await import('/src/share/agent-task.js');
        const { collectPalette } = await import('/src/page/palette.js');
        const report = buildReport();

        report.url = 'https://plumline.example/';
        report.title = 'Plumline';

        const blob = await (await fetch('/store/shots/after.png')).blob();
        const after = await new Promise((resolve) => {
            const reader = new FileReader();

            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(blob);
        });
        const task = toAgentTask(report, collectPalette().tokens).replace(/\(seen at [^)]*\)/, '(seen at 1280 × 800 px)');
        const escape = (text) => text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
        // Prose the task wraps by hand reads as one line here; the panel wraps it to its width.
        const lines = escape(task).replace(/([a-z,])\n(?=[a-z])/g, '$1 ').split('\n').map((line) =>
            /^#/.test(line) ? `<b class="h">${line}</b>` : line.replace(/`([^`]+)`/g, '<i>$1</i>'));

        document.open();
        document.write(`<!DOCTYPE html><meta charset="utf-8"><title>agent</title><style>
            page-sketch { display: none !important; }
            body { margin: 0; height: 100vh; display: grid; grid-template-columns: 470px 1fr; grid-template-rows: 100vh; background: #0f0f12; font: 13px/1.55 ui-monospace, SFMono-Regular, Menlo, monospace; color: #d4d4d8; overflow: hidden; }
            .page { background: #e9e7f0; display: grid; place-items: center; }
            .page img { width: 410px; border-radius: 10px; box-shadow: 0 18px 40px -18px rgba(0,0,0,.45); }
            .page p { font: 600 13px system-ui, sans-serif; color: #5d5a6e; margin: 14px 0 0; text-align: center; }
            .agent { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
            .bar { display: flex; align-items: center; gap: 8px; padding: 14px 20px; border-bottom: 1px solid #27272a; font: 600 13px system-ui, sans-serif; color: #a1a1aa; }
            .bar span { width: 11px; height: 11px; border-radius: 50%; background: #3f3f46; }
            .bar strong { margin-left: 8px; color: #e4e4e7; }
            pre { margin: 0; padding: 18px 24px; white-space: pre-wrap; overflow: hidden; flex: 1; }
            .h { color: #c4b5fd; } i { font-style: normal; color: #fbbf24; }
            .prompt { padding: 14px 24px; border-top: 1px solid #27272a; color: #71717a; }
            .prompt b { color: #4ade80; }
        </style>
        <div class="page"><div><img src="${after}" alt=""><p>Your sketch</p></div></div>
        <div class="agent"><div class="bar"><span></span><span></span><span></span><strong>Copy for AI agent → pasted into your coding agent</strong></div>
        <pre>${lines.join('\n')}</pre><div class="prompt"><b>›</b> Make these changes</div></div>`);
        document.close();
    }

    /**
     * Replaces the page with the share file the tool would save for these changes,
     * using pictures of this page made beforehand (shots/before.png, shots/after.png).
     */
    async function showShareFile() {
        const { buildReport, toMarkdown } = await import('/src/share/report.js');
        const { renderShareFile } = await import('/src/share/share-template.js');
        const report = buildReport();
        const picture = async (name) => {
            const blob = await (await fetch(`/store/shots/${name}.png`)).blob();

            return new Promise((resolve) => {
                const reader = new FileReader();

                reader.onload = () => resolve(reader.result);
                reader.readAsDataURL(blob);
            });
        };
        const marker = (label, id, element) => {
            const rect = element.getBoundingClientRect();

            // Measured against the picture (1280×800): headless Chrome reports a shorter innerHeight.
            return { label, id, x: (rect.left / 1280) * 100, y: (rect.top / 800) * 100, width: (rect.width / 1280) * 100, height: (rect.height / 800) * 100 };
        };

        // The demo's address, as a store visitor would read it, not the local test server.
        report.url = 'https://plumline.example/pricing';
        report.title = 'Plumline pricing';

        const markers = [
            ...report.changes.map((change) => marker(String(change.number), `c${change.number}`, change.element)),
            ...report.additions.map((addition, index) => marker('+', `a${index + 1}`, addition.element)),
        ];
        const html = renderShareFile(report, { after: await picture('after'), before: await picture('before'), markers, markdown: toMarkdown(report) });

        document.open();
        document.write(html);
        document.close();
    }
}
