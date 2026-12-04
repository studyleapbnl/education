/* Study LEAP - Meta Pixel (Facebook/Instagram ads tracking)
 * PageView on every page, Lead when an enquiry form succeeds (see app.js gaEvent),
 * Contact when someone taps WhatsApp or a phone number.
 * Pixel ID: 2090923904901870  (Events Manager > Datasets > Study Leap Website Pixel) */
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '2090923904901870');
fbq('track', 'PageView');
document.addEventListener('click', function (ev) {
  var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
  if (!a) return;
  var h = a.getAttribute('href') || '';
  if (/wa\.me|whatsapp\.com|^whatsapp:/i.test(h)) fbq('track', 'Contact', { content_name: 'whatsapp' });
  else if (/^tel:/i.test(h)) fbq('track', 'Contact', { content_name: 'phone' });
}, true);
