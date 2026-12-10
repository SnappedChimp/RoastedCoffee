import { trashIcon } from './icons.js';
import { ingredientLines, formatMoney } from '../constructor/ui/presentation.js';
import { deriveResults } from '../constructor/engines/validation.js';
import { catalog } from '../constructor/catalog.js';
const e = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const grinds = { whole: 'Ціле зерно', espresso: 'Для еспресо', filter: 'Для фільтра', turkish: 'Для турки' };
export function createCartDrawer(getStore) {
    const dialog = document.createElement('dialog');
    dialog.className = 'rc-cart'; dialog.id = 'roastedcoffee-cart';
    dialog.setAttribute('aria-labelledby', 'rc-cart-title');
    dialog.innerHTML = `<div class="rc-cart-shell"><header class="rc-cart-header"><div><h2 id="rc-cart-title">Ваш кошик</h2><p data-cart-total-count role="status" aria-live="polite">Завантаження…</p></div><button type="button" class="rc-cart-icon" data-cart-close aria-label="Закрити кошик">×</button></header><div class="rc-cart-list" data-cart-list tabindex="0" role="region" aria-label="Позиції кошика"></div><footer class="rc-cart-footer"><p data-cart-message role="status" aria-live="polite"></p><div class="rc-cart-subtotal"><span>Підсумок</span><strong data-cart-subtotal>—</strong></div><a class="rc-cart-button" href="checkout.html" data-cart-checkout>Оформити замовлення</a><button type="button" class="rc-cart-button secondary" data-cart-close>Продовжити покупки</button></footer></div>`;
    document.body.append(dialog);
    const list = dialog.querySelector('[data-cart-list]');
    const status = dialog.querySelector('[data-cart-message]');
    let store;
    let opener;
    let scroll;
    let closing = null;
    let closeResolve;
    let unsubscribe;
    function render() {
        if (!store) return;
        const focus = document.activeElement;
        const focusedId = focus?.closest('[data-cart-item]')?.dataset.cartItem;
        const focusedAction = focus?.dataset.cartAction;
        const focusedDetails = focus?.tagName === 'SUMMARY';
        const focusedEdit = focus?.hasAttribute('data-cart-edit');
        const expanded = new Set([...list.querySelectorAll('details[open]')].map(d => d.closest('[data-cart-item]').dataset.cartItem));
        const items = store.getItems();
        dialog.querySelector('[data-cart-checkout]').hidden = items.length === 0;
        list.innerHTML = items.length ? items.map(item => {
            const drink = item.type === 'custom_drink';
            const config = item.configuration;
            const result = drink ? deriveResults(config) : null;
            const temperature = drink ? catalog.temperatures.find(t => t.id === config.temperature)?.label : '';
            const details = drink ? [...ingredientLines(config), `Подача: ${temperature}`, `Чашка: ${result.capacity.selectedCup?.label || '—'}`,
                ...(config.mode === 'specialty' ? (result.blend?.components || []).map(c => `${c.bean.label} · ${c.roastLabel} · ${c.percentage}%`) : [])] : [];
            const parameters = drink ? `${config.mode === 'classic' ? 'Classic' : 'Specialty'} · ${temperature} · ${result.capacity.totalVolumeMl} мл` : [item.weight ? `${item.weight} г` : '1 шт.', grinds[item.grind]].filter(Boolean).join(' · ');
            return `<article class="rc-cart-item${drink ? ' rc-custom-drink-item' : ''}" data-cart-item="${e(item.itemId)}">${drink ? '<span class="rc-custom-drink-thumbnail" aria-hidden="true"></span>' : `<img src="${e(item.image.src)}" alt="${e(item.image.alt)}" width="72" height="88">`}<div class="rc-cart-item-body"><h3>${e(item.name)}</h3><p class="rc-cart-muted">${e(parameters)}</p>
            ${drink ? `<details ${expanded.has(item.itemId) ? 'open' : ''}><summary>Повний склад</summary><ul>${details.map(line => `<li>${e(line)}</li>`).join('')}</ul></details><a class="rc-cart-edit" href="constructor.html?editItem=${encodeURIComponent(item.itemId)}" data-cart-edit="${e(item.itemId)}">Редагувати конфігурацію</a>` : ''}
            <div class="rc-cart-item-controls"><div class="rc-cart-stepper" role="group" aria-label="Кількість: ${e(item.name)}"><button type="button" data-cart-action="decrease" ${item.quantity <= 1 ? 'disabled' : ''} aria-label="Зменшити кількість: ${e(item.name)}">−</button><output aria-label="Кількість">${item.quantity}</output><button type="button" data-cart-action="increase" ${item.quantity >= 99 ? 'disabled' : ''} aria-label="Збільшити кількість: ${e(item.name)}">+</button></div><button class="rc-cart-remove" type="button" data-cart-action="remove" aria-label="Видалити: ${e(item.name)}" title="Видалити товар">${trashIcon}</button><strong>${formatMoney(item.unitPrice * item.quantity)}</strong></div></div></article>`;
        }).join('') : `<div class="rc-cart-empty"><h3>Поки що тут порожньо</h3><p>Оберіть улюблену каву або створіть власний напій.</p><a class="rc-cart-button" href="catalog.html">Переглянути каталог</a></div>`;
        list.querySelectorAll('img').forEach(img => img.addEventListener('error', () => { img.src = 'assets/images/product-placeholder.svg'; }, { once: true }));
        dialog.querySelector('[data-cart-total-count]').textContent = `Одиниць продукції: ${store.getItemCount()}`;
        dialog.querySelector('[data-cart-subtotal]').textContent = formatMoney(store.getSubtotal());
        if (store.getNotice()) status.textContent = store.getNotice();
        if (focusedId && dialog.open) {
            const row = [...list.querySelectorAll('[data-cart-item]')].find(node => node.dataset.cartItem === focusedId);
            const nextFocus = (focusedDetails ? row?.querySelector('summary') : focusedEdit ? row?.querySelector('[data-cart-edit]') : row?.querySelector(`[data-cart-action="${focusedAction}"]:not(:disabled)`)) || row?.querySelector('button:not(:disabled)') || list;
            nextFocus.focus({ preventScroll: true });
        }
    }
    async function load() {
        try {
            store = await getStore();
            unsubscribe?.(); unsubscribe = store.subscribe(render);
            render(); status.textContent = store.getNotice();
        } catch {
            list.innerHTML = '<div class="rc-cart-empty"><p>Не вдалося завантажити кошик.</p><button type="button" class="rc-cart-button" data-cart-retry>Спробувати ще раз</button></div>';
            status.textContent = 'Перевірте з’єднання та відкрийте сайт через HTTP-сервер.';
        }
    }
    function finishClose() {
        dialog.classList.remove('rc-cart-closing');
        if (scroll) {
            document.body.style.position = scroll.position; document.body.style.top = scroll.top; document.body.style.width = scroll.width;
            document.documentElement.style.overflow = scroll.overflow;
            window.scrollTo({ top: scroll.y, behavior: 'instant' }); scroll = null;
        }
        document.querySelectorAll('[data-cart-open]').forEach(button => button.setAttribute('aria-expanded', 'false'));
        if (opener?.isConnected) opener.focus({ preventScroll: true });
        closing = null; closeResolve?.(); closeResolve = null;
    }
    function close() {
        if (closing) return closing;
        if (!dialog.open) return Promise.resolve();
        closing = new Promise(resolve => { closeResolve = resolve; });
        dialog.classList.add('rc-cart-closing');
        setTimeout(() => { if (dialog.open) dialog.close(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180);
        return closing;
    }
    dialog.addEventListener('close', finishClose);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.addEventListener('click', async event => {
        if (event.target.closest('[data-cart-close]')) { close(); return; }
        if (event.target.closest('[data-cart-retry]')) { load(); return; }
        if (event.target === dialog) {
            const rect = dialog.getBoundingClientRect();
            if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
        }
        const edit = event.target.closest('[data-cart-edit]');
        if (edit && window.location.pathname.endsWith('/constructor.html')) {
            event.preventDefault(); await close();
            window.dispatchEvent(new CustomEvent('roastedcoffee:edit-drink', { detail: { itemId: edit.dataset.cartEdit } }));
            return;
        }
        const action = event.target.closest('[data-cart-action]');
        if (!action || !store) return;
        const id = action.closest('[data-cart-item]').dataset.cartItem;
        const item = store.getItems().find(item => item.itemId === id);
        if (!item) return;
        try {
            action.disabled = true;
            if (action.dataset.cartAction === 'remove') await store.removeItem(id);
            else await store.updateQuantity(id, item.quantity + (action.dataset.cartAction === 'increase' ? 1 : -1));
            status.textContent = action.dataset.cartAction === 'remove' ? 'Позицію видалено.' : 'Кількість оновлено.';
        } catch (error) { status.textContent = error.message; action.disabled = false; }
    });
    return { async open(trigger) {
        if (closing) await closing;
        if (dialog.open) return;
        // Native modal top layer handles focus trapping and makes the page inert.
        // Do not stack this drawer over another modal with its own scroll lock.
        if (document.querySelector('dialog[open]')) return;
        document.querySelectorAll('[popover]:popover-open').forEach(menu => menu.hidePopover());
        opener = trigger || document.activeElement;
        scroll = { y: window.scrollY, position: document.body.style.position, top: document.body.style.top, width: document.body.style.width, overflow: document.documentElement.style.overflow };
        dialog.showModal();
        document.body.style.width = `${document.documentElement.clientWidth}px`; document.body.style.position = 'fixed'; document.body.style.top = `-${scroll.y}px`;
        document.documentElement.style.overflow = 'hidden';
        document.querySelectorAll('[data-cart-open]').forEach(button => button.setAttribute('aria-expanded', 'true'));
        dialog.querySelector('[data-cart-close]').focus();
        await load();
    }, close };
}
