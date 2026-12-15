/** A failed file response must not be cached, or the browser keeps the failure after Static Assets recovers. */
import assert from 'node:assert/strict';
import {describe, test} from 'node:test';

import getCacheControl from '../src/cacheControl.ts';

const HASHED_BUNDLE_PATH = '/main-0123456789abcdef.bundle.js';

describe('file response Cache-Control', () => {
    test('caches a successful content-hashed file for a year', () => {
        // Given the two hashed naming schemes the web build emits
        for (const path of [HASHED_BUNDLE_PATH, '/main.0123456789.css']) {
            // When Static Assets serves the file successfully
            // Then the browser can keep it without revalidating, because a new build always produces a new file name
            assert.equal(getCacheControl(path, 200), 'public, max-age=31536000, immutable', path);
        }
    });

    test('keeps the existing header of a successful file without a content hash', () => {
        // Given a file that keeps its name across builds
        // When Static Assets serves it successfully
        // Then its own revalidating header stays, so a deploy is picked up on the next update check
        assert.equal(getCacheControl('/version.json', 200), undefined);
    });

    test('never caches an error, even for a content-hashed file', () => {
        // Given Static Assets failing for a startup bundle, the failure reported in Expensify/App#109345
        for (const status of [500, 503]) {
            // When the Worker passes that error to the browser
            // Then the browser must not store it: an `immutable` 500 stays in the cache and stops the app from
            // loading in that browser until the cache is cleared, even after Static Assets recovers
            assert.equal(getCacheControl(HASHED_BUNDLE_PATH, status), 'no-store', String(status));
            assert.equal(getCacheControl('/version.json', status), 'no-store', String(status));
        }
    });
});
