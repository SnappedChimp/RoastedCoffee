import { catalog } from '../catalog.js';
import { validateBlend } from './blend.js';

export const sensoryKeys = ['acidity', 'sweetness', 'bitterness', 'body', 'aroma'];
export function calculateSensory(blend, source = catalog) {
    if (validateBlend(blend, source).length) return null;
    try {
        const profile = {};
        for (const key of sensoryKeys) {
            let total = 0;
            for (const component of blend.components) {
                const value = source.roastVariants.find(v => v.id === component.roastVariantId).sensory[key];
                if (!Number.isFinite(value) || value < source.metadata.sensoryScale.min || value > source.metadata.sensoryScale.max) return null;
                total += value * component.percentage / 100;
            }
            profile[key] = total;
        }
        return profile;
    } catch { return null; }
}
