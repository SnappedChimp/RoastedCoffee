import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createDOM } from './dom-fixture.mjs';
import { catalog } from '../../js/constructor/catalog.js';
import { bindConfigurationEvents } from '../../js/constructor/ui/events.js';

// Executes the real ES-module entry point and its real imports against a DOM adapter.
// This suite checks events and data binding, not browser geometry or accessibility rendering.
test('UI integration with the centralized Store', async (t) => {
    const html = await readFile(new URL('../../constructor.html', import.meta.url), 'utf8');
    const fixture = createDOM(html);
    const { document, window, root, media } = fixture;
    const previousGlobals = new Map(['document', 'window', 'location', 'history']
        .map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    Object.assign(globalThis, { document, window, location: fixture.location, history: fixture.history });
    try {
        await import('../../js/constructor/main.js'); fixture.flush();
        const select = (id) => root.querySelector(`#${id}`);
        const modes = root.querySelectorAll('[name="constructor-mode"]');
        await t.test('initial catalog controls are active only for implemented Classic editing', () => {
            assert.equal(select('recipe-choice').children.length, 6);
            assert.equal(select('recipe-choice').value, 'recipe-cappuccino');
            assert.equal(select('milk-kind').children.length, 6);
            assert.equal(select('milk-kind').value, 'milk-cow');
            assert.equal(select('milk-volume').value, '125');
            assert.equal(select('milk-volume').step, String(catalog.ranges.milkVolumeMl.step));
            assert.equal(select('water-volume').value, '0');
            assert.equal(select('drink-temperature').value, 'hot');
            assert.equal(select('cup-size').value, '');
            assert.equal(select('cup-size').children.length, 4);
            assert.equal(select('signature-blend').value, catalog.defaultBlendId);
            assert.equal(select('blend-share').value, '70');
            assert.equal(select('blend-roast').value, 'brazil-medium');
            assert.equal(root.querySelector('[data-extra-options]').children.length, 1);
            assert(root.querySelectorAll('[name="bean-kind"]')[1].checked);
            assert(root.querySelectorAll('[name="cup-mode"]')[0].checked);
            for (const id of ['recipe-choice', 'milk-kind', 'milk-volume', 'water-volume', 'drink-temperature']) {
                const input = select(id);
                for (let ancestor = input; ancestor; ancestor = ancestor.parent) assert(!ancestor.disabled, id);
            }
            for (const id of ['single-bean', 'bean-roast', 'signature-blend', 'blend-component', 'blend-roast', 'blend-share']) {
                let ancestor = select(id);
                while (ancestor && !ancestor.disabled) ancestor = ancestor.parent;
                assert(ancestor, id);
            }
            assert(select('cup-size').disabled);
            assert(!root.querySelector('.constructor-action').querySelector('button').disabled);
        });
        await t.test('mode updates preserve DOM nodes and option population', () => {
            const originalOptions = [...select('recipe-choice').children];
            const special = root.querySelectorAll('[data-specialty]');
            assert(special.every((item) => item.hidden));
            modes[1].checked = true; modes[1].emit('change');
            assert(special.every((item) => !item.hidden)); assert.equal(modes[0].checked, false);
            modes[0].checked = true; modes[0].emit('change');
            assert(special.every((item) => item.hidden));
            assert.equal(select('recipe-choice').replaceCount, 1);
            assert.deepEqual(select('recipe-choice').children, originalOptions);
            assert.equal(select('milk-volume').value, '125');
        });
        await t.test('accordions remain independent across Store mode changes', () => {
            select('trigger-base').emit('click');
            assert(!select('panel-base').hidden && !select('panel-recipe').hidden);
            modes[1].checked = true; modes[1].emit('change');
            select('trigger-beans').emit('click');
            modes[0].checked = true; modes[0].emit('change');
            modes[1].checked = true; modes[1].emit('change');
            assert(!select('panel-beans').hidden && !select('panel-base').hidden);
            for (const trigger of root.querySelectorAll('[data-accordion]')) assert.equal(select(trigger.attrs['aria-controls']).hidden, trigger.attrs['aria-expanded'] !== 'true');
        });
        await t.test('dropdown toggle, Escape, outside click, focus exit and desktop transition', () => {
            const trigger = select('constructor-menu-trigger'), menu = select('constructor-mobile-menu');
            trigger.focus(); trigger.emit('click');
            assert(menu.popoverOpen); assert.equal(document.activeElement, trigger);
            assert.equal(trigger.getAttribute('aria-controls'), 'constructor-mobile-menu');
            assert.equal(trigger.getAttribute('aria-expanded'), 'true');
            assert.equal(root.style.position, undefined);
            assert.equal(menu.style.values['--menu-width'], '390px');
            trigger.emit('click'); assert(!menu.popoverOpen);
            trigger.emit('keydown', { key:'ArrowDown', preventDefault() {} });
            assert.equal(document.activeElement, menu.querySelector('a[href]'));
            document.emit('keydown', { key:'Escape', preventDefault() {} });
            assert(!menu.popoverOpen); assert.equal(document.activeElement, trigger);
            trigger.emit('click'); document.emit('pointerdown', { target: root }); assert(!menu.popoverOpen);
            trigger.emit('click'); document.emit('focusin', { target: root }); assert(!menu.popoverOpen);
            trigger.emit('click'); menu.querySelector('a[href]').emit('click'); assert(!menu.popoverOpen);
            trigger.emit('click'); media.get('(min-width:1280px)').change(true);
            assert(!menu.popoverOpen); assert.equal(document.activeElement, root.querySelector('.constructor-navbar a[aria-current="page"]'));
        });
        const change = (id, value, event = 'change') => { select(id).value = String(value); select(id).emit(event); };
        const ingredientText = () => select('active-ingredients').children.map((item) => item.textContent).join(' | ');
        await t.test('all presets update controls and summary without closing accordions', () => {
            const recipes = [
                ['recipe-espresso', 'Еспресо', '1', '0', '0'],
                ['recipe-americano', 'Американо', '1', '0', '150'],
                ['recipe-cappuccino', 'Капучино', '1', '125', '0'],
                ['recipe-latte', 'Лате', '1', '200', '0'],
                ['recipe-flat-white', 'Флет-вайт', '2', '125', '0'],
            ];
            for (const [id, name, shots, milk, water] of recipes) {
                change('recipe-choice', id);
                assert.equal(select('recipe-name').textContent, name);
                assert.equal(select('shot-count').textContent, shots);
                assert.equal(select('milk-volume').value, milk);
                assert.equal(select('water-volume').value, water);
                assert(!select('panel-base').hidden && !select('panel-beans').hidden);
                assert(modes[1].checked);
            }
        });
        await t.test('sliders keep focus, restore original identity and reject malformed values', () => {
            change('recipe-choice', 'recipe-cappuccino');
            const water = select('water-volume'); water.focus();
            change('water-volume', 15, 'input');
            assert.equal(document.activeElement, water);
            assert.equal(select('water-volume'), water);
            assert.match(select('recipe-name').textContent, /Модифікований рецепт/);
            assert.equal(select('summary-water').textContent, '15 мл');
            assert.match(ingredientText(), /Вода · 15 мл/);
            change('water-volume', 'NaN', 'input'); assert.equal(water.value, '15');
            change('water-volume', 17, 'input'); assert.equal(water.value, '15');
            change('water-volume', 0, 'input'); assert.equal(select('recipe-name').textContent, 'Капучино');
            assert(!ingredientText().includes('Вода'));
            assert.equal(select('recipe-choice').replaceCount, 1);
        });
        await t.test('scratch, zero espresso message, stepper limits and focus retention', () => {
            select('create-scratch').emit('click');
            assert.equal(select('recipe-name').textContent, 'Власний рецепт');
            assert.equal(select('recipe-choice').value, '');
            assert.equal(select('shot-count').textContent, '0');
            assert(select('coffee-required').hidden); assert(!select('empty-ingredients').hidden);
            assert(select('validation-errors').children.some(item => /порцію еспресо/.test(item.textContent)));
            assert.equal(select('shots-minus').attrs['aria-disabled'], 'true');
            select('shots-minus').emit('click'); assert.equal(select('shot-count').textContent, '0');
            const plus = select('shots-plus'); plus.focus();
            for (let i=0;i<4;i++) plus.emit('click');
            assert.equal(select('shot-count').textContent, '3');
            assert.equal(plus.attrs['aria-disabled'], 'true'); assert.equal(document.activeElement, plus);
            assert(select('coffee-required').hidden);
            select('reset-configuration').emit('click'); assert.equal(select('shot-count').textContent, '0');
        });
        await t.test('milk slider adds default milk and type changes preserve quantity', () => {
            assert(select('milk-kind').disabled);
            change('milk-volume', 5, 'input');
            assert.equal(select('milk-kind').value, catalog.defaultMilkId); assert(!select('milk-kind').disabled);
            change('milk-kind', 'milk-oat'); assert.equal(select('milk-volume').value, '5');
            assert.match(ingredientText(), /Вівсяне молоко · 5 мл/);
            change('milk-volume', 0, 'input'); assert.equal(select('milk-kind').value, ''); assert(select('milk-kind').disabled);
            change('milk-volume', 10, 'input'); assert.equal(select('milk-kind').value, catalog.defaultMilkId);
        });
        await t.test('syrup sliders retain independent scales and values while shared limits are validated', () => {
            const vanilla=select('amount-syrup-vanilla'),caramel=select('amount-syrup-caramel');
            change('amount-syrup-vanilla', 15, 'input'); change('amount-syrup-caramel', 25, 'input');
            assert.equal(vanilla.max, '40'); assert.equal(select('amount-syrup-hazelnut').max, '40');
            assert.match(ingredientText(), /Ваніль · 15 мл/); assert.match(ingredientText(), /Карамель · 25 мл/);
            change('amount-syrup-vanilla', 20, 'input'); assert.equal(vanilla.value,'20');
            assert.equal(caramel.value,'25'); assert.equal(caramel.max,'40');
            assert(select('validation-errors').children.some(item => /Сиропи: максимум 40 мл/.test(item.textContent)));
            const syrupValues = root.querySelectorAll('[data-syrup-id]').map(input => input.value);
            change('milk-volume', 50, 'input'); change('water-volume', 100, 'input');
            assert.equal(select('milk-volume').value,'50');
            assert.deepEqual(root.querySelectorAll('[data-syrup-id]').map(input => input.value), syrupValues);
            change('amount-syrup-caramel', 0, 'input'); assert(!ingredientText().includes('Карамель'));
            assert.equal(vanilla.value,'20');
            assert.equal(vanilla.max,'40'); assert.equal(select('amount-syrup-hazelnut').max,'40');
            assert(!select('validation-errors').children.some(item => /Сиропи: максимум/.test(item.textContent)));
            assert.equal(select('amount-syrup-caramel'),caramel);
        });
        await t.test('extras, temperature and manual/auto cup update only text and control state', () => {
            const extras=root.querySelectorAll('[data-extra-id]');
            assert.equal(extras.length, 1);
            extras[0].checked=true;extras[0].emit('change');
            assert.match(ingredientText(), /Кориця/);
            assert.equal(select('summary-extras').textContent, 'Сиропи: 20 мл · добавок: 1');
            extras[0].checked=false;extras[0].emit('change');assert(!ingredientText().includes('Кориця'));
            assert.equal(select('summary-extras').textContent, 'Сиропи: 20 мл · добавок: 0');
            const before=ingredientText(); change('drink-temperature','iced');
            assert.equal(select('summary-temperature').textContent,'З льодом');assert.equal(ingredientText(),before);
            const cups=root.querySelectorAll('[name="cup-mode"]');cups[1].checked=true;cups[1].emit('change');
            assert(!select('cup-size').disabled);assert.equal(select('cup-size').value,'cup-s');
            change('cup-size','cup-l');assert.match(select('cup-summary').textContent,/L — 400 мл/);
            cups[0].checked=true;cups[0].emit('change');assert(select('cup-size').disabled);assert.equal(select('cup-size').value,'');
            assert.equal(ingredientText(),before);
        });
        await t.test('preset reset restores controls, retains specialty/mode/accordion state and single listeners', () => {
            change('recipe-choice','recipe-latte');change('milk-volume',50,'input');change('drink-temperature','iced');
            const button=select('reset-configuration');button.focus();button.emit('click');
            assert.equal(select('milk-volume').value,'200');assert.equal(select('drink-temperature').value,'hot');
            assert.equal(select('recipe-name').textContent,'Лате');assert.equal(document.activeElement,button);
            assert(!select('panel-base').hidden && !select('panel-beans').hidden);assert(modes[1].checked);
            assert.equal(select('blend-share').value,'70');
            bindConfigurationEvents(root, null, () => {}); // must return existing binding, not attach again
            assert.equal(select('shots-plus').events.click.length,1);
            assert.equal(select('milk-volume').events.input.length,1);
            assert(!root.querySelector('.constructor-action').querySelector('button').disabled);
        });
        await t.test('derived volume, cup, prices and errors react without replacing controls', () => {
            change('recipe-choice','recipe-cappuccino');
            assert.equal(select('volume-value').textContent,'155 мл');
            assert.equal(select('total-price').textContent,'58,84 ₴');
            assert.match(select('cup-summary').textContent,/S — 200 мл/);
            const water=select('water-volume');water.focus();
            change('water-volume',50,'input');
            assert.equal(select('volume-value').textContent,'205 мл');
            assert.match(select('cup-summary').textContent,/M — 300 мл/);
            assert.equal(select('total-price').textContent,'60,34 ₴');
            assert.equal(document.activeElement,water);
            change('water-volume',300,'input');
            assert.equal(select('total-price').textContent,'— ₴');
            assert(select('validation-errors').children.length>0);
            assert.equal(select('water-volume'),water);
            assert(!select('panel-base').hidden);
            select('reset-configuration').emit('click');
            assert.equal(select('validation-errors').children.length,0);
            assert.equal(select('total-price').textContent,'58,84 ₴');
            assert(!root.querySelector('.constructor-action').querySelector('button').disabled);
        });
        await t.test('Specialty selection, sensory bars and SVG update while retaining focus', () => {
            const kinds=root.querySelectorAll('[name="bean-kind"]');
            kinds[0].checked=true;kinds[0].emit('change');
            assert(!select('single-bean').disabled);
            change('single-bean','bean-ethiopia-yirgacheffe');
            assert.equal(select('bean-roast').value,'ethiopia-medium');
            change('bean-roast','ethiopia-light');
            assert.equal(select('total-price').textContent,'61,90 ₴');
            assert.equal(select('sensory-value-acidity').textContent,'5.0 / 5');
            assert.match(select('bean-information').textContent,/Yirgacheffe/);
            kinds[2].checked=true;kinds[2].emit('change');
            assert.equal(select('blend-share').value,'50');
            const slider=select('blend-share');slider.focus();
            change('blend-share',90,'input');
            assert.equal(document.activeElement,slider);
            assert.match(select('blend-share-value').textContent,/90% \/ 10%/);
            const price=select('total-price').textContent;
            modes[0].checked=true;modes[0].emit('change');
            assert.equal(select('total-price').textContent,'58,84 ₴');
            modes[1].checked=true;modes[1].emit('change');
            assert.equal(select('blend-share').value,'90');
            assert.equal(select('total-price').textContent,price);
            select('reset-configuration').emit('click');
            assert.equal(select('blend-share').value,'90');
            assert.equal(Number(select('layer-espresso').getAttribute('height')),25.2);
            select('create-scratch').emit('click');
            assert.equal(select('layer-espresso').getAttribute('height'),'0');
            assert(!select('sensory-panel').hidden);
            assert(select('sensory-values').hidden);
            assert.match(select('sensory-empty').textContent,/Додайте кавову основу/);
            change('water-volume',300,'input');change('milk-volume',300,'input');
            assert(select('preview-caption').hidden);
            assert.equal(select('preview-caption').textContent, '');
            assert.equal(select('total-price').textContent,'— ₴');
            assert.equal(select('blend-share'),slider);
            change('recipe-choice','recipe-cappuccino');
        });
        await t.test('Specialty controls are reachable and support every available bean and roast', () => {
            const reachable = id => {
                for (let element=select(id);element;element=element.parent) {
                    assert(!element.disabled, id + ' disabled');
                    assert(!element.hidden, id + ' hidden');
                }
            };
            modes[0].checked=true;modes[0].emit('change');
            modes[1].checked=true;modes[1].emit('change');
            assert(!select('panel-beans').hidden);
            const kinds=root.querySelectorAll('[name="bean-kind"]');
            kinds[0].checked=true;kinds[0].emit('change');
            reachable('single-bean');reachable('bean-roast');
            for (const bean of catalog.beans) {
                const variants=catalog.roastVariants.filter(v=>v.beanId===bean.id && v.available!==false);
                change('single-bean',bean.id);
                assert.deepEqual(select('bean-roast').children.map(o=>o.value),variants.map(v=>v.id));
                for (const variant of variants) {
                    change('bean-roast',variant.id);
                    assert.equal(select('bean-roast').value,variant.id);
                    assert.equal(select('sensory-value-acidity').textContent,variant.sensory.acidity.toFixed(1)+' / 5');
                    assert.match(select('bean-information').textContent,new RegExp(bean.region));
                }
            }
            change('single-bean','bean-brazil-santos');change('bean-roast','brazil-dark');
            change('single-bean','bean-ethiopia-yirgacheffe');
            assert.equal(select('bean-roast').value,'ethiopia-light'); // dark unavailable: catalog-first fallback
            change('bean-roast','ethiopia-medium');change('single-bean','bean-colombia-huila');
            assert.equal(select('bean-roast').value,'colombia-medium'); // preserve available roast level
            kinds[1].checked=true;kinds[1].emit('change');
            if (select('panel-blend').hidden) select('trigger-blend').emit('click');
            reachable('activate-custom-blend');
            select('activate-custom-blend').emit('click');
            assert(select('custom-blend-prompt').hidden);
            for (const id of ['blend-component','blend-roast','blend-component-2','blend-roast-2','blend-share']) reachable(id);
            change('blend-component','bean-ethiopia-yirgacheffe');
            change('blend-roast','ethiopia-light');
            change('blend-component-2','bean-brazil-santos');
            change('blend-roast-2','brazil-dark');
            assert.equal(select('blend-roast').value,'ethiopia-light');
            assert.equal(select('blend-roast-2').value,'brazil-dark');
            change('blend-share',50,'input');
            assert.equal(select('total-price').textContent,'60,10 ₴');
            assert.equal(select('sensory-value-acidity').textContent,'3.0 / 5');
            change('blend-share',90,'input');
            assert.equal(select('total-price').textContent,'61,54 ₴');
            assert.equal(select('sensory-value-acidity').textContent,'4.6 / 5');
            change('blend-component-2','bean-ethiopia-yirgacheffe');
            assert.equal(select('blend-roast-2').value,'ethiopia-medium');
            assert(!select('blend-roast-2').children.some(o=>o.value==='ethiopia-light'));
            change('blend-roast-2','ethiopia-light'); // forged duplicate is rejected and UI restored
            assert.equal(select('blend-roast-2').value,'ethiopia-medium');
            change('blend-roast-2','guatemala-dark');
            assert.equal(select('blend-roast-2').value,'ethiopia-medium');
            const composition=select('blend-composition').textContent;
            modes[0].checked=true;modes[0].emit('change');
            assert.equal(select('total-price').textContent,'58,84 ₴');
            modes[1].checked=true;modes[1].emit('change');
            assert.equal(select('blend-composition').textContent,composition);
            reachable('blend-roast-2');
        });
        await t.test('composition masses, proportion meter, informational card and positive status are reactive', () => {
            const kinds=root.querySelectorAll('[name="bean-kind"]');
            kinds[1].checked=true;kinds[1].emit('change');
            assert(select('signature-blend').hidden);
            assert.match(select('signature-name').textContent,/Стандартний/);
            assert.match(select('signature-composition').textContent,/70%/);
            assert.match(select('blend-composition').textContent,/6.30 г/);
            assert.match(select('blend-mass').textContent,/9.00 г.*100%/);
            select('shots-plus').emit('click');
            assert.match(select('blend-composition').textContent,/12.60 г/);
            assert.match(select('blend-mass').textContent,/18.00 г/);
            assert(select('blocking-errors').hidden);
            assert.match(select('validation-status').textContent,/готовий до замовлення/);
            kinds[2].checked=true;kinds[2].emit('change');
            change('blend-share',10,'input');
            assert.equal(select('blend-segment-first').style.values.width,'10%');
            assert.match(select('component-information-0').textContent,/10%/);
            assert.match(select('component-information-1').textContent,/90%/);
            assert.match(select('blend-composition').textContent,/1.80 г/);
            assert.match(select('blend-composition').textContent,/16.20 г/);
            change('blend-roast',select('blend-roast-2').value);
            assert.match(select('blend-feedback').textContent,/вже використаний/);
            select('reset-configuration').emit('click');
            assert.match(select('blend-mass').textContent,/9.00 г/);
            assert.equal(select('blend-segment-first').style.values.width,'10%');
        });
        for (const mode of ['classic','specialty']) for (const scratch of [false,true]) {
            await t.test('reset button restores all recipe fields: '+mode+' / '+(scratch?'scratch':'preset'), () => {
                const modeInput=modes.find(input=>input.value===mode);
                modeInput.checked=true;modeInput.emit('change');
                change('recipe-choice','recipe-cappuccino');
                if(scratch) select('create-scratch').emit('click');
                const blend=select('blend-share').value;
                const original={price:select('total-price').textContent,volume:select('volume-value').textContent,
                    svg:select('layer-milk').getAttribute('height'),status:select('validation-status').textContent};
                select('shots-plus').emit('click');
                change('milk-volume',250,'input');change('water-volume',100,'input');
                change('amount-syrup-vanilla',20,'input');change('drink-temperature','iced');
                const extra=root.querySelectorAll('[data-extra-id]')[0];extra.checked=true;extra.emit('change');
                assert.equal(select('summary-extras').textContent, 'Сиропи: 20 мл · добавок: 1');
                const manual=root.querySelectorAll('[name="cup-mode"]')[1];manual.checked=true;manual.emit('change');
                change('cup-size','cup-l');
                const opened=root.querySelectorAll('[data-accordion]').map(trigger=>trigger.getAttribute('aria-expanded'));
                const reset=select('reset-configuration');assert(!reset.disabled);assert.equal(reset.getAttribute('type'),'button');
                reset.focus();reset.emit('click');
                assert.equal(document.activeElement,reset);
                assert.equal(select('shot-count').textContent,scratch?'0':'1');
                assert.equal(select('milk-volume').value,scratch?'0':'125');
                assert.equal(select('water-volume').value,'0');assert.equal(select('amount-syrup-vanilla').value,'0');
                assert(!extra.checked);assert.equal(select('summary-extras').textContent, 'Сиропи: 0 мл · добавок: 0');
                assert.equal(select('drink-temperature').value,'hot');
                assert.equal(select('cup-size').value,'');assert(modeInput.checked);
                assert.equal(select('blend-share').value,blend);
                assert.equal(select('total-price').textContent,original.price);
                assert.equal(select('volume-value').textContent,original.volume);
                assert.equal(select('layer-milk').getAttribute('height'),original.svg);
                assert.equal(select('validation-status').textContent,original.status);
                assert.deepEqual(root.querySelectorAll('[data-accordion]').map(trigger=>trigger.getAttribute('aria-expanded')),opened);
                assert.match(select('reset-status').textContent,/Відновлено/);
                reset.emit('click');assert.match(select('reset-status').textContent,/Відновлено/);
            });
        }
        await t.test('flat sensory widths and two blend segments match derived values', () => {
            change('recipe-choice','recipe-cappuccino');
            const kinds=root.querySelectorAll('[name="bean-kind"]');
            kinds[1].checked=true;kinds[1].emit('change');
            assert.equal(select('sensory-acidity').getAttribute('aria-valuemin'),'0');
            assert.equal(select('sensory-acidity').getAttribute('aria-valuenow'),'2.3');
            assert.equal(parseFloat(select('sensory-fill-acidity').style.values.width),46);
            kinds[2].checked=true;kinds[2].emit('change');
            for(const share of [10,50,90]) {
                change('blend-share',share,'input');
                assert.equal(select('blend-segment-first').style.values.width,share+'%');
                assert.equal(select('blend-segment-second').style.values.width,(100-share)+'%');
                assert.match(select('blend-proportion-label').textContent,new RegExp('Перший: '+share+'%'));
            }
        });
        await t.test('action bar compensation remains initialized', () => {
            assert.equal(root.style.values['--constructor-action-height'], '120px');
            assert.equal(root.querySelectorAll('.constructor-action').length, 1);
        });
    } finally {
        for (const [key, descriptor] of previousGlobals) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else delete globalThis[key];
        }
    }
});
