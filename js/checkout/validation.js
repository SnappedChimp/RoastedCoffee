import '../feedback-validation.js';
const validation = globalThis.FeedbackValidation;
export function validateField(field) {
    field.setCustomValidity('');
    if (field.matches(':disabled')) return '';
    let result = { valid: true, message: '' };
    if (['first-name', 'last-name'].includes(field.id)) result = validation.validateName(field.value);
    else if (field.id === 'email') result = validation.validateEmail(field.value);
    else if (field.id === 'phone') result = validation.validatePhoneDigits(field.value);
    else if (field.id === 'comment') result = validation.validateMessage(field.value);
    else if (field.id === 'payment' && field.value !== 'on-receipt') result = { valid: false, message: 'Доступна лише оплата при отриманні.' };
    field.setCustomValidity(result.message);
    return result.message;
}
export function bindContactInput(field, kind, onChange) {
    validation.bindContactInput(field, kind, onChange);
}
