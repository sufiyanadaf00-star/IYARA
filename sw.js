/* =========================================
   IYARA LUXE
   SERVICE WORKER
========================================= */

self.addEventListener("install", event => {

    event.waitUntil(self.skipWaiting());

});

self.addEventListener("activate", event => {

    event.waitUntil(self.clients.claim());

});

self.addEventListener("fetch", () => {

    // Requests remain network-based.
    // Private customer and business information
    // must not be cached by the service worker.

});