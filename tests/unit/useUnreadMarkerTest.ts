import {act, renderHook} from '@testing-library/react-native';

import useUnreadMarker from '@hooks/useUnreadMarker';

import * as ReportActionsUtils from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import {DeviceEventEmitter} from 'react-native';

import {getFakeReportAction} from '../utils/ReportTestUtils';

const REPORT_ID = '1';
const CURRENT_USER_ACCOUNT_ID = 1;
const OTHER_USER_ACCOUNT_ID = 99;
const LAST_READ_TIME = '2023-01-01 10:00:00.000';

let mockIsAnonymousUser = false;
let mockLastReadTime: string = LAST_READ_TIME;
let mockLastReadTimeByReportID: Record<string, string> = {};
let mockOfflineWindow: {lastOfflineAt?: Date; lastOnlineAt?: Date} = {};

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: CURRENT_USER_ACCOUNT_ID}),
}));

jest.mock('@hooks/useNetworkWithOfflineStatus', () => ({
    __esModule: true,
    default: () => ({isOffline: false, lastOfflineAt: {current: mockOfflineWindow.lastOfflineAt}, lastOnlineAt: {current: mockOfflineWindow.lastOnlineAt}}),
}));

jest.mock('@hooks/useIsAnonymousUser', () => ({
    __esModule: true,
    default: () => mockIsAnonymousUser,
}));

// The hook subscribes to `${ONYXKEYS.COLLECTION.REPORT}${reportID}` twice with different selectors, so the mock
// applies the passed selector to a fake report. The implementation is set in beforeEach so it can use ONYXKEYS
// freely (a jest.mock factory cannot reference out-of-scope variables).
type FakeReport = Pick<OnyxTypes.Report, 'lastReadTime' | 'manuallyMarkedUnreadReportActionID'>;
type UseOnyxOptions = {selector?: (value: FakeReport | undefined) => unknown};
const mockUseOnyx = jest.fn<[unknown], [string, UseOnyxOptions?]>();
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string, options?: UseOnyxOptions) => mockUseOnyx(key, options),
}));

function makeAction(reportActionID: string, overrides: Partial<OnyxTypes.ReportAction> = {}): OnyxTypes.ReportAction {
    return getFakeReportAction(OTHER_USER_ACCOUNT_ID, {
        reportActionID,
        actorAccountID: OTHER_USER_ACCOUNT_ID,
        created: '2023-01-01 11:00:00.000',
        ...overrides,
    });
}

function renderUnreadMarker(params: Partial<Parameters<typeof useUnreadMarker>[0]> = {}) {
    const actions = params.sortedVisibleReportActions ?? [makeAction('m1')];
    return renderHook(() =>
        useUnreadMarker({
            reportID: REPORT_ID,
            sortedVisibleReportActions: actions,
            sortedReportActions: actions,
            oldestUnreadReportActionID: undefined,
            isScrolledOverThreshold: false,
            hasOnceLoadedReportActions: true,
            ...params,
        }),
    );
}

describe('useUnreadMarker', () => {
    beforeEach(() => {
        jest.restoreAllMocks();
        mockIsAnonymousUser = false;
        mockLastReadTime = LAST_READ_TIME;
        mockLastReadTimeByReportID = {};
        mockOfflineWindow = {};
        mockUseOnyx.mockImplementation((key, options) => {
            const reportID = key.replace(ONYXKEYS.COLLECTION.REPORT, '');
            const report: FakeReport = {lastReadTime: mockLastReadTimeByReportID[reportID] ?? mockLastReadTime};
            return [options?.selector ? options.selector(report) : report];
        });
    });

    it('returns [null, -1] for an anonymous user', () => {
        mockIsAnonymousUser = true;
        const {result} = renderUnreadMarker();

        expect(result.current.unreadMarkerReportActionID).toBeNull();
        expect(result.current.unreadMarkerReportActionIndex).toBe(-1);
    });

    it('places the marker on an unread message from another user', () => {
        const {result} = renderUnreadMarker({sortedVisibleReportActions: [makeAction('m1')]});

        expect(result.current.unreadMarkerReportActionID).toBe('m1');
        expect(result.current.unreadMarkerReportActionIndex).toBe(0);
    });

    describe.each([
        {actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION, originalMessage: {label: CONST.EXPORT_LABELS.NETSUITE, lastModified: '2023-01-01 11:00:00.000'}},
        {actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED, originalMessage: {actionableForAccountIDs: [OTHER_USER_ACCOUNT_ID]}},
    ])('informational $actionName', ({actionName, originalMessage}) => {
        it('does not use the informational action as an automatic unread pagination anchor', () => {
            // Given informational activity selected as the oldest unread by pagination
            const action = makeAction('informational', {actionName, message: {...originalMessage, type: 'TEXT', html: 'hey', text: 'test'}});

            // When the first page is shown
            const {result} = renderUnreadMarker({sortedVisibleReportActions: [action], oldestUnreadReportActionID: action.reportActionID, hasOnceLoadedReportActions: false});

            // Then pagination cannot bypass the automatic marker filter
            expect(result.current.unreadMarkerReportActionID).toBeNull();
        });

        it('filters offline informational activity without suppressing a real offline message', () => {
            // Given a read chat with informational activity received offline
            const read = makeAction('read', {created: '2023-01-01 09:00:00.000'});
            const informational = makeAction('informational', {actionName, message: {...originalMessage, type: 'TEXT', html: 'hey', text: 'test'}});
            jest.spyOn(ReportActionsUtils, 'wasMessageReceivedWhileOffline').mockImplementation((action) => action.reportActionID !== read.reportActionID);
            const {result, rerender} = renderHook(
                (actions: OnyxTypes.ReportAction[]) =>
                    useUnreadMarker({
                        reportID: REPORT_ID,
                        sortedVisibleReportActions: actions,
                        sortedReportActions: actions,
                        oldestUnreadReportActionID: undefined,
                        isScrolledOverThreshold: false,
                        hasOnceLoadedReportActions: true,
                    }),
                {initialProps: [informational, read]},
            );
            expect(result.current.unreadMarkerReportActionID).toBeNull();

            // When a real message is also received offline
            const comment = makeAction('offline-comment', {created: '2023-01-01 12:00:00.000'});
            rerender([comment, informational, read]);

            // Then the divider belongs to the real message, not the informational action
            expect(result.current.unreadMarkerReportActionID).toBe(comment.reportActionID);
        });
    });

    it('prefers the oldestUnread pagination anchor over the scan on first open when the scan finds nothing', () => {
        const readAction = makeAction('a', {created: '2023-01-01 09:00:00.000'});
        const {result} = renderUnreadMarker({
            sortedVisibleReportActions: [readAction],
            oldestUnreadReportActionID: 'a',
            hasOnceLoadedReportActions: false,
        });

        expect(result.current.unreadMarkerReportActionID).toBe('a');
        expect(result.current.unreadMarkerReportActionIndex).toBe(0);
    });

    it('drops the oldestUnread anchor on first open once "Mark all as read" covers the anchored message', () => {
        // Given a chat opened from cache while OpenReport is pending, with the "New" line on its pagination anchor
        const anchoredAction = makeAction('a', {created: '2023-01-01 11:00:00.000'});
        const {result} = renderUnreadMarker({
            sortedVisibleReportActions: [anchoredAction],
            oldestUnreadReportActionID: 'a',
            hasOnceLoadedReportActions: false,
        });
        expect(result.current.unreadMarkerReportActionID).toBe('a');

        // When "Mark all as read" reads this chat up to a time after the anchored message
        act(() => {
            DeviceEventEmitter.emit(CONST.EVENTS.MARK_ALL_AS_READ, {[REPORT_ID]: '2023-01-01 12:00:00.000'});
        });

        // Then the stale anchor no longer brings the "New" line back
        expect(result.current.unreadMarkerReportActionID).toBeNull();
        expect(result.current.unreadMarkerReportActionIndex).toBe(-1);
    });

    it('ignores the oldestUnread anchor once the report actions have loaded', () => {
        const readAction = makeAction('a', {created: '2023-01-01 09:00:00.000'});
        const {result} = renderUnreadMarker({
            sortedVisibleReportActions: [readAction],
            oldestUnreadReportActionID: 'a',
            hasOnceLoadedReportActions: true,
        });

        expect(result.current.unreadMarkerReportActionID).toBeNull();
        expect(result.current.unreadMarkerReportActionIndex).toBe(-1);
    });

    it('does not use the oldestUnread anchor on first open when the current user authored the anchored action', () => {
        // Given an action from the current user that is newer than the session's lastReadTime
        const selfAction = makeAction('a', {actorAccountID: CURRENT_USER_ACCOUNT_ID});

        // When the chat opens before the report actions have loaded
        const {result} = renderUnreadMarker({
            sortedVisibleReportActions: [selfAction],
            oldestUnreadReportActionID: 'a',
            hasOnceLoadedReportActions: false,
        });

        // Then no marker is shown because the current user authored the anchor action
        expect(result.current.unreadMarkerReportActionID).toBeNull();
        expect(result.current.unreadMarkerReportActionIndex).toBe(-1);
    });

    it('does not use the oldestUnread anchor on first open when the current user is the last actor of the anchored report preview', () => {
        // Given a report preview anchor where actorAccountID belongs to another user
        // and childLastActorAccountID belongs to the current user
        const reportPreviewAction = makeAction('a', {
            actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
            actorAccountID: OTHER_USER_ACCOUNT_ID,
            childLastActorAccountID: CURRENT_USER_ACCOUNT_ID,
        });

        // When the chat opens before the report actions have loaded
        const {result} = renderUnreadMarker({
            sortedVisibleReportActions: [reportPreviewAction],
            oldestUnreadReportActionID: 'a',
            hasOnceLoadedReportActions: false,
        });

        // Then no marker is shown, because report previews are attributed to their child report's last actor
        expect(result.current.unreadMarkerReportActionID).toBeNull();
        expect(result.current.unreadMarkerReportActionIndex).toBe(-1);
    });

    it('clears the marker when an unreadAction event advances the unread marker time past the message', () => {
        const {result} = renderUnreadMarker({sortedVisibleReportActions: [makeAction('m1')]});
        expect(result.current.unreadMarkerReportActionID).toBe('m1');

        act(() => {
            DeviceEventEmitter.emit(`unreadAction_${REPORT_ID}`, '2023-01-01 12:00:00.000');
        });

        expect(result.current.unreadMarkerReportActionID).toBeNull();
        expect(result.current.unreadMarkerReportActionIndex).toBe(-1);
    });

    it('clears the marker when "Mark all as read" includes this report', () => {
        // Given an open chat showing the "New" line on an unread message
        const {result} = renderUnreadMarker({sortedVisibleReportActions: [makeAction('m1')]});
        expect(result.current.unreadMarkerReportActionID).toBe('m1');

        // When "Mark all as read" reads this chat up to a later time
        act(() => {
            DeviceEventEmitter.emit(CONST.EVENTS.MARK_ALL_AS_READ, {[REPORT_ID]: '2023-01-01 12:00:00.000'});
        });

        // Then the "New" line goes away
        expect(result.current.unreadMarkerReportActionID).toBeNull();
        expect(result.current.unreadMarkerReportActionIndex).toBe(-1);
    });

    it('clears the offline marker when "Mark all as read" covers the message received while offline', () => {
        // Given the user just reconnected and a message sent while they were offline shows the "New" line
        mockOfflineWindow = {lastOfflineAt: new Date('2000-01-01T00:00:00Z'), lastOnlineAt: new Date('2100-01-01T00:00:00Z')};
        const {result} = renderUnreadMarker({sortedVisibleReportActions: [makeAction('m1')]});
        expect(result.current.unreadMarkerReportActionID).toBe('m1');

        // When "Mark all as read" reads this chat up to a time after that message
        act(() => {
            DeviceEventEmitter.emit(CONST.EVENTS.MARK_ALL_AS_READ, {[REPORT_ID]: '2023-01-01 12:00:00.000'});
        });

        // Then the offline "New" line goes away too
        expect(result.current.unreadMarkerReportActionID).toBeNull();
        expect(result.current.unreadMarkerReportActionIndex).toBe(-1);
    });

    it('keeps the marker when "Mark all as read" only includes other reports', () => {
        // Given an open chat showing the "New" line on an unread message
        const {result} = renderUnreadMarker({sortedVisibleReportActions: [makeAction('m1')]});

        // When "Mark all as read" only covers a different chat
        act(() => {
            DeviceEventEmitter.emit(CONST.EVENTS.MARK_ALL_AS_READ, {otherReport: '2023-01-01 12:00:00.000'});
        });

        // Then this chat keeps its "New" line
        expect(result.current.unreadMarkerReportActionID).toBe('m1');
    });

    it('does not move the marker back when "Mark all as read" sends an older time', () => {
        // Given an open chat that was already read past its newest message
        const {result} = renderUnreadMarker({sortedVisibleReportActions: [makeAction('m1')]});
        act(() => {
            DeviceEventEmitter.emit(`unreadAction_${REPORT_ID}`, '2023-01-01 12:00:00.000');
        });
        expect(result.current.unreadMarkerReportActionID).toBeNull();

        // When "Mark all as read" sends an older read time for it
        act(() => {
            DeviceEventEmitter.emit(CONST.EVENTS.MARK_ALL_AS_READ, {[REPORT_ID]: '2023-01-01 10:30:00.000'});
        });

        // Then the marker does not come back
        expect(result.current.unreadMarkerReportActionID).toBeNull();
    });

    it('still pushes the watermark past a new message received while caught up', () => {
        const oldMessage = makeAction('old', {created: '2023-01-01 09:00:00.000'});

        const {result, rerender} = renderHook(
            (sortedVisibleReportActions: OnyxTypes.ReportAction[]) =>
                useUnreadMarker({
                    reportID: REPORT_ID,
                    sortedVisibleReportActions,
                    sortedReportActions: sortedVisibleReportActions,
                    oldestUnreadReportActionID: undefined,
                    isScrolledOverThreshold: false,
                    hasOnceLoadedReportActions: true,
                }),
            {initialProps: [oldMessage]},
        );
        expect(result.current.unreadMarkerReportActionID).toBeNull();

        const incoming = makeAction('incoming', {created: '2023-01-01 11:00:00.000'});
        rerender([incoming, oldMessage]);
        expect(result.current.unreadMarkerReportActionID).toBeNull();
        rerender([incoming, oldMessage]);
        expect(result.current.unreadMarkerReportActionID).toBeNull();
    });

    it('seeds the marker from the switched-to report lastReadTime (one mount per report)', () => {
        // Setup: report 'A' was last read at 10:00 and 'B' at 12:00; one action from another user lands
        // at 11:00 — after A's read time (unread on A) but before B's read time (already read on B).
        mockLastReadTimeByReportID = {
            A: '2023-01-01 10:00:00.000',
            B: '2023-01-01 12:00:00.000',
        };
        const action = makeAction('msg', {created: '2023-01-01 11:00:00.000'});

        // Mounted on A: 11:00 is after A's 10:00 read time → unread → marker lands on the action.
        const {result: resultA} = renderUnreadMarker({reportID: 'A', sortedVisibleReportActions: [action], sortedReportActions: [action]});
        expect(resultA.current.unreadMarkerReportActionID).toBe('msg');
        expect(resultA.current.unreadMarkerReportActionIndex).toBe(0);

        // Mounted on B: 11:00 is before B's 12:00 read time → already read → no marker.
        const {result: resultB} = renderUnreadMarker({reportID: 'B', sortedVisibleReportActions: [action], sortedReportActions: [action]});
        expect(resultB.current.unreadMarkerReportActionID).toBeNull();
        expect(resultB.current.unreadMarkerReportActionIndex).toBe(-1);
    });

    it('should scan an oldest-first list from the end when isReversed is set', () => {
        const readAction = makeAction('read', {created: '2023-01-01 09:00:00.000'});
        const unreadAction = makeAction('unread', {created: '2023-01-01 11:00:00.000'});
        const oldestFirstActions = [readAction, unreadAction];

        const {result} = renderUnreadMarker({
            sortedVisibleReportActions: oldestFirstActions,
            sortedReportActions: oldestFirstActions,
            isReversed: true,
        });

        expect(result.current.unreadMarkerReportActionID).toBe('unread');
        expect(result.current.unreadMarkerReportActionIndex).toBe(1);
    });

    it('should find the same action in an oldest-first list as in the equivalent newest-first list', () => {
        const readAction = makeAction('read', {created: '2023-01-01 09:00:00.000'});
        const unreadAction = makeAction('unread', {created: '2023-01-01 11:00:00.000'});

        const newestFirst = [unreadAction, readAction];
        const {result: newestFirstResult} = renderUnreadMarker({sortedVisibleReportActions: newestFirst, sortedReportActions: newestFirst});

        const oldestFirst = [readAction, unreadAction];
        const {result: oldestFirstResult} = renderUnreadMarker({sortedVisibleReportActions: oldestFirst, sortedReportActions: oldestFirst, isReversed: true});

        expect(newestFirstResult.current.unreadMarkerReportActionID).toBe('unread');
        expect(oldestFirstResult.current.unreadMarkerReportActionID).toBe('unread');
    });

    describe('a report shown before its first load brought its read time', () => {
        // The search results hold the expenses and approvals of a report, but not its read time
        const approval = makeAction('approval', {actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED, created: '2023-01-01 08:00:00.000'});

        function renderShownBeforeLoad(initialProps: {actions: OnyxTypes.ReportAction[]; isLoaded: boolean; isMissing?: boolean}, isMissingUnreadState = true) {
            return renderHook(
                ({actions, isLoaded, isMissing = isMissingUnreadState}: {actions: OnyxTypes.ReportAction[]; isLoaded: boolean; isMissing?: boolean}) =>
                    useUnreadMarker({
                        reportID: REPORT_ID,
                        sortedVisibleReportActions: actions,
                        sortedReportActions: actions,
                        isReversed: true,
                        oldestUnreadReportActionID: undefined,
                        isScrolledOverThreshold: true,
                        hasOnceLoadedReportActions: isLoaded,
                        shouldWaitForFirstLoad: !isLoaded,
                        isMissingUnreadState: isMissing,
                    }),
                {initialProps},
            );
        }

        beforeEach(() => {
            mockLastReadTime = '';
        });

        it('shows no "New" line on a read report, before or after the load', () => {
            // Given a read report shown before its first load, so its read time is still empty
            const {result, rerender} = renderShownBeforeLoad({actions: [approval], isLoaded: false});

            // Then no action is taken as unread, as every action would be without a read time
            expect(result.current.unreadMarkerReportActionID).toBeNull();

            // When the load brings the read time, with an older comment by another person
            mockLastReadTime = LAST_READ_TIME;
            const oldComment = makeAction('old-comment', {created: '2023-01-01 09:00:00.000'});
            rerender({actions: [approval, oldComment], isLoaded: true});

            // Then the report still shows no "New" line, as when it is opened after the load
            expect(result.current.unreadMarkerReportActionID).toBeNull();
        });

        it('puts the "New" line above the unread comment the load brings and keeps it after the report is marked as read', () => {
            // Given a report shown before its first load
            const {result, rerender} = renderShownBeforeLoad({actions: [approval], isLoaded: false});
            expect(result.current.unreadMarkerReportActionID).toBeNull();

            // When the load brings the read time and a newer comment by another person
            mockLastReadTime = LAST_READ_TIME;
            const unreadComment = makeAction('unread-comment', {created: '2023-01-01 11:00:00.000'});
            rerender({actions: [approval, unreadComment], isLoaded: true});

            // Then the line sits above that comment
            expect(result.current.unreadMarkerReportActionID).toBe('unread-comment');

            // When the report is marked as read on that answer
            mockLastReadTime = '2023-01-01 12:00:00.000';
            rerender({actions: [approval, unreadComment], isLoaded: true});

            // Then the line stays where it was, as it does for a report opened after the load
            expect(result.current.unreadMarkerReportActionID).toBe('unread-comment');
        });

        it('keeps the "New" line of a report that was never read', () => {
            // Given a report shown before its first load
            const {result, rerender} = renderShownBeforeLoad({actions: [approval], isLoaded: false});

            // When the load says the report was never read
            rerender({actions: [approval], isLoaded: true});

            // Then the line sits above its first action by another person
            expect(result.current.unreadMarkerReportActionID).toBe('approval');

            // When the report is marked as read
            mockLastReadTime = '2023-01-01 12:00:00.000';
            rerender({actions: [approval], isLoaded: true});

            // Then the line stays
            expect(result.current.unreadMarkerReportActionID).toBe('approval');
        });

        it('shows the "New" line of the stored comments at once, and keeps it when the load agrees', () => {
            // Given an unread report whose read time and comments are stored
            mockLastReadTime = LAST_READ_TIME;
            const unreadComment = makeAction('unread-comment', {created: '2023-01-01 11:00:00.000'});
            const {result, rerender} = renderShownBeforeLoad({actions: [approval, unreadComment], isLoaded: false}, false);

            // Then the line does not wait for the load
            expect(result.current.unreadMarkerReportActionID).toBe('unread-comment');

            // When the load brings the same read time and the report is then marked as read
            rerender({actions: [approval, unreadComment], isLoaded: true});
            mockLastReadTime = '2023-01-01 12:00:00.000';
            rerender({actions: [approval, unreadComment], isLoaded: true});

            // Then the line stays where it was
            expect(result.current.unreadMarkerReportActionID).toBe('unread-comment');
        });

        it('keeps the "New" line of the stored comments when the user replies before the load', () => {
            // Given an unread report opened offline, with its line above the stored unread comment
            mockLastReadTime = LAST_READ_TIME;
            const unreadComment = makeAction('unread-comment', {created: '2023-01-01 11:00:00.000'});
            const {result, rerender} = renderShownBeforeLoad({actions: [approval, unreadComment], isLoaded: false}, false);

            // When the user's reply moves the stored read time to now
            mockLastReadTime = '2023-01-01 12:00:00.000';
            const reply = makeAction('reply', {created: '2023-01-01 12:00:00.000', actorAccountID: CURRENT_USER_ACCOUNT_ID});
            rerender({actions: [approval, unreadComment, reply], isLoaded: false});

            // Then the line stays, because the user is still in the report it was placed for
            expect(result.current.unreadMarkerReportActionID).toBe('unread-comment');
        });

        it('keeps the "New" line of the stored comments when the app learns before the load that a newer comment is missing', () => {
            // Given an unread report with its line above the stored unread comment
            mockLastReadTime = LAST_READ_TIME;
            const unreadComment = makeAction('unread-comment', {created: '2023-01-01 11:00:00.000'});
            const {result, rerender} = renderShownBeforeLoad({actions: [approval, unreadComment], isLoaded: false, isMissing: false});

            // When a newer last action time arrives without its comment, so the stored comments no longer look complete
            rerender({actions: [approval, unreadComment], isLoaded: false, isMissing: true});

            // Then the line stays, because it is above the first unread comment and must not blink until the load
            expect(result.current.unreadMarkerReportActionID).toBe('unread-comment');
        });

        it('shows no "New" line above a comment the user already read on another device', () => {
            // Given a report that is read as far as this device knows
            mockLastReadTime = LAST_READ_TIME;
            const {result, rerender} = renderShownBeforeLoad({actions: [approval], isLoaded: false}, false);

            // When the load brings a newer comment and a read time after it
            mockLastReadTime = '2023-01-01 12:00:00.000';
            const readComment = makeAction('read-comment', {created: '2023-01-01 11:00:00.000'});
            rerender({actions: [approval, readComment], isLoaded: false});
            expect(result.current.unreadMarkerReportActionID).toBeNull();
            rerender({actions: [approval, readComment], isLoaded: true});

            // Then no line shows, because the read time of the server decides
            expect(result.current.unreadMarkerReportActionID).toBeNull();
        });

        it('shows the line the user sets with "Mark as unread" before the load', () => {
            // Given a report shown before its first load, with its first read time set by the user marking a message as unread
            mockLastReadTime = LAST_READ_TIME;
            mockUseOnyx.mockImplementation((_key, options) => {
                const report: FakeReport = {lastReadTime: mockLastReadTime, manuallyMarkedUnreadReportActionID: 'marked'};
                return [options?.selector ? options.selector(report) : report];
            });

            // When the list renders without an answer, for example offline
            const {result} = renderShownBeforeLoad({actions: [approval, makeAction('marked')], isLoaded: false});

            // Then the line shows at once, because the user chose its place and no read time from the server is needed
            expect(result.current.unreadMarkerReportActionID).toBe('marked');
        });
    });
});
