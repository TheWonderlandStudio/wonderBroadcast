(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- headline glitch pulse ---------- */
  const title = document.getElementById('featTitle');
  if (title && !reduce) {
    const pulse = () => {
      title.classList.add('pulse');
      window.setTimeout(() => title.classList.remove('pulse'), 260);
    };
    window.setTimeout(pulse, 3800);
    window.setInterval(pulse, 7600);
  }

  /* ---------- board spotlight ---------- */
  const board = document.getElementById('featuresBoard');
  if (board && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    board.addEventListener('pointermove', (e) => {
      const r = board.getBoundingClientRect();
      board.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      board.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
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
