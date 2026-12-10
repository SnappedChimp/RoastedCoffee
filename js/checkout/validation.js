const namePattern = /^\p{L}[\p{L}\p{M}]*(?:[ '\u2019\u02BC\-]\p{L}[\p{L}\p{M}]*)*$/u;
export function validateField(field) {
    field.setCustomValidity('');
    if (field.matches(':disabled')) return '';
    const value = field.value.trim();
    let error = '';
    if (field.required && !value) error = 'Заповніть це поле.';
    else if (['first-name', 'last-name'].includes(field.id) && (Array.from(value).length < 2 || Array.from(value).length > 50 || !namePattern.test(value))) error = 'Введіть від 2 до 50 символів: літери, пробіли, апострофи або дефіси між літерами.';
    else if (field.id === 'phone' && !/^\+380\d{9}$/.test(field.value.replace(/[ ()-]/g, ''))) error = 'Введіть повний номер +380 (XX) XXX-XX-XX.';
    else if (field.id === 'email' && (field.validity.typeMismatch || /\s/.test(value) || value.length > 254)) error = 'Введіть коректну електронну адресу.';
    else if (field.id === 'payment' && value !== 'on-receipt') error = 'Доступна лише оплата при отриманні.';
    else if (field.maxLength > 0 && field.value.length > field.maxLength) error = `Максимальна довжина — ${field.maxLength} символів.`;
    else if (field.validity.badInput) error = 'Перевірте введене значення.';
    field.setCustomValidity(error);
    return error;
}
export function bindPhoneMask(input) {
    let digits = '';
    const format = value => !value ? '' : '+380 (' + value.slice(0,2) + (value.length >= 2 ? ') ' : '') + value.slice(2,5) + (value.length > 5 ? '-' : '') + value.slice(5,7) + (value.length > 7 ? '-' : '') + value.slice(7,9);
    const parse = raw => {
        let value = raw.replace(/\D/g, '');
        if (value.startsWith('380')) value = value.slice(3);
        else if (value.startsWith('0')) value = value.slice(1);
        return value.slice(0,9);
    };
    const indexAt = position => Math.max(0, (input.value.slice(0, position).match(/\d/g) || []).length - 3);
    function write(value, caret = value.length) {
        digits = value.slice(0,9); input.value = format(digits);
        let position = input.value.length;
        if (caret === 0) position = Math.min(6, input.value.length);
        else {
            let seen = 0;
            for (let i = 6; i < input.value.length; i++) if (/\d/.test(input.value[i]) && ++seen === caret) { position = i + 1; break; }
        }
        input.setSelectionRange(position, position);
        input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    input.addEventListener('beforeinput', event => {
        if (event.inputType === 'insertText' && event.data !== null) {
            event.preventDefault();
            if (!/^\d+$/.test(event.data)) return;
            const start = indexAt(input.selectionStart), end = indexAt(input.selectionEnd);
            write(digits.slice(0,start) + event.data + digits.slice(end), start + event.data.length);
        } else if (event.inputType.startsWith('delete')) {
            event.preventDefault();
            let start = indexAt(input.selectionStart), end = indexAt(input.selectionEnd);
            if (start === end) {
                if (event.inputType.includes('Backward')) start = Math.max(0,start-1);
                else end = Math.min(digits.length,end+1);
            }
            write(digits.slice(0,start)+digits.slice(end),start);
        }
    });
    input.addEventListener('paste', event => {
        event.preventDefault();
        const pasted = event.clipboardData.getData('text').trim();
        if (!/^[+\d\s()-]+$/.test(pasted)) return;
        const clean = pasted.replace(/\D/g,'');
        if (pasted.startsWith('+') && !/^\+380/.test(pasted)) return;
        if (clean.length > 12) return;
        const full = pasted.startsWith('+') || clean.startsWith('380') || clean.length >= 10;
        if (full) write(parse(pasted));
        else { const start=indexAt(input.selectionStart), end=indexAt(input.selectionEnd); write(digits.slice(0,start)+clean+digits.slice(end),start+clean.length); }
    });
    input.addEventListener('input', () => {
        if (input.value !== format(digits)) { digits = parse(input.value); input.value = format(digits); }
    });
}
