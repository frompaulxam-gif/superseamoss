(() => {
  const dialog = document.querySelector('#email-signup-dialog');
  if (!dialog?.showModal) return;

  const framePanel = dialog.querySelector('.email-signup-frame');
  const frame = framePanel.querySelector('iframe');
  const triggers = document.querySelectorAll('[data-email-signup]');
  const seenKey = 'seamoss-email-signup-seen';
  const popupDelay = 2000;
  let shown = false;
  let timer;
  let trigger;

  try { shown = sessionStorage.getItem(seenKey) === '1'; } catch {}

  function openSignup(link) {
    framePanel.setAttribute('aria-busy', 'true');
    dialog.showModal();
    trigger = link;
    frame.src = frame.dataset.src;
    shown = true;
    clearTimeout(timer);
    try { sessionStorage.setItem(seenKey, '1'); } catch {}
    document.dispatchEvent(new CustomEvent('seamoss:email-signup-view', {
      detail: { source: link ? link.dataset.emailSignup : 'automatic' }
    }));
  }

  frame.addEventListener('load', () => {
    if (dialog.open && frame.hasAttribute('src')) framePanel.setAttribute('aria-busy', 'false');
  });

  for (const link of triggers) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-controls', dialog.id);
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      openSignup(link);
      event.preventDefault();
    });
  }

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    frame.removeAttribute('src');
    trigger?.focus({ preventScroll: true });
  });

  function canSchedule() {
    return !shown && !document.hidden &&
      !document.documentElement.classList.contains('page-loading') &&
      (!location.hash || location.hash === '#top');
  }

  function showAutomatically() {
    timer = undefined;
    if (!canSchedule() || document.querySelector('dialog[open], .site-menu[open]') ||
        document.activeElement?.matches('input, select, textarea, [contenteditable="true"]') ||
        document.activeElement?.closest('.analytics-consent')) return;
    openSignup();
  }

  function schedule() {
    if (timer || !canSchedule()) return;
    // The intro can finish before this deferred script runs on a slow device.
    const introFinished = performance.getEntriesByName('seamoss:intro-finished', 'mark')[0];
    const elapsed = introFinished ? performance.now() - introFinished.startTime : 0;
    timer = setTimeout(showAutomatically, Math.max(0, popupDelay - elapsed));
  }

  document.addEventListener('seamoss:ready', schedule, { once: true });
  document.addEventListener('seamoss:load-timeout', schedule, { once: true });
  document.addEventListener('visibilitychange', schedule);
  schedule();
})();
