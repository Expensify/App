import {render} from '@testing-library/react-native';

import ApprovePrimaryAction from '@components/MoneyReportHeaderPrimaryAction/ApprovePrimaryAction';
import ApproveActionCell from '@components/Search/SearchList/ListItem/ActionCell/ApproveActionCell';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const mockApprovalButtonProps: {current?: {onApprove: unknown; shouldPassMenuHidden?: boolean}} = {};
jest.mock('@components/ExpenseHeaderApprovalButton', () => ({
    __esModule: true,
    default: (props: {onApprove: unknown; shouldPassMenuHidden?: boolean}) => {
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
});
