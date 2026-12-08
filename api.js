/*!
 * Study LEAP - API client (v6.3)
 * Sends form / OTP requests to the custom API domain first and, only if that host cannot be
 * reached at all (DNS, TLS, network or CORS failure), automatically retries on the original
 * workers.dev address. This lets the domain be switched on without any risk of lost leads.
 */
(function () {
  'use strict';
  var PRIMARY  = 'https://api.studyleap.in';
  var FALLBACK = 'https://education.studyleapbnl.workers.dev';
  window.SL_API_HOSTS = [PRIMARY, FALLBACK];
  window.slApiFetch = function (path, init) {
    return window.fetch(PRIMARY + path, init).catch(function (err) {
      if (err && err.name === 'AbortError') throw err;       // user/timeout abort: do not retry
      return window.fetch(FALLBACK + path, init);
    });
  };
  // v6.3: pages that do not load app.js (e.g. B2B partnership) call gaEvent() after a form is sent.
  // Without this, a saved enquiry showed as "failed". app.js replaces it with its fuller version.
  if (typeof window.gaEvent !== 'function') {
    window.gaEvent = function (name, params) {
      params = params || {};
      try {
        if (typeof window.gtag === 'function') window.gtag('event', name, params);
        if (name === 'form_success' && typeof window.fbq === 'function') window.fbq('track', 'Lead', { content_name: params.form_id || 'form' });
        if (name === 'form_success' && typeof window.snaptr === 'function') window.snaptr('track', 'SIGN_UP', { sign_up_method: params.form_id || 'form' });
      } catch (e) { /* tracking must never break a form */ }
    };
  }
})();
