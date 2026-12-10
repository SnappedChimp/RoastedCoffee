import { normalizeConfiguration, configurationKey } from '../constructor/configuration.js';
import { deriveResults } from '../constructor/engines/validation.js';
import { getRecipeName } from '../constructor/engines/recipe.js';
export const CART_KEY = 'roastedcoffee:cart:v1';
export const MAX_QUANTITY = 99;
const copy = value => structuredClone(value);
const quantity = value => { if (!Number.isSafeInteger(value) || value < 1 || value > MAX_QUANTITY) throw new Error('Кількість має бути від 1 до 99.'); return value; };
const identity = item => item.type === 'custom_drink' ? 'drink:' + configurationKey(item.configuration) : JSON.stringify([item.productId, item.variantId, item.weight, item.grind]);

// DOM-free store. Storage and product repository are supplied by the application boundary.
export function createCartStore({ products, storage, createId = () => crypto.randomUUID() }) {
    let items = [];
    let notice = '';
    const listeners = new Set();
    function normalize(raw, itemId = raw.itemId) {
        const common = { itemId, quantity: quantity(raw.quantity) };
        if (typeof itemId !== 'string' || !itemId || itemId.length > 100) throw new Error('Некоректна позиція.');
        if (raw.type === 'custom_drink') {
            const configuration = normalizeConfiguration(raw.configuration);
            const result = deriveResults(configuration);
            if (!result.isValid || !result.pricing.isValid || !Number.isSafeInteger(result.pricing.totalKop) || result.pricing.totalKop < 0) throw new Error('Перевірте конфігурацію напою.');
            return { ...common, type: 'custom_drink', name: getRecipeName(configuration), mode: configuration.mode, configuration, unitPrice: result.pricing.totalKop };
        }
        if (!['product', 'coffee', 'accessory'].includes(raw.type)) throw new Error('Невідомий тип товару.');
        const product = products.find(p => p.id === raw.productId);
        const variant = product?.variants.find(v => v.id === raw.variantId);
        if (!product?.available || !variant?.available) throw new Error('Товар або фасування недоступні.');
        const grind = product.type === 'coffee' ? (raw.grind ?? product.grinds[0]) : null;
        if (product.type === 'coffee' && !product.grinds.includes(grind)) throw new Error('Недоступний помел.');
        if (!Number.isSafeInteger(variant.priceKop) || variant.priceKop < 0) throw new Error('Невідома ціна.');
        return { ...common, type: 'product', productId: product.id, variantId: variant.id, name: product.name,
            image: copy(product.image), weight: variant.weightGrams, grind, unitPrice: variant.priceKop };
    }
    function read() {
        const raw = storage.getItem(CART_KEY);
        if (!raw) return [];
        let data;
        try { data = JSON.parse(raw); } catch { notice = 'Пошкоджений кошик не вдалося відновити.'; return []; }
        if (data?.version !== 1 || !Array.isArray(data.items) || data.items.length > 300) { notice = 'Застарілий формат кошика не відновлено.'; return []; }
        const restored = [];
        const ids = new Set();
        for (const entry of data.items) {
            try {
                const item = normalize(entry);
                if (ids.has(item.itemId)) throw new Error();
                ids.add(item.itemId);
                const same = restored.find(other => identity(other) === identity(item));
                if (same) same.quantity = quantity(same.quantity + item.quantity);
                else restored.push(item);
            } catch { notice = 'Частину недоступних або некоректних позицій не відновлено.'; }
        }
        return restored;
    }
    function emit() { for (const listener of listeners) { try { listener(copy(items)); } catch (error) { console.error('Cart subscriber failed', error); } } }
    function refresh() {
        try { items = read(); } catch { notice = 'Сховище кошика недоступне. Зміни не зберігатимуться.'; }
        emit();
    }
    function commit(operation) {
        // Read immediately before writing so other-tab changes are included.
        let latest;
        try { latest = read(); } catch { throw new Error('Не вдалося прочитати кошик. Зміни не збережено.'); }
        const next = operation(copy(latest));
        if (next.length > 300 || !Number.isSafeInteger(next.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0))) throw new Error('Перевищено допустимий розмір кошика.');
        try { storage.setItem(CART_KEY, JSON.stringify({ version: 1, items: next })); }
        catch { throw new Error('Не вдалося зберегти кошик. Перевірте доступ до сховища браузера.'); }
        items = next; notice = ''; emit();
        return { persisted: true };
    }
    refresh();
    const store = {
        addItem(raw) { return commit(next => {
            const item = normalize(raw, createId());
            const existing = next.find(other => identity(other) === identity(item));
            if (existing) existing.quantity = quantity(existing.quantity + item.quantity);
            else next.push(item);
            return next;
        }); },
        removeItem(itemId) { return commit(next => next.filter(item => item.itemId !== itemId)); },
        updateQuantity(itemId, value) { quantity(value); return commit(next => {
            const item = next.find(item => item.itemId === itemId);
            if (!item) throw new Error('Позиція більше не існує.');
            item.quantity = value; return next;
        }); },
        updateConfiguration(itemId, configuration, expectedConfiguration) { return commit(next => {
            const index = next.findIndex(item => item.itemId === itemId && item.type === 'custom_drink');
            if (index < 0) throw new Error('Напій уже видалено з кошика.');
            if (expectedConfiguration && configurationKey(next[index].configuration) !== configurationKey(expectedConfiguration)) throw new Error('Напій змінено в іншій вкладці. Відкрийте редагування повторно.');
            const updated = normalize({ ...next[index], configuration });
            const duplicate = next.find(item => item.itemId !== itemId && identity(item) === identity(updated));
            if (duplicate) updated.quantity = quantity(updated.quantity + duplicate.quantity);
            next[index] = updated;
            return next.filter(item => item !== duplicate);
        }); },
        getItems: () => copy(items),
        getItemCount: () => items.reduce((sum, item) => sum + item.quantity, 0),
        getSubtotal: () => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
        clear: (expectedItems) => commit(latest => {
            if (expectedItems && JSON.stringify(latest) !== JSON.stringify(expectedItems)) throw new Error('Кошик змінився. Перегляньте підсумок і підтвердьте замовлення повторно.');
            return [];
        }),
        subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
        refresh, getNotice: () => notice,
        // Checkout consumes a fresh snapshot, never mutable internal references.
        getCheckoutData: () => ({ currency: 'UAH', items: copy(items), subtotal: store.getSubtotal() }),
    };
    return Object.freeze(store);
}
