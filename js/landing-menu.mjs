import { bindMobileMenu } from './mobile-menu.mjs';

bindMobileMenu({
    menu: document.querySelector('#mobile-menu'),
    anchor: document.querySelector('[data-menu-anchor]'),
    trigger: document.querySelector('#menu-trigger'),
    desktopQuery: '(min-width:1280px)',
    desktopFocus: document.querySelector('header a'),
});
