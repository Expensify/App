/**
 * Caches the files listed in `<template data-deferred-prefetch>` (see rsbuild.common.ts) after startup, so they work
 * offline before the service worker has precached them. Uses fetch() because Safari ignores `<link rel="prefetch">`.
 */
function prefetchDeferredAssets() {
    requestIdleCallback(() => {
        for (const template of document.querySelectorAll<HTMLTemplateElement>('template[data-deferred-prefetch]')) {
            for (const link of template.content.querySelectorAll<HTMLLinkElement>('link[href]')) {
                // Reading the body caches the whole file. On failure the file is fetched on first use instead.
                fetch(link.href, {priority: 'low'})
                    .then((response) => response.blob())
                    .catch(() => {});
            }
            template.remove();
        }
    });
}

export default prefetchDeferredAssets;
