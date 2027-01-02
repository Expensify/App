import {act, renderHook} from '@testing-library/react-native';

import type {WriteReadyBarrier} from '@libs/API';
import Log from '@libs/Log';
import cleanupAfterExpenseCreate from '@libs/Navigation/helpers/cleanupAfterExpenseCreate';
import dismissModalAndOpenReportInInboxTab from '@libs/Navigation/helpers/dismissModalAndOpenReportInInboxTab';
import navigateAfterExpenseCreate from '@libs/Navigation/helpers/navigateAfterExpenseCreate';
import Navigation from '@libs/Navigation/Navigation';

import usePerDiemSubmission from '@pages/iou/request/step/confirmation/submission/usePerDiemSubmission';

import {commitPerDiemExpense, hasCompletePerDiemCustomUnit, planPerDiemExpense, submitPerDiemExpenseForSelfDM} from '@userActions/IOU/PerDiem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';

import Onyx from 'react-native-onyx';
import {RESULTS} from 'react-native-permissions';

import createMock from '../../utils/createMock';
import {buildChatReport, buildPerDiemTransaction, CURRENT_USER_PERSONAL_DETAILS, OTHER_USER_PARTICIPANT, renderAndSubmit, REPORT_ID} from '../../utils/expenseSubmissionTestUtils';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@userActions/IOU/PerDiem', () => ({
    planPerDiemExpense: jest.fn(),
    commitPerDiemExpense: jest.fn(),
    submitPerDiemExpenseForSelfDM: jest.fn(),
    hasCompletePerDiemCustomUnit: jest.fn(),
    getPerDiemExpensePolicyID: jest.fn(),
}));
jest.mock('@libs/Navigation/helpers/cleanupAfterExpenseCreate', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/Navigation/helpers/dismissModalAndOpenReportInInboxTab', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/Navigation/helpers/navigateAfterExpenseCreate', () => ({__esModule: true, default: jest.fn()}));

const EXPENSE_REPORT_ID = 'expense-1';
const PER_DIEM_TRANSACTION_ID = 'per-diem-transaction';

const mockNavigateAfterExpenseCreate = jest.mocked(navigateAfterExpenseCreate);
const mockPlanPerDiemExpense = jest.mocked(planPerDiemExpense);
const mockCommitPerDiemExpense = jest.mocked(commitPerDiemExpense);
const mockSubmitPerDiemExpenseForSelfDMAction = jest.mocked(submitPerDiemExpenseForSelfDM);
const mockHasCompletePerDiemCustomUnit = jest.mocked(hasCompletePerDiemCustomUnit);
const mockCleanupAfterExpenseCreate = jest.mocked(cleanupAfterExpenseCreate);
const mockDismissModalAndOpenReportInInboxTab = jest.mocked(dismissModalAndOpenReportInInboxTab);

const SELF_DM_REPORT_ID = 'self-dm';
const SELF_DM_REPORT: Report = {reportID: SELF_DM_REPORT_ID, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM, type: CONST.REPORT.TYPE.CHAT};

type UsePerDiemSubmissionParams = Parameters<typeof usePerDiemSubmission>[0];

function buildParams(overrides: Partial<UsePerDiemSubmissionParams> = {}): UsePerDiemSubmissionParams {
    return {
        transaction: buildPerDiemTransaction(),
        report: buildChatReport(),
        reportDrafts: {},
        policy: createMock<Policy>({id: 'policy-1'}),
        policyCategories: {},
        personalDetails: {},
        currentUserPersonalDetails: CURRENT_USER_PERSONAL_DETAILS,
        selectedParticipants: [OTHER_USER_PARTICIPANT],
        isTrackExpense: false,
        isSelfDMDestination: false,
        ...overrides,
    };
}

function buildPlan() {
    return createMock<NonNullable<ReturnType<typeof planPerDiemExpense>>>({iouReport: buildChatReport({reportID: EXPENSE_REPORT_ID}), transactionID: PER_DIEM_TRANSACTION_ID});
}

function submit(params: UsePerDiemSubmissionParams, shouldHandleNavigation: boolean) {
    return renderAndSubmit(() => usePerDiemSubmission(params), shouldHandleNavigation);
}

describe('usePerDiemSubmission', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        mockHasCompletePerDiemCustomUnit.mockReturnValue(true);
    });

    describe('expense report destination', () => {
        // The hook resolves the destination chat from the expense report before calling planPerDiemExpense. When that
        // chat only exists in REPORT_DRAFT, the draft has to arrive through the reportDrafts param.
        let getTopmostReportIdSpy: jest.SpyInstance;

        beforeEach(() => {
            // The expense report path reads the topmost report, and no navigator is mounted here
            getTopmostReportIdSpy = jest.spyOn(Navigation, 'getTopmostReportId').mockReturnValue(undefined);
            mockPlanPerDiemExpense.mockReturnValue(buildPlan());
        });

        afterEach(() => {
            getTopmostReportIdSpy.mockRestore();
        });

        function buildExpenseReportParams(reportDrafts: UsePerDiemSubmissionParams['reportDrafts']) {
            return buildParams({
                report: {reportID: EXPENSE_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, chatReportID: 'draft-chat-1'},
                reportDrafts,
            });
        }

        it('resolves the destination chat from the supplied reportDrafts when it has no real report', async () => {
            // Given an expense report whose chat only exists as a draft that is passed in
            const draftChat = {reportID: 'draft-chat-1', chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT};

            // When the per diem expense is submitted
            await submit(buildExpenseReportParams({[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}draft-chat-1`]: draftChat}), true);

            // Then the draft chat resolved, so no optimistic chat report has to be generated for it
            expect(mockPlanPerDiemExpense).toHaveBeenCalledWith(expect.objectContaining({optimisticChatReportID: undefined}));
        });

        it('ignores a draft that is only in Onyx and not in the supplied reportDrafts', async () => {
            // Given the two sources disagree on purpose: Onyx has the draft chat, the param does not
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}draft-chat-1`, {
                reportID: 'draft-chat-1',
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            });

            // When the per diem expense is submitted
            await submit(buildExpenseReportParams({}), true);

            // Then the chat is not found, so a new chat ID is generated
            const optimisticChatReportID = mockPlanPerDiemExpense.mock.calls.at(0)?.at(0)?.optimisticChatReportID;
            expect(typeof optimisticChatReportID).toBe('string');
            expect(optimisticChatReportID).not.toBe('');
        });

        it('removes the draft and opens the expense report when shouldHandleNavigation=true', async () => {
            // Given a per diem expense sent to a workspace
            const params = buildExpenseReportParams({});

            // When it is submitted and the hook handles navigation
            await submit(params, true);

            // Then the draft is removed after the transition and the expense report is opened
            expect(mockCleanupAfterExpenseCreate).toHaveBeenCalledWith({draftTransactionIDs: [CONST.IOU.OPTIMISTIC_TRANSACTION_ID], shouldWaitForUpcomingTransition: true});
            expect(mockNavigateAfterExpenseCreate).toHaveBeenCalledWith(
                expect.objectContaining({activeReportID: EXPENSE_REPORT_ID, transactionID: PER_DIEM_TRANSACTION_ID, shouldNavigate: true}),
            );
        });

        it('removes the draft without navigating when shouldHandleNavigation=false', async () => {
            // Given a per diem expense sent to a workspace, after the orchestrator already navigated
            const params = buildExpenseReportParams({});

            // When it is submitted
            await submit(params, false);

            // Then the draft is removed right away and there is no second navigation
            expect(mockCleanupAfterExpenseCreate).toHaveBeenCalledWith({draftTransactionIDs: [CONST.IOU.OPTIMISTIC_TRANSACTION_ID], shouldWaitForUpcomingTransition: false});
            expect(mockNavigateAfterExpenseCreate).toHaveBeenCalledWith(
                expect.objectContaining({activeReportID: EXPENSE_REPORT_ID, transactionID: PER_DIEM_TRANSACTION_ID, shouldNavigate: false}),
            );
        });

        it('commits the plan it built, behind the write barrier from the caller', async () => {
            // Given a per diem expense submitted after the screen started navigating, so the caller hands in a barrier
            const writeBarrier: WriteReadyBarrier = () => Promise.resolve();
            const {result} = renderHook(() => usePerDiemSubmission(buildExpenseReportParams({})));
            await waitForBatchedUpdatesWithAct();

            // When it is submitted with that barrier
            await act(async () => {
                result.current.createTransaction({locationPermissionStatus: RESULTS.DENIED, shouldHandleNavigation: false, writeBarrier});
            });

            // Then the plan is written as built and the write waits on the barrier, so it doesn't land in the middle of the transition
            expect(mockCommitPerDiemExpense).toHaveBeenCalledTimes(1);
            expect(mockCommitPerDiemExpense).toHaveBeenCalledWith(mockPlanPerDiemExpense.mock.results.at(0)?.value, writeBarrier);
        });

        it('does not write, remove the draft, or navigate when the per diem expense cannot be planned', async () => {
            // Given a per diem expense the planner refuses, for example because its workspace is missing
            mockPlanPerDiemExpense.mockReturnValue(undefined);

            // When it is submitted and the hook handles navigation
            await submit(buildExpenseReportParams({}), true);

            // Then the user stays on the confirmation page with the draft, since leaving would lose an expense that was never created
            expect(mockPlanPerDiemExpense).toHaveBeenCalledTimes(1);
            expect(mockCommitPerDiemExpense).not.toHaveBeenCalled();
            expect(mockCleanupAfterExpenseCreate).not.toHaveBeenCalled();
            expect(mockNavigateAfterExpenseCreate).not.toHaveBeenCalled();
        });
    });

    describe('chat preview flag', () => {
        const workspaceChat = buildChatReport({chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT});
        let getTopmostReportIdSpy: jest.SpyInstance;

        beforeEach(() => {
            // A submission into an expense report reads the topmost report, and no navigator is mounted here
            getTopmostReportIdSpy = jest.spyOn(Navigation, 'getTopmostReportId').mockReturnValue(undefined);
            mockPlanPerDiemExpense.mockReturnValue(buildPlan());
        });

        afterEach(() => {
            getTopmostReportIdSpy.mockRestore();
        });

        function buildWorkspaceChatParams(report: Report) {
            return buildParams({
                report,
                reportDrafts: {[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${REPORT_ID}`]: workspaceChat},
                selectedParticipants: [{accountID: CONST.DEFAULT_NUMBER_ID, reportID: REPORT_ID, isPolicyExpenseChat: true, selected: true}],
            });
        }

        it('flags the new per diem expense for the chat preview when it is submitted to the chat', async () => {
            // Given a per diem expense submitted from the workspace chat

            // When the submission finishes and this hook handles the navigation
            await submit(buildWorkspaceChatParams(workspaceChat), true);

            // Then the chat preview is asked to highlight it, since the user lands on that chat
            expect(mockNavigateAfterExpenseCreate).toHaveBeenCalledWith(expect.objectContaining({activeReportID: REPORT_ID, shouldFlagNewTransactionForChatPreview: true}));
        });

        it('does not flag the chat preview when the per diem expense is submitted into an expense report', async () => {
            // Given a per diem expense submitted from inside an expense report of that chat
            const expenseReport = buildChatReport({reportID: EXPENSE_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, chatReportID: REPORT_ID});

            // When the submission finishes
            await submit(buildWorkspaceChatParams(expenseReport), true);

            // Then the chat preview is not flagged, since the user stays on the report, whose table highlights the expense instead
            expect(mockNavigateAfterExpenseCreate).toHaveBeenCalledWith(expect.objectContaining({activeReportID: EXPENSE_REPORT_ID, shouldFlagNewTransactionForChatPreview: false}));
        });

        it('does not flag the chat preview when the navigation was already handled before the submission', async () => {
            // Given a per diem expense submitted to the workspace chat, after the caller already navigated away

            // When the submission finishes without this hook handling the navigation
            await submit(buildWorkspaceChatParams(workspaceChat), false);

            // Then the chat preview is not flagged by this hook
            expect(mockNavigateAfterExpenseCreate).toHaveBeenCalledWith(expect.objectContaining({activeReportID: REPORT_ID, shouldFlagNewTransactionForChatPreview: false}));
        });
    });

    describe('self DM tracking', () => {
        it('tracks the per diem expense through submitPerDiemExpenseForSelfDM', async () => {
            // Given a per diem expense being tracked in the self DM

            // When it is submitted
            await submit(buildParams({isTrackExpense: true}), true);

            // Then the self DM command is used, not the workspace one
            expect(mockSubmitPerDiemExpenseForSelfDMAction).toHaveBeenCalledTimes(1);
            expect(mockPlanPerDiemExpense).not.toHaveBeenCalled();
        });

        it('removes the draft and dismisses to the self DM when shouldHandleNavigation=true', async () => {
            // Given a per diem expense being tracked in the self DM

            // When it is submitted and the hook owns the navigation
            await submit(buildParams({isTrackExpense: true}), true);

            // Then the draft is removed once the transition ends and the self DM the expense was written to is opened
            const selfDMReportID = mockSubmitPerDiemExpenseForSelfDMAction.mock.calls.at(0)?.at(0)?.optimisticChatReportID;
            expect(mockCleanupAfterExpenseCreate).toHaveBeenCalledWith({draftTransactionIDs: [CONST.IOU.OPTIMISTIC_TRANSACTION_ID], shouldWaitForUpcomingTransition: true});
            expect(selfDMReportID).toBeTruthy();
            expect(mockDismissModalAndOpenReportInInboxTab).toHaveBeenCalledTimes(1);
            expect(mockDismissModalAndOpenReportInInboxTab).toHaveBeenCalledWith(selfDMReportID, false, false);
        });

        it('removes the draft without dismissing when shouldHandleNavigation=false, because the orchestrator already navigated', async () => {
            // Given a per diem expense being tracked in the self DM

            // When it is submitted after the orchestrator navigated away
            await submit(buildParams({isTrackExpense: true}), false);

            // Then only the draft is removed
            expect(mockCleanupAfterExpenseCreate).toHaveBeenCalledWith({draftTransactionIDs: [CONST.IOU.OPTIMISTIC_TRANSACTION_ID]});
            expect(mockDismissModalAndOpenReportInInboxTab).not.toHaveBeenCalled();
        });

        it('writes the expense to the self DM named by the stored ID', async () => {
            // Given a stored self DM report ID and its report
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, SELF_DM_REPORT_ID);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, SELF_DM_REPORT);

            // When a tracked per diem expense is submitted
            await submit(buildParams({isTrackExpense: true}), true);

            // Then the expense goes to that self DM instead of a new optimistic one
            const submitParams = mockSubmitPerDiemExpenseForSelfDMAction.mock.calls.at(0)?.at(0);
            expect(submitParams?.selfDMReport?.reportID).toBe(SELF_DM_REPORT_ID);
            expect(submitParams?.optimisticChatReportID).toBe(SELF_DM_REPORT_ID);
        });

        it('writes the expense to the self DM found in the reports when no ID is stored', async () => {
            // Given no stored self DM report ID, but a self DM in the loaded reports
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, SELF_DM_REPORT);

            // When a tracked per diem expense is submitted
            await submit(buildParams({isTrackExpense: true}), true);

            // Then the self DM found in the reports is used, as before
            expect(mockSubmitPerDiemExpenseForSelfDMAction.mock.calls.at(0)?.at(0)?.optimisticChatReportID).toBe(SELF_DM_REPORT_ID);
        });

        it('does not submit, remove the draft, or navigate when the custom unit is incomplete', async () => {
            // Given a custom unit the action would refuse, so the UI has to apply the same check or it would drop the draft for nothing
            mockHasCompletePerDiemCustomUnit.mockReturnValue(false);
            const logAlertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});

            try {
                // When it is submitted
                await submit(buildParams({isTrackExpense: true}), true);

                // Then nothing is written, the draft survives, and the skip is logged
                expect(mockSubmitPerDiemExpenseForSelfDMAction).not.toHaveBeenCalled();
                expect(mockCleanupAfterExpenseCreate).not.toHaveBeenCalled();
                expect(mockDismissModalAndOpenReportInInboxTab).not.toHaveBeenCalled();
                expect(logAlertSpy).toHaveBeenCalledTimes(1);
            } finally {
                logAlertSpy.mockRestore();
            }
        });
    });
});
