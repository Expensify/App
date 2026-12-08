import {act, render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';

import useOpenReport from '@hooks/useOpenReport';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SplitDetailsNavigatorParamList} from '@libs/Navigation/types';

import type {WithReportAndReportActionOrNotFoundProps} from '@pages/inbox/report/withReportAndReportActionOrNotFound';
import DynamicSplitBillDetailsPage from '@pages/iou/DynamicSplitBillDetailsPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type {ReportAction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomReportAction from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@pages/inbox/report/withReportAndReportActionOrNotFound', () => ({__esModule: true, default: (component: unknown) => component}));
jest.mock('@hooks/useOpenReport');
jest.mock('@hooks/useDynamicBackPath', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: () => ({isOffline: false})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({}), useMemoizedLazyIllustrations: () => ({})}));
jest.mock('@components/FullscreenLoadingIndicator', () => {
    const {createElement} = jest.requireActual<typeof React>('react');
    return {__esModule: true, default: () => createElement('View', {testID: 'LoadingSplit'})};
});
jest.mock('@components/MoneyRequestConfirmationList', () => {
    const {createElement} = jest.requireActual<typeof React>('react');
    return {__esModule: true, default: () => createElement('View', {testID: 'SplitDetails'})};
});
jest.mock('@components/BlockingViews/FullPageNotFoundView', () => {
    const {createElement} = jest.requireActual<typeof React>('react');
    return {
        __esModule: true,
        default: ({shouldShow, children}: {shouldShow: boolean; children: React.ReactNode}) => (shouldShow ? createElement('View', {testID: 'MissingSplit'}) : children),
    };
});

const report = createRandomReport(123, undefined);
const reportAction: ReportAction = {
    ...createRandomReportAction(456),
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.SPLIT, IOUTransactionID: '789', participantAccountIDs: [1, 2]},
};
const props = createMock<WithReportAndReportActionOrNotFoundProps & PlatformStackScreenProps<SplitDetailsNavigatorParamList, typeof SCREENS.SPLIT_DETAILS.DYNAMIC_ROOT>>({
    report,
    reportAction,
});
const mockOpenReport = jest.fn();

function renderPage() {
    return render(
        <LocaleContextProvider>
            <DynamicSplitBillDetailsPage {...props} />
        </LocaleContextProvider>,
    );
}

async function setPending(isPending: boolean) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, isPending ? [{command: 'OpenReport', data: {reportID: report.reportID}}] : []);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${report.reportID}`, {isLoadingInitialReportActions: isPending});
    });
    await waitForBatchedUpdatesWithAct();
}

describe('DynamicSplitBillDetailsPage recovery', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(async () => {
        await act(() => Onyx.clear());
        mockOpenReport.mockClear();
        jest.mocked(useOpenReport).mockReturnValue(mockOpenReport);
    });

    it('fetches once and keeps loading until an empty response settles', async () => {
        // Given a split action restored without its live transaction, as on Spend > Chats.
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When dispatch has started but the request is not queued yet, not-found must stay hidden.
        expect(screen.getByTestId('LoadingSplit')).toBeTruthy();
        expect(screen.queryByTestId('MissingSplit')).toBeNull();
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
        expect(mockOpenReport).toHaveBeenCalledWith({
            reportID: report.reportID,
            reportActionID: reportAction.reportActionID,
            hasReportActions: true,
            shouldMarkAsRead: false,
            shouldKeepManualUnreadMarker: true,
        });
        await setPending(true);
        expect(screen.queryByTestId('MissingSplit')).toBeNull();
        await setPending(false);

        // Then a genuinely missing split becomes not-found without retrying indefinitely.
        expect(screen.getByTestId('MissingSplit')).toBeTruthy();
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('renders the details when recovery supplies the transaction', async () => {
        // Given missing split data with a targeted fetch in flight.
        renderPage();
        await waitForBatchedUpdatesWithAct();
        await setPending(true);

        // When OpenReport restores the live split transaction and settles.
        await act(() => Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}789`, createRandomTransaction(789)));
        await setPending(false);

        // Then the details replace the loader, with no second fetch.
        expect(screen.getByTestId('SplitDetails')).toBeTruthy();
        expect(screen.queryByTestId('MissingSplit')).toBeNull();
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });

    it('does not fetch an already cached transaction', async () => {
        // Given an available live transaction.
        await act(() => Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}789`, createRandomTransaction(789)));

        // When opening split details from an already hydrated chat.
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the cached details remain usable without a redundant request.
        expect(screen.getByTestId('SplitDetails')).toBeTruthy();
        expect(mockOpenReport).not.toHaveBeenCalled();
    });
});
