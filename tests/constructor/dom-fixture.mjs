// Minimal DOM adapter for application event tests. Not a CSS/layout/browser emulator.
export function createDOM(html) {
    let document;
    class Element {
        constructor(tag, attrs = {}) {
            this.tag = tag; this.attrs = attrs; this.children = []; this.parent = null;
            this.hidden = 'hidden' in attrs; this.checked = 'checked' in attrs;
            this.disabled = 'disabled' in attrs; this.value = attrs.value || '';
            this.dataset = { accordion: attrs['data-accordion'] };
            this.events = {}; this.replaceCount = 0;
            this.rect = { top: 0, bottom: 80, left: 0, right: 390, width: 390, height: 80 };
            this.style = { values: {}, setProperty(key, value) { this.values[key] = value; } };
            this.classList = { toggle: (name, enabled) => {
                const classes = new Set((this.attrs.class || '').split(' '));
                if (enabled) classes.add(name); else classes.delete(name);
                this.attrs.class = [...classes].join(' ');
            } };
        }
        append(...children) { for (const child of children) { if (typeof child === 'object') child.parent = this; this.children.push(child); } }
        replaceChildren(...children) { this.replaceCount++; this.children = []; this.append(...children); }
        getAttribute(key) { return this.attrs[key]; }
        setAttribute(key, value) { this.attrs[key] = value; }
        addEventListener(key, fn) { (this.events[key] ??= []).push(fn); }
        removeEventListener(key, fn) { this.events[key] = (this.events[key] || []).filter((item) => item !== fn); }
        emit(key, event = {}) { for (const fn of this.events[key] || []) fn(event); }
        showPopover() { this.popoverOpen = true; }
        hidePopover() { this.popoverOpen = false; this.emit("beforetoggle", {newState: "closed"}); }
        focus() { document.activeElement = this; }
        contains(child) { for (let item = child; item; item = item.parent) if (item === this) return true; return false; }
        getBoundingClientRect() { return this.rect; }
        matches(selector) {
            if (selector.includes(',')) return selector.split(',').some((part) => this.matches(part.trim()));
            if (selector.includes(':not(')) {
                const plain = selector.replace(/:not\(([^)]+)\)/g, '');
                const excluded = [...selector.matchAll(/:not\(([^)]+)\)/g)].some((match) => this.matches(match[1]));
                return this.matches(plain) && !excluded;
            }
            if (selector.startsWith('#')) return this.attrs.id === selector.slice(1);
            if (selector.startsWith('.')) return (this.attrs.class || '').split(' ').includes(selector.slice(1));
            const match = selector.match(/^(\w+)?\[([^=\]]+)(?:="([^"]*)")?\]$/);
            if (match) return (!match[1] || this.tag === match[1]) && match[2] in this.attrs && (match[3] === undefined || this.attrs[match[2]] === match[3]);
            return this.tag === selector;
        }
        querySelectorAll(selector) {
            const result = [];
            const visit = (parent) => { for (const child of parent.children) if (typeof child === 'object') { if (child.matches(selector)) result.push(child); visit(child); } };
            visit(this); return result;
        }
        querySelector(selector) {
            if (selector === '.constructor-navbar a[aria-current="page"]') return this.querySelector('.constructor-navbar').querySelector('a[aria-current="page"]');
            return this.querySelectorAll(selector)[0] || null;
        }
    }
    const container = new Element('document'), stack = [container];
    const voids = new Set(['meta','link','input','img','br','hr']);
    for (const token of html.matchAll(/<\/?([a-zA-Z][\w-]*)([^<>]*)>/g)) {
        const [raw, tag, attributes] = token;
        if (raw.startsWith('</')) {
            for (let i = stack.length - 1; i > 0; i--) if (stack[i].tag === tag) { stack.length = i; break; }
            continue;
        }
        const attrs = {};
        for (const match of attributes.matchAll(/([^\s=\/]+)(?:="([^"]*)"|='([^']*)')?/g)) attrs[match[1]] = match[2] ?? match[3] ?? '';
        const element = new Element(tag, attrs); stack.at(-1).append(element);
        if (!voids.has(tag) && !raw.endsWith('/>')) stack.push(element);
    }
    const root = container.querySelector('body');
    document = new Element('document');
    document.querySelector = (selector) => container.querySelector(selector);
    document.createElement = (tag) => new Element(tag);
    document.documentElement = container.querySelector('html');
    document.activeElement = root;
    document.body = root;
    const frames = [], media = new Map();
    const window = {
        innerWidth: 390, innerHeight: 800, scrollX: 0, scrollY: 0, scrollTo() {}, scrollBy() {}, addEventListener() {},
        requestAnimationFrame(fn) { frames.push(fn); return frames.length; },
        matchMedia(query) {
            if (!media.has(query)) media.set(query, { matches: query.includes('max-width'), callbacks: [], addEventListener(key, fn) { this.callbacks.push(fn); }, change(value) { this.matches = value; this.callbacks.forEach((fn) => fn()); } });
            return media.get(query);
        },
    };
    const location = { href: new URL('constructor.html', 'http://localhost/').href };
    const history = {
        replaceState(_state, _title, url) {
            location.href = new URL(url, location.href).href;
        },
    };
    window.location = location;
    window.history = history;
    root.querySelector('.constructor-action').rect = { top: 680, bottom: 800, height: 120 };
    root.querySelector('.constructor-navbar').rect = { top: 0, bottom: 80, height: 80 };
    return { document, window, root, media, location, history, flush() { while (frames.length) frames.shift()(); } };
}
