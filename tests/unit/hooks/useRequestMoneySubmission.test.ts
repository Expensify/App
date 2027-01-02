import {act, renderHook} from '@testing-library/react-native';

import type {WriteReadyBarrier} from '@libs/API';
import getCurrentPositionWithinCap from '@libs/getCurrentPosition/getCurrentPositionWithinCap';
import cleanupAfterExpenseCreate from '@libs/Navigation/helpers/cleanupAfterExpenseCreate';
import cleanupAndNavigateAfterExpenseCreate from '@libs/Navigation/helpers/cleanupAndNavigateAfterExpenseCreate';

import useRequestMoneySubmission from '@pages/iou/request/step/confirmation/submission/useRequestMoneySubmission';
import {resolveChatTargetForSubmitCleanup} from '@pages/iou/request/step/resolveChatTarget';

import {commitRequestMoney, planRequestMoney} from '@userActions/IOU/TrackExpense';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, Transaction} from '@src/types/onyx';
import type Beta from '@src/types/onyx/Beta';
import type {Receipt} from '@src/types/onyx/Transaction';

import Onyx from 'react-native-onyx';
import {RESULTS} from 'react-native-permissions';

import createMock from '../../utils/createMock';
import {
    buildChatReport,
    buildLinkedTrackedExpenseFields,
    buildPerDiemTransaction,
    buildTransaction,
    CURRENT_USER_PERSONAL_DETAILS,
    DRAFT_ID,
    NO_TAX_VALUES,
    OTHER_USER_PARTICIPANT,
    renderAndSubmit,
    TRANSACTION_ID,
} from '../../utils/expenseSubmissionTestUtils';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@userActions/IOU/TrackExpense', () => ({planRequestMoney: jest.fn(), commitRequestMoney: jest.fn()}));
jest.mock('@libs/getCurrentPosition/getCurrentPositionWithinCap', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/shouldReadLocationDirectly', () => ({__esModule: true, default: (status: string) => status === 'unavailable'}));
jest.mock('@libs/Navigation/helpers/cleanupAfterExpenseCreate', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/Navigation/helpers/cleanupAndNavigateAfterExpenseCreate', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@pages/iou/request/step/resolveChatTarget', () => ({resolveChatTargetForSubmitCleanup: jest.fn()}));

const mockPlanRequestMoney = jest.mocked(planRequestMoney);
const mockCommitRequestMoney = jest.mocked(commitRequestMoney);
const mockCleanupAfterExpenseCreate = jest.mocked(cleanupAfterExpenseCreate);
const mockCleanupAndNavigateAfterExpenseCreate = jest.mocked(cleanupAndNavigateAfterExpenseCreate);
const mockResolveChatTargetForSubmitCleanup = jest.mocked(resolveChatTargetForSubmitCleanup);

type UseRequestMoneySubmissionParams = Parameters<typeof useRequestMoneySubmission>[0];

function buildParams(overrides: Partial<UseRequestMoneySubmissionParams> = {}): UseRequestMoneySubmissionParams {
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
        personalDetails: {},
        currentUserPersonalDetails: CURRENT_USER_PERSONAL_DETAILS,
        selectedParticipants: [OTHER_USER_PARTICIPANT],
        iouType: CONST.IOU.TYPE.REQUEST,
        action: CONST.IOU.ACTION.CREATE,
        isGPSDistanceRequest: false,
        isTimeRequest: false,
        isMovingTransactionFromTrackExpense: false,
        isCategorizingTrackExpense: false,
        isSharingTrackExpense: false,
        isSelfDMDestination: false,
        draftTransactionIDs: [DRAFT_ID],
        privateIsArchivedMap: {},
        ...NO_TAX_VALUES,
        ...overrides,
    };
}

function buildPlan(iouReport: Report) {
    return createMock<NonNullable<ReturnType<typeof planRequestMoney>>>({
        iouReport,
        reportPreviewAction: createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>({reportActionID: `preview-${iouReport.reportID}`}),
        transactionID: 'planned-transaction-1',
    });
}

function submit(params: UseRequestMoneySubmissionParams, shouldHandleNavigation: boolean, betas?: Beta[]) {
    return renderAndSubmit(() => useRequestMoneySubmission(params), shouldHandleNavigation, betas);
}

describe('useRequestMoneySubmission', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        mockPlanRequestMoney.mockReturnValue(buildPlan(buildChatReport({reportID: 'iou-1'})));
    });

    it('uses the transaction report ID for a brand-new P2P recipient optimistic chat', async () => {
        // Given a new P2P recipient with no chat yet, whose transaction already reserved a report ID
        const optimisticP2PReportID = 'reused-p2p-report-1';
        const transaction = buildTransaction({reportID: optimisticP2PReportID});

        // When the request is created before a persisted chat can be resolved
        await submit(buildParams({transaction, transactions: [transaction], report: undefined}), false);

        // Then the reserved ID is forwarded, so the optimistic transaction and chat data line up with the chat the screen subscribes to
        expect(mockPlanRequestMoney).toHaveBeenCalledWith(expect.objectContaining({optimisticChatReportID: optimisticP2PReportID}));
    });

    it('commits the plan it built, behind the write barrier from the caller', async () => {
        // Given an expense submitted after the screen started navigating, so the caller hands in a barrier
        const writeBarrier: WriteReadyBarrier = () => Promise.resolve();
        const {result} = renderHook(() => useRequestMoneySubmission(buildParams()));
        await waitForBatchedUpdatesWithAct();

        // When it is submitted with that barrier
        await act(async () => {
            result.current.createTransaction({locationPermissionStatus: RESULTS.DENIED, shouldHandleNavigation: false, writeBarrier});
        });

        // Then the plan is written as built and the write waits on the barrier, so it doesn't land in the middle of the transition
        expect(mockCommitRequestMoney).toHaveBeenCalledTimes(1);
        expect(mockCommitRequestMoney).toHaveBeenCalledWith(mockPlanRequestMoney.mock.results.at(0)?.value, writeBarrier);
    });

    it('gives every expense of one submit the same flag scope, and the next submit its own', async () => {
        // Given two expenses confirmed together
        const transactions = [buildTransaction({transactionID: 'batch-1'}), buildTransaction({transactionID: 'batch-2'})];

        // When they are submitted, then submitted again
        await submit(buildParams({transactions}), false);
        await submit(buildParams({transactions}), false);

        // Then the two expenses of a submit share a scope, so the second one isn't highlighted because of the first, and nothing carries over to the next submit
        const [firstScope, secondScope, nextSubmitScope] = mockPlanRequestMoney.mock.calls.map(([params]) => params.newTransactionFlagScope);
        expect(firstScope).toBeInstanceOf(Map);
        expect(secondScope).toBe(firstScope);
        expect(nextSubmitScope).not.toBe(firstScope);
    });

    describe('receipt state on a Scan the user filled in', () => {
        function buildScanParams(transactionOverrides: Partial<Transaction>, cachedReceiptState: Receipt['state']) {
            const transaction = buildTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN, ...transactionOverrides});
            return buildParams({
                transaction,
                transactions: [transaction],
                canEnterScanFieldsManually: true,
                receiptFiles: {[TRANSACTION_ID]: createMock<Receipt>({state: cachedReceiptState})},
            });
        }

        it('submits `open` when all three fields are entered, even while the cached receipt still says SCAN_READY', async () => {
            // Given a scan the user filled in whose receipt was validated before the last field was entered
            const params = buildScanParams({isAmountSet: true, isMerchantSet: true, isCreatedSet: true}, CONST.IOU.RECEIPT_STATE.SCAN_READY);

            // When the expense is submitted
            await submit(params, false);

            // Then SmartScan is told to leave the receipt alone rather than overwriting what the user typed
            expect(mockPlanRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({receiptState: CONST.IOU.RECEIPT_STATE.OPEN}),
                }),
            );
        });

        it('submits `scanready` once a field is cleared again, even while the cached receipt still says OPEN', async () => {
            // Given a scan whose date the user cleared after having filled all three fields
            const params = buildScanParams({isAmountSet: true, isMerchantSet: true, isCreatedSet: false}, CONST.IOU.RECEIPT_STATE.OPEN);

            // When the expense is submitted
            await submit(params, false);

            // Then SmartScan is asked to read the receipt so the cleared field still gets filled in
            expect(mockPlanRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({receiptState: CONST.IOU.RECEIPT_STATE.SCAN_READY}),
                }),
            );
        });

        it('submits `open` for a P2P scan with the amount and date entered but no merchant', async () => {
            // Given a P2P scan (not a workspace chat) whose merchant the user left blank (#101147)
            const params = buildScanParams({isAmountSet: true, isMerchantSet: false, isCreatedSet: true}, CONST.IOU.RECEIPT_STATE.SCAN_READY);

            // When the expense is submitted
            await submit(params, false);

            // Then the merchant isn't required, so SmartScan is told to leave the entered values alone
            expect(mockPlanRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({receiptState: CONST.IOU.RECEIPT_STATE.OPEN}),
                }),
            );
        });

        it('sends no override on surfaces that do not expose the scan fields, leaving the validated receipt state alone', async () => {
            // Given a scan on a surface that never showed the scan fields (a moved tracked expense or a test receipt), which still
            // carries all three "entered" flags, and whose receipt the validator already marked `open`
            const params = {
                ...buildScanParams({isAmountSet: true, isMerchantSet: true, isCreatedSet: true}, CONST.IOU.RECEIPT_STATE.OPEN),
                canEnterScanFieldsManually: false,
            };

            // When the expense is submitted
            await submit(params, false);

            // Then no override is sent and the action keeps using the state the validator wrote onto the receipt
            expect(mockPlanRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        receiptState: undefined,
                        receipt: expect.objectContaining({state: CONST.IOU.RECEIPT_STATE.OPEN}),
                    }),
                }),
            );
        });
    });

    it('only cleans up when shouldHandleNavigation=false, because the orchestrator already navigated', async () => {
        // Given a regular expense owed by another person

        // When it is submitted after the orchestrator navigated away
        await submit(buildParams(), false);

        // Then the drafts are cleaned up without navigating a second time
        expect(mockCommitRequestMoney).toHaveBeenCalledTimes(1);
        expect(mockCleanupAfterExpenseCreate).toHaveBeenCalledTimes(1);
        expect(mockCleanupAfterExpenseCreate).toHaveBeenCalledWith(expect.objectContaining({draftTransactionIDs: [DRAFT_ID]}));
        expect(mockCleanupAndNavigateAfterExpenseCreate).not.toHaveBeenCalled();
    });

    it('cleans up and navigates when shouldHandleNavigation=true', async () => {
        // Given a regular expense owed by another person

        // When it is submitted and the hook owns the navigation
        await submit(buildParams(), true);

        // Then cleanupAndNavigateAfterExpenseCreate runs, which does the cleanup itself, so the plain cleanup is not called on top of it
        expect(mockCommitRequestMoney).toHaveBeenCalledTimes(1);
        expect(mockCleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledTimes(1);
        expect(mockCleanupAfterExpenseCreate).not.toHaveBeenCalled();
    });

    it('passes the existing tracked transaction ID (not a fresh optimistic ID) to cleanup for a move-from-track SUBMIT', async () => {
        // Given a tracked expense being submitted, which the action writes under the existing tracked transaction ID
        const existingTrackedTransactionID = 'tracked-transaction-99';
        const movedTransaction = buildTransaction(buildLinkedTrackedExpenseFields(existingTrackedTransactionID));

        // When it is submitted
        await submit(buildParams({action: CONST.IOU.ACTION.SUBMIT, transaction: movedTransaction, transactions: [movedTransaction]}), true);

        // Then cleanup points at that same ID, otherwise it would navigate to a transaction that was never written
        expect(mockCleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledTimes(1);
        expect(mockCleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledWith(expect.objectContaining({transactionID: existingTrackedTransactionID}));
    });

    it('submits a scanned tracked expense without waiting for GPS that the conversion does not use', async () => {
        // Given a zero-amount scan being moved to a workspace, with location permission but no cached location
        const transaction = buildTransaction({amount: 0, iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN, ...buildLinkedTrackedExpenseFields('tracked-scan')});
        const params = buildParams({
            action: CONST.IOU.ACTION.SUBMIT,
            transaction,
            transactions: [transaction],
            isPolicyExpenseChat: true,
            isMovingTransactionFromTrackExpense: true,
            receiptFiles: {[TRANSACTION_ID]: createMock<Receipt>({state: CONST.IOU.RECEIPT_STATE.SCAN_READY})},
        });

        // When the tracked expense is submitted
        await renderAndSubmit(() => useRequestMoneySubmission(params), false, undefined, true);

        // Then the write runs immediately instead of waiting for a discarded GPS point
        expect(getCurrentPositionWithinCap).not.toHaveBeenCalled();
        expect(mockPlanRequestMoney).toHaveBeenCalledTimes(1);
        expect(mockPlanRequestMoney).toHaveBeenCalledWith(expect.objectContaining({action: CONST.IOU.ACTION.SUBMIT, gpsPoint: undefined}));
        expect(mockCommitRequestMoney).toHaveBeenCalledTimes(1);
    });

    it('still captures GPS before creating a new zero-amount scanned expense', async () => {
        // Given a new scan whose request includes receipt location, with permission but no cached location
        const transaction = buildTransaction({amount: 0, iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN});
        const params = buildParams({
            transaction,
            transactions: [transaction],
            receiptFiles: {[TRANSACTION_ID]: createMock<Receipt>({state: CONST.IOU.RECEIPT_STATE.SCAN_READY})},
        });

        // When submission starts and the device has not yet returned a position
        await renderAndSubmit(() => useRequestMoneySubmission(params), false, undefined, true);

        // Then only new expense creation waits, and it forwards the point when available
        expect(getCurrentPositionWithinCap).toHaveBeenCalledTimes(1);
        expect(mockPlanRequestMoney).not.toHaveBeenCalled();
        expect(mockCommitRequestMoney).not.toHaveBeenCalled();
        const gpsPoint = {lat: 37.7749, long: -122.4194};
        act(() => {
            jest.mocked(getCurrentPositionWithinCap).mock.lastCall?.[0](gpsPoint, CONST.TELEMETRY.SUBMIT_EXPENSE_LOCATION_SOURCE.WAITED);
        });
        expect(mockPlanRequestMoney).toHaveBeenCalledTimes(1);
        expect(mockPlanRequestMoney).toHaveBeenCalledWith(expect.objectContaining({action: CONST.IOU.ACTION.CREATE, gpsPoint}));
        expect(mockCommitRequestMoney).toHaveBeenCalledTimes(1);
    });

    it('reads location at submit when permission querying fails, ignoring cached coordinates', async () => {
        // Given an eligible scan with old cached coordinates but no queryable browser permission
        await Onyx.set(ONYXKEYS.USER_LOCATION, {latitude: 1, longitude: 2});
        const transaction = buildTransaction({amount: 0, iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN});
        const params = buildParams({transaction, transactions: [transaction], receiptFiles: {[TRANSACTION_ID]: createMock<Receipt>({state: CONST.IOU.RECEIPT_STATE.SCAN_READY})}});
        const {result} = renderHook(() => useRequestMoneySubmission(params));
        await waitForBatchedUpdatesWithAct();

        // When the user submits, the browser gets a capped read instead of using the cache
        act(() => result.current.createTransaction({locationPermissionStatus: RESULTS.UNAVAILABLE, shouldHandleNavigation: false}));

        // Then only the returned point is attached to the expense plan
        expect(getCurrentPositionWithinCap).toHaveBeenCalledWith(expect.any(Function), true);
        expect(mockPlanRequestMoney).not.toHaveBeenCalled();
        const gpsPoint = {lat: 37.7749, long: -122.4194};
        act(() => jest.mocked(getCurrentPositionWithinCap).mock.lastCall?.[0](gpsPoint, CONST.TELEMETRY.SUBMIT_EXPENSE_LOCATION_SOURCE.WAITED));
        expect(mockPlanRequestMoney).toHaveBeenCalledWith(expect.objectContaining({gpsPoint}));
        expect(mockCommitRequestMoney).toHaveBeenCalledTimes(1);
    });

    it('uses iouReport.chatReportID for cleanup navigation instead of re-deriving it through resolveChatTargetForSubmitCleanup', async () => {
        // Given a plan whose IOU report names the chat it writes to
        mockPlanRequestMoney.mockReturnValue(buildPlan(buildChatReport({reportID: 'iou-1', chatReportID: 'iou-chat-77'})));

        // When the expense is submitted
        await submit(buildParams(), true);

        // Then navigation uses that chat, since resolving it again could pick a different one
        expect(mockResolveChatTargetForSubmitCleanup).not.toHaveBeenCalled();
        expect(mockCleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledWith(expect.objectContaining({optimisticChatReportID: 'iou-chat-77'}));
    });

    it('plans the tracked per diem being submitted with its linked-track metadata, so the original tracked expense is moved', async () => {
        // Given a tracked per diem expense being submitted, which resolveSubmissionPath sends down the request money path
        const linkedTrackedExpenseFields = buildLinkedTrackedExpenseFields('tracked-per-diem-transaction-1');
        const perDiemTransaction = buildPerDiemTransaction(linkedTrackedExpenseFields);

        // When it is submitted
        await submit(buildParams({action: CONST.IOU.ACTION.SUBMIT, transaction: perDiemTransaction, transactions: [perDiemTransaction]}), true);

        // Then the plan is for moving the tracked expense rather than creating a new one
        expect(mockPlanRequestMoney).toHaveBeenCalledTimes(1);
        expect(mockPlanRequestMoney).toHaveBeenCalledWith(
            expect.objectContaining({
                action: CONST.IOU.ACTION.SUBMIT,
                existingTransaction: perDiemTransaction,
                transactionParams: expect.objectContaining(linkedTrackedExpenseFields),
            }),
        );
    });

    describe('action bailout', () => {
        it('skips planning entirely when a SUBMIT batch is missing linked-track metadata', async () => {
            // Given a SUBMIT whose transaction has no linked tracked expense, which the planner would only reject per item, too late for the UI to keep the draft
            const params = buildParams({action: CONST.IOU.ACTION.SUBMIT});

            // When it is submitted
            await submit(params, true);

            // Then the batch is rejected up front, so nothing is written and the draft is left for a retry
            expect(mockPlanRequestMoney).not.toHaveBeenCalled();
            expect(mockCommitRequestMoney).not.toHaveBeenCalled();
            expect(mockCleanupAfterExpenseCreate).not.toHaveBeenCalled();
            expect(mockCleanupAndNavigateAfterExpenseCreate).not.toHaveBeenCalled();
        });

        it('skips cleanup and navigation when any transaction in a multi-transaction SUBMIT batch bails', async () => {
            // Given a two-transaction SUBMIT where the planner bails on the second one
            const transaction1 = buildTransaction({transactionID: 't-1', ...buildLinkedTrackedExpenseFields('tracked-1')});
            const transaction2 = buildTransaction({transactionID: 't-2', ...buildLinkedTrackedExpenseFields('tracked-2')});
            mockPlanRequestMoney.mockReturnValueOnce(buildPlan(buildChatReport({reportID: 'iou-1'}))).mockReturnValueOnce(undefined);

            // When the batch is submitted
            await submit(buildParams({action: CONST.IOU.ACTION.SUBMIT, transaction: transaction1, transactions: [transaction1, transaction2]}), true);

            // Then only the planned expense is written, and the drafts are kept so the failed transaction can be retried
            expect(mockPlanRequestMoney).toHaveBeenCalledTimes(2);
            expect(mockCommitRequestMoney).toHaveBeenCalledTimes(1);
            expect(mockCleanupAfterExpenseCreate).not.toHaveBeenCalled();
            expect(mockCleanupAndNavigateAfterExpenseCreate).not.toHaveBeenCalled();
        });

        it('hands each item the report and preview that the previous item planned', async () => {
            // Given a two-expense batch whose first plan creates a report and its preview before Onyx has stored either
            const transaction1 = buildTransaction({transactionID: 'batch-preview-1'});
            const transaction2 = buildTransaction({transactionID: 'batch-preview-2'});
            const firstPlan = buildPlan(buildChatReport({reportID: 'iou-1'}));
            mockPlanRequestMoney.mockReturnValueOnce(firstPlan).mockReturnValueOnce(buildPlan(buildChatReport({reportID: 'iou-1'})));

            // When the batch is submitted
            await submit(buildParams({transaction: transaction1, transactions: [transaction1, transaction2]}), false);

            // Then the second item adds to the first item's report and updates its preview instead of building another one
            expect(mockPlanRequestMoney.mock.calls.at(1)?.at(0)).toEqual(
                expect.objectContaining({existingIOUReport: firstPlan.iouReport, existingReportPreviewAction: firstPlan.reportPreviewAction}),
            );
        });
    });

    describe('batch auto-submit deferral', () => {
        it('defers auto-submit for all but the last expense in a multi-expense batch', async () => {
            // Given a multi-expense batch targeting the same report
            const transaction1 = buildTransaction({transactionID: 'batch-1'});
            const transaction2 = buildTransaction({transactionID: 'batch-2'});
            const transaction3 = buildTransaction({transactionID: 'batch-3'});

            // When the batch is submitted
            await submit(buildParams({transaction: transaction1, transactions: [transaction1, transaction2, transaction3]}), false);

            // Then only the final expense triggers instant auto-submit so earlier ones do not close the report early
            expect(mockPlanRequestMoney.mock.calls.map(([callParams]) => callParams.shouldDeferAutoSubmit)).toEqual([true, true, false]);
        });

        it('does not defer auto-submit for scan expenses on a chat report when ASAP Submit beta is enabled', async () => {
            // Given a multi-scan batch on a workspace chat under ASAP Submit beta, where each scan creates its own report
            const scan1 = buildTransaction({transactionID: 'scan-1', iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN});
            const scan2 = buildTransaction({transactionID: 'scan-2', iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN});

            // When the batch is submitted
            await submit(buildParams({transaction: scan1, transactions: [scan1, scan2]}), false, [CONST.BETAS.ASAP_SUBMIT]);

            // Then neither scan defers auto-submit because the second scan will not land on the first scan's report
            expect(mockPlanRequestMoney.mock.calls.map(([callParams]) => callParams.shouldDeferAutoSubmit)).toEqual([false, false]);
        });

        it('defers auto-submit for scan expenses on an existing expense report even when ASAP Submit beta is enabled', async () => {
            // Given a multi-scan batch added directly to an existing expense report under ASAP Submit beta
            const expenseReport = buildChatReport({reportID: 'expense-report-1', type: CONST.REPORT.TYPE.EXPENSE});
            const scan1 = buildTransaction({transactionID: 'scan-existing-1', iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN});
            const scan2 = buildTransaction({transactionID: 'scan-existing-2', iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN});

            // When the batch is submitted
            await submit(buildParams({report: expenseReport, transaction: scan1, transactions: [scan1, scan2]}), false, [CONST.BETAS.ASAP_SUBMIT]);

            // Then the first scan defers auto-submit because both scans land on the existing report
            expect(mockPlanRequestMoney.mock.calls.map(([callParams]) => callParams.shouldDeferAutoSubmit)).toEqual([true, false]);
        });
    });

    describe('vendor forwarding', () => {
        it('forwards a selected vendor to planRequestMoney', async () => {
            // Given a workspace manual expense draft with an enabled vendor selected during creation
            const selectedVendor = {externalID: 'vendor-42', name: 'Acme Supplies', wasManuallySet: true};
            const transaction = buildTransaction({
                comment: {vendor: selectedVendor},
            });

            // When the expense is submitted
            await submit(buildParams({transaction, transactions: [transaction], isPolicyExpenseChat: true}), false);

            // Then the selected vendor is included in transactionParams passed to planRequestMoney
            expect(mockPlanRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        vendor: selectedVendor,
                    }),
                }),
            );
        });

        it('omits an unresolved optimistic vendor ID from planRequestMoney', async () => {
            // Given a draft transaction carrying an unresolved optimistic vendor placeholder
            const transaction = buildTransaction({
                comment: {vendor: {externalID: 'optimistic_vendor_123', name: 'Pending Vendor', wasManuallySet: true}},
            });

            // When the expense is submitted
            await submit(buildParams({transaction, transactions: [transaction], isPolicyExpenseChat: true}), false);

            // Then the placeholder vendor is omitted instead of sending an invalid vendorID to the backend
            expect(mockPlanRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        vendor: undefined,
                    }),
                }),
            );
        });
    });
});
