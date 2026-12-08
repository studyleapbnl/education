/* Study LEAP - Snap Pixel (Snapchat ads tracking), added with CRM v6.13
 * PAGE_VIEW on every page, SIGN_UP when an enquiry form succeeds (see app.js gaEvent).
 * Paste your Pixel ID below (Snapchat Ads Manager > Events Manager > your Pixel).
 * While it is empty, nothing loads and nothing is sent. */
var SNAP_PIXEL_ID = '20d6710a-ebcc-42b0-8b9d-2a22b528cf8e';
if (SNAP_PIXEL_ID) {
  (function (e, t, n) {
    if (e.snaptr) return;
    var a = e.snaptr = function () { a.handleRequest ? a.handleRequest.apply(a, arguments) : a.queue.push(arguments); };
    a.queue = [];
    var s = 'script', r = t.createElement(s); r.async = !0; r.src = n;
    var u = t.getElementsByTagName(s)[0]; u.parentNode.insertBefore(r, u);
  })(window, document, 'https://sc-static.net/scevent.min.js');
  snaptr('init', SNAP_PIXEL_ID, {});
  snaptr('track', 'PAGE_VIEW');
}
