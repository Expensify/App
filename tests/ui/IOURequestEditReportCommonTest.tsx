import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import IOURequestEditReportCommon from '@pages/iou/request/step/IOURequestEditReportCommon';
import useReportPickerActions from '@pages/iou/request/step/IOURequestStepReport/hooks/useReportPickerActions';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import type {IOUAction} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import {NavigationContainer} from '@react-navigation/native';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const FAKE_REPORT_ID = '1';
const FAKE_POLICY_ID = '1';
const FAKE_TRANSACTION_ID = '2';
const ELIGIBLE_REPORT_ID = '3';
const SOURCE_REPORT_ID = 'sourceReport';
const FAKE_EMAIL = 'fake@gmail.com';
const FAKE_ACCOUNT_ID = 1;
const FAKE_SECOND_ACCOUNT_ID = 2;
// The homeAddressRequired modal chains a `.then()` off the confirm result to decide whether to open the address page.
const mockShowConfirmModal = jest.fn().mockResolvedValue({action: 'CLOSE'});

jest.mock('@hooks/useConfirmModal', () => () => ({
    showConfirmModal: mockShowConfirmModal,
}));

/**
 * Helper function to render the IOURequestEditReportCommon component with required providers.
 * This encapsulates the component setup and makes tests more readable.
 */
const renderIOURequestEditReportCommon = ({
    selectedReportID = '',
    selectedPolicyID,
    transactionPolicyID,
    transactionIDs,
    isManualDistanceRequest = false,
    isOdometerDistanceRequest = false,
    isDistanceRequest = false,
    isPerDiemRequest = false,
    isCreatingExpense = false,
    isEditing = false,
    selectReport = jest.fn(),
    createReport,
    selectNoReport,
    onNavigateAway,
}: {
    selectedReportID: string;
    selectedPolicyID?: string;
    transactionPolicyID?: string;
    transactionIDs?: string[];
    isManualDistanceRequest?: boolean;
    isOdometerDistanceRequest?: boolean;
    isDistanceRequest?: boolean;
    isPerDiemRequest?: boolean;
    isCreatingExpense?: boolean;
    isEditing?: boolean;
    selectReport?: jest.Mock;
    createReport?: jest.Mock;
    selectNoReport?: jest.Mock;
    onNavigateAway?: jest.Mock;
}) =>
    render(
        <NavigationContainer>
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <IOURequestEditReportCommon
                    createReportSentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    autoReportSentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    removeFromReportSentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    selectedReportID={selectedReportID}
                    selectedPolicyID={selectedPolicyID}
                    transactionPolicyID={transactionPolicyID}
                    transactionIDs={transactionIDs}
                    isManualDistanceRequest={isManualDistanceRequest}
                    isOdometerDistanceRequest={isOdometerDistanceRequest}
                    isDistanceRequest={isDistanceRequest}
                    selectReport={selectReport}
                    createReport={createReport}
                    selectNoReport={selectNoReport}
                    onNavigateAway={onNavigateAway}
                    backTo=""
                    isPerDiemRequest={isPerDiemRequest}
                    isCreatingExpense={isCreatingExpense}
                    isEditing={isEditing}
                />
            </ComposeProviders>
        </NavigationContainer>,
    );

function ReportPickerWithActions({action, transaction}: {action: IOUAction; transaction: Transaction}) {
    const {listProps} = useReportPickerActions({
        action,
        transaction,
        transactionID: transaction.transactionID,
        iouType: CONST.IOU.TYPE.SUBMIT,
        reportIDFromRoute: FAKE_REPORT_ID,
        goBack: jest.fn(),
    });

    return (
        <IOURequestEditReportCommon
            {...listProps}
            createReportSentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            autoReportSentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            removeFromReportSentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            backTo=""
        />
    );
}

describe('IOURequestEditReportCommon', () => {
    describe('RBR', () => {
        beforeAll(() => {
            // Initialize Onyx with test configuration
            Onyx.init({
                keys: ONYXKEYS,
                initialKeyStates: {
                    [ONYXKEYS.SESSION]: {accountID: FAKE_ACCOUNT_ID, email: FAKE_EMAIL},
                },
            });
            initOnyxDerivedValues();
            return waitForBatchedUpdatesWithAct();
        });

        beforeEach(async () => {
            await act(async () => {
                await Onyx.multiSet({
                    [`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}` as const]: createRandomPolicy(Number(FAKE_POLICY_ID), CONST.POLICY.TYPE.TEAM),
                    [`${ONYXKEYS.COLLECTION.REPORT}${FAKE_REPORT_ID}` as const]: {
                        reportID: FAKE_REPORT_ID,
                        reportName: 'Expense Report',
                        ownerAccountID: FAKE_ACCOUNT_ID,
                        policyID: FAKE_POLICY_ID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                        stateNum: CONST.REPORT.STATE_NUM.OPEN,
                        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    },
                });
            });
            return waitForBatchedUpdatesWithAct();
        });

        afterEach(async () => {
            await act(async () => {
                await Onyx.clear();
            });
            jest.clearAllMocks();
            return waitForBatchedUpdatesWithAct();
        });

        it('should not show DotIndicator when the report has brickRoadIndicator', async () => {
            // Given a transaction report
            const mockTransactionReport: Report = {
                reportID: FAKE_TRANSACTION_ID,
                reportName: 'Transaction Report',
                ownerAccountID: FAKE_ACCOUNT_ID,
                policyID: FAKE_POLICY_ID,
            };

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockTransactionReport.reportID}`, mockTransactionReport);
            });
            await waitForBatchedUpdatesWithAct();

            // When the component is rendered with the transaction reports
            renderIOURequestEditReportCommon({selectedReportID: mockTransactionReport.reportID, selectedPolicyID: mockTransactionReport.policyID});
            await waitForBatchedUpdatesWithAct();

            // Then the expense report should be displayed
            const reportItem = screen.getByText('Expense Report');
            expect(reportItem).toBeTruthy();

            // Then do not show RBR
            const dotIndicators = screen.queryAllByTestId(CONST.DOT_INDICATOR_TEST_ID);
            expect(dotIndicators).toHaveLength(0);
        });

        it('does not list an ineligible report for a policy admin after canAddTransaction rejects it', async () => {
            // Given a policy admin, an ineligible destination report, and an eligible destination report
            const sourceReport: Report = {
                reportID: SOURCE_REPORT_ID,
                reportName: 'Source Report',
                ownerAccountID: FAKE_ACCOUNT_ID,
                policyID: FAKE_POLICY_ID,
            };
            await act(async () => {
                await Onyx.multiSet({
                    [`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}` as const]: {
                        ...createRandomPolicy(Number(FAKE_POLICY_ID), CONST.POLICY.TYPE.TEAM),
                        role: CONST.POLICY.ROLE.ADMIN,
                        autoReporting: true,
                        autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                        approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT}${FAKE_REPORT_ID}` as const]: {
                        reportID: FAKE_REPORT_ID,
                        reportName: 'Ineligible Report',
                        ownerAccountID: FAKE_ACCOUNT_ID,
                        policyID: FAKE_POLICY_ID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                        stateNum: CONST.REPORT.STATE_NUM.OPEN,
                        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                        transactionCount: 1,
                        total: -100,
                        nonReimbursableTotal: -100,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT}${ELIGIBLE_REPORT_ID}` as const]: {
                        reportID: ELIGIBLE_REPORT_ID,
                        reportName: 'Eligible Report',
                        ownerAccountID: FAKE_ACCOUNT_ID,
                        policyID: FAKE_POLICY_ID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                        stateNum: CONST.REPORT.STATE_NUM.OPEN,
                        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                        transactionCount: 1,
                        total: -100,
                        nonReimbursableTotal: 0,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_ID}` as const]: sourceReport,
                });
            });
            await waitForBatchedUpdatesWithAct();

            // When the move-report picker is rendered
            renderIOURequestEditReportCommon({selectedReportID: sourceReport.reportID, selectedPolicyID: sourceReport.policyID});
            await waitForBatchedUpdatesWithAct();

            // Then aggregate totals alone do not hide the destination before its transaction is loaded
            expect(screen.getByText('Ineligible Report')).toBeOnTheScreen();

            // When the complete destination transaction set becomes available
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${FAKE_TRANSACTION_ID}`, {
                    transactionID: FAKE_TRANSACTION_ID,
                    reportID: FAKE_REPORT_ID,
                    reimbursable: false,
                });
            });
            await waitForBatchedUpdatesWithAct();

            // Then the ineligible report is not re-added by the policy-admin fallback
            expect(screen.queryByText('Ineligible Report')).not.toBeOnTheScreen();
            // And the eligible report remains available
            expect(screen.getByText('Eligible Report')).toBeOnTheScreen();
        });

        it.each([
            {isCreatingExpense: true, isEditing: false, shouldShowReport: false},
            {isCreatingExpense: false, isEditing: true, shouldShowReport: true},
            {isCreatingExpense: false, isEditing: false, shouldShowReport: true},
        ])('preserves move permissions but uses save eligibility for creation: %j', async ({isCreatingExpense, isEditing, shouldShowReport}) => {
            // Given an admin's retracted report containing only non-reimbursable expenses
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, {
                    role: CONST.POLICY.ROLE.ADMIN,
                    autoReporting: true,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
                    pendingAction: undefined,
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${FAKE_TRANSACTION_ID}`, {
                    transactionID: FAKE_TRANSACTION_ID,
                    reportID: FAKE_REPORT_ID,
                    amount: -100,
                    currency: 'USD',
                    created: '2026-01-01',
                    merchant: 'Merchant',
                    reimbursable: false,
                });
            });
            await waitForBatchedUpdatesWithAct();

            // When the same picker opens for creation, editing, or a caller that does not set isEditing
            renderIOURequestEditReportCommon({selectedReportID: FAKE_REPORT_ID, selectedPolicyID: FAKE_POLICY_ID, isCreatingExpense, isEditing});
            await waitForBatchedUpdatesWithAct();

            // Then only creation hides the rejected destination, preserving all existing move callers
            expect(!!screen.queryByText('Expense Report')).toBe(shouldShowReport);
        });

        it.each([CONST.IOU.ACTION.CREATE, CONST.IOU.ACTION.EDIT])('forwards %s eligibility through the picker hook', async (action) => {
            // Given an admin with an ineligible non-reimbursable report and an eligible open report
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, {
                    role: CONST.POLICY.ROLE.ADMIN,
                    autoReporting: true,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
                    pendingAction: undefined,
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${FAKE_TRANSACTION_ID}`, {
                    transactionID: FAKE_TRANSACTION_ID,
                    reportID: FAKE_REPORT_ID,
                    amount: -100,
                    currency: 'USD',
                    created: '2026-01-01',
                    merchant: 'Merchant',
                    reimbursable: false,
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}eligibleReport`, {
                    reportID: 'eligibleReport',
                    reportName: 'Eligible Report',
                    ownerAccountID: FAKE_ACCOUNT_ID,
                    policyID: FAKE_POLICY_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                });
            });
            await waitForBatchedUpdatesWithAct();

            // When the real hook supplies the picker props from the action, without setting isCreatingExpense directly
            render(
                <NavigationContainer>
                    <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                        <ReportPickerWithActions
                            action={action}
                            transaction={{
                                transactionID: 'draftExpense',
                                reportID: FAKE_REPORT_ID,
                                amount: -100,
                                created: '2026-01-01',
                                currency: 'USD',
                                merchant: 'Merchant',
                                participants: [{policyID: FAKE_POLICY_ID, reportID: FAKE_REPORT_ID, isPolicyExpenseChat: true}],
                            }}
                        />
                    </ComposeProviders>
                </NavigationContainer>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then creation hides the rejected destination, editing preserves the admin bypass, and eligible reports remain visible
            expect(!!screen.queryByText('Expense Report')).toBe(action === CONST.IOU.ACTION.EDIT);
            expect(screen.getByText('Eligible Report')).toBeTruthy();
        });

        it('does not apply moving eligibility to submitted reports during creation', async () => {
            // Given an instant-submit workspace with payments off and a submitted reimbursable report
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, {
                    role: CONST.POLICY.ROLE.ADMIN,
                    autoReporting: true,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
                    pendingAction: undefined,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_REPORT_ID}`, {
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                });
            });
            await waitForBatchedUpdatesWithAct();

            // When the create-flow picker lists destinations
            renderIOURequestEditReportCommon({selectedReportID: FAKE_REPORT_ID, selectedPolicyID: FAKE_POLICY_ID, isCreatingExpense: true});
            await waitForBatchedUpdatesWithAct();

            // Then a report accepted only for moving transactions is not offered for creation
            expect(screen.queryByText('Expense Report')).toBeNull();
        });

        it.each([CONST.REPORT.MAX_TRANSACTIONS - 1, CONST.REPORT.MAX_TRANSACTIONS])('checks a move to a report with %i expenses', async (transactionCount) => {
            // Given the selection includes one expense already on the destination and one new expense
            const selectReport = jest.fn();
            const sourceReport = {reportID: 'source', ownerAccountID: FAKE_ACCOUNT_ID, policyID: FAKE_POLICY_ID};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`, sourceReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_REPORT_ID}`, {transactionCount});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${FAKE_TRANSACTION_ID}`, {transactionID: FAKE_TRANSACTION_ID, reportID: FAKE_REPORT_ID});
            });
            await waitForBatchedUpdatesWithAct();
            renderIOURequestEditReportCommon({selectedReportID: sourceReport.reportID, selectedPolicyID: FAKE_POLICY_ID, transactionIDs: [FAKE_TRANSACTION_ID, 'incoming'], selectReport});
            await waitForBatchedUpdatesWithAct();

            // When the user chooses that destination
            fireEvent.press(screen.getByText('Expense Report'));
            await waitForBatchedUpdatesWithAct();

            // Then the existing expense does not count twice, and reaching the limit is allowed
            if (transactionCount === CONST.REPORT.MAX_TRANSACTIONS) {
                expect(selectReport).not.toHaveBeenCalled();
                expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({prompt: translateLocal('iou.moveExpensesMaxTransactionsError')}));
                return;
            }
            expect(selectReport).toHaveBeenCalledTimes(1);
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
        });

        const setUpCommuterExclusionTest = async () => {
            const currentReport: Report = {
                reportID: 'currentReport',
                reportName: 'Current Report',
                ownerAccountID: FAKE_ACCOUNT_ID,
                policyID: 'currentPolicy',
            };
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${currentReport.reportID}`, currentReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, {
                    ...createRandomPolicy(Number(FAKE_POLICY_ID), CONST.POLICY.TYPE.TEAM),
                    role: CONST.POLICY.ROLE.ADMIN,
                    pendingAction: undefined,
                    commuterExclusions: {
                        method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                        fixedDistance: 1,
                        fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();

            return currentReport;
        };

        it.each([
            ['a manual', {isManualDistanceRequest: true}],
            ['an odometer', {isOdometerDistanceRequest: true}],
        ])('blocks moving %s distance expense to a report with commuter exclusions', async (_distanceType, requestTypeProps) => {
            const currentReport = await setUpCommuterExclusionTest();
            const selectReport = jest.fn();

            renderIOURequestEditReportCommon({selectedReportID: currentReport.reportID, transactionIDs: [FAKE_TRANSACTION_ID], selectReport, ...requestTypeProps});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Expense Report'));

            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
            expect(selectReport).not.toHaveBeenCalled();
        });

        it('closes an anchored container when a pick is blocked, so the block modal can navigate on without it', async () => {
            // Given a manual distance expense whose report list opened in a container anchored to the expense form's row,
            // and a report on a workspace with commuter exclusions, which blocks the move with a modal whose button may
            // open the personal details page
            const currentReport = await setUpCommuterExclusionTest();
            const selectReport = jest.fn();
            const onNavigateAway = jest.fn();

            // When that report is picked
            renderIOURequestEditReportCommon({selectedReportID: currentReport.reportID, transactionIDs: [FAKE_TRANSACTION_ID], selectReport, onNavigateAway, isManualDistanceRequest: true});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Expense Report'));

            // Then the block modal shows, nothing is picked, and the container is told to close so it never stays under the page the modal opens
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
            expect(selectReport).not.toHaveBeenCalled();
            expect(onNavigateAway).toHaveBeenCalledTimes(1);
        });

        it('allows moving a GPS distance expense to a report with commuter exclusions', async () => {
            const currentReport = await setUpCommuterExclusionTest();
            const selectReport = jest.fn();

            renderIOURequestEditReportCommon({selectedReportID: currentReport.reportID, transactionIDs: [FAKE_TRANSACTION_ID], selectReport});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Expense Report'));
            await waitForBatchedUpdatesWithAct();

            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            expect(selectReport).toHaveBeenCalledTimes(1);
        });

        const setUpHomeAndOfficeCommuterExclusionTest = async () => {
            const currentReport: Report = {
                reportID: 'currentReport',
                reportName: 'Current Report',
                ownerAccountID: FAKE_ACCOUNT_ID,
                policyID: 'currentPolicy',
            };
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${currentReport.reportID}`, currentReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, {
                    ...createRandomPolicy(Number(FAKE_POLICY_ID), CONST.POLICY.TYPE.TEAM),
                    role: CONST.POLICY.ROLE.ADMIN,
                    pendingAction: undefined,
                    commuterExclusions: {
                        method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();

            return currentReport;
        };

        it('blocks moving a map/GPS distance expense (e.g. created in a self DM) to a report with home and office commuter exclusions when the user has no home address', async () => {
            const currentReport = await setUpHomeAndOfficeCommuterExclusionTest();
            const selectReport = jest.fn();

            renderIOURequestEditReportCommon({
                selectedReportID: currentReport.reportID,
                transactionIDs: [FAKE_TRANSACTION_ID],
                isDistanceRequest: true,
                selectReport,
            });
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Expense Report'));

            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
            expect(selectReport).not.toHaveBeenCalled();
        });

        it('allows moving a map/GPS distance expense to a report with home and office commuter exclusions when the user has a home address', async () => {
            const currentReport = await setUpHomeAndOfficeCommuterExclusionTest();
            const selectReport = jest.fn();

            await act(async () => {
                await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {addresses: [{street: '123 Main St', city: 'San Francisco', state: 'CA', zip: '94105', country: 'US', current: true}]});
            });
            await waitForBatchedUpdatesWithAct();

            renderIOURequestEditReportCommon({
                selectedReportID: currentReport.reportID,
                transactionIDs: [FAKE_TRANSACTION_ID],
                isDistanceRequest: true,
                selectReport,
            });
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Expense Report'));
            await waitForBatchedUpdatesWithAct();

            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            expect(selectReport).toHaveBeenCalledTimes(1);
        });

        it('offers no report for a new expense, even with no report to list', async () => {
            // Given a new expense on a workspace with no outstanding report, which can still go on no report at all
            const selectNoReport = jest.fn();

            // When the list renders and None is pressed
            renderIOURequestEditReportCommon({selectedReportID: '', selectNoReport});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('None'), {});

            // Then the list shows the option rather than the not found page, and the pick is handed on
            expect(selectNoReport).toHaveBeenCalledTimes(1);
        });

        it('marks no report as the current choice only for an expense that is off any report', async () => {
            // Given an expense being created that was left off any report, so no report row in the list is the picked one
            const {unmount} = renderIOURequestEditReportCommon({selectedReportID: CONST.REPORT.UNREPORTED_REPORT_ID, selectNoReport: jest.fn()});
            await waitForBatchedUpdatesWithAct();

            // Then the None row reads as selected, because a screen reader has no other way to tell it is the current choice
            expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'None', selected: true})).toBeOnTheScreen();
            unmount();

            // When the expense is on a report instead
            renderIOURequestEditReportCommon({selectedReportID: FAKE_REPORT_ID, selectNoReport: jest.fn()});
            await waitForBatchedUpdatesWithAct();

            // Then the None row does not read as selected, because that report's own row is the picked one
            expect(screen.queryByRole(CONST.ROLE.BUTTON, {name: 'None', selected: true})).toBeNull();
            expect(screen.getByText('None')).toBeOnTheScreen();
        });

        it('does not offer no report unless the caller supports it', async () => {
            // Given a list opened for an expense that cannot be left off a report, such as a saved one being moved
            // When the list renders
            renderIOURequestEditReportCommon({selectedReportID: '', createReport: jest.fn()});
            await waitForBatchedUpdatesWithAct();

            // Then only the new report option is offered
            expect(screen.getByText('Create report')).toBeOnTheScreen();
            expect(screen.queryByText('None')).toBeNull();
        });

        it('blocks creating a report for a manual distance expense with commuter exclusions', async () => {
            const currentReport = await setUpCommuterExclusionTest();
            const createReport = jest.fn();

            renderIOURequestEditReportCommon({
                selectedReportID: currentReport.reportID,
                transactionPolicyID: FAKE_POLICY_ID,
                transactionIDs: [FAKE_TRANSACTION_ID],
                isManualDistanceRequest: true,
                createReport,
            });
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Create report'), {});

            expect(createReport).not.toHaveBeenCalled();
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        });

        it('closes an anchored container when creating a report is blocked', async () => {
            // Given a manual distance expense in an anchored container, on a workspace with commuter exclusions
            const currentReport = await setUpCommuterExclusionTest();
            const createReport = jest.fn();
            const onNavigateAway = jest.fn();

            // When Create report is pressed
            renderIOURequestEditReportCommon({
                selectedReportID: currentReport.reportID,
                transactionPolicyID: FAKE_POLICY_ID,
                transactionIDs: [FAKE_TRANSACTION_ID],
                isManualDistanceRequest: true,
                createReport,
                onNavigateAway,
            });
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Create report'), {});

            // Then no report is created, the block modal shows, and the container is told to close
            expect(createReport).not.toHaveBeenCalled();
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
            expect(onNavigateAway).toHaveBeenCalledTimes(1);
        });

        it('blocks moving a per diem expense to a report whose policy is missing its custom unit', async () => {
            const currentReport: Report = {
                reportID: 'currentReport',
                reportName: 'Current Report',
                ownerAccountID: FAKE_ACCOUNT_ID,
                policyID: 'currentPolicy',
            };

            // Given a destination policy that accepts per diem expenses, but not through the custom unit this expense uses
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${currentReport.reportID}`, currentReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, {
                    ...createRandomPolicy(Number(FAKE_POLICY_ID), CONST.POLICY.TYPE.TEAM),
                    role: CONST.POLICY.ROLE.ADMIN,
                    pendingAction: undefined,
                    customUnits: {
                        destinationUnit: {
                            customUnitID: 'destinationUnit',
                            name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                            enabled: true,
                            attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                            rates: {},
                        },
                    },
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${FAKE_TRANSACTION_ID}`, {
                    transactionID: FAKE_TRANSACTION_ID,
                    reportID: currentReport.reportID,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
                    comment: {customUnit: {customUnitID: 'unitMissingFromDestination'}},
                });
            });
            await waitForBatchedUpdatesWithAct();

            const selectReport = jest.fn();

            renderIOURequestEditReportCommon({selectedReportID: currentReport.reportID, transactionIDs: [FAKE_TRANSACTION_ID], isPerDiemRequest: true, selectReport});
            await waitForBatchedUpdatesWithAct();

            // When the destination report is selected
            fireEvent.press(screen.getByText('Expense Report'));
            await waitForBatchedUpdatesWithAct();

            // Then the move is blocked and the warning is shown through the global confirm modal
            expect(selectReport).not.toHaveBeenCalled();
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
            expect(mockShowConfirmModal).toHaveBeenCalledWith(
                expect.objectContaining({
                    prompt: translateLocal('iou.moveExpensesError'),
                    shouldShowCancelButton: false,
                }),
            );
        });
    });

    describe('NotFound', () => {
        beforeAll(() => {
            // Initialize Onyx with test configuration
            Onyx.init({
                keys: ONYXKEYS,
                initialKeyStates: {
                    [ONYXKEYS.SESSION]: {accountID: FAKE_SECOND_ACCOUNT_ID, email: FAKE_EMAIL},
                },
            });
        });

        beforeEach(async () => {
            await act(async () => {
                await Onyx.multiSet({
                    [`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}` as const]: {
                        ...createRandomPolicy(Number(FAKE_POLICY_ID), CONST.POLICY.TYPE.TEAM),
                        role: CONST.POLICY.ROLE.USER,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT}${FAKE_REPORT_ID}` as const]: {
                        reportID: FAKE_REPORT_ID,
                        reportName: 'Expense Report',
                        ownerAccountID: FAKE_ACCOUNT_ID,
                        policyID: FAKE_POLICY_ID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                        stateNum: CONST.REPORT.STATE_NUM.OPEN,
                        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    },
                });
            });
            return waitForBatchedUpdatesWithAct();
        });

        afterEach(async () => {
            await act(async () => {
                await Onyx.clear();
            });
            jest.clearAllMocks();
            return waitForBatchedUpdatesWithAct();
        });

        it('should display not found page when the report is Open and the user is not the owner or admin', async () => {
            // Given a transaction report
            const mockTransactionReport: Report = {
                reportID: FAKE_TRANSACTION_ID,
                reportName: 'Transaction Report',
                ownerAccountID: FAKE_ACCOUNT_ID,
                policyID: FAKE_POLICY_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockTransactionReport.reportID}`, mockTransactionReport);
            });
            await waitForBatchedUpdatesWithAct();

            // When the component is rendered with the transaction reports
            renderIOURequestEditReportCommon({selectedReportID: mockTransactionReport.reportID, selectedPolicyID: mockTransactionReport.policyID});
            await waitForBatchedUpdatesWithAct();

            // Then the not found page should be displayed

            const fullPageNotFoundView = screen.getByTestId('FullPageNotFoundView');
            expect(fullPageNotFoundView).toBeVisible();
        });
    });
});
