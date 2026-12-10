export const categories = { all: 'Уся продукція', blends: 'Фірмові купажі', 'single-origin': 'Single Origin', decaf: 'Decaf', accessories: 'Аксесуари' };
export const roasts = { light: 'Світле', medium: 'Середнє', dark: 'Темне' };
export const grinds = { whole: 'Ціле зерно', espresso: 'Для еспресо', filter: 'Для фільтра', turkish: 'Для турки' };
export const money = amount => new Intl.NumberFormat('uk-UA', { style: 'currency', currency: 'UAH', maximumFractionDigits: 2 }).format(amount / 100);
export const weightLabel = weight => weight === 1000 ? '1 кг' : weight ? `${weight} г` : '1 шт.';
const defaults = () => ({ query: '', category: 'all', country: '', roast: '', sort: 'recommended' });
export const normalizeSearch = text => String(text).toLocaleLowerCase('uk-UA').trim().replace(/\s+/g, ' ');
export const basePrice = product => Math.min(...(product.variants.some(v => v.available) ? product.variants.filter(v => v.available) : product.variants).map(v => v.priceKop));
// Shared search matcher for both the grid and autocomplete. Higher scores favor names.
export function searchRelevance(product, query) {
    const normalized = normalizeSearch(query);
    const terms = normalized.split(' ').filter(Boolean);
    const name = normalizeSearch(product.name);
    const haystack = normalizeSearch([product.name, product.country || '', ...product.tastingNotes].join(' '));
    if (!terms.every(term => haystack.includes(term))) return -1;
    if (!normalized) return 0;
    if (name === normalized) return 4;
    if (name.startsWith(normalized)) return 3;
    if (terms.every(term => name.includes(term))) return 2;
    return 1;
}
export function selectProducts({ products, filters }) {
    const result = products.filter(p => searchRelevance(p, filters.query) >= 0 &&
        (filters.category === 'all' || p.category === filters.category) &&
        (!filters.country || p.country === filters.country) && (!filters.roast || p.roast === filters.roast));
    if (filters.sort === 'price-asc') result.sort((a, b) => basePrice(a) - basePrice(b));
    if (filters.sort === 'price-desc') result.sort((a, b) => basePrice(b) - basePrice(a));
    return result;
}
export function selectSuggestions(state) {
    if (!normalizeSearch(state.filters.query)) return [];
    return selectProducts(state).sort((a, b) => searchRelevance(b, state.filters.query) - searchRelevance(a, state.filters.query)).slice(0, 5);
}
export function createCatalogStore() {
    let state = { products: [], filters: defaults(), selections: {}, modalId: null };
    const listeners = new Set();
    const emit = change => listeners.forEach(listener => listener(state, change));
    return {
        getState: () => state,
        subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
        setProducts(products) {
            state = { ...state, products, selections: Object.fromEntries(products.map(p => [p.id, { variantId: p.defaultVariantId, grind: p.grinds[0] || null, quantity: 1 }])) };
            emit({ type: 'products' });
        },
        filter(patch) { state = { ...state, filters: { ...state.filters, ...patch } }; emit({ type: 'filters' }); },
        reset() { state = { ...state, filters: defaults() }; emit({ type: 'reset' }); },
        select(id, patch) {
            const product = state.products.find(p => p.id === id);
            if (!product) return;
            const next = { ...state.selections[id], ...patch };
            if (!product.variants.some(v => v.id === next.variantId) ||
                (product.type === 'coffee' && !product.grinds.includes(next.grind)) ||
                !Number.isSafeInteger(next.quantity) || next.quantity < 1 || next.quantity > 99) return;
            state = { ...state, selections: { ...state.selections, [id]: next } };
            emit({ type: 'selection', id });
        },
        open(id) { if (!state.products.some(p => p.id === id)) return; state = { ...state, modalId: id }; emit({ type: 'modal' }); },
        close() { state = { ...state, modalId: null }; emit({ type: 'modal' }); },
    };
}
export function selectedVariant(state, id) {
    return state.products.find(p => p.id === id)?.variants.find(v => v.id === state.selections[id]?.variantId);
}
