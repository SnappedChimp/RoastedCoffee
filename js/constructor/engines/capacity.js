import { catalog } from '../catalog.js';
import { inputErrors, issue, available } from './checks.js';

export function calculateCapacity(state, source = catalog) {
    const errors = inputErrors(state, source);
    const result = { isValid: false, totalVolumeMl: null, requiredCapacityMl: null, selectedCup: null, volumes: null, suggestedCup: null, errors };
    if (errors.length) return result;
    try {
        const espresso = source.coffeeBases.find((item) => item.id === 'base-espresso');
        const ice = source.capacity.iceVolumeMl[state.temperature];
        const reserve = source.capacity.reserveMl;
        if (![ice, reserve, espresso?.volumeMlPerShot].every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)) throw new Error();
        const cups = source.cups.filter((cup) => cup.available !== false);
        if (cups.some((cup) => !Number.isFinite(cup.capacityMl) || cup.capacityMl <= 0)) throw new Error();
        result.volumes = { espresso: state.coffee.shots * espresso.volumeMlPerShot,
            milk: state.milk.volumeMl, water: state.water.volumeMl,
            syrups: state.syrups.reduce((sum, item) => sum + item.volumeMl, 0), ice };
        const total = Object.values(result.volumes).reduce((sum, volume) => sum + volume, 0);
        if (!Number.isFinite(total + reserve)) throw new Error();
        result.totalVolumeMl = total;
        result.requiredCapacityMl = total + reserve;
        const fitting = [...cups].sort((a, b) => a.capacityMl - b.capacityMl).find((cup) => cup.capacityMl >= result.requiredCapacityMl) || null;
        result.selectedCup = state.cup.selectionMode === 'auto' ? fitting : available(cups, state.cup.manualSizeId);
        if (!result.selectedCup) errors.push(issue('NO_FITTING_CUP', 'Напій із резервом не вміщується в жодну доступну чашку.', 'cup'));
        else if (result.selectedCup.capacityMl < result.requiredCapacityMl) {
            result.suggestedCup = fitting;
            errors.push(issue('CUP_OVERFLOW', `Напій перевищує місткість вибраної чашки.${fitting ? ` Підійде ${fitting.label}.` : ' Більшої відповідної чашки немає.'}`, 'cup'));
        }
        result.isValid = errors.length === 0;
    } catch { errors.push(issue('INVALID_CAPACITY_MODEL', 'Неможливо визначити місткість: перевірте модель каталогу.')); }
    return result;
}
