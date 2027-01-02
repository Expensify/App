import type {ReportActionsReadinessSignals} from '@hooks/useReportActionsListModel';

import {computeReportActionsSkeletonState} from '@pages/inbox/report/ReportActionsListContext';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';

const report: OnyxTypes.Report = {
    reportID: '1234',
    reportName: 'Test report',
    ownerAccountID: 1,
};

const unreadReport: OnyxTypes.Report = {
    ...report,
    lastReadTime: '2026-01-01 00:00:00.000',
    lastVisibleActionCreated: '2026-01-02 00:00:00.000',
    lastMessageText: 'Unread message',
    lastActorAccountID: 2,
};

const readReport: OnyxTypes.Report = {
    ...report,
    lastReadTime: '2026-01-02 00:00:00.000',
    lastVisibleActionCreated: '2026-01-01 00:00:00.000',
    lastMessageText: 'Read message',
    lastActorAccountID: 2,
};

function createReadinessSignals(overrides: Partial<ReportActionsReadinessSignals> = {}): ReportActionsReadinessSignals {
    return {
        report,
        isOffline: false,
        reportActionIDFromRoute: undefined,
        transactionThreadReport: undefined,
        isReportArchived: false,
        isReportTransactionThread: false,
        shouldWaitForUnreadAnchor: true,
        isReportLoadPending: false,
        isWaitingForNewestPage: false,
        isLoadingOlderReportActions: false,
        hasLoadingOlderReportActionsError: false,
        hasOnceLoadedReportActions: false,
        isLoadingInitialReportActions: false,
        isLoadingApp: false,
        reportActionsLength: 0,
        hasOnlyCreatedAction: false,
        canPerformWriteAction: true,
        hasLoadedFromServer: false,
        oldestReportActionID: undefined,
        hasOlderActions: false,
        hasNewerActions: false,
        oldestUnreadReportAction: undefined,
        isSingleExpenseReport: false,
        isMissingReportActions: true,
        hasVisibleReportActionsData: false,
        derivedIsEmptyReport: undefined,
        hasUnreadConciergeMessageFromOthers: false,
        ...overrides,
    };
}

describe('computeReportActionsSkeletonState', () => {
    describe('first visit to a single expense draft', () => {
        const draft = {
            ...report,
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            transactionCount: 1,
        };
        const thread = {...report, reportID: '5678', parentReportID: draft.reportID, parentReportActionID: '42'};
        const readyDraft = createReadinessSignals({
            report: draft,
            shouldWaitForUnreadAnchor: false,
            isSingleExpenseReport: true,
            transactionThreadReport: thread,
            isMissingReportActions: false,
            hasVisibleReportActionsData: true,
            reportActionsLength: 1,
            hasOnlyCreatedAction: true,
            isReportLoadPending: true,
            isLoadingInitialReportActions: true,
            derivedIsEmptyReport: false,
        });

        it('shows the cached expense while the first report load is pending', () => {
            // Given the draft has no read timestamp yet and the only visible row can already show its expense
            // When the transaction thread becomes available before the report response
            const state = computeReportActionsSkeletonState(readyDraft, false, true);

            // Then there is no unread message to scroll to before displaying the expense
            expect(state).toMatchObject({shouldShowLoadingSkeleton: false, shouldShowDerivedTimingSkeleton: false, isShowingPendingDraft: true});
        });

        it('keeps the original wait outside the eligible expense view', () => {
            // Given a report with a cached CREATED row but no verified editable expense
            // When opening it through an ordinary list
            const state = computeReportActionsSkeletonState(readyDraft);

            // Then the list still waits for the report response
            expect(state.shouldShowLoadingSkeleton).toBe(true);
        });

        it('stops holding the read once the report load ends', () => {
            // Given the cached draft is already on screen
            const signals = {...readyDraft, isReportLoadPending: false, isLoadingInitialReportActions: false};

            // When the report load finishes without adding a comment
            const state = computeReportActionsSkeletonState(signals, true);

            // Then the expense remains mounted and the read can proceed
            expect(state).toMatchObject({shouldShowLoadingSkeleton: false, shouldShowDerivedTimingSkeleton: false, isShowingPendingDraft: false});
        });

        it.each([
            ['an older page', {hasOlderActions: true}],
            ['a report with no write access', {canPerformWriteAction: false}],
            ['an earlier load', {hasOnceLoadedReportActions: true}],
            ['an archived report', {isReportArchived: true}],
            ['an explicit thread marker', {transactionThreadReport: {...thread, manuallyMarkedUnreadReportActionID: '77'}}],
            ['a linked comment', {reportActionIDFromRoute: '12'}],
            ['missing actions', {isMissingReportActions: true}],
            ['a missing thread', {transactionThreadReport: undefined}],
            ['a cached comment', {hasOnlyCreatedAction: false}],
            ['a missing thread ID', {transactionThreadReport: {...thread, reportID: ''}}],
            ['a thread mention', {transactionThreadReport: {...thread, lastMentionedTime: '2026-01-01 00:00:00.000'}}],
            ['an unqueued request', {isReportLoadPending: false}],
            ['a different parent', {transactionThreadReport: {...thread, parentReportID: '77'}}],
            ['a pending app load', {isLoadingApp: true}],
            ['an unread anchor', {shouldWaitForUnreadAnchor: true}],
            ['a newer page', {hasNewerActions: true}],
            ['a manual marker', {report: {...draft, manuallyMarkedUnreadReportActionID: '33'}}],
            ['a mention', {report: {...draft, lastMentionedTime: '2026-01-01 00:00:00.000'}}],
            ['another transaction', {report: {...draft, transactionCount: 2}}],
            ['a submitted report', {report: {...draft, stateNum: CONST.REPORT.STATE_NUM.SUBMITTED}}],
            ['an earlier read', {report: {...draft, ...unreadReport, type: draft.type}}],
        ] as const)('keeps the loading skeleton for %s', (_reason, overrides) => {
            // Given the same cached row but a reason to wait for the report
            const signals = {...readyDraft, ...overrides};

            // When the report is first opened
            const state = computeReportActionsSkeletonState(signals, false, true);

            // Then partial data cannot bypass the existing loading rules
            expect(state.shouldShowLoadingSkeleton).toBe(true);
        });
    });

    it('keeps a displayed unread action visible while its report refreshes', () => {
        // Given a cached unread action has already been displayed before reconnecting.
        const signals = createReadinessSignals({
            report: unreadReport,
            hasOnceLoadedReportActions: true,
            reportActionsLength: 1,
            isMissingReportActions: false,
            isReportLoadPending: true,
            isLoadingInitialReportActions: true,
        });

        // When OpenReport refreshes that report after reconnecting, while the guard is already showing the list.
        const state = computeReportActionsSkeletonState(signals, true);

        // Then the existing list keeps its viewport instead of remounting behind a skeleton.
        expect(state.shouldShowLoadingSkeleton).toBe(false);
    });

    it('keeps a new mount of an unread report gated while OpenReport is pending, even after an earlier load', () => {
        // Given the report loaded earlier in this session, but only its newest action is cached now and it has unread messages.
        const signals = createReadinessSignals({
            report: unreadReport,
            hasOnceLoadedReportActions: true,
            reportActionsLength: 1,
            isMissingReportActions: false,
            isReportLoadPending: true,
            isLoadingInitialReportActions: true,
        });

        // When the report is opened again online and its list has not been displayed by this mount yet.
        const state = computeReportActionsSkeletonState(signals, false);

        // Then the skeleton waits for OpenReport so the list can mount at the first unread message instead of the newest one.
        expect(state.shouldShowLoadingSkeleton).toBe(true);
    });

    it('shows the app-load skeleton on a new mount but not once the list has been displayed', () => {
        // Given an app load is pending online for a report that loaded earlier in this session.
        const signals = createReadinessSignals({
            report: readReport,
            hasOnceLoadedReportActions: true,
            reportActionsLength: 2,
            isMissingReportActions: false,
            isLoadingApp: true,
        });

        // When the guard has not shown the list yet, and when it already shows it (an app load resuming on reconnect).
        const newMountState = computeReportActionsSkeletonState(signals, false);
        const displayedState = computeReportActionsSkeletonState(signals, true);

        // Then only the new mount waits, so a list on screen is never replaced and keeps its scroll position.
        expect(newMountState.shouldShowLoadingSkeleton).toBe(true);
        expect(displayedState.shouldShowLoadingSkeleton).toBe(false);
    });

    it('shows the loading skeleton for a pending OpenReport matching this report', () => {
        const state = computeReportActionsSkeletonState(
            createReadinessSignals({
                isReportLoadPending: true,
            }),
        );

        expect(state.shouldShowLoadingSkeleton).toBe(true);
    });

    it('does not show the loading skeleton when no OpenReport matching this report is pending', () => {
        const state = computeReportActionsSkeletonState(
            createReadinessSignals({
                isReportLoadPending: false,
            }),
        );

        expect(state.shouldShowLoadingSkeleton).toBe(false);
    });

    it('does not show the loading skeleton for a pending OpenReport while offline', () => {
        const state = computeReportActionsSkeletonState(
            createReadinessSignals({
                isOffline: true,
                isReportLoadPending: true,
            }),
        );

        expect(state.shouldShowLoadingSkeleton).toBe(false);
    });

    it('releases the loading skeleton after a terminal OpenReport failure', () => {
        const state = computeReportActionsSkeletonState(
            createReadinessSignals({
                isReportLoadPending: false,
            }),
        );

        expect(state.shouldShowLoadingSkeleton).toBe(false);
    });

    it('releases the unread initial load when no report load is pending', () => {
        const state = computeReportActionsSkeletonState(
            createReadinessSignals({
                report: unreadReport,
                isMissingReportActions: false,
                reportActionsLength: 1,
                isReportLoadPending: false,
                isLoadingInitialReportActions: false,
            }),
        );

        expect(state.shouldShowLoadingSkeleton).toBe(false);
    });

    it('preserves the unread initial load before OpenReport enters the queue', () => {
        const state = computeReportActionsSkeletonState(
            createReadinessSignals({
                report: unreadReport,
                isMissingReportActions: false,
                reportActionsLength: 1,
                isReportLoadPending: false,
                isLoadingInitialReportActions: undefined,
            }),
        );

        expect(state.shouldShowLoadingSkeleton).toBe(true);
    });

    it('preserves a top-aligned unread initial load before OpenReport enters the queue', () => {
        const state = computeReportActionsSkeletonState(
            createReadinessSignals({
                report: unreadReport,
                shouldWaitForUnreadAnchor: false,
                isMissingReportActions: false,
                reportActionsLength: 1,
                isReportLoadPending: false,
                isLoadingInitialReportActions: undefined,
            }),
        );

        expect(state.shouldShowLoadingSkeleton).toBe(true);
    });

    it('releases a top-aligned unread initial load after a terminal OpenReport failure', () => {
        const state = computeReportActionsSkeletonState(
            createReadinessSignals({
                report: unreadReport,
                shouldWaitForUnreadAnchor: false,
                isMissingReportActions: false,
                reportActionsLength: 1,
                isReportLoadPending: false,
                isLoadingInitialReportActions: false,
            }),
        );

        expect(state.shouldShowLoadingSkeleton).toBe(false);
    });

    it('keeps a partially cached unread report gated while its OpenReport is pending', () => {
        const state = computeReportActionsSkeletonState(
            createReadinessSignals({
                report: unreadReport,
                isMissingReportActions: false,
                reportActionsLength: 2,
                isReportLoadPending: true,
                isLoadingInitialReportActions: false,
            }),
        );

        expect(state.shouldShowLoadingSkeleton).toBe(true);
    });

    it('preserves the unread initial load when the report load is pending', () => {
        const state = computeReportActionsSkeletonState(
            createReadinessSignals({
                report: unreadReport,
                shouldWaitForUnreadAnchor: false,
                isMissingReportActions: false,
                reportActionsLength: 1,
                isReportLoadPending: true,
            }),
        );

        expect(state.shouldShowLoadingSkeleton).toBe(true);
    });

    it('releases the linked message skeleton when no report load is pending', () => {
        const state = computeReportActionsSkeletonState(
            createReadinessSignals({
                report: readReport,
                reportActionIDFromRoute: '5678',
                isMissingReportActions: false,
                reportActionsLength: 2,
                isReportLoadPending: false,
            }),
        );

        expect(state.shouldShowLoadingSkeleton).toBe(false);
    });

    it('preserves the linked message skeleton when the report load is pending', () => {
        const state = computeReportActionsSkeletonState(
            createReadinessSignals({
                report: readReport,
                reportActionIDFromRoute: '5678',
                isMissingReportActions: false,
                reportActionsLength: 2,
                isReportLoadPending: true,
            }),
        );

        expect(state.shouldShowLoadingSkeleton).toBe(true);
    });

    it('shows the list for a window whose only cached action is hidden once its report load settles', () => {
        // Given a cached window holding only an obsolete survey that the list hides, with no older or newer pages.
        const hiddenOnlySignals = {
            report: readReport,
            hasOnceLoadedReportActions: true,
            reportActionsLength: 1,
            isMissingReportActions: true,
            hasVisibleReportActionsData: true,
        };

        // When OpenReport is still pending, and when it has settled (for example after a failed refresh).
        const pendingState = computeReportActionsSkeletonState(createReadinessSignals({...hiddenOnlySignals, isReportLoadPending: true}));
        const settledState = computeReportActionsSkeletonState(createReadinessSignals(hiddenOnlySignals));

        // Then the skeleton waits only while the load is pending, so it can't stay on screen once nothing more will arrive.
        expect(pendingState.shouldShowLoadingSkeleton).toBe(true);
        expect(settledState.shouldShowLoadingSkeleton).toBe(false);
        expect(settledState.shouldShowDerivedTimingSkeleton).toBe(false);
    });

    it.each([
        {network: 'online', isOffline: false, expected: true},
        {network: 'offline', isOffline: true, expected: false},
    ])('covers a displayed list that waits for the newest page only when it can load: $network', ({isOffline, expected}) => {
        // Given a displayed chat that left an old message for the newest ones, with only the old page cached
        const signals = createReadinessSignals({
            report: readReport,
            hasOnceLoadedReportActions: true,
            isMissingReportActions: false,
            reportActionsLength: 30,
            isWaitingForNewestPage: true,
            isOffline,
        });

        // When the guard decides what to show
        const state = computeReportActionsSkeletonState(signals, true);

        // Then the skeleton replaces the list, because it would show the end of the old page as the end of the chat, unless nothing can load
        expect(state.shouldShowLoadingSkeleton).toBe(expected);
    });
});
