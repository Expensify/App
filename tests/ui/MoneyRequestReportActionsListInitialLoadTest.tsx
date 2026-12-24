import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MoneyRequestReportActionsList from '@components/MoneyRequestReportView/MoneyRequestReportActionsList';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import {SearchContextProvider} from '@components/Search/SearchContextProvider';

import {useIsReportLoadPending} from '@hooks/useInFlightRequests';
import type * as InFlightRequests from '@hooks/useInFlightRequests';
import useMarkAsRead from '@hooks/useMarkAsRead';
import useNetwork from '@hooks/useNetwork';
import useNetworkWithOfflineStatus from '@hooks/useNetworkWithOfflineStatus';
import usePaginatedReportActions from '@hooks/usePaginatedReportActions';
import useUnreadMarker from '@hooks/useUnreadMarker';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type * as CoreNavigation from '@react-navigation/core';
import type ReactNative from 'react-native';

import * as NativeNavigation from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import {buildSystemAction} from '../utils/ReportTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const REPORT_ID = '100011';
const ACCOUNT_ID = 15593136;
const EMAIL = 'initialload@example.com';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useNavigationState: () => true,
    usePreventRemove: jest.fn(),
    useRoute: () => ({
        key: 'test-key',
        name: 'Report',
        params: {reportID: REPORT_ID},
    }),
}));

jest.mock('@react-navigation/core', () => ({
    ...jest.requireActual<typeof CoreNavigation>('@react-navigation/core'),
    useNavigation: jest.fn(() => ({getState: jest.fn(() => undefined)})),
}));

jest.mock('@hooks/useRootNavigationState', () => jest.fn((selector: (state: undefined) => unknown) => selector(undefined)));
jest.mock('@hooks/usePaginatedReportActions', () => jest.fn());
jest.mock('@hooks/useNetwork', () => jest.fn());
jest.mock('@hooks/useNetworkWithOfflineStatus', () => jest.fn());
jest.mock('@hooks/useResponsiveLayoutOnWideRHP', () => jest.fn(() => ({shouldUseNarrowLayout: true})));
jest.mock('@hooks/useLoadReportActions', () => jest.fn(() => ({loadOlderChats: jest.fn(), loadNewerChats: jest.fn()})));
jest.mock('@hooks/useParentReportAction', () => jest.fn(() => undefined));
jest.mock('@hooks/useMarkAsRead', () => jest.fn(() => ({markNewestActionAsRead: jest.fn(), completeSkippedMarkAsRead: jest.fn()})));
jest.mock('@hooks/useUnreadMarker', () => jest.fn(() => ({unreadMarkerReportActionID: null, unreadMarkerReportActionIndex: -1})));
jest.mock('@hooks/useInFlightRequests', () => ({
    ...jest.requireActual<typeof InFlightRequests>('@hooks/useInFlightRequests'),
    useIsReportLoadPending: jest.fn(),
}));
jest.mock('@navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn(() => false));

jest.mock('@rnmapbox/maps', () => ({
    default: jest.fn(),
    MarkerView: jest.fn(),
    setAccessToken: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    navigationRef: {
        getRootState: jest.fn(() => ({routes: [{name: 'Report'}]})),
        getCurrentRoute: jest.fn(() => ({name: 'Report', params: {}})),
        getState: jest.fn(() => ({})),
    },
    getActiveRoute: jest.fn(() => 'activeRoute'),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    getDeepestFocusedScreen: jest.fn(() => undefined),
}));

jest.mock('@components/MoneyRequestReportView/SelectionToolbar', () => jest.fn(() => null));
jest.mock('@components/MoneyRequestReportView/MoneyRequestReportTransactionList', () => {
    const {View: MockView} = jest.requireActual<typeof ReactNative>('react-native');
    return () => <MockView testID="MockMoneyRequestReportTransactionList" />;
});

const mockUsePaginatedReportActions = jest.mocked(usePaginatedReportActions);
const mockUseNetwork = jest.mocked(useNetwork);
const mockUseNetworkWithOfflineStatus = jest.mocked(useNetworkWithOfflineStatus);
const mockUseIsReportLoadPending = jest.mocked(useIsReportLoadPending);
const mockUseMarkAsRead = jest.mocked(useMarkAsRead);
const mockUseUnreadMarker = jest.mocked(useUnreadMarker);

const report: Report = {
    reportID: REPORT_ID,
    reportName: 'Initial load test report',
    chatReportID: '200011',
    ownerAccountID: ACCOUNT_ID,
    managerID: ACCOUNT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    currency: CONST.CURRENCY.USD,
    total: 0,
    lastVisibleActionCreated: '2026-08-02 00:00:01.000',
};

function renderComponent() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <SearchContextProvider>
                <ScreenWrapper testID="test">
                    <MoneyRequestReportActionsList newTransactions={[]} />
                </ScreenWrapper>
            </SearchContextProvider>
        </ComposeProviders>,
    );
}

async function finishInitialLoad() {
    mockUseIsReportLoadPending.mockReturnValue(false);
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
    });
    await waitForBatchedUpdatesWithAct();
}

TestHelper.setupApp();
TestHelper.setupGlobalFetchMock();

describe('MoneyRequestReportActionsList while the first OpenReport is loading', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await TestHelper.signInWithTestUser(ACCOUNT_ID, EMAIL);
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.spyOn(NativeNavigation, 'useIsFocused').mockReturnValue(true);
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUseNetworkWithOfflineStatus.mockReturnValue({isOffline: false, lastOfflineAt: {current: undefined}, lastOnlineAt: {current: undefined}});
        mockUseIsReportLoadPending.mockReturnValue(true);
        mockUsePaginatedReportActions.mockReturnValue({
            reportActions: [
                buildSystemAction('created', {reportID: REPORT_ID, actorAccountID: ACCOUNT_ID, actionName: CONST.REPORT.ACTIONS.TYPE.CREATED, created: '2026-08-02 00:00:01.000'}),
            ],
            linkedAction: undefined,
            oldestUnreadReportAction: undefined,
            sortedAllReportActions: undefined,
            hasNewerActions: false,
            hasOlderActions: false,
            report: undefined,
        });

        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const]: report,
                [`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}` as const]: {isLoadingInitialReportActions: true, hasOnceLoadedReportActions: false},
                [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID, email: EMAIL},
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('marks the report as read only after the first OpenReport has answered', async () => {
        // Given a report shown before its first OpenReport has answered, for example from the search results
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        // Then the read waits, because a read queued now would hold back the OpenReport response
        expect(mockUseMarkAsRead).toHaveBeenLastCalledWith(expect.objectContaining({hasNewerActions: true}));

        // When OpenReport answers
        await finishInitialLoad();

        // Then the report can be marked as read
        expect(mockUseMarkAsRead).toHaveBeenLastCalledWith(expect.objectContaining({hasNewerActions: false}));
    });

    it('keeps the "New" line for comments that come with the first OpenReport answer', async () => {
        // Given a report shown before its first OpenReport has answered
        renderComponent();
        await waitForBatchedUpdatesWithAct();
        mockUseUnreadMarker.mockClear();

        // When OpenReport answers with the comments
        await finishInitialLoad();

        // Then the answer counts as unread history and not as messages the user saw arrive, so they keep their "New" line
        expect(mockUseUnreadMarker).toHaveBeenCalledWith(expect.objectContaining({isScrolledOverThreshold: true, hasOnceLoadedReportActions: true}));
    });

    it('does not hold the read back when offline, since no OpenReport answer is coming', async () => {
        // Given an offline user opening a report whose first load has not finished
        mockUseNetwork.mockReturnValue({isOffline: true});

        // When the list renders
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        // Then the report is marked as read as before
        expect(mockUseMarkAsRead).toHaveBeenLastCalledWith(expect.objectContaining({hasNewerActions: false}));
    });
});
