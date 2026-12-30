import {act, renderHook} from '@testing-library/react-native';

import {IsHiddenWideTabPreMountContext} from '@hooks/useIsHiddenWideTabPreMount';
import {IsInPreloadedTabContext} from '@hooks/useIsInPreloadedTab';
import useMarkAsReadHook, {resetMarkAsReadScopes} from '@hooks/useMarkAsRead';

import Log from '@libs/Log';
import type Navigation from '@libs/Navigation/Navigation';
import {getDBTimeWithSkew} from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {DeviceEventEmitter} from 'react-native';
import Onyx from 'react-native-onyx';

import createRandomReportAction from '../utils/collections/reportActions';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const REPORT_ID = '1';

let mockIsUnread = true;
let mockIsVisible = true;
let mockHasFocus = true;
let mockIsFocused = true;
let mockReferrer: string | undefined;
let mockIsInPreloadedTab = false;
let mockNotificationPreference: string = CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS;
let mockLHNUnreadState = 'unread';
let mockIsRevealingPreMountedFullscreen = false;
let mockAuthToken: string | null = 'token';
const CURRENT_USER_ACCOUNT_ID = 123;

jest.mock('@libs/Visibility', () => ({
    __esModule: true,
    default: {
        isVisible: () => mockIsVisible,
        hasFocus: () => mockHasFocus,
        onVisibilityChange: () => () => {},
    },
}));

let mockTriggerAppFocus: (() => void) | undefined;
jest.mock('@hooks/useAppFocusEvent', () => ({
    __esModule: true,
    default: (callback: () => void) => {
        mockTriggerAppFocus = callback;
    },
}));

jest.mock('@libs/ReportUtils', () => {
    const actual = jest.requireActual<Record<string, unknown>>('@libs/ReportUtils');
    return {
        ...actual,
        isUnread: () => mockIsUnread,
        getReportNotificationPreference: () => mockNotificationPreference,
    };
});

jest.mock('@libs/Network/NetworkStore', () => ({
    getAuthToken: () => mockAuthToken,
}));

jest.mock('@libs/SidebarUtils', () => ({
    getLHNUnreadState: () => mockLHNUnreadState,
}));

let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: mockIsOffline}),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: CURRENT_USER_ACCOUNT_ID, login: 'test@example.com'}),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        setParams: jest.fn(),
        getIsRevealingPreMountedFullscreen: () => mockIsRevealingPreMountedFullscreen,
    },
}));

jest.mock('@userActions/Report', () => ({
    readNewestAction: jest.fn(),
}));

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof Navigation>('@react-navigation/native');
    return {
        ...actualNav,
        useIsFocused: () => mockIsFocused,
        useRoute: () => ({params: {referrer: mockReferrer}}),
    };
});

// The hook reads its report from Onyx itself, so the tests feed it through the mocked useOnyx instead of a param
const mockGetReport = jest.fn<OnyxEntry<OnyxTypes.Report>, []>();
jest.mock('@hooks/useOnyx', () => {
    const actual = jest.requireActual<{default: (key: string, options?: unknown) => unknown}>('@hooks/useOnyx');
    return {
        __esModule: true,
        // Other hooks inside useMarkAsRead read other keys, so only the report key is replaced
        default: (key: string, options?: unknown) => (key.startsWith('report_') ? [mockGetReport(), {status: 'loaded'}] : actual.default(key, options)),
    };
});

type MarkAsReadParams = Parameters<typeof useMarkAsReadHook>[0] & {report: OnyxEntry<OnyxTypes.Report>};

/** Keeps the tests passing `report` while the real hook reads it from the mocked Onyx */
function useMarkAsRead({report, ...params}: MarkAsReadParams) {
    mockGetReport.mockReturnValue(report);
    return useMarkAsReadHook(params);
}

const {readNewestAction} = jest.requireMock<{readNewestAction: jest.Mock}>('@userActions/Report');
const NavigationMock = jest.requireMock<{default: {setParams: jest.Mock}}>('@libs/Navigation/Navigation').default;

const REPORT = {
    reportID: REPORT_ID,
    lastReadTime: '2023-01-01 10:00:00.000',
    lastVisibleActionCreated: '2023-01-01 11:00:00.000',
} as OnyxTypes.Report;

/** Renders with the preloaded-tab flag the Reports tab provides while it is warmed but not yet opened. */
function PreloadedTabWrapper({children}: {children: React.ReactNode}) {
    return React.createElement(IsInPreloadedTabContext.Provider, {value: mockIsInPreloadedTab}, children);
}

/** Renders with the hidden flag a wide submit pre-mount gets until its reveal, read again on every render. */
function createHiddenPreMountWrapper(getIsHiddenPreMount: () => boolean) {
    return ({children}: {children: React.ReactNode}) => React.createElement(IsHiddenWideTabPreMountContext.Provider, {value: getIsHiddenPreMount()}, children);
}

function renderMarkAsRead(params: Partial<MarkAsReadParams> = {}, wrapper: React.ComponentType<{children: React.ReactNode}> = PreloadedTabWrapper) {
    return renderHook(
        (props?: {report: OnyxTypes.Report}) =>
            useMarkAsRead({
                reportID: REPORT_ID,
                report: REPORT as OnyxEntry<OnyxTypes.Report>,
                transactionThreadReport: undefined,
                sortedVisibleReportActions: [],
                isScrolledToEnd: true,
                hasNewerActions: false,
                ...params,
                ...props,
            }),
        {wrapper},
    );
}

describe('useMarkAsRead', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        resetMarkAsReadScopes();
        mockIsUnread = true;
        mockIsVisible = true;
        mockHasFocus = true;
        mockIsFocused = true;
        mockReferrer = undefined;
        mockIsInPreloadedTab = false;
        mockNotificationPreference = CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS;
        mockLHNUnreadState = 'unread';
        mockIsRevealingPreMountedFullscreen = false;
        mockAuthToken = 'token';
        mockIsOffline = false;
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('holds the mark-as-read while the Inbox tab is preloaded, and marks read once the tab opens', () => {
        jest.useFakeTimers();
        mockIsInPreloadedTab = true;
        const {rerender} = renderMarkAsRead({isScrolledToEnd: true});

        expect(readNewestAction).not.toHaveBeenCalled();

        // The user taps Inbox, which drops the preloaded flag in the same commit that focuses the tab.
        mockIsInPreloadedTab = false;
        rerender(undefined);

        // Then the read waits for idle so it stays out of the tap that paints the sidebar, and runs after it
        expect(readNewestAction).not.toHaveBeenCalled();
        act(() => {
            jest.runOnlyPendingTimers();
        });
        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false, false, expect.any(String));
    });

    it('keeps the reveal time on the held read, so a message that arrives while it waits stays unread', () => {
        // Given an unread report revealed from the preloaded Inbox tab at a known time
        jest.useFakeTimers();
        jest.setSystemTime(new Date('2026-01-01T10:00:00.000Z'));
        mockIsInPreloadedTab = true;
        const {rerender} = renderMarkAsRead({isScrolledToEnd: true});
        mockIsInPreloadedTab = false;
        rerender(undefined);
        const revealTime = getDBTimeWithSkew();

        // When the main thread only goes idle half a second later
        jest.setSystemTime(new Date('2026-01-01T10:00:00.500Z'));
        act(() => {
            jest.runOnlyPendingTimers();
        });

        // Then the read is stamped with the reveal time, not the later idle time, so it covers only what the user saw
        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false, false, revealTime);
        expect(getDBTimeWithSkew()).not.toBe(revealTime);
    });

    it('drops the held reveal read when another read runs first', () => {
        // Given an unread report revealed from the preloaded Inbox tab, with its read still waiting for idle
        jest.useFakeTimers();
        mockIsInPreloadedTab = true;
        const {result, rerender} = renderMarkAsRead({isScrolledToEnd: true});
        mockIsInPreloadedTab = false;
        rerender(undefined);

        // When the report is marked read through another path before the main thread goes idle
        act(() => {
            result.current.markNewestActionAsRead();
        });
        act(() => {
            jest.runOnlyPendingTimers();
        });

        // Then only that newer read is sent, so the older reveal time cannot overwrite it
        expect(readNewestAction).toHaveBeenCalledTimes(1);
        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, true);
    });

    it('marks read right away when the preloaded tab is revealed by a wide submit pre-mount', () => {
        // Given a report held in a preloaded tab by a wide submit pre-mount
        jest.useFakeTimers();
        mockIsInPreloadedTab = true;
        const {rerender} = renderMarkAsRead({isScrolledToEnd: true});

        // When the submit reveals it, which is not the Inbox tap
        mockIsRevealingPreMountedFullscreen = true;
        mockIsInPreloadedTab = false;
        rerender(undefined);

        // Then it is marked read in the same commit, as before, because only the Inbox tap waits for idle
        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false);
    });

    it('skips the held reveal read when the report read time already moved past the reveal', () => {
        // Given an unread report revealed from the preloaded Inbox tab, with its read still waiting for idle
        jest.useFakeTimers();
        jest.setSystemTime(new Date('2026-01-01T10:00:00.000Z'));
        mockIsInPreloadedTab = true;
        const {rerender} = renderMarkAsRead({isScrolledToEnd: true});
        mockIsInPreloadedTab = false;
        rerender(undefined);

        // When the user sends a comment before the main thread goes idle, which moves the read time to a later moment
        mockIsUnread = false;
        rerender({report: {...REPORT, lastReadTime: '2026-01-01 10:00:00.300'}});
        act(() => {
            jest.runOnlyPendingTimers();
        });

        // Then the held read is skipped, so its older reveal time cannot move the read time backwards
        expect(readNewestAction).not.toHaveBeenCalled();
    });

    it('skips the held reveal read when a mark-as-unread from another tab syncs in before it runs', () => {
        // Given an unread report revealed from the preloaded Inbox tab, with its read still waiting for idle
        jest.useFakeTimers();
        mockIsInPreloadedTab = true;
        const {rerender} = renderMarkAsRead({isScrolledToEnd: true});
        mockIsInPreloadedTab = false;
        rerender(undefined);

        // When another tab marks a message unread, which only reaches this tab as an older synced read time
        rerender({report: {...REPORT, lastReadTime: '2023-01-01 09:30:00.000'}});
        act(() => {
            jest.runOnlyPendingTimers();
        });

        // Then the held read is skipped, so it cannot undo the unread made in the other tab
        expect(readNewestAction).not.toHaveBeenCalled();
    });

    it('does not mark read when a sign-out unmounts the report before the held reveal read runs', () => {
        // Given an unread report revealed from the preloaded Inbox tab, with its read still waiting for idle
        jest.useFakeTimers();
        mockIsInPreloadedTab = true;
        const {rerender, unmount} = renderMarkAsRead({isScrolledToEnd: true});
        mockIsInPreloadedTab = false;
        rerender(undefined);

        // When the user signs out, which clears the session and then unmounts the report
        mockAuthToken = null;
        unmount();

        // Then nothing is read, so a sign-out cannot queue a request or bring back cleared report data
        expect(readNewestAction).not.toHaveBeenCalled();
    });

    it('does not undo a mark-as-unread made before the held reveal read runs', () => {
        // Given an unread report revealed from the preloaded Inbox tab, with its read still waiting for idle
        jest.useFakeTimers();
        mockIsInPreloadedTab = true;
        const {rerender} = renderMarkAsRead({isScrolledToEnd: true});
        mockIsInPreloadedTab = false;
        rerender(undefined);

        // When the user marks a message unread before the main thread goes idle
        act(() => {
            DeviceEventEmitter.emit(`unreadAction_${REPORT_ID}`, '2023-01-01 10:30:00.000');
        });
        act(() => {
            jest.runOnlyPendingTimers();
        });

        // Then the held read is dropped, so it cannot overwrite the user's own unread choice
        expect(readNewestAction).not.toHaveBeenCalled();
    });

    it('still marks read when the report unmounts before the held reveal read runs', () => {
        // Given an unread report revealed from the preloaded Inbox tab, with its read still waiting for idle
        jest.useFakeTimers();
        mockIsInPreloadedTab = true;
        const {rerender, unmount} = renderMarkAsRead({isScrolledToEnd: true});
        mockIsInPreloadedTab = false;
        rerender(undefined);

        // When the user leaves the report before the main thread goes idle
        unmount();

        // Then the report is marked read right away, as it was before the read was held, and only once
        expect(readNewestAction).toHaveBeenCalledTimes(1);
        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false, false, expect.any(String));
        act(() => {
            jest.runOnlyPendingTimers();
        });
        expect(readNewestAction).toHaveBeenCalledTimes(1);
    });

    it('marks the previous report read when the report changes before the held reveal read runs', () => {
        // Given an unread report revealed from the preloaded Inbox tab, with its read still waiting for idle
        jest.useFakeTimers();
        mockIsInPreloadedTab = true;
        const {rerender} = renderHook(
            (props: {reportID: string}) =>
                useMarkAsRead({
                    reportID: props.reportID,
                    report: {...REPORT, reportID: props.reportID},
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: [],
                    isScrolledToEnd: true,
                    hasNewerActions: false,
                }),
            {
                initialProps: {reportID: REPORT_ID},
                wrapper: PreloadedTabWrapper,
            },
        );
        mockIsInPreloadedTab = false;
        rerender({reportID: REPORT_ID});
        expect(readNewestAction).not.toHaveBeenCalled();

        // When the user switches to another report before the main thread goes idle
        rerender({reportID: '2'});

        // Then the report the user saw is still marked read, once, and the new report is read as usual
        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false, false, expect.any(String));
        expect(readNewestAction).toHaveBeenCalledWith('2', false);
        act(() => {
            jest.runOnlyPendingTimers();
        });
        expect(readNewestAction.mock.calls.filter(([id]) => id === REPORT_ID)).toHaveLength(1);
    });

    it('marks read right away on later report changes after the preloaded tab was opened', () => {
        // Given a report revealed from the preloaded Inbox tab whose held read has already run
        jest.useFakeTimers();
        mockIsInPreloadedTab = true;
        const {rerender} = renderMarkAsRead({isScrolledToEnd: true});
        mockIsInPreloadedTab = false;
        rerender(undefined);
        act(() => {
            jest.runOnlyPendingTimers();
        });
        readNewestAction.mockClear();

        // When a new message arrives while the opened tab is in view
        rerender({report: {...REPORT, lastVisibleActionCreated: '2023-01-01 12:00:00.000'}});

        // Then it is read right away, because only the reveal itself waits for idle
        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false);
    });

    it('holds the report-change mark-as-read while the Inbox tab is preloaded', () => {
        const readReport = {reportID: REPORT_ID, lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 10:00:00.000'} as OnyxTypes.Report;
        const reportWithNewMessage = {...readReport, lastVisibleActionCreated: '2023-01-01 11:00:00.000'} as OnyxTypes.Report;
        const incomingAction: OnyxTypes.ReportAction = {...createRandomReportAction(2), created: '2023-01-01 11:00:00.000', actorAccountID: 2};

        mockIsUnread = false;
        mockIsInPreloadedTab = true;
        const {rerender} = renderHook(
            (props: {report: OnyxTypes.Report; actions: OnyxTypes.ReportAction[]}) =>
                useMarkAsRead({
                    reportID: REPORT_ID,
                    report: props.report as OnyxEntry<OnyxTypes.Report>,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: props.actions,
                    isScrolledToEnd: true,
                    hasNewerActions: false,
                }),
            {
                initialProps: {report: readReport, actions: [] as OnyxTypes.ReportAction[]},
                wrapper: PreloadedTabWrapper,
            },
        );
        readNewestAction.mockClear();

        // A message lands while the tab is still unopened. Cached actions make isReportActionsLoaded true, so
        // without the hold the report-change path would mark the unseen report read.
        mockIsUnread = true;
        rerender({report: reportWithNewMessage, actions: [incomingAction]});

        expect(readNewestAction).not.toHaveBeenCalled();
    });

    // The notification referrer is only cleared by the report-change path, so it proves that specific pass
    // re-runs on open rather than the initial mark-as-read covering for it.
    it('runs the held report-change pass once the Inbox tab opens', () => {
        const readReport = {reportID: REPORT_ID, lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 10:00:00.000'} as OnyxTypes.Report;
        const reportWithNewMessage = {...readReport, lastVisibleActionCreated: '2023-01-01 11:00:00.000'} as OnyxTypes.Report;
        const incomingAction: OnyxTypes.ReportAction = {...createRandomReportAction(2), created: '2023-01-01 11:00:00.000', actorAccountID: 2};

        mockIsUnread = false;
        mockIsInPreloadedTab = true;
        mockReferrer = CONST.REFERRER.NOTIFICATION;
        const {rerender} = renderHook(
            (props: {report: OnyxTypes.Report; actions: OnyxTypes.ReportAction[]}) =>
                useMarkAsRead({
                    reportID: REPORT_ID,
                    report: props.report as OnyxEntry<OnyxTypes.Report>,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: props.actions,
                    isScrolledToEnd: true,
                    hasNewerActions: false,
                }),
            {
                initialProps: {report: readReport, actions: [] as OnyxTypes.ReportAction[]},
                wrapper: PreloadedTabWrapper,
            },
        );

        mockIsUnread = true;
        rerender({report: reportWithNewMessage, actions: [incomingAction]});
        expect(NavigationMock.setParams).not.toHaveBeenCalled();

        // The user opens the tab, which drops the preloaded flag.
        mockIsInPreloadedTab = false;
        rerender({report: reportWithNewMessage, actions: [incomingAction]});

        expect(NavigationMock.setParams).toHaveBeenCalledWith({referrer: undefined});
    });

    it('marks the report as read on mount when it is unread, visible, and scrolled to the end', () => {
        renderMarkAsRead({isScrolledToEnd: true});

        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false);
    });

    it('does not mark the report as read when it is already read', () => {
        mockIsUnread = false;
        renderMarkAsRead();

        expect(readNewestAction).not.toHaveBeenCalled();
    });

    it('completes a skipped mark-as-read on demand when the report is unread but the list is not scrolled to the end', () => {
        const {result} = renderMarkAsRead({isScrolledToEnd: false});
        readNewestAction.mockClear();

        act(() => result.current.completeSkippedMarkAsRead());

        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, true);
    });

    it('does not complete a mark-as-read when none was skipped', () => {
        const {result} = renderMarkAsRead({isScrolledToEnd: true});
        readNewestAction.mockClear();

        act(() => result.current.completeSkippedMarkAsRead());

        expect(readNewestAction).not.toHaveBeenCalled();
    });

    it('marks read from a notification even when the app is not visible, and clears the referrer param', () => {
        mockIsVisible = false;
        mockReferrer = CONST.REFERRER.NOTIFICATION;

        renderMarkAsRead({isScrolledToEnd: true});

        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false);
        expect(NavigationMock.setParams).toHaveBeenCalledWith({referrer: undefined});
    });

    it('does not mark the report as read on report change when the app is visible but unfocused', () => {
        mockHasFocus = false;

        renderMarkAsRead({isScrolledToEnd: true});

        expect(readNewestAction).toHaveBeenCalledTimes(1);
        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false);
    });

    it('marks the report as read when the window regains focus after a message arrived while it was unfocused', () => {
        const readReport = {reportID: REPORT_ID, lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 10:00:00.000'} as OnyxTypes.Report;
        const reportWithNewMessage = {...readReport, lastVisibleActionCreated: '2023-01-01 11:00:00.000'} as OnyxTypes.Report;
        const incomingAction: OnyxTypes.ReportAction = {...createRandomReportAction(2), created: '2023-01-01 11:00:00.000', actorAccountID: 2};

        // The user is viewing the newest message of an already read report.
        mockIsUnread = false;
        const {rerender} = renderHook(
            (props: {report: OnyxTypes.Report; actions: OnyxTypes.ReportAction[]}) =>
                useMarkAsRead({
                    reportID: REPORT_ID,
                    report: props.report as OnyxEntry<OnyxTypes.Report>,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: props.actions,
                    isScrolledToEnd: true,
                    hasNewerActions: false,
                }),
            {initialProps: {report: readReport, actions: [] as OnyxTypes.ReportAction[]}},
        );
        readNewestAction.mockClear();

        // The user clicks into another desktop app, so the still-visible window loses focus without a visibility change.
        mockHasFocus = false;

        // A message from somebody else arrives while the window is unfocused, so the mark-as-read is skipped.
        mockIsUnread = true;
        rerender({report: reportWithNewMessage, actions: [incomingAction]});
        expect(readNewestAction).not.toHaveBeenCalled();

        // The user clicks back into the window, which regains focus without any visibility change.
        mockHasFocus = true;
        act(() => mockTriggerAppFocus?.());

        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, true);
    });

    it('should not mark the report as read on report change when the screen is unfocused and focus is required', () => {
        const readReport = {reportID: REPORT_ID, lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 10:00:00.000'} as OnyxTypes.Report;
        const reportWithNewMessage = {...readReport, lastVisibleActionCreated: '2023-01-01 11:00:00.000'} as OnyxTypes.Report;
        const incomingAction: OnyxTypes.ReportAction = {...createRandomReportAction(2), created: '2023-01-01 11:00:00.000', actorAccountID: 2};

        // The list stays mounted behind a details screen or modal, so the window keeps focus while the screen loses it.
        mockIsUnread = false;
        mockIsFocused = false;
        const {rerender} = renderHook(
            (props: {report: OnyxTypes.Report; actions: OnyxTypes.ReportAction[]}) =>
                useMarkAsRead({
                    reportID: REPORT_ID,
                    report: props.report as OnyxEntry<OnyxTypes.Report>,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: props.actions,
                    isScrolledToEnd: true,
                    hasNewerActions: false,
                    scopeKey: 'unfocusedScreen',
                    shouldRequireScreenFocus: true,
                }),
            {initialProps: {report: readReport, actions: [] as OnyxTypes.ReportAction[]}},
        );
        readNewestAction.mockClear();

        mockIsUnread = true;
        rerender({report: reportWithNewMessage, actions: [incomingAction]});

        expect(readNewestAction).not.toHaveBeenCalled();
    });

    it('should hold the mark-as-read on mount while the screen is unfocused and focus is required, and mark read once it is focused', () => {
        // Given an unread report whose list mounts in an RHP that sits under another screen, e.g. after Clear cache and restart
        mockIsFocused = false;
        const {rerender} = renderMarkAsRead({isScrolledToEnd: true, scopeKey: 'unfocusedScreen', shouldRequireScreenFocus: true});

        // Then it isn't marked read, because the user can't see it
        expect(readNewestAction).not.toHaveBeenCalled();

        // When the user goes back to that screen
        mockIsFocused = true;
        rerender(undefined);

        // Then it's marked read
        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false);
    });

    it('should still mark the report as read on mount while unfocused when focus is not required', () => {
        // Given an unread report in the central pane, which stays visible while an RHP covers its navigation focus
        mockIsFocused = false;

        // When its list mounts
        renderMarkAsRead({isScrolledToEnd: true});

        // Then it's marked read as before
        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false);
    });

    it('does not mark the report as read when the window regains focus while newer actions are still unloaded', () => {
        const readReport = {reportID: REPORT_ID, lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 10:00:00.000'} as OnyxTypes.Report;
        const reportWithNewMessage = {...readReport, lastVisibleActionCreated: '2023-01-01 11:00:00.000'} as OnyxTypes.Report;
        const incomingAction: OnyxTypes.ReportAction = {...createRandomReportAction(2), created: '2023-01-01 11:00:00.000', actorAccountID: 2};

        // The user is at the end of an older paginated slice, so newer actions exist but are not loaded yet.
        mockIsUnread = false;
        const {rerender} = renderHook(
            (props: {report: OnyxTypes.Report; actions: OnyxTypes.ReportAction[]}) =>
                useMarkAsRead({
                    reportID: REPORT_ID,
                    report: props.report as OnyxEntry<OnyxTypes.Report>,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: props.actions,
                    isScrolledToEnd: true,
                    hasNewerActions: true,
                }),
            {initialProps: {report: readReport, actions: [] as OnyxTypes.ReportAction[]}},
        );
        readNewestAction.mockClear();

        mockHasFocus = false;
        mockIsUnread = true;
        rerender({report: reportWithNewMessage, actions: [incomingAction]});

        // Regaining focus must not consume the unread state of the newer actions the user has never seen.
        mockHasFocus = true;
        act(() => mockTriggerAppFocus?.());

        expect(readNewestAction).not.toHaveBeenCalled();
    });

    it('should not mark the report as read on mount when newer actions are still unloaded', () => {
        renderMarkAsRead({hasNewerActions: true});

        expect(readNewestAction).not.toHaveBeenCalled();
    });

    it('does not complete a skipped mark-as-read while newer actions are unloaded, and completes it once they load', () => {
        // Given a chat that opened at its unread divider with newer pages still on the server, so the read was skipped
        const {result, rerender} = renderHook(
            (props: {hasNewerActions: boolean}) =>
                useMarkAsRead({
                    reportID: REPORT_ID,
                    report: REPORT as OnyxEntry<OnyxTypes.Report>,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: [],
                    isScrolledToEnd: true,
                    hasNewerActions: props.hasNewerActions,
                }),
            {initialProps: {hasNewerActions: true}},
        );

        // When the divider is seen while the newer pages are not loaded
        act(() => result.current.completeSkippedMarkAsRead());

        // Then the read waits, because it would also mark the unloaded messages as read
        expect(readNewestAction).not.toHaveBeenCalled();

        // When the last newer page loads without changing anything on screen, so the divider isn't reported as seen again
        rerender({hasNewerActions: false});

        // Then the skipped read completes on its own, because the user is still at the bottom and nothing else would retry it
        expect(readNewestAction).toHaveBeenCalledTimes(1);
        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, true);
    });

    it('does not complete a skipped read when the user marked a message unread before the last newer page loads', () => {
        // Given a read skipped while newer pages were on the server, with the user at the loaded bottom
        const {result, rerender} = renderHook(
            (props: {hasNewerActions: boolean}) =>
                useMarkAsRead({
                    reportID: REPORT_ID,
                    report: REPORT as OnyxEntry<OnyxTypes.Report>,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: [],
                    isScrolledToEnd: true,
                    hasNewerActions: props.hasNewerActions,
                }),
            {initialProps: {hasNewerActions: true}},
        );

        // When the user marks a message as unread, and only then the last newer page loads and the list shows the divider
        act(() => {
            DeviceEventEmitter.emit(`unreadAction_${REPORT_ID}`, '2023-01-01 10:30:00.000');
        });
        rerender({hasNewerActions: false});
        act(() => result.current.completeSkippedMarkAsRead());

        // Then the chat stays unread, because the skipped read would overwrite the user's own unread choice
        expect(readNewestAction).not.toHaveBeenCalled();
    });

    it('does not complete a skipped read when the last newer page loads while the user reads above the bottom', () => {
        // Given a read skipped while newer pages were on the server, and the user has scrolled up away from the bottom
        const {rerender} = renderHook(
            (props: {hasNewerActions: boolean}) =>
                useMarkAsRead({
                    reportID: REPORT_ID,
                    report: REPORT as OnyxEntry<OnyxTypes.Report>,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: [],
                    isScrolledToEnd: false,
                    hasNewerActions: props.hasNewerActions,
                }),
            {initialProps: {hasNewerActions: true}},
        );

        // When the last newer page loads
        rerender({hasNewerActions: false});

        // Then the chat stays unread, because the user hasn't reached the newest messages
        expect(readNewestAction).not.toHaveBeenCalled();
    });

    it('does not complete a skipped read when the last newer page loads after the user left the chat screen', () => {
        // Given a read skipped while newer pages were on the server
        const {rerender} = renderHook(
            (props: {hasNewerActions: boolean}) =>
                useMarkAsRead({
                    reportID: REPORT_ID,
                    report: REPORT as OnyxEntry<OnyxTypes.Report>,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: [],
                    isScrolledToEnd: true,
                    hasNewerActions: props.hasNewerActions,
                }),
            {initialProps: {hasNewerActions: true}},
        );

        // When the user opens another screen on top of the chat, and only then the last newer page loads
        mockIsFocused = false;
        rerender({hasNewerActions: false});

        // Then the chat stays unread, because the user isn't looking at it
        expect(readNewestAction).not.toHaveBeenCalled();
    });

    it('does not complete an earlier skipped read after a new message already marked the chat as read', () => {
        // Given a read skipped while newer pages were on the server
        const {result, rerender} = renderHook(
            (props: {hasNewerActions: boolean; report: OnyxTypes.Report}) =>
                useMarkAsRead({
                    reportID: REPORT_ID,
                    report: props.report as OnyxEntry<OnyxTypes.Report>,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: [],
                    isScrolledToEnd: true,
                    hasNewerActions: props.hasNewerActions,
                }),
            {initialProps: {hasNewerActions: true, report: REPORT}},
        );

        // When the last page loads and a new message arrives while the user is at the bottom, which reads the chat
        rerender({hasNewerActions: false, report: {...REPORT, lastVisibleActionCreated: '2099-01-01 00:00:00.000'}});
        expect(readNewestAction).toHaveBeenCalledTimes(1);

        // When the user later marks a message as unread and the list shows its divider
        act(() => result.current.completeSkippedMarkAsRead());

        // Then the chat stays unread, because the skipped read was already covered by the read above
        expect(readNewestAction).toHaveBeenCalledTimes(1);
    });

    it('does not complete a read held back while the first load was pending once that load shows the report is read', () => {
        // Given a report shown before its first load, for example from the search results, without a read time, so it looks unread
        // and its read is held back until the load finishes
        const reportBeforeLoad: OnyxTypes.Report = {reportID: REPORT_ID};
        const {rerender} = renderHook(
            (props: {hasNewerActions: boolean; report: OnyxTypes.Report}) =>
                useMarkAsRead({
                    reportID: REPORT_ID,
                    report: props.report,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: [],
                    isScrolledToEnd: true,
                    hasNewerActions: props.hasNewerActions,
                }),
            {initialProps: {hasNewerActions: true, report: reportBeforeLoad}},
        );
        expect(readNewestAction).not.toHaveBeenCalled();

        // When the load finishes and brings the read time, which shows the report was already read
        mockIsUnread = false;
        rerender({hasNewerActions: false, report: REPORT});

        // Then no read is sent, since a read now would only hold back the next request
        expect(readNewestAction).not.toHaveBeenCalled();
    });

    describe('before the first load of the session', () => {
        type FirstLoadProps = {shouldWaitForFirstLoad: boolean; hasNewerActions?: boolean; isScrolledToEnd?: boolean; report?: OnyxTypes.Report};

        function renderBeforeFirstLoad(initialProps: FirstLoadProps, shouldRequireScreenFocus = false) {
            return renderHook(
                (props: FirstLoadProps) =>
                    useMarkAsRead({
                        reportID: REPORT_ID,
                        report: props.report ?? REPORT,
                        transactionThreadReport: undefined,
                        sortedVisibleReportActions: [],
                        isScrolledToEnd: props.isScrolledToEnd ?? true,
                        hasNewerActions: props.hasNewerActions ?? false,
                        shouldWaitForFirstLoad: props.shouldWaitForFirstLoad,
                        shouldRequireScreenFocus,
                    }),
                {initialProps},
            );
        }

        beforeEach(() => {
            jest.useFakeTimers();
            jest.setSystemTime(new Date('2023-01-02T10:00:00.000Z'));
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        it('reads a report longer than the panel up to its opening once the load and the newer pages after it are in', () => {
            // Given an unread report opened from stored data, whose end turns out to be out of view once it is laid out
            const {rerender} = renderBeforeFirstLoad({shouldWaitForFirstLoad: true});
            rerender({shouldWaitForFirstLoad: true, isScrolledToEnd: false});

            // When the first load succeeds later but newer pages are still missing
            jest.setSystemTime(new Date('2023-01-02T10:30:00.000Z'));
            rerender({shouldWaitForFirstLoad: false, hasNewerActions: true, isScrolledToEnd: false});

            // Then the read still waits, because it would also cover the comments of those pages
            expect(readNewestAction).not.toHaveBeenCalled();

            // When the last newer page comes in
            rerender({shouldWaitForFirstLoad: false, hasNewerActions: false, isScrolledToEnd: false});

            // Then the report is read as of its opening, so a comment written after that stays unread below the fold
            expect(readNewestAction).toHaveBeenCalledTimes(1);
            expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, true, false, getDBTimeWithSkew('2023-01-02T10:00:00.000Z'));
        });

        it('reads the newest comment when the user is at the end after the load', () => {
            // Given an unread report opened from stored data that fits on the screen
            const {rerender} = renderBeforeFirstLoad({shouldWaitForFirstLoad: true});

            // When the first load succeeds
            rerender({shouldWaitForFirstLoad: false});

            // Then the report is read once, up to now, because everything the load brought is on screen
            expect(readNewestAction).toHaveBeenCalledTimes(1);
            expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, true);
        });

        it.each([
            [
                'in another window',
                () => {
                    mockHasFocus = false;
                },
                () => {
                    mockHasFocus = true;
                    mockTriggerAppFocus?.();
                },
            ],
            [
                'on another screen',
                () => {
                    mockIsFocused = false;
                },
                () => {
                    mockIsFocused = true;
                },
            ],
        ])('reads the report when the user is back, if the load finished while the user was %s', (_name, leave, comeBack) => {
            // Given an unread report opened from stored data, with its end out of view
            const {rerender} = renderBeforeFirstLoad({shouldWaitForFirstLoad: true}, true);
            rerender({shouldWaitForFirstLoad: true, isScrolledToEnd: false});

            // When the user leaves and the first load succeeds meanwhile
            leave();
            rerender({shouldWaitForFirstLoad: false, isScrolledToEnd: false});

            // Then nothing is read, because the user is not looking
            expect(readNewestAction).not.toHaveBeenCalled();

            // When the user comes back
            act(() => comeBack());
            rerender({shouldWaitForFirstLoad: false, isScrolledToEnd: false});

            // Then the held read is done, because nothing else would do it before the user scrolls to the end
            expect(readNewestAction).toHaveBeenCalledTimes(1);
        });

        it('reads a report that was opened under another screen and then shown before the load', () => {
            // Given an unread report mounted under another screen
            mockIsFocused = false;
            const {rerender} = renderBeforeFirstLoad({shouldWaitForFirstLoad: true}, true);

            // When the user closes that screen and then the first load succeeds
            mockIsFocused = true;
            rerender({shouldWaitForFirstLoad: true});
            rerender({shouldWaitForFirstLoad: false});

            // Then the report is read
            expect(readNewestAction).toHaveBeenCalledTimes(1);
        });

        it('keeps a report opened at an older comment unread when the newer pages come in', () => {
            // Given an unread report opened from a link to an older comment, with the newer pages missing
            const {rerender} = renderBeforeFirstLoad({shouldWaitForFirstLoad: true, hasNewerActions: true});
            rerender({shouldWaitForFirstLoad: true, hasNewerActions: true, isScrolledToEnd: false});

            // When the first load succeeds and then the last newer page comes in
            rerender({shouldWaitForFirstLoad: false, hasNewerActions: true, isScrolledToEnd: false});
            rerender({shouldWaitForFirstLoad: false, hasNewerActions: false, isScrolledToEnd: false});

            // Then the report stays unread, because the user is still at the older comment
            expect(readNewestAction).not.toHaveBeenCalled();
        });

        it('keeps a report that looked read unread when the load brings a comment below the fold', () => {
            // Given a report that is read as far as this device knows, with its end out of view
            mockIsUnread = false;
            const {rerender} = renderBeforeFirstLoad({shouldWaitForFirstLoad: true});
            rerender({shouldWaitForFirstLoad: true, isScrolledToEnd: false});

            // When the first load brings a newer comment
            mockIsUnread = true;
            const reportWithNewComment = {...REPORT, lastVisibleActionCreated: '2023-01-01 12:00:00.000'};
            rerender({shouldWaitForFirstLoad: true, isScrolledToEnd: false, report: reportWithNewComment});
            rerender({shouldWaitForFirstLoad: false, isScrolledToEnd: false, report: reportWithNewComment});

            // Then the report stays unread, because opening it had nothing to read and the user has not reached the comment
            expect(readNewestAction).not.toHaveBeenCalled();
        });

        it('does not finish the held read after the user marked a comment as unread', () => {
            // Given an unread report opened from stored data, with its end out of view
            const {rerender} = renderBeforeFirstLoad({shouldWaitForFirstLoad: true});
            rerender({shouldWaitForFirstLoad: true, isScrolledToEnd: false});

            // When the user marks a comment as unread before the first load succeeds
            act(() => {
                DeviceEventEmitter.emit(`unreadAction_${REPORT_ID}`, '2023-01-01 10:30:00.000');
            });
            rerender({shouldWaitForFirstLoad: false, isScrolledToEnd: false});

            // Then the report stays unread, because that is what the user chose
            expect(readNewestAction).not.toHaveBeenCalled();
        });

        it('does not finish the held read after a comment was marked as unread in another tab', () => {
            // Given an unread report opened from stored data, with its end out of view
            const {rerender} = renderBeforeFirstLoad({shouldWaitForFirstLoad: true});
            rerender({shouldWaitForFirstLoad: true, isScrolledToEnd: false});

            // And the first load finished while the user was in another window
            mockHasFocus = false;
            rerender({shouldWaitForFirstLoad: false, isScrolledToEnd: false});

            // When a comment is marked as unread there, which only syncs the read time here, and the user comes back
            const reportMarkedAsUnread = {...REPORT, lastReadTime: '2022-12-31 09:59:59.999'};
            rerender({shouldWaitForFirstLoad: false, isScrolledToEnd: false, report: reportMarkedAsUnread});
            mockHasFocus = true;
            act(() => mockTriggerAppFocus?.());
            rerender({shouldWaitForFirstLoad: false, isScrolledToEnd: false, report: reportMarkedAsUnread});

            // Then the report stays unread, because that is what the user chose
            expect(readNewestAction).not.toHaveBeenCalled();
        });

        it('does not finish the held read after the same comment was marked as unread again in another tab', () => {
            // Given an unread report opened from stored data, with its end out of view
            const {rerender} = renderBeforeFirstLoad({shouldWaitForFirstLoad: true});
            rerender({shouldWaitForFirstLoad: true, isScrolledToEnd: false});

            // And the first load finished while the user was in another window
            mockHasFocus = false;
            rerender({shouldWaitForFirstLoad: false, isScrolledToEnd: false});

            // When the report is read there and the same comment is marked as unread again, which ends at the same read time
            mockIsUnread = false;
            rerender({shouldWaitForFirstLoad: false, isScrolledToEnd: false, report: {...REPORT, lastReadTime: '2023-01-02 09:00:00.000'}});
            mockIsUnread = true;
            rerender({shouldWaitForFirstLoad: false, isScrolledToEnd: false});

            // And the user comes back
            mockHasFocus = true;
            act(() => mockTriggerAppFocus?.());
            rerender({shouldWaitForFirstLoad: false, isScrolledToEnd: false});

            // Then the report stays unread, because that is what the user chose
            expect(readNewestAction).not.toHaveBeenCalled();
        });

        it('does not finish the held read when the report was read later on another device', () => {
            // Given an unread report opened from stored data, with its end out of view
            const {rerender} = renderBeforeFirstLoad({shouldWaitForFirstLoad: true});
            rerender({shouldWaitForFirstLoad: true, isScrolledToEnd: false});

            // When the first load brings a read time from after the opening and a comment that is newer still
            const report = {...REPORT, lastReadTime: '2023-01-02 10:10:00.000', lastVisibleActionCreated: '2023-01-02 10:20:00.000'};
            rerender({shouldWaitForFirstLoad: false, isScrolledToEnd: false, report});

            // Then no read is sent, because the time of the opening would move the read time back
            expect(readNewestAction).not.toHaveBeenCalled();
        });

        it('drops the held read when the load only shows that the report is read', () => {
            // Given an unread report opened from stored data, with its end out of view
            const {rerender} = renderBeforeFirstLoad({shouldWaitForFirstLoad: true});
            rerender({shouldWaitForFirstLoad: true, isScrolledToEnd: false});

            // When the first load brings a read time that covers every comment, without a new comment
            mockIsUnread = false;
            rerender({shouldWaitForFirstLoad: false, isScrolledToEnd: false, report: {...REPORT, lastReadTime: '2023-01-02 09:00:00.000'}});

            // Then no read is sent, because there is nothing left to read
            expect(readNewestAction).not.toHaveBeenCalled();
        });
    });

    describe('when a page saved on an earlier visit still claims the newest end', () => {
        // Newest first, as the list sorts them. Only READ_ACTION is older than REPORT.lastReadTime.
        const READ_ACTION = {...createRandomReportAction(10), reportActionID: '10', created: '2023-01-01 09:00:00.000'};
        const MARKED_UNREAD_ACTION = {...createRandomReportAction(15), reportActionID: '15', created: '2023-01-01 10:30:00.000'};
        const UNREAD_ACTION = {...createRandomReportAction(20), reportActionID: '20', created: '2023-01-01 11:00:00.000'};

        type StalePageProps = {report: OnyxTypes.Report; sortedVisibleReportActions: OnyxTypes.ReportAction[]; oldestUnreadReportActionID?: string; hasReportLoadFinished?: boolean};

        function renderWithAnchor(initialProps: StalePageProps) {
            return renderHook(
                (props: StalePageProps) =>
                    useMarkAsRead({
                        reportID: REPORT_ID,
                        report: props.report as OnyxEntry<OnyxTypes.Report>,
                        transactionThreadReport: undefined,
                        sortedVisibleReportActions: props.sortedVisibleReportActions,
                        isScrolledToEnd: true,
                        hasNewerActions: false,
                        oldestUnreadReportActionID: props.oldestUnreadReportActionID,
                        hasReportLoadFinished: props.hasReportLoadFinished,
                    }),
                {initialProps, wrapper: PreloadedTabWrapper},
            );
        }

        async function setPages(pages: string[][]) {
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${REPORT_ID}`, pages);
                await waitForBatchedUpdates();
            });
        }

        beforeEach(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${REPORT_ID}`, [[CONST.PAGINATION_START_ID, READ_ACTION.reportActionID, CONST.PAGINATION_END_ID]]);
            await waitForBatchedUpdates();
        });

        afterEach(async () => {
            await Onyx.clear();
        });

        it('does not mark read on open while an unread action is in no page, and marks read once OpenReport brings its page', async () => {
            // Given a message that arrived after the saved page, so the page still ends at the newest marker but does not hold it
            const props = {report: REPORT, sortedVisibleReportActions: [UNREAD_ACTION, READ_ACTION], oldestUnreadReportActionID: UNREAD_ACTION.reportActionID};
            const {rerender} = renderWithAnchor(props);

            // Then the chat is not read on open, because the server may hold more messages than the loaded list shows
            expect(readNewestAction).not.toHaveBeenCalled();

            // When OpenReport returns a page that holds the unread message and reaches the newest one
            await setPages([[CONST.PAGINATION_START_ID, UNREAD_ACTION.reportActionID, READ_ACTION.reportActionID, CONST.PAGINATION_END_ID]]);
            rerender(props);

            // Then the chat is read, as it would have been on open
            expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false);
        });

        it('marks read on open when the oldest unread action is in the saved page, even if a newer unread action is in no page', async () => {
            // Given a message marked as unread inside the saved page, and a newer message that arrived while the app was open, so it is in no page
            const props = {
                report: REPORT,
                sortedVisibleReportActions: [UNREAD_ACTION, MARKED_UNREAD_ACTION, READ_ACTION],
                oldestUnreadReportActionID: MARKED_UNREAD_ACTION.reportActionID,
            };
            await setPages([[CONST.PAGINATION_START_ID, MARKED_UNREAD_ACTION.reportActionID, READ_ACTION.reportActionID, CONST.PAGINATION_END_ID]]);

            // When the chat opens
            renderWithAnchor(props);

            // Then it is read on open, as before. The saved page holds the message the list opens at, so it is not out of date, and
            // waiting for the newer message's page would never end, because nothing fetches a page for a message the list already shows.
            expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false);
        });

        it('does not read the chat again when a later "Mark as unread" shows the divider', async () => {
            // Given a read that waited for the unread page and completed once it arrived
            const props = {report: REPORT, sortedVisibleReportActions: [UNREAD_ACTION, READ_ACTION], oldestUnreadReportActionID: UNREAD_ACTION.reportActionID};
            const {result, rerender} = renderWithAnchor(props);
            await setPages([[CONST.PAGINATION_START_ID, UNREAD_ACTION.reportActionID, READ_ACTION.reportActionID, CONST.PAGINATION_END_ID]]);
            rerender(props);
            expect(readNewestAction).toHaveBeenCalledTimes(1);

            // When the user marks a message as unread and the list shows its divider
            act(() => result.current.completeSkippedMarkAsRead());

            // Then the chat stays unread, because the read that waited already happened
            expect(readNewestAction).toHaveBeenCalledTimes(1);
        });

        it('does not mark read when the user marked a message unread before OpenReport brings the unread page', async () => {
            // Given a chat that opened while an unread message is in no page, so the read waits for OpenReport
            const props = {report: REPORT, sortedVisibleReportActions: [UNREAD_ACTION, READ_ACTION], oldestUnreadReportActionID: UNREAD_ACTION.reportActionID};
            const {rerender} = renderWithAnchor(props);

            // When the user marks a message as unread, and only then OpenReport brings the page
            act(() => {
                DeviceEventEmitter.emit(`unreadAction_${REPORT_ID}`, '2023-01-01 08:59:59.999');
            });
            await setPages([[CONST.PAGINATION_START_ID, UNREAD_ACTION.reportActionID, READ_ACTION.reportActionID, CONST.PAGINATION_END_ID]]);
            rerender(props);

            // Then the chat stays unread, because the read that waited for the page would overwrite the user's own unread choice
            expect(readNewestAction).not.toHaveBeenCalled();
        });

        it('still marks read a message that arrives while the chat is open, though it is in no page either', () => {
            // Given a chat that opened with nothing unread
            mockIsUnread = false;
            const {rerender} = renderWithAnchor({report: {...REPORT, lastVisibleActionCreated: REPORT.lastReadTime}, sortedVisibleReportActions: [READ_ACTION]});

            // When a new message arrives while the user is at the newest end. Messages from Pusher are not added to pages.
            mockIsUnread = true;
            rerender({report: REPORT, sortedVisibleReportActions: [UNREAD_ACTION, READ_ACTION], oldestUnreadReportActionID: UNREAD_ACTION.reportActionID});

            // Then it is read right away, as before
            expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false);
        });

        it('marks read on open while offline, because OpenReport cannot bring the unread page until the app reconnects', () => {
            // Given the same saved page, opened while offline
            mockIsOffline = true;

            // When the chat opens
            renderWithAnchor({report: REPORT, sortedVisibleReportActions: [UNREAD_ACTION, READ_ACTION], oldestUnreadReportActionID: UNREAD_ACTION.reportActionID});

            // Then it is read on open, as before, instead of staying unread until the app reconnects
            expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false);
        });

        it('keeps waiting when the app goes offline after opening, and marks read once the page arrives after reconnecting', async () => {
            // Given a chat opened online while an unread message is in no page
            const props = {report: REPORT, sortedVisibleReportActions: [UNREAD_ACTION, READ_ACTION], oldestUnreadReportActionID: UNREAD_ACTION.reportActionID};
            const {rerender} = renderWithAnchor(props);

            // When the connection drops before OpenReport brings the page
            mockIsOffline = true;
            rerender(props);

            // Then the chat is still not read, because the queued OpenReport can still bring newer messages once the app reconnects
            expect(readNewestAction).not.toHaveBeenCalled();

            // When the app reconnects and OpenReport brings the page
            mockIsOffline = false;
            await setPages([[CONST.PAGINATION_START_ID, UNREAD_ACTION.reportActionID, READ_ACTION.reportActionID, CONST.PAGINATION_END_ID]]);
            rerender(props);

            // Then the chat is read
            expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false);
        });

        it('marks read once OpenReport fails, though the unread action is still in no page', () => {
            // Given a chat opened while an unread message is in no page, and OpenReport still loading
            const props = {report: REPORT, sortedVisibleReportActions: [UNREAD_ACTION, READ_ACTION], oldestUnreadReportActionID: UNREAD_ACTION.reportActionID};
            const {rerender} = renderWithAnchor(props);
            expect(readNewestAction).not.toHaveBeenCalled();

            // When OpenReport fails, so the saved page stays as it was
            rerender({...props, hasReportLoadFinished: true});

            // Then the chat is read, instead of staying unread until it is opened again
            expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false);
        });

        it('marks read on open when OpenReport failed before the list mounted', () => {
            // Given an unread message in no page, and an OpenReport that failed while the skeleton showed, so the saved page stays as it was
            const props = {
                report: REPORT,
                sortedVisibleReportActions: [UNREAD_ACTION, READ_ACTION],
                oldestUnreadReportActionID: UNREAD_ACTION.reportActionID,
                hasReportLoadFinished: true,
            };

            // When the list mounts after the skeleton
            renderWithAnchor(props);

            // Then the chat is read on open, because no OpenReport is left to bring a newer page and nothing else would end the wait
            expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, false);
        });
    });

    it('should not mark the report as read on mount when the list is not scrolled to the end', () => {
        renderMarkAsRead({isScrolledToEnd: false});

        expect(readNewestAction).not.toHaveBeenCalled();
    });

    it('should not mark the report as read on report change when the list is not scrolled to the end', () => {
        const readReport = {reportID: REPORT_ID, lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 10:00:00.000'} as OnyxTypes.Report;
        const reportWithNewMessage = {...readReport, lastVisibleActionCreated: '2023-01-01 11:00:00.000'} as OnyxTypes.Report;
        const incomingAction: OnyxTypes.ReportAction = {...createRandomReportAction(2), created: '2023-01-01 11:00:00.000', actorAccountID: 2};

        mockIsUnread = false;
        const {rerender} = renderHook(
            (props: {report: OnyxTypes.Report; actions: OnyxTypes.ReportAction[]}) =>
                useMarkAsRead({
                    reportID: REPORT_ID,
                    report: props.report as OnyxEntry<OnyxTypes.Report>,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: props.actions,
                    isScrolledToEnd: false,
                    hasNewerActions: false,
                    scopeKey: 'notScrolledToEnd',
                }),
            {initialProps: {report: readReport, actions: [] as OnyxTypes.ReportAction[]}},
        );
        readNewestAction.mockClear();

        mockIsUnread = true;
        rerender({report: reportWithNewMessage, actions: [incomingAction]});

        expect(readNewestAction).not.toHaveBeenCalled();
    });

    it('should mark the report as read on focus return when the unread action is only in the full action chain', () => {
        const readReport = {reportID: REPORT_ID, lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 10:00:00.000'} as OnyxTypes.Report;
        const reportWithNewMessage = {...readReport, lastVisibleActionCreated: '2023-01-01 11:00:00.000'} as OnyxTypes.Report;
        const incomingAction: OnyxTypes.ReportAction = {...createRandomReportAction(2), created: '2023-01-01 11:00:00.000', actorAccountID: 2};

        mockIsUnread = false;
        const {rerender} = renderHook(
            (props: {report: OnyxTypes.Report; actions: OnyxTypes.ReportAction[]}) =>
                useMarkAsRead({
                    reportID: REPORT_ID,
                    report: props.report as OnyxEntry<OnyxTypes.Report>,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: [],
                    sortedReportActions: props.actions,
                    isScrolledToEnd: true,
                    hasNewerActions: false,
                    scopeKey: 'fullChainScan',
                }),
            {initialProps: {report: readReport, actions: [] as OnyxTypes.ReportAction[]}},
        );
        readNewestAction.mockClear();

        mockHasFocus = false;
        mockIsUnread = true;
        rerender({report: reportWithNewMessage, actions: [incomingAction]});

        mockHasFocus = true;
        act(() => mockTriggerAppFocus?.());

        expect(readNewestAction).toHaveBeenCalledWith(REPORT_ID, true);
    });

    it('should keep tracking its own report when another surface mounts a different report under a different scope', () => {
        const reportA = {reportID: 'A', lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 10:00:00.000'} as OnyxTypes.Report;
        const reportAWithNewMessage = {...reportA, lastVisibleActionCreated: '2023-01-01 11:00:00.000'} as OnyxTypes.Report;
        const reportB = {reportID: 'B', lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 10:00:00.000'} as OnyxTypes.Report;

        mockIsUnread = false;
        const {rerender} = renderHook(
            (props: {report: OnyxTypes.Report}) =>
                useMarkAsRead({
                    reportID: 'A',
                    report: props.report as OnyxEntry<OnyxTypes.Report>,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: [],
                    isScrolledToEnd: true,
                    hasNewerActions: false,
                    scopeKey: 'chat',
                }),
            {initialProps: {report: reportA}},
        );

        renderHook(() =>
            useMarkAsRead({
                reportID: 'B',
                report: reportB as OnyxEntry<OnyxTypes.Report>,
                transactionThreadReport: undefined,
                sortedVisibleReportActions: [],
                isScrolledToEnd: true,
                hasNewerActions: false,
                scopeKey: 'moneyRequestReport',
            }),
        );
        readNewestAction.mockClear();

        mockIsUnread = true;
        rerender({report: reportAWithNewMessage});

        expect(readNewestAction).toHaveBeenCalledWith('A', expect.anything());
    });

    it('should resume tracking its own report after a concurrent list sharing its scope unmounts', () => {
        const reportA = {reportID: 'A', lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 10:00:00.000'} as OnyxTypes.Report;
        const reportAWithNewMessage = {...reportA, lastVisibleActionCreated: '2023-01-01 11:00:00.000'} as OnyxTypes.Report;
        const reportB = {reportID: 'B', lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 10:00:00.000'} as OnyxTypes.Report;

        mockIsUnread = false;
        const {rerender} = renderHook(
            (props: {report: OnyxTypes.Report}) =>
                useMarkAsRead({
                    reportID: 'A',
                    report: props.report as OnyxEntry<OnyxTypes.Report>,
                    transactionThreadReport: undefined,
                    sortedVisibleReportActions: [],
                    isScrolledToEnd: true,
                    hasNewerActions: false,
                    scopeKey: 'sharedScope',
                }),
            {initialProps: {report: reportA}},
        );

        // A second list of the same kind (e.g. the RHP over the central pane) takes over the scope, then closes.
        const rhpList = renderHook(() =>
            useMarkAsRead({
                reportID: 'B',
                report: reportB as OnyxEntry<OnyxTypes.Report>,
                transactionThreadReport: undefined,
                sortedVisibleReportActions: [],
                isScrolledToEnd: true,
                hasNewerActions: false,
                scopeKey: 'sharedScope',
            }),
        );
        rhpList.unmount();
        readNewestAction.mockClear();

        mockIsUnread = true;
        rerender({report: reportAWithNewMessage});

        expect(readNewestAction).toHaveBeenCalledWith('A', expect.anything());
    });

    it('should keep marking the visible report read while a hidden pre-mount of another report shares its scope', () => {
        // Given a visible report A and a hidden wide pre-mount of report B mounted later in the same scope
        const reportA = {reportID: 'A', lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 10:00:00.000'} as OnyxTypes.Report;
        const reportAWithNewMessage = {...reportA, lastVisibleActionCreated: '2023-01-01 11:00:00.000'} as OnyxTypes.Report;
        const reportB = {reportID: 'B', lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 10:00:00.000'} as OnyxTypes.Report;

        mockIsUnread = false;
        const {rerender} = renderMarkAsRead({reportID: 'A', report: reportA});
        renderMarkAsRead(
            {reportID: 'B', report: reportB},
            createHiddenPreMountWrapper(() => true),
        );
        readNewestAction.mockClear();

        // When a new message lands in the visible report A
        mockIsUnread = true;
        rerender({report: reportAWithNewMessage});

        // Then A is still marked read, because the hidden pre-mount did not take the scope over
        expect(readNewestAction).toHaveBeenCalledWith('A', expect.anything());
    });

    it('should take the scope and mark the report read once a hidden pre-mount is revealed', () => {
        // Given a visible report A and an unread hidden wide pre-mount of report B in the same scope
        const reportA = {reportID: 'A', lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 10:00:00.000'} as OnyxTypes.Report;
        const reportAWithNewMessage = {...reportA, lastVisibleActionCreated: '2023-01-01 11:00:00.000'} as OnyxTypes.Report;
        const reportB = {reportID: 'B', lastReadTime: '2023-01-01 10:00:00.000', lastVisibleActionCreated: '2023-01-01 11:00:00.000'} as OnyxTypes.Report;
        let isHiddenPreMount = true;

        mockIsUnread = false;
        const {rerender: rerenderA} = renderMarkAsRead({reportID: 'A', report: reportA});
        mockIsUnread = true;
        const {rerender: rerenderB} = renderMarkAsRead(
            {reportID: 'B', report: reportB},
            createHiddenPreMountWrapper(() => isHiddenPreMount),
        );
        expect(readNewestAction).not.toHaveBeenCalledWith('B', expect.anything());

        // When the submit reveals B (the wrapper reads isHiddenPreMount again on rerenderB)
        isHiddenPreMount = false;
        rerenderB(undefined);

        // Then B is marked read, as on a regular open, because the user now sees it
        expect(readNewestAction).toHaveBeenCalledWith('B', expect.anything());

        // And B owns the scope, so a new message in the covered report A is not marked read
        readNewestAction.mockClear();
        rerenderA({report: reportAWithNewMessage});
        expect(readNewestAction).not.toHaveBeenCalledWith('A', expect.anything());
    });

    describe('LHN unread telemetry', () => {
        const unreadChat = {
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.CHAT,
            lastReadTime: '2023-01-01 10:00:00.000',
            lastVisibleActionCreated: '2023-01-01 11:00:00.000',
            lastActorAccountID: 999,
            lastMessageText: 'hello',
        } as OnyxTypes.Report;

        let logInfoSpy: jest.SpyInstance;

        beforeEach(() => {
            logInfoSpy = jest.spyOn(Log, 'info').mockImplementation(() => {});
        });

        afterEach(() => {
            logInfoSpy.mockRestore();
        });

        it('logs when an unread chat is opened that the LHN did not show as unread', () => {
            // Given the LHN did not list the chat before it was opened
            mockLHNUnreadState = 'notListed';

            // When the chat is opened
            renderMarkAsRead({report: unreadChat});

            // Then the mismatch is logged with the fields needed to tell a stale LHN from a race
            expect(logInfoSpy).toHaveBeenCalledWith(
                '[LHNUnread] Opened unread report that LHN did not show as unread',
                false,
                expect.objectContaining({
                    reportID: REPORT_ID,
                    lhnUnreadState: 'notListed',
                    hasLastMessageText: true,
                    lastVisibleActionCreated: unreadChat.lastVisibleActionCreated,
                    lastReadTime: unreadChat.lastReadTime,
                    notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                }),
            );
        });

        it('does not log when the LHN showed the chat as unread', () => {
            // Given the LHN listed the chat as unread
            mockLHNUnreadState = 'unread';

            // When the chat is opened
            renderMarkAsRead({report: unreadChat});

            // Then nothing is logged
            expect(logInfoSpy).not.toHaveBeenCalled();
        });

        it('does not log for muted chats, own messages, or preloaded tabs', () => {
            mockLHNUnreadState = 'notListed';

            // Given a muted chat, when it is opened, then nothing is logged
            mockNotificationPreference = CONST.REPORT.NOTIFICATION_PREFERENCE.MUTE;
            renderMarkAsRead({report: unreadChat});
            expect(logInfoSpy).not.toHaveBeenCalled();
            mockNotificationPreference = CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS;

            // Given the last message is the current user's own, when it is opened, then nothing is logged
            renderMarkAsRead({report: {...unreadChat, lastActorAccountID: CURRENT_USER_ACCOUNT_ID} as OnyxTypes.Report});
            expect(logInfoSpy).not.toHaveBeenCalled();

            // Given the chat is mounted in a preloaded tab, when it mounts, then nothing is logged
            mockIsInPreloadedTab = true;
            renderMarkAsRead({report: unreadChat});
            expect(logInfoSpy).not.toHaveBeenCalled();
        });

        it('logs on reveal of a hidden wide pre-mount, not while it is hidden', () => {
            // Given an unread chat the LHN did not list, mounted hidden as a wide submit pre-mount
            mockLHNUnreadState = 'notListed';
            let isHiddenPreMount = true;
            const {rerender} = renderMarkAsRead(
                {report: unreadChat},
                createHiddenPreMountWrapper(() => isHiddenPreMount),
            );

            // Then nothing is logged while the user cannot see it
            expect(logInfoSpy).not.toHaveBeenCalled();

            // When the submit reveals it
            isHiddenPreMount = false;
            rerender(undefined);

            // Then the mismatch is logged once, as on a regular open
            expect(logInfoSpy).toHaveBeenCalledTimes(1);
            expect(logInfoSpy).toHaveBeenCalledWith('[LHNUnread] Opened unread report that LHN did not show as unread', false, expect.objectContaining({reportID: REPORT_ID}));
        });
    });
});
