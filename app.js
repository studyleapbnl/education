// ══════════════════════════════════════════
//  ✅ Secure Form Handler
//  All credentials live in the Cloudflare
//  Worker as encrypted secrets — nothing
//  secret is present in this file.
// ══════════════════════════════════════════
// API host: see api.js (api.studyleap.in with automatic fallback)

// ── Cloudflare Turnstile (spam protection) ────────────────────────────────
// Site key of the Study LEAP widget (Cloudflare -> Turnstile). The matching SECRET key
// must be added to the Worker as TURNSTILE_SECRET. Set this to '' to switch the check off.
const TURNSTILE_SITE_KEY = '0x4AAAAAAFgKteCHGoM2uIpw';

// ── GA4 Form Funnel Tracking ──────────────────────────────────────────────
function gaEvent(name, params = {}) {
  try { gaEventInner(name, params); } catch (e) { console.warn('Tracking event skipped:', e && e.message); }
}
function gaEventInner(name, params) {
  if (typeof gtag === 'function') gtag('event', name, params);
  // Meta Pixel: a successful enquiry form is a Lead
  if (name === 'form_success' && typeof fbq === 'function') fbq('track', 'Lead', { content_name: params.form_id || 'form' });
  // Snap Pixel (v6.13): a successful enquiry form is a SIGN_UP
  if (name === 'form_success' && typeof snaptr === 'function') snaptr('track', 'SIGN_UP', { sign_up_method: params.form_id || 'form' });
}

// ── Ad tracking (v6.13) ───────────────────────────────────────────────────
// Keeps the UTM tags and Snapchat's click id (ScCid) from the page the visitor landed on, so the
// CRM knows which ad the enquiry came from (Snapchat leads are filed under Snapchat).
function slTracking() {
  try { return JSON.parse(sessionStorage.getItem('sl_track') || '{}'); } catch (e) { return {}; }
}
(function captureTracking() {
  try {
    const q = new URLSearchParams(location.search);
    const t = {
      utm_source:   q.get('utm_source')   || '',
      utm_medium:   q.get('utm_medium')   || '',
      utm_campaign: q.get('utm_campaign') || '',
      sc_click_id:  q.get('ScCid') || q.get('sccid') || '',
    };
    if (t.utm_source || t.sc_click_id) sessionStorage.setItem('sl_track', JSON.stringify(t));
  } catch (e) { /* private mode: tracking is optional */ }
})();

// Fire form_start once when user first interacts with either form
let heroFormStarted = false, contactFormStarted = false;
function onHeroFormStart() {
  if (heroFormStarted) return;
  heroFormStarted = true;
  gaEvent('form_start', { form_id: 'hero_inquiry', form_name: 'Hero Quick Inquiry' });
}
function onContactFormStart() {
  if (contactFormStarted) return;
  contactFormStarted = true;
  gaEvent('form_start', { form_id: 'contact_form', form_name: 'Contact Form' });
}
// Attach start listeners once DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  ['h-name','h-phone','h-email','h-type','h-amount','h-course','h-city','h-msg'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('focus', onHeroFormStart, { once: true });
  });
  ['c-name','c-phone','c-email','c-type','c-amount','c-course','c-city','c-msg'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('focus', onContactFormStart, { once: true });
  });
});
const WA_FALLBACK = 'https://wa.me/918837693510?text=';

// ── Contextual WhatsApp messaging: page-aware click-to-chat text ──
function buildContextualWaMessage() {
  const type = document.body.getAttribute('data-wa-type');
  const ctx  = document.body.getAttribute('data-wa-context');
  if (!type || !ctx) return null;
  switch (type) {
    case 'city':    return `Hi Study LEAP! I'm based in ${ctx} and would like help with an education loan.`;
    case 'country': return `Hi Study LEAP! I want to study in ${ctx} and need help with an education loan.`;
    case 'course':  return `Hi Study LEAP! I need an education loan for ${ctx}.`;
    case 'bank':    return `Hi Study LEAP! I have a question about ${ctx} education loans.`;
    case 'topic':   return `Hi Study LEAP! I have a question about ${ctx}.`;
    default:        return null;
  }
}
function initContextualWhatsApp() {
  const msg = buildContextualWaMessage();
  if (!msg) return; // homepage / legal pages / unclassified keep their existing hardcoded message
  const encoded = encodeURIComponent(msg);
  document.querySelectorAll('a.whatsapp-btn, a.wa').forEach(el => {
    el.setAttribute('href', `https://wa.me/918837693510?text=${encoded}`);
  });
}
document.addEventListener('DOMContentLoaded', initContextualWhatsApp);

// ── Input Sanitizer (prevents XSS in DOM injection) ──
function sanitize(str) {
  const el = document.createElement('div');
  el.textContent = str || '';
  return el.innerHTML;
}

// ── Inline form error helper (replaces alert() for better UX) ──
function showFieldError(inputId, message) {
  const el = document.getElementById(inputId);
  if (!el) return;
  el.style.borderColor = '#dc2626';
  el.style.boxShadow = '0 0 0 3px rgba(220,38,38,0.1)';
  let errEl = el.parentNode.querySelector('.field-error');
  if (!errEl) {
    errEl = document.createElement('div');
    errEl.className = 'field-error';
    errEl.style.cssText = 'color:#dc2626;font-size:0.75rem;margin-top:4px;font-weight:500;';
    el.parentNode.appendChild(errEl);
  }
  errEl.textContent = message;
  el.addEventListener('input', function clearErr() {
    el.style.borderColor = '';
    el.style.boxShadow = '';
    if (errEl) errEl.textContent = '';
    el.removeEventListener('input', clearErr);
  }, { once: true });
}


// ── Toast Notification ──
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const ppOverlay = document.getElementById('pp-modal-overlay');
    if (ppOverlay && ppOverlay.classList.contains('pp-open')) {
      ppOverlay.classList.remove('pp-open');
      document.body.style.overflow = '';
    }
  }
});
function showToast(name, phone) {
  const overlay = document.getElementById('sc-toast-overlay');
  const details = document.getElementById('sc-toast-details');
  // v6.13.1: a page without the pop-up must never turn a saved enquiry into a "failed" message
  if (!overlay || !details) { alert('Thank you! Your enquiry has been sent. Our education loan expert will call you within 2 business hours.'); return; }
  const waLink  = overlay.querySelector('.sc-toast-btn-wa');
  const waText  = encodeURIComponent(`Hello Study LEAP! I just submitted a loan inquiry.\nName: ${name}\nPhone: ${phone}`);
  if (waLink) waLink.href = `https://wa.me/918837693510?text=${waText}`;
  details.innerHTML =
    `📞 Expect a call within <strong>2 business hours</strong><br>` +
    `📧 Confirmation sent to your email<br>` +
    `🕐 Working hours: Mon–Sat, 9 AM – 7 PM IST`;
  overlay.classList.add('show');
  document.body.style.overflow = 'hidden';
  // Auto-close after 12 seconds
  setTimeout(closeToast, 12000);
}
function closeToast() {
  const overlay = document.getElementById('sc-toast-overlay');
  if (!overlay) return;
  overlay.classList.remove('show');
  document.body.style.overflow = '';
}
// Close on Escape key
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeToast(); });

// ── Show a styled error banner with WhatsApp fallback ──
function showFormError(containerId, name, phone) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const existing = container.querySelector('.sc-error-banner');
  if (existing) existing.remove();
  // Sanitize user input before DOM injection
  const safeName  = sanitize(name);
  const safePhone = sanitize(phone);
  name  = safeName;
  phone = safePhone;

  const banner = document.createElement('div');
  banner.className = 'sc-error-banner';
  banner.style.cssText = `
    background:#fff3cd; border:1px solid #ffc107; border-radius:10px;
    padding:14px 18px; margin-top:14px; font-size:14px; line-height:1.6;
    color:#333; display:flex; align-items:flex-start; gap:12px;
  `;
  const waText = encodeURIComponent(
    `Hello Study LEAP! I'd like a free consultation.\nName: ${name}\nPhone: ${phone}`
  );
  banner.innerHTML = `
    <span style="font-size:22px;flex-shrink:0;">⚠️</span>
    <div>
      <strong>Submission failed — our server is temporarily unreachable.</strong><br>
      Please reach us directly:
      <div style="margin-top:8px;display:flex;gap:10px;flex-wrap:wrap;">
        <a href="${WA_FALLBACK}${waText}" target="_blank" rel="noopener"
          style="background:#25D366;color:#fff;padding:7px 14px;border-radius:6px;
                 text-decoration:none;font-weight:600;font-size:13px;">
          💬 WhatsApp Us
        </a>
        <a href="tel:+918837693510"
          style="background:#0048A8;color:#fff;padding:7px 14px;border-radius:6px;
                 text-decoration:none;font-weight:600;font-size:13px;">
          📞 Call Now
        </a>
      </div>
      <div style="margin-top:6px;font-size:12px;color:#666;">
        Or email us at <a href="mailto:support@studyleap.in">support@studyleap.in</a>
      </div>
    </div>`;
  container.appendChild(banner);
  setTimeout(() => banner.remove(), 20000);
}

// ── Single call: sends Email + Telegram + saves to D1 ──
async function submitToWorker(emailParams, telegramMessage, turnstileToken = '') {
  let res;
  try {
    const hpVal = (document.getElementById('h-website') || document.getElementById('c-website') || {}).value || '';
    res = await slApiFetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailParams, telegramMessage, honeypot: hpVal, turnstileToken, formOpenedAt: Math.round(performance.timeOrigin), tracking: slTracking() }),
      signal: (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(10000) : undefined   // 10-second timeout
    });
  } catch (networkErr) {
    // Network error (DNS failure, no internet, CORS, timeout)
    const err = new Error('network_error');
    err.isNetworkError = true;
    throw err;
  }
  const data = await res.json();
  // The worker returns ok:true once the lead itself is captured — WhatsApp /
  // Telegram / EmailJS are notification channels layered on top, and an
  // outage in one of them must never show a real visitor a false "submission
  // failed" error (their inquiry still went through). Any channel errors are
  // still logged here so you can catch them immediately while testing —
  // check this console output, or the Worker's real-time logs, after any
  // test submission.
  // v6.13.3: the worker answers ok:false (HTTP 400) when it REJECTS the enquiry (e.g. a fake phone
  // number). That lead is NOT saved, so the visitor must not see "success" and no ad Lead is counted.
  if (!res.ok || data.ok === false) {
    const err = new Error((data.errors || ['rejected']).join(', '));
    err.isRejected = true;
    throw err;
  }
  if (data.errors?.length) {
    console.warn('Worker notification errors (lead was still saved):', data.errors);
  }
  return data;
}

// ── Navbar scroll effect + back-to-top ──
window.addEventListener('scroll', () => {
  document.getElementById('navbar').classList.toggle('scrolled', window.scrollY > 20);
}, { passive: true });

// ── Mobile menu ──
function toggleMenu(e) {
  if (e) e.stopPropagation();          /* prevent click from bubbling to document close handler */
  const nav = document.getElementById('mobileNav');
  const btn = document.getElementById('hamburger');
  const isOpen = nav.classList.toggle('open');
  btn.classList.toggle('active', isOpen);
  btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
}

/* ── MEGA MENU JS ── */
(function () {
  var timers = {};
  var navbar = document.querySelector('.navbar');

  document.querySelectorAll('.nav-center > li.mega-wrap').forEach(function (wrap, i) {
    var panel = wrap.querySelector('.mega-panel');
    var btn   = wrap.querySelector('.mega-btn');

    function openWrap() {
      clearTimeout(timers[i]);
      document.querySelectorAll('.nav-center > li.mega-wrap').forEach(function (w) {
        if (w !== wrap) {
          w.classList.remove('is-open');
          var b = w.querySelector('.mega-btn');
          if (b) b.setAttribute('aria-expanded', 'false');
        }
      });
      wrap.classList.add('is-open');
      if (btn) btn.setAttribute('aria-expanded', 'true');
    }
    function scheduleClose() {
      timers[i] = setTimeout(function () {
        wrap.classList.remove('is-open');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      }, 180);
    }
    function cancelClose() { clearTimeout(timers[i]); }

    wrap.addEventListener('mouseenter', openWrap);
    wrap.addEventListener('mouseleave', scheduleClose);
    if (panel) {
      panel.addEventListener('mouseenter', cancelClose);
      panel.addEventListener('mouseleave', scheduleClose);
    }
    if (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var isOpen = wrap.classList.contains('is-open');
        document.querySelectorAll('.nav-center > li.mega-wrap').forEach(function (w) {
          w.classList.remove('is-open');
          var b = w.querySelector('.mega-btn');
          if (b) b.setAttribute('aria-expanded', 'false');
        });
        if (!isOpen) {
          wrap.classList.add('is-open');
          if (btn) btn.setAttribute('aria-expanded', 'true');
        }
      });
    }
  });

  /* Close mega menus on outside click — but NOT when clicking inside the navbar */
  document.addEventListener('click', function (e) {
    if (navbar && navbar.contains(e.target)) return;   /* click inside navbar → do nothing */
    document.querySelectorAll('.nav-center > li.mega-wrap').forEach(function (w) {
      w.classList.remove('is-open');
      var b = w.querySelector('.mega-btn');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  });

  /* Close mobile nav on outside click */
  document.addEventListener('click', function (e) {
    var mobileNav = document.getElementById('mobileNav');
    var hamburger = document.getElementById('hamburger');
    if (!mobileNav || !hamburger) return;
    if (mobileNav.classList.contains('open') &&
        !mobileNav.contains(e.target) &&
        !hamburger.contains(e.target)) {
      mobileNav.classList.remove('open');
      hamburger.classList.remove('active');
      hamburger.setAttribute('aria-expanded', 'false');
    }
  });
}());

function closeMenu() {
  var nav = document.getElementById('mobileNav');
  var btn = document.getElementById('hamburger');
  if (nav) nav.classList.remove('open');
  if (btn) { btn.classList.remove('active'); btn.setAttribute('aria-expanded', 'false'); }
}

// ── EMI Calculator (with correct moratorium interest accrual) ──
function calcEMI() {
  if (!document.getElementById('loanAmt')) return; // calculator not on this page
  const P0   = parseFloat(document.getElementById('loanAmt').value);
  const rate = parseFloat(document.getElementById('interest').value);
  const years = parseFloat(document.getElementById('tenure').value);
  const mor  = parseFloat(document.getElementById('moratorium').value);

  // Simple interest accrues during moratorium and is capitalised into principal
  const morInterest = P0 * (rate / 100) * mor;
  const P = P0 + morInterest;

  const r = rate / 100 / 12;
  const n = years * 12;
  const emi = r === 0 ? P / n : P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
  const totalPayable = emi * n;
  const totalInterest = totalPayable - P0;  // all interest including moratorium

  document.getElementById('loanAmtDisplay').textContent    = '₹' + P0.toLocaleString('en-IN');
  document.getElementById('interestDisplay').textContent   = rate + '%';
  document.getElementById('tenureDisplay').textContent     = years + ' Years';
  document.getElementById('moratoriumDisplay').textContent = mor === 0 ? 'None' : mor + (mor === 1 ? ' Year' : ' Years');

  document.getElementById('emiResult').textContent     = '₹' + Math.round(emi).toLocaleString('en-IN');
  document.getElementById('principalDisp').textContent = '₹' + P0.toLocaleString('en-IN');
  document.getElementById('interestDisp').textContent  = '₹' + Math.round(totalInterest).toLocaleString('en-IN');
  document.getElementById('totalDisp').textContent     = '₹' + Math.round(totalPayable).toLocaleString('en-IN');
  document.getElementById('repayStart').textContent    = mor === 0 ? 'Immediately' : 'After ' + mor + (mor === 1 ? ' Year' : ' Years');
}
calcEMI();

// ── Hero Form: 3-step navigation ──
let heroStep = 1;
function goToHeroStep(n) {
  heroStep = n;
  document.querySelectorAll('#hero-form-wrap .form-step').forEach(el => {
    el.style.display = (parseInt(el.dataset.step, 10) === n) ? '' : 'none';
  });
  const fill = document.getElementById('form-progress-fill');
  if (fill) fill.style.width = (n / 3 * 100) + '%';
  const sub = document.getElementById('form-step-sub');
  if (sub) {
    const labels = { 1: 'Tell us about your plans', 2: 'How much do you need?', 3: 'Where should we send your quote?' };
    sub.textContent = `Step ${n} of 3 — ${labels[n]}`;
  }
  if (n === 3) renderHeroTurnstile();
  onHeroFormStart();
  const wrap = document.getElementById('hero-form-wrap');
  if (wrap) wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ── Turnstile: explicit rendering (avoids rendering into a display:none container) ──
// Polls for the `turnstile` global rather than relying on the script's onload= URL
// callback, so this works regardless of async/defer timing between this file and
// the Cloudflare script tag.
let hTurnstileWidgetId = null;
let cTurnstileWidgetId = null;
let turnstileApiReady = false;
function whenTurnstileReady(cb, attempts = 0) {
  if (typeof turnstile !== 'undefined' && turnstile.render) { cb(); return; }
  if (attempts > 100) return; // ~10s ceiling, give up quietly
  setTimeout(() => whenTurnstileReady(cb, attempts + 1), 100);
}
// Turnstile is loaded on the visitor's first interaction (or after 10 s) instead of at page load -
// it is a third-party script and was delaying the first paint on phones.
let turnstileLoading = false;
function loadTurnstile() {
  if (turnstileLoading || !TURNSTILE_SITE_KEY) return;
  turnstileLoading = true;
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  s.async = true;
  document.head.appendChild(s);
  whenTurnstileReady(onTurnstileReady);
}
['pointerdown', 'keydown', 'touchstart', 'focusin'].forEach(ev => window.addEventListener(ev, loadTurnstile, { once: true, passive: true }));
setTimeout(loadTurnstile, 10000);
function onTurnstileReady() {
  turnstileApiReady = true;
  const cEl = document.getElementById('c-turnstile');
  if (cEl && cTurnstileWidgetId === null) {
    cTurnstileWidgetId = turnstile.render('#c-turnstile', { sitekey: TURNSTILE_SITE_KEY, theme: 'light' });
  }
  if (heroStep === 3) renderHeroTurnstile();
}
// v6.13.4: Turnstile often cannot finish inside in-app browsers (Snapchat, Instagram), so the
// visitor could never send the form ("Please complete the security check"). Now the form waits up
// to 4 s for a token and then sends without one. The Worker still checks every token it gets,
// and the honeypot, speed check and rate limit still stop bots.
async function turnstileToken(selector) {
  for (let i = 0; i < 20; i++) {
    const el = document.querySelector(selector + ' [name="cf-turnstile-response"]');
    if (el && el.value) return el.value;
    if (!el && i === 0 && !turnstileLoading) break;   // widget never loaded: do not wait
    await new Promise(r => setTimeout(r, 200));
  }
  if (typeof gtag === 'function') gtag('event', 'turnstile_missing', { form: selector });
  return '';
}
function renderHeroTurnstile() {
  if (!turnstileApiReady || hTurnstileWidgetId !== null) return;
  const hEl = document.getElementById('h-turnstile');
  if (hEl) hTurnstileWidgetId = turnstile.render('#h-turnstile', { sitekey: TURNSTILE_SITE_KEY, theme: 'light' });
}

// ── Hero Form Submit ──
async function submitHeroForm() {
  let leadSent = false;
  const name        = document.getElementById('h-name').value.trim();
  const countryCode = document.getElementById('h-country-code').value;
  const phone       = document.getElementById('h-phone').value.trim();
  const fullPhone   = countryCode.replace('-CA','') + ' ' + phone;
  const email  = document.getElementById('h-email').value.trim();
  const type   = document.getElementById('h-type').value;
  const amount = document.getElementById('h-amount').value;
  const course = document.getElementById('h-course').value.trim();
  const city   = document.getElementById('h-city').value.trim();
  const msg    = document.getElementById('h-msg').value.trim();

  if (!name) { showFieldError('h-name', 'Please enter your full name.'); return; }
  if (!phone) { showFieldError('h-phone', 'Please enter your mobile number.'); return; }
  // Validate based on country code
  const digitsOnly = phone.replace(/[\s\-]/g, '');
  if (countryCode === '+91') {
    if (!/^[6-9]\d{9}$/.test(digitsOnly)) { showFieldError('h-phone', 'Enter a valid 10-digit Indian mobile number.'); return; }
  } else {
    if (digitsOnly.length < 7 || digitsOnly.length > 15) { showFieldError('h-phone', 'Enter a valid phone number.'); return; }
  }
  if (!email) { showFieldError('h-email', 'Please enter your email address.'); return; }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) { showFieldError('h-email', 'Enter a valid email address.'); return; }

  const btn = document.querySelector('.btn-submit');
  gaEvent('form_submit_attempt', { form_id: 'hero_inquiry' });
  btn.textContent = 'Sending...';
  btn.disabled = true;

  try {
  const now = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const day = new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Kolkata' });

  const emailParams = {
    'Full Name':    name,
    'Phone':        fullPhone,
    'Email':        email || 'Not provided',
    'Loan Type':    type,
    'Loan Amount':  amount,
    'Course':       course || 'Not specified',
    'City':         city || 'Not specified',
    'Message':      msg || 'No additional message',
    'Source':       'Hero Quick Inquiry Form',
    'Date':         day,
    'Submitted At': now,
  };

  const telegramMessage =
    `🎓 *NEW INQUIRY — Study LEAP*\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `👤 *Name:* ${name}\n` +
    `📞 *Mobile:* ${phone}\n` +
    `📧 *Email:* ${email || 'Not provided'}\n` +
    `📍 *City:* ${city || 'Not specified'}\n` +
    `🏦 *Loan Type:* ${type}\n` +
    `💰 *Amount Needed:* ${amount}\n` +
    `🎓 *Course/Destination:* ${course || 'Not specified'}\n` +
    `💬 *Message:* ${msg || 'No message'}\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `📋 *Source:* Hero Quick Form\n` +
    `🕐 *Date & Time:* ${now}`;

  // Honeypot check — bots fill hidden fields, humans don't
  if (document.getElementById('h-website') && document.getElementById('h-website').value) {
    showToast(name, fullPhone); // silent discard
    return;
  }

  // Cloudflare Turnstile token (v6.13.4: never blocks the visitor; see turnstileToken())
  const hTurnstileToken = await turnstileToken('#h-turnstile');

  await submitToWorker(emailParams, telegramMessage, hTurnstileToken);
  leadSent = true;

  gaEvent('form_success', { form_id: 'hero_inquiry', loan_type: type, loan_amount: amount });
  showToast(name, fullPhone);
  // Reset form fields
  ['h-name','h-phone','h-email','h-course','h-city','h-msg'].forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
  document.getElementById('h-country-code').value = '+91';
  goToHeroStep(1);
  } catch(e) {
    console.error('Form submission error:', e);
    gaEvent('form_error', { form_id: 'hero_inquiry', error: e.message });
    // ── Fallback: log submission failure (no PII stored in localStorage) ──
    if (leadSent) { try { showToast(name, fullPhone); } catch (_) {} return; } // v6.13.2: lead is saved, never show 'failed'
    if (e.isRejected && /phone/i.test(e.message)) { showFieldError('h-phone', 'Please enter your real 10-digit mobile number.'); return; }
    console.warn('Form worker unreachable:', e.message);
    showFormError('hero-form-wrap', name, phone);
  } finally {
    btn.textContent = 'Get Free Consultation →';
    btn.disabled = false;
  }
}

// ── Contact Form Submit ──
async function submitContactForm() {
  let leadSent = false;
  const name        = document.getElementById('c-name').value.trim();
  const countryCode = document.getElementById('c-country-code').value;
  const phone       = document.getElementById('c-phone').value.trim();
  const fullPhone   = countryCode.replace('-CA','') + ' ' + phone;
  const email   = document.getElementById('c-email').value.trim();
  const course  = document.getElementById('c-course') ? document.getElementById('c-course').value.trim() : '';
  const dest    = document.getElementById('c-dest') ? document.getElementById('c-dest').value : '';
  const amount  = document.getElementById('c-amount') ? document.getElementById('c-amount').value : '';
  const msg     = document.getElementById('c-msg') ? document.getElementById('c-msg').value.trim() : '';

  if (!name) { showFieldError('c-name', 'Please enter your full name.'); return; }
  if (!phone) { showFieldError('c-phone', 'Please enter your phone number.'); return; }
  if (!email) { showFieldError('c-email', 'Please enter your email address.'); return; }
  const digitsOnly = phone.replace(/[\s\-]/g, '');
  if (countryCode === '+91') {
    if (!/^[6-9]\d{9}$/.test(digitsOnly)) { showFieldError('c-phone', 'Enter a valid 10-digit Indian mobile number.'); return; }
  } else {
    if (digitsOnly.length < 7 || digitsOnly.length > 15) { showFieldError('c-phone', 'Enter a valid phone number.'); return; }
  }

  const btn = document.querySelector('#contact .btn-green');
  btn.textContent = 'Sending...';
  btn.disabled = true;

  try {
  const now = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const day = new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Kolkata' });

  const emailParams = {
    'Full Name':     name,
    'Phone':         fullPhone,
    'Email':         email,
    'Course':        course || 'Not specified',
    'Loan Type':     dest ? `Study in ${dest}` : 'Not specified',
    'Loan Amount':   amount || 'Not specified',
    'Message':       msg || 'No message provided',
    'Source':        'Contact Form',
    'Date':          day,
    'Submitted At':  now,
  };

  const telegramMessage =
    `📩 *NEW CONTACT FORM — Study LEAP*\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `👤 *Name:* ${name}\n` +
    `📞 *Mobile:* ${fullPhone}\n` +
    `📧 *Email:* ${email}\n` +
    `🎓 *Course/Program:* ${course || 'Not specified'}\n` +
    `🌍 *Study Destination:* ${dest || 'Not specified'}\n` +
    `💰 *Loan Amount:* ${amount || 'Not specified'}\n` +
    `💬 *Message:* ${msg || 'No message'}\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `📋 *Source:* Contact Form\n` +
    `📅 *Date:* ${day}\n` +
    `🕐 *Time:* ${now}`;

  // Honeypot check
  if (document.getElementById('c-website') && document.getElementById('c-website').value) {
    showToast(name, fullPhone); // silent discard
    return;
  }

  // Cloudflare Turnstile token (v6.13.4: never blocks the visitor; see turnstileToken())
  const cTurnstileToken = await turnstileToken('#c-turnstile');

  await submitToWorker(emailParams, telegramMessage, cTurnstileToken);
  leadSent = true;

  gaEvent('form_success', { form_id: 'contact_form', loan_type: dest || 'domestic' });
  showToast(name, fullPhone);
  // Reset form fields
  ['c-name','c-phone','c-email','c-course','c-msg'].forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
  document.getElementById('c-country-code').value = '+91';
  } catch(e) {
    console.error('Contact form error:', e);
    gaEvent('form_error', { form_id: 'contact_form', error: e.message });
    if (leadSent) { try { showToast(name, fullPhone); } catch (_) {} return; } // v6.13.2: lead is saved, never show 'failed'
    if (e.isRejected && /phone/i.test(e.message)) { showFieldError('c-phone', 'Please enter your real 10-digit mobile number.'); return; }
    console.warn('Form worker unreachable:', e.message);
    showFormError('contact-form-wrap', name, phone);
  } finally {
    btn.textContent = '📤 Send Message & Request Callback';
    btn.disabled = false;
  }
}


// ── FAQ Toggle (Content Optimization) ──
function toggleFAQ(btn) {
  const isOpen = btn.getAttribute('aria-expanded') === 'true';
  // Close all
  document.querySelectorAll('.faq-q').forEach(b => {
    b.setAttribute('aria-expanded', 'false');
    b.nextElementSibling.classList.remove('open');
  });
  if (!isOpen) {
    btn.setAttribute('aria-expanded', 'true');
    btn.nextElementSibling.classList.add('open');
  }
}

// ── TECHNICAL SEO: Performance – Intersection Observer for section animation ──
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = '1';
        entry.target.style.transform = 'translateY(0)';
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  document.querySelectorAll('.service-card, .testi-card, .faq-item').forEach(el => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(20px)';
    el.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
    observer.observe(el);
  });
}

// ── SPEED OPTIMIZATION: Defer non-critical CSS ──
window.addEventListener('load', () => {
  // Mark page as fully loaded for analytics
  document.documentElement.setAttribute('data-loaded', 'true');
});

// ── Smooth anchor offset for fixed navbar ──
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const href = a.getAttribute('href');
    if (!href || href === '#') return; // skip bare # links
    const target = document.querySelector(href);
    if (target) {
      e.preventDefault();
      window.scrollTo({ top: target.offsetTop - 75, behavior: 'smooth' });
    }
  });
});