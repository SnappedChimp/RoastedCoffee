import { catalog } from '../catalog.js';
import { deriveResults } from '../engines/validation.js';
import { getRecipeName } from '../engines/recipe.js';
import { canComplete, formatMoney, ingredientLines } from './presentation.js';

const bindings = new WeakSet();
export function bindCompletion(root, store, refresh) {
    if (bindings.has(root)) return;
    bindings.add(root);
    const node = id => root.querySelector('#' + id);
    const dialog = node('completion-dialog');
    const confirmation = node('confirmation-dialog');
    let phase = 'idle';
    let pendingFinal = false;
    const trigger = node('complete-configuration');
    let scrollLock = null;
    // Synchronize on binding as well as dispatch: a valid initial recipe needs no interaction.
    const syncAvailability = (results = deriveResults(store.getState())) => {
        const ready = canComplete(results);
        trigger.disabled = !ready;
        node('completion-note').textContent = ready
            ? 'Перегляньте підсумок конфігурації. Замовлення не надсилається.'
            : (results.errors[0]?.message || 'Завершення недоступне: вартість не визначено.');
        return ready;
    };
    const fillList = (id, lines) => node(id).replaceChildren(...lines.map(line => {
        const item = document.createElement('li');
        item.textContent = line;
        return item;
    }));

    function renderFinal(state, results) {
        node('completion-recipe').textContent = getRecipeName(state);
        const temperature = catalog.temperatures.find(item => item.id === state.temperature)?.label || '—';
        const details = [
            ['Режим', state.mode === 'specialty' ? 'Specialty' : 'Classic'],
            ['Кавова основа', `Еспресо · порцій: ${state.coffee.shots}`],
            ['Подача', temperature],
            ['Чашка', results.capacity.selectedCup?.label || '—'],
            ['Розрахунковий об’єм', `${results.capacity.totalVolumeMl} мл`],
            ['Загальна вартість', formatMoney(results.pricing.totalKop)],
        ];
        node('completion-details').replaceChildren(...details.map(([label, content]) => {
            const row = document.createElement('div');
            const term = document.createElement('dt'); term.textContent = label;
            const value = document.createElement('dd'); value.textContent = content;
            row.replaceChildren(term, value); return row;
        }));
        const ingredients = ingredientLines(state);
        if (results.capacity.volumes?.ice > 0) ingredients.push(`Лід · ${results.capacity.volumes.ice} мл за демонстраційною моделлю`);
        fillList('completion-ingredients', ingredients);
        node('completion-blend-section').hidden = state.mode !== 'specialty';
        fillList('completion-blend', state.mode === 'specialty' ? (results.blend?.components || []).map(component =>
            `${component.bean.label} · ${component.roastLabel} · ${component.percentage}% · ${component.massG.toFixed(2)} г`) : []);
    }

    function openModal(target, heading) {
        const savedScroll = scrollLock || { y: window.scrollY, position: root.style.position, top: root.style.top,
            width: root.style.width, overflow: document.documentElement.style.overflow };
        target.showModal();
        scrollLock = savedScroll;
        root.style.position = 'fixed';
        root.style.top = `-${scrollLock.y}px`;
        root.style.width = '100%';
        document.documentElement.style.overflow = 'hidden';
        node(heading).focus({ preventScroll: true });
    }
    function finish() {
        pendingFinal = false;
        phase = 'idle';
        if (scrollLock) {
            const saved = scrollLock; scrollLock = null;
            root.style.position = saved.position; root.style.top = saved.top; root.style.width = saved.width;
            document.documentElement.style.overflow = saved.overflow;
            window.scrollTo({ top: saved.y, behavior: 'instant' });
        }
        trigger.focus({ preventScroll: true });
    }
    function currentValid() {
        const state = store.getState();
        const results = deriveResults(state);
        if (!syncAvailability(results)) { refresh(state); return null; }
        return { state, results };
    }
    trigger.addEventListener('click', () => {
        if (phase !== 'idle' || dialog.open || confirmation.open) return;
        const current = currentValid();
        if (!current) return;
        if (typeof confirmation.showModal !== 'function' || typeof dialog.showModal !== 'function') {
            node('completion-note').textContent = 'Ваш браузер не підтримує це модальне вікно. Відкрийте конструктор у сучасному браузері.';
            return;
        }
        const { state, results } = current;
        const details = [
            ['Напій', getRecipeName(state)],
            ['Режим', state.mode === 'specialty' ? 'Specialty' : 'Classic'],
            ['Подача', catalog.temperatures.find(item => item.id === state.temperature)?.label || '—'],
            ['Чашка', results.capacity.selectedCup?.label || '—'],
            ['Загальна вартість', formatMoney(results.pricing.totalKop)],
        ];
        node('confirmation-details').replaceChildren(...details.map(([label, content]) => {
            const row = document.createElement('div');
            const term = document.createElement('dt'); term.textContent = label;
            const value = document.createElement('dd'); value.textContent = content;
            row.replaceChildren(term, value); return row;
        }));
        phase = 'confirmation';
        node('confirmation-accept').disabled = false;
        openModal(confirmation, 'confirmation-heading');
    });
    node('confirmation-accept').addEventListener('click', () => {
        if (phase !== 'confirmation' || !confirmation.open) return;
        node('confirmation-accept').disabled = true;
        pendingFinal = !!currentValid();
        phase = 'transition';
        confirmation.close();
    });
    for (const [target, ids] of [
        [confirmation, ['confirmation-close', 'confirmation-edit']],
        [dialog, ['completion-close', 'completion-edit']],
    ]) {
        for (const id of ids) node(id).addEventListener('click', () => {
            pendingFinal = false;
            target.close();
        });
        target.addEventListener('cancel', () => { pendingFinal = false; });
        target.addEventListener('close', () => {
            // Wait for the first dialog to close before showing the final one.
            if (target === confirmation && pendingFinal) {
                pendingFinal = false;
                const current = currentValid();
                if (current) {
                    renderFinal(current.state, current.results);
                    phase = 'success';
                    openModal(dialog, 'completion-heading');
                    return;
                }
            }
            if (!confirmation.open && !dialog.open) finish();
        });
    }
    store.subscribe(() => {
        syncAvailability();
        // A changed snapshot invalidates an already displayed confirmation/summary.
        pendingFinal = false;
        if (confirmation.open) confirmation.close();
        if (dialog.open) dialog.close();
    });
    syncAvailability();
}
