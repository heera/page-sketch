/**
 * Ticks the practice tasks as they are done, by looking at the page itself:
 * the page cannot talk to the extension, and does not need to.
 */
(() => {
    const CHECK_EVERY = 400;
    const CARDS = '.task, .lane, .board, .feature, .plan';
    const BUTTON_LOOK = ['background-color', 'background-image', 'color', 'border-radius', 'border-color', 'font-size', 'padding', 'box-shadow'];
    const button = document.querySelector('#start');
    const buttonWas = lookOf(button);

    /**
     * Each task and how to tell it is done. Pasting the agent task ticks itself (see below).
     */
    const checks = {
        open: () => Boolean(document.querySelector('html > page-sketch')),
        // A drag moves with `translate`; a reorder (Shift+drag) puts a copy of the card in its new place.
        move: () => [...document.querySelectorAll(CARDS)].some((card) =>
            card.hasAttribute('data-ps-added') || (card.hasAttribute('data-page-sketch') && getComputedStyle(card).translate !== 'none')),
        button: () => lookOf(button) !== buttonWas,
    };

    if (/Mac/.test(navigator.platform)) {
        document.querySelector('.open-key').textContent = '⌥⇧S';
        document.querySelector('.paste-key').textContent = '⌘V';
    }

    setInterval(() => {
        for (const [step, isDone] of Object.entries(checks)) {
            if (isDone()) {
                tick(step);
            }
        }
    }, CHECK_EVERY);

    // Registered before the tool's own listener, so it hears the paste first.
    window.addEventListener('paste', (event) => {
        const text = event.clipboardData?.getData('text/plain') ?? '';

        if (!text.startsWith('# Make these UI changes')) {
            return;
        }

        const pasted = document.querySelector('.pasted');

        pasted.querySelector('pre').textContent = text;
        pasted.hidden = false;
        tick('agent');
        pasted.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, true);

    function lookOf(element) {
        const style = getComputedStyle(element);

        return [element.textContent.trim(), ...BUTTON_LOOK.map((name) => style.getPropertyValue(name))].join('|');
    }

    function tick(step) {
        document.querySelector(`[data-step="${step}"]`).classList.add('done');
    }
})();
