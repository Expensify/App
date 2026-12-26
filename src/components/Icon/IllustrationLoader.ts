import type IconAsset from '@src/types/utils/IconAsset';

import type {IllustrationName} from './chunks/illustrations.chunk';

import {getBundledIllustrationsChunk} from './bundledChunks';

type IllustrationsChunk = {
    getIllustration: (illustrationName: IllustrationName) => IconAsset | undefined;
    AVAILABLE_ILLUSTRATIONS: IllustrationName[];
};

let illustrationsChunk: IllustrationsChunk | null = null;
let chunkLoadingPromise: Promise<IllustrationsChunk> | null = null;

/**
 * Load the illustrations chunk eagerly
 */
function loadIllustrationsChunk(): Promise<IllustrationsChunk> {
    const cachedChunk = getIllustrationsChunk();
    if (cachedChunk) {
        return Promise.resolve(cachedChunk);
    }

    if (chunkLoadingPromise) {
        return chunkLoadingPromise;
    }

    chunkLoadingPromise = import(
        /* webpackChunkName: "illustrations" */
        /* webpackPreload: true */
        './chunks/illustrations.chunk'
    )
        .then((chunk) => {
            illustrationsChunk = chunk;
            return chunk;
        })
        .catch((error) => {
            chunkLoadingPromise = null; // Reset on error to allow retry
            throw new Error(`Failed to load Illustrations chunk: ${String(error)}`);
        });

    return chunkLoadingPromise;
}

/**
 * Get an Illustration by name from the eagerly loaded chunk
 * This function provides immediate access once the chunk is loaded
 */
function loadIllustration(illustrationName: IllustrationName): {default: IconAsset} | Promise<{default: IconAsset}> {
    const cachedChunk = getIllustrationsChunk();
    if (cachedChunk) {
        const illustration = cachedChunk.getIllustration(illustrationName);
        if (!illustration) {
            return Promise.reject(new Error(`Illustration "${illustrationName}" not found`));
        }
        return {default: illustration};
    }

    // Fallback to async loading if chunk not cached
    return loadIllustrationsChunk()
        .then((chunk) => {
            const illustration = chunk.getIllustration(illustrationName);
            if (!illustration) {
                throw new Error(`Illustration "${illustrationName}" not found`);
            }
            return {default: illustration}; // Changed to return {default: illustration}
        })
        .catch((error) => {
            console.error(`Failed to load Illustration: ${illustrationName}`, error);
            throw error;
        });
}

/**
 * Get the cached Illustrations chunk synchronously
 * Returns null if the chunk hasn't been loaded yet, which only happens on web
 * Use this to avoid Promise microtask delay when chunk is already loaded
 */
function getIllustrationsChunk(): IllustrationsChunk | null {
    illustrationsChunk ??= getBundledIllustrationsChunk();
    return illustrationsChunk;
}

export {loadIllustration, loadIllustrationsChunk, getIllustrationsChunk};

export type {IllustrationsChunk, IllustrationName};
