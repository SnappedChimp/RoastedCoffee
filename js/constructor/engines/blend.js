import { catalog } from '../catalog.js';
import { available, inRange, issue } from './checks.js';

export function validateBlend(blend, source = catalog) {
    try {
        const components = blend?.components;
        if (!Array.isArray(components) || !components.length) throw new Error();
        const ids = new Set();
        for (const item of components) {
            const variant = available(source.roastVariants, item?.roastVariantId);
            if (!variant || !available(source.beans, variant.beanId) || !available(source.roastLevels, variant.roastLevelId) || ids.has(variant.id) ||
                !Number.isFinite(item.percentage) || item.percentage <= 0) throw new Error();
            ids.add(variant.id);
        }
        if (components.reduce((sum, item) => sum + item.percentage, 0) !== 100) throw new Error();
        if (blend.blendType === 'single-origin') {
            if (components.length !== 1) throw new Error();
        } else if (blend.blendType === 'custom-blend') {
            if (components.length !== 2 || !components.every(item => inRange(item.percentage, source.ranges.blendPercentage))) throw new Error();
        } else if (blend.blendType === 'signature-blend') {
            const standard = available(source.blends, source.defaultBlendId)?.components;
            if (!standard || standard.length !== components.length || !standard.every(item =>
                components.some(other => other.roastVariantId === item.roastVariantId && other.percentage === item.percentage))) throw new Error();
        } else throw new Error();
        return [];
    } catch { return [issue('INVALID_BLEND', 'Оберіть доступні різні компоненти та коректні пропорції бленду.', 'specialty')]; }
}

export function activeBlend(state, source = catalog) {
    return state?.mode === 'classic'
        ? { blendType: 'signature-blend', components: available(source.blends, source.defaultBlendId)?.components }
        : state?.specialty;
}

export function changeBlend(current, action, source = catalog) {
    try {
        let next = structuredClone(current);
        if (action.type === 'SET_BLEND_TYPE') {
            if (!source.blendTypes.some(type => type.id === action.blendType) ||
                action.blendType === current.blendType) return current;
            // Only inactive drafts are stored. Active components have one authoritative location.
            const drafts = structuredClone(current.drafts || {});
            if (current.blendType !== 'signature-blend') drafts[current.blendType] = structuredClone(current.components);
            const restored = { blendType: action.blendType, components: drafts[action.blendType] };
            if (action.blendType !== 'signature-blend' && !validateBlend(restored, source).length) {
                next = restored;
            } else if (action.blendType === 'signature-blend') {
                const standard = available(source.blends, source.defaultBlendId)?.components;
                next = { blendType: action.blendType, components: structuredClone(standard) };
            } else if (action.blendType === 'single-origin') {
                next = { blendType: action.blendType, components: [{ ...current.components[0], percentage: 100 }] };
            } else {
                const first = current.components[0].roastVariantId;
                const second = current.components[1]?.roastVariantId ||
                    source.roastVariants.find(v => v.available !== false && v.id !== first)?.id;
                next = { blendType: action.blendType, components: [
                    { roastVariantId: first, percentage: 50 }, { roastVariantId: second, percentage: 50 },
                ] };
            }
            delete drafts[action.blendType];
            if (Object.keys(drafts).length) next.drafts = drafts;
        } else if (action.type === 'SET_BLEND_COMPONENT') {
            if (current.blendType === 'signature-blend' || !Number.isInteger(action.index) ||
                !next.components[action.index]) return current;
            next.components[action.index].roastVariantId = action.roastVariantId;
        } else if (action.type === 'SET_BLEND_SHARE') {
            if (current.blendType !== 'custom-blend' || !inRange(action.percentage, source.ranges.blendPercentage)) return current;
            next.components[0].percentage = action.percentage;
            next.components[1].percentage = 100 - action.percentage;
        } else return current;
        return validateBlend(next, source).length ? current : next;
    } catch { return current; }
}

// One derived description of the active blend for UI and gram-based pricing.
export function describeBlend(state, source = catalog) {
    try {
        const blend = activeBlend(state, source);
        if (validateBlend(blend, source).length) return null;
        const dose = available(source.coffeeBases, 'base-espresso')?.beanDoseGPerShot;
        if (!inRange(state.coffee?.shots, source.ranges.shots) || !Number.isFinite(dose) || dose <= 0) return null;
        const totalMassG = state.coffee.shots * dose;
        if (!Number.isFinite(totalMassG)) return null;
        const components = blend.components.map(component => {
            const variant = available(source.roastVariants, component.roastVariantId);
            const bean = available(source.beans, variant.beanId);
            const roast = available(source.roastLevels, variant.roastLevelId);
            return { ...component, massG: totalMassG * component.percentage / 100,
                bean, variant, roastLabel: roast?.label || 'Невідоме обсмажування' };
        });
        return { components, totalMassG, totalPercentage: components.reduce((sum,c) => sum+c.percentage,0) };
    } catch { return null; }
}
