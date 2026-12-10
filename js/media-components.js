let reviews, typing;
function initReviews() {

  if (typeof Swiper === 'undefined') {
    console.error('Swiper library failed to load');
    return;
  }

  const container = document.querySelector('.reviews-swiper');

  if (!container) {
    console.error('Required HTML elements not found');
    return;
  }

  const reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  reviews = new Swiper(container, {
    slidesPerView: 1,
    spaceBetween: 20,
    loop: true,

    speed: reducedMotion ? 0 : 600,

    autoplay: {
      enabled: !reducedMotion,
      delay: 2800,
      disableOnInteraction: false,
      pauseOnMouseEnter: true,
    },

    navigation: {
      nextEl: '.reviews-next',
      prevEl: '.reviews-prev',
    },

    pagination: {
      el: '.reviews-pagination',
      clickable: true,
    },

    keyboard: {
      enabled: true,
      onlyInViewport: true,
    },

    a11y: {
      enabled: true,
      prevSlideMessage: 'Попередній відгук',
      nextSlideMessage: 'Наступний відгук',
      paginationBulletMessage: 'Перейти до слайда {{index}}',
    },

    breakpoints: {
      640: {
        slidesPerView: 2,
      },
      1024: {
        slidesPerView: 3,
      },
    },
  });
  syncPlayback();

}

// =========================
// FANCYBOX INITIALIZATION
// =========================

function initGallery() {
  if (typeof Fancybox === 'undefined') {
    console.error('Fancybox library failed to load');
    return;
  }

  Fancybox.bind('[data-fancybox="coffee-gallery"]', {
    Carousel: {
      infinite: true,
      transition: 'slide',
    },

    Toolbar: {
      display: {
        left: ['infobar'],
        middle: ['zoomIn', 'zoomOut', 'toggle1to1'],
        right: ['thumbs', 'close'],
      },
    },

    Thumbs: {
      type: 'classic',
    },

    dragToClose: true,
  });

}

// =========================
// TYPED.JS INITIALIZATION
// =========================

function initTyped() {
  if (typeof Typed === 'undefined') {
    console.error('Typed.js library failed to load');
    return;
  }

  const target = document.querySelector('#typed-text');

  if (!target) {
    return;
  }

  const reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  if (reducedMotion) {
    target.textContent = 'Відкрийте нові смаки';
    return;
  }

  typing = new Typed('#typed-text', {
    strings: [
      'Відкрийте нові смаки',
      'Знайдіть своє зерно',
      'Створіть власний купаж',
    ],

    typeSpeed: 50,
    backSpeed: 30,
    backDelay: 1500,
    startDelay: 300,

    loop: true,
    showCursor: true,
    cursorChar: '|',
    smartBackspace: true,
  });

}

// Fetch large optional libraries only near their components; retain native links on failure.
const resources = new Map();
function loadResource(url, stylesheet = false) {
  if (resources.has(url)) return resources.get(url);
  const promise = new Promise((resolve, reject) => {
    const node = document.createElement(stylesheet ? 'link' : 'script');
    if (stylesheet) { node.rel = 'stylesheet'; node.href = url; }
    else { node.src = url; node.async = true; }
    node.onload = resolve;
    node.onerror = () => { resources.delete(url); node.remove(); reject(new Error('Resource unavailable')); };
    document.head.append(node);
  });
  resources.set(url, promise);
  return promise;
}
function near(selector, callback) {
  const element = document.querySelector(selector);
  if (!element) return;
  if (!('IntersectionObserver' in window)) { callback(); return; }
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); callback(); }
  }, { rootMargin: '700px' });
  observer.observe(element);
}
let galleryReady = false, galleryPending;
function loadGallery() {
  if (galleryReady) return Promise.resolve();
  if (!galleryPending) galleryPending = Promise.all([
    loadResource('https://cdn.jsdelivr.net/npm/@fancyapps/ui@5.0/dist/fancybox/fancybox.css', true),
    loadResource('https://cdn.jsdelivr.net/npm/@fancyapps/ui@5.0/dist/fancybox/fancybox.umd.js'),
  ]).then(() => { initGallery(); galleryReady = true; }).catch(error => { galleryPending = null; throw error; });
  return galleryPending;
}
near('.reviews-swiper', () => {
  Promise.all([
    loadResource('https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css', true),
    loadResource('https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js'),
  ]).then(initReviews).catch(() => {}); // All reviews remain readable in the fallback layout.
});
near('.gallery-container', () => { loadGallery().catch(() => {}); });
document.addEventListener('click', async event => {
  const link = event.target.closest('[data-fancybox="coffee-gallery"]');
  if (!link || galleryReady || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
  event.preventDefault();
  if (link.getAttribute('aria-busy') === 'true') return;
  link.setAttribute('aria-busy', 'true');
  try { await loadGallery(); link.removeAttribute('aria-busy'); link.click(); }
  catch { link.removeAttribute('aria-busy'); location.assign(link.href); }
});
const startTyped = () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  loadResource('https://cdn.jsdelivr.net/npm/typed.js@2.1.0/dist/typed.umd.js').then(initTyped).catch(() => {});
};
if ('requestIdleCallback' in window) requestIdleCallback(startTyped, { timeout: 2000 });
else setTimeout(startTyped, 500);
// Pause timers off-screen and when cached; do not add unload/beforeunload listeners.
function syncPlayback() {
  const paused = document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (paused) { reviews?.autoplay?.stop(); typing?.stop(); }
  else { reviews?.autoplay?.start(); typing?.start(); }
}
document.addEventListener('visibilitychange', syncPlayback);
window.addEventListener('pagehide', () => { reviews?.autoplay?.stop(); typing?.stop(); });
window.addEventListener('pageshow', syncPlayback);
