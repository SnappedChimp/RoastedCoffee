const key = 'roastedcoffee:theme:v1';
function apply(theme) {
    document.documentElement.dataset.theme = theme;
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
        const dark = theme === 'dark';
        button.setAttribute('aria-pressed', String(dark));
        button.setAttribute('aria-label', dark ? 'Увімкнути світлу тему' : 'Увімкнути тему Midnight Roast');
        button.title = dark ? 'Світла тема' : 'Midnight Roast';
        button.querySelector('[data-theme-icon]').innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dark ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>' : '<path d="M20.5 13A8.5 8.5 0 0 1 11 3.5 8.5 8.5 0 1 0 20.5 13Z"/>'}</svg>`;
    });
}
function attach() {
    const headers = document.querySelectorAll('[data-cart-navbar], site-header');
    headers.forEach(header => {
        if (header.querySelector('[data-theme-toggle][data-theme-bound]')) return;
        const trigger = header.querySelector('#menu-trigger, #constructor-menu-trigger, [data-menu-trigger]');
        if (!trigger) return;
        const button = header.querySelector('[data-theme-toggle]') || document.createElement('button'); button.type = 'button'; button.className = 'theme-toggle'; button.dataset.themeToggle = '';
        button.dataset.themeBound = '';
        const icon = document.createElement('span'); icon.dataset.themeIcon = ''; icon.setAttribute('aria-hidden','true'); button.replaceChildren(icon);
        const cart = header.querySelector('[data-cart-open]');
        if (!button.isConnected) { if (cart) cart.before(button); else trigger.before(button); }
        button.addEventListener('click', () => {
            const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
            apply(next); try { localStorage.setItem(key,next); } catch {}
        });
    });
    apply(document.documentElement.dataset.theme || 'light');
}
attach();
// Custom headers render after their module loads. Limit observation to headers.
document.querySelectorAll('site-header').forEach(header => new MutationObserver(() => {
    if (!header.querySelector('[data-theme-bound]')) attach();
}).observe(header, { childList: true }));
window.addEventListener('storage', event => { if(event.key === key || event.key === null) apply(event.newValue === 'dark' ? 'dark' : 'light'); });
