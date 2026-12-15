import type {ComposerRef} from '@components/Composer/types';

import ReportActionComposeFocusManager from '@libs/ReportActionComposeFocusManager';

import {isComposerTag, isSyncedComposerTag, syncComposerTags} from '@pages/inbox/report/composerTags/index.native';

import createMock from '../utils/createMock';

const MAIN_COMPOSER_TAG = 11;
const SIDE_PANEL_COMPOSER_TAG = 12;
const INLINE_FIELD_TAG = 13;

const mockTags = new Map<unknown, number>();
const mockSetOnUIThread = jest.fn();

jest.mock('@src/utils/findNodeHandle', () => ({
    __esModule: true,
    default: (node: unknown) => mockTags.get(node) ?? null,
}));

jest.mock('react-native-reanimated', () => ({
    makeMutable: (initialValue: unknown) => {
        let value = initialValue;
        return {
            get: () => value,
            set: (newValue: unknown) => {
                mockSetOnUIThread(newValue);
                value = newValue;
            },
        };
    },
}));

function createComposer(tag: number): ComposerRef {
    const composer = createMock<ComposerRef>({measure: jest.fn()});
    mockTags.set(composer, tag);
    return composer;
}

describe('composerTags', () => {
    beforeEach(() => {
        // The tags shared with the UI thread outlive a test, so each one starts from no composers at all
        mockTags.clear();
        ReportActionComposeFocusManager.composerRef.current = null;
        ReportActionComposeFocusManager.sidePanelComposerRef.current = null;
        syncComposerTags();
        mockSetOnUIThread.mockClear();
    });

    it('tells the report composers apart from other inputs on the JS thread', () => {
        // Given the report's composer and the side panel's, as the focus manager holds them
        ReportActionComposeFocusManager.composerRef.current = createComposer(MAIN_COMPOSER_TAG);
        ReportActionComposeFocusManager.sidePanelComposerRef.current = createComposer(SIDE_PANEL_COMPOSER_TAG);

        // When the keyboard names the input it opens for by its tag
        // Then only the composers' tags match, so an expense's inline field counts as another input
        expect(isComposerTag(MAIN_COMPOSER_TAG)).toBe(true);
        expect(isComposerTag(SIDE_PANEL_COMPOSER_TAG)).toBe(true);
        expect(isComposerTag(INLINE_FIELD_TAG)).toBe(false);
    });

    it('only knows a composer on the UI thread once its tag was shared', () => {
        // Given a composer the focus manager has just been given
        ReportActionComposeFocusManager.composerRef.current = createComposer(MAIN_COMPOSER_TAG);

        // When its tag hasn't been shared yet
        // Then the JS thread knows it, but the UI thread, which can't reach the ref, doesn't
        expect(isComposerTag(MAIN_COMPOSER_TAG)).toBe(true);
        expect(isSyncedComposerTag(MAIN_COMPOSER_TAG)).toBe(false);

        // When the tags are shared
        syncComposerTags();

        // Then the UI thread knows it too
        expect(isSyncedComposerTag(MAIN_COMPOSER_TAG)).toBe(true);
    });

    it('writes to the UI thread only when a tag changed', () => {
        // Given a composer whose tag was already shared
        ReportActionComposeFocusManager.composerRef.current = createComposer(MAIN_COMPOSER_TAG);
        syncComposerTags();
        mockSetOnUIThread.mockClear();

        // When the same composer is shared again, as a composer does whenever it's handed its ref
        syncComposerTags();
        syncComposerTags();

        // Then nothing is sent, because each write is work for the UI thread that changes nothing
        expect(mockSetOnUIThread).not.toHaveBeenCalled();

        // When another report's composer takes over
        ReportActionComposeFocusManager.composerRef.current = createComposer(SIDE_PANEL_COMPOSER_TAG);
        syncComposerTags();

        // Then the new tags are sent once
        expect(mockSetOnUIThread).toHaveBeenCalledTimes(1);
        expect(mockSetOnUIThread).toHaveBeenCalledWith([SIDE_PANEL_COMPOSER_TAG]);
    });
});
