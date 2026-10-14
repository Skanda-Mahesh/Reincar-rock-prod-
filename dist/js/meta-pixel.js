// Meta Pixel: a PageView on load, and an InitiateCheckout whenever a visitor heads to Skillbox through a
// "Book tickets" link (the purchase itself happens on Skillbox, so this is the last step we can see).
// Only the Pixel ID belongs here. It is public by design: it ships in the page source of every site that
// uses a pixel. Never put a Conversions API access token (or any other token) in this site: everything in
// dist/ is served to the public and readable by anyone.
(function () {
  var PIXEL_ID = '1120059283935813'; // Events Manager > Data sources > your pixel > Settings > Pixel ID
  // Local previews would send fake visits into the pixel's data, so it only runs on the deployed site.
  var local = /^(localhost|127\.0\.0\.1|\[::1\])$|\.(localhost|test)$/.test(location.hostname);
  if (local || !/^\d{10,20}$/.test(PIXEL_ID) || window.fbq) return;

  // Meta's base code: queue calls on a stub fbq until fbevents.js loads and replays them.
  var fbq = window.fbq = function () {
    if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
    else fbq.queue.push(arguments);
  };
  if (!window._fbq) window._fbq = fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.queue = [];
  var script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);

  fbq('init', PIXEL_ID);
  fbq('track', 'PageView');

  // Ticket links open Skillbox in a new tab, so this page stays alive to send the event.
  function onTicketClick(event) {
    if (event.type === 'auxclick' && event.button !== 1) return; // middle-click opens the link; right-click doesn't
    var link = event.target.closest && event.target.closest('a[href*="skillboxes.com"]');
    if (link) fbq('track', 'InitiateCheckout', { content_name: 'REINCAROCK 2026', content_category: 'Event tickets' });
  }
  document.addEventListener('click', onTicketClick, true);
  document.addEventListener('auxclick', onTicketClick, true);
})();
