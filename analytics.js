(() => {
  const id = 'G-3H6RGGXJ5K';
  const key = 'seamoss-analytics-consent-v1';
  const banner = document.querySelector('.analytics-consent');
  const settings = document.querySelector('[data-analytics-settings]');
  if (!banner || !settings) return;
  let loaded = false;
  const read = () => { try { const v = JSON.parse(localStorage.getItem(key)); return v && Date.now() < v.expires ? v.choice : null; } catch { return null; } };
  function start() {
    if (loaded) return;
    loaded = true;
    window['ga-disable-' + id] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    gtag('consent', 'default', {analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    gtag('js', new Date());
    gtag('config', id, {allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin + location.pathname});
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(script);
  }
  function choose(choice) {
    let saved = false;
    try { localStorage.setItem(key, JSON.stringify({choice,expires:Date.now()+180*86400000})); saved = true; } catch {}
    banner.hidden = true;
    settings.focus({preventScroll:true});
    if (choice === 'accepted') start();
    else {
      window['ga-disable-' + id] = true;
      // Remove first-party Analytics cookies when consent is withdrawn.
      for (const part of document.cookie.split(';')) {
        const name = part.split('=')[0].trim();
        if (!/^_ga(?:_|$)/.test(name)) continue;
        for (const domain of ['', location.hostname, '.superseamoss.co.uk'])
          document.cookie = name + '=; Max-Age=0; path=/' + (domain ? '; domain=' + domain : '');
      }
      if (loaded && saved) location.reload();
    }
  }
  banner.querySelectorAll('[data-analytics-choice]').forEach(button => button.addEventListener('click', () => choose(button.dataset.analyticsChoice)));
  settings.addEventListener('click', () => { banner.hidden = false; banner.querySelector('button').focus({preventScroll:true}); });
  function trackSignup(event, source) {
    if (loaded && read() === 'accepted') {
      gtag('event', event, { signup_source: source });
    }
  }
  document.querySelectorAll('[data-email-signup]').forEach(link => link.addEventListener('click', () => {
    trackSignup('wheel_click', link.dataset.emailSignup);
  }));
  document.addEventListener('seamoss:email-signup-view', event => {
    trackSignup('wheel_view', event.detail.source);
  });
  document.addEventListener('seamoss:wheel', event => {
    const action = event.detail?.action;
    if (loaded && read() === 'accepted' && ['entry_success','entry_error','reveal','shop','instant_spin','instant_reveal','instant_copy','instant_shop'].includes(action)) {
      gtag('event', 'wheel_' + action);
    }
  });
  // Measure shop interactions only. Never include the finder answers or copied order text.
  document.addEventListener('click', event => {
    if (!loaded || read() !== 'accepted') return;
    const control = event.target.closest('a, button');
    if (!control) return;
    if (control.matches('.honey-feature [data-order-blend]')) gtag('event', 'seductive_honey_buy_click');
    else if (control.matches('[data-review-full]')) gtag('event', 'review_expand');
    else if (control.matches('.reviews-shop a, .review-title [data-order-blend]')) gtag('event', 'review_shop_click');
    else if (control.matches('.order-square .order-actions .button-dark:enabled')) gtag('event', 'square_checkout_click');
  });
  const consent = read();
  banner.hidden = consent !== null;
  if (consent === 'accepted') start();
})();
