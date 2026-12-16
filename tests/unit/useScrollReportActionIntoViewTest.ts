import {renderHook} from '@testing-library/react-native';

import type {ActionListRef} from '@pages/inbox/ActionListTypes';
import useScrollReportActionIntoView from '@pages/inbox/report/ReportActionsList/useScrollReportActionIntoView';
import useScrollToEditingReportAction from '@pages/inbox/report/useScrollToEditingReportAction';

import type {RefObject} from 'react';

import {getFakeReportAction} from '../utils/ReportTestUtils';

const mockScrollToIndex = jest.fn();
jest.mock('@hooks/useReportScrollManager', () => ({
    __esModule: true,
    default: () => ({scrollToIndex: mockScrollToIndex}),
}));
jest.mock('@pages/inbox/report/useScrollToEditingReportAction', () => jest.fn());

const frames: FrameRequestCallback[] = [];
jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
});

const actions = [getFakeReportAction(0), getFakeReportAction(1)];

function renderIntoViewHook(focusRequestedReportActionID?: string) {
    const listScrollToIndex = jest.fn();
    const listRef: RefObject<ActionListRef | null> = {current: {scrollToIndex: listScrollToIndex, scrollToOffset: jest.fn(), scrollToEnd: jest.fn()}};
    const reportActionIDToDisplayIndex = new Map(actions.map((action, index) => [action.reportActionID, index]));
    const utils = renderHook(
        (props: {focusRequestedReportActionID?: string}) =>
            useScrollReportActionIntoView({
                renderedVisibleReportActions: actions,
                reportActionIDToDisplayIndex,
                focusRequestedReportActionID: props.focusRequestedReportActionID,
                listRef,
            }),
        {initialProps: {focusRequestedReportActionID}},
    );
    const scrollToEditingIndex = jest.mocked(useScrollToEditingReportAction).mock.calls.at(-1)?.at(0)?.scrollToIndex;
    return {...utils, listScrollToIndex, scrollToEditingIndex};
}

describe('useScrollReportActionIntoView', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        frames.length = 0;
    });

    it('scrolls an edited row into view only when it is off screen', () => {
        // Given a list where only the second row is on screen
        const {result, scrollToEditingIndex} = renderIntoViewHook();
        result.current.current = new Set([1]);

        // When editing starts on the on-screen row and then on the off-screen row
        scrollToEditingIndex?.(1);
        scrollToEditingIndex?.(0);

        // Then only the off-screen row is scrolled to, because moving the list under a visible editor would only yank the user
        expect(mockScrollToIndex).toHaveBeenCalledTimes(1);
        expect(mockScrollToIndex).toHaveBeenCalledWith(0, {animated: false, viewPosition: 0.5});
    });

    it('does not scroll to a revealed row that is already on screen', () => {
        // Given a list where the first row is on screen
        const {result, rerender, listScrollToIndex} = renderIntoViewHook();
        result.current.current = new Set([0]);

        // When that row is revealed for focus
        rerender({focusRequestedReportActionID: actions.at(0)?.reportActionID});
        for (const frame of frames) {
            frame(0);
        }

        // Then the list stays put, because the row is already mounted and can take focus
        expect(listScrollToIndex).not.toHaveBeenCalled();
    });
});
