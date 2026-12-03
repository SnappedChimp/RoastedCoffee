import { deepFreeze } from './immutable.js';

// Declarative drink configurations. No mode, UI state or specialty selection in a recipe.
function preset(id, label, shots, milkVolumeMl, waterVolumeMl) {
    return {
        id, label, demonstration: true,
        configuration: {
            coffee: { shots },
            milk: { typeId: milkVolumeMl ? 'milk-cow' : null, volumeMl: milkVolumeMl },
            water: { volumeMl: waterVolumeMl },
            syrups: [], // Future entries: { syrupId, volumeMl }
            extras: [], // Future entries: { extraId, amountG }
            temperature: 'hot',
            cup: { selectionMode: 'auto', manualSizeId: null },
        },
    };
}

export const defaultRecipeId = 'recipe-cappuccino';
export const presets = deepFreeze([
    preset('recipe-espresso', 'Еспресо', 1, 0, 0),
    preset('recipe-americano', 'Американо', 1, 0, 150),
    preset(defaultRecipeId, 'Капучино', 1, 125, 0),
    preset('recipe-latte', 'Лате', 1, 200, 0),
    preset('recipe-flat-white', 'Флет-вайт', 2, 125, 0),
]);

// Copy boundary: callers never receive the frozen recipe template itself.
export function createRecipeConfiguration(recipeId) {
    const template = presets.find((recipe) => recipe.id === recipeId);
    return template ? structuredClone(template.configuration) : null;
}
