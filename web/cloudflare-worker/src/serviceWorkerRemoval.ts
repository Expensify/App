/**
 * Service worker script for a browser whose experience cookie selects Classic: it activates at once, blocks and deletes the media
 * New Expensify's worker saved, and unregisters itself. The cache names are the ones New Expensify uses. The precached app stays,
 * so returning to New Expensify is fast, and open pages are not reloaded.
 * A Cache Storage failure doesn't prevent the worker from unregistering.
 */
const SERVICE_WORKER_REMOVAL_SCRIPT = `self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.open('user-media-blocked')
            .catch(() => {})
            .then(() => caches.delete('user-media'))
            .catch(() => {})
            .then(() => self.registration.unregister()),
    );
});
`;

export default SERVICE_WORKER_REMOVAL_SCRIPT;
