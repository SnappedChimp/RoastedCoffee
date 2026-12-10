import { bindCatalogSearch } from './catalog-search.js';
import { getCartStore } from '../cart/runtime.js';
import { bindMobileMenu } from '../mobile-menu.mjs';
import { loadProducts } from './data-access.js';
import { createCatalogStore, selectProducts, selectedVariant } from './catalog-store.js';
import { renderCategories, renderProducts, updateCard } from './catalog-ui.js';
import { bindProductModal } from './product-modal.js';
import { addCartItem } from '../cart/integration.js';

const store = createCatalogStore();
const $ = selector => document.querySelector(selector);
const grid = $('#catalog-grid');
const categoryRoot = $('#catalog-categories');
const notice = $('#catalog-notice');
const pending = new Set();
let noticeTimer;
const filterControls = [...document.querySelectorAll('.catalog-controls input, .catalog-controls select, .catalog-controls button, #catalog-sort')];
function announce(message) {
    clearTimeout(noticeTimer);
    notice.hidden = false; notice.textContent = message;
    noticeTimer = setTimeout(() => { notice.hidden = true; }, 6500);
}
async function add(id, button, fromModal = false) {
    if (pending.has(id)) return;
    const state = store.getState();
    const product = state.products.find(p => p.id === id);
    const variant = selectedVariant(state, id);
    if (!product?.available || !variant?.available) return;
    const selection = state.selections[id];
    const item = { productId: id, variantId: variant.id, type: 'product', name: product.name,
        weight: variant.weightGrams, grind: selection.grind, quantity: fromModal ? selection.quantity : 1, unitPrice: variant.priceKop };
    pending.add(id); button.disabled = true; button.setAttribute('aria-busy', 'true');
    let result;
    try { await getCartStore(); result = await addCartItem(item); }
    catch { result = { ok: false, message: 'Не вдалося завантажити кошик. Товар не додано.' }; }
    pending.delete(id); button.removeAttribute('aria-busy');
    const latest = store.getState();
    button.disabled = !product.available || !selectedVariant(latest, id)?.available;
    if (fromModal && latest.modalId === id) $('#product-modal-content [data-modal-status]').textContent = result.message;
    else announce(result.message);
}
bindMobileMenu({ menu: $('#mobile-menu'), anchor: $('[data-menu-anchor]'), trigger: $('#menu-trigger'), desktopQuery: '(min-width:1280px)', desktopFocus: $('header a[aria-current="page"]') });


bindProductModal(store, add);
bindCatalogSearch(store);
renderCategories(categoryRoot);
categoryRoot.addEventListener('click', event => {
    const button = event.target.closest('[data-category]');
    if (button) store.filter({ category: button.dataset.category });
});
const fields = { query: '#catalog-search', country: '#catalog-country', roast: '#catalog-roast', sort: '#catalog-sort' };
for (const [key, selector] of Object.entries(fields)) {
    if (key !== 'query') $(selector).addEventListener('change', event => store.filter({ [key]: event.target.value }));
}
document.querySelectorAll('[data-reset]').forEach(button => button.addEventListener('click', () => {
    store.reset();
    $('#catalog-search').focus({ preventScroll: true });
}));
grid.addEventListener('change', event => {
    if (event.target.matches('[data-weight]')) store.select(event.target.closest('[data-product]').dataset.product, { variantId: event.target.value });
});
grid.addEventListener('click', event => {
    const card = event.target.closest('[data-product]');
    if (!card) return;
    if (event.target.closest('[data-view]')) store.open(card.dataset.product);
    const button = event.target.closest('[data-add]');
    if (button) add(card.dataset.product, button);
});
store.subscribe((state, change) => {
    if (change.type === 'selection') { updateCard(grid, state, change.id); return; }
    if (change.type === 'modal') return;
    for (const [key, selector] of Object.entries(fields)) if ($(selector).value !== state.filters[key]) $(selector).value = state.filters[key];
    categoryRoot.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.category === state.filters.category)));
    const products = selectProducts(state);
    renderProducts(grid, products, state);
    $('#catalog-count').textContent = `Знайдено товарів: ${products.length}`;
    $('#catalog-empty').hidden = products.length !== 0;
});
const wide = matchMedia('(min-width: 900px)');
$('#catalog-filters').open = wide.matches;
wide.addEventListener('change', event => { $('#catalog-filters').open = event.matches; });
async function initialize() {
    filterControls.forEach(control => { control.disabled = true; });
    grid.setAttribute('aria-busy', 'true');
    $('#catalog-error').hidden = true;
    $('#catalog-empty').hidden = true;
    $('#catalog-count').textContent = 'Завантажуємо продукцію…';
    $('#catalog-retry').disabled = true;
    try {
        const products = await loadProducts();
        const country = $('#catalog-country');
        country.replaceChildren(new Option('Усі країни', ''));
        [...new Set(products.map(p => p.country).filter(Boolean))].sort((a,b) => a.localeCompare(b, 'uk')).forEach(value => country.add(new Option(value, value)));
        store.setProducts(products);
        filterControls.forEach(control => { control.disabled = false; });
    } catch {
        $('#catalog-error').hidden = false;
        $('#catalog-count').textContent = 'Каталог тимчасово недоступний';
    } finally { grid.setAttribute('aria-busy', 'false'); $('#catalog-retry').disabled = false; }
}
$('#catalog-retry').addEventListener('click', initialize);
initialize();
