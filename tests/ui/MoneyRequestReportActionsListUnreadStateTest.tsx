import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MoneyRequestReportActionsList from '@components/MoneyRequestReportView/MoneyRequestReportActionsList';
import useMoneyRequestReportScroll from '@components/MoneyRequestReportView/useMoneyRequestReportScroll';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import {SearchContextProvider} from '@components/Search/SearchContextProvider';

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

const REPORT_ID = '100012';
const ACCOUNT_ID = 15593136;
const EMAIL = 'unreadstate@example.com';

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
jest.mock('@components/MoneyRequestReportView/useMoneyRequestReportScroll', () =>
    jest.fn(() => ({
        isFloatingMessageCounterVisible: false,
        trackVerticalScrolling: jest.fn(),
        onViewableItemsChanged: jest.fn(),
        scrollToLatestMessages: jest.fn(),
        onListContentSizeChange: jest.fn(),
        onListLayout: jest.fn(),
        onListScrollBeginDrag: jest.fn(),
        updateLastItemIndex: jest.fn(),
        scrollToBottom: jest.fn(),
    })),
);
jest.mock('@components/MoneyRequestReportView/MoneyRequestReportTransactionList', () => {
    const {View: MockView} = jest.requireActual<typeof ReactNative>('react-native');
    return () => <MockView testID="MockMoneyRequestReportTransactionList" />;
});

const mockUsePaginatedReportActions = jest.mocked(usePaginatedReportActions);
const mockUseNetwork = jest.mocked(useNetwork);
const mockUseNetworkWithOfflineStatus = jest.mocked(useNetworkWithOfflineStatus);
const mockUseMarkAsRead = jest.mocked(useMarkAsRead);
const mockUseUnreadMarker = jest.mocked(useUnreadMarker);
const mockUseMoneyRequestReportScroll = jest.mocked(useMoneyRequestReportScroll);

const report: Report = {
    reportID: REPORT_ID,
    reportName: 'Unread state test report',
    chatReportID: '200012',
    ownerAccountID: ACCOUNT_ID,
    managerID: ACCOUNT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    currency: CONST.CURRENCY.USD,
    total: 0,
    lastReadTime: '2026-08-02 00:00:02.000',
    lastVisibleActionCreated: '2026-08-02 00:00:05.000',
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

async function openReport(storedReport: Partial<Report> = {}) {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, storedReport);
    });
    renderComponent();
    await waitForBatchedUpdatesWithAct();
}

async function setLoadingState(hasOnceLoadedReportActions: boolean) {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: false, hasOnceLoadedReportActions});
    });
    await waitForBatchedUpdatesWithAct();
}

TestHelper.setupApp();
TestHelper.setupGlobalFetchMock();

describe('MoneyRequestReportActionsList unread state before the first load', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await TestHelper.signInWithTestUser(ACCOUNT_ID, EMAIL);
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.spyOn(NativeNavigation, 'useIsFocused').mockReturnValue(true);
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUseNetworkWithOfflineStatus.mockReturnValue({isOffline: false, lastOfflineAt: {current: undefined}, lastOnlineAt: {current: undefined}});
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

    it('waits for the first load when the newest comment is not stored', async () => {
        // Given an unread report whose newest comment is not stored
        await openReport();

        // Then the read and the "New" line wait
        expect(mockUseMarkAsRead).toHaveBeenLastCalledWith(expect.objectContaining({hasNewerActions: true}));
        expect(mockUseUnreadMarker).toHaveBeenLastCalledWith(expect.objectContaining({shouldWaitForFirstLoad: true}));
        mockUseUnreadMarker.mockClear();

        // When the first load succeeds
        await setLoadingState(true);

        // Then both go ahead, and the comments it brought count as unread history
        expect(mockUseMarkAsRead).toHaveBeenLastCalledWith(expect.objectContaining({hasNewerActions: false}));
        expect(mockUseUnreadMarker).toHaveBeenCalledWith(expect.objectContaining({shouldWaitForFirstLoad: false, isScrolledOverThreshold: true}));
    });

    it('keeps waiting when the first load fails', async () => {
        // Given an unread report whose newest comment is not stored
        await openReport();

        // When the first load fails
        await setLoadingState(false);

        // Then the report is still not marked as read
        expect(mockUseMarkAsRead).toHaveBeenLastCalledWith(expect.objectContaining({hasNewerActions: true}));
    });

    it('keeps waiting while offline', async () => {
        // Given an offline user
        mockUseNetwork.mockReturnValue({isOffline: true});

        // When the user opens an unread report whose newest comment is not stored
        await openReport();

        // Then the report is not marked as read
        expect(mockUseMarkAsRead).toHaveBeenLastCalledWith(expect.objectContaining({hasNewerActions: true}));
    });

    it('does not wait when the unread comments are stored', async () => {
        // Given an unread report with all its actions stored
        await openReport({lastReadTime: '2026-08-02 00:00:00.000', lastVisibleActionCreated: '2026-08-02 00:00:01.000'});

        // Then it is marked as read on opening and the "New" line is placed at once
        expect(mockUseMarkAsRead).not.toHaveBeenCalledWith(expect.objectContaining({hasNewerActions: true}));
        expect(mockUseUnreadMarker).toHaveBeenLastCalledWith(expect.objectContaining({shouldWaitForFirstLoad: false}));
    });

    it('marks a report longer than the panel as read when the first load succeeds', async () => {
        // Given an unread report whose newest comment is not stored and whose end is out of view
        await openReport();
        const scrollOptions = mockUseMoneyRequestReportScroll.mock.calls.at(-1)?.at(0);
        act(() => {
            scrollOptions?.onScrolledOverThresholdChange(true);
        });
        await waitForBatchedUpdatesWithAct();
        mockUseMarkAsRead.mockClear();

        // When the first load succeeds
        await setLoadingState(true);

        // Then the held read can happen, as it would have on opening
        expect(mockUseMarkAsRead).toHaveBeenCalledWith(expect.objectContaining({hasNewerActions: false, isScrolledToEnd: true}));
    });

    it('marks a report longer than the panel as read when the newest comments come in pages after the first load', async () => {
        // Given an unread report whose newest comment is not stored and whose end is out of view
        const storedPage = mockUsePaginatedReportActions(REPORT_ID);
        await openReport();
        const scrollOptions = mockUseMoneyRequestReportScroll.mock.calls.at(-1)?.at(0);
        act(() => {
            scrollOptions?.onScrolledOverThresholdChange(true);
        });
        await waitForBatchedUpdatesWithAct();

        // When the first load succeeds but newer pages are still missing
        mockUsePaginatedReportActions.mockReturnValue({...storedPage, hasNewerActions: true});
        await setLoadingState(true);

        // Then the read is still held, because the user has not been shown the newest comments
        expect(mockUseMarkAsRead).toHaveBeenLastCalledWith(expect.objectContaining({hasNewerActions: true}));
        mockUseMarkAsRead.mockClear();

        // When the last newer page comes in
        mockUsePaginatedReportActions.mockReturnValue({...storedPage, hasNewerActions: false});
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {lastReadTime: '2026-08-02 00:00:03.000'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the held read can happen, as it would have on opening
        expect(mockUseMarkAsRead).toHaveBeenCalledWith(expect.objectContaining({hasNewerActions: false, isScrolledToEnd: true}));
    });

    it('does not count a report opened at an older comment as scrolled to its end when the newer pages come in', async () => {
        // Given an unread report opened at an older comment, with the newer pages missing and its end out of view
        const storedPage = mockUsePaginatedReportActions(REPORT_ID);
        mockUsePaginatedReportActions.mockReturnValue({...storedPage, hasNewerActions: true});
        await openReport();
        const scrollOptions = mockUseMoneyRequestReportScroll.mock.calls.at(-1)?.at(0);
        act(() => {
            scrollOptions?.onScrolledOverThresholdChange(true);
        });
        await waitForBatchedUpdatesWithAct();
        mockUseMarkAsRead.mockClear();

        // When the first load succeeds and then the last newer page comes in
        await setLoadingState(true);
        mockUsePaginatedReportActions.mockReturnValue({...storedPage, hasNewerActions: false});
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {lastReadTime: '2026-08-02 00:00:03.000'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the report is not marked as read, because the user is still at the older comment
        expect(mockUseMarkAsRead).toHaveBeenLastCalledWith(expect.objectContaining({hasNewerActions: false}));
        expect(mockUseMarkAsRead).not.toHaveBeenCalledWith(expect.objectContaining({isScrolledToEnd: true}));
    });

    it('does not mark the report as read when a jump to the latest message lands before the first load', async () => {
        // Given an unread report that waits for its first load
        const markNewestActionAsRead = jest.fn();
        mockUseMarkAsRead.mockReturnValue({markNewestActionAsRead, completeSkippedMarkAsRead: jest.fn()});
        await openReport();

        // When a jump to the latest message lands
        mockUseMoneyRequestReportScroll.mock.calls.at(-1)?.at(0)?.markNewestActionAsRead();

        // Then the report is not marked as read
        expect(markNewestActionAsRead).not.toHaveBeenCalled();

        // When the first load succeeds and a jump lands again
        await setLoadingState(true);
        mockUseMoneyRequestReportScroll.mock.calls.at(-1)?.at(0)?.markNewestActionAsRead();

        // Then the report is marked as read
        expect(markNewestActionAsRead).toHaveBeenCalledTimes(1);
    });
});
