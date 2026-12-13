/* Craft layer for the staff pages: fields that fail the browser's checks shake and turn red until fixed.
   It only listens and adds classes, so it can't change how the page works. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const shake = el => { if (reduce.matches) return; el.classList.remove('cr-shake'); void el.offsetWidth; el.classList.add('cr-shake'); el.addEventListener('animationend', () => el.classList.remove('cr-shake'), { once: true }); };
  document.addEventListener('invalid', e => { const f = e.target; if (!(f instanceof HTMLElement)) return; f.classList.add('cr-bad'); f.setAttribute('aria-invalid', 'true'); shake(f); }, true);
  document.addEventListener('input', e => { const f = e.target; if (f && f.classList && f.classList.contains('cr-bad') && f.checkValidity && f.checkValidity()) { f.classList.remove('cr-bad'); f.removeAttribute('aria-invalid'); } }, true);
})();
