// Keep one form and one reward whether a visitor arrives by popup, footer or anchor.
export function setupSignup({ section, panel, hasReward }) {
  const dialog = document.querySelector('#email-signup-dialog');
  const key = 'seamoss-email-signup-seen';
  const banner = document.querySelector('.analytics-consent');
  let seen = false;
  let opener;
  let timer;
  try { seen = sessionStorage.getItem(key) === '1'; } catch {}
  function viewed(source) {
    seen = true;
    clearTimeout(timer);
    try { sessionStorage.setItem(key, '1'); } catch {}
    document.dispatchEvent(new CustomEvent('seamoss:email-signup-view', { detail: {source} }));
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting) || dialog.open) return;
      observer.disconnect();
      viewed('welcome_offer');
    }, {threshold: .15});
    observer.observe(section);
  }
  if (!dialog?.showModal) return { close() {} };
  function open(link) {
    if (dialog.open) return;
    opener = link;
    section.style.minHeight = section.offsetHeight + 'px';
    dialog.append(panel);
    dialog.showModal();
    dialog.scrollTop = 0;
    panel.querySelector(hasReward() ? '.welcome-reward h2' : '.wheel-entry h2').focus({preventScroll:true});
    viewed(link?.dataset.emailSignup || 'automatic');
  }
  function close() {
    if (!dialog.open) return;
    dialog.close();
    section.append(panel);
    section.style.minHeight = '';
    opener?.focus({preventScroll:true});
  }
  dialog.querySelector('.email-signup-close').addEventListener('click', close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close();
    }
  });
  dialog.addEventListener('click', event => {
    if (event.target.closest('a[href^="#"]')) close();
  });
  for (const link of document.querySelectorAll('[data-email-signup]')) {
    link.setAttribute('aria-haspopup','dialog');
    link.setAttribute('aria-controls',dialog.id);
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      open(link);
    });
  }
  function canShow() {
    return !seen && !hasReward() && !document.hidden && (!location.hash || location.hash === '#top') &&
      !document.documentElement.classList.contains('page-loading') && (!banner || banner.hidden);
  }
  function schedule() {
    if (timer || !canShow()) return;
    timer = setTimeout(() => {
      timer = undefined;
      if (!canShow() || document.querySelector('dialog[open], .site-menu[open]') ||
        document.activeElement?.matches('input, textarea, select, [contenteditable=true]') ||
        window.scrollY > window.innerHeight) return;
      open();
    }, 2000);
  }
  if (banner && !banner.hidden) {
    const consentObserver = new MutationObserver(() => {
      if (banner.hidden) { consentObserver.disconnect(); schedule(); }
    });
    consentObserver.observe(banner, {attributes:true,attributeFilter:['hidden']});
  }
  document.addEventListener('seamoss:ready', schedule, {once:true});
  document.addEventListener('seamoss:load-timeout', schedule, {once:true});
  document.addEventListener('visibilitychange',schedule);
  schedule();
  return { close };
}
