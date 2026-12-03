import { presets, createRecipeConfiguration } from '../presets.js';

// Replace only recipe-owned fields; mode and the complete specialty branch survive.
export function applyPreset(state, recipeId) {
    const configuration = createRecipeConfiguration(recipeId);
    return configuration ? { ...state, recipeId, ...configuration } : state;
}

export function createFromScratch(state) {
    return {
        ...state, recipeId: null,
        coffee: { shots: 0 }, milk: { typeId: null, volumeMl: 0 }, water: { volumeMl: 0 },
        syrups: [], extras: [], temperature: 'hot',
        cup: { selectionMode: 'auto', manualSizeId: null },
    };
}

// PD-022: reset the current recipe, never the whole application.
export function resetConfiguration(state) {
    return state.recipeId === null ? createFromScratch(state) : applyPreset(state, state.recipeId);
}

const activeEntries = (entries, id, quantity) => entries
    .filter((entry) => entry[quantity] > 0)
    .map((entry) => [entry[id], entry[quantity]])
    .sort(([a], [b]) => a.localeCompare(b));

export function sameRecipeParameters(a, b) {
    return a.coffee.shots === b.coffee.shots &&
        a.milk.volumeMl === b.milk.volumeMl &&
        (a.milk.volumeMl === 0 || a.milk.typeId === b.milk.typeId) &&
        a.water.volumeMl === b.water.volumeMl && a.temperature === b.temperature &&
        JSON.stringify(activeEntries(a.syrups, 'syrupId', 'volumeMl')) === JSON.stringify(activeEntries(b.syrups, 'syrupId', 'volumeMl')) &&
        JSON.stringify(activeEntries(a.extras, 'extraId', 'amountG')) === JSON.stringify(activeEntries(b.extras, 'extraId', 'amountG'));
}

export function getRecipeStatus(state) {
    if (state.recipeId === null) return 'custom';
    const preset = presets.find((item) => item.id === state.recipeId);
    return preset && sameRecipeParameters(state, preset.configuration) ? 'original' : 'modified';
}

export function getRecipeName(state) {
    if (state.recipeId === null) return 'Власний рецепт';
    const label = presets.find((item) => item.id === state.recipeId)?.label || 'Невідомий рецепт';
    return getRecipeStatus(state) === 'modified' ? `${label} — Модифікований рецепт` : label;
}
