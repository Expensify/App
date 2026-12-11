import {act, render} from '@testing-library/react-native';

import OfflineWithFeedback from '@components/OfflineWithFeedback';
import MoneyRequestReceiptView from '@components/ReportActionItem/MoneyRequestReceiptView';

import WideRHPReceiptPanel from '@pages/inbox/WideRHPReceiptPanel';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Report} from '@src/types/onyx';

import {useRoute} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof import('@react-navigation/native')>('@react-navigation/native'),
    useRoute: jest.fn(),
}));
jest.mock('@components/WideRHPContextProvider/useRHPWidth', () => jest.fn());
jest.mock('@hooks/useResponsiveLayout', () => () => ({isSmallScreenWidth: false}));
jest.mock('@hooks/useSingleExpenseReportView', () => () => ({shouldUseSingleExpenseTableView: false}));
jest.mock('@hooks/useParentReportAction', () => () => undefined);
jest.mock('@hooks/usePaginatedReportActions', () => () => ({reportActions: []}));
jest.mock('@hooks/useReportTransactionsCollection', () => () => ({}));
jest.mock('@components/ReportActionItem/MoneyRequestReceiptView', () => () => null);

describe('wide receipt report opacity ownership', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        jest.mocked(useRoute).mockReturnValue({key: 'report', name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, params: {reportID: '1'}});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it.each([
        {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, hasErrors: true, expected: false},
        {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, hasErrors: false, expected: true},
        {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, hasErrors: true, expected: true},
    ])('forwards actual report opacity for $pendingAction with errors=$hasErrors', async ({pendingAction, hasErrors, expected}) => {
        // Given a wide report whose pending action may have an error that is still visible
        const report: Report = {
            reportID: '1',
            type: CONST.REPORT.TYPE.EXPENSE,
            pendingFields: pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD ? {createReport: pendingAction} : {reportName: pendingAction},
            errors: hasErrors ? {submit: 'Submit failed'} : undefined,
        };
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, report);
        });

        // When the wide receipt renders beneath the same feedback used by ReportScreen
        const view = render(
            <OfflineWithFeedback
                pendingAction={pendingAction}
                errors={report.errors}
            >
                <WideRHPReceiptPanel />
            </OfflineWithFeedback>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then local receipt feedback is suppressed only if the ancestor really dims it
        expect(view.UNSAFE_getByType(MoneyRequestReceiptView).props.hasParentPendingAction).toBe(expected);
    });
});
