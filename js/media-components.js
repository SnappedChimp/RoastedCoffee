function initReviews() {
  console.log('RoastedCoffee: script loaded');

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

  new Swiper(container, {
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

  console.log('Swiper initialized successfully');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initReviews);
} else {
  initReviews();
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

  console.log('Fancybox initialized successfully');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initGallery);
} else {
  initGallery();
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
    target.textContent = 'Відкрийте нові смаки.';
    return;
  }

  new Typed('#typed-text', {
    strings: [
      'Відкрийте нові смаки.',
      'Знайдіть своє зерно.',
      'Створіть власний купаж.',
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

  console.log('Typed.js initialized successfully');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTyped);
} else {
  initTyped();
}
