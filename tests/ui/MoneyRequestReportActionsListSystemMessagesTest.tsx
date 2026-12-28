import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MoneyRequestReportActionsList from '@components/MoneyRequestReportView/MoneyRequestReportActionsList';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import {SearchContextProvider} from '@components/Search/SearchContextProvider';

import useNetworkWithOfflineStatus from '@hooks/useNetworkWithOfflineStatus';
import usePaginatedReportActions from '@hooks/usePaginatedReportActions';

import DateUtils from '@libs/DateUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, ReportNameValuePairs, Session} from '@src/types/onyx';

import type * as CoreNavigation from '@react-navigation/core';
import type ReactNative from 'react-native';

import * as NativeNavigation from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import {buildSystemAction} from '../utils/ReportTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const REPORT_ID = '100001';
const POLICY_ID = 'FAKE_POLICY_001';
const WAITING_ON_BANK_ACCOUNT_NAME_VALUE_PAIRS: ReportNameValuePairs = {
    // eslint-disable-next-line @typescript-eslint/naming-convention -- Auth stores this NVP under the key expensify_waitingOnEmployeeBankAccount
    expensify_waitingOnEmployeeBankAccount: {reimbursementID: '1'},
};
const ACCOUNT_ID = 15593135;
const EMAIL = 'testuser@example.com';

type MockReportActionRendererProps = {
    reportAction: ReportAction;
    displayAsGroup: boolean;
    shouldDisplayNewMarker: boolean;
    onExpandedSystemMessageReady?: (target: React.ComponentRef<typeof View> | null) => void;
};

const mockReportActionRenderer = jest.fn((props: MockReportActionRendererProps) => (
    <View
        testID={`report-action-${props.reportAction.reportActionID}`}
        accessibilityLabel={props.displayAsGroup ? 'grouped' : 'single'}
        accessibilityHint={props.shouldDisplayNewMarker ? 'unread' : undefined}
    />
));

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
jest.mock('@hooks/useNetworkWithOfflineStatus', () => jest.fn());
jest.mock('@hooks/useResponsiveLayoutOnWideRHP', () => jest.fn(() => ({shouldUseNarrowLayout: true})));
jest.mock('@hooks/useLoadReportActions', () => jest.fn(() => ({loadOlderChats: jest.fn(), loadNewerChats: jest.fn()})));
jest.mock('@hooks/useParentReportAction', () => jest.fn(() => undefined));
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
jest.mock('@pages/inbox/report/ReportActionsListItemRenderer', () => (props: MockReportActionRendererProps) => mockReportActionRenderer(props));

jest.mock('@components/MoneyRequestReportView/MoneyRequestReportTransactionList', () => {
    const {View: MockView} = jest.requireActual<typeof ReactNative>('react-native');
    return ({visibleReportActions, renderReportAction}: {visibleReportActions: ReportAction[]; renderReportAction: (reportAction: ReportAction, index: number) => React.ReactElement}) => (
        <MockView testID="MockMoneyRequestReportTransactionList">
            {visibleReportActions.map((reportAction, index) => (
                <MockView key={reportAction.reportActionID}>{renderReportAction(reportAction, index)}</MockView>
            ))}
        </MockView>
    );
});

const mockUsePaginatedReportActions = jest.mocked(usePaginatedReportActions);
const mockUseNetworkWithOfflineStatus = jest.mocked(useNetworkWithOfflineStatus);

const report: Report = {
    reportID: REPORT_ID,
    reportName: 'System message test report',
    chatReportID: '200001',
    ownerAccountID: ACCOUNT_ID,
    managerID: ACCOUNT_ID,
    policyID: POLICY_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    currency: CONST.CURRENCY.USD,
    total: 0,
    unheldTotal: 0,
    lastVisibleActionCreated: '2026-08-02 00:00:04.000',
    permissions: [CONST.REPORT.PERMISSIONS.READ, CONST.REPORT.PERMISSIONS.WRITE],
};

const policy: Policy = {
    id: POLICY_ID,
    name: 'Test Workspace',
    role: CONST.POLICY.ROLE.ADMIN,
    type: CONST.POLICY.TYPE.CORPORATE,
    owner: EMAIL,
    ownerAccountID: ACCOUNT_ID,
    outputCurrency: CONST.CURRENCY.USD,
    avatarURL: '',
    employeeList: {
        [EMAIL]: {
            email: EMAIL,
            role: CONST.POLICY.ROLE.ADMIN,
        },
    },
    isPolicyExpenseChatEnabled: true,
} as Policy;

const makeAction = (reportActionID: string, actionName: ReportAction['actionName'], created: string) =>
    buildSystemAction(reportActionID, {reportID: REPORT_ID, actorAccountID: ACCOUNT_ID, actionName, created});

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

function getRenderedActionIDs(): string[] {
    return screen.getAllByTestId(/^report-action-/).map((element) => {
        const testID: unknown = element.props.testID;
        if (typeof testID !== 'string') {
            throw new Error('Expected every rendered report action to have a string testID');
        }
        return testID;
    });
}

TestHelper.setupApp();
TestHelper.setupGlobalFetchMock();

describe('MoneyRequestReportActionsList system-message presentation', () => {
    beforeAll(async () => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        jest.spyOn(NativeNavigation, 'useIsFocused').mockReturnValue(true);
        await TestHelper.signInWithTestUser(ACCOUNT_ID, EMAIL);
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockUseNetworkWithOfflineStatus.mockReturnValue({isOffline: false, lastOfflineAt: {current: undefined}, lastOnlineAt: {current: undefined}});
        jest.spyOn(NativeNavigation, 'useIsFocused').mockReturnValue(true);
        mockUsePaginatedReportActions.mockReturnValue({
            reportActions: [
                makeAction('system-singleton', CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, '2026-08-02 00:00:04.000'),
                makeAction('chat-boundary', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2026-08-02 00:00:03.000'),
                makeAction('legacy-system', CONST.REPORT.ACTIONS.TYPE.CHANGE_FIELD, '2026-08-02 00:00:02.000'),
                makeAction('system-anchor', CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, '2026-08-02 00:00:01.000'),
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
                [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: policy,
                [`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}` as const]: {isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true},
                [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID, email: EMAIL} as Session,
            });
            await waitForBatchedUpdatesWithAct();
        });
    });

    it.each([false, true])('shows separate creation and submission rows when the invoice has a linked bill is %s', async (hasLinkedBill) => {
        // Given an invoice whose history uses the vendor's account for every event and comment.
        const createdAction = makeAction('created', CONST.REPORT.ACTIONS.TYPE.CREATED, '2026-08-02 00:00:00.000');
        const submittedAction = makeAction('submitted', CONST.REPORT.ACTIONS.TYPE.SUBMITTED, '2026-08-02 00:00:01.000');
        const actions = [
            makeAction('second-comment', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2026-08-02 00:00:03.000'),
            makeAction('first-comment', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2026-08-02 00:00:02.000'),
            submittedAction,
            createdAction,
        ];
        mockUsePaginatedReportActions.mockReturnValue({
            reportActions: actions,
            linkedAction: undefined,
            oldestUnreadReportAction: undefined,
            sortedAllReportActions: undefined,
            hasNewerActions: false,
            hasOlderActions: false,
            report: undefined,
        });
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {type: CONST.REPORT.TYPE.INVOICE});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${REPORT_ID}`, hasLinkedBill ? {billID: 100002} : {});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, Object.fromEntries(actions.map((action) => [action.reportActionID, action])));
        });

        // When the table view builds the invoice history.
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        // Then Bill Pay keeps both event headers and the following comment's author, without changing ordinary invoice grouping.
        expect(getRenderedActionIDs()).toEqual([
            ...(hasLinkedBill ? ['report-action-created'] : []),
            'report-action-submitted',
            'report-action-first-comment',
            'report-action-second-comment',
        ]);
        expect(screen.getByTestId('report-action-submitted').props.accessibilityLabel).toBe('single');
        expect(screen.getByTestId('report-action-first-comment').props.accessibilityLabel).toBe(hasLinkedBill ? 'single' : 'grouped');
        expect(screen.getByTestId('report-action-second-comment').props.accessibilityLabel).toBe('grouped');
        if (hasLinkedBill) {
            expect(screen.getByTestId('report-action-created').props.accessibilityLabel).toBe('single');
        }
    });

    it.each([false, true])('counts and expands only visible payment updates when waiting for a bank account is %s', async (isWaitingOnBankAccount) => {
        // Given an expense payment between the two oldest system updates
        const payment: ReportAction = {
            ...makeAction('expense-payment', CONST.REPORT.ACTIONS.TYPE.IOU, '2026-08-02 00:00:01.500'),
            originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY},
        };
        mockUsePaginatedReportActions.mockReturnValue({
            reportActions: [
                makeAction('system-singleton', CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, '2026-08-02 00:00:04.000'),
                makeAction('chat-boundary', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2026-08-02 00:00:03.000'),
                makeAction('legacy-system', CONST.REPORT.ACTIONS.TYPE.CHANGE_FIELD, '2026-08-02 00:00:02.000'),
                payment,
                makeAction('system-anchor', CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, '2026-08-02 00:00:01.000'),
            ],
            linkedAction: undefined,
            oldestUnreadReportAction: undefined,
            sortedAllReportActions: undefined,
            hasNewerActions: false,
            hasOlderActions: false,
            report: undefined,
        });
        if (isWaitingOnBankAccount) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${REPORT_ID}`, WAITING_ON_BANK_ACCOUNT_NAME_VALUE_PAIRS);
        }

        // When the real money-request audit list constructs its summary
        renderComponent();
        await waitForBatchedUpdatesWithAct();
        const count = isWaitingOnBankAccount ? 2 : 3;
        const control = screen.getByRole('button', {name: `show ${count} updates`});
        expect(screen.queryByRole('button', {name: `show ${isWaitingOnBankAccount ? 3 : 2} updates`})).toBeNull();

        // Then expansion reveals exactly that many updates and uses normal row grouping
        fireEvent.press(control);
        await waitForBatchedUpdatesWithAct();
        expect(getRenderedActionIDs()).toEqual(
            isWaitingOnBankAccount
                ? ['report-action-system-anchor', 'report-action-legacy-system', 'report-action-chat-boundary', 'report-action-system-singleton']
                : ['report-action-system-anchor', 'report-action-expense-payment', 'report-action-legacy-system', 'report-action-chat-boundary', 'report-action-system-singleton'],
        );
        expect(screen.getByTestId('report-action-system-anchor').props.accessibilityLabel).toBe('single');
        expect(screen.getByTestId('report-action-legacy-system').props.accessibilityLabel).toBe('grouped');
        expect(screen.queryByRole('button', {name: /updates|Hide/})).toBeNull();
    });

    it.each<[string, boolean, string | null, string, string, string, string]>([
        ['manual anchor, hidden payment inside window', false, 'new-comment', '03.999', 'new-comment', '01.000', '03.000'],
        ['manual anchor, hidden rows before window', true, 'new-comment', '03.999', 'new-comment', '01.000', '00.500'],
        ['natural unread inside window', true, null, '00.999', 'old-comment', '01.000', '00.500'],
        ['manual unread before window', true, 'old-comment', '01.999', 'old-comment', '03.000', '00.500'],
        ['hidden manual anchor fallback', true, 'hidden-payment', '00.499', 'old-comment', '01.000', '00.500'],
        ['natural unread before window, no pending deletion', false, null, '00.999', 'old-comment', '03.000', '00.500'],
    ])('keeps the visible unread marker: %s', async (_scenario, hasPendingDeletion, manualAnchor, lastReadSecond, expectedMarker, offlineStartSecond, paymentSecond) => {
        const timestamp = (second: string) => `2026-08-02 00:00:${second}`;
        // Given persisted messages received during an offline window, optionally with a visible comment manually marked unread
        const otherAccountID = ACCOUNT_ID + 1;
        const actions: ReportAction[] = [
            {...makeAction('new-comment', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2026-08-02 00:00:04.000'), actorAccountID: otherAccountID},
            ...(hasPendingDeletion
                ? [{...makeAction('hidden-deleted-comment', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2026-08-02 00:00:03.500'), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}]
                : []),
            {
                ...makeAction('hidden-payment', CONST.REPORT.ACTIONS.TYPE.IOU, timestamp(paymentSecond)),
                actorAccountID: otherAccountID,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY},
            },
            {...makeAction('old-comment', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2026-08-02 00:00:02.000'), actorAccountID: otherAccountID},
            makeAction('created', CONST.REPORT.ACTIONS.TYPE.CREATED, '2026-08-02 00:00:00.000'),
        ];
        mockUsePaginatedReportActions.mockReturnValue({
            reportActions: actions.sort((a, b) => b.created.localeCompare(a.created)),
            linkedAction: undefined,
            oldestUnreadReportAction: undefined,
            sortedAllReportActions: undefined,
            hasNewerActions: false,
            hasOlderActions: false,
            report: undefined,
        });
        mockUseNetworkWithOfflineStatus.mockReturnValue({
            isOffline: false,
            lastOfflineAt: {current: DateUtils.getLocalDateFromDatetime(CONST.LOCALES.EN, CONST.DEFAULT_TIME_ZONE.selected, timestamp(offlineStartSecond))},
            lastOnlineAt: {current: DateUtils.getLocalDateFromDatetime(CONST.LOCALES.EN, CONST.DEFAULT_TIME_ZONE.selected, '2026-08-02 00:00:05.000')},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${REPORT_ID}`, WAITING_ON_BANK_ACCOUNT_NAME_VALUE_PAIRS);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
            lastReadTime: timestamp(lastReadSecond),
            manuallyMarkedUnreadReportActionID: manualAnchor,
        });

        // When the real list and unread hook scan the oldest-first visible action chain
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        // Then the hidden row does not shift the offline boundary past the visible list or remove the New divider
        expect(getRenderedActionIDs()).toEqual(['report-action-old-comment', 'report-action-new-comment']);
        expect(screen.getByTestId(`report-action-${expectedMarker}`).props.accessibilityHint).toBe('unread');
        expect(screen.getByTestId(`report-action-${expectedMarker === 'new-comment' ? 'old-comment' : 'new-comment'}`).props.accessibilityHint).toBeUndefined();
    });

    it('expands the real audit list into normal rows and removes the control', async () => {
        // Given a passive run followed by a chat boundary
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        const collapsedControl = screen.getByRole('button', {name: 'show 2 updates'});
        expect(collapsedControl.props.accessibilityState).toMatchObject({expanded: false});
        expect(getRenderedActionIDs()).toEqual(['report-action-chat-boundary', 'report-action-system-singleton']);
        expect(screen.getByTestId('report-action-chat-boundary').props.accessibilityLabel).toBe('single');
        expect(screen.getByTestId('report-action-system-singleton').props.accessibilityLabel).toBe('grouped');

        // When revealing the run through its summary control
        fireEvent.press(collapsedControl);
        await waitForBatchedUpdatesWithAct();

        // Then retain normal headers and remove the expansion control
        expect(screen.queryByRole('button', {name: 'show 2 updates'})).toBeNull();
        expect(screen.queryByRole('button', {name: /Hide/})).toBeNull();
        expect(getRenderedActionIDs()).toEqual(['report-action-system-anchor', 'report-action-legacy-system', 'report-action-chat-boundary', 'report-action-system-singleton']);
        expect(screen.getByTestId('report-action-system-anchor').props.accessibilityLabel).toBe('single');
        expect(screen.getByTestId('report-action-legacy-system').props.accessibilityLabel).toBe('grouped');
        expect(screen.getByTestId('report-action-chat-boundary').props.accessibilityLabel).toBe('grouped');

        // Only the first revealed update receives the manual focus request, not another row or header
        const latestPropsFor = (id: string) => mockReportActionRenderer.mock.calls.findLast(([props]) => props.reportAction.reportActionID === id)?.at(0);
        expect(latestPropsFor('system-anchor')?.onExpandedSystemMessageReady).toEqual(expect.any(Function));
        expect(latestPropsFor('legacy-system')?.onExpandedSystemMessageReady).toBeUndefined();
        expect(latestPropsFor('chat-boundary')?.onExpandedSystemMessageReady).toBeUndefined();
    });
});
