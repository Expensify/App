/**
 * Builds the service worker script that removes the installed New Expensify service worker: it activates at once, deletes every cache,
 * unregisters itself and reloads the pages it controlled on New Expensify's paths, so they load from the network.
 * A path both products serve counts as New Expensify's, because the path alone can't tell which product a page shows.
 * Pages on the paths only Expensify Classic serves are left open, because a reload would discard what the user is typing.
 * A failure to delete caches doesn't prevent the worker from unregistering.
 *
 * A page's URL in the worker is the one it was opened with. Pages opened on an entry path reload without the query,
 * so a used sign-in token in it is not sent again.
 *
 * @param entryPaths - the paths of the pages that reload without their query
 * @param newExpensifyPaths - the paths whose open pages are reloaded. Without them every page is reloaded.
 */
function buildServiceWorkerKillScript(entryPaths: RegExp, newExpensifyPaths?: RegExp[]): string {
    // The script runs in the browser and can't import the patterns, so each one is written into it as a regular expression literal
    const reloadFilter = newExpensifyPaths ? `(client) => [${newExpensifyPaths.join(', ')}].some((path) => path.test(new URL(client.url).pathname))` : '() => true';

    return `const getReloadURL = (client) => {
    const url = new URL(client.url);
    return ${entryPaths}.test(url.pathname) ? url.origin + url.pathname : client.url;
};

self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
            .catch(() => {})
            .then(() => self.registration.unregister())
            .then(() => self.clients.matchAll({type: 'window'}))
            .then((clients) => Promise.all(clients.filter(${reloadFilter}).map((client) => client.navigate(getReloadURL(client))))),
    );
});
`;
}

export default buildServiceWorkerKillScript;
