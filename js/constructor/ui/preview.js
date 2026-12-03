import { catalog } from '../catalog.js';

// Heights encode volume relative to capacity; the SVG clip prevents overflow.
export function previewLayers(state, capacity, source = catalog) {
    const largest = source.cups.filter(c => c.available !== false).reduce((max,c) => Math.max(max,c.capacityMl),0);
    const scaleMl = capacity.selectedCup?.capacityMl || largest;
    const volumes = [['espresso','Еспресо'],['milk','Молоко'],['water','Вода'],['syrups','Сиропи'],['ice','Лід']]
        .map(([id,label]) => [id,label,Number.isFinite(capacity.totalVolumeMl) ? capacity.volumes?.[id] || 0 : 0]);
    let filled = 0;
    const layers = volumes.map(([id,label,volumeMl]) => {
        const height = scaleMl > 0 ? Math.min(168-filled,168*volumeMl/scaleMl) : 0;
        filled += height;
        return {id,label,volumeMl,height,y:224-filled};
    });
    return {scaleMl, fallback:!capacity.selectedCup, layers};
}

export function renderPreview(root, state, derived) {
    const preview = previewLayers(state, derived.capacity);
    for (const layer of preview.layers) {
        const rect = root.querySelector('#layer-' + layer.id);
        rect.setAttribute('height', String(layer.height));
        rect.setAttribute('y', String(layer.y));
    }
    const description = preview.layers.filter(layer=>layer.volumeMl>0).map(layer=>layer.label + ': ' + layer.volumeMl + ' мл').join('; ') || 'Порожня чашка';
    root.querySelector('#drink-description').textContent = description;
    root.querySelector('#preview-caption').textContent = 'Схематичні шари, без моделювання змішування. Масштаб: ' + preview.scaleMl + ' мл.' +
        (preview.fallback ? ' Найбільша чашка лише для масштабу; відповідну чашку не вибрано.' : '');
    const legend = root.querySelector('#preview-legend');
    if (legend.getAttribute('data-content') !== description) {
        legend.setAttribute('data-content', description);
        legend.replaceChildren(...preview.layers.filter(layer=>layer.volumeMl>0).map(layer=>{
            const li=document.createElement('li'); li.textContent=layer.label + ': ' + layer.volumeMl + ' мл'; return li;
        }));
    }
}
