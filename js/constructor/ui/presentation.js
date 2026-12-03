import { catalog } from '../catalog.js';

export const formatMoney = amount => Number.isSafeInteger(amount) && amount >= 0
    ? `${(amount / 100).toFixed(2).replace('.', ',')} ₴` : '— ₴';

export function ingredientLines(state) {
    const label = (items, id) => items.find(item => item.id === id)?.label || 'Невідомий інгредієнт';
    const lines = [];
    if (state.coffee.shots > 0) lines.push(`Еспресо · порцій: ${state.coffee.shots}`);
    if (state.milk.volumeMl > 0) lines.push(`${label(catalog.milks, state.milk.typeId)} молоко · ${state.milk.volumeMl} мл`);
    if (state.water.volumeMl > 0) lines.push(`Вода · ${state.water.volumeMl} мл`);
    state.syrups.filter(item => item.volumeMl > 0).forEach(item => lines.push(`Сироп ${label(catalog.syrups, item.syrupId)} · ${item.volumeMl} мл`));
    state.extras.filter(item => item.amountG > 0).forEach(item => lines.push(`${label(catalog.extras, item.extraId)} · 1 стандартна порція (${item.amountG} г)`));
    return lines;
}

export function canComplete(results) {
    return results.isValid && results.errors.length === 0 && results.pricing.isValid &&
        Number.isSafeInteger(results.pricing.totalKop) && results.pricing.totalKop >= 0;
}
