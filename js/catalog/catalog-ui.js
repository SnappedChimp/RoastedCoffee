import { categories, roasts, money, weightLabel, selectedVariant } from './catalog-store.js';
export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
export function variantOptions(product, selected) {
    return product.variants.map(v => `<option value="${escapeHTML(v.id)}" ${v.id === selected ? 'selected' : ''}>${weightLabel(v.weightGrams)}${!v.available ? ' · немає' : ''}</option>`).join('');
}
export function imageMarkup(product, large = false) {
    return `<img src="${escapeHTML(product.image.src)}" alt="${escapeHTML(product.image.alt)}" width="600" height="600" ${large ? '' : 'loading="lazy"'} decoding="async" class="catalog-product-image">`;
}
export function bindImageFallback(root) {
    root.querySelectorAll('img').forEach(img => img.addEventListener('error', () => {
        img.src = 'assets/images/product-placeholder.svg'; img.alt = 'Фото товару тимчасово недоступне';
    }, { once: true }));
}
export function renderCategories(root) {
    root.innerHTML = Object.entries(categories).map(([id, label]) => `<button type="button" class="catalog-chip" data-category="${id}" aria-pressed="${id === 'all'}">${label}</button>`).join('');
}
export function renderProducts(root, products, state) {
    root.innerHTML = products.map(product => {
        const selection = state.selections[product.id];
        const variant = selectedVariant(state, product.id);
        return `<article class="catalog-card" data-product="${escapeHTML(product.id)}" aria-labelledby="title-${escapeHTML(product.id)}">
            <div class="catalog-image-wrap">${imageMarkup(product)}${!product.available ? '<span class="catalog-stock">Немає в наявності</span>' : ''}</div>
            <div class="catalog-card-body"><p class="catalog-eyebrow">${escapeHTML(product.country || categories[product.category])}${product.roast ? ' · ' + roasts[product.roast] + ' обсмажування' : ''}</p>
            <h2 id="title-${escapeHTML(product.id)}">${escapeHTML(product.name)}</h2><p class="catalog-card-notes">${escapeHTML(product.shortDescription)}</p>
            ${product.type === 'coffee' ? `<label class="catalog-weight">Вага<select data-weight aria-label="Вага: ${escapeHTML(product.name)}">${variantOptions(product, selection.variantId)}</select></label>` : '<p class="catalog-accessory-unit">За 1 одиницю</p>'}
            <div class="catalog-price-row"><strong data-price>${money(variant.priceKop)}</strong><span data-variant-note class="catalog-hint"></span></div>
            <div class="catalog-card-actions"><button type="button" class="catalog-button secondary" data-view aria-label="Детальніше: ${escapeHTML(product.name)}">Детальніше</button><button type="button" class="catalog-button" data-add ${!product.available || !variant.available ? 'disabled' : ''} aria-label="Додати в кошик: ${escapeHTML(product.name)}">У кошик</button></div></div></article>`;
    }).join('');
    bindImageFallback(root);
}
export function updateCard(root, state, id) {
    const card = [...root.querySelectorAll('[data-product]')].find(node => node.dataset.product === id);
    if (!card) return;
    const product = state.products.find(p => p.id === id);
    const variant = selectedVariant(state, id);
    const weight = card.querySelector('[data-weight]');
    if (weight) weight.value = variant.id;
    card.querySelector('[data-price]').textContent = money(variant.priceKop);
    card.querySelector('[data-variant-note]').textContent = '';
    card.querySelector('[data-add]').disabled = !product.available || !variant.available;
}
