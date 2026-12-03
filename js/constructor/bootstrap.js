// Keep load failures visible instead of leaving a silent, disabled mock interface.
// Dynamic import catches dependency/network errors as well as initialization exceptions.
import('./main.js').then(() => {
    const notice = document.querySelector('#constructor-startup');
    if (notice) notice.hidden = true;
}).catch(error => {
    console.error('Coffee Constructor initialization failed.', error);
    const notice = document.querySelector('#constructor-startup');
    if (notice) {
        notice.hidden = false;
        notice.textContent = 'Конструктор не завантажився. Перезавантажте сторінку через HTTP-сервер; перевірте доступність файлів js/constructor у консолі браузера.';
    }
});
