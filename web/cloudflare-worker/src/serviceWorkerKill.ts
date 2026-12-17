/**
 * Service worker script that removes the installed New Expensify service worker: it activates at once, deletes every cache,
 * unregisters itself and reloads the pages it controlled, so they load from the network.
 * A failure to delete caches doesn't prevent the worker from unregistering.
 */
const SERVICE_WORKER_KILL_SCRIPT = `self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
            .catch(() => {})
            .then(() => self.registration.unregister())
            .then(() => self.clients.matchAll({type: 'window'}))
            .then((clients) => Promise.all(clients.map((client) => client.navigate(client.url)))),
    );
});
`;

export default SERVICE_WORKER_KILL_SCRIPT;
