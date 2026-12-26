import {render} from '@testing-library/react-native';

import BulkActionBar from '@components/BulkActionBar';
import type {KYCWallProps} from '@components/KYCWall/types';
import SelectionBulkActionBar from '@components/MoneyRequestReportView/SelectionToolbar/SelectionBulkActionBar';
import type {PopoverMenuItem} from '@components/PopoverMenu';

import CONST from '@src/CONST';
import type {Report} from '@src/types/onyx';

import React from 'react';

import createMock from '../../utils/createMock';

const mockTriggerKYCFlow = jest.fn();

jest.mock('@components/KYCWall', () => ({
    __esModule: true,
    default: ({children}: Pick<KYCWallProps, 'children'>) => children(mockTriggerKYCFlow, {current: null}),
}));
jest.mock('@components/BulkActionBar', () => ({
    __esModule: true,
    default: jest.fn(() => null),
}));
jest.mock('@components/ReportSubmitToPopoverAnchor', () => ({
    useReportSubmitToPopoverAnchorRef: () => ({current: null}),
}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));

describe('SelectionBulkActionBar', () => {
    const onSelectionModePaymentSelect = jest.fn();
    const onWorkspacePolicySelect = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
    });

    function renderBar(report: Report) {
        render(
            <SelectionBulkActionBar
                chatReport={undefined}
                report={report}
                selectedTransactionsOptions={[]}
                selectedTransactionIDs={['tx1']}
                onSelectionModePaymentSelect={onSelectionModePaymentSelect}
                selectionModeKYCSuccess={jest.fn()}
                onWorkspacePolicySelect={onWorkspacePolicySelect}
                kycWallRef={{current: null}}
                onClearSelection={jest.fn()}
            />,
        );
        return jest.mocked(BulkActionBar).mock.calls.at(-1)?.at(0);
    }

    it('skips the KYCWall payment handler for bill payment options', () => {
        // Given a bill report in the floating bulk action bar
        const bill = createMock<Report>({reportID: 'bill1', type: CONST.REPORT.TYPE.BILL});
        const props = renderBar(bill);
        const markAsPaidOption = {
            text: 'Mark as paid',
            value: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            sentryLabel: CONST.SENTRY_LABEL.BILL_PAYMENT_BUTTON.PAYMENT_MENU.MARK_AS_PAID,
        } as PopoverMenuItem;

        // When a bill payment submenu item with a payment type value is selected
        props?.onSubItemSelected?.(markAsPaidOption, 0, undefined);

        // Then SelectionBulkActionBar skips KYCWall so the option's own onSelected handles payment once
        expect(onSelectionModePaymentSelect).not.toHaveBeenCalled();
        expect(onWorkspacePolicySelect).not.toHaveBeenCalled();
    });

    it('routes payment submenu items through KYCWall for expense reports', () => {
        // Given an expense report in the floating bulk action bar
        const expenseReport = createMock<Report>({reportID: 'expense1', type: CONST.REPORT.TYPE.EXPENSE});
        const props = renderBar(expenseReport);
        const payElsewhereOption = {
            text: 'Mark as paid',
            value: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            sentryLabel: CONST.SENTRY_LABEL.PAY_MENU.OPTION.PAY_ELSEWHERE,
        } as PopoverMenuItem;

        // When a payment submenu item is selected
        props?.onSubItemSelected?.(payElsewhereOption, 0, undefined);

        // Then SelectionBulkActionBar forwards it to the KYCWall payment handler
        expect(onSelectionModePaymentSelect).toHaveBeenCalledWith(undefined, CONST.IOU.PAYMENT_TYPE.ELSEWHERE, mockTriggerKYCFlow);
    });
});
