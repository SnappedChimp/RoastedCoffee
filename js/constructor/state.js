import { normalizeConfiguration } from './configuration.js';
import { changeBlend } from './engines/blend.js';
import { inRange, available } from './engines/checks.js';
import { catalog } from './catalog.js';
import { defaultRecipeId, createRecipeConfiguration } from './presets.js';
import { applyPreset, createFromScratch, resetConfiguration } from './engines/recipe.js';
import { deepFreeze } from './immutable.js';

export function createInitialState() {
    const standard = catalog.blends.find((blend) => blend.id === catalog.defaultBlendId);
    return {
        mode: 'classic',
        recipeId: defaultRecipeId,
        ...createRecipeConfiguration(defaultRecipeId),
        specialty: {
            blendType: 'signature-blend',
            components: structuredClone(standard.components),
        },
    };
}

// Public action contract: flat primitive fields, consistent with Stage 03 SET_MODE.
const actionFields = deepFreeze({
    SET_BLEND_TYPE: ['blendType'], SET_BLEND_COMPONENT: ['index', 'roastVariantId'], SET_BLEND_SHARE: ['percentage'],
    SET_MODE: ['mode'], APPLY_PRESET: ['recipeId'], CREATE_FROM_SCRATCH: [],
    SET_COFFEE_SHOTS: ['shots'], SET_MILK_TYPE: ['typeId'], SET_MILK_VOLUME: ['volumeMl'],
    SET_WATER_VOLUME: ['volumeMl'], SET_SYRUP_VOLUME: ['syrupId', 'volumeMl'],
    TOGGLE_EXTRA: ['extraId', 'enabled'], SET_TEMPERATURE: ['temperature'],
    SET_CUP_MODE: ['selectionMode'], SET_MANUAL_CUP: ['sizeId'], RESET_CONFIGURATION: [],
});

function readAction(action) {
    if (!action || typeof action !== 'object' || Array.isArray(action)) return null;
    const type = Object.getOwnPropertyDescriptor(action, 'type')?.value;
    if (typeof type !== 'string' || !Object.hasOwn(actionFields, type)) return null;
    const copy = { type };
    for (const key of actionFields[type]) {
        const descriptor = Object.getOwnPropertyDescriptor(action, key);
        if (!descriptor || !Object.hasOwn(descriptor, 'value')) return null;
        const value = descriptor.value;
        if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) return null;
        copy[key] = value;
    }
    return copy;
}

function reducer(state, action) {
    let next = state;
    switch (action.type) {
        case 'SET_BLEND_TYPE':
        case 'SET_BLEND_COMPONENT':
        case 'SET_BLEND_SHARE':
            if (state.mode === 'specialty') next = { ...state, specialty: changeBlend(state.specialty, action) };
            break;
        case 'SET_MODE':
            if (catalog.modes.includes(action.mode)) next = { ...state, mode: action.mode };
            break;
        case 'APPLY_PRESET': next = applyPreset(state, action.recipeId); break;
        case 'CREATE_FROM_SCRATCH': next = createFromScratch(state); break;
        case 'RESET_CONFIGURATION': next = resetConfiguration(state); break;
        case 'SET_COFFEE_SHOTS':
            if (inRange(action.shots, catalog.ranges.shots)) next = { ...state, coffee: { shots: action.shots } };
            break;
        case 'SET_MILK_TYPE':
            // At zero volume there is no active milk type. The volume control adds default milk.
            if (state.milk.volumeMl > 0 && available(catalog.milks, action.typeId))
                next = { ...state, milk: { ...state.milk, typeId: action.typeId } };
            break;
        case 'SET_MILK_VOLUME':
            if (inRange(action.volumeMl, catalog.ranges.milkVolumeMl)) next = {
                ...state, milk: { volumeMl: action.volumeMl, typeId: action.volumeMl === 0 ? null : (state.milk.typeId || catalog.defaultMilkId) },
            };
            break;
        case 'SET_WATER_VOLUME':
            if (inRange(action.volumeMl, catalog.ranges.waterVolumeMl)) next = { ...state, water: { volumeMl: action.volumeMl } };
            break;
        case 'SET_SYRUP_VOLUME': {
            if (!available(catalog.syrups, action.syrupId) || !inRange(action.volumeMl, catalog.ranges.syrupVolumeMl)) break;
            const others = state.syrups.filter((entry) => entry.syrupId !== action.syrupId);
            // Shared limits are completion validation; editing each syrup stays independent.
            const syrups = action.volumeMl === 0 ? others : [...others, { syrupId: action.syrupId, volumeMl: action.volumeMl }];
            next = { ...state, syrups: syrups.sort((a, b) => a.syrupId.localeCompare(b.syrupId)) };
            break;
        }
        case 'TOGGLE_EXTRA': {
            const extra = available(catalog.extras, action.extraId);
            if (!extra || typeof action.enabled !== 'boolean') break;
            const others = state.extras.filter((entry) => entry.extraId !== action.extraId);
            const extras = action.enabled ? [...others, { extraId: extra.id, amountG: extra.standardPortionG }] : others;
            next = { ...state, extras: extras.sort((a, b) => a.extraId.localeCompare(b.extraId)) };
            break;
        }
        case 'SET_TEMPERATURE':
            if (available(catalog.temperatures, action.temperature)) next = { ...state, temperature: action.temperature };
            break;
        case 'SET_CUP_MODE':
            if (catalog.cupSelectionModes.includes(action.selectionMode)) {
                const smallest = [...catalog.cups].filter((cup) => cup.available !== false).sort((a, b) => a.capacityMl - b.capacityMl)[0];
                next = { ...state, cup: { selectionMode: action.selectionMode,
                    manualSizeId: action.selectionMode === 'auto' ? null : (state.cup.manualSizeId || smallest.id) } };
            }
            break;
        case 'SET_MANUAL_CUP':
            if (state.cup.selectionMode === 'manual' && available(catalog.cups, action.sizeId))
                next = { ...state, cup: { ...state.cup, manualSizeId: action.sizeId } };
            break;
    }
    // Internal state contains only validated JSON data. No-op actions preserve identity/notifications.
    return next === state || JSON.stringify(next) === JSON.stringify(state) ? state : deepFreeze(next);
}

export function createStore() {
    let state = deepFreeze(createInitialState());
    const listeners = new Set();
    const pendingActions = [];
    let processing = false;

    function dispatch(action) {
        let normalized;
        try { normalized = readAction(action); } catch { return state; }
        if (normalized === null) return state;
        pendingActions.push(normalized);
        if (processing) return state;
        processing = true;
        try {
            while (pendingActions.length) {
                const previous = state;
                state = reducer(state, pendingActions.shift());
                if (state === previous) continue;
                // Reentrant dispatch is queued until this snapshot has been delivered.
                for (const listener of [...listeners]) {
                    try { listener(state, previous); }
                    catch (error) { console.error('Constructor state listener failed.', error); }
                }
            }
        } finally {
            processing = false;
        }
        return state;
    }

    return Object.freeze({
        getState: () => state,
        restoreConfiguration(configuration) {
            const restored = deepFreeze(normalizeConfiguration(configuration));
            const previous = state;
            state = restored;
            for (const listener of [...listeners]) {
                try { listener(state, previous); } catch (error) { console.error('Constructor restore listener failed.', error); }
            }
            return state;
        },
        dispatch,
        subscribe(listener) {
            if (typeof listener !== 'function') return () => {};
            // Each subscription has its own identity, even for the same callback.
            const subscription = (next, previous) => listener(next, previous);
            listeners.add(subscription);
            return () => listeners.delete(subscription);
        },
    });
}
