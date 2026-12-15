import { setupSignup } from './email-signup.js?v=wheel2';

import {copyText, manualCopyHint} from './copy-text.mjs?v=1';

const section = document.querySelector('#welcome-offer');
const panel = section.querySelector('.welcome-panel');
const form = panel.querySelector('#spin-signup');
const button = form.querySelector('[data-welcome-spin]');
const error = form.querySelector('.wheel-error');
const entry = panel.querySelector('.wheel-entry');
const wheel = panel.querySelector('.welcome-wheel-disc');
const result = panel.querySelector('.welcome-reward');
const order = document.querySelector('#order-reward');
const orderForm = order.closest('form');
// Without a connected directory, retain the existing public welcome offer.
const endpoint = form.dataset.endpoint;
const sessionKey = endpoint ? 'seamoss-welcome-mail-2' : 'seamoss-welcome-instant-1';
const publicCode = panel.querySelector('#welcome-code');
const prizes = {
  five: ['5% off', 'Save 5% on a one-off order.'],
  twenty: ['20% off', 'Save 20% on a one-off order.'],
  shipping: ['Free delivery', 'Choose one 330ml or 720ml jar. Square takes £9.95 off your jar to cover the UK mainland delivery charge.', 'Choose one jar'],
  jar: ['A free 330ml jar', 'Choose two 330ml jars in the £50 Mix & Match bundle. Your voucher takes £25 off, so you only pay for one jar.', 'Choose two 330ml jars']
};
let busy = false;
let prize;
function track(action) {
  document.dispatchEvent(new CustomEvent('seamoss:wheel', {detail: {action}}));
}
function valid(value) {
  return value && Object.hasOwn(prizes,value.reward) && Object.keys(value).length===1;
}
const labels = [
  ['five', 'Money off'],
  ['shipping', 'Free delivery'],
  ['twenty', 'Extra savings'],
  ['jar', 'Free 2nd jar']
];
const angle = i => i * 360 / labels.length;
const pointer = panel.querySelector('.wheel-pointer');
const pins = Array.from({length:8}, (_,i) => 22.5 + i * 45);
const captions = labels.map(([reward, title], i) => {
  const slot = document.createElement('span');
  slot.className = 'wheel-slot';
  slot.style.setProperty('--angle', angle(i)+'deg');
  const label = document.createElement('span');
  label.className = 'wheel-label';
  label.dataset.reward = reward;
  label.textContent = title.replace(' ', '\n');
  slot.append(label);
  wheel.append(slot);
  return label;
});
for (const position of pins) {
  const pin = document.createElement('i');
  pin.className = 'wheel-pin';
  pin.style.setProperty('--angle', position+'deg');
  wheel.append(pin);
}
function orderReminder() {
  if (!prize) return;
  const selection = new FormData(orderForm);
  const size = selection.get('jar-size');
  const count = selection.get('jar-count');
  const [title] = prizes[prize.reward];
  order.hidden = false;
  order.querySelector('strong').textContent = endpoint ? title : title + ' · ' + publicCode.value;
  let message = (endpoint ? 'Wait for our email before paying. ' : '') + 'Enter your code under Add voucher at Square checkout.';
  if (selection.get('purchase-type') === 'subscription') {
    message = 'Your voucher applies to one-off orders only.';
  } else if (prize.reward === 'jar') {
    message = size === '330ml' && count === '2'
      ? 'Wait for our email, then use your code to take £25 off your two jars.'
      : 'Choose two 330ml jars on a one-off order to get the second jar free.';
  } else if (prize.reward === 'shipping') {
    message = count === '1' && ['330ml','720ml'].includes(size)
      ? 'Wait for our email, then use your code for £9.95 off to cover delivery.'
      : 'This voucher is for one jar. Bundles already qualify for free UK mainland delivery before discounts.';
  }
  order.querySelector('p').textContent = message;
}
function reveal(value, focus) {
  prize = value;
  const [title, details, action] = prizes[value.reward];
  positionWheel(landingAngle(value.reward));
  entry.hidden = true;
  result.querySelector('a').textContent = action || 'Choose your jars';
  result.querySelector('h2').textContent = title;
  result.querySelector('.reward-terms').textContent = details;
  result.hidden = false;
  orderReminder();
  if (focus && panel.closest('dialog[open]')) {
    panel.closest('dialog').scrollTop = 0;
    result.querySelector('h2').focus({preventScroll:true});
  }
}
function landingAngle(reward) {
  return 1800 - angle(labels.findIndex(([key]) => key === reward));
}
function positionWheel(rotation) {
  wheel.style.transform = 'rotate(' + rotation + 'deg)';
  for (const caption of captions) caption.style.transform = 'rotate(' + -rotation + 'deg)';
}
let restingAngle = -angle(1) / 2;
positionWheel(restingAngle);
async function spin(rotation) {
  const start = restingAngle;
  restingAngle = rotation - 1800;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !wheel.animate) return;
  const timing = {duration:3150, easing:'cubic-bezier(.14,.66,.12,1)'};
  const turn = deg => ({transform:'rotate(' + deg + 'deg)'});
  // Both animations use angular progress so the pointer slows with the rim.
  const frames = [{offset:0,...turn(0)}];
  const contact = (deg,tilt)=>frames.push({offset:(deg-start)/(rotation-start),...turn(tilt)});
  for (let lap=0; lap <= 5; lap++) {
    for (let i=pins.length-1; i>=0; i--) {
      const deg = 360 * lap - pins[i];
      if (deg - 5 <= start || deg + 1.5 >= rotation) continue;
      contact(deg-5,0);
      contact(deg,-16);
      contact(deg+1.5,0);
    }
  }
  frames.push({offset:1,...turn(0)});
  const animation = wheel.animate([turn(start),turn(rotation)],timing);
  // Keep the names upright as they travel around the rim.
  const upright = captions.map(label => label.animate([turn(-start),turn(-rotation)],timing));
  const clicks = pointer.animate(frames,timing);
  let timer;
  try {
    await Promise.race([animation.finished, new Promise(resolve=>{timer=setTimeout(resolve,3600);})]);
  } finally {
    clearTimeout(timer);
    positionWheel(rotation);
    for (const caption of upright) caption.cancel();
    animation.cancel();
    clicks.cancel();
  }
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || prize || !endpoint || !form.reportValidity()) return;
  busy = true;
  button.disabled = true;
  button.textContent = 'Saving your entry…';
  error.hidden = true;
  const data = new FormData(form);
  const controller = new AbortController();
  const timeout = setTimeout(()=>controller.abort(), 25000);
  const startedInDialog = Boolean(panel.closest('dialog'));
  let value;
  try {
    const response = await fetch(endpoint, {
      method:'POST', credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store',
      redirect:'error', headers:{'Content-Type':'application/json'}, signal:controller.signal,
      body:JSON.stringify({name:data.get('name').trim(), email:data.get('email').trim(),
        company:data.get('company'), consent:'wheel-mail-v2'})
    });
    if (!response.ok) throw new Error(String(response.status));
    const saved = await response.json();
    if (!valid(saved)) throw new Error('Invalid reward');
    // The server awards the voucher before the wheel reveals it.
    value = {reward:saved.reward};
    track('entry_success');
  } catch (failure) {
    error.textContent = failure.message === '429' ? 'Please wait a minute, then try again.' :
      failure.message === '409' ? 'New spins are paused while we restock the prizes. Please come back later.' :
      failure.message === '400' ? 'Check your name and email address and try again.' :
      'We couldn’t confirm your entry. Please retry with the same email to keep your spin.';
    error.hidden = false;
    button.disabled = false;
    button.textContent = 'Try again';
    busy = false;
    track('entry_error');
    return;
  } finally { clearTimeout(timeout); }
  form.reset();
  try { sessionStorage.setItem(sessionKey,JSON.stringify(value)); } catch {}
  button.textContent = 'Spinning…';
  if (panel.closest('dialog')) panel.closest('dialog').scrollTop = 0;
  else if (!startedInDialog && panel.contains(document.activeElement)) panel.scrollIntoView({block:'center',behavior:'instant'});
  try { await spin(landingAngle(value.reward)); } catch { /* Always honour a saved entry. */ }
  reveal(value,true);
  track('reveal');
});
result.querySelector('a').addEventListener('click', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  // Only the explicit prize action changes the order. Keep the customer's blend choices.
  if (prize) {
    orderForm.elements['purchase-type'].value = 'one-off';
    if (prize.reward === 'jar') {
      orderForm.elements['jar-size'].value = '330ml';
      orderForm.elements['jar-count'].value = '2';
    } else if (prize.reward === 'shipping') {
      orderForm.elements['jar-count'].value = '1';
    }
    orderForm.dispatchEvent(new Event('change', {bubbles:true}));
  }
  track(endpoint?'shop':'instant_shop');
});
orderForm.addEventListener('change', () => queueMicrotask(orderReminder));
if (endpoint) {
  panel.querySelector('.welcome-instant').hidden = true;
  panel.querySelector('.instant-terms').hidden = true;
  panel.querySelector('.wheel-enrol').hidden = false;
  panel.querySelector('.wheel-info').hidden = false;
  panel.querySelector('.reward-email').hidden = false;
  form.hidden = false;
} else {
  const start = panel.querySelector('[data-instant-spin]');
  const box = result.querySelector('.instant-voucher');
  const disc = panel.querySelector('.welcome-wheel');
  const copy = box.querySelector('button');
  panel.querySelector('.wheel-static').hidden = true;
  panel.classList.add('instant-mode');
  box.hidden = false;
  start.hidden = false;
  async function showOffer() {
    if (busy || prize) return;
    busy = true;
    start.disabled = true;
    start.textContent = 'Spinning…';
    disc.classList.remove('can-spin');
    track('instant_spin');
    const value = {reward:'five'};
    try { await spin(landingAngle(value.reward)); } catch { /* Render the code even without animation. */ }
    try { sessionStorage.setItem(sessionKey,JSON.stringify(value)); } catch {}
    reveal(value,true);
    track('instant_reveal');
  }
  start.addEventListener('click',showOffer);
  disc.addEventListener('click',showOffer);
  copy.addEventListener('click',async () => {
    const copied = await copyText(publicCode);
    box.querySelector('p').textContent = copied ? 'Code copied.' : manualCopyHint;
    if (copied) track('instant_copy');
  });
}
try {
  const saved = JSON.parse(sessionStorage.getItem(sessionKey));
  if (valid(saved) && (endpoint || saved.reward==='five')) reveal(saved,false);
} catch {}
if (!endpoint && !prize) panel.querySelector('.welcome-wheel').classList.add('can-spin');
setupSignup({section, panel, hasReward:()=>Boolean(prize)});
