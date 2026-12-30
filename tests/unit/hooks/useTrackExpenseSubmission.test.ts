import {act, renderHook} from '@testing-library/react-native';

import type {WriteReadyBarrier} from '@libs/API';
import {isSelfDMSoleDestination} from '@libs/IOUUtils';
import cleanupAfterExpenseCreate from '@libs/Navigation/helpers/cleanupAfterExpenseCreate';
import cleanupAndNavigateAfterExpenseCreate from '@libs/Navigation/helpers/cleanupAndNavigateAfterExpenseCreate';

import useTrackExpenseSubmission from '@pages/iou/request/step/confirmation/submission/useTrackExpenseSubmission';

import {commitTrackExpense, planTrackExpense} from '@userActions/IOU/TrackExpense';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import {
    buildChatReport,
    buildOverriddenMapDistanceTransaction,
    buildTransaction,
    CURRENT_USER_ACCOUNT_ID,
    CURRENT_USER_PARTICIPANT,
    CURRENT_USER_PERSONAL_DETAILS,
    DRAFT_ID,
    NO_TAX_VALUES,
    OTHER_USER_PARTICIPANT,
    renderAndSubmit,
    REPORT_ID,
} from '../../utils/expenseSubmissionTestUtils';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@userActions/IOU/TrackExpense', () => ({planTrackExpense: jest.fn(), commitTrackExpense: jest.fn()}));
jest.mock('@libs/Navigation/helpers/cleanupAfterExpenseCreate', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/Navigation/helpers/cleanupAndNavigateAfterExpenseCreate', () => ({__esModule: true, default: jest.fn()}));

const mockPlanTrackExpense = jest.mocked(planTrackExpense);
const mockCommitTrackExpense = jest.mocked(commitTrackExpense);
const mockCleanupAfterExpenseCreate = jest.mocked(cleanupAfterExpenseCreate);
const mockCleanupAndNavigateAfterExpenseCreate = jest.mocked(cleanupAndNavigateAfterExpenseCreate);

type UseTrackExpenseSubmissionParams = Parameters<typeof useTrackExpenseSubmission>[0];

function buildParams(overrides: Partial<UseTrackExpenseSubmissionParams> = {}): UseTrackExpenseSubmissionParams {
    const transaction = buildTransaction();
    return {
        transaction,
        transactions: [transaction],
        receiptFiles: {},
        canEnterScanFieldsManually: false,
        isPolicyExpenseChat: false,
        report: buildChatReport(),
        reportDrafts: {},
        policy: createMock<Policy>({id: 'policy-1'}),
        policyCategories: {},
        isDraftPolicy: false,
        personalDetails: {},
        currentUserPersonalDetails: CURRENT_USER_PERSONAL_DETAILS,
        selectedParticipants: [OTHER_USER_PARTICIPANT],
        iouType: CONST.IOU.TYPE.TRACK,
        action: CONST.IOU.ACTION.CREATE,
        isGPSDistanceRequest: false,
        isManualDistanceRequest: false,
        isOdometerDistanceRequest: false,
        isCategorizingTrackExpense: false,
        isSharingTrackExpense: false,
        isSelfDMDestination: false,
        draftTransactionIDs: [DRAFT_ID],
        privateIsArchivedMap: {},
        ...NO_TAX_VALUES,
        ...overrides,
    };
}

function buildPlan(iouReport: Report | undefined) {
    return createMock<NonNullable<ReturnType<typeof planTrackExpense>>>({
        iouReport,
        reportPreviewAction: iouReport ? createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>({reportActionID: `preview-${iouReport.reportID}`}) : undefined,
        transactionID: 'planned-transaction-1',
    });
}

const SELF_DM_REPORT_ID = 'self-dm';
const SELF_DM_REPORT: Report = {reportID: SELF_DM_REPORT_ID, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM, type: CONST.REPORT.TYPE.CHAT};

function submit(params: UseTrackExpenseSubmissionParams, shouldHandleNavigation: boolean, beforeSubmit?: () => Promise<void>) {
    return renderAndSubmit(() => useTrackExpenseSubmission(params), shouldHandleNavigation, undefined, false, beforeSubmit);
}

function getSelfDMTargets() {
    const navigationParams = mockCleanupAndNavigateAfterExpenseCreate.mock.calls.at(0)?.at(0);
    return {
        plannedChatReportID: mockPlanTrackExpense.mock.calls.at(0)?.at(0)?.optimisticChatReportID,
        navigationTarget: {report: navigationParams?.report, chatReportID: navigationParams?.optimisticChatReportID},
    };
}

describe('useTrackExpenseSubmission', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        mockPlanTrackExpense.mockReturnValue(buildPlan(undefined));
    });

    it('only cleans up when shouldHandleNavigation=false, because the orchestrator already navigated', async () => {
        // Given a tracked expense whose confirmation already navigated away before the write, as dismiss-first submits do

        // When it is submitted after the orchestrator navigated away
        await submit(buildParams(), false);

        // Then the drafts are cleaned up without navigating a second time
        expect(mockPlanTrackExpense).toHaveBeenCalledTimes(1);
        expect(mockCleanupAfterExpenseCreate).toHaveBeenCalledTimes(1);
        expect(mockCleanupAfterExpenseCreate).toHaveBeenCalledWith(expect.objectContaining({draftTransactionIDs: [DRAFT_ID]}));
        expect(mockCleanupAndNavigateAfterExpenseCreate).not.toHaveBeenCalled();
    });

    it('cleans up and navigates when shouldHandleNavigation=true', async () => {
        // Given a tracked expense whose confirmation is still on screen, so the hook has to take the user to the result

        // When it is submitted and the hook owns the navigation
        await submit(buildParams(), true);

        // Then cleanupAndNavigateAfterExpenseCreate runs, which does the cleanup itself, so the plain cleanup is not called on top of it
        expect(mockPlanTrackExpense).toHaveBeenCalledTimes(1);
        expect(mockCleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledTimes(1);
        expect(mockCleanupAfterExpenseCreate).not.toHaveBeenCalled();
    });

    it('commits the plan it built, behind the write barrier from the caller', async () => {
        // Given a tracked expense submitted after the screen started navigating, so the caller hands in a barrier
        const writeBarrier: WriteReadyBarrier = () => Promise.resolve();
        const {result} = renderHook(() => useTrackExpenseSubmission(buildParams()));
        await waitForBatchedUpdatesWithAct();

        // When it is submitted with that barrier
        await act(async () => {
            result.current.createTransaction({locationPermissionGranted: false, shouldHandleNavigation: false, writeBarrier});
        });

        // Then the plan is written as built and the write waits on the barrier, so it doesn't land in the middle of the transition
        expect(mockCommitTrackExpense).toHaveBeenCalledTimes(1);
        expect(mockCommitTrackExpense).toHaveBeenCalledWith(mockPlanTrackExpense.mock.results.at(0)?.value, writeBarrier);
    });

    it('forwards the per-iteration draft as existingTransaction so getTrackExpenseInformation finds it', async () => {
        // Given a draft being submitted that differs from the page-level transaction, as in a multi-scan batch
        const draft = buildTransaction({transactionID: 'draft-transaction'});
        const params = buildParams({transaction: buildTransaction({transactionID: 'page-level-transaction'}), transactions: [draft]});

        // When it is submitted
        await submit(params, true);

        // Then the planner receives the draft, since getTrackExpenseInformation looks up the transaction being written, not the page-level one
        expect(mockPlanTrackExpense).toHaveBeenCalledWith(expect.objectContaining({existingTransaction: draft}));
    });

    it('tracks each draft with itself as the transaction draft', async () => {
        // Given a draft being submitted that differs from the page-level transaction, as in a multi-scan batch
        const draft = buildTransaction({transactionID: 'draft-transaction'});
        const params = buildParams({transaction: buildTransaction({transactionID: 'page-level-transaction'}), transactions: [draft]});

        // When it is submitted
        await submit(params, true);

        // Then the action receives that draft as the transaction draft
        expect(mockPlanTrackExpense).toHaveBeenCalledWith(expect.objectContaining({existingTransactionDraft: draft}));
    });

    it('sends the overridden distance and keeps the waypoints when tracking a map distance expense', async () => {
        // Given a map distance draft whose quantity the user replaced on the Manual tab, so it no longer matches its route
        const mapDistance = buildOverriddenMapDistanceTransaction();

        // When the expense is tracked
        await submit(buildParams({transaction: mapDistance, transactions: [mapDistance]}), true);

        // Then the typed distance goes to the server and the waypoints go with it, because dropping them would trade the map receipt
        // away for the number, and the request stays a map expense so the created expense still edits and renders as one
        expect(mockPlanTrackExpense).toHaveBeenCalledWith(
            expect.objectContaining({
                transactionParams: expect.objectContaining({
                    distance: 29,
                    distanceRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                    validWaypoints: mapDistance.comment?.waypoints,
                }),
            }),
        );
    });

    it('tracks against the self DM when the current user is the only participant', async () => {
        // Given a manual expense where the user picked themselves
        const selectedParticipants = [CURRENT_USER_PARTICIPANT];
        const isSelfDMDestination = isSelfDMSoleDestination(selectedParticipants, CONST.IOU.TYPE.CREATE, CURRENT_USER_ACCOUNT_ID);

        // When it is submitted
        await submit(buildParams({iouType: CONST.IOU.TYPE.CREATE, selectedParticipants, isSelfDMDestination}), true);

        // Then it is tracked in the self DM, not in the route report
        expect(isSelfDMDestination).toBe(true);
        expect(mockPlanTrackExpense).toHaveBeenCalledTimes(1);
        expect(mockPlanTrackExpense).toHaveBeenCalledWith(expect.objectContaining({report: undefined}));
    });

    describe('self DM destination', () => {
        it('tracks the expense in the self DM named by the stored ID and navigates to it', async () => {
            // Given a stored self DM report ID and its report
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, SELF_DM_REPORT_ID);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, SELF_DM_REPORT);

            // When an expense for the self DM is submitted
            await submit(buildParams({isSelfDMDestination: true}), true);

            // Then it is written to that self DM, not to a new optimistic one, and the user is taken there
            const {plannedChatReportID, navigationTarget} = getSelfDMTargets();
            expect(plannedChatReportID).toBe(SELF_DM_REPORT_ID);
            expect(navigationTarget).toEqual({report: expect.objectContaining({reportID: SELF_DM_REPORT_ID}), chatReportID: SELF_DM_REPORT_ID});
        });

        it('tracks the expense in the self DM found in the reports when no ID is stored', async () => {
            // Given no stored self DM report ID, but a self DM in the loaded reports
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, SELF_DM_REPORT);

            // When an expense for the self DM is submitted
            await submit(buildParams({isSelfDMDestination: true}), true);

            // Then the self DM found in the reports is used, as before
            expect(getSelfDMTargets().plannedChatReportID).toBe(SELF_DM_REPORT_ID);
        });

        it('uses the self DM when its ID and report arrive after the confirmation page opened', async () => {
            // Given a confirmation page opened before the self DM was loaded, as happens right after sign-in.
            // The ID used to be read once during render, so a later change was missed and a second self DM was created.

            // When the self DM arrives and the expense is then submitted
            await submit(buildParams({isSelfDMDestination: true}), true, async () => {
                await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, SELF_DM_REPORT_ID);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, SELF_DM_REPORT);
            });

            // Then the expense goes to that self DM
            expect(getSelfDMTargets().plannedChatReportID).toBe(SELF_DM_REPORT_ID);
        });

        it('creates a new optimistic self DM when the account has none yet', async () => {
            // Given an account with no self DM stored or loaded

            // When an expense for the self DM is submitted
            await submit(buildParams({isSelfDMDestination: true}), true);

            // Then a new report ID is generated for the self DM and used for both the write and the navigation
            const {plannedChatReportID, navigationTarget} = getSelfDMTargets();
            expect(plannedChatReportID).toBeTruthy();
            expect(plannedChatReportID).not.toBe(SELF_DM_REPORT_ID);
            expect(navigationTarget).toEqual({report: undefined, chatReportID: plannedChatReportID});
        });
    });

    it('reports isDraftChatReport=false for a self DM destination even when the route report is a draft', async () => {
        // Given a route report that only exists as a draft, while the expense goes to the self DM.
        // Reporting the route report's draft state would make getTrackExpenseInformation build a workspace whose expense chat overwrites the self DM.
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${REPORT_ID}`, {reportID: REPORT_ID, chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT});

        // When the expense is submitted
        await submit(buildParams({isSelfDMDestination: true}), true);

        // Then the flag follows the self DM, which is never a draft
        expect(mockPlanTrackExpense).toHaveBeenCalledWith(expect.objectContaining({report: undefined, isDraftChatReport: false}));
    });

    it('reports isDraftChatReport=true when the draft route report is the chat the expense is tracked against', async () => {
        // Given a route report that only exists as a draft and is the chat the expense goes to
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${REPORT_ID}`, {reportID: REPORT_ID, chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT});

        // When the expense is submitted
        await submit(buildParams(), true);

        // Then the planner is told the chat is a draft, so it creates it
        expect(mockPlanTrackExpense).toHaveBeenCalledWith(expect.objectContaining({isDraftChatReport: true}));
    });

    it('skips planning entirely when CATEGORIZE is missing linked-track metadata', async () => {
        // Given a CATEGORIZE whose transaction has no linked tracked expense, which the planner would only reject per item, too late for the UI to keep the draft
        const params = buildParams({action: CONST.IOU.ACTION.CATEGORIZE, isCategorizingTrackExpense: true});

        // When it is submitted
        await submit(params, true);

        // Then the batch is rejected up front, so nothing is planned or written and the draft is left for a retry
        expect(mockPlanTrackExpense).not.toHaveBeenCalled();
        expect(mockCommitTrackExpense).not.toHaveBeenCalled();
        expect(mockCleanupAfterExpenseCreate).not.toHaveBeenCalled();
        expect(mockCleanupAndNavigateAfterExpenseCreate).not.toHaveBeenCalled();
    });

    it('defers auto-submit for non-final items and hands each item the report and preview the previous item planned', async () => {
        // Given a multi-expense track batch whose first plan creates an expense report and its preview before Onyx has stored either
        const firstPlan = buildPlan(buildChatReport({reportID: 'tracked-iou-1', type: CONST.REPORT.TYPE.EXPENSE}));
        const transaction1 = buildTransaction({transactionID: 'track-batch-1'});
        const transaction2 = buildTransaction({transactionID: 'track-batch-2'});
        mockPlanTrackExpense.mockReturnValueOnce(firstPlan);

        // When the batch is submitted
        await submit(buildParams({transaction: transaction1, transactions: [transaction1, transaction2]}), false);

        // Then the first item defers auto-submit and is written, and the second item, which does not defer, adds to the first item's report and preview
        expect(mockPlanTrackExpense).toHaveBeenCalledTimes(2);
        expect(mockPlanTrackExpense.mock.calls.map(([callParams]) => callParams.shouldDeferAutoSubmit)).toEqual([true, false]);
        expect(mockCommitTrackExpense).toHaveBeenCalledWith(firstPlan, undefined);
        expect(mockPlanTrackExpense.mock.calls.at(1)?.at(0)).toEqual(
            expect.objectContaining({existingIOUReport: firstPlan.iouReport, existingReportPreviewAction: firstPlan.reportPreviewAction}),
        );
    });

    it('writes nothing for an item that cannot be planned and starts the next item without its report', async () => {
        // Given a two-expense batch whose first item has nothing to send
        const transaction1 = buildTransaction({transactionID: 'track-unplanned-1'});
        const transaction2 = buildTransaction({transactionID: 'track-unplanned-2'});
        mockPlanTrackExpense.mockReturnValueOnce(undefined);

        // When the batch is submitted
        await submit(buildParams({transaction: transaction1, transactions: [transaction1, transaction2]}), false);

        // Then only the second item is written, and it does not add to a report the first item never created
        expect(mockCommitTrackExpense).toHaveBeenCalledTimes(1);
        expect(mockPlanTrackExpense.mock.calls.at(1)?.at(0)).toEqual(expect.objectContaining({existingIOUReport: undefined, existingReportPreviewAction: undefined}));
    });
});
