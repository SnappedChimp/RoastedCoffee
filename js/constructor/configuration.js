import { catalog } from './catalog.js';
import { presets } from './presets.js';
import { inputErrors } from './engines/checks.js';
import { validateBlend } from './engines/blend.js';
// Copy only recipe data. UI state and arbitrary stored properties never enter the constructor.
export function normalizeConfiguration(value) {
    if (!value || (value.recipeId !== null && !presets.some(p => p.id === value.recipeId))) throw new Error('Невідомий рецепт.');
    const components = list => list.map(c => ({ roastVariantId: c.roastVariantId, percentage: c.percentage }));
    const specialty = { blendType: value.specialty.blendType, components: components(value.specialty.components) };
    if (validateBlend(specialty).length) throw new Error('Некоректний склад бленду.');
    if (value.specialty.drafts) {
        specialty.drafts = {};
        for (const type of ['single-origin', 'custom-blend']) {
            if (!value.specialty.drafts[type]) continue;
            const draft = { blendType: type, components: components(value.specialty.drafts[type]) };
            if (!validateBlend(draft).length) specialty.drafts[type] = draft.components;
        }
    }
    const copy = { mode: value.mode, recipeId: value.recipeId,
        coffee: { shots: value.coffee.shots }, milk: { typeId: value.milk.typeId, volumeMl: value.milk.volumeMl },
        water: { volumeMl: value.water.volumeMl },
        syrups: value.syrups.map(s => ({ syrupId: s.syrupId, volumeMl: s.volumeMl })).sort((a,b) => a.syrupId.localeCompare(b.syrupId)),
        extras: value.extras.map(e => ({ extraId: e.extraId, amountG: e.amountG })).sort((a,b) => a.extraId.localeCompare(b.extraId)),
        temperature: value.temperature, cup: { selectionMode: value.cup.selectionMode, manualSizeId: value.cup.manualSizeId }, specialty };
    if (inputErrors(copy, catalog).length) throw new Error('Некоректні параметри напою.');
    return copy;
}
export function configurationKey(value) {
    const copy = normalizeConfiguration(value);
    // Inactive blend drafts do not change the ordered drink; recipe identity does.
    copy.specialty = copy.mode === 'classic' ? null : { blendType: copy.specialty.blendType,
        components: [...copy.specialty.components].sort((a,b) => a.roastVariantId.localeCompare(b.roastVariantId)) };
    copy.syrups = copy.syrups.filter(s => s.volumeMl > 0);
    copy.extras = copy.extras.filter(e => e.amountG > 0);
    return JSON.stringify(copy);
}
