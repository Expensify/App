import type {ScrollWithKeyboard, ScrollWithKeyboardOptions} from '@hooks/useKeyboardDrivenScroll/types';

import fs from 'fs';
import path from 'path';

type ScrollToMultilineInput = (scrollWithKeyboard: ScrollWithKeyboard, shouldScrollToMultilineInput: boolean, inputTopOffset: number, options?: ScrollWithKeyboardOptions) => void;

const HELPER_DIR = path.resolve(__dirname, '../../../../../src/pages/settings/Agents/scrollToMultilineInput');

/** Jest resolves iOS files only, so this picks the file the way Metro and the web bundler do for the platform. */
function requireHelperFor(platform: 'ios' | 'android' | 'web'): ScrollToMultilineInput {
    const candidates = platform === 'web' ? ['index.web.ts', 'index.ts'] : [`index.${platform}.ts`, 'index.native.ts', 'index.ts'];
    const file = candidates.find((candidate) => fs.existsSync(path.join(HELPER_DIR, candidate))) ?? 'index.ts';
    return jest.requireActual<{default: ScrollToMultilineInput}>(path.join(HELPER_DIR, file)).default;
}

describe('scrollToMultilineInput', () => {
    it.each(['ios', 'android'] as const)('scrolls with the keyboard on %s so the button below the prompt stays visible', (platform) => {
        // Given the agent prompt helper as the native app bundles it for this platform
        const scrollToMultilineInput = requireHelperFor(platform);
        const scrollWithKeyboard = jest.fn();

        // When the prompt is focused in the scrollable layout
        scrollToMultilineInput(scrollWithKeyboard, true, 120);

        // Then the form scrolls with the keyboard; the scroll stops at the end of the content, so Create agent / Save below the prompt is revealed too
        expect(scrollWithKeyboard).toHaveBeenCalledWith(120, undefined);
    });

    it.each(['ios', 'android'] as const)('passes the scroll options through on %s', (platform) => {
        // Given the helper for this platform
        const scrollToMultilineInput = requireHelperFor(platform);
        const scrollWithKeyboard = jest.fn();

        // When a caller scrolls while the user types, after the user may have dragged the page
        scrollToMultilineInput(scrollWithKeyboard, true, 120, {shouldIgnoreEarlierDrag: true});

        // Then the drag option reaches the keyboard scroll, otherwise the earlier drag would cancel it
        expect(scrollWithKeyboard).toHaveBeenCalledWith(120, {shouldIgnoreEarlierDrag: true});
    });

    it.each(['ios', 'android'] as const)('does not scroll on %s when the layout is not scrollable', (platform) => {
        // Given the helper for this platform
        const scrollToMultilineInput = requireHelperFor(platform);
        const scrollWithKeyboard = jest.fn();

        // When the page doesn't use the scrollable layout
        scrollToMultilineInput(scrollWithKeyboard, false, 120);

        // Then there is nothing to scroll
        expect(scrollWithKeyboard).not.toHaveBeenCalled();
    });

    it('does not scroll on web, which keeps its current behavior', () => {
        // Given the web helper
        const scrollToMultilineInput = requireHelperFor('web');
        const scrollWithKeyboard = jest.fn();

        // When the prompt is focused
        scrollToMultilineInput(scrollWithKeyboard, true, 120);

        // Then web is unchanged by this fix
        expect(scrollWithKeyboard).not.toHaveBeenCalled();
    });
});
