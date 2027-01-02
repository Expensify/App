import {renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {SelectedTransactions} from '@components/Search/types';

import useCanMoveSelectedTransactions from '@hooks/useCanMoveSelectedTransactions';

// eslint-disable-next-line no-restricted-imports -- Namespace import is required to spy on ReportUtils without replacing the production module.
import * as ReportUtils from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

function buildSelectedExpense(index: number, reportID: string) {
    return createMock<SelectedTransactions[string]>({
        isSelected: true,
        reportID,
        transaction: {...createRandomTransaction(index), transactionID: `tx${index}`, reportID},
    });
}

describe('useCanMoveSelectedTransactions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        jest.restoreAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it("checks each expense against its own report's actions", () => {
        // Given two selected expenses on different reports, and the actions of both reports
        const selectedTransactions = {tx1: buildSelectedExpense(1, 'report1'), tx2: buildSelectedExpense(2, 'report2')};
        const firstReportActions = {submitted: createMock<ReportAction>({reportActionID: 'submitted', actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED})};
        const secondReportActions = {forwarded: createMock<ReportAction>({reportActionID: 'forwarded', actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED})};
        const allReportActions = {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}report1`]: firstReportActions,
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}report2`]: secondReportActions,
        };
        const canEditSpy = jest.spyOn(ReportUtils, 'canEditFieldOfMoneyRequest').mockReturnValue(true);

        // When the hook decides whether the selection can be moved
        renderHook(() => useCanMoveSelectedTransactions(selectedTransactions, undefined, allReportActions), {wrapper: OnyxListItemProvider});

        // Then every expense is judged by the passed actions of the report it is on, because a forward on one report says nothing about the other
        expect(canEditSpy).toHaveBeenCalledWith(expect.objectContaining({transaction: expect.objectContaining({transactionID: 'tx1'}), reportActions: firstReportActions}));
        expect(canEditSpy).toHaveBeenCalledWith(expect.objectContaining({transaction: expect.objectContaining({transactionID: 'tx2'}), reportActions: secondReportActions}));
    });
});
