// Registers the Stroked app service worker so Stroked can be installed on a
// phone Home Screen as an app. Safe to load on every page.
(function () {
  'use strict';
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
  });
})();
