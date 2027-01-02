import {act, renderHook} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useReportActionsVisibility from '@hooks/useReportActionsVisibility';
import useVisibleReportActions from '@hooks/useVisibleReportActions';

import {buildOptimisticExportIntegrationAction} from '@libs/ReportUtils';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportActions} from '@src/types/onyx';

import type * as ReportTransactionsAndViolationsSelectors from '@selectors/ReportTransactionsAndViolations';
import type {ReactNode} from 'react';

import Onyx from 'react-native-onyx';

import {getFakeReportAction} from '../utils/ReportTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Onyx seeds the transactions collection before any test runs, so the not-yet-loaded state is simulated
let mockAreTransactionsLoaded = true;
jest.mock('@selectors/ReportTransactionsAndViolations', () => {
    const actual = jest.requireActual<typeof ReportTransactionsAndViolationsSelectors>('@selectors/ReportTransactionsAndViolations');
    return {
        ...actual,
        areTransactionsLoadedSelector: (state: Parameters<typeof actual.areTransactionsLoadedSelector>[0]) => actual.areTransactionsLoadedSelector(state) && mockAreTransactionsLoaded,
    };
});

/**
 * Guards that `useReportActionsVisibility` reads the visibility of its own report only, through
 * `useVisibleReportActions`. The test renders the real hook and counts how often a consumer
 * re-renders: an unrelated report's activity must not re-render this report's consumer.
 */

const REPORT_A = 'reportA';
const REPORT_B = 'reportB';

/** Build a deterministic, visible ADD_COMMENT action keyed by its reportActionID. */
function buildVisibleComment(reportActionID: string) {
    return getFakeReportAction(1, {reportActionID, actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});
}

function buildActions(...reportActionIDs: string[]): ReportActions {
    return Object.fromEntries(reportActionIDs.map((id) => [id, buildVisibleComment(id)]));
}

/** Build an ADD_COMMENT action whispered to specific accounts (visible only to those accounts). */
function buildWhisperedComment(reportActionID: string, whisperedTo: number[]) {
    return getFakeReportAction(1, {
        reportActionID,
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        message: [{html: 'hey', isDeletedParentAction: false, isEdited: false, text: 'test', type: 'COMMENT', whisperedTo}],
        originalMessage: {whisperedTo},
    });
}

function setReportActions(reportID: string, actions: ReportActions) {
    return Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, actions);
}

type HookProps = Parameters<typeof useReportActionsVisibility>[0];

function buildHookProps(reportID: string, actions: ReportActions): HookProps {
    const actionsArray = Object.values(actions);
    return {
        reportID,
        reportActions: actionsArray,
        allReportActions: actionsArray,
        sortedAllReportActions: actionsArray,
        canPerformWriteAction: true,
        loadOlderChats: jest.fn(),
    };
}

const wrapper = ({children}: {children: ReactNode}) => (
    <OnyxListItemProvider>
        <CurrentUserPersonalDetailsProvider>{children}</CurrentUserPersonalDetailsProvider>
    </OnyxListItemProvider>
);

describe('useReportActionsVisibility scopes visibility per report', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
    });

    beforeEach(async () => {
        mockAreTransactionsLoaded = true;
        await Onyx.clear();
        TestHelper.signInWithTestUser(1, 'test@test.com');
        await waitForBatchedUpdates();
    });

    it('hides a pending export when its outcome arrives outside the displayed page', async () => {
        // Given a still-visible start on a fixed page, with no server outcome loaded yet
        const start = {...buildOptimisticExportIntegrationAction(CONST.POLICY.CONNECTIONS.NAME.QBO), reportActionID: 'start', reportID: REPORT_A, created: '2026-12-30 10:00:00.000'};
        const actions = {start};
        await setReportActions(REPORT_A, actions);
        await waitForBatchedUpdates();
        const props = buildHookProps(REPORT_A, actions);
        const {result, unmount} = renderHook(() => useReportActionsVisibility(props), {wrapper});
        await waitForBatchedUpdates();
        expect(result.current.sortedVisibleReportActions).toEqual([start]);

        // When a distinct finished action arrives in storage without changing the displayed page
        const outcome = getFakeReportAction(2, {
            reportActionID: 'outcome',
            reportID: REPORT_A,
            actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
            created: '2026-12-30 10:00:01.000',
        });
        await act(async () => {
            await setReportActions(REPORT_A, {outcome});
            await waitForBatchedUpdates();
        });

        // Then visibility updates without navigation or reload, while the pagination input keeps the stored start
        expect(result.current.sortedVisibleReportActions).toEqual([]);
        expect(result.current.sortedReportActions).toEqual([start]);
        unmount();
    });

    it('hides reopened support surveys from rows while retaining page freshness', async () => {
        // Given the newest loaded action is a survey on an unresolved support ticket.
        const survey = getFakeReportAction(1, {reportActionID: 'survey', actionName: CONST.REPORT.ACTIONS.TYPE.SUPPORT_SURVEY});
        const reply = buildVisibleComment('reply');
        const actions = {survey, reply};
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_A}`, {reportID: REPORT_A, type: CONST.REPORT.TYPE.SUPPORT_TICKET});
        await setReportActions(REPORT_A, actions);
        await waitForBatchedUpdates();

        // When visibility is calculated before the list and skeleton render.
        const {result, unmount} = renderHook(() => useReportActionsVisibility(buildHookProps(REPORT_A, actions)), {wrapper});
        await waitForBatchedUpdates();

        // Then unread targets and row counts omit the survey, but newest-page detection keeps it.
        expect(result.current.sortedReportActions).toEqual([reply]);
        expect(result.current.sortedVisibleReportActions).not.toContainEqual(survey);
        expect(result.current.visibleActionsWithHiddenSurveys).toContainEqual(survey);
        unmount();
    });

    it('reports a survey-only window as loaded rather than missing derived data', async () => {
        // Given the only cached action is a survey on an unresolved support ticket, which the list hides.
        const survey = getFakeReportAction(1, {reportActionID: 'survey', actionName: CONST.REPORT.ACTIONS.TYPE.SUPPORT_SURVEY});
        const actions = {survey};
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_A}`, {reportID: REPORT_A, type: CONST.REPORT.TYPE.SUPPORT_TICKET});
        await setReportActions(REPORT_A, actions);
        await waitForBatchedUpdates();

        // When visibility is calculated for the skeleton decision.
        const {result, unmount} = renderHook(() => useReportActionsVisibility(buildHookProps(REPORT_A, actions)), {wrapper});
        await waitForBatchedUpdates();

        // Then no row renders, but the derived value already covers the report, so the skeleton can't wait on it forever.
        expect(result.current.sortedVisibleReportActions).toEqual([]);
        expect(result.current.hasVisibleReportActionsData).toBe(true);
        unmount();
    });

    it("does not re-render the open report when another report's existing transaction changes", async () => {
        // Given transaction data is loaded and the open report has no transactions.
        await setReportActions(REPORT_A, buildActions('a1'));
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}other-report-transaction`, {
            transactionID: 'other-report-transaction',
            reportID: REPORT_B,
            amount: 100,
            currency: 'USD',
            created: '2026-10-30',
        });
        await waitForBatchedUpdates();
        const props = buildHookProps(REPORT_A, buildActions('a1'));
        let renders = 0;
        const {unmount} = renderHook(
            () => {
                renders++;
                return useReportActionsVisibility(props);
            },
            {wrapper},
        );
        await waitForBatchedUpdates();
        const rendersBefore = renders;

        // When another report's transaction updates without changing loading state.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}other-report-transaction`, {amount: 200});
            await waitForBatchedUpdates();
        });

        // Then unrelated transaction data does not re-render the open report.
        expect(renders).toBe(rendersBefore);
        unmount();
    });

    it('should keep IOU actions while transactions are unloaded, then filter against loaded transactions', async () => {
        // Given an IOU action whose transaction data has not loaded yet.
        const action = getFakeReportAction(1, {
            reportActionID: 'iou',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'transactionA'},
        });
        await setReportActions(REPORT_A, {iou: action});
        await waitForBatchedUpdates();
        mockAreTransactionsLoaded = false;
        const props = buildHookProps(REPORT_A, {iou: action});
        const {result, unmount} = renderHook(() => useReportActionsVisibility(props), {wrapper});
        await waitForBatchedUpdates();
        expect(result.current.sortedVisibleReportActions).toEqual([action]);

        // When transactions finish loading without any transactions for this report.
        await act(async () => {
            mockAreTransactionsLoaded = true;
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}otherReportTransaction`, {
                transactionID: 'otherReportTransaction',
                reportID: 'otherReport',
                amount: 100,
                currency: 'USD',
                created: '2026-10-30',
            });
            await waitForBatchedUpdates();
        });

        // Then the missing transaction hides the IOU instead of bypassing filtering.
        expect(result.current.sortedVisibleReportActions).toEqual([]);

        // When the matching transaction arrives for the open report.
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}transactionA`, {
                transactionID: 'transactionA',
                reportID: REPORT_A,
                amount: 100,
                currency: 'USD',
                created: '2026-10-30',
            });
            await waitForBatchedUpdates();
        });

        // Then the IOU becomes visible as the report's own transactions update.
        expect(result.current.sortedVisibleReportActions).toEqual([action]);
        unmount();
    });

    it('does not re-render the open report (A) when an unrelated report (B) actions change', async () => {
        // Given reports A and B both have visible actions in the derived value, and the hook is mounted for A
        await setReportActions(REPORT_A, buildActions('a1', 'a2'));
        await setReportActions(REPORT_B, buildActions('b1'));
        await waitForBatchedUpdates();

        let renders = 0;
        const {unmount} = renderHook(
            () => {
                renders++;
                return useReportActionsVisibility(buildHookProps(REPORT_A, buildActions('a1', 'a2')));
            },
            {wrapper},
        );
        await waitForBatchedUpdates();

        const rendersBefore = renders;

        // When a new action is added to the unrelated report B
        await act(async () => {
            await setReportActions(REPORT_B, buildActions('b2'));
            await waitForBatchedUpdates();
        });

        // Then the hook for report A does not re-render.
        // (With a whole-collection subscription, report B's write would re-render A here.)
        expect(renders).toBe(rendersBefore);

        unmount();
    });

    it('re-renders the open report (A) when its own actions change (guards against over-scoping)', async () => {
        // Given the hook is mounted for report A
        await setReportActions(REPORT_A, buildActions('a1'));
        await waitForBatchedUpdates();

        let renders = 0;
        const {unmount} = renderHook(
            () => {
                renders++;
                return useReportActionsVisibility(buildHookProps(REPORT_A, buildActions('a1')));
            },
            {wrapper},
        );
        await waitForBatchedUpdates();

        const rendersBefore = renders;

        // When a new action is added to report A itself
        await act(async () => {
            await setReportActions(REPORT_A, buildActions('a2'));
            await waitForBatchedUpdates();
        });

        // Then the hook reacted to its own report's visibility change
        expect(renders).toBeGreaterThan(rendersBefore);

        unmount();
    });
});

describe('useVisibleReportActions recomputes when its inputs change', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockAreTransactionsLoaded = true;
        await Onyx.clear();
        TestHelper.signInWithTestUser(1, 'test@test.com');
        await waitForBatchedUpdates();
    });

    it('recomputes visibility on a session change (account switch) even when no report action changed', async () => {
        // Given report A holds a whisper targeted to account 1, and account 1 is signed in.
        // (signInWithTestUser in beforeEach signs in accountID 1.)
        await setReportActions(REPORT_A, {whisper: buildWhisperedComment('whisper', [1])});
        await waitForBatchedUpdates();

        // The whisper is visible to its target (account 1).
        const {result, unmount} = renderHook(() => useVisibleReportActions(REPORT_A));
        await waitForBatchedUpdates();
        expect(result.current?.[REPORT_A]?.whisper).toBe(true);

        // When the session switches to a different user (account 2) without touching the report's actions
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: 2});
            await waitForBatchedUpdates();
        });

        // Then the whisper is hidden, because a SESSION change misses the cache even though the actions didn't change
        expect(result.current?.[REPORT_A]?.whisper).toBe(false);
        unmount();
    });

    it('drops a deleted action from the visibility', async () => {
        // Given a report with two visible actions, so the report has a cached visibility
        await setReportActions(REPORT_A, buildActions('a1', 'a2'));
        await waitForBatchedUpdates();

        const {result, unmount} = renderHook(() => useVisibleReportActions(REPORT_A));
        await waitForBatchedUpdates();
        expect(Object.keys(result.current?.[REPORT_A] ?? {}).sort()).toEqual(['a1', 'a2']);

        // When one action is deleted (a null tombstone merge, exactly how report action deletion works)
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_A}`, {a1: null});
            await waitForBatchedUpdates();
        });

        // Then the deleted action is gone, because the report is rebuilt from its full current action set
        expect(Object.keys(result.current?.[REPORT_A] ?? {})).toEqual(['a2']);
        unmount();
    });

    it('shows a pending whisper only when the current user is its target', async () => {
        // Given report A holds two pending whispers, one to the signed-in account 1 and one to account 2
        const whisperToCurrentUser = {...buildWhisperedComment('toCurrentUser', [1]), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};
        const whisperToOther = {...buildWhisperedComment('toOther', [2]), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};
        const actions: ReportActions = {toCurrentUser: whisperToCurrentUser, toOther: whisperToOther};
        await setReportActions(REPORT_A, actions);
        await waitForBatchedUpdates();

        // When the visible actions are computed for report A
        const {result} = renderHook(() => useReportActionsVisibility(buildHookProps(REPORT_A, actions)), {wrapper});
        await waitForBatchedUpdates();

        // Then only the whisper to the current user is visible
        expect(result.current.sortedVisibleReportActions.map((action) => action.reportActionID)).toEqual(['toCurrentUser']);
    });
});
