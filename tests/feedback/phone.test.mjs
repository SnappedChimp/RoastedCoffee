import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import '../../js/feedback-validation.js';
const { bindContactInput, normalizePhonePaste, validatePhoneDigits, validateName, validateEmail, validateAgreement } = globalThis.FeedbackValidation;
const formats = ['671234567', '0671234567', '+380671234567', '380671234567', '+380 (67) 123-45-67'];
class PhoneField extends EventTarget {
    type = 'tel'; value = ''; selectionStart = 0; selectionEnd = 0; maxLength = 9;
    removeAttribute(name) { if (name === 'maxlength') this.maxLength = -1; }
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; }
    // Model the browser sequence, including native maxlength before input.
    insert(text, inputType = 'insertFromPaste') {
        if (inputType === 'insertFromPaste') {
            const paste = new Event('paste', { cancelable: true });
            assert.equal(this.dispatchEvent(paste), true, 'native paste must not be canceled');
        }
        const before = new Event('beforeinput', { cancelable: true });
        Object.defineProperty(before, 'inputType', { value: inputType });
        assert.equal(this.dispatchEvent(before), true);
        const available = this.maxLength < 0 ? text.length : Math.max(0, this.maxLength - (this.value.length - (this.selectionEnd - this.selectionStart)));
        const inserted = text.slice(0, available);
        const start = this.selectionStart;
        this.value = this.value.slice(0, start) + inserted + this.value.slice(this.selectionEnd);
        this.setSelectionRange(start + inserted.length, start + inserted.length);
        const input = new Event('input'); Object.defineProperty(input, 'inputType', { value: inputType }); this.dispatchEvent(input);
    }
}
for (const format of formats) test(`native insertion normalizes ${format} before validation`, () => {
    const field = new PhoneField(); let changes = 0, submittedPhone;
    bindContactInput(field, 'phone', () => { changes++; submittedPhone = '+380' + field.value; });
    field.insert(format);
    assert.equal(field.value, '671234567'); assert.equal(submittedPhone, '+380671234567');
    assert.equal(field.selectionStart, 9); assert.equal(changes, 1);
    assert.equal(validatePhoneDigits(field.value).valid, true);
});
test('normalizer preserves nine-digit numbers beginning with 380', () => {
    assert.equal(normalizePhonePaste('380123456'), '380123456');
});
test('selection replacement, insertion in the middle and deletion preserve the caret', () => {
    const field = new PhoneField(); bindContactInput(field, 'phone', () => {});
    field.insert('671234567'); field.setSelectionRange(0, 9); field.insert('+380 (67) 123-45-67');
    assert.equal(field.value, '671234567');
    field.setSelectionRange(2, 5); field.insert('987'); assert.equal(field.value, '679874567');
    assert.equal(field.selectionStart, 5);
    field.setSelectionRange(2, 5); field.insert('', 'deleteContentBackward');
    assert.equal(field.value, '674567'); assert.equal(field.selectionStart, 2);
    assert.equal(validatePhoneDigits(field.value).valid, false);
});
test('mobile/autofill input without paste event has identical normalization', () => {
    const field = new PhoneField(); bindContactInput(field, 'phone', () => {});
    field.insert('+380 (67) 123-45-67', 'insertReplacementText'); assert.equal(field.value, '671234567');
});
test('overlong, incomplete and empty input do not become a valid truncated phone', () => {
    for (const raw of ['6712345678', '+3806712345678', '+380380671234567', '123', '']) {
        assert.equal(validatePhoneDigits(normalizePhonePaste(raw)).valid, false);
    }
});
test('normalization callback retains validation-driven submit readiness', () => {
    const field = new PhoneField(); let enabled = false;
    bindContactInput(field, 'phone', () => {
        enabled = [validateName('Іван Петренко'), validateEmail('ivan@example.com'), validatePhoneDigits(field.value), validateAgreement(true)].every(result => result.valid);
    });
    field.insert('0671234567'); assert.equal(enabled, true);
    field.setSelectionRange(0, 9); field.insert('67'); assert.equal(enabled, false);
});
test('every feedback copy and checkout accepts full native paste before normalization', async () => {
    for (const name of ['index', 'catalog', 'checkout', 'blog', 'article']) {
        const html = await readFile(new URL(`../../${name}.html`, import.meta.url), 'utf8');
        const inputs = [...html.matchAll(/<input\b[^>]*>/g)].map(match => match[0]).filter(tag => tag.includes('id="feedback-phone-digits"') || (name === 'checkout' && tag.includes('id="phone"')));
        assert(inputs.length > 0);
        for (const tag of inputs) {
            assert(!tag.includes('maxlength=')); assert(tag.includes('pattern="[0-9]{9}"'));
            assert(tag.includes('aria-describedby=')); assert(tag.includes('type="tel"')); assert(tag.includes('inputmode="numeric"'));
        }
    }
});
