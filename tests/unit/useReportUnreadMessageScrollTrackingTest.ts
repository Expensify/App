import {act, renderHook} from '@testing-library/react-native';

import type Navigation from '@libs/Navigation/Navigation';

import useReportUnreadMessageScrollTracking from '@pages/inbox/report/useReportUnreadMessageScrollTracking';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';

import {useIsFocused} from '@react-navigation/native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof Navigation>('@react-navigation/native');
    return {
        ...actualNav,
        useIsFocused: jest.fn().mockImplementation(() => true),
    };
});

const reportID = '12345';
const onUnreadActionVisibleMockFn = jest.fn();
const emptyScrollEventMock = createMock<NativeSyntheticEvent<NativeScrollEvent>>({
    nativeEvent: {layoutMeasurement: {height: 0, width: 0}, contentSize: {width: 100, height: 100}, contentOffset: {x: 0, y: 0}},
});

describe('useReportUnreadMessageScrollTracking', () => {
    beforeEach(() => {
        jest.mocked(useIsFocused).mockReturnValue(true);
    });

    describe('on init and without any scrolling', () => {
        const onTrackScrollingMockFn = jest.fn();

        it('returns initial floatingMessage visibility and sets no state', () => {
            // Given
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: true,
                }),
            );

            // Then
            expect(result.current.isFloatingMessageCounterVisible).toBe(false);
            expect(onTrackScrollingMockFn).not.toHaveBeenCalled();
        });

        it('returns floatingMessage visibility that was set to a new value', () => {
            // Given
            const offsetRef = {current: 0};
            const {result, rerender} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: true,
                    hasNewerActions: false,
                    onTrackScrolling: onTrackScrollingMockFn,
                }),
            );

            // When
            act(() => {
                result.current.setIsFloatingMessageCounterVisible(true);
            });
            rerender({});

            // Then
            expect(result.current.isFloatingMessageCounterVisible).toBe(true);
            expect(onTrackScrollingMockFn).not.toHaveBeenCalled();
        });
    });

    describe('when scrolling', () => {
        const onTrackScrollingMockFn = jest.fn();

        it.each([false, true])('finishes a skipped read at the newest end without a divider when inverted is %s', (isInverted) => {
            // Given a focused chat without a divider and a read waiting for the user to scroll down
            const offsetRef = {current: CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD + 100};
            const onUnreadActionVisible = jest.fn();
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible,
                    onTrackScrolling: (event) => {
                        offsetRef.current = event.nativeEvent.contentOffset.y;
                    },
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted,
                }),
            );
            expect(onUnreadActionVisible).not.toHaveBeenCalled();

            // When the scroll handler reports that the newest messages have been reached
            act(() => result.current.trackVerticalScrolling(emptyScrollEventMock));

            // Then the existing callback can finish the skipped read in either list direction
            expect(onUnreadActionVisible).toHaveBeenCalledTimes(1);
        });

        describe.each([false, true])('without a visible divider when inverted is %s', (isInverted) => {
            it.each([
                {name: 'newer messages are not loaded', hasNewerActions: true},
                {name: 'another screen has focus', isFocused: false},
                {name: 'a real unread divider exists', unreadMarkerReportActionIndex: 5},
                {name: 'initial positioning is not finished', shouldDisablePillTracking: true},
                {name: 'the user is still reading older messages', offset: CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD},
                {name: 'there is no scroll event', hasScrollEvent: false},
            ])(
                'does not finish a skipped read when $name',
                ({hasNewerActions = false, isFocused = true, unreadMarkerReportActionIndex = -1, shouldDisablePillTracking = false, offset = 0, hasScrollEvent = true}) => {
                    // Given a chat that has not met every condition for completing a skipped read
                    jest.mocked(useIsFocused).mockReturnValue(isFocused);
                    const onUnreadActionVisible = jest.fn();
                    const {result} = renderHook(() =>
                        useReportUnreadMessageScrollTracking({
                            reportID,
                            currentVerticalScrollingOffsetRef: {current: offset},
                            onUnreadActionVisible,
                            onTrackScrolling: jest.fn(),
                            hasNewerActions,
                            unreadMarkerReportActionIndex,
                            isInverted,
                            shouldDisablePillTracking,
                        }),
                    );

                    // When scroll tracking runs before those conditions are met
                    act(() => result.current.trackVerticalScrolling(hasScrollEvent ? emptyScrollEventMock : undefined));

                    // Then it leaves the skipped read for the existing read logic to complete later
                    expect(onUnreadActionVisible).not.toHaveBeenCalled();
                },
            );
        });

        it('resumes pill tracking after initial positioning and hides it when returning to the newest messages', () => {
            // Given initial positioning keeps the pill hidden while the list reports its scroll position.
            const offsetRef = {current: CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD + 100};
            const onTrackScrolling = jest.fn();
            const {result, rerender} = renderHook(
                ({shouldDisablePillTracking}) =>
                    useReportUnreadMessageScrollTracking({
                        reportID,
                        currentVerticalScrollingOffsetRef: offsetRef,
                        onUnreadActionVisible: jest.fn(),
                        onTrackScrolling,
                        hasNewerActions: false,
                        unreadMarkerReportActionIndex: -1,
                        isInverted: false,
                        shouldDisablePillTracking,
                    }),
                {initialProps: {shouldDisablePillTracking: true}},
            );

            // When a scroll event arrives before positioning finishes.
            act(() => result.current.trackVerticalScrolling(emptyScrollEventMock));

            // Then the event is forwarded without exposing the latest-messages pill during positioning.
            expect(onTrackScrolling).toHaveBeenCalledWith(emptyScrollEventMock);
            expect(result.current.isFloatingMessageCounterVisible).toBe(false);

            // When positioning finishes and the user scrolls through older messages.
            rerender({shouldDisablePillTracking: false});
            act(() => result.current.trackVerticalScrolling(emptyScrollEventMock));

            // Then the pill offers a way back to the newest messages.
            expect(result.current.isFloatingMessageCounterVisible).toBe(true);

            // When the user reaches the newest messages.
            act(() => {
                offsetRef.current = 0;
                result.current.trackVerticalScrolling(emptyScrollEventMock);
            });

            // Then the pill disappears because there are no newer messages to load.
            expect(result.current.isFloatingMessageCounterVisible).toBe(false);
        });

        it.each([false, true])('defers unread viewability until initial positioning finishes when inverted is %s', (isInverted) => {
            // Given the list is still positioning an unread message outside its provisional viewport.
            const onUnreadActionVisible = jest.fn();
            const {result, rerender} = renderHook(
                ({shouldDisablePillTracking}) =>
                    useReportUnreadMessageScrollTracking({
                        reportID,
                        currentVerticalScrollingOffsetRef: {current: 0},
                        onUnreadActionVisible,
                        onTrackScrolling: jest.fn(),
                        hasNewerActions: false,
                        unreadMarkerReportActionIndex: 5,
                        isInverted,
                        shouldDisablePillTracking,
                    }),
                {initialProps: {shouldDisablePillTracking: true}},
            );

            // When provisional viewability arrives before initial positioning settles.
            act(() => {
                result.current.onViewableItemsChanged({viewableItems: [{index: isInverted ? 6 : 4, key: 'older-message', isViewable: true, item: {}}], changed: []});
            });

            // Then the unread pill does not flash over the covered list.
            expect(result.current.isFloatingMessageCounterVisible).toBe(false);
            expect(onUnreadActionVisible).not.toHaveBeenCalled();

            // When positioning finishes without another viewability event.
            rerender({shouldDisablePillTracking: false});

            // Then the saved viewport exposes the pill because the unread message is still outside it.
            expect(result.current.isFloatingMessageCounterVisible).toBe(true);

            // When another positioning pass brings the unread message into its covered viewport.
            rerender({shouldDisablePillTracking: true});
            act(() => {
                result.current.onViewableItemsChanged({viewableItems: [{index: 5, key: 'unread-message', isViewable: true, item: {}}], changed: []});
            });

            // Then the covered message does not complete read tracking.
            expect(onUnreadActionVisible).not.toHaveBeenCalled();

            // When that viewport becomes ready without another viewability event.
            rerender({shouldDisablePillTracking: false});

            // Then the latest saved viewport completes read tracking and hides the pill.
            expect(onUnreadActionVisible).toHaveBeenCalled();
            expect(result.current.isFloatingMessageCounterVisible).toBe(false);
        });

        it.each([false, true])('ignores viewability events behind another screen and resumes after refocus when inverted is %s', (isInverted) => {
            // Given the unread marker is outside the viewport and the pill is visible.
            const onUnreadActionVisible = jest.fn();
            const {result, rerender} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: {current: 0},
                    onUnreadActionVisible,
                    onTrackScrolling: jest.fn(),
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: 5,
                    isInverted,
                }),
            );
            act(() => {
                result.current.onViewableItemsChanged({viewableItems: [{index: isInverted ? 6 : 4, key: 'older-message', isViewable: true, item: {}, timestamp: 0}], changed: []});
            });
            expect(result.current.isFloatingMessageCounterVisible).toBe(true);

            // When another screen covers the chat and a background layout reports the unread marker as visible.
            jest.mocked(useIsFocused).mockReturnValue(false);
            rerender({});
            act(() => {
                result.current.onViewableItemsChanged({viewableItems: [{index: 5, key: 'unread-message', isViewable: true, item: {}, timestamp: 0}], changed: []});
            });

            // Then the hidden chat neither marks the message as read nor hides its pill.
            expect(onUnreadActionVisible).not.toHaveBeenCalled();
            expect(result.current.isFloatingMessageCounterVisible).toBe(true);

            // When the user returns and the unread message becomes visible in the chat.
            jest.mocked(useIsFocused).mockReturnValue(true);
            rerender({});
            act(() => {
                result.current.onViewableItemsChanged({viewableItems: [{index: 5, key: 'unread-message', isViewable: true, item: {}, timestamp: 0}], changed: []});
            });

            // Then read tracking resumes and the pill disappears.
            expect(onUnreadActionVisible).toHaveBeenCalledTimes(1);
            expect(result.current.isFloatingMessageCounterVisible).toBe(false);
        });

        it.each([false, true])('updates the pill when the unread marker moves into the unchanged viewport and inverted is %s', (isInverted) => {
            // Given the visible rows have not reached the unread marker.
            const onUnreadActionVisible = jest.fn();
            const visibleIndex = isInverted ? 6 : 4;
            const {result, rerender} = renderHook(
                ({unreadMarkerReportActionIndex}) =>
                    useReportUnreadMessageScrollTracking({
                        reportID,
                        currentVerticalScrollingOffsetRef: {current: 0},
                        onUnreadActionVisible,
                        onTrackScrolling: jest.fn(),
                        hasNewerActions: false,
                        unreadMarkerReportActionIndex,
                        isInverted,
                    }),
                {initialProps: {unreadMarkerReportActionIndex: 5}},
            );
            act(() => {
                result.current.onViewableItemsChanged({viewableItems: [{index: visibleIndex, key: 'visible-message', isViewable: true, item: {}, timestamp: 0}], changed: []});
            });
            expect(result.current.isFloatingMessageCounterVisible).toBe(true);
            expect(onUnreadActionVisible).not.toHaveBeenCalled();

            // When the unread marker changes without another viewability event from the list.
            rerender({unreadMarkerReportActionIndex: visibleIndex});

            // Then the stored viewport completes read tracking and hides the pill.
            expect(onUnreadActionVisible).toHaveBeenCalledTimes(1);
            expect(result.current.isFloatingMessageCounterVisible).toBe(false);
        });

        it('returns floatingMessage visibility as true when scrolling outside of threshold', () => {
            // Given
            const offsetRef = {current: 0};
            const {result, rerender} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    isInverted: true,
                    unreadMarkerReportActionIndex: -1,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                }),
            );

            // When
            act(() => {
                offsetRef.current = CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD + 100;
                result.current.trackVerticalScrolling(emptyScrollEventMock);
            });
            rerender({});

            // Then
            expect(result.current.isFloatingMessageCounterVisible).toBe(true);
            expect(onTrackScrollingMockFn).toHaveBeenCalledWith(emptyScrollEventMock);
        });

        it('returns floatingMessage visibility as true when the unread message is not visible in the view port', () => {
            // Given
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    isInverted: true,
                    unreadMarkerReportActionIndex: 1,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                }),
            );

            // When
            act(() => {
                result.current.onViewableItemsChanged({viewableItems: [{index: 1, key: 'reportActions_1', isViewable: true, item: {}, timestamp: 0}], changed: []});
            });

            expect(result.current.isFloatingMessageCounterVisible).toBe(false);

            // When
            act(() => {
                result.current.onViewableItemsChanged({viewableItems: [{index: 2, key: 'reportActions_2', isViewable: true, item: {}, timestamp: 0}], changed: []});
            });

            // Then
            expect(result.current.isFloatingMessageCounterVisible).toBe(true);
            expect(onTrackScrollingMockFn).toHaveBeenCalledWith(emptyScrollEventMock);
        });

        it('returns floatingMessage visibility as false when scrolling inside the threshold', () => {
            // Given
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: true,
                    hasNewerActions: false,
                    onTrackScrolling: onTrackScrollingMockFn,
                }),
            );

            // When
            act(() => {
                offsetRef.current = CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD - 100;
                result.current.trackVerticalScrolling(emptyScrollEventMock);
            });

            // Then
            expect(result.current.isFloatingMessageCounterVisible).toBe(false);
            expect(onTrackScrollingMockFn).toHaveBeenCalledWith(emptyScrollEventMock);
        });

        it('returns floatingMessage visibility as false when unread message is visible', () => {
            // Given
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    unreadMarkerReportActionIndex: 1,
                    isInverted: true,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                }),
            );

            // When
            act(() => {
                result.current.onViewableItemsChanged({viewableItems: [{index: 2, key: 'reportActions_2', isViewable: true, item: {}, timestamp: 0}], changed: []});
            });
            expect(result.current.isFloatingMessageCounterVisible).toBe(true);

            act(() => {
                result.current.onViewableItemsChanged({viewableItems: [{index: 1, key: 'reportActions_1', isViewable: true, item: {}, timestamp: 0}], changed: []});
            });

            // Then
            expect(result.current.isFloatingMessageCounterVisible).toBe(false);
            expect(onTrackScrollingMockFn).toHaveBeenCalledWith(emptyScrollEventMock);
        });

        it('calls onUnreadActionVisible when scrolling to an extent the unread message is visible', () => {
            // Given
            const offsetRef = {current: 0};
            const onUnreadActionVisibleLocalMockFn = jest.fn();
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleLocalMockFn,
                    unreadMarkerReportActionIndex: 1,
                    isInverted: true,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                }),
            );

            // When
            act(() => {
                // if unread action is not visible, the floating button will be visible
                result.current.onViewableItemsChanged({viewableItems: [{index: 2, key: 'reportActions_2', isViewable: true, item: {}, timestamp: 0}], changed: []});
            });

            expect(result.current.isFloatingMessageCounterVisible).toBe(true);
            expect(onUnreadActionVisibleLocalMockFn).toHaveBeenCalledTimes(0);

            act(() => {
                // scrolling so that the unread action is visible, should notify the consumer
                result.current.onViewableItemsChanged({viewableItems: [{index: 1, key: 'reportActions_1', isViewable: true, item: {}, timestamp: 0}], changed: []});
            });

            // Then
            expect(onUnreadActionVisibleLocalMockFn).toHaveBeenCalledTimes(1);
            expect(result.current.isFloatingMessageCounterVisible).toBe(false);
        });

        it('tracks an unread marker in a chronological list', () => {
            // Given a chronological list whose unread marker sits below the visible rows.
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    unreadMarkerReportActionIndex: 5,
                    isInverted: false,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                }),
            );

            // When only older rows are visible.
            act(() => {
                result.current.onViewableItemsChanged({viewableItems: [{index: 3, key: 'reportActions_3', isViewable: true, item: {}, timestamp: 0}], changed: []});
            });

            // Then the pill offers a way to the unread message, which has a higher index in this order.
            expect(result.current.isFloatingMessageCounterVisible).toBe(true);

            // When the unread message becomes visible.
            act(() => {
                result.current.onViewableItemsChanged({viewableItems: [{index: 5, key: 'reportActions_5', isViewable: true, item: {}, timestamp: 0}], changed: []});
            });

            // Then the pill hides and the message counts as read.
            expect(result.current.isFloatingMessageCounterVisible).toBe(false);
            expect(onUnreadActionVisibleMockFn).toHaveBeenCalled();
        });
    });

    describe('latest messages pill in a read chat', () => {
        const onTrackScrollingMockFn = jest.fn();
        const shortHistoryScrollOffset = 600;

        const renderReadChatHook = (offsetRef: {current: number}, unreadMarkerReportActionIndex = -1) =>
            renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex,
                    isInverted: true,
                }),
            );

        it('shows the pill when a short history is scrolled up past the visible threshold', () => {
            const offsetRef = {current: 0};
            const {result} = renderReadChatHook(offsetRef);

            act(() => {
                offsetRef.current = shortHistoryScrollOffset;
                result.current.trackVerticalScrolling(emptyScrollEventMock);
            });

            expect(result.current.isFloatingMessageCounterVisible).toBe(true);
        });

        it('keeps the pill visible across consecutive scroll events at the same offset', () => {
            const offsetRef = {current: 0};
            const {result} = renderReadChatHook(offsetRef);
            const visibilityPerScrollEvent: boolean[] = [];

            for (let i = 0; i < 4; i++) {
                act(() => {
                    offsetRef.current = shortHistoryScrollOffset;
                    result.current.trackVerticalScrolling(emptyScrollEventMock);
                });
                visibilityPerScrollEvent.push(result.current.isFloatingMessageCounterVisible);
            }

            expect(visibilityPerScrollEvent).toEqual([true, true, true, true]);
        });

        it('does not show the pill while still near the newest message', () => {
            const offsetRef = {current: 0};
            const {result} = renderReadChatHook(offsetRef);

            act(() => {
                offsetRef.current = 100;
                result.current.trackVerticalScrolling(emptyScrollEventMock);
            });

            expect(result.current.isFloatingMessageCounterVisible).toBe(false);
        });

        it('does not show the pill based on scroll distance in a non-inverted expense report', async () => {
            // Given an expense report with no unread marker
            const expenseReportID = '12346';
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {reportID: expenseReportID, type: CONST.REPORT.TYPE.EXPENSE});
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID: expenseReportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: false,
                }),
            );

            // When the user scrolls away from the latest messages
            act(() => {
                offsetRef.current = shortHistoryScrollOffset;
                result.current.trackVerticalScrolling(emptyScrollEventMock);
            });

            // Then distance alone does not show the Latest messages pill
            expect(result.current.isFloatingMessageCounterVisible).toBe(false);
        });

        it('does not show the pill from the scroll offset when the chat has an unread marker', () => {
            const offsetRef = {current: 0};
            const {result} = renderReadChatHook(offsetRef, 1);

            act(() => {
                offsetRef.current = shortHistoryScrollOffset;
                result.current.trackVerticalScrolling(emptyScrollEventMock);
            });

            expect(result.current.isFloatingMessageCounterVisible).toBe(false);
        });
    });

    describe('action badge viewport tracking', () => {
        const onTrackScrollingMockFn = jest.fn();

        it('returns isActionBadgeAboveViewport as false initially', () => {
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: true,
                    actionBadgeTargetIndex: -1,
                }),
            );

            expect(result.current.isActionBadgeAboveViewport).toBe(false);
        });

        it('returns isActionBadgeAboveViewport as true when action badge target is above the viewport in inverted list', () => {
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: true,
                    actionBadgeTargetIndex: 5,
                }),
            );

            // When viewable items are at indexes 0-3, the target at index 5 is above the viewport (higher index = above in inverted list)
            act(() => {
                result.current.onViewableItemsChanged({
                    viewableItems: [
                        {index: 0, key: 'reportActions_0', isViewable: true, item: {}, timestamp: 0},
                        {index: 1, key: 'reportActions_1', isViewable: true, item: {}, timestamp: 0},
                        {index: 2, key: 'reportActions_2', isViewable: true, item: {}, timestamp: 0},
                        {index: 3, key: 'reportActions_3', isViewable: true, item: {}, timestamp: 0},
                    ],
                    changed: [],
                });
            });

            expect(result.current.isActionBadgeAboveViewport).toBe(true);
        });

        it('returns isActionBadgeAboveViewport as true for a lower index above a chronological viewport', () => {
            // Given a chronological list, where older rows have lower indexes, and a badge target at index 1.
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: false,
                    actionBadgeTargetIndex: 1,
                }),
            );

            // When the viewport starts at index 3.
            act(() => {
                result.current.onViewableItemsChanged({viewableItems: [{index: 3, key: 'reportActions_3', isViewable: true, item: {}, timestamp: 0}], changed: []});
            });

            // Then the badge target is above the viewport.
            expect(result.current.isActionBadgeAboveViewport).toBe(true);
        });

        it('returns isActionBadgeAboveViewport as false when action badge target is visible in viewport', () => {
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: true,
                    actionBadgeTargetIndex: 2,
                }),
            );

            // When viewable items include index 2, the target is visible
            act(() => {
                result.current.onViewableItemsChanged({
                    viewableItems: [
                        {index: 1, key: 'reportActions_1', isViewable: true, item: {}, timestamp: 0},
                        {index: 2, key: 'reportActions_2', isViewable: true, item: {}, timestamp: 0},
                        {index: 3, key: 'reportActions_3', isViewable: true, item: {}, timestamp: 0},
                    ],
                    changed: [],
                });
            });

            expect(result.current.isActionBadgeAboveViewport).toBe(false);
        });

        it('returns isActionBadgeAboveViewport as false when there is no action badge target', () => {
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: true,
                    actionBadgeTargetIndex: -1,
                }),
            );

            act(() => {
                result.current.onViewableItemsChanged({
                    viewableItems: [{index: 0, key: 'reportActions_0', isViewable: true, item: {}, timestamp: 0}],
                    changed: [],
                });
            });

            expect(result.current.isActionBadgeAboveViewport).toBe(false);
        });

        it('preserves isActionBadgeAboveViewport when viewable items are briefly empty (FlashList scroll animation)', () => {
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: true,
                    actionBadgeTargetIndex: 5,
                }),
            );

            // First, make the badge visible above viewport
            act(() => {
                result.current.onViewableItemsChanged({
                    viewableItems: [{index: 0, key: 'reportActions_0', isViewable: true, item: {}, timestamp: 0}],
                    changed: [],
                });
            });
            expect(result.current.isActionBadgeAboveViewport).toBe(true);

            // When viewable items are briefly empty (FlashList internal behavior during scroll), state should be preserved
            act(() => {
                result.current.onViewableItemsChanged({viewableItems: [], changed: []});
            });
            expect(result.current.isActionBadgeAboveViewport).toBe(true);
        });

        it('recalculates action badge visibility when actionBadgeTargetIndex changes', () => {
            const offsetRef = {current: 0};
            let actionBadgeTargetIndex = -1;
            const {result, rerender} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: true,
                    actionBadgeTargetIndex,
                }),
            );

            // Set up viewable items first
            act(() => {
                result.current.onViewableItemsChanged({
                    viewableItems: [
                        {index: 0, key: 'reportActions_0', isViewable: true, item: {}, timestamp: 0},
                        {index: 1, key: 'reportActions_1', isViewable: true, item: {}, timestamp: 0},
                    ],
                    changed: [],
                });
            });
            expect(result.current.isActionBadgeAboveViewport).toBe(false);

            // Now set the target to an index above the viewport
            actionBadgeTargetIndex = 5;
            rerender({});

            expect(result.current.isActionBadgeAboveViewport).toBe(true);
        });

        it('returns isActionBadgeBelowViewport as true when action badge target is below the viewport in inverted list', () => {
            // Given an inverted list whose action badge target is at index 1
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: true,
                    actionBadgeTargetIndex: 1,
                }),
            );

            // When the user has scrolled up so only indexes 3 to 5 are visible
            act(() => {
                result.current.onViewableItemsChanged({
                    viewableItems: [
                        {index: 3, key: 'reportActions_3', isViewable: true, item: {}, timestamp: 0},
                        {index: 4, key: 'reportActions_4', isViewable: true, item: {}, timestamp: 0},
                        {index: 5, key: 'reportActions_5', isViewable: true, item: {}, timestamp: 0},
                    ],
                    changed: [],
                });
            });

            // Then the target is below the viewport, because lower indexes are newer messages at the bottom of an inverted list
            expect(result.current.isActionBadgeBelowViewport).toBe(true);
            expect(result.current.isActionBadgeAboveViewport).toBe(false);
        });

        it('returns both direction flags as false when action badge target is visible in viewport', () => {
            // Given an inverted list whose action badge target is at index 2
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: true,
                    actionBadgeTargetIndex: 2,
                }),
            );

            // When the visible indexes include the target
            act(() => {
                result.current.onViewableItemsChanged({
                    viewableItems: [
                        {index: 1, key: 'reportActions_1', isViewable: true, item: {}, timestamp: 0},
                        {index: 2, key: 'reportActions_2', isViewable: true, item: {}, timestamp: 0},
                        {index: 3, key: 'reportActions_3', isViewable: true, item: {}, timestamp: 0},
                    ],
                    changed: [],
                });
            });

            // Then neither flag is set, because the pill only shows while the target is out of view
            expect(result.current.isActionBadgeBelowViewport).toBe(false);
            expect(result.current.isActionBadgeAboveViewport).toBe(false);
        });

        it('returns isActionBadgeBelowViewport as true for a higher index when the list is not inverted', () => {
            // Given a non-inverted list whose action badge target is at index 9
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: false,
                    actionBadgeTargetIndex: 9,
                }),
            );

            // When only indexes 3 and 4 are visible
            act(() => {
                result.current.onViewableItemsChanged({
                    viewableItems: [
                        {index: 3, key: 'reportActions_3', isViewable: true, item: {}, timestamp: 0},
                        {index: 4, key: 'reportActions_4', isViewable: true, item: {}, timestamp: 0},
                    ],
                    changed: [],
                });
            });

            // Then the target is below the viewport, because higher indexes are further down in a non-inverted list
            expect(result.current.isActionBadgeBelowViewport).toBe(true);
            expect(result.current.isActionBadgeAboveViewport).toBe(false);
        });

        it('returns isActionBadgeAboveViewport as true for a lower index when the list is not inverted', () => {
            // Given a non-inverted list whose action badge target is at index 1
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: false,
                    actionBadgeTargetIndex: 1,
                }),
            );

            // When only indexes 3 and 4 are visible
            act(() => {
                result.current.onViewableItemsChanged({
                    viewableItems: [
                        {index: 3, key: 'reportActions_3', isViewable: true, item: {}, timestamp: 0},
                        {index: 4, key: 'reportActions_4', isViewable: true, item: {}, timestamp: 0},
                    ],
                    changed: [],
                });
            });

            // Then the target is above the viewport, because lower indexes are further up in a non-inverted list
            expect(result.current.isActionBadgeBelowViewport).toBe(false);
            expect(result.current.isActionBadgeAboveViewport).toBe(true);
        });

        it('switches the badge direction from above to below when the user scrolls past the target', () => {
            // Given an inverted list whose action badge target at index 5 is above the viewport
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted: true,
                    actionBadgeTargetIndex: 5,
                }),
            );
            act(() => {
                result.current.onViewableItemsChanged({
                    viewableItems: [{index: 0, key: 'reportActions_0', isViewable: true, item: {}, timestamp: 0}],
                    changed: [],
                });
            });
            expect(result.current.isActionBadgeAboveViewport).toBe(true);

            // When the user scrolls further up so only older messages are visible
            act(() => {
                result.current.onViewableItemsChanged({
                    viewableItems: [{index: 8, key: 'reportActions_8', isViewable: true, item: {}, timestamp: 0}],
                    changed: [],
                });
            });

            // Then the pill flips to point down, because the target is now between the viewport and the newest message
            expect(result.current.isActionBadgeBelowViewport).toBe(true);
            expect(result.current.isActionBadgeAboveViewport).toBe(false);
        });

        it.each([true, false])('keeps the action badge hidden despite stale viewable items when inverted is %s', (isInverted) => {
            // Given a live range containing the target in either list order.
            const offsetRef = {current: 0};
            const {result} = renderHook(() =>
                useReportUnreadMessageScrollTracking({
                    reportID,
                    currentVerticalScrollingOffsetRef: offsetRef,
                    onUnreadActionVisible: onUnreadActionVisibleMockFn,
                    onTrackScrolling: onTrackScrollingMockFn,
                    hasNewerActions: false,
                    unreadMarkerReportActionIndex: -1,
                    isInverted,
                    actionBadgeTargetIndex: 3,
                    getVisibleIndexRange: () => ({startIndex: 2, endIndex: 4}),
                }),
            );

            // When the stale snapshot places the target above the viewport.
            act(() => {
                result.current.onViewableItemsChanged({
                    viewableItems: [
                        {index: isInverted ? 0 : 4, key: 'first', isViewable: true, item: {}, timestamp: 0},
                        {index: isInverted ? 1 : 5, key: 'middle', isViewable: true, item: {}, timestamp: 0},
                        {index: isInverted ? 2 : 6, key: 'last', isViewable: true, item: {}, timestamp: 0},
                    ],
                    changed: [],
                });
            });

            // Then the live range wins and the pill does not flash
            expect(result.current.isActionBadgeAboveViewport).toBe(false);
        });
    });
});
