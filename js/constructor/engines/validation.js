import { activeBlend, validateBlend, describeBlend } from './blend.js';
import { calculateSensory } from './sensory.js';
import { catalog } from '../catalog.js';
import { calculateCapacity } from './capacity.js';
import { calculatePricing } from './pricing.js';
import { issue } from './checks.js';

export function deriveResults(state, source = catalog) {
    const capacity = calculateCapacity(state, source);
    const pricing = calculatePricing(state, source);
    const errors = [...capacity.errors, ...pricing.errors];
    try {
        if (state?.coffee?.shots === 0) errors.push(issue('COFFEE_REQUIRED', 'Додайте хоча б одну порцію еспресо.', 'coffee.shots'));
    } catch { errors.push(issue('INVALID_INPUT', 'Некоректна конфігурація.')); }
    let sensory = null;
    const warnings = [issue('DEMONSTRATION', 'Демонстраційні тарифи та місткість: враховано резерв чашки та лід; піна й об’єм сухих добавок не моделюються.')];
    try {
        if (state?.mode === 'specialty') {
            const blend = activeBlend(state, source);
            errors.push(...validateBlend(blend, source));
            if (!validateBlend(blend, source).length) {
                const profile = calculateSensory(blend, source);
                if (!profile) warnings.push(issue('INVALID_SENSORY', 'Профіль недоступний: сенсорні дані зерен некоректні або неповні.', 'specialty'));
                else if (state.coffee?.shots > 0) sensory = profile;
            }
        }
    } catch { errors.push(issue('INVALID_BLEND', 'Некоректний бленд.', 'specialty')); }
    const unique = [...new Map(errors.map((error) => [`${error.code}:${error.field}`, error])).values()];
    return { capacity, pricing, sensory, blend: describeBlend(state, source), isValid: unique.length === 0, errors: unique, warnings };
}

export function validateConfiguration(state, source = catalog) {
    const { isValid, errors, warnings } = deriveResults(state, source);
    return { isValid, errors, warnings };
}
