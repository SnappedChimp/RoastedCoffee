import { selectSuggestions, basePrice, categories, money } from './catalog-store.js';
import { escapeHTML as e, bindImageFallback } from './catalog-ui.js';

export function bindCatalogSearch(store) {
    const root = document.querySelector('#catalog-search-container');
    const input = root.querySelector('#catalog-search');
    const clear = root.querySelector('#catalog-search-clear');
    const list = root.querySelector('#catalog-suggestions');
    const status = root.querySelector('#catalog-search-status');
    let suggestions = [];
    let active = -1;
    let allowed = false;
    let skipRestoredFocus = false;

    function close() {
        allowed = false; active = -1;
        list.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        input.removeAttribute('aria-activedescendant');
        status.textContent = '';
    }
    function render(state = store.getState()) {
        clear.hidden = !state.filters.query.length;
        suggestions = selectSuggestions(state);
        active = -1;
        input.removeAttribute('aria-activedescendant');
        if (!allowed || document.activeElement !== input || !suggestions.length || state.modalId) { close(); return; }
        list.innerHTML = suggestions.map((product, index) => `<li id="catalog-suggestion-${index}" role="option" aria-selected="false" data-suggestion="${index}"><img src="${e(product.image.src)}" alt="" width="48" height="48"><span class="catalog-suggestion-copy"><strong>${e(product.name)}</strong><span>${e(product.country || categories[product.category])}</span></span><span class="catalog-suggestion-price">від ${money(basePrice(product))}</span></li>`).join('');
        bindImageFallback(list);
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        status.textContent = `Підказок: ${suggestions.length}. Стрілки — вибір, Enter — перегляд товару.`;
    }
    function highlight(index) {
        active = index;
        [...list.children].forEach((option, i) => option.setAttribute('aria-selected', String(i === active)));
        const option = list.children[active];
        if (option) {
            input.setAttribute('aria-activedescendant', option.id);
            option.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }
    }
    function choose(index) {
        const product = suggestions[index];
        if (!product) return;
        close();
        input.focus({ preventScroll: true });
        skipRestoredFocus = true;
        store.open(product.id);
    }
    input.addEventListener('input', () => {
        allowed = true;
        store.filter({ query: input.value });
    });
    input.addEventListener('focus', () => {
        if (skipRestoredFocus) { skipRestoredFocus = false; return; }
        allowed = true; render();
    });
    input.addEventListener('click', () => { allowed = true; render(); });
    input.addEventListener('keydown', event => {
        if (event.isComposing) return;
        if (event.key === 'Escape') {
            if (!list.hidden) { event.preventDefault(); event.stopPropagation(); close(); }
            return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (list.hidden) { allowed = true; render(); }
            if (list.hidden) return;
            highlight(active < 0 ? (event.key === 'ArrowDown' ? 0 : suggestions.length - 1) :
                (active + (event.key === 'ArrowDown' ? 1 : -1) + suggestions.length) % suggestions.length);
        } else if (event.key === 'Enter' && !list.hidden) {
            event.preventDefault(); choose(active < 0 ? 0 : active);
        } else if (event.key === 'Tab') close();
    });
    clear.addEventListener('click', () => {
        close(); input.value = '';
        store.filter({ query: '' });
        input.focus({ preventScroll: true });
    });
    // Keep DOM focus on the combobox so Quick View can return to it on close.
    list.addEventListener('pointerdown', event => { if (event.target.closest('[data-suggestion]')) event.preventDefault(); });
    list.addEventListener('click', event => {
        const option = event.target.closest('[data-suggestion]');
        if (option) choose(Number(option.dataset.suggestion));
    });
    document.addEventListener('pointerdown', event => { if (!root.contains(event.target)) close(); });
    root.addEventListener('focusout', event => { if (!root.contains(event.relatedTarget)) close(); });
    store.subscribe((state, change) => {
        if (change.type === 'modal') { if (state.modalId) close(); return; }
        if (change.type !== 'selection') render(state);
    });
}
