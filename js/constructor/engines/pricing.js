import { activeBlend, validateBlend, describeBlend } from './blend.js';
import { catalog } from '../catalog.js';
import { calculateCapacity } from './capacity.js';
import { inputErrors, issue, available } from './checks.js';

// A pricing-only boundary: future specialty selection needs no changes to line arithmetic.
export function resolvePricedBlend(state, source) {
    return activeBlend(state, source)?.components;
}

export function calculatePricing(state, source = catalog) {
    const errors = inputErrors(state, source);
    const result = { isValid: false, lines: [], totalKop: null, errors };
    if (errors.length) return result;
    try {
        const blendErrors = validateBlend(activeBlend(state, source), source);
        if (blendErrors.length) { errors.push(...blendErrors); return result; }
        function add(id, label, quantity, unit, tariff) {
            if (!tariff || !Number.isSafeInteger(tariff.amountKop) || tariff.amountKop < 0 || tariff.currency !== 'UAH' ||
                tariff.per !== unit || typeof tariff.quantity !== 'number' || !Number.isFinite(tariff.quantity) || tariff.quantity <= 0) {
                errors.push(issue('MISSING_TARIFF', `Відсутній або некоректний тариф: ${label}.`, id)); return;
            }
            const amountKop = Math.round(quantity * tariff.amountKop / tariff.quantity);
            if (!Number.isSafeInteger(amountKop) || amountKop < 0) { errors.push(issue('INVALID_PRICE', `Неможливо обчислити: ${label}.`, id)); return; }
            result.lines.push({ id, label, quantity, unit, amountKop });
        }
        add('preparation', 'Приготування', 1, 'drink', source.tariffs?.preparation);
        if (state.coffee.shots > 0) {
            const base = available(source.coffeeBases, 'base-espresso');
            add('espresso', 'Приготування еспресо', state.coffee.shots, 'shot', base?.tariff);
            const blend = describeBlend(state, source);
            if (!blend) errors.push(issue('INVALID_BLEND', 'Неможливо визначити масу кавової основи.', 'specialty'));
            else for (const component of blend.components) {
                add(component.variant.id, `Зерно: ${component.bean.label} · ${component.roastLabel} · ${component.massG.toFixed(2)} г`,
                    component.massG, 'gram', component.variant.tariff);
            }
        }
        if (state.milk.volumeMl > 0) add('milk', 'Молоко', state.milk.volumeMl, 'ml', available(source.milks, state.milk.typeId)?.tariff);
        // Water is optional only when the tariff is absent entirely; null/invalid is an error.
        if (state.water.volumeMl > 0 && Object.hasOwn(source.tariffs, 'water')) add('water', 'Вода', state.water.volumeMl, 'ml', source.tariffs.water);
        for (const item of state.syrups) if (item.volumeMl > 0) {
            const entity = available(source.syrups, item.syrupId);
            add(item.syrupId, `Сироп: ${entity.label}`, item.volumeMl, 'ml', entity.tariff);
        }
        for (const item of state.extras) if (item.amountG > 0) {
            const entity = available(source.extras, item.extraId);
            add(item.extraId, entity.label, item.amountG, 'gram', entity.tariff);
        }
        const cup = calculateCapacity(state, source).selectedCup;
        if (cup) add('cup', `Чашка: ${cup.label}`, 1, 'cup', cup.tariff);
        else errors.push(issue('UNPRICED_CUP', 'Ціну не визначено: немає відповідної чашки.'));
        const total = result.lines.reduce((sum, line) => sum + line.amountKop, 0);
        if (!Number.isSafeInteger(total)) errors.push(issue('INVALID_PRICE', 'Підсумкова вартість поза допустимим діапазоном.'));
        if (!errors.length) { result.totalKop = total; result.isValid = true; }
    } catch { errors.push(issue('INVALID_PRICING_INPUT', 'Неможливо визначити ціну за наявними даними.')); }
    if (errors.length) result.lines = [];
    return result;
}
