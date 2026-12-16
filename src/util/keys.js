/**
 * Key names as the person's keyboard shows them: ⌘ on a Mac, Ctrl elsewhere.
 * Messages and tooltips are written with ⌘; platformKeys() rewrites them.
 */
export const IS_MAC = /Mac|iPhone|iPad/.test(navigator.userAgentData?.platform ?? navigator.platform ?? navigator.userAgent);

export function platformKeys(text, mac = IS_MAC) {
    return mac || !text ? text : text.replace(/⇧⌘/g, 'Ctrl+Shift+').replace(/⌘/g, 'Ctrl+');
}
