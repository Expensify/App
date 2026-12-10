import {render} from '@testing-library/react-native';

import SplitBillController from '@components/MoneyRequestConfirmationList/SplitBillController';
import type {SplitBillControllerProps} from '@components/MoneyRequestConfirmationList/SplitBillController';

import {adjustRemainingSplitShares} from '@libs/actions/IOU/Split';

import React from 'react';

const mockTranslate = jest.fn();
const mockGetCurrencyDecimals = jest.fn(() => 2);
const creatorAccountID = 1;
const participantAccountID = 2;

jest.mock('@hooks/useLocalize', () => () => ({translate: mockTranslate}));
jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({getCurrencyDecimals: mockGetCurrencyDecimals}),
}));
jest.mock('@libs/actions/IOU/Split', () => ({adjustRemainingSplitShares: jest.fn()}));

const baseProps: SplitBillControllerProps = {
    transaction: {
        transactionID: '123',
        amount: 1000,
        currency: 'USD',
        created: '2026-12-01',
        merchant: 'Distance',
        reportID: '456',
        splitShares: {
            [creatorAccountID]: {amount: 400, isModified: true},
            [participantAccountID]: {amount: 600, isModified: false},
        },
    },
    isTypeSplit: true,
    isReadOnly: true,
    iouAmount: 1000,
    iouCurrencyCode: 'USD',
    currentUserAccountID: creatorAccountID,
    isFocused: true,
    setFormError: jest.fn(),
};

describe('SplitBillController', () => {
    beforeEach(() => jest.clearAllMocks());

    it('does not create a draft when viewing a completed customized split', () => {
        // Given a saved split with a participant amount that was customized
        // When its read-only details are opened
        render(<SplitBillController {...baseProps} />);

        // Then viewing it cannot write split shares into the draft collection
        expect(adjustRemainingSplitShares).not.toHaveBeenCalled();
    });

    it('adjusts shares only while the split is editable', () => {
        // Given completed split details which must not change the saved shares
        const {rerender} = render(<SplitBillController {...baseProps} />);
        expect(adjustRemainingSplitShares).not.toHaveBeenCalled();

        // When editing is enabled without changing the transaction
        rerender(
            <SplitBillController
                {...baseProps}
                isReadOnly={false}
            />,
        );

        // Then editable splits still redistribute the remaining shares
        expect(adjustRemainingSplitShares).toHaveBeenCalledTimes(1);
        expect(adjustRemainingSplitShares).toHaveBeenCalledWith(baseProps.transaction, expect.any(Function));

        // When the split returns to read-only details
        rerender(<SplitBillController {...baseProps} />);

        // Then it stops writing draft shares
        expect(adjustRemainingSplitShares).toHaveBeenCalledTimes(1);
    });
});
