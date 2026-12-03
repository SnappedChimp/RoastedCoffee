import { catalog } from '../catalog.js';

const controllers = new WeakMap();

export function parseControlNumber(raw) {
    if (typeof raw !== 'string' || !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw.trim())) return null;
    const number = Number(raw);
    return Number.isFinite(number) ? number : null;
}

export function bindConfigurationEvents(root, store, refresh) {
    if (controllers.has(root)) return controllers.get(root);
    const removers = [];
    const send = (action) => {
        const resetStatus = root.querySelector('#reset-status');
        if (resetStatus) resetStatus.textContent = '';
        const feedback = root.querySelector('#blend-feedback');
        if (feedback) feedback.textContent = '';
        const previous = store.getState();
        store.dispatch(action);
        // Invalid/no-op input is restored from state as well; it cannot leave a stale control.
        if (store.getState() === previous) {
            refresh(previous);
            if (feedback && action.type === 'SET_BLEND_COMPONENT' &&
                previous.specialty.components[action.index]?.roastVariantId !== action.roastVariantId)
                feedback.textContent = 'Варіант недоступний або вже використаний іншим компонентом. Оберіть інше зерно чи обсмажування.';
        }
    };
    const on = (element, event, callback) => {
        if (!element) return;
        element.addEventListener(event, callback);
        removers.push(() => element.removeEventListener(event, callback));
    };
    const byId = (id) => root.querySelector(`#${id}`);
    const number = (input, callback) => {
        const value = parseControlNumber(input.value);
        if (value === null) refresh(store.getState()); else callback(value);
    };
    on(byId('recipe-choice'), 'change', () => {
        const recipeId = byId('recipe-choice').value;
        send(recipeId === '' ? { type: 'CREATE_FROM_SCRATCH' } : { type: 'APPLY_PRESET', recipeId });
    });
    on(byId('create-scratch'), 'click', () => send({ type: 'CREATE_FROM_SCRATCH' }));
    on(byId('reset-configuration'), 'click', () => {
        send({ type: 'RESET_CONFIGURATION' });
        // Feedback also covers a valid no-op (only specialty was changed).
        byId('reset-status').textContent = store.getState().recipeId === null
            ? 'Відновлено порожній рецепт. Режим і Specialty-бленд збережено.'
            : 'Відновлено початкові параметри вибраного рецепта. Режим і Specialty-бленд збережено.';
    });
    for (const [id, sign] of [['shots-minus', -1], ['shots-plus', 1]]) {
        on(byId(id), 'click', () => {
            if (byId(id).getAttribute('aria-disabled') === 'true') return;
            send({ type: 'SET_COFFEE_SHOTS', shots: store.getState().coffee.shots + sign * catalog.ranges.shots.step });
        });
    }
    on(byId('milk-kind'), 'change', () => {
        const typeId = byId('milk-kind').value;
        send(typeId === '' ? { type: 'SET_MILK_VOLUME', volumeMl: 0 } : { type: 'SET_MILK_TYPE', typeId });
    });
    for (const [id, type] of [['milk-volume', 'SET_MILK_VOLUME'], ['water-volume', 'SET_WATER_VOLUME']]) {
        on(byId(id), 'input', () => number(byId(id), (volumeMl) => send({ type, volumeMl })));
    }
    root.querySelectorAll('[data-syrup-id]').forEach((input) => {
        on(input, 'input', () => number(input, (volumeMl) => send({ type: 'SET_SYRUP_VOLUME', syrupId: input.getAttribute('data-syrup-id'), volumeMl })));
    });
    root.querySelectorAll('[data-extra-id]').forEach((input) => {
        on(input, 'change', () => send({ type: 'TOGGLE_EXTRA', extraId: input.getAttribute('data-extra-id'), enabled: input.checked }));
    });
    on(byId('drink-temperature'), 'change', () => send({ type: 'SET_TEMPERATURE', temperature: byId('drink-temperature').value }));
    root.querySelectorAll('[name="cup-mode"]').forEach((input) => {
        on(input, 'change', () => { if (input.checked) send({ type: 'SET_CUP_MODE', selectionMode: input.value }); });
    });
    on(byId('cup-size'), 'change', () => send({ type: 'SET_MANUAL_CUP', sizeId: byId('cup-size').value }));
    root.querySelectorAll('[name="constructor-mode"]').forEach((input) => {
        on(input, 'change', () => { if (input.checked) send({ type: 'SET_MODE', mode: input.value }); });
    });

    on(byId('activate-custom-blend'), 'click', () => send({type:'SET_BLEND_TYPE', blendType:'custom-blend'}));
    root.querySelectorAll('[name="bean-kind"]').forEach(input => {
        on(input, 'change', () => { if (input.checked) send({type:'SET_BLEND_TYPE', blendType:input.value}); });
    });
    for (const [beanId, roastId, index] of [['single-bean','bean-roast',0],['blend-component','blend-roast',0],['blend-component-2','blend-roast-2',1]]) {
        on(byId(roastId), 'change', () => send({type:'SET_BLEND_COMPONENT', index, roastVariantId:byId(roastId).value}));
        on(byId(beanId), 'change', () => {
            const blend = store.getState().specialty;
            const other = blend.blendType === 'custom-blend' ? blend.components[1-index]?.roastVariantId : null;
            const previous = catalog.roastVariants.find(v => v.id === blend.components[index]?.roastVariantId);
            const variants = catalog.roastVariants.filter(v => v.available !== false && v.beanId === byId(beanId).value && v.id !== other);
            const variant = variants.find(v => v.roastLevelId === previous?.roastLevelId) || variants[0];
            if (variant) send({type:'SET_BLEND_COMPONENT', index, roastVariantId:variant.id});
            else {
                refresh(store.getState());
                byId('blend-feedback').textContent = 'Для цього зерна немає доступного обсмажування, відмінного від другого компонента. Вибір не змінено.';
            }
        });
    }
    on(byId('blend-share'), 'input', () => number(byId('blend-share'), percentage => send({type:'SET_BLEND_SHARE',percentage})));
    const dispose = () => { removers.forEach((remove) => remove()); controllers.delete(root); };
    controllers.set(root, dispose);
    return dispose;
}
