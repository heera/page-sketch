/**
 * Runs in the page's own JavaScript world (background.js injects it with
 * `world: 'MAIN'`), because only there can it see what React, Vue, Svelte
 * and Angular keep on DOM nodes. The tool itself runs in the extension's
 * isolated world, so the two talk through the DOM, synchronously:
 *
 * 1. The tool marks elements with `data-page-sketch-source-ask` and
 *    dispatches `page-sketch:source` on the document.
 * 2. This listener answers each one in `data-page-sketch-source` (JSON, or
 *    "null" when nothing is known) and removes the ask.
 *
 * Plain script, no imports or exports: it is injected as a file, not a module.
 * See docs/decisions/007-source-hints.md.
 */
(() => {
    if (window.__pageSketchSources) {
        return;
    }

    window.__pageSketchSources = true;

    const ASK = 'data-page-sketch-source-ask';
    const ANSWER = 'data-page-sketch-source';

    /**
     * How many component names to list, nearest first ("Card › Grid › Page").
     */
    const CHAIN_LENGTH = 3;

    /**
     * Vue's own wrappers say nothing about where the element is written.
     */
    const VUE_BUILT_INS = new Set(['BaseTransition', 'Transition', 'TransitionGroup', 'KeepAlive', 'Suspense', 'Teleport']);

    /**
     * Element → owning Vue component, built from the app's tree once per question (production builds).
     */
    let vueOwners = null;

    document.addEventListener('page-sketch:source', () => {
        vueOwners = null;

        for (const element of document.querySelectorAll(`[${ASK}]`)) {
            let source = null;

            try {
                source = sourceOf(element);
            } catch {
                // A framework's internals changed shape: no hint, nothing breaks.
            }

            element.removeAttribute(ASK);
            element.setAttribute(ANSWER, JSON.stringify(source));
        }
    });

    function sourceOf(element) {
        return fromVue3(element) ?? fromVue3Tree(element) ?? fromVue2(element) ?? fromReact(element) ?? fromSvelte(element) ?? fromAngular(element);
    }

    /**
     * Vue 3 dev builds put the owning component instance on each element;
     * its type carries the .vue file (`__file`).
     */
    function fromVue3(element) {
        const instance = closestValue(element, (node) => node.__vueParentComponent);

        return instance ? vueResult(instance) : null;
    }

    /**
     * Production Vue 3 keeps no instance on elements, but the app's container
     * holds the whole tree (`_vnode`), with component names. No files there.
     */
    function fromVue3Tree(element) {
        if (!vueOwners) {
            vueOwners = new Map();

            for (const container of document.querySelectorAll('[data-v-app]')) {
                walkVue(container._vnode, null, 0);
            }
        }

        const instance = closestValue(element, (node) => vueOwners.get(node));

        return instance ? vueResult(instance) : null;
    }

    function walkVue(vnode, owner, depth) {
        if (!vnode || depth > 400) {
            return;
        }

        if (vnode.component) {
            walkVue(vnode.component.subTree, vnode.component, depth + 1);
            return;
        }

        if (vnode.el instanceof Element && typeof vnode.type === 'string' && owner && !vueOwners.has(vnode.el)) {
            vueOwners.set(vnode.el, owner);
        }

        if (Array.isArray(vnode.children)) {
            vnode.children.forEach((child) => walkVue(child, owner, depth + 1));
        }

        if (vnode.suspense) {
            walkVue(vnode.suspense.activeBranch, owner, depth + 1);
        }
    }

    function vueResult(instance) {
        const chain = [];
        let file = null;

        for (let item = instance; item && chain.length < CHAIN_LENGTH; item = item.parent) {
            const type = item.type ?? {};
            const name = type.name || type.__name || baseName(type.__file);

            file ??= type.__file ?? null;

            if (name && !VUE_BUILT_INS.has(name)) {
                chain.push(name);
            }
        }

        return result('Vue', chain, file);
    }

    function fromVue2(element) {
        const vm = closestValue(element, (node) => node.__vue__);

        if (!vm) {
            return null;
        }

        const chain = [];
        let file = null;

        for (let item = vm; item && chain.length < CHAIN_LENGTH; item = item.$parent) {
            const options = item.$options ?? {};
            const name = options.name || options._componentTag || baseName(options.__file);

            file ??= options.__file ?? null;

            if (name) {
                chain.push(name);
            }
        }

        return result('Vue', chain, file);
    }

    /**
     * React keeps a fiber on each element. Component names come from the
     * fibers above it; the file from `_debugSource` (React 18 and older with
     * the dev JSX transform) or the first app frame of `_debugStack` (React 19).
     */
    function fromReact(element) {
        const fiber = closestValue(element, (node) => {
            const key = Object.keys(node).find((name) => name.startsWith('__reactFiber$') || name.startsWith('__reactInternalInstance$'));

            return key ? node[key] : null;
        });

        if (!fiber) {
            return null;
        }

        const chain = [];
        let file = fileOfFiber(fiber);

        for (let item = fiber.return; item && chain.length < CHAIN_LENGTH; item = item.return) {
            const name = componentName(item.type);

            if (name) {
                file ??= fileOfFiber(item);
                chain.push(name);
            }
        }

        return result('React', chain, file);
    }

    function fileOfFiber(fiber) {
        const source = fiber._debugSource;

        if (source?.fileName) {
            return source.lineNumber ? `${source.fileName}:${source.lineNumber}` : source.fileName;
        }

        return appFrame(fiber._debugStack?.stack);
    }

    /**
     * The first stack frame from the app's own code: not React, not a
     * bundler's dependency folder. The file only: the frame's line counts in the
     * code the dev server sends (converted JSX), not in the file someone opens.
     */
    function appFrame(stack) {
        if (typeof stack !== 'string') {
            return null;
        }

        for (const frame of stack.split('\n').slice(1)) {
            const match = frame.match(/\(?((?:https?|file|webpack-internal):\/\/\/?[^\s)]+?):\d+:\d+\)?\s*$/);

            if (match && !/node_modules|\/\.vite\/deps\/|react-dom|react-jsx|jsx-dev-runtime/.test(match[1])) {
                return match[1];
            }
        }

        return null;
    }

    /**
     * Named components only: function or class components, forwardRef and memo
     * wrappers. Minified production names ("e", "Xe") are left out.
     */
    function componentName(type) {
        if (!type || typeof type === 'string') {
            return null;
        }

        const name = type.displayName || type.name || type.render?.displayName || type.render?.name || type.type?.displayName || type.type?.name;

        return typeof name === 'string' && /^[A-Z][\w$]{2,}/.test(name) ? name : null;
    }

    /**
     * Svelte dev builds note where each element was written.
     */
    function fromSvelte(element) {
        const meta = closestValue(element, (node) => node.__svelte_meta);
        const location = meta?.loc;

        if (!location?.file) {
            return null;
        }

        const file = location.line ? `${location.file}:${location.line}` : location.file;

        return result('Svelte', [baseName(location.file)].filter(Boolean), file);
    }

    /**
     * Angular dev mode exposes `ng` debugging helpers; they give the component, not its file.
     */
    function fromAngular(element) {
        const component = window.ng?.getOwningComponent?.(element);
        const name = component?.constructor?.name?.replace(/^_+/, '');

        return name && name.length > 2 ? result('Angular', [name], null) : null;
    }

    function result(framework, chain, file) {
        return chain.length || file ? { framework, chain, file } : null;
    }

    function closestValue(element, read) {
        for (let node = element; node && node !== document.documentElement; node = node.parentElement) {
            const value = read(node);

            if (value) {
                return value;
            }
        }

        return null;
    }

    function baseName(file) {
        return typeof file === 'string' ? file.split(/[\\/]/).pop().replace(/\.\w+$/, '') : null;
    }
})();
