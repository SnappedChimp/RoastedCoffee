import { categories, roasts, grinds, money, selectedVariant } from './catalog-store.js';
import { escapeHTML as e, imageMarkup, variantOptions, bindImageFallback } from './catalog-ui.js';
export function bindProductModal(store, onAdd) {
    const dialog = document.querySelector('#product-modal');
    const content = document.querySelector('#product-modal-content');
    let opener = null;
    let previousOverflow = '';
    let renderedId = null;
    let locked = false;
    function close() { if (dialog.open) dialog.close(); }
    dialog.querySelector('.catalog-modal-close').addEventListener('click', close);
    dialog.addEventListener('click', event => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
    });
    dialog.addEventListener('close', () => {
        document.documentElement.style.overflow = previousOverflow;
        locked = false; renderedId = null;
        store.close();
        if (opener?.isConnected) opener.focus({ preventScroll: true });
    });
    content.addEventListener('change', event => {
        const id = store.getState().modalId;
        if (event.target.matches('[data-modal-weight]')) store.select(id, { variantId: event.target.value });
        if (event.target.matches('[data-modal-grind]')) store.select(id, { grind: event.target.value });
    });
    content.addEventListener('click', event => {
        const step = event.target.closest('[data-quantity-step]');
        if (step) {
            const state = store.getState();
            store.select(state.modalId, { quantity: state.selections[state.modalId].quantity + Number(step.dataset.quantityStep) });
            return;
        }
        const button = event.target.closest('[data-modal-add]');
        if (button) onAdd(store.getState().modalId, button, true);
    });
    function sync(state) {
        if (!state.modalId) return;
        const product = state.products.find(p => p.id === state.modalId);
        const selection = state.selections[product.id];
        const variant = selectedVariant(state, product.id);
        if (renderedId !== product.id) {
            renderedId = product.id;
            content.innerHTML = `<div class="catalog-modal-layout"><div>${imageMarkup(product, true)}</div><div class="catalog-modal-info"><p class="catalog-eyebrow">${e(categories[product.category])}</p><h2 id="product-modal-title">${e(product.name)}</h2><p>${e(product.description)}</p>
            ${product.type === 'coffee' ? `<dl class="catalog-specs"><div><dt>Походження</dt><dd>${e(product.country || 'Не вказано')}</dd></div><div><dt>Регіон</dt><dd>${e(product.region || 'Не вказано')}</dd></div><div><dt>Обсмажування</dt><dd>${e(roasts[product.roast] || 'Не вказано')}</dd></div><div><dt>Ноти</dt><dd>${e(product.tastingNotes.join(', ') || 'Не вказано')}</dd></div></dl>${product.flavorProfile ? `<div class="catalog-flavor"><h3>Смаковий профіль</h3>${Object.entries(product.flavorProfile).map(([key, value]) => `<label>${({ acidity: 'Кислотність', sweetness: 'Солодкість', body: 'Тіло', bitterness: 'Гіркота' })[key]}<meter min="0" max="5" value="${value}" aria-label="${({ acidity: 'Кислотність', sweetness: 'Солодкість', body: 'Тіло', bitterness: 'Гіркота' })[key]}">${value} з 5</meter><span>${value}/5</span></label>`).join('')}</div>` : ''}` : ''}
            <div class="catalog-modal-options">${product.type === 'coffee' ? `<label>Вага<select data-modal-weight>${variantOptions(product, selection.variantId)}</select></label><label>Помел<select data-modal-grind>${product.grinds.map(g => `<option value="${g}">${grinds[g]}</option>`).join('')}</select></label>` : ''}<div><span id="modal-quantity-label">Кількість</span><div class="catalog-quantity" role="group" aria-labelledby="modal-quantity-label"><button type="button" data-quantity-step="-1" aria-label="Зменшити кількість">−</button><output data-modal-quantity aria-live="polite">${selection.quantity}</output><button type="button" data-quantity-step="1" aria-label="Збільшити кількість">+</button></div></div></div>
            
            <p data-modal-note class="catalog-hint"></p><div class="catalog-modal-total"><span>Разом</span><strong data-modal-total aria-live="polite"></strong></div><button class="catalog-button" type="button" data-modal-add>Додати в кошик</button><p data-modal-status role="status" aria-live="polite"></p></div></div>`;
            bindImageFallback(content);
        }
        const weight = content.querySelector('[data-modal-weight]');
        const grind = content.querySelector('[data-modal-grind]');
        if (weight) weight.value = selection.variantId;
        if (grind) grind.value = selection.grind;
        const quantity = content.querySelector('[data-modal-quantity]');
        quantity.textContent = selection.quantity;
        content.querySelector('[data-quantity-step="-1"]').disabled = selection.quantity <= 1;
        content.querySelector('[data-quantity-step="1"]').disabled = selection.quantity >= 99;
        content.querySelector('[data-modal-total]').textContent = money(variant.priceKop * selection.quantity);
        content.querySelector('[data-modal-note]').textContent = `${money(variant.priceKop)} за одиницю${!product.available || !variant.available ? ' · немає в наявності' : ''}`;
        content.querySelector('[data-modal-add]').disabled = !product.available || !variant.available;
    }
    store.subscribe((state, change) => {
        if (!state.modalId) return;
        if (change.type === 'modal') {
            opener = document.activeElement;
            sync(state);
            if (!locked) { previousOverflow = document.documentElement.style.overflow; locked = true; }
            dialog.showModal();
            document.documentElement.style.overflow = 'hidden';
            dialog.querySelector('.catalog-modal-close').focus();
        } else if (change.type === 'selection' && change.id === state.modalId) sync(state);
    });
}
