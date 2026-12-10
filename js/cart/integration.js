// Shared integration boundary. runtime.js connects the one persistent Cart Store.
// Provider: addItem(item) -> Promise<{ persisted: true }>, getCount() -> number,
// subscribe(listener) -> unsubscribe. Register after the central Store is ready.
let provider = null;
let unsubscribe = null;
const listeners = new Set();
const notify = () => listeners.forEach(listener => listener(getCartCount()));
export function connectCartStore(store) {
    if (typeof store?.addItem !== 'function' || typeof store?.getCount !== 'function') throw new TypeError('Invalid Cart Store');
    unsubscribe?.();
    provider = store;
    unsubscribe = typeof store.subscribe === 'function' ? store.subscribe(notify) : null;
    notify();
    return () => { if (provider !== store) return; unsubscribe?.(); unsubscribe = null; provider = null; notify(); };
}
export function getCartCount() {
    try { const count = provider?.getCount() ?? 0; return Number.isSafeInteger(count) && count >= 0 ? count : 0; }
    catch { return 0; }
}
export function subscribeCart(listener) { listeners.add(listener); listener(getCartCount()); return () => listeners.delete(listener); }
export async function addCartItem(item) {
    if (!provider) return { ok: false, message: 'Кошик поки недоступний. Товар не додано.' };
    try {
        const result = await provider.addItem(Object.freeze({ ...item }));
        if (result?.persisted !== true) return { ok: false, message: 'Збереження товару не підтверджено. Перевірте кошик перед повторною спробою.' };
        notify();
        return { ok: true, message: 'Товар додано до кошика.' };
    } catch (error) { return { ok: false, message: error.message || 'Не вдалося зберегти товар.' }; }
}
