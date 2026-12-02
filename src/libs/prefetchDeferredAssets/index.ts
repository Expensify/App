/**
 * Downloads the files the app only needs after startup, such as the PDF.js worker, the heic-to chunk and the Lottie
 * animations, into the HTTP cache, so they work offline before the service worker has finished precaching. The build
 * lists them as links inside `<template data-deferred-prefetch>` elements (see the deferred RspackPreloadPlugin entries
 * in rsbuild.common.ts), which the browser does not fetch, so they don't share bandwidth with the scripts the first
 * render waits for. A `fetch()` is used instead of moving the links into the head because Safari ignores
 * `<link rel="prefetch">`.
 */
function prefetchDeferredAssets() {
    requestIdleCallback(() => {
        for (const template of document.querySelectorAll<HTMLTemplateElement>('template[data-deferred-prefetch]')) {
            for (const link of template.content.querySelectorAll<HTMLLinkElement>('link[href]')) {
                // Reading the body makes the browser download and cache the whole file. A failed download only means
                // the file is fetched again when it is first used, so the error is not reported.
                fetch(link.href, {priority: 'low'})
                    .then((response) => response.blob())
                    .catch(() => {});
            }
            template.remove();
        }
    });
}

export default prefetchDeferredAssets;
