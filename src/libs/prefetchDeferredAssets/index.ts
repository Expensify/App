/** Reading the body caches the whole file. */
async function cacheFile(url: string): Promise<void> {
    try {
        const response = await fetch(url, {priority: 'low'});
        await response.blob();
    } catch {
        // The file is fetched on first use instead.
    }
}

/**
 * Caches the files listed in `<template data-deferred-prefetch>` (see rsbuild.common.ts) after startup, so they work
 * offline before the service worker has precached them. Uses fetch() because Safari ignores `<link rel="prefetch">`.
 */
function prefetchDeferredAssets() {
    requestIdleCallback(() => {
        for (const template of document.querySelectorAll<HTMLTemplateElement>('template[data-deferred-prefetch]')) {
            for (const link of template.content.querySelectorAll<HTMLLinkElement>('link[href]')) {
                cacheFile(link.href);
            }
            template.remove();
        }
    });
}

export default prefetchDeferredAssets;
