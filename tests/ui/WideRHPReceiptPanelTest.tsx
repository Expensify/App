import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import MoneyRequestReceiptView from '@components/ReportActionItem/MoneyRequestReceiptView';
import useRHPWidth from '@components/WideRHPContextProvider/useRHPWidth';

import WideRHPReceiptPanel from '@pages/inbox/WideRHPReceiptPanel';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Report} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

const REPORT_ID = '7001';
const mockRoute = {key: 'SearchReport-key', name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, params: {reportID: REPORT_ID}};

jest.mock('@components/WideRHPContextProvider/useRHPWidth', () => jest.fn());
jest.mock('@components/ReportActionItem/MoneyRequestReceiptView', () => () => null);
// The wide panel only exists on wide screens
jest.mock('@hooks/useResponsiveLayout');
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    useRoute: () => mockRoute,
}));

function renderPanel(report?: Report) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <OfflineWithFeedback
                pendingAction={report?.pendingFields?.createReport ?? report?.pendingFields?.reportName}
                errors={report?.errorFields?.createReport ?? report?.errors}
            >
                <WideRHPReceiptPanel />
            </OfflineWithFeedback>
        </ComposeProviders>,
    );
}

describe('WideRHPReceiptPanel', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.clearAllMocks();
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, hasErrors: true, expected: false},
        {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, hasErrors: false, expected: true},
        {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, hasErrors: true, expected: true},
    ])('forwards actual report opacity for $pendingAction with errors=$hasErrors', async ({pendingAction, hasErrors, expected}) => {
        // Given a wide report whose pending action may have an error that is still visible
        const report: Report = {
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            pendingFields: pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD ? {createReport: pendingAction} : {reportName: pendingAction},
            errors: hasErrors ? {submit: 'Submit failed'} : undefined,
        };
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        });

        // When the wide receipt renders beneath the same feedback used by ReportScreen
        const view = renderPanel(report);
        await waitForBatchedUpdatesWithAct();

        // Then local receipt feedback is suppressed only if the ancestor really dims it
        expect(view.UNSAFE_getByType(MoneyRequestReceiptView).props.hasParentPendingAction).toBe(expected);
    });

    it('opens a trip room in a wide panel', async () => {
        // Given a trip room opened in the Spend panel
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createMock<Report>({reportID: REPORT_ID, type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM}));
        });

        // When the panel renders
        renderPanel();
        await waitForBatchedUpdatesWithAct();

        // Then it asks for a wide panel from the room itself, so it stays wide even when the mark from the row press was used up by an earlier mount
        expect(useRHPWidth).toHaveBeenLastCalledWith('wide');
    });

    it('keeps a regular chat in a narrow panel', async () => {
        // Given a regular chat opened in the Spend panel
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createMock<Report>({reportID: REPORT_ID, type: CONST.REPORT.TYPE.CHAT}));
        });

        // When the panel renders
        renderPanel();
        await waitForBatchedUpdatesWithAct();

        // Then it stays narrow, since only trip rooms and expenses open wide
        expect(useRHPWidth).toHaveBeenLastCalledWith('narrow');
    });
});
