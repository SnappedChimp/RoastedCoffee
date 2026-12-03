import { bindCompletion } from './ui/completion.js';
import { deriveResults } from './engines/validation.js';
import { createStore } from './state.js';
import { initializeCatalogControls } from './controls.js';
import { bindConfigurationEvents } from './ui/events.js';
import { renderConfiguration } from './ui/render.js';

// Drink configuration lives in the Store; accordion and navigation state remain local.
const root = document.querySelector('.coffee-constructor');

if (root) {
    const store = createStore();
    initializeCatalogControls(root, store.getState());
    const triggers = [...root.querySelectorAll('[data-accordion]')];
    const uiState = {
        expanded: new Set(['recipe']),
    };

    let previousMode = store.getState().mode;
    let previousBlendType = store.getState().specialty.blendType;
    function renderUI(state = store.getState()) {
        // Reveal the relevant controls when the user chooses Specialty or Custom.
        // Other accordions retain their independent open/closed state.
        if (state.mode === 'specialty' && previousMode !== state.mode) uiState.expanded.add('beans');
        if (state.mode === 'specialty' && state.specialty.blendType === 'custom-blend' &&
            (previousMode !== state.mode || previousBlendType !== state.specialty.blendType)) uiState.expanded.add('blend');
        previousMode = state.mode;
        previousBlendType = state.specialty.blendType;
        renderConfiguration(root, state, deriveResults(state));
        triggers.forEach((trigger) => {
            const expanded = uiState.expanded.has(trigger.dataset.accordion);
            trigger.setAttribute('aria-expanded', String(expanded));
            const panel = root.querySelector(`#${trigger.getAttribute('aria-controls')}`);
            if (panel) panel.hidden = !expanded;
        });
    }

    bindConfigurationEvents(root, store, renderUI);
    bindCompletion(root, store, renderUI);
    triggers.forEach((trigger) => {
        trigger.addEventListener('click', () => {
            const key = trigger.dataset.accordion;
            if (uiState.expanded.has(key)) uiState.expanded.delete(key);
            else uiState.expanded.add(key);
            renderUI();
        });
    });
    store.subscribe(renderUI);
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
        if (!menuOpen || desktopNavigation.matches || (root.querySelector('#completion-dialog').open || root.querySelector('#confirmation-dialog').open)) return;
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
        if (!(root.querySelector('#completion-dialog').open || root.querySelector('#confirmation-dialog').open) && phoneLayout.matches && root.contains(focused) && focused.matches('input, select, textarea, button, a[href]') && !root.querySelector('.constructor-navbar').contains(focused) && !action.contains(focused)) {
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
