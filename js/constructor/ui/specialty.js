import { catalog } from '../catalog.js';
import { sensoryKeys } from '../engines/sensory.js';

export function renderSpecialty(root, state, derived) {
    const node = id => root.querySelector('#' + id);
    const text = (id, value) => { node(id).textContent = value; };
    const blend = state.specialty;
    const enabled = state.mode === 'specialty';
    root.querySelectorAll('[data-specialty-controls]').forEach(element => { element.disabled = !enabled; });
    root.querySelectorAll('[name="bean-kind"]').forEach(input => { input.checked = input.value === blend.blendType; });
    root.querySelectorAll('[data-bean-container]').forEach(element => {
        element.hidden = !enabled || element.getAttribute('data-bean-container') !== blend.blendType;
    });
    const optionList = (id, items, selected) => {
        const select = node(id);
        const signature = JSON.stringify(items);
        if (select.getAttribute('data-options') !== signature) {
            select.setAttribute('data-options', signature);
            select.replaceChildren(...items.map(item => {
                const option = document.createElement('option'); option.value = item.id;
                option.textContent = item.label; return option;
            }));
        }
        select.value = selected;
        select.disabled = !enabled;
    };
    const available = catalog.roastVariants.filter(v => v.available !== false);
    for (const [beanId, roastId, index] of [['single-bean','bean-roast',0],['blend-component','blend-roast',0],['blend-component-2','blend-roast-2',1]]) {
        const component = blend.components[index] || blend.components[0];
        const variant = available.find(v => v.id === component.roastVariantId);
        const otherId = blend.blendType === 'custom-blend' ? blend.components[1-index]?.roastVariantId : null;
        const allowed = available.filter(v => v.id !== otherId);
        optionList(beanId, catalog.beans.filter(bean => allowed.some(v => v.beanId === bean.id)), variant.beanId);
        optionList(roastId, allowed.filter(v => v.beanId === variant.beanId).map(v => ({
            id:v.id, label:catalog.roastLevels.find(level => level.id === v.roastLevelId).label
        })), variant.id);
    }
    node('signature-blend').disabled = true; // Fixed catalog template, not an editable selector.
    node('custom-blend-prompt').hidden = blend.blendType === 'custom-blend';
    const share = blend.components[0].percentage;
    node('blend-share').value = String(share);
    node('blend-share').setAttribute('aria-valuetext', share + '% / ' + (100-share) + '%');
    text('blend-share-value', share + '% / ' + (100-share) + '%');
    const descriptions = (derived.blend?.components || []).map(component => ({
        name: component.bean.label + ' · ' + component.bean.country + ' / ' + component.bean.region + ' · ' +
            component.roastLabel + ' · ' + component.percentage + '% · ' + component.massG.toFixed(2) + ' г',
        details: component.bean.country + ', ' + component.bean.region + ' · ' + component.bean.processingMethod +
            ' · ' + component.roastLabel + '. ' + component.bean.description + ' Частка: ' + component.percentage + '%.'
    }));
    text('blend-composition', descriptions.map(item => item.name).join('; ') || 'Немає валідного складу бленду.');
    text('blend-mass', derived.blend ? `Загальна маса: ${derived.blend.totalMassG.toFixed(2)} г · Сума часток: ${derived.blend.totalPercentage}%` : 'Масу не визначено.');
    text('bean-information', descriptions.map(item => item.details).join(' '));
    text('single-information', descriptions[0]?.details || '');
    text('component-information-0', descriptions[0]?.details || '');
    text('component-information-1', descriptions[1]?.details || '');
    const signature = catalog.blends.find(item => item.id === catalog.defaultBlendId);
    text('signature-name', signature.label);
    text('signature-composition', blend.blendType === 'signature-blend' ? descriptions.map(item => item.name).join('; ') : '');
    text('blend-proportion-label', `Перший: ${share}% · Другий: ${100-share}%`);
    node('blend-segment-first').style.setProperty('width', share + '%');
    node('blend-segment-second').style.setProperty('width', (100-share) + '%');
    node('sensory-panel').hidden = !enabled;
    node('sensory-values').hidden = !derived.sensory;
    node('sensory-empty').hidden = !!derived.sensory;
    text('sensory-empty', state.coffee.shots === 0 ? 'Додайте кавову основу, щоб побачити орієнтовний профіль зерен.' :
        'Профіль недоступний: перевірте склад бленду та сенсорні дані.');
    if (derived.sensory) for (const key of sensoryKeys) {
        const score = derived.sensory[key];
        node('sensory-' + key).setAttribute('aria-valuenow', String(score));
        node('sensory-' + key).setAttribute('aria-valuetext', score.toFixed(1) + ' з 5');
        node('sensory-fill-' + key).style.setProperty('width', (score / 5 * 100) + '%');
        text('sensory-value-' + key, derived.sensory[key].toFixed(1) + ' / 5');
    }
}
