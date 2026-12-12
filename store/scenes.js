/**
 * Sets up Page Sketch on the demo page for one store screenshot, chosen by
 * #change, #explain, #add, #help or #share (#plain and #after are the share file's pictures). Every edit goes through the tool's own code,
 * so the pictures show what the tool really does.
 */
const scene = location.hash.slice(1);

if (scene && scene !== 'plain') {
    // The pricing scenes start at pricing: headless Chrome draws a blank page after scrollTo.
    if (['explain', 'add', 'plain', 'after', 'share'].includes(scene)) {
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
    if (scene === 'after' || scene === 'share') {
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
