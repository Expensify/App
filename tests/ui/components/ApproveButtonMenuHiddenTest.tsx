import {render} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsContext} from '@components/CurrentUserPersonalDetailsProvider';
import ApprovePrimaryAction from '@components/MoneyReportHeaderPrimaryAction/ApprovePrimaryAction';
import ApproveActionCell from '@components/Search/SearchList/ListItem/ActionCell/ApproveActionCell';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const mockApprovalButtonProps: {current?: {onApprove: unknown; shouldPassMenuHidden?: boolean; isDisabled?: boolean}} = {};
jest.mock('@components/ExpenseHeaderApprovalButton', () => ({
    __esModule: true,
    default: (props: {onApprove: unknown; shouldPassMenuHidden?: boolean; isDisabled?: boolean}) => {
        mockApprovalButtonProps.current = props;
        return null;
    },
}));
const mockApproveExpenseReport = jest.fn();
jest.mock('@components/MoneyReportHeaderPrimaryAction/useConfirmApproval', () => ({
    __esModule: true,
    default: () => ({approveExpenseReport: mockApproveExpenseReport, isAnyTransactionOnHold: true, moneyRequestReport: undefined, transactions: []}),
}));
jest.mock('@components/PaymentAnimationsContext', () => ({
    usePaymentAnimationsContext: () => ({isPaidAnimationRunning: false, startApprovedAnimation: jest.fn()}),
}));
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({}),
    useSearchResultsContext: () => ({currentSearchTransactionsByReportID: new Map()}),
}));
jest.mock('@hooks/useTransactionsAndViolationsForReport', () => ({__esModule: true, default: () => ({transactions: {}, violations: {}})}));
jest.mock('@hooks/usePersonalDetailsByLogin', () => ({__esModule: true, default: () => ({})}));

describe('Approve buttons that read Onyx when approving', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(() => {
        mockApprovalButtonProps.current = undefined;
    });

    it.each([
        [
            'the report header',
            () => (
                <ApprovePrimaryAction
                    reportID="1"
                    chatReportID="2"
                />
            ),
        ],
        [
            'a Search row',
            () => (
                <ApproveActionCell
                    isLoading={false}
                    reportID="1"
                    policyID="policy1"
                    chatReport={undefined}
                />
            ),
        ],
    ])('ask the held expenses menu for its hide promise in %s', async (_case, renderButton) => {
        // Given the approval handler from useConfirmApproval, which reads Onyx when it runs

        // When the Approve button renders
        render(renderButton());
        await waitForBatchedUpdatesWithAct();

        // Then the button gets that handler
        expect(mockApprovalButtonProps.current?.onApprove).toBe(mockApproveExpenseReport);
        // And it asks the menu to run it at the press with the hide promise
        expect(mockApprovalButtonProps.current?.shouldPassMenuHidden).toBe(true);
    });

    it.each([
        {
            description: 'enables Approve for a bill receiver when preventSelfApproval is on and the vendor is another account',
            report: {reportID: '10', type: CONST.REPORT.TYPE.BILL, policyID: 'policy1', ownerAccountID: 100, managerID: 100, billSenderAccountID: 200},
            expectedDisabled: false,
        },
        {
            description: 'disables Approve for a bill vendor when preventSelfApproval is on',
            report: {reportID: '10', type: CONST.REPORT.TYPE.BILL, policyID: 'policy1', ownerAccountID: 300, managerID: 100, billSenderAccountID: 100},
            expectedDisabled: true,
        },
        {
            description: 'disables Approve for an expense report owner when preventSelfApproval is on',
            report: {reportID: '10', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1', ownerAccountID: 100, managerID: 100},
            expectedDisabled: true,
        },
    ])('$description', async ({report, expectedDisabled}) => {
        // Given a policy with preventSelfApproval enabled and the current user as the report manager
        const approverAccountID = 100;
        const approverEmail = 'approver@example.com';
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: approverAccountID, email: approverEmail});
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[approverAccountID]: {accountID: approverAccountID, login: approverEmail}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {
            id: 'policy1',
            type: CONST.POLICY.TYPE.CORPORATE,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            approver: approverEmail,
            preventSelfApproval: true,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}10`, {
            ...report,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        await waitForBatchedUpdatesWithAct();

        // When ApprovePrimaryAction renders for the report
        render(
            <CurrentUserPersonalDetailsContext.Provider value={{accountID: approverAccountID, login: approverEmail}}>
                <ApprovePrimaryAction
                    reportID="10"
                    chatReportID="2"
                />
            </CurrentUserPersonalDetailsContext.Provider>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then isDisabled follows the bill sender for bills and the report owner for expense reports
        expect(!!mockApprovalButtonProps.current?.isDisabled).toBe(expectedDisabled);
    });
});
