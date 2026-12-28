import {render} from '@testing-library/react-native';

import MoneyRequestInitializer from '@pages/iou/request/step/confirmation/MoneyRequestInitializer';

import {startMoneyRequest} from '@userActions/IOU/MoneyRequest';

import CONST from '@src/CONST';
import type {Transaction} from '@src/types/onyx';

import React from 'react';

import createMock from '../../utils/createMock';

jest.mock('@userActions/IOU/MoneyRequest', () => ({startMoneyRequest: jest.fn()}));
jest.mock('@libs/ReportUtils', () => ({generateReportID: jest.fn(() => 'generated-report')}));

describe('MoneyRequestInitializer', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it.each([undefined, []])('preserves an initialized global draft with participants %p until they arrive', (participants) => {
        // Given an initialized draft whose participants have not been saved yet
        const transaction: Transaction = {
            transactionID: '1',
            reportID: '2',
            amount: 100,
            currency: 'USD',
            created: '2026-12-28',
            merchant: 'Lunch',
            isFromGlobalCreate: true,
            participants,
        };

        // When confirmation mounts before the participants arrive and then receives them
        const {rerender} = render(
            <MoneyRequestInitializer
                transaction={transaction}
                iouType={CONST.IOU.TYPE.CREATE}
                reportID="2"
                draftTransactionIDs={['1']}
            />,
        );
        expect(startMoneyRequest).not.toHaveBeenCalled();
        rerender(
            <MoneyRequestInitializer
                transaction={{...transaction, participants: [{accountID: 3, selected: true}]}}
                iouType={CONST.IOU.TYPE.CREATE}
                reportID="2"
                draftTransactionIDs={['1']}
            />,
        );

        // Then neither mounting nor the participant update restarts the flow
        expect(startMoneyRequest).not.toHaveBeenCalled();
    });

    it.each([undefined, {}, {isFromFloatingActionButton: true}])('restarts when there is no initialized draft: %p', (transaction) => {
        // Given a missing draft, as after logging out, or a placeholder without a transaction ID
        // When its confirmation URL is opened
        render(
            <MoneyRequestInitializer
                transaction={transaction ? createMock<Transaction>(transaction) : undefined}
                iouType={CONST.IOU.TYPE.INVOICE}
                reportID="2"
                draftTransactionIDs={['1']}
            />,
        );

        // Then the normal start flow recovers the lost draft using the route's context
        expect(startMoneyRequest).toHaveBeenCalledTimes(1);
        expect(startMoneyRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.INVOICE, '2', ['1']);
    });

    it('does not restart when submission removes the draft after mounting', () => {
        // Given confirmation mounted with an initialized draft
        const {rerender} = render(
            <MoneyRequestInitializer
                transaction={createMock<Transaction>({transactionID: '1'})}
                iouType={CONST.IOU.TYPE.CREATE}
                reportID="2"
                draftTransactionIDs={['1']}
            />,
        );

        // When normal submission cleanup removes the draft before the page unmounts
        rerender(
            <MoneyRequestInitializer
                transaction={undefined}
                iouType={CONST.IOU.TYPE.CREATE}
                reportID="2"
                draftTransactionIDs={[]}
            />,
        );

        // Then recovery does not start another expense
        expect(startMoneyRequest).not.toHaveBeenCalled();
    });
});
