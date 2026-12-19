/**
 * Builds the Firefox add-on from the Chrome sources: dist/firefox/ (load it
 * with about:debugging or `web-ext run`) and the upload zip for addons.mozilla.org.
 * Only the manifest differs; see docs/decisions/006-firefox-build.md.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist', 'firefox');
const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'icons'), { recursive: true });

for (const file of ['background.js', 'content.js', 'keep.js', 'keep-allow.html', 'manage.html', 'LICENSE']) {
    cpSync(join(root, file), join(out, file));
}

cpSync(join(root, 'src'), join(out, 'src'), { recursive: true });

for (const size of [16, 32, 48, 128]) {
    cpSync(join(root, 'icons', `icon-${size}.png`), join(out, 'icons', `icon-${size}.png`));
}

writeFileSync(join(out, 'manifest.json'), JSON.stringify(firefoxManifest(manifest), null, 4) + '\n');

const zip = join(root, 'dist', `page-sketch-firefox-${manifest.version}.zip`);
rmSync(zip, { force: true });
execFileSync('zip', ['-qr', zip, '.', '-x', '*.DS_Store'], { cwd: out });

console.log(zip);

/**
 * Firefox runs MV3 background code as an event page (`scripts`), not a
 * service worker, and needs an add-on id and a data-collection statement.
 * addons.mozilla.org also caps the name at 45 characters (Chrome allows 75).
 */
function firefoxManifest(chrome) {
    const { background, ...rest } = chrome;
    const name = 'Page Sketch: Live Page Editor for Devs & AI';

    if (name.length > 45) {
        throw new Error(`The Firefox name has ${name.length} characters; addons.mozilla.org allows 45.`);
    }

    return {
        ...rest,
        name,
        background: {
            scripts: [background.service_worker],
        },
        browser_specific_settings: {
            gecko: {
                id: 'page-sketch@heera.it',
                strict_min_version: '140.0',
                data_collection_permissions: {
                    required: ['none'],
                },
            },
        },
    };
}
