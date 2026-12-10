import { loadProducts } from '../catalog/data-access.js';
import { createCartStore, CART_KEY } from './cart-store.js';
import { connectCartStore } from './integration.js';
let pending;
export function getCartStore() {
    if (!pending) pending = loadProducts().then(products => {
        const storage = { getItem: key => window.localStorage.getItem(key), setItem: (key, value) => window.localStorage.setItem(key, value) };
        const base = createCartStore({ products, storage });
        // Serialize simultaneous tab writes where Web Locks are supported.
        // Every mutation still reads the latest persisted state inside the lock.
        const mutations = ['addItem', 'removeItem', 'updateQuantity', 'updateConfiguration', 'clear'];
        const store = Object.freeze({ ...base, ...Object.fromEntries(mutations.map(name => [name, async (...args) => {
            const apply = () => base[name](...args);
            return navigator.locks ? navigator.locks.request(CART_KEY, apply) : apply();
        }])) });
        connectCartStore({ addItem: item => store.addItem(item), getCount: store.getItemCount, subscribe: store.subscribe });
        window.addEventListener('storage', event => { if (event.key === CART_KEY || event.key === null) store.refresh(); });
        window.addEventListener('pageshow', () => store.refresh());
        return store;
    }).catch(error => { pending = null; throw error; });
    return pending;
}
