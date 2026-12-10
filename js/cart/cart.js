import { getCartStore } from './runtime.js';
import { createCartDrawer } from './cart-drawer.js';
import { subscribeCart, addCartItem } from './integration.js';
const drawer = createCartDrawer(getCartStore);
export const openCart = trigger => drawer.open(trigger);
const toast = document.createElement('p');
toast.className = 'rc-cart-toast'; toast.hidden = true; toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite');
document.body.append(toast);
let timer;
function announce(message) { clearTimeout(timer); toast.textContent = message; toast.hidden = false; timer = setTimeout(() => { toast.hidden = true; }, 6000); }
document.addEventListener('click', event => {
 const button = event.target.closest('[data-cart-open]');
 if (!button) return;
 event.preventDefault();
 button.setAttribute('aria-controls', 'roastedcoffee-cart');
 button.setAttribute('aria-haspopup', 'dialog');
 drawer.open(button);
});
subscribeCart(count => {
    document.querySelectorAll('[data-cart-count]').forEach(node => { node.textContent = count > 99 ? '99+' : count; node.hidden = count === 0; node.setAttribute('aria-hidden', 'true'); });
    document.querySelectorAll('[data-cart-open]').forEach(button => button.setAttribute('aria-label', `Відкрити кошик, одиниць: ${count}`));
});
getCartStore().then(store => { if (store.getNotice()) announce(store.getNotice()); }).catch(() => announce('Кошик не завантажився. Спробуйте відкрити його повторно.'));
// The landing uses the same validated product path as the full catalog.
document.querySelectorAll('[data-cart-product]').forEach(button => button.addEventListener('click', async () => {
    if (button.disabled) return;
    button.disabled = true;
    try {
        await getCartStore();
        const result = await addCartItem({ type: 'product', productId: button.dataset.cartProduct, variantId: button.dataset.cartVariant, grind: 'whole', quantity: 1 });
        announce(result.message);
    } catch { announce('Не вдалося завантажити кошик. Товар не додано.'); }
    finally { button.disabled = false; }
}));
