// Replace this boundary with an API client without changing the catalog UI.
export async function loadProducts() {
    const response = await fetch(new URL('../../data/products.json', import.meta.url));
    if (!response.ok) throw new Error('Catalog unavailable');
    const data = await response.json();
    if (data.currency !== 'UAH' || !Array.isArray(data.products)) throw new Error('Invalid catalog');
    const ids = new Set();
    for (const product of data.products) {
        if (!product.id || ids.has(product.id) || !Array.isArray(product.variants) || !product.variants.length ||
            !product.variants.every(v => v.id && Number.isSafeInteger(v.priceKop) && v.priceKop >= 0) ||
            !product.variants.some(v => v.id === product.defaultVariantId)) throw new Error('Invalid product');
        ids.add(product.id);
    }
    return data.products;
}
