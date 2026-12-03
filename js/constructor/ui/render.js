import { ingredientLines, formatMoney } from './presentation.js';
import { renderSpecialty } from './specialty.js';
import { renderPreview } from './preview.js';
import { catalog } from '../catalog.js';
import { getRecipeName, getRecipeStatus } from '../engines/recipe.js';

export function renderConfiguration(root, state, derived) {
    const node = (id) => root.querySelector(`#${id}`);
    const text = (id, value) => { const element = node(id); if (element && element.textContent !== value) element.textContent = value; };
    const value = (id, next) => { const element = node(id); const string = next === null ? '' : String(next); if (element && element.value !== string) element.value = string; };
    const label = (items, id) => items.find((item) => item.id === id)?.label || '';
    const specialty = state.mode === 'specialty';
    root.querySelectorAll('[data-specialty]').forEach((element) => { element.hidden = !specialty; });
    root.querySelectorAll('[data-classic]').forEach((element) => { element.hidden = specialty; });
    root.querySelectorAll('[name="constructor-mode"]').forEach((input) => { input.checked = input.value === state.mode; });
    text('mode-description', specialty ? 'Specialty — оберіть зерно, обсмажування та пропорції.' : 'Classic — знайомі напої та інгредієнти.');

    value('recipe-choice', state.recipeId);
    text('recipe-name', getRecipeName(state));
    text('recipe-status', { original: 'Оригінальний рецепт', modified: 'Модифікований рецепт', custom: 'Створено з нуля' }[getRecipeStatus(state)]);
    text('shot-count', String(state.coffee.shots));
    node('shots-minus').setAttribute('aria-disabled', String(state.coffee.shots <= catalog.ranges.shots.min));
    node('shots-plus').setAttribute('aria-disabled', String(state.coffee.shots >= catalog.ranges.shots.max));
    text('summary-base', `Еспресо · порцій: ${state.coffee.shots}`);
    value('milk-kind', state.milk.typeId);
    node('milk-kind').disabled = state.milk.volumeMl === 0;
    for (const [id, amount] of [['milk-volume', state.milk.volumeMl], ['water-volume', state.water.volumeMl]]) {
        value(id, amount);
        text(`${id}-value`, `${amount} мл`);
        node(id).setAttribute('aria-valuetext', `${amount} мл`);
    }
    text('summary-milk', state.milk.volumeMl ? `${label(catalog.milks, state.milk.typeId)} · ${state.milk.volumeMl} мл` : 'Без молока · збільште об’єм, щоб додати');
    text('summary-water', `${state.water.volumeMl} мл`);
    const syrupTotal = state.syrups.reduce((sum, item) => sum + item.volumeMl, 0);
    root.querySelectorAll('[data-syrup-id]').forEach((input) => {
        const id = input.getAttribute('data-syrup-id');
        const amount = state.syrups.find((item) => item.syrupId === id)?.volumeMl || 0;
        input.max = String(Math.min(catalog.ranges.syrupVolumeMl.max, catalog.limits.totalSyrupVolumeMl - syrupTotal + amount));
        if (input.value !== String(amount)) input.value = String(amount);
        input.setAttribute('aria-valuetext', `${amount} мл`);
        text(`value-${id}`, `${amount} мл`);
    });
    text('syrup-total', `Сиропи: ${syrupTotal} / ${catalog.limits.totalSyrupVolumeMl} мл. Спільний ліміт: якщо він вичерпаний, спершу зменште інший сироп.`);
    root.querySelectorAll('[data-extra-id]').forEach((input) => {
        input.checked = state.extras.some((item) => item.extraId === input.getAttribute('data-extra-id'));
    });
    text('summary-extras', `Сиропи: ${syrupTotal} мл · добавок: ${state.extras.length}`);
    value('drink-temperature', state.temperature);
    const temperature = label(catalog.temperatures, state.temperature);
    text('summary-temperature', temperature);
    text('temperature-summary', `Подача: ${temperature}.`);
    root.querySelectorAll('[name="cup-mode"]').forEach((input) => { input.checked = input.value === state.cup.selectionMode; });
    value('cup-size', state.cup.manualSizeId);
    node('cup-size').disabled = state.cup.selectionMode === 'auto';
    const cup = state.cup.selectionMode === 'auto' ? `Автоматично · ${derived.capacity.selectedCup?.label || 'немає відповідної чашки'}` : `Вручну · ${label(catalog.cups, state.cup.manualSizeId)}`;
    node('cup-size').children[0].textContent = state.cup.selectionMode === 'auto' ? cup : 'Оберіть розмір';
    text('summary-cup', cup);
    text('cup-summary', `Чашка: ${cup}. ${derived.capacity.isValid ? 'Місткість достатня.' : 'Перевірте повідомлення нижче.'}`);
    node('coffee-required').hidden = state.coffee.shots > 0;

    const ingredients = ingredientLines(state);
    const list = node('active-ingredients');
    // Only noninteractive text is replaced. Inputs, buttons and accordions retain identity/focus.
    if (list && list.getAttribute('data-content') !== JSON.stringify(ingredients)) {
        list.setAttribute('data-content', JSON.stringify(ingredients));
        list.replaceChildren(...ingredients.map((content) => { const li = document.createElement('li'); li.textContent = content; return li; }));
    }
    node('empty-ingredients').hidden = ingredients.length > 0;
    const money = formatMoney;
    text('volume-value', Number.isFinite(derived.capacity.totalVolumeMl) ? `${derived.capacity.totalVolumeMl} мл` : '— мл');
    text('volume-note', Number.isFinite(derived.capacity.requiredCapacityMl)
        ? `З резервом: ${derived.capacity.requiredCapacityMl} мл · демонстраційна модель` : 'Об’єм неможливо визначити');
    text('total-price', money(derived.pricing.totalKop));
    node('blocking-errors').hidden = derived.errors.length === 0;
    text('validation-status', derived.isValid ? 'Конфігурація коректна за демонстраційною моделлю.' : 'Виправте блокувальні помилки.');
    const updateRows = (id, data, build) => {
        const element = node(id);
        const signature = JSON.stringify(data);
        if (element && element.getAttribute('data-content') !== signature) {
            element.setAttribute('data-content', signature);
            element.replaceChildren(...data.map(build));
        }
    };
    updateRows('cost-lines', derived.pricing.lines, (line) => {
        const row = document.createElement('div');
        const term = document.createElement('dt'); term.textContent = line.label;
        const amount = document.createElement('dd'); amount.textContent = money(line.amountKop);
        row.replaceChildren(term, amount); return row;
    });
    for (const [id, issues] of [['validation-errors', derived.errors], ['validation-warnings', derived.warnings]]) {
        updateRows(id, issues, (item) => { const li = document.createElement('li'); li.textContent = item.message; return li; });
    }

    renderSpecialty(root, state, derived);
    renderPreview(root, state, derived);
}
