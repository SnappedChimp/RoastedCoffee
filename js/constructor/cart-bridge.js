import { openCart } from '../cart/cart.js';
import { getCartStore } from '../cart/runtime.js';
import { deriveResults } from './engines/validation.js';
import { canComplete } from './ui/presentation.js';
export function bindConstructorCart(root, constructorStore, preview) {
    const add = root.querySelector('#completion-add');
    const dialog = root.querySelector('#completion-dialog');
    const modalStatus = root.querySelector('#completion-cart-status');
    dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
    const cancel = root.querySelector('#constructor-cart-cancel');
    const status = root.querySelector('#constructor-cart-status');
    let editing = null;
    let beforeEdit = null;
    let busy = false;
    function sync() {
        add.disabled = busy || !canComplete(deriveResults(constructorStore.getState()));
        add.querySelector('span').textContent = editing ? 'Зберегти зміни в кошику' : 'Додати в кошик';
        add.setAttribute('aria-busy', String(busy));
        root.querySelector('#complete-configuration').disabled = busy || !canComplete(deriveResults(constructorStore.getState()));
        root.querySelector('#completion-close').disabled = busy;
        root.querySelector('#completion-edit').disabled = busy;
        cancel.hidden = !editing; cancel.disabled = busy;
    }
    function editURL(id) {
        const url = new URL(location.href);
        if (id) url.searchParams.set('editItem', id); else url.searchParams.delete('editItem');
        history.replaceState(null, '', url);
    }
    async function startEdit(id) {
        if (busy) return;
        busy = true; sync();
        try {
            const cart = await getCartStore();
            const item = cart.getItems().find(item => item.itemId === id && item.type === 'custom_drink');
            if (!item) throw new Error('Цього напою вже немає в кошику.');
            if (!editing) beforeEdit = structuredClone(constructorStore.getState());
            constructorStore.restoreConfiguration(item.configuration);
            editing = item; editURL(id); sync();
            status.textContent = `Редагування: ${item.name}. Зміни застосуються до ${item.quantity} одиниць лише після збереження.`;
        } catch (error) { status.textContent = error.message || 'Не вдалося відновити конфігурацію.'; if (!editing) editURL(null); }
        finally { busy = false; sync(); }
    }
    add.addEventListener('click', async () => {
        if (busy || !canComplete(deriveResults(constructorStore.getState()))) return;
        const configuration = structuredClone(constructorStore.getState());
        const currentEdit = editing;
        busy = true; sync();
        modalStatus.textContent = '';
        try {
            const cart = await getCartStore();
            if (!canComplete(deriveResults(configuration))) throw new Error('Перевірте склад напою.');
            const result = currentEdit ? await cart.updateConfiguration(currentEdit.itemId, configuration, currentEdit.configuration)
                : await cart.addItem({ type: 'custom_drink', configuration, quantity: 1 });
            if (result.persisted !== true) throw new Error('Зміни не збережено.');
            status.textContent = currentEdit ? 'Конфігурацію в кошику оновлено.' : 'Напій додано до кошика.';
            editing = null; beforeEdit = null; editURL(null);
            await preview.close();
            await openCart(root.querySelector('#complete-configuration'));
        } catch (error) { modalStatus.textContent = error.message || 'Не вдалося зберегти напій.'; }
        finally { busy = false; sync(); }
    });
    cancel.addEventListener('click', () => {
        if (busy) return;
        if (beforeEdit) constructorStore.restoreConfiguration(beforeEdit);
        editing = null; beforeEdit = null; editURL(null); sync();
        status.textContent = 'Редагування скасовано. Позиція кошика не змінена.';
        root.querySelector('#complete-configuration').focus({ preventScroll: true });
    });
    constructorStore.subscribe(sync); sync();
    window.addEventListener('roastedcoffee:edit-drink', event => startEdit(event.detail.itemId));
    const id = new URL(location.href).searchParams.get('editItem');
    if (id) startEdit(id);
}
