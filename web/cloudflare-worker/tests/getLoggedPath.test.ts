/** Logs must not hold the parts of a path that can identify a person or a file. */
import assert from 'node:assert/strict';
import {describe, test} from 'node:test';

import getLoggedPath from '../src/getLoggedPath.ts';

describe('logged path', () => {
    test('keeps a path that has one segment', () => {
        // Given paths that name a product page or a build file at the root
        for (const path of ['/', '/inbox', '/main-0123456789abcdef.bundle.js']) {
            // When the path is prepared for a log
            // Then it is logged whole, because it is the same for every user
            assert.equal(getLoggedPath(path), path);
        }
    });

    test('replaces everything after the first segment', () => {
        // Given paths whose deeper segments hold an email address, a receipt or an attachment
        for (const [path, logged] of [
            ['/a/user@example.com', '/a/…'],
            ['/receipts/w_0123456789abcdef.jpg', '/receipts/…'],
            ['/chat-attachments/123/w_0123456789abcdef.pdf', '/chat-attachments/…'],
            ['/inbox/', '/inbox/…'],
        ] as const) {
            // When the path is prepared for a log
            // Then only the first segment remains
            assert.equal(getLoggedPath(path), logged);
        }
    });
});
