(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const page = document.getElementById('page');

  /* ---------- page transition into features ---------- */
  document.querySelectorAll('[data-features]').forEach((link) => {
    link.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const href = link.getAttribute('href');
      if (!href || href.startsWith('http')) return;
      e.preventDefault();
      if (reduce || !page) {
        window.location.href = href;
        return;
      }
      page.classList.add('is-leaving');
      window.setTimeout(() => { window.location.href = href; }, 440);
    });
  });

  /* ---------- about overlay ---------- */
  const overlay = document.getElementById('aboutOverlay');
  const openers = [document.getElementById('aboutBtn'), document.getElementById('aboutStudioBtn')].filter(Boolean);
  let lastFocus = null;

  function openAbout() {
    if (!overlay) return;
    lastFocus = document.activeElement;
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    window.setTimeout(() => {
      const close = overlay.querySelector('.about-close');
      if (close) close.focus();
    }, 80);
  }

  function closeAbout() {
    if (!overlay) return;
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  openers.forEach((btn) => btn.addEventListener('click', openAbout));

  if (overlay) {
    overlay.querySelectorAll('[data-close-about]').forEach((el) => el.addEventListener('click', closeAbout));

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlay.classList.contains('open')) closeAbout();
    });

    overlay.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || !overlay.classList.contains('open')) return;
      const items = overlay.querySelectorAll('a[href], button:not([disabled])');
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    if (new URLSearchParams(window.location.search).has('about')) {
      window.setTimeout(openAbout, 1150);
    }
  }

  /* ---------- placeholder social links ---------- */
  const toast = document.getElementById('toast');
  let toastTimer = 0;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2200);
  }

  document.querySelectorAll('[data-placeholder]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const label = link.textContent.trim().replace(/\s+/g, ' ');
      showToast(label + ' link coming soon');
    });
  });
})();
