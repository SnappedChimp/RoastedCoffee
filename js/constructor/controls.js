import { catalog } from './catalog.js';
import { presets } from './presets.js';

// Populate controls once; events dispatch actions and rendering never rebuilds controls.
export function initializeCatalogControls(root, state) {
    function options(id, entries, selected, emptyLabel) {
        const select = root.querySelector(`#${id}`);
        if (!select) return;
        const items = emptyLabel ? [{ id: '', label: emptyLabel }, ...entries] : entries;
        const nodes = items.map((item) => {
            const option = document.createElement('option');
            option.value = String(item.id);
            option.textContent = item.label;
            return option;
        });
        select.replaceChildren(...nodes);
        select.value = selected === null ? '' : String(selected);
    }
    const available = (items) => items.filter((item) => item.available !== false);
    const component = state.specialty.components[0];
    const variant = catalog.roastVariants.find((item) => item.id === component.roastVariantId);
    const variantsForBean = (beanId) => available(catalog.roastVariants)
        .filter((item) => item.beanId === beanId)
        .map((item) => ({ id: item.id, label: catalog.roastLevels.find((level) => level.id === item.roastLevelId).label }));

    options('recipe-choice', presets, state.recipeId, 'Власний рецепт');
    options('base-choice', catalog.coffeeBases, catalog.coffeeBases[0].id);
    options('single-bean', catalog.beans.filter((bean) => variantsForBean(bean.id).length), variant.beanId);
    options('bean-roast', variantsForBean(variant.beanId), variant.id);
    options('blend-component', catalog.beans.filter((bean) => variantsForBean(bean.id).length), variant.beanId);
    options('blend-roast', variantsForBean(variant.beanId), variant.id);
    options('signature-blend', available(catalog.blends), catalog.defaultBlendId);
    options('milk-kind', available(catalog.milks), state.milk.typeId, 'Без молока');
    options('drink-temperature', catalog.temperatures, state.temperature);
    options('cup-size', catalog.cups, state.cup.manualSizeId, 'Автоматично · ще не визначено');

    const rangeControls = [
        ['milk-volume', 'milkVolumeMl', state.milk.volumeMl],
        ['water-volume', 'waterVolumeMl', state.water.volumeMl],
        ['blend-share', 'blendPercentage', component.percentage],
    ];
    for (const [id, key, value] of rangeControls) {
        const input = root.querySelector(`#${id}`);
        const { min, max, step } = catalog.ranges[key];
        if (input) Object.assign(input, { min: String(min), max: String(max), step: String(step), value: String(value) });
    }
    root.querySelectorAll('[name="bean-kind"]').forEach((input, index) => {
        input.value = catalog.blendTypes[index].id;
        input.checked = input.value === state.specialty.blendType;
    });
    root.querySelectorAll('[name="cup-mode"]').forEach((input, index) => {
        input.value = catalog.cupSelectionModes[index];
        input.checked = input.value === state.cup.selectionMode;
    });
    const extras = root.querySelector('[data-extra-options]');
    if (extras) extras.replaceChildren(...available(catalog.extras).map((item) => {
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = item.id;
        input.name = 'extra';
        input.setAttribute('data-extra-id', item.id);
        input.disabled = false;
        label.append(input, ` ${item.label}`);
        return label;
    }));
    const syrups = root.querySelector('[data-syrup-options]');
    if (syrups) syrups.replaceChildren(...available(catalog.syrups).map((item) => {
        const group = document.createElement('div');
        const label = document.createElement('label');
        const input = document.createElement('input');
        const value = document.createElement('span');
        input.id = `amount-${item.id}`;
        input.setAttribute('id', input.id);
        label.setAttribute('for', input.id);
        value.setAttribute('id', `value-${item.id}`);
        label.append(`${item.label} · `, value);
        input.type = 'range';
        input.setAttribute('type', 'range');
        input.setAttribute('data-syrup-id', item.id);
        input.setAttribute('aria-describedby', 'syrup-total');
        Object.assign(input, { min: String(catalog.ranges.syrupVolumeMl.min), max: String(catalog.ranges.syrupVolumeMl.max), step: String(catalog.ranges.syrupVolumeMl.step), value: '0' });
        group.append(label, input);
        return group;
    }));
    root.querySelectorAll('[data-classic-controls]').forEach((fieldset) => { fieldset.disabled = false; });
    for (const id of ['create-scratch', 'reset-configuration', 'shots-minus', 'shots-plus']) {
        root.querySelector(`#${id}`).disabled = false;
    }

}
