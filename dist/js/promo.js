(() => {
  'use strict';
  const config = window.REINCAROCK_PROMO;
  const template = document.querySelector('#promo-template');
  if (!config || !template) return;

  const code = typeof config.code === 'string' ? config.code.trim() : '';
  const { type, value } = config.discount || {};
  if (!code || !['amount', 'percent'].includes(type) || !Number.isFinite(value) || value <= 0 || (type === 'percent' && value > 100)) return;
  const expires = config.expiresAt == null ? null : Date.parse(config.expiresAt);
  // Fail closed for invalid dates; timed offers must use an explicit Indian offset.
  if (expires !== null && (!/T\d{2}:\d{2}:\d{2}\+05:30$/.test(config.expiresAt) || !Number.isFinite(expires) || Date.now() >= expires)) return;

  const storageKey = `reincarock-promo:${code}:${type}:${value}:${config.expiresAt ?? 'none'}`;
  try { if (sessionStorage.getItem(storageKey) === 'dismissed') return; } catch {}

  const bar = template.content.firstElementChild.cloneNode(true);
  const codeButton = bar.querySelector('.promo-code');
  const copyButton = bar.querySelector('.promo-copy');
  const live = bar.querySelector('.promo-status');
  const discount = type === 'percent' ? `${value}%` : `₹${value.toLocaleString('en-IN')}`;
  codeButton.textContent = code;
  codeButton.setAttribute('aria-label', `Copy promotion code ${code}`);
  bar.querySelector('.promo-offer .promo-wide').textContent = `for ${discount} off at checkout`;
  bar.querySelector('.promo-offer .promo-short').textContent = `· ${discount} off`;
  if (expires !== null) {
    bar.setAttribute('data-expires', '');
    const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short' }).format(expires);
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(expires);
    bar.querySelector('.promo-offer .promo-wide').textContent += ` · ends ${date}, ${time} IST`;
    bar.querySelector('.promo-offer .promo-short').textContent += ` · ends ${date}`;
  }

  let resetTimer, expiryTimer;
  function remove() {
    clearTimeout(resetTimer);
    clearTimeout(expiryTimer);
    document.removeEventListener('visibilitychange', checkExpiry);
    window.removeEventListener('pageshow', checkExpiry);
    window.removeEventListener('focus', checkExpiry);
    if (bar.contains(document.activeElement)) {
      const destination = document.querySelector('.menu-toggle:not([hidden])') || document.querySelector('.wordmark');
      destination?.focus({ preventScroll: true });
    }
    bar.remove();
    document.documentElement.removeAttribute('data-promotion');
  }
  function checkExpiry() {
    if (expires === null) return;
    clearTimeout(expiryTimer);
    if (Date.now() >= expires) return remove();
    // Recheck wall-clock time at least every 30 seconds, including after clock changes.
    expiryTimer = setTimeout(checkExpiry, Math.min(expires - Date.now(), 30000));
  }
  function legacyCopy() {
    const active = document.activeElement;
    const selection = window.getSelection();
    const ranges = selection ? Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange()) : [];
    const field = document.createElement('textarea');
    field.value = code;
    field.readOnly = true;
    field.setAttribute('aria-label', 'Promotion code to copy');
    field.style.cssText = 'position:fixed;top:0;left:-9999px;font-size:16px';
    document.body.appendChild(field);
    try {
      field.select();
      field.setSelectionRange(0, code.length);
      return document.execCommand('copy');
    } catch { return false; }
    finally {
      field.remove();
      active?.focus({ preventScroll: true });
      if (selection) { selection.removeAllRanges(); ranges.forEach(range => selection.addRange(range)); }
    }
  }
  async function copy() {
    if (expires !== null && Date.now() >= expires) return remove();
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(code); copied = true; }
    } catch {}
    if (!copied) copied = legacyCopy();
    if (!bar.isConnected) return;
    clearTimeout(resetTimer);
    copyButton.textContent = copied ? 'Copied ✓' : 'Copy';
    live.textContent = copied ? `Code ${code} copied to clipboard.` : `Could not copy. Select ${code} and copy it manually.`;
    resetTimer = setTimeout(() => { copyButton.textContent = 'Copy'; live.textContent = ''; }, 2000);
  }
  codeButton.addEventListener('click', copy);
  copyButton.addEventListener('click', copy);
  bar.querySelector('.promo-close').addEventListener('click', () => {
    try { sessionStorage.setItem(storageKey, 'dismissed'); } catch {}
    remove();
  });

  // Executed synchronously before the nav is parsed: no expired/dismissed flash.
  template.after(bar);
  document.documentElement.setAttribute('data-promotion', '');
  if (expires !== null) {
    document.addEventListener('visibilitychange', checkExpiry);
    window.addEventListener('pageshow', checkExpiry);
    window.addEventListener('focus', checkExpiry);
    checkExpiry();
  }
})();
