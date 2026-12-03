// Stage 02: UI state only. Recipe data and derived calculations are intentionally absent.
const root = document.querySelector('.coffee-constructor');

if (root) {
    const triggers = [...root.querySelectorAll('[data-accordion]')];
    const uiState = {
        mode: 'classic',
        expanded: new Set(['recipe']),
    };

    function renderUI() {
        const specialty = uiState.mode === 'specialty';
        root.querySelectorAll('[data-specialty]').forEach((element) => {
            element.hidden = !specialty;
        });
        root.querySelectorAll('[data-classic]').forEach((element) => {
            element.hidden = specialty;
        });
        root.querySelectorAll('[name="constructor-mode"]').forEach((input) => {
            input.checked = input.value === uiState.mode;
        });
        const description = root.querySelector('#mode-description');
        description.textContent = specialty
            ? 'Specialty — зерна, обсмажування та власні бленди.'
            : 'Classic — знайомі напої та інгредієнти.';
        triggers.forEach((trigger) => {
            const expanded = uiState.expanded.has(trigger.dataset.accordion);
            trigger.setAttribute('aria-expanded', String(expanded));
            const panel = root.querySelector(`#${trigger.getAttribute('aria-controls')}`);
            if (panel) panel.hidden = !expanded;
        });
    }

    root.querySelectorAll('[name="constructor-mode"]').forEach((input) => {
        input.addEventListener('change', () => {
            if (!input.checked || !['classic', 'specialty'].includes(input.value)) return;
            uiState.mode = input.value;
            renderUI();
        });
    });
    triggers.forEach((trigger) => {
        trigger.addEventListener('click', () => {
            const key = trigger.dataset.accordion;
            if (uiState.expanded.has(key)) uiState.expanded.delete(key);
            else uiState.expanded.add(key);
            renderUI();
        });
    });
    renderUI();
}

// Local navigation only: the landing's other event handlers are not loaded here.
if (root) {
    const menu = root.querySelector('#constructor-mobile-menu');
    const menuTrigger = root.querySelector('#constructor-menu-trigger');
    const menuClose = root.querySelector('#constructor-menu-close');
    const desktopNavigation = window.matchMedia('(min-width:1280px)');
    let menuOpen = false;

    function setMenuOpen(open, restoreFocus = true) {
        menuOpen = open;
        menu.hidden = !open;
        menu.classList.toggle('hidden', !open);
        menu.setAttribute('aria-hidden', String(!open));
        menuTrigger.setAttribute('aria-expanded', String(open));
        menuTrigger.setAttribute('aria-label', open ? 'Закрити меню' : 'Відкрити меню');
        if (open) menuClose.focus();
        else if (restoreFocus) menuTrigger.focus();
    }

    menuTrigger.addEventListener('click', () => setMenuOpen(!menuOpen));
    menuClose.addEventListener('click', () => setMenuOpen(false));
    menu.querySelectorAll('a[href]').forEach((link) => {
        link.addEventListener('click', () => setMenuOpen(false, false));
    });
    document.addEventListener('keydown', (event) => {
        if (!menuOpen || desktopNavigation.matches) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            setMenuOpen(false);
        } else if (event.key === 'Tab') {
            const items = [...menu.querySelectorAll('a[href], button:not([disabled])')];
            const first = items[0];
            const last = items.at(-1);
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    });
    desktopNavigation.addEventListener('change', () => {
        const focusWasInMenu = menu.contains(document.activeElement) || document.activeElement === menuTrigger;
        if (desktopNavigation.matches) {
            setMenuOpen(false, false);
            if (focusWasInMenu) root.querySelector('.constructor-navbar a[aria-current="page"]').focus();
        }
    });

    const action = root.querySelector('.constructor-action');
    const phoneLayout = window.matchMedia('(max-width:767px)');
    const viewport = window.visualViewport;
    let frame = 0;
    const isEditable = (element) => element?.matches('input:not([type="radio"]):not([type="checkbox"]):not([type="range"]), textarea, [contenteditable="true"]');

    function updateActionLayout() {
        frame = 0;
        const height = phoneLayout.matches ? Math.ceil(action.getBoundingClientRect().height) : 0;
        // VisualViewport accounts for keyboards that overlay, rather than resize, the layout viewport.
        const keyboardOffset = phoneLayout.matches && viewport && isEditable(document.activeElement) && viewport.scale === 1
            ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
            : 0;
        for (const target of [root, document.documentElement]) {
            target.style.setProperty('--constructor-action-height', `${height}px`);
            target.style.setProperty('--constructor-keyboard-offset', `${keyboardOffset}px`);
        }
        const focused = document.activeElement;
        if (phoneLayout.matches && root.contains(focused) && focused.matches('input, select, textarea, button, a[href]') && !root.querySelector('.constructor-navbar').contains(focused) && !action.contains(focused)) {
            const bounds = focused.getBoundingClientRect();
            const bottom = action.getBoundingClientRect().top - 12;
            const top = root.querySelector('.constructor-navbar').getBoundingClientRect().bottom + 12;
            if (bounds.bottom > bottom) window.scrollBy({ top: bounds.bottom - bottom, behavior: 'instant' });
            else if (bounds.top < top) window.scrollBy({ top: bounds.top - top, behavior: 'instant' });
        }
    }
    function scheduleActionLayout() {
        if (!frame) frame = window.requestAnimationFrame(updateActionLayout);
    }
    if ('ResizeObserver' in window) new ResizeObserver(scheduleActionLayout).observe(action);
    window.addEventListener('resize', scheduleActionLayout);
    viewport?.addEventListener('resize', scheduleActionLayout);
    viewport?.addEventListener('scroll', scheduleActionLayout);
    root.addEventListener('focusin', scheduleActionLayout);
    root.addEventListener('focusout', scheduleActionLayout);
    scheduleActionLayout();
}
