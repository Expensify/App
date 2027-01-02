import {render} from '@testing-library/react-native';

import EmojiPickerButton from '@components/EmojiPicker/EmojiPickerButton';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import Accessibility from '@libs/Accessibility';
import DomUtils from '@libs/DomUtils';
import focusComposerWithDelay from '@libs/focusComposerWithDelay';
import navigationRef from '@libs/Navigation/navigationRef';

import ComposerEmojiPicker from '@pages/inbox/report/ReportActionCompose/ComposerEmojiPicker';

import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

/**
 * Measure the picker dismissal callback and the separate wait for keyboard focus on wide web.
 */
import {performance} from 'node:perf_hooks';
import {createElement} from 'react';
import {measureFunction} from 'reassure';

import createMock from '../utils/createMock';

const RUNS = 10;
const WARMUP_RUNS = 2;
const mockFocus = jest.fn();

jest.mock('@components/EmojiPicker/EmojiPickerButton', () => jest.fn(() => null));
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@libs/canFocusInputOnScreenFocus', () => jest.fn(() => true));
jest.mock('@pages/inbox/report/ReportActionCompose/ComposerContext', () => ({
    useComposerState: () => ({reportID: '1'}),
    useComposerMeta: () => ({composerRef: {current: {focus: mockFocus}}}),
    useComposerSendState: () => ({isBlockedFromConcierge: false}),
}));

test('[ComposerEmojiPicker] dispatch focus restoration after dismissal on wide web', async () => {
    // Given a dismissed picker with the same chat active and no other input focused
    const input = document.createElement('textarea');
    document.body.appendChild(input);
    mockFocus.mockImplementation(focusComposerWithDelay(input));
    jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ResponsiveLayoutResult>({isInLandscapeMode: false, shouldUseNarrowLayout: false}));
    jest.spyOn(Accessibility, 'isScreenReaderEnabledSync').mockReturnValue(false);
    jest.spyOn(DomUtils, 'getActiveElement').mockImplementation(() => document.activeElement);
    jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
    jest.spyOn(navigationRef, 'getRootState').mockReturnValue(createMock<NavigationState>({index: 0, routes: [{name: SCREENS.REPORT, params: {reportID: '1'}}]}));

    try {
        render(createElement(ComposerEmojiPicker));
        const restoreFocus = jest.mocked(EmojiPickerButton).mock.lastCall?.[0].onModalHide;
        if (!restoreFocus) {
            throw new Error('The emoji picker did not register a dismissal callback');
        }

        // When the picker closes, measureFunction times only the synchronous callback.
        // Wait for the actual focus event between runs so the keyboard delay is included separately.
        const focusTimes: number[] = [];
        let start = 0;
        let focused = Promise.withResolvers<void>();
        input.onfocus = () => {
            focusTimes.push(performance.now() - start);
            focused.resolve();
        };

        await measureFunction(
            () => {
                start = performance.now();
                restoreFocus();
            },
            {
                runs: RUNS,
                warmupRuns: WARMUP_RUNS,
                removeOutliers: false,
                beforeEach: () => {
                    input.blur();
                    focused = Promise.withResolvers<void>();
                },
                afterEach: async () => {
                    await focused.promise;
                    expect(document.activeElement).toBe(input);
                },
            },
        );

        // Then every dismissal returned focus and the reported samples exclude the warm-ups
        expect(focusTimes).toHaveLength(RUNS + WARMUP_RUNS);
        process.stdout.write(`Composer focus latency (ms) ${JSON.stringify(focusTimes.slice(WARMUP_RUNS))}\n`);
    } finally {
        input.remove();
        jest.restoreAllMocks();
    }
});
