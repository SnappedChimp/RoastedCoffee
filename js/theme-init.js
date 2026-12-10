(() => {
    let theme = 'light';
    try { const saved = localStorage.getItem('roastedcoffee:theme:v1'); if (saved === 'dark' || saved === 'light') theme = saved; } catch {}
    document.documentElement.dataset.theme = theme;
})();
