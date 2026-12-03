export const issue = (code, message, field = null) => ({ code, message, field });
export const inRange = (value, range) => typeof value === 'number' && Number.isFinite(value) && !!range &&
    value >= range.min && value <= range.max && range.step > 0 && Number.isInteger((value - range.min) / range.step);
export const available = (items, id) => Array.isArray(items) ? items.find((item) => item?.id === id && item.available !== false) : undefined;

// Shared defensive input boundary. Zero espresso is editable; completion validation handles it.
export function inputErrors(state, source) {
    const errors = [];
    try {
        if (!state || typeof state !== 'object' || Array.isArray(state)) throw new Error();
        const check = (value, range, field) => { if (!inRange(value, range)) errors.push(issue('INVALID_NUMBER', `Некоректна кількість: ${field}.`, field)); };
        check(state.coffee?.shots, source.ranges.shots, 'coffee.shots');
        check(state.milk?.volumeMl, source.ranges.milkVolumeMl, 'milk.volumeMl');
        check(state.water?.volumeMl, source.ranges.waterVolumeMl, 'water.volumeMl');
        if (!source.modes.includes(state.mode)) errors.push(issue('UNKNOWN_MODE', 'Невідомий режим.'));
        if (!available(source.temperatures, state.temperature)) errors.push(issue('UNKNOWN_TEMPERATURE', 'Оберіть режим подачі.'));
        if (state.milk?.volumeMl > 0 ? !available(source.milks, state.milk?.typeId) : state.milk?.typeId !== null)
            errors.push(issue('UNKNOWN_MILK', 'Тип молока не відповідає його кількості.', 'milk.typeId'));
        for (const [key, idKey, amountKey, range] of [
            ['syrups', 'syrupId', 'volumeMl', source.ranges.syrupVolumeMl],
            ['extras', 'extraId', 'amountG', source.ranges.extraAmountG],
        ]) {
            if (!Array.isArray(state[key])) { errors.push(issue('INVALID_LIST', `Некоректний список ${key}.`, key)); continue; }
            const ids = new Set();
            for (const entry of state[key]) {
                const entity = available(source[key], entry?.[idKey]);
                if (!entity || ids.has(entry?.[idKey])) errors.push(issue('UNKNOWN_OR_DUPLICATE_ID', 'Невідомий або повторений інгредієнт.', key));
                ids.add(entry?.[idKey]);
                check(entry?.[amountKey], range, key);
                if (key === 'extras' && entity && entry?.amountG !== entity.standardPortionG) errors.push(issue('INVALID_PORTION', 'Добавка має відповідати стандартній порції.', key));
            }
        }
        if (Array.isArray(state.syrups) && state.syrups.reduce((sum, item) => sum + (item?.volumeMl ?? NaN), 0) > source.limits.totalSyrupVolumeMl)
            errors.push(issue('SYRUP_LIMIT', `Сиропи: максимум ${source.limits.totalSyrupVolumeMl} мл.`, 'syrups'));
        if (!source.cupSelectionModes.includes(state.cup?.selectionMode) ||
            (state.cup.selectionMode === 'auto' ? state.cup.manualSizeId !== null : !available(source.cups, state.cup.manualSizeId)))
            errors.push(issue('INVALID_CUP', 'Оберіть коректний режим і розмір чашки.', 'cup'));
    } catch {
        errors.push(issue('INVALID_INPUT', 'Дані конфігурації або каталогу неповні.'));
    }
    return errors;
}
