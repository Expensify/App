/** A failed file response must not be cached, or the browser keeps the failure after Static Assets recovers. */
import assert from 'node:assert/strict';
import {describe, test} from 'node:test';

import getCacheControl from '../src/getCacheControl.ts';

const HASHED_BUNDLE_PATH = '/main-0123456789abcdef.bundle.js';

describe('file response Cache-Control', () => {
    test('caches a successful content-hashed file for a year', () => {
        // Given the two hashed naming schemes the web build emits
        for (const path of [HASHED_BUNDLE_PATH, '/main.0123456789.css']) {
            // When Static Assets serves the file successfully
            // Then it is immutable, because a new build always produces a new file name
            assert.equal(getCacheControl(path, 200), 'public, max-age=31536000, immutable', path);
        }
    });

    test('keeps the existing header of a file without a content hash or of a redirect', () => {
        // Given a file that keeps its name across builds, and a redirect from a hashed path
        // When Static Assets answers them
        // Then their own header stays, so neither is pinned in the browser for a year
        assert.equal(getCacheControl('/version.json', 200), undefined);
        assert.equal(getCacheControl(HASHED_BUNDLE_PATH, 307), undefined);
    });

    test('never caches an error, even for a content-hashed file', () => {
        // Given Static Assets failing for a startup bundle, as in Expensify/App#109345
        for (const status of [500, 503]) {
            // When the Worker passes that error to the browser
            // Then the browser does not store it, so a reload fetches the file again once Static Assets recovers
            assert.equal(getCacheControl(HASHED_BUNDLE_PATH, status), 'no-store', String(status));
            assert.equal(getCacheControl('/version.json', status), 'no-store', String(status));
        }
    });
});
