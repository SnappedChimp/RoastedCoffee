import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from '../../js/constructor/catalog.js';
import { presets, defaultRecipeId, createRecipeConfiguration } from '../../js/constructor/presets.js';
import { createInitialState, createStore } from '../../js/constructor/state.js';

const entityGroups = ['blendTypes', 'roastLevels', 'beans', 'roastVariants', 'blends', 'coffeeBases', 'shotOptions', 'milks', 'syrups', 'extras', 'temperatures', 'cups'];

test('catalog IDs are globally unique, nonempty and stable machine identifiers', () => {
    const entities = entityGroups.flatMap((key) => catalog[key]).concat(presets);
    assert.equal(new Set(entities.map((item) => item.id)).size, entities.length);
    for (const item of entities) assert.match(item.id, /^[a-z][a-z0-9-]*$/);
});

test('bean/roast/blend references and default 70/30 composition are valid', () => {
    assert.equal(catalog.beans.length, 4);
    for (const bean of catalog.beans) {
        for (const key of ['country', 'region', 'processingMethod', 'description']) assert.ok(bean[key]);
        assert(bean.roastVariantIds.length > 0);
        for (const id of bean.roastVariantIds) assert.equal(catalog.roastVariants.find((variant) => variant.id === id)?.beanId, bean.id);
    }
    for (const variant of catalog.roastVariants) {
        assert(catalog.beans.find((bean) => bean.id === variant.beanId)?.roastVariantIds.includes(variant.id));
        assert(catalog.roastLevels.some((level) => level.id === variant.roastLevelId));
        assert.equal(typeof variant.available, 'boolean');
        assert.deepEqual(Object.keys(variant.sensory), ['acidity', 'sweetness', 'bitterness', 'body', 'aroma']);
        for (const score of Object.values(variant.sensory)) assert(Number.isFinite(score) && score >= 1 && score <= 5);
    }
    for (const blend of catalog.blends) {
        assert.equal(blend.components.reduce((sum, item) => sum + item.percentage, 0), 100);
        for (const component of blend.components) assert(catalog.roastVariants.find((item) => item.id === component.roastVariantId)?.available);
    }
    assert.deepEqual(catalog.blends.find((blend) => blend.id === catalog.defaultBlendId).components, [
        { roastVariantId: 'brazil-medium', percentage: 70 }, { roastVariantId: 'colombia-medium', percentage: 30 },
    ]);
});

test('all tariffs are integer kopecks with explicit units and demo flags', () => {
    let count = 0;
    function inspect(value) {
        if (!value || typeof value !== 'object') return;
        if ('amountKop' in value) {
            count++;
            assert(Number.isSafeInteger(value.amountKop) && value.amountKop >= 0);
            assert.equal(value.currency, 'UAH');
            assert(['ml', 'gram', 'shot', 'cup', 'drink'].includes(value.per));
            assert(Number.isFinite(value.quantity) && value.quantity > 0);
            assert.equal(value.demonstration, true);
        }
        Object.values(value).forEach(inspect);
    }
    inspect(catalog);
    assert.equal(count, 24);
    assert(catalog.metadata.demonstration && catalog.ranges.demonstration);
});

test('required ingredient catalog, sizes and temperature modes exist', () => {
    assert.equal(catalog.milks.length, 5);
    assert.equal(catalog.syrups.length, 4);
    assert.equal(catalog.extras.length, 1);
    assert.deepEqual(catalog.temperatures.map((item) => item.id), ['hot', 'iced']);
    assert.deepEqual(catalog.cups.map((item) => item.capacityMl), [200, 300, 400]);
    assert.equal(catalog.coffeeBases[0].volumeMlPerShot, 30);
    for (const [key, range] of Object.entries(catalog.ranges)) {
        if (key === 'demonstration') continue;
        assert(range.min >= 0 && range.max >= range.min && range.step > 0);
        assert(Number.isFinite(range.min + range.max + range.step));
    }
});

test('preset quantities match specification and references fit catalog ranges', () => {
    assert.deepEqual(presets.map(({ configuration: c }) => [c.coffee.shots, c.milk.volumeMl, c.water.volumeMl]), [
        [1, 0, 0], [1, 0, 150], [1, 125, 0], [1, 200, 0], [2, 125, 0],
    ]);
    for (const recipe of presets) {
        const c = recipe.configuration;
        assert.equal(c.temperature, 'hot');
        assert.deepEqual(c.cup, { selectionMode: 'auto', manualSizeId: null });
        assert.deepEqual(c.syrups, []); assert.deepEqual(c.extras, []);
        if (c.milk.volumeMl) assert(catalog.milks.some((milk) => milk.id === c.milk.typeId));
        else assert.equal(c.milk.typeId, null);
        for (const [value, key] of [[c.milk.volumeMl, 'milkVolumeMl'], [c.water.volumeMl, 'waterVolumeMl'], [c.coffee.shots, 'shots']]) {
            const range = catalog.ranges[key];
            assert(value >= range.min && value <= range.max && (value - range.min) % range.step === 0);
        }
    }
});

test('recipe copies never mutate templates; invalid recipe IDs return null', () => {
    const before = JSON.stringify(presets);
    const a = createRecipeConfiguration(defaultRecipeId), b = createRecipeConfiguration(defaultRecipeId);
    a.milk.volumeMl = 0; a.syrups.push({ syrupId: 'syrup-vanilla', volumeMl: 10 });
    assert.equal(b.milk.volumeMl, 125); assert.deepEqual(b.syrups, []);
    assert.equal(JSON.stringify(presets), before);
    assert.throws(() => { presets[0].configuration.coffee.shots = 99; }, TypeError);
    for (const id of [null, undefined, '', 'unknown', {}, 123]) assert.equal(createRecipeConfiguration(id), null);
});

test('initial state is Classic Cappuccino and contains no derived/UI state', () => {
    const state = createInitialState();
    assert.equal(state.mode, 'classic'); assert.equal(state.recipeId, defaultRecipeId);
    assert.deepEqual(state.coffee, { shots: 1 });
    assert.deepEqual(state.milk, { typeId: 'milk-cow', volumeMl: 125 });
    assert.deepEqual(state.water, { volumeMl: 0 });
    assert.deepEqual(state.syrups, []); assert.deepEqual(state.extras, []);
    assert.equal(state.temperature, 'hot');
    assert.deepEqual(state.cup, { selectionMode: 'auto', manualSizeId: null });
    assert.equal(state.specialty.blendType, 'signature-blend');
    assert.deepEqual(state.specialty.components, catalog.blends[0].components);
    assert.deepEqual(Object.keys(state).sort(), ['mode','recipeId','coffee','milk','water','syrups','extras','temperature','cup','specialty'].sort());
});

test('two initial states and two stores are independent', () => {
    const a = createInitialState(), b = createInitialState();
    a.specialty.components[0].percentage = 50; a.milk.volumeMl = 5;
    assert.equal(b.specialty.components[0].percentage, 70); assert.equal(b.milk.volumeMl, 125);
    assert.equal(catalog.blends[0].components[0].percentage, 70);
    const storeA = createStore(), storeB = createStore();
    storeA.dispatch({ type: 'SET_MODE', mode: 'specialty' });
    assert.equal(storeB.getState().mode, 'classic');
});

test('mode changes preserve every shared parameter and specialty configuration', () => {
    const store = createStore(), initial = store.getState();
    const { mode: ignored, ...configuration } = initial;
    for (const mode of ['specialty', 'classic', 'specialty']) {
        const next = store.dispatch({ type: 'SET_MODE', mode });
        assert.equal(next.mode, mode);
        const { mode: ignoredNext, ...after } = next;
        assert.deepEqual(after, configuration);
        assert.equal(next.specialty, initial.specialty);
    }
    assert.equal(initial.mode, 'classic');
});

test('subscribe/unsubscribe and no-op dispatch semantics', () => {
    const store = createStore(), received = [];
    const off = store.subscribe((state, previous) => received.push([state.mode, previous.mode]));
    assert.equal(received.length, 0);
    store.dispatch({ type: 'SET_MODE', mode: 'classic' });
    store.dispatch({ type: 'SET_MODE', mode: 'specialty' });
    assert.deepEqual(received, [['specialty', 'classic']]);
    off(); off();
    store.dispatch({ type: 'SET_MODE', mode: 'classic' });
    assert.equal(received.length, 1);
    assert.equal(typeof store.subscribe(null), 'function');
});

test('unknown/malformed actions cannot mutate state or execute getters', () => {
    const store = createStore(), initial = store.getState();
    let calls = 0; store.subscribe(() => calls++);
    const getter = { get type() { throw new Error('Must not run'); }, mode: 'specialty' };
    const proxy = new Proxy({}, { getOwnPropertyDescriptor() { throw new Error('Malformed proxy'); } });
    for (const action of [undefined, null, [], true, 1, 'SET_MODE', {}, { type: 'UNKNOWN' }, { type: 'SET_MODE' }, ...[null, NaN, Infinity, -1, {}, [], 'Classic', 'unknown'].map((mode) => ({type:'SET_MODE',mode})), getter, proxy]) {
        assert.equal(store.dispatch(action), initial);
    }
    assert.equal(calls, 0);
});

test('external mutation cannot change frozen state snapshots or Store methods', () => {
    const store = createStore(), state = store.getState();
    assert.throws(() => { state.mode = 'specialty'; }, TypeError);
    assert.throws(() => { state.specialty.components[0].percentage = 0; }, TypeError);
    assert.throws(() => state.syrups.push({}), TypeError);
    assert.throws(() => { store.dispatch = () => {}; }, TypeError);
    assert.equal(store.getState().specialty.components[0].percentage, 70);
});

test('reentrant dispatch delivers coherent snapshots in order', () => {
    const store = createStore(), seen = [];
    store.subscribe((state) => { if (state.mode === 'specialty') store.dispatch({ type: 'SET_MODE', mode: 'classic' }); });
    store.subscribe((state) => seen.push([state.mode, store.getState().mode]));
    store.dispatch({ type: 'SET_MODE', mode: 'specialty' });
    assert.deepEqual(seen, [['specialty','specialty'], ['classic','classic']]);
});

test('a failed listener does not prevent other observers or corrupt state', () => {
    const store = createStore(); let calls = 0, reports = 0;
    const original = console.error; console.error = () => reports++;
    try {
        store.subscribe(() => { throw new Error('Observer failure'); });
        store.subscribe(() => calls++);
        store.dispatch({ type: 'SET_MODE', mode: 'specialty' });
        assert.equal(calls, 1); assert.equal(reports, 1);
        assert.equal(store.getState().mode, 'specialty');
    } finally { console.error = original; }
});
