import { catalog } from '../catalog.js';
import { deriveResults } from '../engines/validation.js';
import { getRecipeName } from '../engines/recipe.js';
import { canComplete, formatMoney, ingredientLines } from './presentation.js';

const bindings = new WeakMap();
export function bindCompletion(root, store, refresh) {
    if (bindings.has(root)) return bindings.get(root);
    const node = id => root.querySelector('#' + id);
    const dialog = node('completion-dialog');
    const trigger = node('complete-configuration');
    let scrollLock = null;
    const syncAvailability = () => {
        const results = deriveResults(store.getState());
        trigger.disabled = !canComplete(results);
        node('completion-note').textContent = '';
        node('completion-note').hidden = true;
    };
    const fillList = (id, lines) => node(id).replaceChildren(...lines.map(line => {
        const item = document.createElement('li'); item.textContent = line; return item;
    }));
    function renderFinal(state, results) {
        node('completion-price').textContent = formatMoney(results.pricing.totalKop);
        node('completion-recipe').textContent = getRecipeName(state);
        const temperature = catalog.temperatures.find(item => item.id === state.temperature)?.label || '—';
        const details = [
            ['Режим', state.mode === 'specialty' ? 'Specialty' : 'Classic'],
            ['Кавова основа', `Еспресо · порцій: ${state.coffee.shots}`],
            ['Подача', temperature],
            ['Чашка', results.capacity.selectedCup?.label || '—'],
            ['Об’єм напою', `${results.capacity.totalVolumeMl} мл`],
        ];
        node('completion-details').replaceChildren(...details.map(([label, content]) => {
            const row = document.createElement('div');
            const term = document.createElement('dt'); term.textContent = label;
            const value = document.createElement('dd'); value.textContent = content;
            row.replaceChildren(term, value); return row;
        }));
        const ingredients = ingredientLines(state);
        if (results.capacity.volumes?.ice > 0) ingredients.push(`Лід · ${results.capacity.volumes.ice} мл`);
        fillList('completion-ingredients', ingredients);
        node('completion-blend-section').hidden = state.mode !== 'specialty';
        fillList('completion-blend', state.mode === 'specialty' ? (results.blend?.components || []).map(component =>
            `${component.bean.label} · ${component.roastLabel} · ${component.percentage}% · ${component.massG.toFixed(2)} г`) : []);
    }


    function finish() {
        if (scrollLock) {
            root.style.position = scrollLock.position; root.style.top = scrollLock.top; root.style.width = scrollLock.width;
            document.documentElement.style.overflow = scrollLock.overflow;
            window.scrollTo({ top: scrollLock.y, behavior: 'instant' }); scrollLock = null;
        }
        trigger.focus({ preventScroll: true });
    }
    dialog.addEventListener('close', finish);
    for (const id of ['completion-close', 'completion-edit']) node(id).addEventListener('click', () => dialog.close());
    trigger.addEventListener('click', () => {
        if (dialog.open) return;
        const state = store.getState(); const results = deriveResults(state);
        if (!canComplete(results)) { refresh(state); return; }
        renderFinal(state, results);
        node('completion-cart-status').textContent = '';
        scrollLock = { y: window.scrollY, position: root.style.position, top: root.style.top, width: root.style.width, overflow: document.documentElement.style.overflow };
        dialog.showModal();
        root.style.width = `${document.documentElement.clientWidth}px`;
        root.style.position = 'fixed'; root.style.top = `-${scrollLock.y}px`;
        document.documentElement.style.overflow = 'hidden';
        node('completion-heading').focus({ preventScroll: true });
    });
    store.subscribe(() => { syncAvailability(); if (dialog.open) dialog.close(); });
    syncAvailability();
    const controller = { close() {
        if (!dialog.open) return Promise.resolve();
        return new Promise(resolve => { dialog.addEventListener('close', resolve, { once: true }); dialog.close(); });
    } };
    bindings.set(root, controller); return controller;
}
