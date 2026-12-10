import { trashIcon } from '../cart/icons.js';
import { getCartStore } from '../cart/runtime.js';
import { validateField, bindContactInput } from './validation.js';
import { bindMobileMenu } from '../mobile-menu.mjs';
import { ingredientLines, formatMoney } from '../constructor/ui/presentation.js';
import { grinds } from '../catalog/catalog-store.js';
const $ = selector => document.querySelector(selector);
const form = $('#checkout-form');
const controls = [...form.querySelectorAll('input, select, textarea')];
const touched = new Set();
let cart, submitting = false, confirmed = false, unsubscribe;
bindMobileMenu({ menu: $('#mobile-menu'), anchor: $('[data-menu-anchor]'), trigger: $('#menu-trigger'), desktopQuery: '(min-width:1280px)', desktopFocus: $('header a') });

function validate(showAll = false) {
    let valid = true;
    for (const field of controls) {
        const message = validateField(field);
        if (message) valid = false;
        const visible = !field.matches(':disabled') && (showAll || touched.has(field));
        field.setAttribute('aria-invalid', String(visible && !!message));
        const error = $('#' + field.id + '-error');
        const errorText = visible ? message : '';
        if (error.textContent !== errorText) error.textContent = errorText;
        error.hidden = !visible || !message;
        const state = !visible || (field.id === 'comment' && !field.value.trim()) ? 'idle' : message ? 'error' : 'success';
        field.dataset.state = state;
        if (field.id === 'phone') $('#checkout-phone-control').dataset.state = state;
    }
    const wasDisabled = $('#checkout-submit').disabled;
    $('#checkout-submit').disabled = !valid || submitting || confirmed || !cart?.getItems().length;
    if (touched.size && wasDisabled !== $('#checkout-submit').disabled) {
        $('#checkout-form-status').textContent = $('#checkout-submit').disabled
            ? 'Перевірте обов’язкові поля. Кнопка підтвердження поки недоступна.'
            : 'Усі обов’язкові поля заповнені коректно. Кнопка підтвердження активна.';
    }
    $('#checkout-submit-help').hidden = valid || confirmed;
    return valid;
}
function totals() {
    if (!cart) return;
    $('#checkout-subtotal').textContent = formatMoney(cart.getSubtotal());
    $('#checkout-total').textContent = formatMoney(cart.getSubtotal());
}
function node(tag, text, className) { const el=document.createElement(tag); if (text !== undefined) el.textContent=text; if (className) el.className=className; return el; }
function renderItems(container, items, editable) {
    const active = document.activeElement;
    const focusedId = active?.closest('[data-item-id]')?.dataset.itemId;
    const focusedAction = active?.dataset.action;
    container.replaceChildren(...items.map(item => {
        const li=node('li', undefined, 'checkout-item rc-cart-item'); li.dataset.itemId=item.itemId;
        const body=node('div',undefined,'rc-cart-item-body');
        if (item.type === 'custom_drink') {
            li.classList.add('rc-custom-drink-item');
            const thumbnail = node('span', undefined, 'rc-custom-drink-thumbnail');
            thumbnail.setAttribute('aria-hidden', 'true');
            li.append(thumbnail);
        } else {
            const image=node('img'); image.src=item.image?.src || 'assets/images/product-placeholder.svg'; image.alt=item.image?.alt || item.name; image.width=64;image.height=80;
            image.addEventListener('error',()=>{image.src='assets/images/product-placeholder.svg';},{once:true});
            li.append(image);
        }
        body.append(node('h3',item.name));
        const description=item.type==='custom_drink' ? `${item.mode === 'classic' ? 'Classic' : 'Specialty'} · ${item.configuration.temperature === 'hot' ? 'Гарячий' : 'З льодом'}` : [item.weight ? item.weight+' г' : '1 шт.', grinds[item.grind]].filter(Boolean).join(' · ');
        body.append(node('p',description,'checkout-help'));
        if(!editable) body.append(node('p',`Кількість: ${item.quantity}`,'checkout-help'));
        if(item.type==='custom_drink') {
            const details=node('details'); details.append(node('summary','Склад напою'));
            const list=node('ul'); ingredientLines(item.configuration).forEach(text=>list.append(node('li',text))); details.append(list); body.append(details);
        }
        const actions=node('div',undefined,'rc-cart-item-controls');
        if(editable) {
            const stepper=node('div',undefined,'rc-cart-stepper'); stepper.setAttribute('role','group'); stepper.setAttribute('aria-label',`Кількість: ${item.name}`);
            for(const [action,label,disabled] of [['decrease','−',item.quantity<=1],['increase','+',item.quantity>=99]]) {
                const button=node('button',label);button.type='button';button.dataset.action=action;button.disabled=disabled;
                button.setAttribute('aria-label',`${action==='decrease'?'Зменшити кількість':'Збільшити кількість'}: ${item.name}`);stepper.append(button);
                if(action==='decrease') {const count=node('output',String(item.quantity));count.setAttribute('aria-label','Кількість');stepper.append(count);}
            }
            const remove=node('button',undefined,'rc-cart-remove');remove.type='button';remove.dataset.action='remove';remove.innerHTML=trashIcon;remove.setAttribute('aria-label',`Видалити: ${item.name}`);remove.title='Видалити товар';
            actions.append(stepper,remove);
        }
        actions.append(node('strong',formatMoney(item.unitPrice*item.quantity)));body.append(actions);
        li.append(body);return li;
    }));
    if(focusedId && editable) {
        const row=[...container.children].find(li=>li.dataset.itemId===focusedId);
        (row?.querySelector(`[data-action="${focusedAction}"]:not(:disabled)`) || row?.querySelector('button:not(:disabled)') || $('#checkout-summary-title')).focus({preventScroll:true});
    }
}
$('#checkout-summary-title').tabIndex=-1;
function renderCart() {
    if (submitting || confirmed) return;
    const empty=!cart.getItems().length;
    $('#checkout-empty').hidden=!empty; $('#checkout-layout').hidden=empty;
    renderItems($('#checkout-items'), cart.getItems(), true); totals();validate();
}
controls.forEach(field => {
    const update = () => {
        touched.add(field);
        if ($('#comment').value.length > 500) $('#comment').value = $('#comment').value.slice(0, 500);
        $('#comment-count').textContent = `${$('#comment').value.length} / 500`;
        validate();
    };
    const kind = ['first-name', 'last-name'].includes(field.id) ? 'name' : field.id === 'email' ? 'email' : field.id === 'phone' ? 'phone' : null;
    if (kind) bindContactInput(field, kind, update);
    else field.addEventListener('input', update);
    field.addEventListener('blur', update);
    field.addEventListener('change', update);
});
$('#checkout-items').addEventListener('click',async event=>{
    const button=event.target.closest('[data-action]');if(!button || submitting)return;
    const item=cart.getItems().find(item=>item.itemId===button.closest('[data-item-id]').dataset.itemId);if(!item)return;
    button.disabled=true;
    try { if(button.dataset.action==='remove') await cart.removeItem(item.itemId);else await cart.updateQuantity(item.itemId,item.quantity+(button.dataset.action==='increase'?1:-1)); }
    catch(error){$('#checkout-status').textContent=error.message;renderCart();}
});
form.addEventListener('submit',async event=>{
    event.preventDefault();if(submitting || confirmed || !cart)return;
    if(!validate(true)){controls.find(field=>!field.matches(':disabled')&&!field.validity.valid)?.focus();return;}
    cart.refresh();const snapshot=cart.getCheckoutData();if(!snapshot.items.length){renderCart();return;}
    // Order and contact details exist only in memory; nothing is persisted except the cleared cart.
    const order={contact:{firstName:$('#first-name').value.trim(),lastName:$('#last-name').value.trim(),phone:'+380'+$('#phone').value,email:$('#email').value.trim()},comment:$('#comment').value.trim(),number:'RC-'+crypto.randomUUID(),date:new Date().toISOString(),items:structuredClone(snapshot.items),pickup:'Самовивіз із магазину',total:snapshot.subtotal};
    submitting=true;$('#checkout-submit').disabled=true;$('#checkout-fields').disabled=true;
    try {
        await cart.clear(snapshot.items);
        confirmed=true;
        $('#checkout-submit-help').hidden=true;
        $('#checkout-layout').hidden=true;$('#checkout-empty').hidden=true;$('#checkout-status').textContent='';
        const rows=[['Номер',order.number],['Дата',new Date(order.date).toLocaleString('uk-UA')],['Отримання',order.pickup],['Оплата','При отриманні'],['Самовивіз','Безкоштовно'],['Разом',formatMoney(order.total)]];
        if(order.comment) rows.push(['Коментар',order.comment]);
        $('#confirmation-details').replaceChildren(...rows.map(([label,value])=>{const row=node('div');row.append(node('dt',label),node('dd',value));return row;}));
        renderItems($('#confirmation-items'),order.items,false);
        $('#checkout-confirmation').hidden=false;form.reset();$('#confirmation-title').focus();
    } catch(error) { $('#checkout-status').textContent=error.message || 'Не вдалося сформувати замовлення. Кошик не очищено.';cart.refresh(); }
    finally {submitting=false;$('#checkout-fields').disabled=false;if(!confirmed)renderCart();}
});
async function initialize(){
    $('#checkout-retry').hidden=true;
    try {cart=await getCartStore();unsubscribe?.();unsubscribe=cart.subscribe(renderCart);$('#checkout-status').textContent=cart.getNotice();renderCart();}
    catch {$('#checkout-status').textContent='Не вдалося завантажити кошик. Спробуйте ще раз.';$('#checkout-retry').hidden=false;}
}
$('#checkout-retry').addEventListener('click',initialize);initialize();
