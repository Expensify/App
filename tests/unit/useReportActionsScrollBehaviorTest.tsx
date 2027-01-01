import {act, renderHook} from '@testing-library/react-native';

import useReportActionsScrollBehavior from '@hooks/useReportActionsScrollBehavior';

import type Navigation from '@libs/Navigation/Navigation';

import {ActionListContext} from '@pages/inbox/ActionListContext';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import type {ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';
import {makeMutable} from 'react-native-reanimated';

import {getFakeReportAction} from '../utils/ReportTestUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const REPORT_ID = '1';
const LINKED_ACTION_ID = '777';
const UNREAD_ACTION_ID = '888';
const UNREAD_SUMMARY_ACTION_ID = '999';
const NEWEST_CREATED = '2023-09-12 16:27:35.124';

// Run animation frames synchronously so the autoscroll callbacks settle within the test.
jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback) => {
    callback(0);
    return 0;
});

// --- useReportScrollManager ---
const mockScrollToBottom = jest.fn();
const mockScrollToIndex = jest.fn();
jest.mock('@hooks/useReportScrollManager', () => ({
    __esModule: true,
    default: () => ({
        scrollToBottom: mockScrollToBottom,
        scrollToIndex: mockScrollToIndex,
        scrollToEnd: jest.fn(),
        scrollToOffset: jest.fn(),
    }),
}));

// --- useReportUnreadMessageScrollTracking ---
const mockSetIsFloatingMessageCounterVisible = jest.fn();
const mockSetIsActionBadgeAboveViewport = jest.fn();
const mockSetIsActionBadgeBelowViewport = jest.fn();
const mockTrackVerticalScrolling = jest.fn();
const mockOnViewableItemsChanged = jest.fn();
let mockIsFloatingMessageCounterVisible = false;
let mockIsActionBadgeAboveViewport = false;
let mockIsActionBadgeBelowViewport = false;
let mockShouldDisablePillTracking: boolean | undefined;
let mockHasMessages: boolean | undefined;
jest.mock('@pages/inbox/report/useReportUnreadMessageScrollTracking', () => ({
    __esModule: true,
    default: ({shouldDisablePillTracking, hasMessages}: {shouldDisablePillTracking?: boolean; hasMessages?: boolean}) => {
        mockShouldDisablePillTracking = shouldDisablePillTracking;
        mockHasMessages = hasMessages;
        return {
            isFloatingMessageCounterVisible: mockIsFloatingMessageCounterVisible,
            setIsFloatingMessageCounterVisible: mockSetIsFloatingMessageCounterVisible,
            isActionBadgeAboveViewport: mockIsActionBadgeAboveViewport,
            setIsActionBadgeAboveViewport: mockSetIsActionBadgeAboveViewport,
            isActionBadgeBelowViewport: mockIsActionBadgeBelowViewport,
            setIsActionBadgeBelowViewport: mockSetIsActionBadgeBelowViewport,
            trackVerticalScrolling: mockTrackVerticalScrolling,
            onViewableItemsChanged: mockOnViewableItemsChanged,
        };
    },
}));

// --- useReportActionsNewActionLiveTail ---
const mockFlushPendingScrollToBottom = jest.fn();
const mockJumpToNewestMessages = jest.fn();
jest.mock('@pages/inbox/report/useReportActionsNewActionLiveTail', () => ({
    __esModule: true,
    default: () => ({
        flushPendingScrollToBottom: mockFlushPendingScrollToBottom,
        jumpToNewestMessages: mockJumpToNewestMessages,
    }),
}));

// --- useIsKeyboardOpenForOtherInput ---
let mockIsKeyboardOpenForOtherInput = false;
jest.mock('@pages/inbox/report/useIsKeyboardOpenForOtherInput', () => ({
    __esModule: true,
    default: () => mockIsKeyboardOpenForOtherInput,
}));

// --- useScrollToEndOnNewMessageReceived ---
jest.mock('@hooks/useScrollToEndOnNewMessageReceived', () => ({
    __esModule: true,
    default: jest.fn(),
}));

// --- TransitionTracker ---
const mockTransitionCallbacks: Array<() => void> = [];
const mockCancelTransition = jest.fn();
jest.mock('@libs/Navigation/TransitionTracker', () => ({
    __esModule: true,
    default: {
        runAfterTransitions: jest.fn(({callback}: {callback: () => void}) => {
            mockTransitionCallbacks.push(callback);
            return {cancel: mockCancelTransition};
        }),
    },
}));

// --- Navigation ---
const mockNavigate = jest.fn();
const mockSetParams = jest.fn();
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: (...args: unknown[]) => {
            mockNavigate(...args);
        },
        setParams: (...args: unknown[]) => {
            mockSetParams(...args);
        },
    },
}));

// --- react-navigation route ---
let mockRouteParams: {reportActionID?: string; backTo?: string; shouldScrollToLatest?: string} = {};
jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof Navigation>('@react-navigation/native');
    return {
        ...actualNav,
        useRoute: () => ({params: mockRouteParams}),
    };
});

// --- ReportActionsUtils ---
let mockIsTransactionThread = false;
let mockIsSentMoneyReportAction = false;
let mockIsReportPreviewAction = false;
jest.mock('@libs/ReportActionsUtils', () => ({
    __esModule: true,
    isTransactionThread: () => mockIsTransactionThread,
    isSentMoneyReportAction: () => mockIsSentMoneyReportAction,
    isReportPreviewAction: () => mockIsReportPreviewAction,
    isCreatedAction: (reportAction?: ReportAction) => reportAction?.actionName === jest.requireActual<{default: typeof CONST}>('@src/CONST').default.REPORT.ACTIONS.TYPE.CREATED,
    // This suite never builds a deleted report preview, so the real function reduces to the action's own errors.
    getVisibleReportActionErrors: (reportAction?: ReportAction) => reportAction?.errors ?? {},
}));

// --- ReportUtils ---
let mockIsMoneyRequestReport = false;
let mockLastVisibleActionCreated: string | undefined = NEWEST_CREATED;
const mockInvoiceType = CONST.REPORT.TYPE.INVOICE;
jest.mock('@libs/ReportUtils', () => ({
    __esModule: true,
    isMoneyRequestReport: () => mockIsMoneyRequestReport,
    getReportLastVisibleActionCreated: () => mockLastVisibleActionCreated,
    isInvoiceReport: (report?: Report) => report?.type === mockInvoiceType,
}));

// --- Browser ---
let mockIsSafari = false;
jest.mock('@libs/Browser', () => ({
    __esModule: true,
    isSafari: () => mockIsSafari,
}));

type ScrollParams = Parameters<typeof useReportActionsScrollBehavior>[0];

const mockMarkNewestActionAsRead = jest.fn();
const mockCompleteSkippedMarkAsRead = jest.fn();
const mockJumpToNewestActions = jest.fn();
const mockScrollOffsetRef = {current: 0};

function makeAction(reportActionID: string, overrides: Partial<ReportAction> = {}): ReportAction {
    return getFakeReportAction(Number(reportActionID), {
        reportActionID,
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        created: NEWEST_CREATED,
        ...overrides,
    });
}

function buildParams(overrides: Partial<ScrollParams> = {}): ScrollParams {
    return {
        reportID: REPORT_ID,
        transactionThreadReport: undefined,
        sortedVisibleReportActions: [makeAction('1')],
        renderedVisibleReportActions: [makeAction('1')],
        keyExtractor: (item: ReportAction) => item.reportActionID,
        hasScrolledOverThreshold: false,
        markNewestActionAsRead: mockMarkNewestActionAsRead,
        completeSkippedMarkAsRead: mockCompleteSkippedMarkAsRead,
        unreadMarkerReportActionID: null,
        unreadMarkerReportActionIndex: -1,
        hasNewerActions: false,
        draftAutoScrollKey: '',
        actionBadgeTargetIndex: -1,
        hasJumpedToNewestActions: false,
        jumpToNewestActions: mockJumpToNewestActions,
        ...overrides,
    };
}

// Built via a function so the value isn't an inline literal the context-split lint rule would flag; these are all refs/accessors with no re-render concern.
function buildActionListContextValue() {
    return {
        scrollOffsetRef: mockScrollOffsetRef,
        scrollMetricsSV: makeMutable({offset: 0, distanceToOldestEnd: 0, distanceToNewestEnd: 0, viewportHeight: 0}),
        syncScrollSharedValues: () => {},
        collapsedHeaderHeightSV: makeMutable(0),
        getScrollOffset: () => mockScrollOffsetRef.current,
        registerListRef: () => {},
        getListRef: () => null,
    };
}

function wrapper({children}: {children: ReactNode}) {
    return <ActionListContext.Provider value={buildActionListContextValue()}>{children}</ActionListContext.Provider>;
}

async function renderScroll(overrides: Partial<ScrollParams> = {}) {
    const utils = renderHook((props: ScrollParams) => useReportActionsScrollBehavior(props), {initialProps: buildParams(overrides), wrapper});
    await waitForBatchedUpdatesWithAct();
    return utils;
}

function flushTransitions() {
    act(() => {
        for (const callback of mockTransitionCallbacks) {
            callback();
        }
    });
}

function setReportLoadingState(value: {isLoadingInitialReportActions?: boolean; hasOnceLoadedReportActions?: boolean}) {
    return Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, value);
}

describe('useReportActionsScrollBehavior', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
        mockTransitionCallbacks.length = 0;
        mockRouteParams = {};
        mockIsFloatingMessageCounterVisible = false;
        mockIsActionBadgeAboveViewport = false;
        mockIsActionBadgeBelowViewport = false;
        mockShouldDisablePillTracking = undefined;
        mockIsKeyboardOpenForOtherInput = false;
        mockHasMessages = undefined;
        mockIsTransactionThread = false;
        mockIsSentMoneyReportAction = false;
        mockIsReportPreviewAction = false;
        mockIsMoneyRequestReport = false;
        mockLastVisibleActionCreated = NEWEST_CREATED;
        mockIsSafari = false;
        mockScrollOffsetRef.current = 0;
    });

    afterAll(() => {
        jest.restoreAllMocks();
    });

    describe('derived flags', () => {
        it('is not aligned to top for a regular chat report', async () => {
            const {result} = await renderScroll();

            expect(result.current.shouldFocusToTopOnMount).toBe(false);
            expect(result.current.maintainVisibleContentPosition.disabled).toBe(true);
            expect(result.current.maintainVisibleContentPosition.autoscrollToBottomThreshold).toBeUndefined();
        });

        it('keeps the visible content position at the bottom of a regular chat while newer actions are still to load', async () => {
            // Given a regular chat at its loaded bottom while newer messages are still on the server, e.g. after opening a link to an older message
            const params = {hasScrolledOverThreshold: false, hasNewerActions: true};

            // When the list reads its scroll settings
            const {result} = await renderScroll(params);

            // Then the position is kept, because the bottom is not the live tail yet. Each newer page then loads below the message being read and
            // moves the scroll offset out of the start zone, so the next scroll down can load the page after it.
            expect(result.current.maintainVisibleContentPosition.disabled).toBe(false);
        });

        it('keeps the visible content position for the update that loads the last newer page', async () => {
            // Given a regular chat at its loaded bottom while newer messages are still on the server
            const {result, rerender} = await renderScroll({hasScrolledOverThreshold: false, hasNewerActions: true});

            // When the last newer page lands, which is the same update that reports there are no newer messages left
            rerender(buildParams({hasScrolledOverThreshold: false, hasNewerActions: false}));

            // Then the position is still kept for that update, so the last page loads below the message being read instead of the view jumping to it
            expect(result.current.maintainVisibleContentPosition.disabled).toBe(false);

            // When the chat updates again with nothing newer left to load
            rerender(buildParams({hasScrolledOverThreshold: false, hasNewerActions: false}));

            // Then the position is no longer kept, so the chat follows new messages at the bottom again
            expect(result.current.maintainVisibleContentPosition.disabled).toBe(true);
        });

        it('follows the newest messages instead of keeping the position after a jump to them', async () => {
            // Given a chat that left a link for the newest messages, whose newest page lands only after the skeleton is gone, for example because another tab loads it
            mockRouteParams = {reportActionID: ''};
            const {result, rerender} = await renderScroll({hasNewerActions: true, hasJumpedToNewestActions: true});

            // When the newest page lands
            rerender(buildParams({hasNewerActions: false, hasJumpedToNewestActions: true}));

            // Then the list stays at the bottom, because the reader asked for the newest messages and not for the old one above them
            expect(result.current.maintainVisibleContentPosition.disabled).toBe(true);
        });

        it('keeps the position again at an old message opened after a jump to the newest messages', async () => {
            // Given a chat that jumped to the newest messages before
            // When the reader opens another old message on the same screen
            mockRouteParams = {reportActionID: '1'};
            const {result} = await renderScroll({hasNewerActions: true, hasJumpedToNewestActions: true});

            // Then newer pages load below that message again, because the jump ended with the new link
            expect(result.current.maintainVisibleContentPosition.disabled).toBe(false);
        });

        it('opens an expense report at the newest message, not at its top, after a jump', async () => {
            // Given an expense thread, which normally opens at its top, after the reader left a link in it for the newest messages
            mockIsTransactionThread = true;
            mockRouteParams = {reportActionID: ''};

            // When the list mounts again behind the skeleton
            const {result} = await renderScroll({hasJumpedToNewestActions: true});

            // Then it opens at the bottom, because the reader asked for the newest messages
            expect(result.current.shouldFocusToTopOnMount).toBe(false);
            expect(result.current.initialScrollIndex).toBeUndefined();
        });

        it('opens at the newest message, not at the unread marker, after a jump in the side panel', async () => {
            // Given the side panel, which drops a cleared link instead of keeping an empty one, in a chat with an unread marker
            // When the list mounts after the jump
            const {result} = await renderScroll({unreadMarkerReportActionID: '1', hasJumpedToNewestActions: true});

            // Then it opens at the bottom, because the unread marker would take the reader away from the newest message
            expect(result.current.initialScrollKey).toBeUndefined();
        });

        it('is aligned to top and focuses to top on mount for a transaction thread report', async () => {
            mockIsTransactionThread = true;

            const {result} = await renderScroll();

            expect(result.current.shouldFocusToTopOnMount).toBe(true);
            expect(result.current.maintainVisibleContentPosition?.autoscrollToBottomThreshold).toBe(CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD);
        });

        it('opens at the top for a money request report', async () => {
            mockIsMoneyRequestReport = true;

            const {result} = await renderScroll();

            expect(result.current.shouldFocusToTopOnMount).toBe(true);
        });

        it('opens at the top for an invoice report', async () => {
            // Given the current report is an invoice in Onyx
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.INVOICE});

            // When the list reads its scroll settings
            const {result} = await renderScroll();

            // Then the list opens at the beginning of the report
            expect(result.current.shouldFocusToTopOnMount).toBe(true);
        });

        it('positions a linked newest answer at its beginning, including index zero', async () => {
            // Given the linked reply is the newest action in its thread.
            mockRouteParams = {reportActionID: LINKED_ACTION_ID};
            const reply = makeAction(LINKED_ACTION_ID);

            // When the link opens the thread, then scroll to the beginning of the reply.
            const {result} = await renderScroll({sortedVisibleReportActions: [reply], renderedVisibleReportActions: [reply]});

            expect(result.current.initialScrollKey).toBe(LINKED_ACTION_ID);
            expect(result.current.shouldFocusToTopOnMount).toBe(false);
            expect(result.current.initialScrollIndex).toBe(0);
            expect(result.current.initialScrollIndexParams).toEqual({viewPosition: 1, viewOffset: CONST.REPORT.ACTIONS.LINKED_MESSAGE_OFFSET});
        });

        it('falls back to the unread marker action as the initial scroll key', async () => {
            const {result} = await renderScroll({
                unreadMarkerReportActionID: UNREAD_ACTION_ID,
                sortedVisibleReportActions: [makeAction(UNREAD_ACTION_ID)],
            });

            expect(result.current.initialScrollKey).toBe(UNREAD_ACTION_ID);
        });

        it('uses the rendered summary as the initial scroll target when the unread action is collapsed', async () => {
            const {result} = await renderScroll({
                unreadMarkerReportActionID: UNREAD_ACTION_ID,
                reportActionIDToDisplayIndex: new Map([[UNREAD_ACTION_ID, 1]]),
                sortedVisibleReportActions: [makeAction('1'), makeAction(UNREAD_ACTION_ID)],
                renderedVisibleReportActions: [makeAction('1'), makeAction(UNREAD_SUMMARY_ACTION_ID)],
            });

            expect(result.current.initialScrollKey).toBe(UNREAD_ACTION_ID);
            expect(result.current.initialScrollIndex).toBe(1);
        });

        it('suppresses the initial scroll key for an aligned-to-top CREATED anchor action', async () => {
            mockIsTransactionThread = true;
            mockRouteParams = {reportActionID: LINKED_ACTION_ID};

            const {result} = await renderScroll({
                sortedVisibleReportActions: [makeAction(LINKED_ACTION_ID, {actionName: CONST.REPORT.ACTIONS.TYPE.CREATED})],
            });

            expect(result.current.initialScrollKey).toBeUndefined();
            // No key + aligned-to-top → focus to top.
            expect(result.current.shouldFocusToTopOnMount).toBe(true);
        });

        it('does not focus to top for a single-expense money request report opened from the X Replies link', async () => {
            mockIsMoneyRequestReport = true;
            mockRouteParams = {shouldScrollToLatest: 'true'};

            const {result} = await renderScroll();

            expect(result.current.shouldFocusToTopOnMount).toBe(false);
            expect(result.current.initialScrollIndex).toBeUndefined();
        });

        it('does not focus to top for an invoice report opened from the X Replies link', async () => {
            // Given the current report is an invoice in Onyx
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.INVOICE});

            // When it opens from the X Replies link
            mockRouteParams = {shouldScrollToLatest: 'true'};
            const {result} = await renderScroll();

            // Then it opens at the latest message
            expect(result.current.shouldFocusToTopOnMount).toBe(false);
        });
    });

    describe('scrollToBottomAndMarkReportAsRead', () => {
        it('scrolls to bottom and marks as read when the newest action is present', async () => {
            // Default created === lastVisibleActionCreated → newest present.
            const {result} = await renderScroll();
            act(() => {
                result.current.scrollToBottomAndMarkReportAsRead();
            });

            expect(mockSetIsFloatingMessageCounterVisible).toHaveBeenCalledWith(false);
            expect(mockScrollToBottom).toHaveBeenCalledTimes(1);
            expect(mockMarkNewestActionAsRead).toHaveBeenCalledTimes(1);
            expect(mockNavigate).not.toHaveBeenCalled();
            expect(mockJumpToNewestMessages).not.toHaveBeenCalled();
        });

        it('starts the live-tail jump instead of navigating or scrolling when the newest action is not present', async () => {
            // Given a loaded page that ends before the newest action of the report
            mockLastVisibleActionCreated = '2099-01-01 00:00:00.000';
            const {result} = await renderScroll();

            // When the reader presses the "Latest messages" pill
            act(() => {
                result.current.scrollToBottomAndMarkReportAsRead();
            });

            // Then only the live-tail jump runs, because it decides when to leave the link and when to scroll
            expect(mockJumpToNewestMessages).toHaveBeenCalledTimes(1);
            expect(mockNavigate).not.toHaveBeenCalled();
            expect(mockScrollToBottom).not.toHaveBeenCalled();
            expect(mockMarkNewestActionAsRead).not.toHaveBeenCalled();
        });
    });

    describe('scrollToActionBadgeTarget', () => {
        it('does nothing when the action badge target index is negative', async () => {
            const {result} = await renderScroll({actionBadgeTargetIndex: -1});
            act(() => {
                result.current.scrollToActionBadgeTarget();
            });

            expect(mockScrollToIndex).not.toHaveBeenCalled();
        });

        it('scrolls to the action badge target index when it is valid', async () => {
            const {result} = await renderScroll({actionBadgeTargetIndex: 5});
            act(() => {
                result.current.scrollToActionBadgeTarget();
            });

            expect(mockScrollToIndex).toHaveBeenCalledWith(5, {animated: true, viewPosition: 1, viewOffset: CONST.REPORT.ACTIONS.LINKED_MESSAGE_OFFSET});
        });

        it('leaves the pills to viewability tracking when the composer is not expanded', async () => {
            // Given a valid action badge target with the composer at its normal size
            const {result} = await renderScroll({actionBadgeTargetIndex: 5});

            // When the action badge pill is pressed
            act(() => {
                result.current.scrollToActionBadgeTarget();
            });

            // Then the pills are not hidden directly because the target scrolls into view and viewability tracking hides the pill
            expect(mockSetIsActionBadgeAboveViewport).not.toHaveBeenCalled();
            expect(mockSetIsActionBadgeBelowViewport).not.toHaveBeenCalled();
            expect(mockSetIsFloatingMessageCounterVisible).not.toHaveBeenCalled();
        });

        it('hides both pills on press when the composer is expanded', async () => {
            // Given a valid action badge target while the expanded composer covers the list
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${REPORT_ID}`, true);
            const {result} = await renderScroll({actionBadgeTargetIndex: 5});

            // When the action badge pill is pressed
            act(() => {
                result.current.scrollToActionBadgeTarget();
            });

            // Then both pills are hidden directly because the target can never become viewable to hide them, and the list still scrolls
            expect(mockSetIsActionBadgeAboveViewport).toHaveBeenCalledWith(false);
            expect(mockSetIsActionBadgeBelowViewport).toHaveBeenCalledWith(false);
            expect(mockSetIsFloatingMessageCounterVisible).toHaveBeenCalledWith(false);
            expect(mockScrollToIndex).toHaveBeenCalledWith(5, {animated: true, viewPosition: 1, viewOffset: CONST.REPORT.ACTIONS.LINKED_MESSAGE_OFFSET});
        });
    });

    describe('pill tracking', () => {
        it('keeps scroll-based pill tracking enabled when the composer is not expanded', async () => {
            // Given the composer at its normal size and no linked message to position

            // When the hook renders
            await renderScroll();

            // Then scroll-based pill tracking stays enabled so the Latest messages pill follows scrolling
            expect(mockShouldDisablePillTracking).toBe(false);
        });

        it('disables scroll-based pill tracking while the composer is expanded', async () => {
            // Given the expanded composer covers the list
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${REPORT_ID}`, true);

            // When the hook renders
            await renderScroll();

            // Then scroll-based pill tracking is disabled so scrolling the hidden list cannot bring the Latest messages pill back
            expect(mockShouldDisablePillTracking).toBe(true);
        });

        it('hides the Latest messages pill in a chat that only has its welcome content', async () => {
            // Given a chat whose only action is the CREATED one, which renders the welcome content
            const created = makeAction('1', {actionName: CONST.REPORT.ACTIONS.TYPE.CREATED});

            // When the hook renders
            await renderScroll({sortedVisibleReportActions: [created], renderedVisibleReportActions: [created]});

            // Then the pill is turned off, as there is nothing newer than the welcome content to jump to
            expect(mockHasMessages).toBe(false);
        });

        it('keeps the Latest messages pill in a thread with no replies', async () => {
            // Given a thread whose only action is the CREATED one, which renders the parent message, the task or the expense instead of welcome content
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, parentReportID: '2', parentReportActionID: '3'});
            const created = makeAction('1', {actionName: CONST.REPORT.ACTIONS.TYPE.CREATED});

            // When the hook renders
            await renderScroll({sortedVisibleReportActions: [created], renderedVisibleReportActions: [created]});

            // Then the pill stays available, as that content can be taller than the window
            expect(mockHasMessages).toBe(true);
        });
    });

    describe('onLoad', () => {
        it('does nothing when the list is not configured to focus to top on mount', async () => {
            const {result} = await renderScroll();
            act(() => {
                result.current.onLoad();
            });

            // Stays disabled with no autoscroll threshold for a regular chat.
            expect(result.current.maintainVisibleContentPosition.disabled).toBe(true);
            expect(result.current.maintainVisibleContentPosition.autoscrollToBottomThreshold).toBeUndefined();
        });

        it('waits for the report actions to have loaded before disabling autoscroll-to-top', async () => {
            mockIsTransactionThread = true;
            // No loading state → onLoad bails.

            const {result} = await renderScroll();
            expect(result.current.maintainVisibleContentPosition?.autoscrollToBottomThreshold).toBe(CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD);

            act(() => {
                result.current.onLoad();
            });

            expect(result.current.maintainVisibleContentPosition?.autoscrollToBottomThreshold).toBe(CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD);
        });

        it('disables autoscroll-to-top after a frame once report actions have loaded', async () => {
            mockIsTransactionThread = true;
            await setReportLoadingState({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});

            const {result} = await renderScroll();
            expect(result.current.maintainVisibleContentPosition?.autoscrollToBottomThreshold).toBe(CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD);

            act(() => {
                result.current.onLoad();
            });

            // The threshold drops to 0 rather than going away, so a list that sits at its very top still stays there
            expect(result.current.maintainVisibleContentPosition?.autoscrollToBottomThreshold).toBe(0);
        });

        it('removes the threshold while the keyboard is open for an input other than the composer', async () => {
            // Given a report that opened at its top and has released its mount autoscroll, so the threshold is 0
            mockIsTransactionThread = true;
            await setReportLoadingState({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
            const {result, rerender} = await renderScroll();
            act(() => {
                result.current.onLoad();
            });
            expect(result.current.maintainVisibleContentPosition?.autoscrollToBottomThreshold).toBe(0);

            // When the keyboard opens for an input in the list, like an expense's inline amount
            mockIsKeyboardOpenForOtherInput = true;
            rerender(buildParams());

            // Then the list has no threshold, because scrolling back to the top would fight the keyboard moving the content up
            expect(result.current.maintainVisibleContentPosition?.autoscrollToBottomThreshold).toBeUndefined();

            // When the keyboard has closed
            mockIsKeyboardOpenForOtherInput = false;
            rerender(buildParams());

            // Then the threshold is back, so the list stays at its top again
            expect(result.current.maintainVisibleContentPosition?.autoscrollToBottomThreshold).toBe(0);
        });

        it('releases autoscroll-to-top once when report actions finish loading after mount', async () => {
            // Given a top-aligned list that mounts before its actions finish loading
            mockIsTransactionThread = true;
            const {result, rerender} = await renderScroll();
            expect(result.current.maintainVisibleContentPosition?.autoscrollToBottomThreshold).toBe(CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD);

            // When the load finishes, onLoad fires, and the list rerenders before the frame
            const requestFrame = jest.mocked(requestAnimationFrame);
            const frameID = 123;
            const cancelFrame = jest.spyOn(global, 'cancelAnimationFrame').mockImplementation(() => {});
            requestFrame.mockClear();
            requestFrame.mockReturnValueOnce(frameID);
            await act(async () => {
                await setReportLoadingState({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
                await waitForBatchedUpdates();
            });
            act(() => result.current.onLoad());
            rerender(buildParams({hasScrolledOverThreshold: true}));

            // Then both triggers share one frame, which still releases autoscroll after the rerender
            expect(requestFrame).toHaveBeenCalledTimes(1);
            expect(cancelFrame).not.toHaveBeenCalledWith(frameID);
            act(() => requestFrame.mock.calls.at(0)?.[0](0));
            expect(result.current.maintainVisibleContentPosition?.autoscrollToBottomThreshold).toBe(0);
            cancelFrame.mockRestore();
        });

        it('cancels a pending autoscroll-to-top release on unmount', async () => {
            // Given a top-aligned list whose actions are already loaded
            mockIsTransactionThread = true;
            await setReportLoadingState({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
            const {result, unmount} = await renderScroll();
            const frameID = 123;
            jest.mocked(requestAnimationFrame).mockReturnValueOnce(frameID);
            const cancelFrame = jest.spyOn(global, 'cancelAnimationFrame').mockImplementation(() => {});

            // When onLoad schedules the release and the list unmounts before the frame
            act(() => result.current.onLoad());
            unmount();

            // Then no scheduled release is left for the unmounted list
            expect(cancelFrame).toHaveBeenCalledWith(frameID);
            cancelFrame.mockRestore();
        });
    });

    describe('effects', () => {
        it('schedules an initial scroll-to-bottom on mount for a regular chat report', async () => {
            await renderScroll();

            expect(mockScrollToBottom).not.toHaveBeenCalled();
            flushTransitions();

            expect(mockSetIsFloatingMessageCounterVisible).toHaveBeenCalledWith(false);
            expect(mockScrollToBottom).toHaveBeenCalledTimes(1);
        });

        it('does not scroll to bottom on mount when there is an initial scroll key', async () => {
            mockRouteParams = {reportActionID: LINKED_ACTION_ID};

            await renderScroll({sortedVisibleReportActions: [makeAction(LINKED_ACTION_ID)]});
            flushTransitions();

            expect(mockScrollToBottom).not.toHaveBeenCalled();
        });

        it('does not scroll to bottom on mount when the list focuses to top', async () => {
            mockIsTransactionThread = true;

            await renderScroll();
            flushTransitions();

            expect(mockScrollToBottom).not.toHaveBeenCalled();
        });

        it('scrolls to bottom on mount for a single-expense money request report opened from the X Replies link', async () => {
            mockIsMoneyRequestReport = true;
            mockRouteParams = {shouldScrollToLatest: 'true'};

            await renderScroll();
            flushTransitions();

            expect(mockScrollToBottom).toHaveBeenCalledTimes(1);
        });

        it('clears the X Replies flag once it has been applied', async () => {
            mockIsMoneyRequestReport = true;
            mockRouteParams = {shouldScrollToLatest: 'true'};

            await renderScroll();

            expect(mockSetParams).toHaveBeenCalledWith({shouldScrollToLatest: undefined});
        });

        it('does not clear the X Replies flag when it was never set', async () => {
            mockIsMoneyRequestReport = true;

            await renderScroll();

            expect(mockSetParams).not.toHaveBeenCalled();
        });

        it('auto-scrolls to bottom when a new draft key arrives near the bottom and the newest action is present', async () => {
            mockScrollOffsetRef.current = 0;

            const {rerender} = await renderScroll({draftAutoScrollKey: ''});

            rerender(buildParams({draftAutoScrollKey: 'draft-1'}));

            expect(mockSetIsFloatingMessageCounterVisible).toHaveBeenCalledWith(false);
            expect(mockScrollToBottom).toHaveBeenCalled();
        });

        it('does not auto-scroll on a new draft key when scrolled away from the bottom', async () => {
            mockScrollOffsetRef.current = 9999;

            const {rerender} = await renderScroll({draftAutoScrollKey: ''});
            mockScrollToBottom.mockClear();

            rerender(buildParams({draftAutoScrollKey: 'draft-1'}));

            expect(mockScrollToBottom).not.toHaveBeenCalled();
        });

        it('keeps the pending draft scroll on rerender and cancels it on unmount', async () => {
            // Given a draft arriving near the bottom schedules a scroll for the next frame
            const {rerender, unmount} = await renderScroll();
            const frameID = 123;
            jest.mocked(requestAnimationFrame).mockReturnValueOnce(frameID);
            const cancelFrame = jest.spyOn(global, 'cancelAnimationFrame').mockImplementation(() => {});
            rerender(buildParams({draftAutoScrollKey: 'draft-1'}));

            // When the list rerenders for an unrelated change
            rerender(buildParams({draftAutoScrollKey: 'draft-1', hasScrolledOverThreshold: true}));

            // Then the scroll remains pending until the list unmounts
            expect(cancelFrame).not.toHaveBeenCalledWith(frameID);
            unmount();
            expect(cancelFrame).toHaveBeenCalledWith(frameID);
            cancelFrame.mockRestore();
        });

        it('scrolls to bottom on Safari when a new track-expense whisper action is added', async () => {
            // Given the whisper is not yet in the list
            mockIsSafari = true;
            const {rerender} = await renderScroll({sortedVisibleReportActions: [makeAction('2')]});
            mockTransitionCallbacks.length = 0;
            mockScrollToBottom.mockClear();

            // When the whisper arrives and older history loads before the scheduled scroll
            const whisper = makeAction('1', {actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER});
            rerender(buildParams({sortedVisibleReportActions: [whisper]}));
            rerender(buildParams({sortedVisibleReportActions: [whisper, makeAction('2')]}));

            // Then the history update leaves the pending scroll intact
            expect(mockCancelTransition).not.toHaveBeenCalled();
            flushTransitions();

            expect(mockScrollToBottom).toHaveBeenCalledTimes(1);
        });

        it('does not scroll to bottom on Safari when the whisper action was already present', async () => {
            mockIsSafari = true;

            // Whisper present on both renders → not new → must not scroll.
            const whisper = makeAction('1', {actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER});
            const {rerender} = await renderScroll({sortedVisibleReportActions: [whisper]});
            mockTransitionCallbacks.length = 0;
            mockScrollToBottom.mockClear();

            rerender(buildParams({sortedVisibleReportActions: [whisper]}));
            flushTransitions();

            expect(mockScrollToBottom).not.toHaveBeenCalled();
        });

        it('scrolls to bottom when a new IOU action with an error appears', async () => {
            const erroredAction = makeAction('1', {errors: {error1: 'Something went wrong'}});

            const {rerender} = await renderScroll({sortedVisibleReportActions: [makeAction('2')]});
            mockTransitionCallbacks.length = 0;
            mockScrollToBottom.mockClear();

            rerender(buildParams({sortedVisibleReportActions: [erroredAction]}));
            flushTransitions();

            expect(mockScrollToBottom).toHaveBeenCalled();
        });

        it('does not scroll to bottom when an IOU error clears (retry succeeds)', async () => {
            // Error appears → scrolls (covered above), then the retry succeeds and the error clears.
            const erroredAction = makeAction('1', {errors: {error1: 'Something went wrong'}});
            const {rerender} = await renderScroll({sortedVisibleReportActions: [makeAction('2')]});
            rerender(buildParams({sortedVisibleReportActions: [erroredAction]}));
            flushTransitions();

            mockTransitionCallbacks.length = 0;
            mockScrollToBottom.mockClear();

            // Same action, error resolved → no current error → must not yank the list to the bottom.
            rerender(buildParams({sortedVisibleReportActions: [makeAction('1')]}));
            flushTransitions();

            expect(mockScrollToBottom).not.toHaveBeenCalled();
        });

        it('scrolls to bottom when a new error appears alongside an existing unresolved error', async () => {
            const existing = makeAction('1', {errors: {error1: 'Something went wrong'}});
            const {rerender} = await renderScroll({sortedVisibleReportActions: [existing]});
            flushTransitions();

            mockTransitionCallbacks.length = 0;
            mockScrollToBottom.mockClear();

            // A second, newer action fails while '1' is still errored → genuinely new error → scroll.
            const newer = makeAction('2', {errors: {error1: 'Something went wrong'}});
            rerender(buildParams({sortedVisibleReportActions: [newer, existing]}));
            flushTransitions();

            expect(mockScrollToBottom).toHaveBeenCalled();
        });
    });

    describe('pass-through values', () => {
        it('forwards tracking handlers and visibility flags from the tracking hook', async () => {
            mockIsFloatingMessageCounterVisible = true;
            mockIsActionBadgeAboveViewport = true;

            const {result} = await renderScroll();

            expect(result.current.isFloatingMessageCounterVisible).toBe(true);
            expect(result.current.isActionBadgeAboveViewport).toBe(true);

            result.current.trackVerticalScrolling(undefined);
            expect(mockTrackVerticalScrolling).toHaveBeenCalledWith(undefined);

            result.current.onViewableItemsChanged({viewableItems: [], changed: []});
            expect(mockOnViewableItemsChanged).toHaveBeenCalled();
        });

        it('forwards isActionBadgeBelowViewport from the tracking hook', async () => {
            // Given the tracking hook reports the action badge target below the viewport
            mockIsActionBadgeBelowViewport = true;

            // When the scroll hook renders
            const {result} = await renderScroll();

            // Then the below flag reaches the list so the pill can point down
            expect(result.current.isActionBadgeBelowViewport).toBe(true);
            expect(result.current.isActionBadgeAboveViewport).toBe(false);
        });
    });
});
