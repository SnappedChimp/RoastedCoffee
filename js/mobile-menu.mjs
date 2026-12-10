// Nonmodal top-layer dropdown: no backdrop, scroll lock or focus trap.
export function bindMobileMenu({ menu, anchor, trigger, desktopQuery, desktopFocus = trigger }) {
    const desktop = window.matchMedia(desktopQuery);
    let expanded = false;

    function sync(open) {
        expanded = open;
        trigger.setAttribute('aria-expanded', String(open));
        trigger.setAttribute('aria-label', open ? 'Закрити меню' : 'Відкрити меню');
    }

    function close(restoreFocus = false) {
        if (!expanded) return;
        menu.hidePopover();
        sync(false);
        if (restoreFocus) trigger.focus({ preventScroll: true });
    }

    function position() {
        if (!expanded) return;
        const rect = anchor.getBoundingClientRect();
        const viewport = window.visualViewport;
        const viewportTop = viewport?.offsetTop || 0;
        const viewportLeft = viewport?.offsetLeft || 0;
        const viewportWidth = viewport?.width || window.innerWidth;
        const viewportBottom = viewportTop + (viewport?.height || window.innerHeight);
        const top = rect.bottom + 10;
        if (rect.bottom <= viewportTop || top >= viewportBottom) { close(); return; }
        const width = Math.min(rect.width, viewportWidth, window.innerWidth >= 640 ? 380 : viewportWidth);
        const left = Math.max(viewportLeft, Math.min(rect.right - width, viewportLeft + viewportWidth - width));
        menu.style.setProperty('--menu-left', `${left}px`);
        menu.style.setProperty('--menu-top', `${top}px`);
        menu.style.setProperty('--menu-width', `${width}px`);
        menu.style.setProperty('--menu-max-height', `${Math.max(0, viewportBottom - top - 12)}px`);
    }

    function open() {
        if (desktop.matches || expanded) return;
        sync(true);
        position();
        if (!expanded) return;
        menu.showPopover();
        menu.scrollTop = 0;
    }

    trigger.setAttribute('aria-controls', menu.id || menu.getAttribute('id'));
    sync(false);
    trigger.addEventListener('click', () => expanded ? close() : open());
    trigger.addEventListener('keydown', event => {
        if (event.key !== 'ArrowDown') return;
        event.preventDefault();
        open();
        if (expanded) menu.querySelector('a[href], button:not([disabled])')?.focus();
    });
    document.addEventListener('keydown', event => {
        if (expanded && event.key === 'Escape') {
            event.preventDefault();
            close(true);
        }
    });
    document.addEventListener('pointerdown', event => {
        if (!menu.contains(event.target) && !trigger.contains(event.target)) close();
    });
    document.addEventListener('focusin', event => {
        if (!menu.contains(event.target) && !trigger.contains(event.target)) close();
    });
    menu.querySelectorAll('a[href]').forEach(link => link.addEventListener('click', () => close(true)));
    // Finish before another component opens a modal and takes focus.
    menu.querySelectorAll('[data-open-registration]').forEach(button => button.addEventListener('click', () => close(true), true));
    menu.addEventListener('beforetoggle', event => {
        if (event.newState === 'closed') sync(false);
    });
    desktop.addEventListener('change', () => {
        if (desktop.matches && expanded) {
            const focused = menu.contains(document.activeElement) || document.activeElement === trigger;
            close();
            if (focused) desktopFocus.focus({ preventScroll: true });
        }
    });
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    window.visualViewport?.addEventListener('resize', position);
    window.visualViewport?.addEventListener('scroll', position);
    return { close, open };
}
